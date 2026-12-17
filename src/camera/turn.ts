import { GameState, logicFor } from '../games/logic';
import { DARTS_PER_TURN, HitData, normalizeHit } from '../games/types';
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
  if (!state || state.gamePhase !== 'playing' || state.currentPlayerIndex !== turn.player) return true;
  // Killer wechselt nicht von selbst zum nächsten Spieler
  return state.players[turn.player].shots >= DARTS_PER_TURN;
}

/**
 * Das Spiel ist nach dem dritten Dart schon beim Nächsten. Angezeigt wird bis zum
 * Ziehen aber, wer geworfen hat; `before` ist der Stand vor dem letzten Dart.
 */
export function shownState(state: GameState, turn: Turn, before?: GameState): GameState {
  if (turn.pulled || turn.waiting || state.gamePhase !== 'playing' || state.currentPlayerIndex === turn.player)
    return state;
  const currentPlayerIndex = turn.player;
  // Limit und Runde gelten schon für den Nächsten
  if (state.type === 'limbo' && before?.type === 'limbo')
    return {
      ...state,
      currentPlayerIndex,
      currentLimit: before.currentLimit,
      lastPlayerWhoSet: before.lastPlayerWhoSet,
    };
  if (state.type === 'cricket' && before?.type === 'cricket')
    return { ...state, currentPlayerIndex, round: before.round };
  return { ...state, currentPlayerIndex };
}

/** Nur Killer: der Zug endet erst mit dem Ziehen. */
function finishTurn(player: number) {
  const state = game();
  if (state?.gamePhase === 'playing' && state.currentPlayerIndex === player && logicFor(state).endTurn)
    useAppStore.getState().endTurn();
}

/** Beim Start ist das Board leer: ein schon fertig geworfener Zug ist damit vorbei. */
export function startTurn(): Turn {
  const turn = newTurn();
  if (isOver(turn)) finishTurn(turn.player);
  return newTurn();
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
  // Bei Limbo kostet ein Fehlwurf 25 Punkte: lieber nachsehen lassen
  const unsure = game()?.type === 'limbo';
  while (!isOver({ ...turn, darts })) {
    silent(MISS);
    darts.push({ hit: MISS, unsure, filled: true, counted: true });
  }
  finishTurn(turn.player);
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
