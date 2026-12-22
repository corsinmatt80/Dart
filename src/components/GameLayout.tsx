import { ReactNode } from 'react';
import { ArrowLeft, Camera, Smartphone, Undo2 } from 'lucide-react';
import { useLink } from '../remote/link';
import { GameState } from '../games/logic';
import { useGameActions } from '../hooks/useGameActions';
import { navigateTo, navigateToMenu } from '../lib/navigation';
import { useAppStore } from '../store/appStore';
import DartInput from './DartInput';
import EventBanner from './EventBanner';
import GameOverModal from './GameOverModal';
import ShotDots from './ShotDots';
import SoundButton from './SoundButton';
import { useT } from '../hooks/useT';

interface GameLayoutProps {
  state: GameState;
  title: string;
  /** Kurze Angaben zum Spiel, z. B. „Double Out“ */
  note?: string;
  mood?: string;
  board: ReactNode;
  /** Statt des normalen Eingabefelds */
  input?: ReactNode;
  /** Zusätzlich im Gewinner-Fenster */
  gameOver?: ReactNode;
}

/** Spiel ohne Kamera: Spielstand oben, Eingabe darunter (am Computer daneben). */
function GameLayout({ state, title, note, mood, board, input, gameOver }: GameLayoutProps) {
  const { throwDart, undoThrow } = useGameActions();
  const undoAvailable = useAppStore((s) => s.history.length > 0);
  const t = useT();
  const playing = state.gamePhase === 'playing';
  const player = state.players[state.currentPlayerIndex];
  const display = useLink((s) => s.role === 'anzeige');

  return (
    <main data-world={state.type} data-mood={mood} className="min-h-dvh px-3 pb-4">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 landscape:h-dvh">
        <header className="flex items-center gap-1 pt-2">
          <button onClick={navigateToMenu} aria-label={t('Zurück zum Menü', 'Back to menu')} className="icon-btn -ml-2">
            <ArrowLeft size={24} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-2xl font-bold leading-none">{title}</h1>
            {note && <p className="truncate text-sm text-muted">{note}</p>}
          </div>
          <SoundButton />
          {playing && display && (
            <button onClick={() => navigateTo('anzeige')} className="btn min-h-11 px-3">
              <Smartphone size={20} /> {t('Handy', 'Phone')}
            </button>
          )}
          {playing && !display && (
            <button onClick={() => navigateTo('spielen')} className="btn min-h-11 border-transparent bg-go px-3 text-white">
              <Camera size={20} /> {t('Mit Kamera', 'Camera')}
            </button>
          )}
        </header>

        <div className="grid min-h-0 flex-1 gap-3 landscape:grid-cols-[3fr_2fr]">
          <div className="flex min-h-0 flex-col gap-2">
            <EventBanner event={state.lastEvent} />
            <div className="h-[44dvh] min-h-[300px] landscape:h-auto landscape:min-h-0 landscape:flex-1">{board}</div>
          </div>
          <div className="space-y-2 landscape:overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <ShotDots shots={player.shots} />
              <button onClick={undoThrow} disabled={!undoAvailable} className="btn min-h-11">
                <Undo2 size={18} /> {t('Zurück', 'Undo')}
              </button>
            </div>
            {input ?? <DartInput onHit={throwDart} disabled={!playing} />}
          </div>
        </div>
      </div>
      <GameOverModal state={state}>{gameOver}</GameOverModal>
    </main>
  );
}

export default GameLayout;
