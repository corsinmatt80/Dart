import { BaseGameState, DARTBOARD_ORDER, DARTS_PER_TURN, GameLogic, HitData, Player } from '../types';
import { deepClone } from '../../utils/clone';
import { text } from '../../lib/i18n';

export interface KillerPlayer extends Player {
  randomNumber: number;
  hits: number;
  killer: boolean;
  shots: number;
}

export interface KillerGameState extends BaseGameState<KillerPlayer> {
  type: 'killer';
  options: Record<string, never>;
}

function boardDistance(a: number, b: number): number {
  const diff = Math.abs(DARTBOARD_ORDER.indexOf(a) - DARTBOARD_ORDER.indexOf(b));
  return Math.min(diff, DARTBOARD_ORDER.length - diff);
}

/**
 * Verteilt zufällige, eindeutige Zahlen. Die Zahlen liegen auf dem Board
 * möglichst drei Felder auseinander; reicht der Platz nicht, wird der Abstand
 * schrittweise verkleinert.
 */
export function assignNumbers(playerCount: number): number[] {
  if (playerCount > DARTBOARD_ORDER.length) {
    throw new RangeError(`Killer unterstützt höchstens ${DARTBOARD_ORDER.length} Spieler`);
  }

  const assigned: number[] = [];
  let minDistance = 3;
  while (assigned.length < playerCount) {
    const candidates = DARTBOARD_ORDER.filter((n) =>
      assigned.every((taken) => boardDistance(n, taken) >= minDistance)
    );
    if (candidates.length === 0) {
      minDistance -= 1;
      continue;
    }
    assigned.push(candidates[Math.floor(Math.random() * candidates.length)]);
  }
  return assigned;
}

function create(players: Player[]): KillerGameState {
  const numbers = assignNumbers(players.length);
  return {
    type: 'killer',
    options: {},
    players: players.map((player, index) => ({
      ...player,
      randomNumber: numbers[index],
      hits: 0,
      killer: false,
      shots: 0,
      eliminated: false,
    })),
    currentPlayerIndex: 0,
    winner: null,
    gamePhase: 'playing',
    lastEvent: null,
  };
}

function processHit(state: KillerGameState, hit: HitData): KillerGameState {
  if (state.gamePhase !== 'playing') return state;
  if (state.players[state.currentPlayerIndex].shots >= DARTS_PER_TURN) return state;

  const next = deepClone(state);
  const current = next.players[next.currentPlayerIndex];
  next.lastEvent = null;
  current.shots += 1;

  if (!current.killer) {
    // Der Multiplikator zählt als Anzahl Treffer
    if (hit.value === current.randomNumber) {
      current.hits = Math.min(3, current.hits + hit.multiplier);
      current.killer = current.hits === 3;
    }
    return next;
  }

  const target = next.players.find(
    (p) => p.randomNumber === hit.value && p.id !== current.id && !p.eliminated
  );
  if (!target) return next;

  // Wer mehr Schaden nimmt, als er Treffer hat, scheidet aus
  if (hit.multiplier > target.hits) {
    target.eliminated = true;
    next.lastEvent = {
      type: 'kill',
      playerName: target.name,
      speech: text(`${target.name} ist raus`, `${target.name} is out`),
    };
  }
  target.hits = Math.max(0, target.hits - hit.multiplier);
  target.killer = false;

  const alive = next.players.filter((p) => !p.eliminated);
  if (alive.length === 1) {
    next.winner = alive[0];
    next.gamePhase = 'ended';
    next.lastEvent = {
      type: 'win',
      playerName: alive[0].name,
      speech: text(`${alive[0].name} gewinnt`, `${alive[0].name} wins`),
    };
  }
  return next;
}

function endTurn(state: KillerGameState): KillerGameState {
  if (state.gamePhase !== 'playing') return state;

  const next = deepClone(state);
  const finished = next.players[next.currentPlayerIndex];
  do {
    next.currentPlayerIndex = (next.currentPlayerIndex + 1) % next.players.length;
  } while (next.players[next.currentPlayerIndex].eliminated);
  next.players[next.currentPlayerIndex].shots = 0;
  next.lastEvent = {
    type: 'turnEnd',
    playerName: finished.name,
    speech: text(`${finished.hits} Treffer`, `${finished.hits} ${finished.hits === 1 ? 'hit' : 'hits'}`),
  };
  return next;
}

export const killerLogic: GameLogic<KillerGameState> = { create, processHit, endTurn };
