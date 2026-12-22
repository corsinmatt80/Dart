import { Suspense, lazy, useEffect, useState } from 'react';
import { ArrowLeft, Camera, ZoomIn } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { navigateTo, navigateToMenu } from '../lib/navigation';
import { Calibration } from '../vision/calibrate';
import { CalibrationClient } from '../vision/calibrationClient';
import BoardOverlay from './BoardOverlay';
import CalibrationPanel from './CalibrationPanel';
import PlacementSketch from './PlacementSketch';
import PlayPanel from './PlayPanel';
import { CameraZoom, useCamera } from './useCamera';
import { useT } from '../hooks/useT';

const RecorderPanel = import.meta.env.DEV ? lazy(() => import('./RecorderPanel')) : null;

/** Kamera aufstellen und Board ausrichten, danach Testwürfe aufnehmen oder spielen. */
function CameraPage({ mode }: { mode: 'aufnehmen' | 'spielen' }) {
  const { videoRef, status, error, info, devices, start, zoom, setZoom } = useCamera();
  const game = useAppStore((s) => s.gameState?.type);
  const mood = useAppStore(({ gameState: g }) =>
    g?.type === 'killer' && g.players[g.currentPlayerIndex].killer ? 'killer' : undefined
  );
  const [client, setClient] = useState<CalibrationClient | null>(null);
  const [overlay, setOverlay] = useState<SVGSVGElement | null>(null);
  const [calibration, setCalibration] = useState<Calibration | null>(null);
  const [calibrating, setCalibrating] = useState(true);
  const t = useT();

  useEffect(() => {
    const next = new CalibrationClient();
    setClient(next);
    return () => next.dispose();
  }, []);

  // Andere Kamera oder gedrehtes Handy: die alte Lage gilt nicht mehr
  // Auch gezoomt sitzt das Board anders im Bild
  const view = info && `${info.deviceId}/${info.width}x${info.height}/${zoom?.value ?? 1}`;
  useEffect(() => {
    setCalibration(null);
    setCalibrating(true);
  }, [view]);

  const playing = mode === 'spielen' && !calibrating;
  const ready = status === 'bereit' && info && client;
  // Schon beim Starten sichtbar: iOS spielt versteckte Videos nicht zuverlässig ab
  const showVideo = status === 'startet' || status === 'bereit';
  const inGame = mode === 'spielen' && game;
  const title = !ready
    ? t('Handy aufstellen', 'Set up the phone')
    : calibrating
      ? t('Board ausrichten', 'Align the board')
      : t('Testwürfe aufnehmen', 'Record test throws');

  return (
    <main
      data-world={inGame ? game : undefined}
      data-mood={inGame && playing ? mood : undefined}
      className="min-h-dvh"
    >
      {/* Im Spiel läuft das Bild winzig hinter der Anzeige weiter: zu sehen ist es nicht,
          aber ausgeblendet oder ausserhalb des Bildschirms könnte iOS es anhalten. */}
      <div className={playing ? '' : 'mx-auto max-w-5xl px-4 pb-6'}>
        {!playing && (
          <header className="flex items-center gap-1 py-2">
            <button
              onClick={() => (inGame ? navigateTo(game) : navigateToMenu())}
              aria-label={inGame ? t('Zurück zum Spiel', 'Back to game') : t('Zurück zum Menü', 'Back to menu')}
              className="icon-btn -ml-2"
            >
              <ArrowLeft size={24} />
            </button>
            <h1 className="font-display text-3xl font-bold leading-none">{title}</h1>
          </header>
        )}

        <div className={playing ? '' : 'grid items-start gap-4 landscape:grid-cols-2'}>
          <div
            className={
              !showVideo
                ? 'hidden'
                : playing
                  ? 'fixed left-0 top-0 h-2 w-2 overflow-hidden'
                  : 'relative mx-auto w-fit overflow-hidden rounded-2xl bg-black'
            }
          >
            <video
              ref={videoRef}
              playsInline
              muted
              className={playing ? 'h-full w-full' : 'block max-h-[50dvh] max-w-full landscape:max-h-[82dvh]'}
            />
            {info && !playing && (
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
            <div className="space-y-5 landscape:col-span-2 landscape:grid landscape:grid-cols-2 landscape:items-center landscape:gap-x-8 landscape:space-y-0">
              <PlacementSketch />
              <div className="space-y-5">
                <ul className="list-disc space-y-2 pl-5 marker:text-accent landscape:text-sm">
                  <li>{t('Auf ein Stativ, 1 bis 1,5 m vor dem Board und etwa auf Bull-Höhe', 'On a stand, 1 to 1.5 m from the board, roughly at bull height')}</li>
                  <li>{t('Neben die Wurfbahn, Rückkamera zum Board, Bildschirm zu dir', 'Beside the throwing line, rear camera facing the board, screen facing you')}</li>
                  <li>{t('Hochkant oder quer, die ganze Scheibe muss im Bild sein', 'Portrait or landscape, the whole board must be in view')}</li>
                  <li>{t('Gutes Licht und am besten am Ladekabel', 'Good light, ideally plugged in')}</li>
                </ul>
                {error && (
                  <p role="alert" className="rounded-xl bg-stop p-4 text-white">
                    {error}
                  </p>
                )}
                <button onClick={() => void start()} disabled={status === 'startet'} className="btn-go w-full">
                  <Camera size={22} /> {status === 'startet' ? t('Startet …', 'Starting …') : t('Kamera starten', 'Start camera')}
                </button>
              </div>
            </div>
          )}

          {ready && calibrating && (
            <div className="space-y-4">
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
              <ZoomControl zoom={zoom} onZoom={setZoom} />
              <label className="block text-sm text-muted">
                {t('Kamera', 'Camera')} ({info.width} × {info.height})
                <select
                  value={info.deviceId}
                  onChange={(e) => void start(e.target.value)}
                  className="field mt-1"
                >
                  {devices.map((d, i) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || `${t('Kamera', 'Camera')} ${i + 1}`}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {ready && calibration && playing && (
            <PlayPanel
              videoRef={videoRef}
              info={info}
              calibration={calibration}
              onMove={setCalibration}
              onRecalibrate={() => setCalibrating(true)}
            />
          )}

          {ready && calibration && !calibrating && !playing && RecorderPanel && (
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
          )}
        </div>
      </div>
    </main>
  );
}

/** Das Board soll das Bild möglichst füllen: so zählt jeder Pixel. */
function ZoomControl({ zoom, onZoom }: { zoom: CameraZoom | null; onZoom: (value: number) => void }) {
  const t = useT();
  // Erst beim Loslassen neu ausrichten, nicht bei jedem Schritt
  const [draft, setDraft] = useState<number | null>(null);
  if (!zoom)
    return (
      <p className="text-sm text-muted">
        {t(
          'Zoom bietet dieser Browser nicht an. Ist das Board zu klein, wähle unten eine andere Rückkamera (z. B. Tele) oder stell das Handy näher.',
          'This browser offers no zoom. If the board is too small, pick another rear camera below (e.g. telephoto) or move the phone closer.'
        )}
      </p>
    );
  const value = draft ?? zoom.value;
  const commit = () => {
    if (draft !== null && draft !== zoom.value) onZoom(draft);
    setDraft(null);
  };
  const steps = [zoom.min, 2, 3].filter((z, i) => i === 0 || (z > zoom.min && z <= zoom.max));
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-3 text-sm text-muted">
        <ZoomIn size={18} className="shrink-0" />
        <span className="sr-only">{t('Zoom', 'Zoom')}</span>
        <input
          type="range"
          min={zoom.min}
          max={zoom.max}
          step={zoom.step}
          value={value}
          onChange={(e) => setDraft(Number(e.target.value))}
          onPointerUp={commit}
          onKeyUp={commit}
          onBlur={commit}
          className="h-10 flex-1 accent-accent"
        />
        <span className="w-12 text-right font-bold tabular-nums text-fg">{value.toFixed(1)}×</span>
      </label>
      <div className="flex gap-2">
        {steps.map((z) => (
          <button
            key={z}
            onClick={() => onZoom(z)}
            aria-pressed={Math.abs(zoom.value - z) < 0.05}
            className={`btn min-h-10 flex-1 py-1 text-sm ${Math.abs(zoom.value - z) < 0.05 ? 'border-accent' : ''}`}
          >
            {z.toFixed(z % 1 ? 1 : 0)}×
          </button>
        ))}
      </div>
    </div>
  );
}

export default CameraPage;
