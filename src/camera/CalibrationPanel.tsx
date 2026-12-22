import { MouseEvent, PointerEvent, RefObject, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Eye, Magnet, RotateCcw, RotateCw, ScanSearch } from 'lucide-react';
import { RADII, polar, viewQuality } from '../vision/board';
import { Calibration, MIN_CONFIDENCE, turnTo, upDirection } from '../vision/calibrate';
import { CalibrationClient } from '../vision/calibrationClient';
import { Mat3, Point, apply, fromFourPoints, multiply, normalize, rotation } from '../vision/homography';
import { grabFrame } from './frames';
import BoardOverlay from './BoardOverlay';
import { useT } from '../hooks/useT';

const DETECT_SIZE = 1280;
/** In Versuchen mit verkleinerten Aufnahmen zählte die Erkennung darunter merklich schlechter. */
const MIN_TRIPLE_PX = 14;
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

function hints({ H, confidence }: Calibration, t: (de: string, en: string) => string) {
  const { pxPerMm, tiltDeg } = viewQuality(H);
  const tripleWidth = pxPerMm * 8;
  const sharp = tripleWidth >= MIN_TRIPLE_PX;
  return [
    {
      ok: confidence >= MIN_CONFIDENCE,
      text: t(`Muster passt zu ${Math.round(confidence * 100)} %`, `Pattern matches ${Math.round(confidence * 100)} %`),
    },
    {
      ok: sharp,
      text:
        sharp
          ? t(
              `Auflösung reicht (Triple-Ring ${tripleWidth.toFixed(0)} Pixel breit)`,
              `Resolution is fine (triple ring ${tripleWidth.toFixed(0)} pixels wide)`
            )
          : t(
              `Board zu klein (Triple-Ring nur ${tripleWidth.toFixed(0)} Pixel breit): zoomen oder näher ran`,
              `Board too small (triple ring only ${tripleWidth.toFixed(0)} pixels wide): zoom in or move closer`
            ),
    },
    {
      ok: tiltDeg <= 50,
      text:
        tiltDeg <= 50
          ? t(`Blickwinkel ok (${tiltDeg.toFixed(0)}° schräg)`, `Viewing angle ok (${tiltDeg.toFixed(0)}° off-axis)`)
          : t(`Zu schräg (${tiltDeg.toFixed(0)}°): weiter nach vorne stellen`, `Too steep (${tiltDeg.toFixed(0)}°): move further to the front`),
    },
  ];
}

function CalibrationPanel({ videoRef, overlay, client, initial, onDone }: CalibrationPanelProps) {
  const [calibration, setCalibration] = useState<Calibration | null>(initial);
  const [searching, setSearching] = useState(true);
  const [busy, setBusy] = useState(false);
  const t = useT();
  // Wo die 20 ist: einmal angetippt oder übernommen, gilt es für die weitere Suche
  const up = useRef<Point>();
  const rememberUp = (H: Mat3) => {
    const video = videoRef.current;
    if (video) up.current = upDirection(H, video.videoWidth, video.videoHeight);
  };
  const drag = useRef<{ handle: number; from: Point; corner: Point; H: Mat3 } | null>(null);

  useEffect(() => {
    if (initial) rememberUp(initial.H);
    // nur beim Öffnen: danach zählt, was angetippt wurde
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sucht laufend, bis man die Lage übernimmt oder von Hand eingreift
  useEffect(() => {
    if (!searching) return;
    let stopped = false;
    let timer = 0;
    const tick = async () => {
      const video = videoRef.current;
      if (video?.videoWidth) {
        const { image, scale } = grabFrame(video, DETECT_SIZE);
        const wanted = up.current;
        const result = await client.run(image, scale, undefined, up.current);
        if (stopped) return;
        // Wurde inzwischen auf die 20 getippt, ist dieses Ergebnis überholt
        if (wanted === up.current) setCalibration(result);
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
    if (!calibration) return;
    const H = normalize(multiply(calibration.H, rotation(steps * 36)));
    rememberUp(H);
    setCalibration({ ...calibration, H });
  };

  const tapTwenty = (e: MouseEvent) => {
    if (!calibration) return;
    const H = turnTo(calibration.H, toVideo(e));
    rememberUp(H);
    setCalibration({ ...calibration, H });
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

  const toVideo = (e: { clientX: number; clientY: number }): Point => {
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

  const checks = calibration ? hints(calibration, t) : [];
  const video = videoRef.current;
  const direction = calibration && video && upDirection(calibration.H, video.videoWidth, video.videoHeight);
  const sideways = direction && Math.abs(direction.x) > Math.abs(direction.y);
  const good = checks.length > 0 && checks[0].ok;

  return (
    <div className="space-y-3">
      {overlay &&
        calibration &&
        createPortal(
          <>
            <rect width="100%" height="100%" fill="transparent" onClick={tapTwenty} />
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
        <ul className="space-y-1.5">
          {checks.map((c) => (
            <li key={c.text} className="flex gap-2">
              {c.ok ? (
                <Check size={22} className="shrink-0 text-[#4ade80]" aria-label={t('In Ordnung:', 'OK:')} />
              ) : (
                <AlertTriangle size={22} className="shrink-0 text-signal" aria-label={t('Achtung:', 'Warning:')} />
              )}
              {c.text}
            </li>
          ))}
          <li className="flex gap-2 font-bold">
            <Eye size={22} className="shrink-0 text-signal" aria-hidden />
            {t(
              'Liegt die gelbe 20 wirklich auf der 20? Wenn nicht, tippe im Bild auf die 20.',
              'Is the yellow 20 really on the 20? If not, tap the 20 in the image.'
            )}
          </li>
          {sideways && (
            <li className="flex gap-2">
              <RotateCw size={22} className="shrink-0 text-signal" aria-hidden />
              {t(
                'Das Gerät liegt quer, der Bildschirm nicht. Zählen geht so. Damit auch die Anzeige mitdreht, schalte im Kontrollzentrum die Ausrichtungssperre aus.',
                "The device is sideways but the screen isn't. Scoring still works. To rotate the display too, turn off the orientation lock in Control Center."
              )}
            </li>
          )}
        </ul>
      ) : (
        <p className="panel p-4" role="status">
          {t(
            'Suche das Board … Die ganze Scheibe muss im Bild sein, am besten ohne Darts.',
            'Looking for the board … The whole board must be in view, ideally without darts.'
          )}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        {searching ? (
          <button
            onClick={adjustByHand}
            className="btn col-span-2"
          >
            {t('Von Hand anpassen', 'Adjust by hand')}
          </button>
        ) : (
          <>
            <button onClick={() => turn(-1)} className="btn">
              <RotateCcw size={18} /> {t('20 nach links', '20 to the left')}
            </button>
            <button onClick={() => turn(1)} className="btn">
              <RotateCw size={18} /> {t('20 nach rechts', '20 to the right')}
            </button>
            <button onClick={snap} disabled={busy} className="btn">
              <Magnet size={18} /> {t('Einrasten', 'Snap')}
            </button>
            <button onClick={() => setSearching(true)} className="btn">
              <ScanSearch size={18} /> {t('Neu suchen', 'Search again')}
            </button>
          </>
        )}
        <button
          onClick={() => calibration && onDone(calibration)}
          disabled={!calibration || busy}
          className="btn-go col-span-2"
        >
          <Check size={20} /> {t('Passt, übernehmen', 'Looks good, use it')}
        </button>
      </div>
    </div>
  );
}

export default CalibrationPanel;
