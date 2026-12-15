import { ReactNode } from 'react';
import { RefreshCw, Undo2 } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useGameActions } from '../hooks/useGameActions';
import { BaseGameState } from '../games/types';
import BackToMenuButton from './BackToMenuButton';

interface GameOverModalProps {
  state: BaseGameState;
  /** Zusätzlicher Inhalt, z. B. Rangliste oder „Neues Leg". */
  children?: ReactNode;
}

function GameOverModal({ state, children }: GameOverModalProps) {
  const restartGame = useAppStore((s) => s.restartGame);
  const undoAvailable = useAppStore((s) => s.history.length > 0);
  const { undoThrow } = useGameActions();

  if (state.gamePhase !== 'ended' || !state.winner) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-over-title"
      className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
    >
      <div className="bg-gradient-to-br from-gray-800 to-gray-900 rounded-2xl p-6 w-full max-w-lg max-h-full overflow-y-auto shadow-2xl border border-white/20">
        <div className="text-center mb-6">
          <div className="text-5xl mb-2">🏆</div>
          <h2 id="game-over-title" className="text-3xl font-black text-white break-words">
            {state.winner.name} gewinnt!
          </h2>
        </div>

        {children}

        <div className="space-y-2">
          <button
            onClick={restartGame}
            className="w-full px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 rounded-xl font-bold text-white transition flex items-center justify-center gap-2"
          >
            <RefreshCw size={20} /> Nochmal spielen
          </button>
          <button
            onClick={undoThrow}
            disabled={!undoAvailable}
            className="w-full px-6 py-3 bg-orange-600/70 hover:bg-orange-600 rounded-xl font-bold text-white transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Undo2 size={20} /> Letzten Wurf zurücknehmen
          </button>
          <BackToMenuButton />
        </div>
      </div>
    </div>
  );
}

export default GameOverModal;
