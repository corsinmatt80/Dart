import { BaseGameState, DARTS_PER_TURN, GameLogic, HitData, Player } from '../types';
import { deepClone } from '../../utils/clone';
import { text } from '../../lib/i18n';

/** Cut Throat Cricket: 15–20 und Bull; Punkte gehen an die Gegner. */
export const CRICKET_TARGETS = [20, 19, 18, 17, 16, 15, 25] as const;
export type CricketTarget = (typeof CRICKET_TARGETS)[number];

export const MARKS_TO_CLOSE = 3;
const MAX_ROUNDS = 20;

export interface CricketPlayer extends Player {
  /** Treffer pro Zahl (0–3) */
  marks: Record<CricketTarget, number>;
  /** Weniger ist besser */
  points: number;
  shots: number;
}

export interface CricketGameState extends BaseGameState<CricketPlayer> {
  type: 'cricket';
  options: Record<string, never>;
  round: number;
  maxRounds: number;
}

function create(players: Player[]): CricketGameState {
  return {
    type: 'cricket',
    options: {},
    players: players.map((player) => ({
      ...player,
      marks: { 20: 0, 19: 0, 18: 0, 17: 0, 16: 0, 15: 0, 25: 0 },
      points: 0,
      shots: 0,
    })),
    currentPlayerIndex: 0,
    round: 1,
    maxRounds: MAX_ROUNDS,
    winner: null,
    gamePhase: 'playing',
    lastEvent: null,
  };
}

function isTarget(value: number): value is CricketTarget {
  return (CRICKET_TARGETS as readonly number[]).includes(value);
}

export function closedCount(player: CricketPlayer): number {
  return CRICKET_TARGETS.filter((t) => player.marks[t] >= MARKS_TO_CLOSE).length;
}

/** Rangliste: Sieger zuerst, dann wenigste Punkte, dann meiste geschlossene Zahlen. */
export function rankPlayers(state: Pick<CricketGameState, 'players' | 'winner'>): CricketPlayer[] {
  const isWinner = (p: CricketPlayer) => (p.id === state.winner?.id ? 1 : 0);
  return [...state.players].sort(
    (a, b) =>
      isWinner(b) - isWinner(a) || a.points - b.points || closedCount(b) - closedCount(a)
  );
}

function processHit(state: CricketGameState, hit: HitData): CricketGameState {
  if (state.gamePhase !== 'playing') return state;

  const next = deepClone(state);
  const current = next.players[next.currentPlayerIndex];
  const opponents = next.players.filter((p) => p.id !== current.id);
  const target = hit.value;

  next.lastEvent = null;
  current.shots += 1;

  if (isTarget(target)) {
    const marks = current.marks[target] + hit.multiplier;
    const extraMarks = Math.max(0, marks - MARKS_TO_CLOSE);
    current.marks[target] = Math.min(marks, MARKS_TO_CLOSE);

    for (const opponent of opponents) {
      if (opponent.marks[target] < MARKS_TO_CLOSE) opponent.points += extraMarks * target;
    }

    const hasFewestPoints = opponents.every((p) => current.points <= p.points);
    if (closedCount(current) === CRICKET_TARGETS.length && hasFewestPoints) {
      finish(next, current);
      return next;
    }
  }

  if (current.shots < DARTS_PER_TURN) return next;

  const nextIndex = (next.currentPlayerIndex + 1) % next.players.length;
  if (nextIndex === 0 && next.round === next.maxRounds) {
    finish(next, rankPlayers(next)[0]);
    return next;
  }
  if (nextIndex === 0) next.round += 1;

  next.lastEvent = {
    type: 'turnEnd',
    playerName: current.name,
    speech: text(`${current.points} Punkte`, `${current.points} points`),
  };
  next.currentPlayerIndex = nextIndex;
  next.players[nextIndex].shots = 0;
  return next;
}

function finish(state: CricketGameState, winner: CricketPlayer): void {
  state.winner = winner;
  state.gamePhase = 'ended';
  state.lastEvent = {
    type: 'win',
    playerName: winner.name,
    speech: text(`${winner.name} gewinnt`, `${winner.name} wins`),
  };
}

export const cricketLogic: GameLogic<CricketGameState> = { create, processHit };
