import GameLayout from '../../components/GameLayout';
import { useGameActions } from '../../hooks/useGameActions';
import CricketBoard from './CricketBoard';
import CricketInput from './CricketInput';
import Leaderboard from './Leaderboard';
import { CricketGameState } from './logic';

function CricketGame({ state }: { state: CricketGameState }) {
  const { throwDart } = useGameActions();
  return (
    <GameLayout
      state={state}
      title="Cricket"
      board={<CricketBoard state={state} />}
      input={<CricketInput onHit={throwDart} disabled={state.gamePhase === 'ended'} />}
      gameOver={<Leaderboard state={state} />}
    />
  );
}

export default CricketGame;
