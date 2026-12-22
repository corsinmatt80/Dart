import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Crosshair, Menu, Monitor, Play, Tags } from 'lucide-react';
import DartInput from '../components/DartInput';
import EventBanner from '../components/EventBanner';
import GameOverModal from '../components/GameOverModal';
import SoundButton from '../components/SoundButton';
import GameBoard from '../games/GameBoard';
import Motif from '../games/Motif';
import Leaderboard from '../games/cricket/Leaderboard';
import { GameState, logicFor } from '../games/logic';
import { HitData } from '../games/types';
import { useGameActions } from '../hooks/useGameActions';
import { useSound } from '../hooks/useSound';
import { useSpeak } from '../hooks/useSpeak';
import { leaveCamera, navigateTo, navigateToMenu } from '../lib/navigation';
import { useAppStore } from '../store/appStore';
import { tr, useT } from '../hooks/useT';
import { boardBounds, hitAt, hitLabel, wireDistance } from '../vision/board';
import { Calibration } from '../vision/calibrate';
import { ChangeDetector, ChangeState, PullWatcher } from '../vision/changeDetector';
import { apply, invert, multiply, normalize, scaling, translation } from '../vision/homography';
import type { Box } from '../vision/findTip';
import type { BoardEvent } from '../vision/throwTracker';
import type { TrackerRequest } from '../vision/tracker.worker';
import { grabCrop, grabGray, zoneMask } from './frames';
import ShareThrows from './ShareThrows';
import { DartSlot, Sheet } from './parts';
import { Command, onCommand, sendView, stop as stopLink, useLink } from '../remote/link';
import { Turn, addDart, correctDart, isOver, newTurn, pull, removeDart, shownState, startTurn } from './turn';
import { CameraInfo, useWakeLock } from './useCamera';
import { ON_MAC, Shot, useGameRecorder } from './useGameRecorder';

const SAMPLE_MS = 120;
const GRAY_SIZE = 240;
/** So lange nach einem unklaren Bild folgt der zweite Blick. */
const SECOND_LOOK_MS = 1200;
/** Vielleicht war nur noch eine Hand im Bild: da lohnt es sich, früher nachzusehen. */
const LOOK_AGAIN_MS = 500;
const MAX_LOOKS = 4;
const MARGIN_MM = 60;
/** Näher am Draht lohnt sich ein Blick aufs Board. */
const CLOSE_MM = 2;

interface PlayPanelProps {
  videoRef: RefObject<HTMLVideoElement>;
  info: CameraInfo;
  calibration: Calibration;
  /** Das Handy ist etwas verrutscht, die Lage wurde nachgeführt */
  onMove: (calibration: Calibration) => void;
  onRecalibrate: () => void;
}

function PlayPanel(props: PlayPanelProps) {
  const state = useAppStore((s) => s.gameState);
  const linked = useLink((s) => s.role === 'kamera' && s.status === 'verbunden');
  const t = useT();
  if (!state) {
    return (
      <div className="relative z-10 flex min-h-dvh flex-col items-center justify-center gap-6 bg-bg p-6 text-center">
        <p className="text-lg">
          {linked
            ? t(
                'Wähle ein neues Spiel, hier oder am Laptop. Die Kamera bleibt ausgerichtet.',
                'Choose a new game, here or on the laptop. The camera stays aligned.'
              )
            : t(
                'Starte zuerst ein Spiel, dann geht es hier mit der Kamera weiter.',
                'Start a game first, then continue here with the camera.'
              )}
        </p>
        <button onClick={navigateToMenu} className="btn-go w-full max-w-sm">
          {t('Spiel auswählen', 'Choose game')}
        </button>
      </div>
    );
  }
  return <CameraGame {...props} state={state} />;
}

