import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Settings2, Tags } from 'lucide-react';
import DartInput from '../components/DartInput';
import EventBanner from '../components/EventBanner';
import GameOverModal from '../components/GameOverModal';
import { Darts501GameState } from '../games/darts501/logic';
import { HitData, normalizeHit } from '../games/types';
import { useGameActions } from '../hooks/useGameActions';
import { useSound } from '../hooks/useSound';
import { useSpeak } from '../hooks/useSpeak';
import { navigateTo } from '../lib/navigation';
import { useAppStore } from '../store/appStore';
import { boardBounds, hitAt, hitLabel, wireDistance } from '../vision/board';
import { Calibration } from '../vision/calibrate';
import { ChangeDetector, ChangeState } from '../vision/changeDetector';
import { apply, invert, multiply, normalize, scaling, translation } from '../vision/homography';
import type { Box } from '../vision/findTip';
import type { BoardEvent } from '../vision/throwTracker';
import type { TrackerRequest } from '../vision/tracker.worker';
import { grabCrop, grabGray, zoneMask } from './frames';
import ShareThrows from './ShareThrows';
import { Turn, addDart, correctDart, isOver, newTurn, pull, removeDart } from './turn';
import { CameraInfo, useWakeLock } from './useCamera';
import { ON_MAC, Shot, useGameRecorder } from './useGameRecorder';

