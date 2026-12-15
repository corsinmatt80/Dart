import { beforeEach, describe, expect, it, vi } from 'vitest';

const saved = new Map<string, string>();
const storage = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => void saved.set(key, value),
  removeItem: (key: string) => void saved.delete(key),
};

/** Lädt den Store frisch, wie nach einem Reload der Seite. */
async function loadStore() {
  vi.resetModules();
  vi.stubGlobal('localStorage', storage);
  return (await import('./appStore')).useAppStore;
}

const options = { startScore: 501, inMode: 'straight', outMode: 'double' } as const;
const players = [
  { id: 'a', name: 'A' },
  { id: 'b', name: 'B' },
];

describe('appStore', () => {
  beforeEach(() => saved.clear());

  it('nimmt Würfe zurück, auch den Siegwurf', async () => {
    const store = await loadStore();
    store.getState().setPlayers(players);
    store.getState().startGame('darts501', { ...options, startScore: 50 });
    store.getState().recordHit({ value: 50, multiplier: 1 });
    expect(store.getState().gameState?.gamePhase).toBe('ended');

    // Nach Spielende entsteht kein leerer Undo-Schritt
    store.getState().recordHit({ value: 20, multiplier: 1 });
    expect(store.getState().history).toHaveLength(1);

    store.getState().undo();
    expect(store.getState().gameState?.gamePhase).toBe('playing');
    expect(store.getState().history).toHaveLength(0);
  });

  it('behält Spieler, Spielstand und Undo nach einem Reload', async () => {
    const store = await loadStore();
    store.getState().setPlayers(players);
    store.getState().startGame('darts501', options);
    store.getState().recordHit({ value: 20, multiplier: 3 });

    const reloaded = await loadStore();
    expect(reloaded).not.toBe(store);
    expect(reloaded.getState().players).toEqual(players);
    expect(reloaded.getState().gameState).toEqual(store.getState().gameState);
    reloaded.getState().undo();
    expect(reloaded.getState().gameState).toMatchObject({ players: [{ score: 501 }, {}] });
  });

  it('startet mit denselben Optionen neu', async () => {
    const store = await loadStore();
    store.getState().setPlayers(players);
    store.getState().startGame('limbo', { startLimit: 80, lives: 2 });
    store.getState().recordHit({ value: 1, multiplier: 1 });
    store.getState().restartGame();
    expect(store.getState().gameState).toMatchObject({ currentLimit: 80, players: [{ lives: 2, shots: 0 }, {}] });
  });
});
