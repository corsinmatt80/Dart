import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Circle, Square, Tags } from 'lucide-react';
import { useSound } from '../hooks/useSound';
import { navigateTo } from '../lib/navigation';
import { RADII, boardBounds, polar } from '../vision/board';
import { Calibration, MIN_CONFIDENCE } from '../vision/calibrate';
import { CalibrationClient } from '../vision/calibrationClient';
import { Change, ChangeDetector, ChangeState } from '../vision/changeDetector';
import { apply, invert, multiply, normalize, scaling, translation } from '../vision/homography';
import { CameraInfo, useWakeLock } from './useCamera';
import { grabFrame, grabGray, grabJpeg, zoneMask } from './frames';
import { Recording, newSession, recordingId } from './recordings';
import { useUploads } from './useUploads';

const SAMPLE_MS = 120;
const GRAY_SIZE = 240;
/** Darts ragen aus dem Board heraus, daher etwas Rand mitnehmen. */
const MARGIN_MM = 60;
/** Ab so viel Verschiebung stimmen Felder am Draht nicht mehr. */
const MOVED_MM = 2;

const STATE_TEXT: Record<ChangeState, string> = {
  bewegung: '🏃 Bewegung …',
  ruhig: '🎯 Bereit, wirf!',
  verdeckt: '🧍 Jemand steht davor',
};

/** Grösste Abweichung zweier Kalibrierungen am Double-Ring, in mm. */
function shiftMm(a: Calibration, b: Calibration): number {
  const G = invert(a.H);
  return Math.max(
    ...[0, 90, 180, 270].map((angle) => {
      const p = polar(angle, RADII.doubleOuter);
      const image = apply(b.H, p.x, p.y);
      const back = apply(G, image.x, image.y);
      return Math.hypot(back.x - p.x, back.y - p.y);
    })
  );
}

interface RecorderPanelProps {
  videoRef: RefObject<HTMLVideoElement>;
  info: CameraInfo;
  client: CalibrationClient;
  calibration: Calibration;
  onCalibration: (calibration: Calibration) => void;
  onRecalibrate: () => void;
}

function RecorderPanel({
  videoRef,
  info,
  client,
  calibration,
  onCalibration,
  onRecalibrate,
}: RecorderPanelProps) {
  const { playSound } = useSound();
  const [recording, setRecording] = useState(false);
  const [state, setState] = useState<ChangeState>('bewegung');
  const { add, saved, waiting, error: saveError, resetCount } = useUploads();
  const [moved, setMoved] = useState<Calibration | null>(null);
  const session = useRef({ name: '', count: 0, last: null as string | null });
  useWakeLock(recording);

  const rect = useMemo(
    () => boardBounds(calibration.H, info.width, info.height, MARGIN_MM),
    [calibration.H, info.width, info.height]
  );

  const capture = useCallback(
    async (kind: Recording['kind'], change: Change | null) => {
      const video = videoRef.current;
      if (!video) return;
      const s = session.current;
      const id = recordingId(++s.count);
      const before = s.last;
      s.last = id;
      const { image, width, height, scale } = await grabJpeg(video, rect);
      add(
        {
          session: s.name,
          id,
          time: new Date().toISOString(),
          kind,
          before,
          width,
          height,
          H: normalize(
            multiply(scaling(scale), multiply(translation(-rect.x, -rect.y), calibration.H))
          ),
          confidence: calibration.confidence,
          change: change && {
            x: change.box.x * width,
            y: change.box.y * height,
            width: change.box.width * width,
            height: change.box.height * height,
          },
          camera: info.label,
          videoSize: [info.width, info.height],
          label: null,
        },
        image
      );
      if (kind !== 'start') playSound('hit');

      // Hat sich das Handy oder das Board bewegt?
      const frame = grabFrame(video, 1280);
      const check = await client.run(frame.image, frame.scale, calibration.H);
      if (check && check.confidence >= MIN_CONFIDENCE && shiftMm(calibration, check) > MOVED_MM) {
        setMoved(check);
      }
    },
    [add, calibration, client, info, playSound, rect, videoRef]
  );

  useEffect(() => {
    if (!recording) return;
    const detector = new ChangeDetector(undefined, zoneMask(calibration.H, rect, GRAY_SIZE));
    let first = true;
    const timer = setInterval(() => {
      const video = videoRef.current;
      if (!video?.videoWidth || video.paused) return;
      const change = detector.push(grabGray(video, rect, GRAY_SIZE), performance.now());
      setState(detector.state);
      if (first && detector.state === 'ruhig') {
        first = false;
        void capture('start', null);
      }
      if (change) void capture('aenderung', change);
    }, SAMPLE_MS);
    return () => clearInterval(timer);
  }, [recording, rect, calibration.H, capture, videoRef]);

  const toggle = () => {
    if (!recording) {
      session.current = { name: newSession(), count: 0, last: null };
      resetCount();
      playSound('turn'); // schaltet auf iOS zugleich den Ton frei
    }
    setRecording(!recording);
  };

  return (
    <div className="space-y-3">
      {moved && (
        <div role="alert" className="rounded-lg border border-yellow-400 bg-yellow-600/40 p-3 text-white">
          <p className="mb-2 font-bold">Handy oder Board hat sich verschoben.</p>
          <button
            onClick={() => {
              onCalibration(moved);
              setMoved(null);
            }}
            className="w-full rounded-lg bg-yellow-500 px-3 py-2 font-bold text-black"
          >
            Neue Lage übernehmen
          </button>
        </div>
      )}

      {recording && (
        <div role="status" className="rounded-xl bg-white/10 p-4 text-center text-white">
          <p className="text-3xl font-black">{STATE_TEXT[state]}</p>
          <p className="mt-2 text-sm text-gray-300">
            Bei jedem Ton wurde ein Bild gespeichert. Wirf drei Darts, zieh sie, und weiter.
          </p>
        </div>
      )}

      <p className="text-center text-white">
        <b>{saved}</b> Bilder auf dem Mac
        {waiting > 0 && `, ${waiting} warten`}
      </p>
      {saveError && (
        <p role="alert" className="rounded-lg border border-red-400 bg-red-600/40 p-3 text-sm text-white">
          Speichern geht gerade nicht ({saveError}). Läuft der Server auf dem Mac noch? Die Bilder werden
          weiter versucht. Lass die Seite solange offen.
        </p>
      )}

      <button
        onClick={toggle}
        className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-4 text-lg font-bold text-white ${
          recording ? 'bg-red-600' : 'bg-green-600'
        }`}
      >
        {recording ? <Square size={20} /> : <Circle size={20} />}
        {recording ? 'Aufnahme beenden' : 'Aufnahme starten'}
      </button>
      <div className="grid grid-cols-2 gap-2">
        {recording ? (
          <button
            onClick={() => void capture('manuell', null)}
            className="col-span-2 flex items-center justify-center gap-2 rounded-lg bg-white/20 px-3 py-3 font-bold text-white"
          >
            <Camera size={18} /> Bild von Hand aufnehmen
          </button>
        ) : (
          <>
            <button onClick={onRecalibrate} className="rounded-lg bg-white/20 px-3 py-3 font-bold text-white">
              Neu ausrichten
            </button>
            <button
              onClick={() => navigateTo('aufnahmen')}
              disabled={waiting > 0}
              className="flex items-center justify-center gap-2 rounded-lg bg-white/20 px-3 py-3 font-bold text-white disabled:opacity-50"
            >
              <Tags size={18} /> Markieren
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default RecorderPanel;