const SAMPLE_MS = 120;
const GRAY_SIZE = 240;
/** So lange nach einem unklaren Bild folgt der zweite Blick. */
const SECOND_LOOK_MS = 1200;
const MAX_LOOKS = 3;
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
  if (state?.type !== 'darts501') {
    return (
      <div className="rounded-xl bg-white/10 p-5 text-center text-white">
        <p className="mb-4">Starte zuerst ein 501-Spiel, dann geht es hier mit der Kamera weiter.</p>
        <button
          onClick={() => navigateTo('darts501')}
          className="w-full rounded-lg bg-green-600 px-4 py-4 text-lg font-bold"
        >
          501 einrichten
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
}: PlayPanelProps & { state: Darts501GameState }) {
  const { throwDart } = useGameActions();
  const { playSound } = useSound();
  const { speak } = useSpeak();
  const startNewLeg = useAppStore((s) => s.startNewLeg);
  const [running, setRunning] = useState(false);
  const [boardState, setBoardState] = useState<ChangeState>('bewegung');
  const [prepared, setPrepared] = useState(false);
  const [lost, setLost] = useState(false);
  /** Welcher Dart gerade korrigiert wird; -1 = einen fehlenden ergänzen */
  const [editing, setEditing] = useState<number | null>(null);
  const [turn, setTurnState] = useState<Turn>(() => newTurn());
  const turnRef = useRef(turn);
  const setTurn = useCallback((next: Turn) => {
    turnRef.current = next;
    setTurnState(next);
  }, []);
  useWakeLock(running);
  const { begin, save, correct, saved, waiting, error: saveError, stored } = useGameRecorder(info);

  // Ausschnitt und Startlage bleiben für die Dauer des Spiels fest; ein
  // verrutschtes Handy gleicht der Tracker selbst aus
  const start = useRef(calibration);
  const rect = useMemo(
    () => boardBounds(start.current.H, info.width, info.height, MARGIN_MM),
    [info.width, info.height]
  );

  const handlers = useRef({ throwDart, speak, onMove });
  handlers.current = { throwDart, speak, onMove };

  const handle = useCallback(
    (event: BoardEvent, scale: number, shot: Shot, final: boolean) => {
      const { throwDart, speak, onMove } = handlers.current;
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

      const nextPlayer = () => {
        const { gameState } = useAppStore.getState();
        if (gameState?.gamePhase === 'playing')
          speak(`${gameState.players[gameState.currentPlayerIndex].name} ist dran`);
      };
      let next = turnRef.current;
      if (event.type === 'gezogen') {
        next = pull(next);
        nextPlayer();
      } else if (event.type === 'dart') {
        if (event.gezogen) next = pull(next);
        next = addDart(next, hitAt(p!), wireDistance(p!) < CLOSE_MM, throwDart, recording);
      } else if (event.type === 'unklar' && final) {
        next = addDart(next, normalizeHit({ value: 0, multiplier: 1 }), true, undefined, recording);
        if (next !== turnRef.current) speak('Dart unklar, bitte antippen');
      }
      if (next !== turnRef.current) setTurn(next);
    },
    [rect, save, setTurn]
  );

  useEffect(() => {
    if (!running) return;
    const worker = new Worker(new URL('../vision/tracker.worker.ts', import.meta.url), { type: 'module' });
    const detector = new ChangeDetector(undefined, zoneMask(start.current.H, rect, GRAY_SIZE));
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
      looks = final ? looks + 1 : 0;
      const settled = data.type === 'dart' || data.type === 'gezogen' || (final && data.type === 'unklar');
      if (settled || shots.length || looks >= MAX_LOOKS) return;
      const again = () => {
        if (detector.state === 'ruhig') look(shot.change!, true);
        else secondLook = window.setTimeout(again, SAMPLE_MS);
      };
      secondLook = window.setTimeout(again, SECOND_LOOK_MS * 2 ** looks);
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
      if (!video?.videoWidth || video.paused) return;
      const change = detector.push(grabGray(video, rect, GRAY_SIZE), performance.now());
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
  }, [running, rect, handle, save, videoRef]);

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
  const choose = (hit: HitData) => {
    const index = editing!;
    if (index >= 0) correct(turnRef.current.darts[index].recording, hit);
    finishEdit(index < 0 ? addDart(turnRef.current, hit, false) : correctDart(turnRef.current, index, hit));
  };

  const active = state.players[state.currentPlayerIndex];
  const thrower = state.players[turn.player];
  const over = isOver(turn);
  const others = state.players.filter((p) => p.id !== active.id);
  const message = !prepared
    ? '⏳ Board merken …'
    : lost
      ? '🔎 Board nicht gefunden'
      : boardState === 'verdeckt'
        ? '🧍 Jemand steht davor'
        : turn.waiting || (over && !turn.pulled)
          ? '✋ Darts ziehen'
          : boardState === 'bewegung'
            ? '👀 …'
            : '🎯 Bereit, wirf!';

  if (!running) {
    return (
      <div className="space-y-3 text-white">
        <p className="rounded-xl bg-white/10 p-4">
          Zieh alle Darts und geh aus dem Bild. Die App merkt sich zuerst das <b>leere Board</b>. Danach
          einfach werfen: Gezählt wird von selbst, und nach dem Ziehen ist der Nächste dran.
        </p>
        <button
          onClick={() => {
            playSound('turn'); // schaltet auf iOS Ton und Sprache frei
            speak(`${active.name} beginnt`);
            setTurn(newTurn());
            begin();
            setRunning(true);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-5 text-xl font-bold"
        >
          <Play size={22} /> Board ist leer, los!
        </button>
        <button onClick={onRecalibrate} className="w-full rounded-lg bg-white/20 px-3 py-3 font-bold">
          Neu ausrichten
        </button>
        {!ON_MAC && <ShareThrows saved={stored} />}
      </div>
    );
  }

  return (
    <div className="space-y-3 text-white">
      <p role="status" className="text-center text-2xl font-black">
        {message}
      </p>
      {lost && (
        <p className="rounded-lg border border-yellow-400 bg-yellow-600/40 p-3 text-sm">
          Steht jemand davor? Sonst wurde das Handy zu stark verschoben: zieh die Darts und richte neu aus.
        </p>
      )}
      <EventBanner event={state.lastEvent} />

      <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-purple-600 p-4 text-center">
        <p className="break-words text-3xl font-black text-yellow-200">{active.name}</p>
        <p className="text-[min(42vw,38vh)] font-black leading-none tabular-nums">{active.score}</p>
        {!active.hasStarted && <p className="text-xl font-bold text-yellow-300">Double zum Starten</p>}
      </div>

      <div>
        {turn.darts.length > 0 && thrower && (
          <p className="mb-1 text-center text-sm text-gray-300">{thrower.name}: zum Korrigieren antippen</p>
        )}
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: Math.max(3, turn.darts.length) }, (_, i) => {
            const dart = turn.darts[i];
            if (!dart) {
              return (
                <div key={i} className="h-20 rounded-xl border border-dashed border-white/40" />
              );
            }
            return (
              <button
                key={i}
                onClick={() => setEditing(i)}
                className={`h-20 rounded-xl text-3xl font-black ${
                  dart.unsure ? 'bg-yellow-500 text-black' : 'bg-white/20'
                } ${dart.counted ? '' : 'line-through opacity-50'}`}
              >
                {hitLabel(dart.hit) === 'Daneben' ? <span className="text-xl">Daneben</span> : hitLabel(dart.hit)}
                {dart.unsure && <span className="block text-xs font-bold">bitte prüfen</span>}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-2">
        {others.map((p) => (
          <li key={p.id} className="flex min-w-0 items-baseline justify-between gap-2 rounded-xl bg-white/10 p-3">
            <span className="truncate">{p.name}</span>
            <b className="text-2xl">{p.score}</b>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => setTurn(pull(turnRef.current))}
          disabled={turn.pulled}
          className="rounded-lg bg-white/20 px-3 py-3 font-bold disabled:opacity-40"
        >
          Nächster
        </button>
        <button
          onClick={() => setEditing(-1)}
          disabled={turn.waiting || (over && !turn.pulled)}
          className="rounded-lg bg-white/20 px-3 py-3 font-bold disabled:opacity-40"
        >
          Dart eintragen
        </button>
        <button
          onClick={onRecalibrate}
          className="col-span-2 flex items-center justify-center gap-2 rounded-lg bg-white/20 px-3 py-3 font-bold"
        >
          <Settings2 size={18} /> Neu ausrichten
        </button>
      </div>

      {ON_MAC ? (
        <div className="rounded-xl bg-white/10 p-3 text-center text-sm text-gray-300">
          <p role="status">
            {saved} Bilder auf dem Mac{waiting > 0 && `, ${waiting} warten`}
            {saveError && ' (Mac nicht erreichbar, wird weiter versucht)'}
          </p>
          <button
            onClick={() => navigateTo('aufnahmen')}
            disabled={waiting > 0 || saved === 0}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-white/20 px-3 py-3 text-base font-bold text-white disabled:opacity-40"
          >
            <Tags size={18} /> Würfe prüfen
          </button>
        </div>
      ) : (
        <ShareThrows saved={stored} />
      )}

      {editing !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Dart korrigieren"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="max-h-full w-full max-w-md overflow-y-auto">
            <p className="mb-2 text-center text-xl font-bold">
              {editing < 0 ? 'Welches Feld?' : `Dart ${editing + 1}: Was war es wirklich?`}
            </p>
            <DartInput onHit={choose} />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  correct(turnRef.current.darts[editing].recording, 'kein Dart');
                  finishEdit(removeDart(turnRef.current, editing));
                }}
                disabled={editing < 0}
                className="rounded-lg bg-red-600 px-3 py-3 font-bold disabled:opacity-40"
              >
                War kein Dart
              </button>
              <button onClick={() => setEditing(null)} className="rounded-lg bg-white/20 px-3 py-3 font-bold">
                Abbrechen
              </button>
            </div>
          </div>
        </div>
      )}

      {editing === null && (
        <GameOverModal state={state}>
          <button onClick={startNewLeg} className="mb-2 w-full rounded-xl bg-blue-600 px-6 py-3 font-bold text-white">
            🎯 Neues Leg starten
          </button>
          <button
            onClick={() => setEditing(turn.darts.map((d) => d.counted).lastIndexOf(true))}
            className="mb-2 w-full rounded-xl bg-white/20 px-6 py-3 font-bold text-white"
          >
            Letzten Dart korrigieren
          </button>
          {ON_MAC ? (
            <button
              onClick={() => navigateTo('aufnahmen')}
              disabled={waiting > 0 || saved === 0}
              className="mb-2 w-full rounded-xl bg-white/20 px-6 py-3 font-bold text-white disabled:opacity-40"
            >
              Würfe prüfen
            </button>
          ) : (
            <div className="mb-2">
              <ShareThrows saved={stored} />
            </div>
          )}
        </GameOverModal>
      )}
    </div>
  );
}

export default PlayPanel;
