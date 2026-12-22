import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Monitor, Play, Smartphone, Unplug } from 'lucide-react';
import DartInput from '../components/DartInput';
import EventBanner from '../components/EventBanner';
import GameOverModal from '../components/GameOverModal';
import LanguageSwitch from '../components/LanguageSwitch';
import GameBoard from '../games/GameBoard';
import Leaderboard from '../games/cricket/Leaderboard';
import { GameState, logicFor } from '../games/logic';
import { gameRegistry } from '../games/registry';
import { HitData } from '../games/types';
import { useT } from '../hooks/useT';
import { navigateTo, navigateToMenu } from '../lib/navigation';
import { useAppStore } from '../store/appStore';
import { hitLabel } from '../vision/board';
import { DartSlot, Sheet } from '../camera/parts';
import { isOver, shownState } from '../camera/turn';
import { CameraView, cameraUrl, sendCommand, startDisplay, stop, useLink } from './link';

/** Laptop: QR-Code fürs Handy, danach das Spiel gross. */
export function DisplayPage() {
  const { role, status, id } = useLink();
  const state = useAppStore((s) => s.gameState);
  const t = useT();

  useEffect(() => {
    if (useLink.getState().role !== 'anzeige') startDisplay();
  }, []);

  const running = state?.gamePhase === 'playing' ? state : null;
  const connected = status === 'verbunden';

  return (
    <main className="mx-auto min-h-dvh max-w-4xl px-4 pb-8">
      <header className="flex items-center gap-1 py-2">
        <button onClick={navigateToMenu} aria-label={t('Zurück zum Menü', 'Back to menu')} className="icon-btn -ml-2">
          <ArrowLeft size={24} />
        </button>
        <h1 className="flex-1 font-display text-3xl font-bold leading-none">
          {t('Anzeige am Laptop', 'Laptop display')}
        </h1>
        <LanguageSwitch />
      </header>

      <div className="grid items-center gap-8 pt-4 md:grid-cols-[auto_1fr]">
        <div className="mx-auto rounded-2xl bg-white p-4">
          {role === 'anzeige' && id ? (
            <QRCodeSVG value={cameraUrl(id)} size={240} aria-label={t('QR-Code für das Handy', 'QR code for the phone')} />
          ) : (
            <div className="h-[240px] w-[240px]" />
          )}
        </div>

        <div className="space-y-5">
          <p
            role="status"
            className={`flex items-center gap-2 rounded-xl p-3 font-bold ${connected ? 'bg-go text-white' : 'bg-panel'}`}
          >
            <Smartphone size={20} />
            {connected
              ? t('Handy verbunden', 'Phone connected')
              : status === 'getrennt'
                ? t('Verbindung weg, das Handy verbindet sich neu …', 'Connection lost, the phone will reconnect …')
                : t('Warte auf das Handy …', 'Waiting for the phone …')}
          </p>
          <ol className="list-decimal space-y-2 pl-5 marker:font-bold marker:text-accent">
            <li>{t('Handy und Laptop im selben WLAN', 'Phone and laptop on the same Wi-Fi')}</li>
            <li>{t('QR-Code mit der Handy-Kamera scannen', 'Scan the QR code with the phone camera')}</li>
            <li>{t('Am Handy Kamera starten, Board ausrichten, los', 'On the phone: start camera, align the board, go')}</li>
          </ol>
          <p className="text-sm text-muted">
            {t(
              'Das Handy erkennt die Darts und schickt sie hierher. Korrigieren geht an beiden Geräten.',
              'The phone detects the darts and sends them here. You can correct on either device.'
            )}
          </p>

          {running ? (
            <button data-world={running.type} onClick={() => navigateTo(running.type)} className="btn w-full justify-start">
              <Play size={20} className="shrink-0 fill-accent text-accent" />
              <span className="flex-1 truncate text-left">
                {t(`${gameRegistry[running.type].title} läuft`, `${gameRegistry[running.type].title} running`)}
              </span>
            </button>
          ) : (
            <button onClick={navigateToMenu} className="btn-go w-full">
              {t('Spiel wählen', 'Choose game')}
            </button>
          )}
          <button onClick={() => { stop(); navigateToMenu(); }} className="btn w-full border-transparent bg-transparent">
            <Unplug size={18} /> {t('Verbindung beenden', 'End connection')}
          </button>
        </div>
      </div>
    </main>
  );
}

/** Laptop, während am Handy mit Kamera gespielt wird. */
export function CameraDisplay({ view }: { view: CameraView }) {
  const state = useAppStore((s) => s.gameState);
  const before = useAppStore((s) => s.history[s.history.length - 1]);
  if (!state) return null;
  return <Display view={view} state={state} before={before} />;
}

