import { BaseGameState, DARTS_PER_TURN, GameLogic, HitData, Player } from '../types';
import { deepClone } from '../../utils/clone';
import { text } from '../../lib/i18n';

/** Ein Fehlwurf zählt 25 Punkte, sonst wäre absichtliches Danebenwerfen optimal. */
export const MISS_POINTS = 25;

export interface LimboOptions {
  startLimit: number;
  lives: number;
}

export interface LimboPlayer extends Player {
  lives: number;
  lastThrow: number | null;
  shots: number;
  currentThrows: number[];
}

export interface LimboGameState extends BaseGameState<LimboPlayer> {
  type: 'limbo';
  options: LimboOptions;
  currentLimit: number;
  lastPlayerWhoSet: string | null;
}

export function throwTotal(player: LimboPlayer): number {
  return player.currentThrows.reduce((a, b) => a + b, 0);
}

function create(players: Player[], options: LimboOptions): LimboGameState {
  return {
    type: 'limbo',
    options,
    players: players.map((player) => ({
      ...player,
      lives: options.lives,
      lastThrow: null,
      shots: 0,
      currentThrows: [],
      eliminated: false,
    })),
    currentPlayerIndex: 0,
    currentLimit: options.startLimit,
    lastPlayerWhoSet: null,
    winner: null,
    gamePhase: 'playing',
    lastEvent: null,
  };
}

function processHit(state: LimboGameState, hit: HitData): LimboGameState {
  if (state.gamePhase !== 'playing') return state;

  const next = deepClone(state);
  const current = next.players[next.currentPlayerIndex];

  next.lastEvent = null;
  current.currentThrows.push(hit.points === 0 ? MISS_POINTS : hit.points);
  current.shots += 1;
  if (current.shots < DARTS_PER_TURN) return next;

  const total = throwTotal(current);
  current.lastThrow = total;

  if (total < next.currentLimit) {
    next.currentLimit = total;
    next.lastPlayerWhoSet = current.id;
    next.lastEvent = { type: 'turnEnd', playerName: current.name, speech: text(`${total} Punkte`, `${total} points`) };
  } else {
    current.lives -= 1;
    current.eliminated = current.lives <= 0;
    next.currentLimit = next.options.startLimit;
    next.lastPlayerWhoSet = null;
    next.lastEvent = current.eliminated
      ? { type: 'kill', playerName: current.name, speech: text(`${current.name} ist raus`, `${current.name} is out`) }
      : { type: 'bust', playerName: current.name, speech: text(`${total} Punkte, ein Leben weniger`, `${total} points, one life lost`) };
  }

  const alive = next.players.filter((p) => !p.eliminated);
  if (alive.length === 1) {
    next.winner = alive[0];
    next.gamePhase = 'ended';
    next.lastEvent = {
      type: 'win',
      playerName: alive[0].name,
      speech: text(`${alive[0].name} gewinnt`, `${alive[0].name} wins`),
    };
    return next;
  }

  do {
    next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
  } while (next.players[next.currentPlayerIndex].eliminated);
  const upcoming = next.players[next.currentPlayerIndex];
  upcoming.shots = 0;
  upcoming.currentThrows = [];
  return next;
}

export const limboLogic: GameLogic<LimboGameState> = { create, processHit };
