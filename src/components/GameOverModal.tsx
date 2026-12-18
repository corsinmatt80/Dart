import { ReactNode } from 'react';
import { RefreshCw, Undo2 } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useGameActions } from '../hooks/useGameActions';
import { navigateToMenu } from '../lib/navigation';
import { BaseGameState } from '../games/types';
import { useT } from '../hooks/useT';

interface GameOverModalProps {
  state: BaseGameState;
  /** Zusätzlicher Inhalt, z. B. Rangliste oder „Neues Leg". */
  children?: ReactNode;
}

function GameOverModal({ state, children }: GameOverModalProps) {
  const restartGame = useAppStore((s) => s.restartGame);
  const undoAvailable = useAppStore((s) => s.history.length > 0);
  const { undoThrow } = useGameActions();
  const t = useT();

  if (state.gamePhase !== 'ended' || !state.winner) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-over-title"
      className="fixed inset-0 z-50 flex bg-bg p-4"
    >
      <div className="m-auto max-h-full w-full max-w-md overflow-y-auto">
        <h2 id="game-over-title" className="land mb-6 break-words text-center font-display font-bold leading-none">
          <span className="block text-[clamp(3.5rem,18vw,6rem)] text-accent">{state.winner.name}</span>
          <span className="text-4xl">{t('gewinnt!', 'wins!')}</span>
        </h2>

        <div className="grid gap-2">
          {children}
          <button onClick={restartGame} className="btn-go">
            <RefreshCw size={20} /> {t('Nochmal spielen', 'Play again')}
          </button>
          <button onClick={undoThrow} disabled={!undoAvailable} className="btn">
            <Undo2 size={20} /> {t('Letzten Wurf zurücknehmen', 'Undo last dart')}
          </button>
          <button onClick={navigateToMenu} className="btn border-transparent bg-transparent">
            {t('Zurück zum Menü', 'Back to menu')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default GameOverModal;
