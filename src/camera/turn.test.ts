import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HitData, normalizeHit } from '../games/types';
import { Darts501GameState } from '../games/darts501/logic';
import { useAppStore } from '../store/appStore';
import { KillerGameState } from '../games/killer/logic';
import { LimboGameState } from '../games/limbo/logic';
import { CricketGameState } from '../games/cricket/logic';
import { addDart, correctDart, isOver, newTurn, pull, removeDart, shownState, startTurn } from './turn';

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

  it('zeigt bis zum Ziehen den Werfer', () => {
    store().startGame('limbo', { startLimit: 120, lives: 3 });
    let turn = newTurn();
    for (const h of [hit(20), hit(20), hit(5)]) turn = addDart(turn, h, false);
    const shown = () => shownState(store().gameState!, turn, store().history[store().history.length - 1]) as LimboGameState;
    expect(store().gameState!.currentPlayerIndex).toBe(1);
    expect(shown()).toMatchObject({ currentPlayerIndex: 0, currentLimit: 120 });
    turn = pull(turn);
    expect(shown()).toMatchObject({ currentPlayerIndex: 1, currentLimit: 45 });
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

describe('Andere Spiele mit Kamera', () => {
  it('Killer: wechselt beim Ziehen und lässt sich danach korrigieren', () => {
    store().startGame('killer', {});
    const killer = () => store().gameState as KillerGameState;
    const [mine, theirs] = killer().players.map((p) => p.randomNumber);
    let turn = newTurn();
    for (const h of [hit(mine, 2), hit(0), hit(0), hit(mine)]) turn = addDart(turn, h, false);
    expect(turn.darts).toHaveLength(3);
    expect(isOver(turn)).toBe(true);
    expect(killer().currentPlayerIndex).toBe(0);
    turn = pull(turn);
    expect(killer().currentPlayerIndex).toBe(1);
    expect(killer().players[0]).toMatchObject({ hits: 2, killer: false });

    turn = correctDart(turn, 0, hit(mine, 3));
    expect(killer().players[0]).toMatchObject({ hits: 3, killer: true });
    expect(killer().currentPlayerIndex).toBe(1);
    expect(killer().players[1].shots).toBe(0);
    turn = addDart(turn, hit(theirs), false);
    expect(turn).toMatchObject({ player: 1, pulled: false });
    expect(killer().players[1].hits).toBe(1);
    expect(pull(turn).darts).toHaveLength(3);
    expect(killer().currentPlayerIndex).toBe(0);
  });

  it('Killer: ein von Hand fertig geworfener Zug blockiert den Start nicht', () => {
    store().startGame('killer', {});
    for (let i = 0; i < 3; i++) store().recordHit(hit(0));
    expect(startTurn().player).toBe(1);
    expect(store().gameState!.currentPlayerIndex).toBe(1);
    expect(startTurn().player).toBe(1);
  });

  it('Limbo: nicht gesehene Darts kosten wie Fehlwürfe', () => {
    store().startGame('limbo', { startLimit: 100, lives: 3 });
    const limbo = () => store().gameState as LimboGameState;
    let turn = pull(addDart(newTurn(), hit(20), false));
    expect(limbo()).toMatchObject({ currentLimit: 70, currentPlayerIndex: 1 });
    expect(turn.darts.map((d) => d.unsure)).toEqual([false, true, true]);
    turn = correctDart(turn, 1, hit(1));
    expect(limbo()).toMatchObject({ currentLimit: 46, currentPlayerIndex: 1 });
    turn = correctDart(turn, 0, hit(20, 3));
    expect(limbo().currentLimit).toBe(86);
    expect(limbo().players[0].lives).toBe(3);
    turn = correctDart(turn, 2, hit(20));
    expect(limbo().currentLimit).toBe(81);
    correctDart(turn, 1, hit(20));
    expect(limbo().currentLimit).toBe(100);
    expect(limbo().players[0].lives).toBe(2);
  });

  it('Cricket: zählt Treffer und wechselt nach drei Darts', () => {
    store().startGame('cricket', {});
    const cricket = () => store().gameState as CricketGameState;
    let turn = newTurn();
    for (const h of [hit(20, 3), hit(20), hit(5)]) turn = addDart(turn, h, false);
    expect(cricket().currentPlayerIndex).toBe(1);
    expect(cricket().players[1].points).toBe(20);
    correctDart(pull(turn), 1, hit(19));
    expect(cricket().players[1].points).toBe(0);
    expect(cricket().players[0].marks).toMatchObject({ 20: 3, 19: 1 });
    expect(cricket().currentPlayerIndex).toBe(1);
  });
});
