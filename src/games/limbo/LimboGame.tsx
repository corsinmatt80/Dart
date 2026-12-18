import GameLayout from '../../components/GameLayout';
import LimboBoard from './LimboBoard';
import { LimboGameState, MISS_POINTS } from './logic';
import { useT } from '../../hooks/useT';

function LimboGame({ state }: { state: LimboGameState }) {
  const t = useT();
  return (
    <GameLayout
      state={state}
      title="Limbo"
      note={t(`Daneben zählt ${MISS_POINTS} Punkte`, `A miss counts ${MISS_POINTS} points`)}
      board={<LimboBoard state={state} />}
    />
  );
}

export default LimboGame;
