import { describe, expect, it } from 'vitest';
import { GameLogic, HitData, BaseGameState, Player, DARTBOARD_ORDER, MAX_PLAYERS, normalizeHit } from './types';
import { assignNumbers, killerLogic } from './killer/logic';
import { Darts501Options, darts501Logic } from './darts501/logic';
import { cricketLogic, rankPlayers } from './cricket/logic';
import { limboLogic } from './limbo/logic';

const players = (n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i + 1}` }));
const hit = (value: number, multiplier = 1) => normalizeHit({ value, multiplier });
const MISS = hit(0);
const BULLSEYE = hit(25, 2);

function play<S extends BaseGameState & { options: unknown }>(
  logic: GameLogic<S>,
  state: S,
  ...hits: HitData[]
): S {
  return hits.reduce((s, h) => logic.processHit(s, h), state);
}

describe('normalizeHit', () => {
  it('vereinheitlicht alle Schreibweisen des Bullseye', () => {
    const bullseye = { value: 25, multiplier: 2, points: 50 };
    expect(normalizeHit({ value: 50, multiplier: 1 })).toEqual(bullseye);
    expect(normalizeHit({ value: 50, multiplier: 2 })).toEqual(bullseye);
    expect(normalizeHit({ value: 25, multiplier: 2 })).toEqual(bullseye);
  });

  it('behandelt Multiplikator 0 als Fehlwurf', () => {
    expect(normalizeHit({ value: 0, multiplier: 0 })).toEqual({ value: 0, multiplier: 1, points: 0 });
  });
});

describe('501', () => {
  const start = (options: Partial<Darts501Options> = {}) =>
    darts501Logic.create(players(2), {
      startScore: 501,
      inMode: 'straight',
      outMode: 'double',
      ...options,
    });

  it('akzeptiert das Bullseye als Double Out und Double In', () => {
    const out = play(darts501Logic, start({ startScore: 50 }), BULLSEYE);
    expect(out.winner?.name).toBe('P1');
    expect(out.players[0].legsWon).toBe(1);

    const doubleIn = play(darts501Logic, start({ inMode: 'double' }), hit(20), BULLSEYE);
    expect(doubleIn.players[0].score).toBe(451);
  });

  it('lässt Rest 1 nur bei Straight Out stehen', () => {
    const straight = play(darts501Logic, start({ startScore: 20, outMode: 'straight' }), hit(19));
    expect(straight.players[0].score).toBe(1);
    expect(play(darts501Logic, straight, hit(1)).winner?.name).toBe('P1');

    for (const outMode of ['double', 'master'] as const) {
      const bust = play(darts501Logic, start({ startScore: 20, outMode }), hit(19));
      expect(bust.lastEvent?.type).toBe('bust');
    }
  });

  it('setzt bei Bust auf den Stand vor der Aufnahme zurück', () => {
    const state = play(darts501Logic, start({ startScore: 40 }), hit(10), hit(20, 3));
    expect(state.players[0].score).toBe(40);
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.lastEvent).toMatchObject({ type: 'bust', playerName: 'P1' });
  });

  it('unterscheidet Double Out und Master Out', () => {
    const double = play(darts501Logic, start({ startScore: 30 }), hit(10, 3));
    expect(double.lastEvent?.type).toBe('bust');
    const master = play(darts501Logic, start({ startScore: 30, outMode: 'master' }), hit(10, 3));
    expect(master.winner?.name).toBe('P1');
  });

  it('wechselt nach drei Darts und sagt den Rest an', () => {
    const state = play(darts501Logic, start(), hit(20, 3), hit(20, 3), hit(20, 3));
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.lastEvent).toMatchObject({ type: 'turnEnd', speech: { de: '321 Punkte' } });
  });

  it('lässt im nächsten Leg den anderen Spieler beginnen und behält die Legs', () => {
    const won = play(darts501Logic, start({ startScore: 40 }), hit(20, 2));
    const second = darts501Logic.nextLeg!(won);
    expect(second.currentPlayerIndex).toBe(1);
    expect(second.gamePhase).toBe('playing');
    expect(second.players.map((p) => p.legsWon)).toEqual([1, 0]);
    expect(darts501Logic.nextLeg!(second).currentPlayerIndex).toBe(0);
  });

  it('ignoriert Würfe nach Spielende und verändert die Eingabe nicht', () => {
    const before = start({ startScore: 40 });
    const snapshot = structuredClone(before);
    const won = play(darts501Logic, before, hit(20, 2));
    expect(before).toEqual(snapshot);
    expect(darts501Logic.processHit(won, hit(20))).toBe(won);
  });
});

describe('Killer', () => {
  it('verteilt für jede erlaubte Spielerzahl eindeutige Zahlen', () => {
    for (let count = 2; count <= MAX_PLAYERS; count++) {
      for (let run = 0; run < 50; run++) {
        const numbers = assignNumbers(count);
        expect(new Set(numbers).size).toBe(count);
        expect(numbers.every((n) => DARTBOARD_ORDER.includes(n))).toBe(true);
      }
    }
    expect(() => assignNumbers(MAX_PLAYERS + 1)).toThrow(RangeError);
  });

  it('macht zum Killer, lässt ausscheiden und beendet das Spiel', () => {
    let state = killerLogic.create(players(3), {});
    const [own, second, third] = state.players.map((p) => p.randomNumber);

    state = play(killerLogic, state, hit(own, 3));
    expect(state.players[0].killer).toBe(true);
    state = play(killerLogic, state, hit(second));
    expect(state.players[1].eliminated).toBe(true);
    expect(state.lastEvent).toMatchObject({ type: 'kill', playerName: 'P2' });
    state = play(killerLogic, state, hit(third));
    expect(state.winner?.name).toBe('P1');
    expect(state.gamePhase).toBe('ended');
  });

  it('nimmt nach drei Darts nichts an, bis der Zug beendet wird, und überspringt Ausgeschiedene', () => {
    let state = killerLogic.create(players(3), {});
    const [own, second] = state.players.map((p) => p.randomNumber);
    state = play(killerLogic, state, hit(own, 3), hit(second), MISS);
    expect(killerLogic.processHit(state, MISS)).toBe(state);
    state = killerLogic.endTurn!(state);
    expect(state.currentPlayerIndex).toBe(2);
    expect(state.players[2].shots).toBe(0);
  });
});

describe('Cricket', () => {
  it('gibt überzählige Treffer den Gegnern, die die Zahl offen haben', () => {
    const state = play(cricketLogic, cricketLogic.create(players(2), {}), hit(20, 3), hit(20, 2));
    expect(state.players.map((p) => p.points)).toEqual([0, 40]);
  });

  it('führt den Sieger auch bei Punktgleichstand auf Platz 1', () => {
    let state = cricketLogic.create(players(2), {});
    const p2Turns = [
      [hit(20, 3), hit(19, 3), hit(18, 3)],
      [hit(17, 3), hit(16, 3), hit(15, 3)],
      [BULLSEYE, hit(25)],
    ];
    for (const turn of p2Turns) state = play(cricketLogic, state, MISS, MISS, MISS, ...turn);
    expect(state.players.map((p) => p.points)).toEqual([0, 0]);
    expect(state.winner?.name).toBe('P2');
    expect(rankPlayers(state)[0].name).toBe('P2');
  });

  it('endet nach der letzten Runde; bei Gleichstand zählen geschlossene Zahlen', () => {
    let state = { ...cricketLogic.create(players(2), {}), maxRounds: 1 };
    state = play(cricketLogic, state, MISS, MISS, MISS, hit(20, 3), MISS, MISS);
    expect(state.gamePhase).toBe('ended');
    expect(state.winner?.name).toBe('P2');
  });
});

describe('Limbo', () => {
  it('zählt Fehlwürfe als 25 und setzt das neue Limit', () => {
    const start = limboLogic.create(players(2), { startLimit: 120, lives: 1 });
    const state = play(limboLogic, start, MISS, hit(1), hit(1));
    expect(state.currentLimit).toBe(27);
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.lastEvent?.speech.de).toBe('27 Punkte');
  });

  it('kostet am Limit ein Leben, setzt es zurück und beendet das Spiel', () => {
    const start = limboLogic.create(players(2), { startLimit: 60, lives: 2 });
    const bust = play(limboLogic, start, hit(20), hit(20), hit(20));
    expect(bust.players[0].lives).toBe(1);
    expect(bust.currentLimit).toBe(60);
    expect(bust.lastEvent?.type).toBe('bust');

    const ended = play(limboLogic, bust, hit(1), hit(1), hit(1), hit(20), hit(20), hit(20));
    expect(ended.winner?.name).toBe('P2');
  });
});
