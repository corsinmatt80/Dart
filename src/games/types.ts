import { Text } from '../lib/i18n';

export type GameType = 'killer' | 'darts501' | 'cricket' | 'limbo';

/** Zahlen-Reihenfolge eines Standard-Dartboards im Uhrzeigersinn ab oben (20). */
export const DARTBOARD_ORDER: number[] = [
  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5,
];

/** Killer braucht pro Spieler eine eigene Zahl, daher höchstens 20. */
export const MAX_PLAYERS = DARTBOARD_ORDER.length;
export const MIN_PLAYERS = 2;

export const DARTS_PER_TURN = 3;

export interface Player {
  id: string;
  name: string;
  eliminated?: boolean;
}

/**
 * Ein Wurf. Bullseye ist `25 x 2` (also ein Double), Single Bull `25 x 1`,
 * ein Fehlwurf `0 x 1`.
 */
export interface HitData {
  value: number;
  multiplier: 1 | 2 | 3;
  points: number;
}

/** Was der letzte Wurf ausgelöst hat – Grundlage für Sound, Ansage und Banner. */
export interface GameEvent {
  type: 'turnEnd' | 'bust' | 'kill' | 'win';
  playerName: string;
  /** Text für die Sprachansage. */
  speech: Text;
}

export interface BaseGameState<P extends Player = Player> {
  players: P[];
  currentPlayerIndex: number;
  winner: Player | null;
  gamePhase: 'playing' | 'ended';
  lastEvent: GameEvent | null;
}

/** Regeln eines Spiels als reine Funktionen; Eingabe-Zustände werden nie verändert. */
export interface GameLogic<S extends BaseGameState & { options: unknown }> {
  create(players: Player[], options: S['options']): S;
  /** Gibt denselben Zustand zurück, wenn der Wurf gerade nicht zulässig ist. */
  processHit(state: S, hit: HitData): S;
  /** Nur für Spiele, in denen der Zug von Hand beendet wird. */
  endTurn?(state: S): S;
  /** Nur für Spiele mit mehreren Legs. */
  nextLeg?(state: S): S;
}

/**
 * Bringt Treffer aus allen Quellen in dieselbe Form. Die Kamera-Erkennung
 * meldet das Bullseye als Wert 50 und Fehlwürfe mit Multiplikator 0.
 */
export function normalizeHit(hit: { value: number; multiplier: number }): HitData {
  if (hit.value === 50) return { value: 25, multiplier: 2, points: 50 };
  if (hit.value === 0 || hit.multiplier === 0) return { value: 0, multiplier: 1, points: 0 };
  const multiplier = hit.multiplier === 3 ? 3 : hit.multiplier === 2 ? 2 : 1;
  return { value: hit.value, multiplier, points: hit.value * multiplier };
}
