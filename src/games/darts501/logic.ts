import { BaseGameState, DARTS_PER_TURN, GameLogic, HitData, Player } from '../types';
import { deepClone } from '../../utils/clone';
import { text } from '../../lib/i18n';

export type InMode = 'straight' | 'double';
export type OutMode = 'straight' | 'double' | 'master';

export interface Darts501Options {
  inMode: InMode;
  outMode: OutMode;
  startScore: number;
}

export interface Darts501Player extends Player {
  score: number;
  scoreAtTurnStart: number;
  shots: number;
  legsWon: number;
  /** Bei Double In erst nach dem ersten Double true. */
  hasStarted: boolean;
}

export interface Darts501GameState extends BaseGameState<Darts501Player> {
  type: 'darts501';
  options: Darts501Options;
  /** Wer das aktuelle Leg begonnen hat; wechselt mit jedem Leg. */
  startingPlayerIndex: number;
}

function create(players: Player[], options: Darts501Options): Darts501GameState {
  return {
    type: 'darts501',
    options,
    players: players.map((player) => ({
      ...player,
      score: options.startScore,
      scoreAtTurnStart: options.startScore,
      shots: 0,
      legsWon: 0,
      hasStarted: options.inMode === 'straight',
    })),
    currentPlayerIndex: 0,
    startingPlayerIndex: 0,
    winner: null,
    gamePhase: 'playing',
    lastEvent: null,
  };
}

function isValidFinish(multiplier: number, outMode: OutMode): boolean {
  if (outMode === 'straight') return true;
  if (outMode === 'master') return multiplier >= 2;
  return multiplier === 2;
}

function processHit(state: Darts501GameState, hit: HitData): Darts501GameState {
  if (state.gamePhase !== 'playing') return state;

  const next = deepClone(state);
  const current = next.players[next.currentPlayerIndex];
  const { outMode } = next.options;

  next.lastEvent = null;
  if (current.shots === 0) current.scoreAtTurnStart = current.score;
  current.shots += 1;

  if (hit.multiplier === 2) current.hasStarted = true;

  if (current.hasStarted) {
    const rest = current.score - hit.points;
    // Rest 1 lässt sich nur bei Straight Out noch ausmachen
    const bust =
      rest < 0 ||
      (rest === 1 && outMode !== 'straight') ||
      (rest === 0 && !isValidFinish(hit.multiplier, outMode));

    if (bust) {
      current.score = current.scoreAtTurnStart;
      next.lastEvent = { type: 'bust', playerName: current.name, speech: text('Überworfen', 'Bust') };
      advance(next);
      return next;
    }

    current.score = rest;
    if (rest === 0) {
      current.legsWon += 1;
      next.winner = current;
      next.gamePhase = 'ended';
      next.lastEvent = {
        type: 'win',
        playerName: current.name,
        speech: text(`${current.name} gewinnt`, `${current.name} wins`),
      };
      return next;
    }
  }

  if (current.shots === DARTS_PER_TURN) {
    next.lastEvent = {
      type: 'turnEnd',
      playerName: current.name,
      speech: text(`${current.score} Punkte`, `${current.score} left`),
    };
    advance(next);
  }
  return next;
}

/** Verändert den (bereits kopierten) Zustand: nächster Spieler ist dran. */
function advance(state: Darts501GameState): void {
  state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
  state.players[state.currentPlayerIndex].shots = 0;
}

function nextLeg(state: Darts501GameState): Darts501GameState {
  const fresh = create(state.players, state.options);
  const starter = (state.startingPlayerIndex + 1) % state.players.length;
  return {
    ...fresh,
    players: fresh.players.map((p, i) => ({ ...p, legsWon: state.players[i].legsWon })),
    startingPlayerIndex: starter,
    currentPlayerIndex: starter,
  };
}

export const darts501Logic: GameLogic<Darts501GameState> = { create, processHit, nextLeg };
