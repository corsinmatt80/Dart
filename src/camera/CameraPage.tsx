import { Suspense, lazy, useEffect, useState } from 'react';
import { ArrowLeft, Camera } from 'lucide-react';
import { gameRegistry } from '../games/registry';
import { useAppStore } from '../store/appStore';
import { navigateToMenu } from '../lib/navigation';
import { Calibration } from '../vision/calibrate';
import { CalibrationClient } from '../vision/calibrationClient';
import BoardOverlay from './BoardOverlay';
import CalibrationPanel from './CalibrationPanel';
import PlayPanel from './PlayPanel';
import { useCamera } from './useCamera';

const RecorderPanel = import.meta.env.DEV ? lazy(() => import('./RecorderPanel')) : null;

/** Kamera aufstellen und Board ausrichten, danach Testwürfe aufnehmen oder spielen. */
function CameraPage({ mode }: { mode: 'aufnehmen' | 'spielen' }) {
  const { videoRef, status, error, info, devices, start } = useCamera();
  const game = useAppStore((s) => s.gameState?.type);
  const [client, setClient] = useState<CalibrationClient | null>(null);
  const [overlay, setOverlay] = useState<SVGSVGElement | null>(null);
  const [calibration, setCalibration] = useState<Calibration | null>(null);
  const [calibrating, setCalibrating] = useState(true);

  useEffect(() => {
    const next = new CalibrationClient();
    setClient(next);
    return () => next.dispose();
  }, []);

  // Andere Kamera oder gedrehtes Handy: die alte Lage gilt nicht mehr
  const view = info && `${info.deviceId}/${info.width}x${info.height}`;
  useEffect(() => {
    setCalibration(null);
    setCalibrating(true);
  }, [view]);

  // Schon beim Starten sichtbar: iOS spielt versteckte Videos nicht zuverlässig ab
  const showVideo = status === 'startet' || status === 'bereit';
  const playing = mode === 'spielen' && !calibrating;
  const ready = status === 'bereit' && info && client;
  const title = !ready
    ? 'Kamera'
    : calibrating
      ? '1. Board ausrichten'
      : mode === 'aufnehmen'
        ? '2. Testwürfe aufnehmen'
        : `${game ? gameRegistry[game].title : 'Spielen'} mit Kamera`;

  return (
    <div className="min-h-screen bg-dark p-4">
      <div className="mx-auto max-w-5xl">
        <div className="mb-3 flex items-center gap-3">
          <button
            onClick={navigateToMenu}
            aria-label="Zurück zum Menü"
            className="rounded-lg bg-white/10 p-2 text-white"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-bold text-accent">
            {title}
          </h1>
        </div>

        <div className={playing ? 'space-y-3' : 'grid items-start gap-4 landscape:grid-cols-2'}>
          <div
            className={`relative mx-auto w-fit overflow-hidden rounded-lg bg-black ${showVideo ? '' : 'hidden'}`}
          >
            <video
              ref={videoRef}
              playsInline
              muted
              className={`block max-w-full ${playing ? 'max-h-24' : 'max-h-[60vh] landscape:max-h-[80vh]'}`}
            />
            {info && (
              <svg
                ref={setOverlay}
                viewBox={`0 0 ${info.width} ${info.height}`}
                className="absolute inset-0 h-full w-full"
              >
                {!calibrating && calibration && <BoardOverlay H={calibration.H} color="#4ade80" />}
              </svg>
            )}
          </div>

          {!ready && (
            <div className="rounded-xl border border-white/20 bg-white/10 p-5 text-white landscape:col-span-2">
              <h2 className="mb-2 text-lg font-bold">So stellst du das Handy auf</h2>
              <ul className="mb-4 list-disc space-y-1 pl-5 text-sm text-gray-200">
                <li>Auf ein Stativ, 1–1,5 m vor dem Board und etwa auf Bull-Höhe</li>
                <li>Seitlich neben der Wurfbahn, Rückkamera zum Board, Bildschirm zu dir</li>
                <li>Aufrecht, sodass die 20 im Bild oben ist</li>
                <li>Gutes Licht und am besten am Ladekabel</li>
              </ul>
              {error && (
                <p role="alert" className="mb-4 rounded-lg border border-red-400 bg-red-600/40 p-3 text-sm">
                  {error}
                </p>
              )}
              <button
                onClick={() => void start()}
                disabled={status === 'startet'}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-4 text-lg font-bold disabled:opacity-50"
              >
                <Camera size={20} /> {status === 'startet' ? 'Startet …' : 'Kamera starten'}
              </button>
            </div>
          )}

          {ready && (
            <div className="space-y-3">
              {calibrating ? (
                <CalibrationPanel
                  key={view}
                  videoRef={videoRef}
                  overlay={overlay}
                  client={client}
                  initial={calibration}
                  onDone={(c) => {
                    setCalibration(c);
                    setCalibrating(false);
                  }}
                />
              ) : (
                calibration &&
                (mode === 'spielen' ? (
                  <PlayPanel
                    videoRef={videoRef}
                    info={info}
                    calibration={calibration}
                    onMove={setCalibration}
                    onRecalibrate={() => setCalibrating(true)}
                  />
                ) : (
                  RecorderPanel && (
                    <Suspense fallback={null}>
                  <RecorderPanel
                    videoRef={videoRef}
                    info={info}
                    client={client}
                    calibration={calibration}
                    onCalibration={setCalibration}
                    onRecalibrate={() => setCalibrating(true)}
                  />
                    </Suspense>
                  )
                ))
              )}
              {calibrating && (
                <label className="block text-sm text-gray-300">
                  Kamera ({info.width} × {info.height})
                  <select
                    value={info.deviceId}
                    onChange={(e) => void start(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/30 bg-gray-800 px-3 py-2 text-base text-white"
                  >
                    {devices.map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Kamera ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CameraPage;
