import { Heart, Skull, Target, TrendingDown } from 'lucide-react';
import DartInput from '../../components/DartInput';
import CameraPlayButton from '../../components/CameraPlayButton';
import GameHeader, { Badge } from '../../components/GameHeader';
import GameOverModal from '../../components/GameOverModal';
import EventBanner from '../../components/EventBanner';
import BackToMenuButton from '../../components/BackToMenuButton';
import { useAppStore } from '../../store/appStore';
import { useGameActions } from '../../hooks/useGameActions';
import { DARTS_PER_TURN } from '../types';
import { LimboGameState, MISS_POINTS, throwTotal } from './logic';

function Hearts({ lives, max, size }: { lives: number; max: number; size: number }) {
  return (
    <div className="flex gap-1" role="img" aria-label={`${lives} von ${max} Leben`}>
      {Array.from({ length: max }, (_, i) => (
        <Heart
          key={i}
          size={size}
          className={i < lives ? 'text-red-500 fill-red-500' : 'text-gray-600'}
        />
      ))}
    </div>
  );
}

function LimboGame({ state }: { state: LimboGameState }) {
  const undoAvailable = useAppStore((s) => s.history.length > 0);
  const { throwDart, undoThrow } = useGameActions();

  const currentPlayer = state.players[state.currentPlayerIndex];
  const total = throwTotal(currentPlayer);
  const aliveCount = state.players.filter((p) => !p.eliminated).length;
  const limitSetter = state.players.find((p) => p.id === state.lastPlayerWhoSet);

  return (
    <div className="min-h-screen bg-gradient-to-br from-dark via-purple-900 to-dark p-4">
      <div className="max-w-4xl mx-auto">
        <GameHeader title="🎯 Limbo" titleClassName="text-purple-400">
          <Badge className="bg-purple-600/50 text-purple-200">Wie tief kommst du?</Badge>
        </GameHeader>
        <EventBanner event={state.lastEvent} />
        <CameraPlayButton />

        <div className="bg-gradient-to-r from-red-700 to-orange-700 rounded-2xl p-6 mb-4 text-center">
          <div className="flex items-center justify-center gap-2 text-red-200 text-sm mb-1">
            <TrendingDown size={16} />
            <span>WIRF UNTER</span>
          </div>
          <div className="text-7xl font-black text-white drop-shadow-lg">{state.currentLimit}</div>
          {limitSetter && (
            <p className="text-red-200 text-sm mt-2">Vorgelegt von {limitSetter.name}</p>
          )}
        </div>

        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl p-4 mb-4">
          <div className="flex justify-between items-center gap-4 mb-3">
            <div className="min-w-0">
              <p className="text-blue-200 text-sm">Am Wurf</p>
              <p className="text-white font-black text-2xl truncate">{currentPlayer.name}</p>
            </div>
            <Hearts lives={currentPlayer.lives} max={state.options.lives} size={24} />
          </div>

          <div className="flex items-center justify-between bg-black/20 rounded-lg p-3">
            <div className="flex items-center gap-2">
              {Array.from({ length: DARTS_PER_TURN }, (_, i) => (
                <div
                  key={i}
                  className={`w-12 h-12 rounded-lg flex items-center justify-center font-bold text-lg transition-all ${
                    i < currentPlayer.shots
                      ? 'bg-yellow-400 text-yellow-900 shadow-lg'
                      : 'bg-white/20 text-white/40 border border-white/30'
                  }`}
                >
                  {currentPlayer.currentThrows[i] ?? '-'}
                </div>
              ))}
            </div>
            <div className="text-right">
              <p className="text-blue-200 text-xs">Summe</p>
              <p
                className={`font-black text-2xl ${
                  total >= state.currentLimit ? 'text-red-400' : 'text-green-400'
                }`}
              >
                {total}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 mb-6">
          {state.players.map((player, idx) => (
            <div
              key={player.id}
              className={`p-3 rounded-xl border transition ${
                player.eliminated
                  ? 'bg-gray-800/50 border-gray-700 opacity-50'
                  : idx === state.currentPlayerIndex
                    ? 'bg-blue-600/30 border-blue-500 ring-2 ring-yellow-400'
                    : 'bg-white/10 border-white/20'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                {player.eliminated ? (
                  <Skull size={16} className="text-gray-500 shrink-0" />
                ) : (
                  <Target size={16} className="text-purple-400 shrink-0" />
                )}
                <span
                  className={`font-bold truncate ${
                    player.eliminated ? 'text-gray-500 line-through' : 'text-white'
                  }`}
                >
                  {player.name}
                </span>
              </div>
              <Hearts lives={player.lives} max={state.options.lives} size={14} />
              {player.lastThrow !== null && (
                <p className="text-xs text-gray-400 mt-1">Zuletzt: {player.lastThrow}</p>
              )}
            </div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <DartInput
              onHit={throwDart}
              onUndo={undoThrow}
              undoAvailable={undoAvailable}
              disabled={state.gamePhase === 'ended'}
            />
          </div>

          <div className="space-y-4">
            <div className="bg-white/10 backdrop-blur-md rounded-lg p-4 border border-white/20">
              <h3 className="text-white font-bold mb-2">Spielregeln</h3>
              <ul className="text-gray-300 text-sm space-y-1">
                <li>• 3 Darts pro Aufnahme</li>
                <li>• Die Summe muss UNTER dem Limit liegen</li>
                <li>• Deine Summe ist das neue Limit</li>
                <li className="text-red-400">• Daneben = {MISS_POINTS} Punkte!</li>
                <li>• Limit erreicht oder darüber = ein Leben weniger</li>
                <li>• Wer übrig bleibt, gewinnt!</li>
              </ul>
            </div>

            <div className="bg-white/10 backdrop-blur-md rounded-lg p-4 border border-white/20">
              <h3 className="text-white font-bold mb-2">Noch im Spiel</h3>
              <p className="text-3xl font-black text-green-400">
                {aliveCount} / {state.players.length}
              </p>
            </div>

            <BackToMenuButton />
          </div>
        </div>
      </div>
      <GameOverModal state={state} />
    </div>
  );
}

export default LimboGame;
