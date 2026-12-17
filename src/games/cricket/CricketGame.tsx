import CameraPlayButton from '../../components/CameraPlayButton';
import GameHeader, { Badge } from '../../components/GameHeader';
import GameOverModal from '../../components/GameOverModal';
import BackToMenuButton from '../../components/BackToMenuButton';
import ShotDots from '../../components/ShotDots';
import { useAppStore } from '../../store/appStore';
import { useGameActions } from '../../hooks/useGameActions';
import CricketInput from './CricketInput';
import {
  CRICKET_TARGETS,
  CricketGameState,
  MARKS_TO_CLOSE,
  closedCount,
  rankPlayers,
} from './logic';

const MARK_COLORS = [
  'bg-gray-600',
  'bg-gradient-to-r from-cyan-400 to-blue-500',
  'bg-gradient-to-r from-yellow-400 to-orange-500',
  'bg-gradient-to-r from-lime-400 via-green-400 to-emerald-400 shadow-lg shadow-green-500/50',
];

function MarkBar({ marks }: { marks: number }) {
  const closed = marks >= MARKS_TO_CLOSE;
  return (
    <div className="w-full">
      <div
        className={`h-4 rounded-full overflow-hidden ${
          closed ? 'bg-green-900/50 ring-2 ring-green-400' : 'bg-white/10'
        }`}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${MARK_COLORS[marks]}`}
          style={{ width: `${(marks / MARKS_TO_CLOSE) * 100}%` }}
        />
      </div>
      {closed && (
        <div className="text-center text-lime-400 text-xs mt-0.5 font-black">✓ ZU</div>
      )}
    </div>
  );
}

const RANK_STYLES = [
  { row: 'bg-gradient-to-r from-yellow-600/50 to-amber-600/50 border-yellow-500/50', rank: 'text-yellow-400' },
  { row: 'bg-gradient-to-r from-gray-400/30 to-gray-500/30 border-gray-400/30', rank: 'text-gray-300' },
  { row: 'bg-gradient-to-r from-orange-700/30 to-orange-800/30 border-orange-600/30', rank: 'text-orange-400' },
];
const DEFAULT_RANK_STYLE = { row: 'bg-white/5 border-white/10', rank: 'text-gray-500' };

export function Leaderboard({ state }: { state: CricketGameState }) {
  return (
    <div className="space-y-2 mb-6">
      {rankPlayers(state).map((player, idx) => {
        const style = RANK_STYLES[idx] ?? DEFAULT_RANK_STYLE;
        return (
          <div
            key={player.id}
            className={`flex items-center justify-between p-3 rounded-xl border ${style.row}`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className={`text-2xl font-black ${style.rank}`}>#{idx + 1}</span>
              <div className="min-w-0">
                <p className="font-bold text-white truncate">{player.name}</p>
                <p className="text-xs text-gray-400">
                  {closedCount(player)}/{CRICKET_TARGETS.length} geschlossen
                </p>
              </div>
            </div>
            <p className={`font-black text-xl ${idx === 0 ? 'text-green-400' : 'text-red-400'}`}>
              {player.points} Pkt.
            </p>
          </div>
        );
      })}
    </div>
  );
}

function CricketGame({ state }: { state: CricketGameState }) {
  const undoAvailable = useAppStore((s) => s.history.length > 0);
  const { throwDart, undoThrow } = useGameActions();
  const currentPlayer = state.players[state.currentPlayerIndex];
  const columns = {
    gridTemplateColumns: `48px repeat(${state.players.length}, minmax(64px, 1fr))`,
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-dark via-green-900 to-dark p-4">
      <div className="max-w-7xl mx-auto">
        <GameHeader title="🎯 Cricket" titleClassName="text-green-400">
          <Badge className="bg-red-600/50 text-red-200">Wenigste Punkte gewinnt!</Badge>
          <Badge className="bg-blue-600/50 text-blue-200">
            Runde {state.round}/{state.maxRounds}
          </Badge>
        </GameHeader>
        <CameraPlayButton />

        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl p-4 mb-4 flex justify-between items-center gap-4">
          <div className="min-w-0">
            <p className="text-blue-200 text-sm">Am Wurf</p>
            <p className="text-white font-black text-2xl truncate">{currentPlayer.name}</p>
          </div>
          <ShotDots shots={currentPlayer.shots} />
        </div>

        <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 mb-6 border border-white/20 overflow-x-auto">
          <div className="grid gap-2 mb-3" style={columns}>
            <div />
            {state.players.map((player, idx) => (
              <div
                key={player.id}
                className={`text-center font-bold truncate px-1 text-sm ${
                  idx === state.currentPlayerIndex ? 'text-yellow-400' : 'text-white'
                }`}
              >
                {player.name}
              </div>
            ))}
          </div>

          {CRICKET_TARGETS.map((target, index) => {
            const closed = state.players.every((p) => p.marks[target] >= MARKS_TO_CLOSE);
            return (
              <div
                key={target}
                className={`grid gap-2 py-3 items-center ${closed ? 'opacity-40' : ''} ${
                  index % 2 === 0 ? 'bg-white/5' : ''
                }`}
                style={columns}
              >
                <div
                  className={`text-center font-black text-lg ${
                    closed ? 'text-gray-500 line-through' : 'text-white'
                  }`}
                >
                  {target === 25 ? 'Bull' : target}
                </div>
                {state.players.map((player, idx) => (
                  <div
                    key={player.id}
                    className={`px-1 py-1 rounded-lg ${
                      idx === state.currentPlayerIndex ? 'bg-blue-600/20' : ''
                    }`}
                  >
                    <MarkBar marks={player.marks[target]} />
                  </div>
                ))}
              </div>
            );
          })}

          <div className="grid gap-2 py-4 border-t-2 border-white/30 mt-2 items-center" style={columns}>
            <div className="text-center text-gray-400 font-bold text-xs">Punkte</div>
            {state.players.map((player, idx) => (
              <div
                key={player.id}
                className={`text-center font-black text-2xl ${
                  idx === state.currentPlayerIndex ? 'text-yellow-400' : 'text-red-400'
                }`}
              >
                {player.points}
              </div>
            ))}
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <CricketInput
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
                <li>• 3 Treffer = Zahl geschlossen</li>
                <li>• Weitere Treffer = Punkte für Gegner, die sie offen haben</li>
                <li>• Alle 7 geschlossen + wenigste Punkte = Sieg</li>
              </ul>
            </div>
            <BackToMenuButton />
          </div>
        </div>
      </div>

      <GameOverModal state={state}>
        <Leaderboard state={state} />
      </GameOverModal>
    </div>
  );
}

export default CricketGame;
