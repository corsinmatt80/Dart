import ThrowInput from '../../components/ThrowInput';
import ScoreBoard from '../../components/ScoreBoard';
import GameHeader, { Badge } from '../../components/GameHeader';
import GameOverModal from '../../components/GameOverModal';
import EventBanner from '../../components/EventBanner';
import ShotDots from '../../components/ShotDots';
import { navigateTo } from '../../lib/navigation';
import { useAppStore } from '../../store/appStore';
import { Darts501GameState, OutMode } from './logic';

const OUT_LABELS: Record<OutMode, string> = {
  straight: 'Straight Out',
  double: 'Double Out',
  master: 'Master Out',
};

function Darts501Game({ state }: { state: Darts501GameState }) {
  const startNewLeg = useAppStore((s) => s.startNewLeg);
  const { startScore, inMode, outMode } = state.options;

  return (
    <div className="min-h-screen bg-gradient-to-br from-dark via-blue-900 to-dark p-4">
      <div className="max-w-7xl mx-auto">
        <GameHeader title={`🎯 ${startScore} Darts`} titleClassName="text-accent">
          <Badge className="bg-green-600/50 text-green-200">
            {inMode === 'straight' ? 'Straight In' : 'Double In'}
          </Badge>
          <Badge className="bg-red-600/50 text-red-200">{OUT_LABELS[outMode]}</Badge>
        </GameHeader>
        <EventBanner event={state.lastEvent} />
        {state.gamePhase === 'playing' && (
          <button
            onClick={() => navigateTo('spielen')}
            className="mb-4 w-full rounded-xl bg-green-600 px-4 py-3 font-bold text-white"
          >
            📷 Mit der Kamera dieses Handys spielen (Testversion)
          </button>
        )}

        <div className="grid grid-cols-2 gap-4 mb-6">
          {state.players.map((player, index) => {
            const active = index === state.currentPlayerIndex;
            return (
              <div
                key={player.id}
                className={`min-w-0 rounded-xl p-4 text-center transition-all ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 ring-2 ring-yellow-400'
                    : 'bg-white/10'
                }`}
              >
                <div className="flex flex-wrap justify-between items-start gap-2 mb-2">
                  <p
                    className={`min-w-0 break-words text-left text-sm font-medium ${active ? 'text-yellow-200' : 'text-gray-400'}`}
                  >
                    {player.name}
                    {active && ' 🎯'}
                  </p>
                  <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 rounded-full shadow-lg">
                    <span className="text-white font-black text-xl">{player.legsWon}</span>
                    <span className="text-white/80 text-xs ml-1 font-bold">LEGS</span>
                  </div>
                </div>
                <p className={`font-black ${active ? 'text-5xl text-white' : 'text-4xl text-gray-300'}`}>
                  {player.score}
                </p>
                {active && (
                  <div className="mt-2">
                    <ShotDots shots={player.shots} />
                    {!player.hasStarted && (
                      <p className="text-yellow-300 text-xs mt-1 font-bold animate-pulse">
                        ⚡ Double zum Starten!
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <ThrowInput disabled={state.gamePhase === 'ended'} />
          </div>
          <ScoreBoard gameState={state} />
        </div>
      </div>

      <GameOverModal state={state}>
        <button
          onClick={startNewLeg}
          className="w-full mb-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold text-white transition"
        >
          🎯 Neues Leg starten
        </button>
      </GameOverModal>
    </div>
  );
}

export default Darts501Game;