function CameraGame({
  videoRef,
  info,
  calibration,
  onMove,
  onRecalibrate,
  state,
}: PlayPanelProps & { state: GameState }) {
  const { throwDart } = useGameActions();
  const { playSound } = useSound();
  const { speak } = useSpeak();
  const t = useT();
  const miss = t('Daneben', 'Miss');
  const startNewLeg = useAppStore((s) => s.startNewLeg);
  const before = useAppStore((s) => s.history[s.history.length - 1]);
  const handlers = useRef({ throwDart, speak, onMove });
  handlers.current = { throwDart, speak, onMove };
  const [running, setRunning] = useState(false);
  const [boardState, setBoardState] = useState<ChangeState>('bewegung');
  const [prepared, setPrepared] = useState(false);
  const [lost, setLost] = useState(false);
  /** Welcher Dart gerade korrigiert wird; -1 = einen fehlenden ergänzen */
  const [editing, setEditing] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  /** Darts des vorigen Spielers ansehen */
  const [reviewing, setReviewing] = useState(false);
  const [turn, setTurnState] = useState<Turn>(() => newTurn());
  const turnRef = useRef(turn);
  const setTurn = useCallback((next: Turn) => {
    turnRef.current = next;
    setTurnState(next);
  }, []);
  /** Darts sind gezogen: sofort den Nächsten zeigen und ansagen. */
  const nextPlayer = useCallback(() => {
    const next = pull(turnRef.current);
    if (next === turnRef.current) return;
    setTurn(next);
    const { gameState } = useAppStore.getState();
    if (gameState?.gamePhase === 'playing')
      handlers.current.speak(dran(gameState.players[gameState.currentPlayerIndex].name));
  }, [setTurn]);
  useWakeLock(running);
  const { begin, save, correct, saved, waiting, error: saveError, stored } = useGameRecorder(info);

  // Ausschnitt und Startlage bleiben für die Dauer des Spiels fest; ein
  // verrutschtes Handy gleicht der Tracker selbst aus
  const start = useRef(calibration);
  const rect = useMemo(
    () => boardBounds(start.current.H, info.width, info.height, MARGIN_MM),
    [info.width, info.height]
  );

  const handle = useCallback(
    (event: BoardEvent, scale: number, shot: Shot, final: boolean) => {
      const { throwDart, onMove } = handlers.current;
      const p =
        event.type === 'dart' || event.type === 'unklar'
          ? apply(invert(event.H), event.found.tip.x, event.found.tip.y)
          : null;
      // Der zweite Blick entscheidet; gespeichert wird nur, was etwas Neues sagt
      const pending = !final && event.type === 'unklar';
      const repeated = final && (event.type === 'nichts' || event.type === 'verloren');
      const recording = pending || repeated ? undefined : save(shot, event, p && hitAt(p));
      setLost(event.type === 'verloren');
      if (event.type === 'verloren') return;
      onMove({
        ...start.current,
        H: normalize(multiply(translation(rect.x, rect.y), multiply(scaling(1 / scale), event.H))),
      });

      if (event.type === 'gezogen') nextPlayer();
      let next = turnRef.current;
      if (event.type === 'dart') {
        if (event.gezogen) next = pull(next);
        next = addDart(next, hitAt(p!), wireDistance(p!) < CLOSE_MM, throwDart, recording);
      } else if (event.type === 'unklar' && final) {
        // Lieber das wahrscheinlichste Feld zählen als nachfragen: falsch lässt es sich antippen
        next = addDart(next, hitAt(p!), true, throwDart, recording);
      }
      if (next !== turnRef.current) setTurn(next);
    },
    [rect, save, setTurn, nextPlayer]
  );

  useEffect(() => {
    if (!running) return;
    const worker = new Worker(new URL('../vision/tracker.worker.ts', import.meta.url), { type: 'module' });
    const zone = zoneMask(start.current.H, rect, GRAY_SIZE);
    const detector = new ChangeDetector(undefined, zone);
    const watcher = new PullWatcher(zone);
    let scale = 1;
    let first = true;
    let startH = start.current.H;
    // Der Worker antwortet auf jedes Bild genau einmal und der Reihe nach
    const shots: { shot: Shot; final: boolean }[] = [];
    let secondLook = 0;
    let looks = 0;
    worker.onmessage = ({ data }: MessageEvent<BoardEvent>) => {
      const { shot, final } = shots.shift()!;
      handle(data, scale, shot, final);
      if (data.type === 'dart') watcher.arm();
      if (data.type === 'gezogen') watcher.reset();
      looks = final ? looks + 1 : 0;
      const settled = data.type === 'dart' || data.type === 'gezogen' || (final && data.type === 'unklar');
      if (settled || shots.length || looks >= MAX_LOOKS) return;
      const again = () => {
        if (detector.state === 'ruhig') look(shot.change!, true);
        else secondLook = window.setTimeout(again, SAMPLE_MS);
      };
      secondLook = window.setTimeout(again, (data.type === 'unklar' ? SECOND_LOOK_MS : LOOK_AGAIN_MS) * 2 ** looks);
    };
    worker.onerror = (e) => {
      shots.shift();
      console.error('Erkennung fehlgeschlagen:', e.message);
    };
    const send = (request: TrackerRequest) => worker.postMessage(request, [request.image.data.buffer]);
    const plain = ({ data, width, height }: { data: Uint8ClampedArray; width: number; height: number }) => ({
      data,
      width,
      height,
    });

    /** Wertet das aktuelle Bild aus; `box` relativ zum Ausschnitt, beim zweiten Blick in Pixeln */
    const look = (box: Box, final: boolean) => {
      const video = videoRef.current;
      if (!video?.videoWidth || video.paused) return;
      clearTimeout(secondLook);
      const { image, jpeg } = grabCrop(video, rect);
      const { width, height } = image;
      const change = final
        ? box
        : { x: box.x * width, y: box.y * height, width: box.width * width, height: box.height * height };
      const blob = jpeg();
      blob.catch(() => {}); // wird gemeldet, falls das Bild gespeichert werden soll
      shots.push({ shot: { image: blob, width, height, H: startH, change }, final });
      send({ image: plain(image), change, final });
    };

    const timer = setInterval(() => {
      const video = videoRef.current;
      // iOS hält das Bild an, wenn man kurz die App wechselt
      if (video?.paused) void video.play().catch(() => {});
      if (!video?.videoWidth || video.paused) return;
      const gray = grabGray(video, rect, GRAY_SIZE);
      const change = detector.push(gray, performance.now());
      // Wird gerade noch ein Dart ausgewertet, gehört er zu dieser Aufnahme
      if (!shots.length && watcher.push(gray, detector.state === 'ruhig')) nextPlayer();
      setBoardState(detector.state);
      if (first && detector.state === 'ruhig') {
        first = false;
        const crop = grabCrop(video, rect);
        scale = crop.scale;
        const H = normalize(
          multiply(scaling(scale), multiply(translation(-rect.x, -rect.y), start.current.H))
        );
        const { width, height } = crop.image;
        save({ image: crop.jpeg(), width, height, H, change: null }, null, null);
        startH = H;
        send({ image: plain(crop.image), H });
        setPrepared(true);
      } else if (change) {
        look(change.box, false);
      }
    }, SAMPLE_MS);
    return () => {
      clearInterval(timer);
      clearTimeout(secondLook);
      worker.terminate();
      setPrepared(false);
    };
  }, [running, rect, handle, nextPlayer, save, videoRef]);

  // Neues Leg, „Nochmal spielen“ oder „Wurf zurücknehmen“ im Gewinner-Fenster
  const wasEnded = useRef(state.gamePhase === 'ended');
  useEffect(() => {
    const ended = state.gamePhase === 'ended';
    if (wasEnded.current && !ended) {
      const { current } = turnRef;
      if (useAppStore.getState().history.length === 0) {
        setTurn(newTurn(!current.pulled));
      } else {
        const last = current.darts.map((d) => d.counted).lastIndexOf(true);
        setTurn({ ...current, darts: current.darts.slice(0, last) });
      }
    }
    wasEnded.current = ended;
  }, [state.gamePhase, setTurn]);

  const finishEdit = (next: Turn) => {
    // Die Korrektur hat den Zug schon selbst neu gerechnet
    wasEnded.current = useAppStore.getState().gameState?.gamePhase === 'ended';
    setTurn(next);
    setEditing(null);
    playSound('turn');
  };
  const choose = (index: number, hit: HitData | null) => {
    const dart = turnRef.current.darts[index];
    if (hit === null) {
      if (!dart) return;
      correct(dart.recording, 'kein Dart');
      finishEdit(removeDart(turnRef.current, index));
      return;
    }
    if (index >= 0 && !dart) return;
    if (index >= 0) correct(dart.recording, hit);
    finishEdit(index < 0 ? addDart(turnRef.current, hit, false) : correctDart(turnRef.current, index, hit));
  };
  // Korrekturen vom Laptop
  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  useEffect(() => {
    onCommand((command: Command) => {
      if (command.type === 'naechster') nextPlayer();
      else chooseRef.current(command.index, command.hit);
    });
    return () => onCommand(null);
  }, [nextPlayer]);
  const linked = useLink((s) => s.role === 'kamera');
  const linkStatus = useLink((s) => s.status);

  const shown = shownState(state, turn, before);
  const thrower = state.players[turn.player];
  const current = state.players[state.currentPlayerIndex];
  // Nach dem Ziehen gehören die Felder schon dem Nächsten
  const slots = turn.pulled ? [] : turn.darts;
  const over = isOver(turn);
  const needsPull = turn.waiting || (over && !turn.pulled);
  const status = !prepared
    ? { text: t('Board merken …', 'Learning board …'), className: 'bg-panel' }
    : lost
      ? { text: t('Board nicht gefunden', 'Board not found'), className: 'bg-stop text-white' }
      : turn.pulled
        ? { text: t(`${current.name} ist dran`, `${current.name}'s turn`), className: 'bg-go text-white' }
        : boardState === 'verdeckt'
        ? { text: t('Jemand steht davor', 'Someone is in the way'), className: 'bg-panel' }
        : needsPull
          ? { text: t(`Darts ziehen${thrower ? `, ${thrower.name}` : ''}`, `Pull darts${thrower ? `, ${thrower.name}` : ''}`), className: 'bg-signal text-black' }
          : boardState === 'bewegung'
            ? { text: t('Moment …', 'One moment …'), className: 'bg-panel' }
            : { text: t('Wirf!', 'Throw!'), className: 'bg-go text-white' };
  useEffect(() => {
    sendView(running ? { turn, status } : null);
  }, [running, turn, status.text, status.className]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => sendView(null), []);
  const turnPoints = turn.darts.reduce((sum, d) => sum + (d.counted ? d.hit.points : 0), 0);

  const review = ON_MAC ? (
    <div className="text-center text-sm text-muted">
      <button
        onClick={() => navigateTo('aufnahmen')}
        disabled={waiting > 0 || saved === 0}
        className="btn mb-1 w-full text-base"
      >
        <Tags size={18} /> {t('Würfe prüfen', 'Review throws')}
      </button>
      <p role="status">
        {t(`${saved} Bilder auf dem Mac`, `${saved} images on the Mac`)}
        {waiting > 0 && t(`, ${waiting} warten`, `, ${waiting} waiting`)}
        {saveError && t(' (Mac nicht erreichbar, wird weiter versucht)', ' (Mac not reachable, retrying)')}
      </p>
    </div>
  ) : (
    <ShareThrows saved={stored} />
  );

  if (!running) {
    const first = state.players[state.currentPlayerIndex];
    return (
      <div className="relative z-10 min-h-dvh bg-bg px-4 pb-6">
        <div className="mx-auto flex min-h-[calc(100dvh-1.5rem)] max-w-md flex-col landscape:max-w-3xl">
          <button onClick={() => leaveCamera(state.type)} aria-label={t('Zurück zum Spiel', 'Back to game')} className="icon-btn -ml-2 mt-2">
            <ArrowLeft size={24} />
          </button>
          <div className="my-auto flex flex-col items-center gap-6 py-6 text-center landscape:flex-row landscape:gap-8 landscape:py-2 landscape:text-left">
            <div className="h-40 w-40 landscape:h-24 landscape:w-24">
              <Motif game={state.type} killer={state.type === 'killer' ? state.players[state.currentPlayerIndex] : undefined} />
            </div>
            <div>
              <p className="text-lg text-muted">{t('Das Board ist ausgerichtet. Es beginnt', 'The board is aligned. First up')}</p>
              <p className="break-words font-display text-6xl font-bold leading-none">{first.name}</p>
            </div>
            <p className="landscape:flex-1">
              {t('Zieh alle Darts und geh kurz aus dem Bild: Die App merkt sich zuerst das ', 'Pull all darts and step out of view: the app first learns the ')}
              <b>{t('leere Board', 'empty board')}</b>.
            </p>
          </div>
          <div className="grid gap-2 landscape:grid-cols-2">
            <button
              onClick={() => {
                playSound('turn'); // schaltet auf iOS Ton und Sprache frei
                const next = startTurn();
                speak(dran(state.players[next.player].name));
                setTurn(next);
                begin();
                setRunning(true);
              }}
              className="btn-go text-xl"
            >
              <Play size={22} /> {t('Board ist leer, los!', 'Board is empty, go!')}
            </button>
            <button onClick={onRecalibrate} className="btn">
              <Crosshair size={18} /> {t('Neu ausrichten', 'Realign')}
            </button>
            {!ON_MAC && <ShareThrows saved={stored} />}
          </div>
          {linked && (
            <p role="status" className="mt-3 flex items-center justify-center gap-2 text-sm text-muted">
              <Monitor size={16} />
              {linkStatus === 'verbunden'
                ? t('Laptop verbunden: Das Spiel erscheint dort', 'Laptop connected: the game shows there')
                : t('Verbinde mit dem Laptop …', 'Connecting to the laptop …')}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 flex h-dvh gap-2 bg-bg p-2 portrait:flex-col landscape:flex-row-reverse">
      <div className="flex flex-col gap-2 landscape:w-64 landscape:shrink-0 lg:landscape:w-80 portrait:contents">
        <div className="flex items-stretch gap-2 portrait:order-1">
          <p
            role="status"
            className={`flex min-h-14 min-w-0 flex-1 items-center justify-center rounded-xl px-2 text-center font-display text-4xl font-bold leading-none transition-colors landscape:text-3xl ${status.className}`}
          >
            <span className="line-clamp-2 break-words">{status.text}</span>
          </p>
          <button
            onClick={() => setMenu(true)}
            aria-label={saveError ? t('Menü, Speichern geht gerade nicht', 'Menu, saving is not working') : t('Menü', 'Menu')}
            className="icon-btn relative h-auto w-14 border border-line bg-panel"
          >
            <Menu size={24} />
            {saveError && <span className="absolute right-2 top-2 h-3 w-3 rounded-full bg-signal" />}
          </button>
        </div>

        <div className="portrait:order-3 landscape:mt-auto">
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
                ? t(
                    `${thrower.name}${state.type === 'darts501' ? `, ${turnPoints} geworfen` : ''}. Falsch? Feld antippen`,
                    `${thrower.name}${state.type === 'darts501' ? `, ${turnPoints} scored` : ''}. Wrong? Tap the dart`
                  )
                : t('Deine Darts erscheinen hier', 'Your darts appear here')}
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

        <div className="grid grid-cols-2 gap-2 portrait:order-4">
          <button
            onClick={() => setEditing(-1)}
            disabled={turn.waiting || (over && !turn.pulled)}
            className="btn px-2 leading-tight"
          >
            {t('Dart eintragen', 'Add dart')}
          </button>
          <button onClick={nextPlayer} disabled={turn.pulled} className="btn px-2">
            {t('Nächster', 'Next')}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 portrait:order-2">
        {lost && (
          <div className="flex items-center gap-3 rounded-xl border border-stop p-3 text-sm">
            <p className="flex-1">
              {t(
                'Steht jemand davor? Sonst hat sich das Handy bewegt: Darts ziehen und neu ausrichten.',
                'Is someone in the way? Otherwise the phone moved: pull the darts and realign.'
              )}
            </p>
            <button onClick={onRecalibrate} className="btn shrink-0">
              {t('Ausrichten', 'Align')}
            </button>
          </div>
        )}
        {/* Nach dem Ziehen nur noch, wenn erst die fehlenden Darts dazu geführt haben */}
        {(!turn.pulled || turn.darts.some((d) => d.filled)) && <EventBanner event={state.lastEvent} />}
        <div className="min-h-0 flex-1">
          <GameBoard state={shown} />
        </div>
      </div>

      {menu && (
        <Sheet label={t('Menü', 'Menu')} onClose={() => setMenu(false)}>
          <SoundButton className="btn" text />
          <button onClick={onRecalibrate} className="btn">
            <Crosshair size={18} /> {t('Neu ausrichten', 'Realign')}
          </button>
          <button onClick={() => leaveCamera(state.type)} className="btn">
            {t('Ohne Kamera weiterspielen', 'Continue without camera')}
          </button>
          {review}
          {linked && (
            <button onClick={stopLink} className="btn">
              <Monitor size={18} />{' '}
              {linkStatus === 'verbunden'
                ? t('Laptop trennen', 'Disconnect laptop')
                : t('Laptop nicht erreichbar, trennen', 'Laptop unreachable, disconnect')}
            </button>
          )}
          <button
            onClick={() => {
              setMenu(false);
              navigateToMenu();
            }}
            className="btn border-transparent bg-transparent"
          >
            {t('Zurück zum Menü', 'Back to menu')}
          </button>
        </Sheet>
      )}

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
          <DartInput onHit={(hit) => choose(editing, hit)} />
          {editing >= 0 && (
            <button
              onClick={() => choose(editing, null)}
              className="btn border-transparent bg-stop text-white"
            >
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
          {review}
        </GameOverModal>
      )}
    </div>
  );
}

/** Ansage beim Spielerwechsel */
const dran = (name: string) => tr(`${name} ist dran`, `${name}, you're up`);

export default PlayPanel;
