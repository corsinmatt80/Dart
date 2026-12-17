import ThrowInput from '../../components/ThrowInput';
import ScoreBoard from '../../components/ScoreBoard';
import CameraPlayButton from '../../components/CameraPlayButton';
import GameHeader from '../../components/GameHeader';
import GameOverModal from '../../components/GameOverModal';
import EventBanner from '../../components/EventBanner';
import { useGameActions } from '../../hooks/useGameActions';
import { DARTS_PER_TURN } from '../types';
import { KillerGameState } from './logic';

function KillerGame({ state }: { state: KillerGameState }) {
  const { endTurn } = useGameActions();
  const currentPlayer = state.players[state.currentPlayerIndex];
  const turnOver = currentPlayer.shots >= DARTS_PER_TURN;
  const playing = state.gamePhase === 'playing';

  return (
    <div className="min-h-screen bg-gradient-to-br from-dark via-red-900 to-dark p-4">
      <div className="max-w-7xl mx-auto">
        <GameHeader title="💀 Killer" titleClassName="text-red-400" />
        <EventBanner event={state.lastEvent} />
        <CameraPlayButton />

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <ThrowInput disabled={!playing || turnOver} />

            <div className="mt-6 space-y-3">
              <div className="bg-white/10 backdrop-blur-md rounded-lg p-4 border border-white/20">
                <p className="text-sm text-gray-400 mb-2">
                  Darts in dieser Aufnahme: {currentPlayer.shots}/{DARTS_PER_TURN}
                </p>
                <div className="w-full bg-white/20 rounded-full h-2">
                  <div
                    className="bg-accent h-2 rounded-full transition-all duration-300"
                    style={{ width: `${(currentPlayer.shots / DARTS_PER_TURN) * 100}%` }}
                  />
                </div>
              </div>

              {playing && turnOver && (
                <button
                  onClick={endTurn}
                  className="w-full px-4 py-4 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 rounded-lg font-bold text-white transition text-lg"
                >
                  🔄 Nächster Spieler
                </button>
              )}
            </div>
          </div>

          <ScoreBoard gameState={state} />
        </div>
      </div>
      <GameOverModal state={state} />
    </div>
  );
}

export default KillerGame;
