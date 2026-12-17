import { HitData, normalizeHit } from '../games/types';
import { useAppStore } from '../store/appStore';

export interface TurnDart {
  hit: HitData;
  /** Steckt nah am Draht oder war verdeckt: bitte nachsehen */
  unsure: boolean;
  /** Beim Ziehen ergänzt, weil weniger als drei Darts gesehen wurden */
  filled: boolean;
  /** Zählt im Spiel; nach einem Bust nicht mehr */
  counted: boolean;
  /** Gespeicherte Aufnahme dazu */
  recording?: string;
}

/** Eine Aufnahme am Board, vom ersten Dart bis alle gezogen sind. */
export interface Turn {
  player: number;
  darts: TurnDart[];
  /** Darts sind gezogen; korrigieren geht noch bis zum nächsten Wurf */
  pulled: boolean;
  /** Im Board stecken Darts, die nicht zu dieser Aufnahme gehören */
  waiting: boolean;
}

type Record = (hit: HitData) => void;

const MISS = normalizeHit({ value: 0, multiplier: 1 });
const game = () => useAppStore.getState().gameState;
const silent: Record = (hit) => useAppStore.getState().recordHit(hit);

export function newTurn(waiting = false): Turn {
  return { player: game()?.currentPlayerIndex ?? 0, darts: [], pulled: false, waiting };
}

/** Drei Darts, Bust oder gewonnen: weitere Darts zählen erst nach dem Ziehen. */
export function isOver(turn: Turn): boolean {
  const state = game();
  return !state || state.gamePhase !== 'playing' || state.currentPlayerIndex !== turn.player;
}

export function addDart(
  turn: Turn,
  hit: HitData,
  unsure: boolean,
  record: Record = silent,
  recording?: string
): Turn {
  const current = turn.pulled ? newTurn() : turn;
  if (current.waiting || isOver(current)) return current;
  record(hit);
  return { ...current, darts: [...current.darts, { hit, unsure, filled: false, counted: true, recording }] };
}

/** Darts gezogen: was nicht zu sehen war, ging daneben. Dann ist der Nächste dran. */
export function pull(turn: Turn): Turn {
  if (turn.pulled) return turn;
  if (turn.waiting) return newTurn();
  const darts = [...turn.darts];
  while (!isOver({ ...turn, darts })) {
    silent(MISS);
    darts.push({ hit: MISS, unsure: false, filled: true, counted: true });
  }
  return { ...turn, darts, pulled: true };
}

/** Ersetzt die Darts dieser Aufnahme und rechnet das Spiel neu durch. */
function replay(turn: Turn, darts: TurnDart[]): Turn {
  turn.darts.filter((d) => d.counted).forEach(() => useAppStore.getState().undo());
  const next: Turn = { ...turn, darts: [], pulled: false };
  for (const dart of darts.filter((d) => !d.filled)) {
    const counted = !isOver(next);
    if (counted) silent(dart.hit);
    next.darts.push({ ...dart, counted });
  }
  return turn.pulled ? pull(next) : next;
}

export function correctDart(turn: Turn, index: number, hit: HitData): Turn {
  return replay(
    turn,
    turn.darts.map((d, i) => (i === index ? { ...d, hit, unsure: false, filled: false } : d))
  );
}

export function removeDart(turn: Turn, index: number): Turn {
  return replay(turn, turn.darts.filter((_, i) => i !== index));
}
