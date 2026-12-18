import GameLayout from '../../components/GameLayout';
import { useAppStore } from '../../store/appStore';
import Darts501Board from './Darts501Board';
import { Darts501GameState, OutMode } from './logic';
import { useT } from '../../hooks/useT';

const OUT_LABELS: Record<OutMode, string> = {
  straight: 'Straight Out',
  double: 'Double Out',
  master: 'Master Out',
};

function Darts501Game({ state }: { state: Darts501GameState }) {
  const startNewLeg = useAppStore((s) => s.startNewLeg);
  const t = useT();
  const { startScore, inMode, outMode } = state.options;
  return (
    <GameLayout
      state={state}
      title={`${startScore}`}
      note={`${inMode === 'straight' ? 'Straight In' : 'Double In'}, ${OUT_LABELS[outMode]}`}
      board={<Darts501Board state={state} />}
      gameOver={
        <button onClick={startNewLeg} className="btn-main">
          {t('Neues Leg starten', 'Start new leg')}
        </button>
      }
    />
  );
}

export default Darts501Game;
