import { PointerEvent, RefObject, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, RotateCcw, RotateCw, ScanSearch, Magnet } from 'lucide-react';
import { RADII, polar, viewQuality } from '../vision/board';
import { Calibration, MIN_CONFIDENCE } from '../vision/calibrate';
import { CalibrationClient } from '../vision/calibrationClient';
import { Mat3, Point, apply, fromFourPoints, multiply, normalize, rotation } from '../vision/homography';
import { grabFrame } from './frames';
import BoardOverlay from './BoardOverlay';

const DETECT_SIZE = 1280;
/** Ecken zum Ziehen: wo Feldgrenzen auf den äusseren Double-Draht treffen. */
const HANDLES = [9, 99, 189, 279].map((angle) => polar(angle, RADII.doubleOuter));

interface CalibrationPanelProps {
  videoRef: RefObject<HTMLVideoElement>;
  /** SVG über dem Kamerabild; viewBox entspricht den Video-Pixeln */
  overlay: SVGSVGElement | null;
  client: CalibrationClient;
  initial: Calibration | null;
  onDone: (calibration: Calibration) => void;
}

function hints({ H, confidence }: Calibration) {
  const { pxPerMm, tiltDeg } = viewQuality(H);
  const tripleWidth = pxPerMm * 8;
  return [
    {
      ok: confidence >= MIN_CONFIDENCE,
      text: `Muster passt zu ${Math.round(confidence * 100)} %`,
    },
    {
      ok: tripleWidth >= 8,
      text:
        tripleWidth >= 8
          ? `Auflösung reicht (Triple-Ring ${tripleWidth.toFixed(0)} Pixel breit)`
          : `Board zu klein (Triple-Ring nur ${tripleWidth.toFixed(0)} Pixel breit): näher ran`,
    },
    {
      ok: tiltDeg <= 50,
      text:
        tiltDeg <= 50
          ? `Blickwinkel ok (${tiltDeg.toFixed(0)}° schräg)`
          : `Zu schräg (${tiltDeg.toFixed(0)}°): weiter nach vorne stellen`,
    },
  ];
}

