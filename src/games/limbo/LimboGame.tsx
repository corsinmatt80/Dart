import GameLayout from '../../components/GameLayout';
import LimboBoard from './LimboBoard';
import { LimboGameState, MISS_POINTS } from './logic';

function LimboGame({ state }: { state: LimboGameState }) {
  return (
    <GameLayout
      state={state}
      title="Limbo"
      note={`Daneben zählt ${MISS_POINTS} Punkte`}
      board={<LimboBoard state={state} />}
    />
  );
}

export default LimboGame;
