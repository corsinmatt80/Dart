import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HitData, normalizeHit } from '../games/types';
import { Darts501GameState } from '../games/darts501/logic';
import { useAppStore } from '../store/appStore';
import { addDart, correctDart, isOver, newTurn, pull, removeDart } from './turn';

// Der Store speichert beim Ändern; im Test gibt es keinen Browser
vi.hoisted(() => vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} }));

const store = useAppStore.getState;
const state = () => store().gameState as Darts501GameState;
const hit = (value: number, multiplier = 1): HitData => normalizeHit({ value, multiplier });
const scores = () => state().players.map((p) => p.score);

beforeEach(() => {
  store().setPlayers([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]);
  store().startGame('darts501', { startScore: 301, inMode: 'straight', outMode: 'double' });
});

describe('Aufnahme mit Kamera', () => {
  it('zählt drei Darts und wartet dann aufs Ziehen', () => {
    let turn = newTurn();
    for (const h of [hit(20), hit(20, 3), hit(5), hit(19)]) turn = addDart(turn, h, false);
    expect(scores()).toEqual([216, 301]);
    expect(turn.darts).toHaveLength(3);
    turn = addDart(pull(turn), hit(1), false);
    expect(scores()).toEqual([216, 300]);
    expect(turn.darts).toHaveLength(1);
  });

  it('wertet beim Ziehen fehlende Darts als daneben', () => {
    const turn = pull(addDart(newTurn(), hit(20), false));
    expect(turn.darts.map((d) => d.hit.value)).toEqual([20, 0, 0]);
    expect(state().currentPlayerIndex).toBe(1);
  });

  it('korrigiert auch nach dem Ziehen', () => {
    let turn = pull(addDart(addDart(newTurn(), hit(20), false), hit(5), true));
    turn = correctDart(turn, 1, hit(5, 3));
    expect(scores()).toEqual([266, 301]);
    expect(state().currentPlayerIndex).toBe(1);
    turn = removeDart(turn, 0);
    expect(scores()).toEqual([286, 301]);
    expect(turn.darts).toHaveLength(3);
    expect(isOver(turn)).toBe(true);
  });

  it('bucht nach einem korrigierten Bust nichts auf den Nächsten', () => {
    store().startGame('darts501', { startScore: 50, inMode: 'straight', outMode: 'double' });
    let turn = newTurn();
    for (const h of [hit(10), hit(5), hit(1)]) turn = addDart(turn, h, false);
    expect(scores()).toEqual([34, 50]);
    turn = correctDart(turn, 0, hit(20, 3));
    expect(scores()).toEqual([50, 50]);
    expect(turn.darts.map((d) => d.counted)).toEqual([true, false, false]);
    turn = correctDart(turn, 0, hit(10));
    expect(scores()).toEqual([34, 50]);
    expect(turn.darts.every((d) => d.counted)).toBe(true);
  });

  it('ignoriert nach einem neuen Leg die noch steckenden Darts', () => {
    let turn = addDart(newTurn(true), hit(20), false);
    expect(scores()).toEqual([301, 301]);
    turn = addDart(pull(turn), hit(20), false);
    expect(turn.darts).toHaveLength(1);
    expect(scores()).toEqual([281, 301]);
  });
});