function Display({ view, state, before }: { view: CameraView; state: GameState; before?: GameState }) {
  const startNewLeg = useAppStore((s) => s.startNewLeg);
  const t = useT();
  const miss = t('Daneben', 'Miss');
  const [editing, setEditing] = useState<number | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const { turn, status } = view;
  const shown = shownState(state, turn, before);
  const thrower = state.players[turn.player];
  const slots = turn.pulled ? [] : turn.darts;
  const over = isOver(turn);
  const mood = shown.type === 'killer' && shown.players[shown.currentPlayerIndex].killer ? 'killer' : undefined;

  const choose = (hit: HitData | null) => {
    sendCommand({ type: 'dart', index: editing!, hit });
    setEditing(null);
  };

  return (
    <main data-world={state.type} data-mood={mood} className="flex h-dvh gap-3 p-3">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        {(!turn.pulled || turn.darts.some((d) => d.filled)) && <EventBanner event={state.lastEvent} />}
        <div className="min-h-0 flex-1">
          <GameBoard state={shown} />
        </div>
      </div>

      <div className="flex w-80 shrink-0 flex-col gap-2 xl:w-96">
        <p
          role="status"
          className={`flex min-h-24 items-center justify-center rounded-xl px-2 text-center font-display text-5xl font-bold leading-none ${status.className}`}
        >
          <span className="line-clamp-2 break-words">{status.text}</span>
        </p>

        <div className="mt-auto">
          {turn.pulled && turn.darts.length > 0 ? (
            <button onClick={() => setReviewing(true)} className="btn mb-1 w-full px-3 text-sm">
              <span className="truncate">
                {thrower.name}: {turn.darts.map((d) => hitLabel(d.hit, miss)).join(', ')}
              </span>
              <span className={`shrink-0 ${turn.darts.some((d) => d.unsure) ? 'text-signal' : 'text-muted'}`}>
                {turn.darts.some((d) => d.unsure) ? t('Bitte prüfen', 'Please check') : t('Falsch?', 'Wrong?')}
              </span>
            </button>
          ) : (
            <p className="mb-1 truncate text-center text-sm text-muted">
              {slots.length > 0 && thrower
                ? t(`${thrower.name}. Falsch? Feld anklicken`, `${thrower.name}. Wrong? Click the dart`)
                : t('Die Darts erscheinen hier', 'Darts appear here')}
            </p>
          )}
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: Math.max(3, slots.length) }, (_, i) =>
              slots[i] ? (
                <DartSlot key={`${i}-${hitLabel(slots[i].hit)}`} dart={slots[i]} onClick={() => setEditing(i)} />
              ) : (
                <div key={i} className="h-[4.5rem] rounded-xl border-2 border-dashed border-line" />
              )
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setEditing(-1)} disabled={turn.waiting || (over && !turn.pulled)} className="btn px-2 leading-tight">
            {t('Dart eintragen', 'Add dart')}
          </button>
          <button onClick={() => sendCommand({ type: 'naechster' })} disabled={turn.pulled} className="btn px-2">
            {t('Nächster', 'Next')}
          </button>
        </div>
        <button onClick={() => navigateTo('anzeige')} className="flex items-center justify-center gap-2 py-1 text-sm text-muted">
          <Monitor size={16} /> {t('Mit dem Handy verbunden', 'Connected to the phone')}
        </button>
      </div>

      {reviewing && turn.pulled && (
        <Sheet label={t(`${thrower.name}: Welcher Dart stimmt nicht?`, `${thrower.name}: Which dart is wrong?`)} onClose={() => setReviewing(false)}>
          <div className="grid grid-cols-3 gap-2">
            {turn.darts.map((dart, i) => (
              <DartSlot
                key={i}
                dart={dart}
                onClick={() => {
                  setReviewing(false);
                  setEditing(i);
                }}
              />
            ))}
          </div>
        </Sheet>
      )}

      {editing !== null && (
        <Sheet
          label={editing < 0 ? t('Welches Feld?', 'Which field?') : t(`Dart ${editing + 1}: Was war es wirklich?`, `Dart ${editing + 1}: What was it really?`)}
          onClose={() => setEditing(null)}
        >
          <DartInput onHit={choose} />
          {editing >= 0 && (
            <button onClick={() => choose(null)} className="btn border-transparent bg-stop text-white">
              {t('War kein Dart', 'Not a dart')}
            </button>
          )}
        </Sheet>
      )}

      {editing === null && (
        <GameOverModal state={state}>
          {state.type === 'cricket' && <Leaderboard state={state} />}
          {logicFor(state).nextLeg && (
            <button onClick={startNewLeg} className="btn-main">
              {t('Neues Leg starten', 'Start new leg')}
            </button>
          )}
          <button onClick={() => setEditing(turn.darts.map((d) => d.counted).lastIndexOf(true))} className="btn">
            {t('Letzten Dart korrigieren', 'Correct last dart')}
          </button>
        </GameOverModal>
      )}
    </main>
  );
}
