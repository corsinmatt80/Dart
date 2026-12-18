import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { GameType, Player, normalizeHit } from '../games/types';
import { GameOptions, GameState, gameLogic, logicFor } from '../games/logic';
import { Language, detectLanguage } from '../lib/i18n';

/** So viele Undo-Schritte überleben einen Reload (begrenzt den localStorage-Bedarf). */
const PERSISTED_HISTORY = 60;

interface AppStore {
  players: Player[];
  /** Neue Spieler beenden ein laufendes Spiel. */
  setPlayers(players: Player[]): void;

  /** Das laufende oder zuletzt beendete Spiel; `gameState.type` sagt, welches. */
  gameState: GameState | null;
  history: GameState[];
  startGame<K extends GameType>(type: K, options: GameOptions<K>): void;
  recordHit(hit: { value: number; multiplier: number }): void;
  endTurn(): void;
  undo(): void;
  startNewLeg(): void;
  restartGame(): void;
  clearGame(): void;

  soundEnabled: boolean;
  toggleSound(): void;

  language: Language;
  setLanguage(language: Language): void;
}

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      players: [],
      gameState: null,
      history: [],
      soundEnabled: true,
      language: detectLanguage(),

      setPlayers: (players) => set({ players, gameState: null, history: [] }),

      startGame: (type, options) =>
        set((s) => ({ gameState: gameLogic[type].create(s.players, options), history: [] })),

      recordHit: (hit) =>
        set((s) => {
          if (!s.gameState) return s;
          const gameState = logicFor(s.gameState).processHit(s.gameState, normalizeHit(hit));
          if (gameState === s.gameState) return s;
          return { gameState, history: [...s.history, s.gameState] };
        }),

      // Kein eigener Undo-Schritt: Undo nimmt immer den letzten Wurf zurück.
      endTurn: () =>
        set((s) => {
          if (!s.gameState) return s;
          return { gameState: logicFor(s.gameState).endTurn?.(s.gameState) ?? s.gameState };
        }),

      undo: () =>
        set((s) => {
          const previous = s.history[s.history.length - 1];
          if (!previous) return s;
          return { gameState: previous, history: s.history.slice(0, -1) };
        }),

      startNewLeg: () =>
        set((s) => {
          const next = s.gameState && logicFor(s.gameState).nextLeg?.(s.gameState);
          return next ? { gameState: next, history: [] } : s;
        }),

      restartGame: () =>
        set((s) => {
          if (!s.gameState) return s;
          const gameState = logicFor(s.gameState).create(s.players, s.gameState.options);
          return { gameState, history: [] };
        }),

      clearGame: () => set({ gameState: null, history: [] }),

      toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
      setLanguage: (language) => set({ language }),
    }),
    {
      name: 'dart-game-hub',
      // Bei inkompatiblen Änderungen an den Spielzuständen erhöhen; alte Stände verfallen dann.
      version: 1,
      partialize: (s) => ({
        players: s.players,
        gameState: s.gameState,
        history: s.history.slice(-PERSISTED_HISTORY),
        soundEnabled: s.soundEnabled,
        language: s.language,
      }),
    }
  )
);