function CalibrationPanel({ videoRef, overlay, client, initial, onDone }: CalibrationPanelProps) {
  const [calibration, setCalibration] = useState<Calibration | null>(initial);
  const [searching, setSearching] = useState(true);
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ handle: number; from: Point; corner: Point; H: Mat3 } | null>(null);

  // Sucht laufend, bis man die Lage übernimmt oder von Hand eingreift
  useEffect(() => {
    if (!searching) return;
    let stopped = false;
    let timer = 0;
    const tick = async () => {
      const video = videoRef.current;
      if (video?.videoWidth) {
        const { image, scale } = grabFrame(video, DETECT_SIZE);
        const result = await client.run(image, scale);
        if (stopped) return;
        setCalibration(result);
      }
      timer = window.setTimeout(tick, 350);
    };
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [searching, client, videoRef]);

  /** Bewertet (und verfeinert auf Wunsch) eine von Hand gesetzte Lage am aktuellen Bild. */
  const snap = async () => {
    const video = videoRef.current;
    if (!video || !calibration) return;
    setBusy(true);
    const { image, scale } = grabFrame(video, DETECT_SIZE);
    const result = await client.run(image, scale, calibration.H);
    if (result) setCalibration(result);
    setBusy(false);
  };

  const turn = (steps: number) => {
    // Immer zwei Felder auf einmal: nur dann passen Rot und Grün wieder
    setCalibration((c) => c && { ...c, H: normalize(multiply(c.H, rotation(steps * 36))) });
  };

  const adjustByHand = () => {
    const video = videoRef.current;
    if (!calibration && video?.videoWidth) {
      const s = (Math.min(video.videoWidth, video.videoHeight) * 0.35) / RADII.doubleOuter;
      const H: Mat3 = [s, 0, video.videoWidth / 2, 0, s, video.videoHeight / 2, 0, 0, 1];
      setCalibration({ H, confidence: 0 });
    }
    setSearching(false);
  };

  const toVideo = (e: PointerEvent): Point => {
    const matrix = overlay!.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
    return { x: p.x, y: p.y };
  };

  const corners = calibration ? HANDLES.map((p) => apply(calibration.H, p.x, p.y)) : [];
  const radius = overlay ? overlay.viewBox.baseVal.width * 0.035 : 20;

  const moveHandle = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = toVideo(e);
    const target = HANDLES.map((h) => apply(d.H, h.x, h.y));
    // Halbe Geschwindigkeit: so lässt sich genauer zielen, als der Finger breit ist
    target[d.handle] = {
      x: d.corner.x + (p.x - d.from.x) / 2,
      y: d.corner.y + (p.y - d.from.y) / 2,
    };
    const H = fromFourPoints(HANDLES, target);
    if (H) setCalibration((c) => c && { ...c, H });
  };

  const checks = calibration ? hints(calibration) : [];
  const good = checks.length > 0 && checks[0].ok;

  return (
    <div className="space-y-3">
      {overlay &&
        calibration &&
        createPortal(
          <>
            <BoardOverlay H={calibration.H} color={good ? '#4ade80' : '#fbbf24'} />
            {!searching &&
              corners.map((c, i) => (
                <circle
                  key={i}
                  cx={c.x}
                  cy={c.y}
                  r={radius}
                  fill="rgba(250,204,21,0.25)"
                  stroke="#facc15"
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                  style={{ touchAction: 'none', cursor: 'grab' }}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    drag.current = { handle: i, from: toVideo(e), corner: c, H: calibration.H };
                  }}
                  onPointerMove={moveHandle}
                  onPointerUp={() => {
                    drag.current = null;
                    void snap();
                  }}
                  onPointerCancel={() => (drag.current = null)}
                />
              ))}
          </>,
          overlay
        )}

      {calibration ? (
        <ul className="rounded-lg border border-white/20 bg-white/10 p-3 text-sm text-white">
          {checks.map((c) => (
            <li key={c.text}>
              {c.ok ? '✅' : '⚠️'} {c.text}
            </li>
          ))}
          <li>👀 Liegt die gelbe 20 wirklich auf der 20?</li>
        </ul>
      ) : (
        <p className="rounded-lg border border-white/20 bg-white/10 p-3 text-sm text-white" role="status">
          Suche das Board … Die ganze Scheibe muss im Bild sein, am besten ohne Darts.
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        {searching ? (
          <button
            onClick={adjustByHand}
            className="col-span-2 rounded-lg bg-white/20 px-3 py-3 font-bold text-white"
          >
            Von Hand anpassen
          </button>
        ) : (
          <>
            <button onClick={() => turn(-1)} className="flex items-center justify-center gap-2 rounded-lg bg-white/20 px-3 py-3 font-bold text-white">
              <RotateCcw size={18} /> 20 nach links
            </button>
            <button onClick={() => turn(1)} className="flex items-center justify-center gap-2 rounded-lg bg-white/20 px-3 py-3 font-bold text-white">
              <RotateCw size={18} /> 20 nach rechts
            </button>
            <button onClick={snap} disabled={busy} className="flex items-center justify-center gap-2 rounded-lg bg-white/20 px-3 py-3 font-bold text-white disabled:opacity-50">
              <Magnet size={18} /> Einrasten
            </button>
            <button onClick={() => setSearching(true)} className="flex items-center justify-center gap-2 rounded-lg bg-white/20 px-3 py-3 font-bold text-white">
              <ScanSearch size={18} /> Neu suchen
            </button>
          </>
        )}
        <button
          onClick={() => calibration && onDone(calibration)}
          disabled={!calibration || busy}
          className="col-span-2 flex items-center justify-center gap-2 rounded-lg bg-green-600 px-3 py-4 text-lg font-bold text-white disabled:opacity-50"
        >
          <Check size={20} /> Passt, übernehmen
        </button>
      </div>
    </div>
  );
}

export default CalibrationPanel;
