import DartInput from '../../components/DartInput';
import GameLayout from '../../components/GameLayout';
import { useGameActions } from '../../hooks/useGameActions';
import { DARTS_PER_TURN } from '../types';
import KillerBoard from './KillerBoard';
import { KillerGameState } from './logic';
import { useT } from '../../hooks/useT';

function KillerGame({ state }: { state: KillerGameState }) {
  const { throwDart, endTurn } = useGameActions();
  const t = useT();
  const active = state.players[state.currentPlayerIndex];
  const turnOver = active.shots >= DARTS_PER_TURN;
  const playing = state.gamePhase === 'playing';

  return (
    <GameLayout
      state={state}
      title="Killer"
      mood={active.killer ? 'killer' : undefined}
      board={<KillerBoard state={state} />}
      input={
        <>
          {playing && turnOver && (
            <button onClick={endTurn} className="btn-main w-full">
              {t('Nächster Spieler', 'Next player')}
            </button>
          )}
          <DartInput onHit={throwDart} disabled={!playing || turnOver} />
        </>
      }
    />
  );
}

export default KillerGame;
