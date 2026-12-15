import { KillerGameState } from '../games/killer/logic';
import { Darts501GameState } from '../games/darts501/logic';
import { DARTS_PER_TURN } from '../games/types';
import BackToMenuButton from './BackToMenuButton';

interface ScoreBoardProps {
  gameState: KillerGameState | Darts501GameState;
}

function KillerStatus({ state }: { state: KillerGameState }) {
  const player = state.players[state.currentPlayerIndex];
  return (
    <div className="space-y-4">
      <div className="bg-white/20 backdrop-blur-sm rounded-lg p-4 border-2 border-white/50">
        <p className="text-xs text-gray-200 mb-1 font-bold">EIGENE ZAHL</p>
        <p className="text-6xl font-black text-center">{player.randomNumber}</p>
      </div>

      {player.killer ? (
        <div className="bg-yellow-400/30 border-2 border-yellow-400 rounded-lg p-4 text-center shadow-lg shadow-yellow-500/50 animate-pulse">
          <p className="text-3xl font-black text-yellow-300">💀 KILLER 💀</p>
          <p className="text-xs text-yellow-200 mt-2">Jagt die anderen Spieler …</p>
        </div>
      ) : (
        <div>
          <p className="text-xs text-gray-200 font-bold mb-2">Fortschritt zum Killer</p>
          <div className="w-full bg-white/20 rounded-full h-3 border border-white/40">
            <div
              className="bg-gradient-to-r from-blue-400 to-purple-500 h-3 rounded-full transition-all duration-300"
              style={{ width: `${(player.hits / 3) * 100}%` }}
            />
          </div>
          <p className="text-center text-sm font-bold mt-2">{player.hits} / 3 Treffer</p>
        </div>
      )}
    </div>
  );
}

function Darts501Status({ state }: { state: Darts501GameState }) {
  const player = state.players[state.currentPlayerIndex];
  return (
    <div className="flex gap-4">
      <div>
        <p className="text-xs text-gray-300">Rest</p>
        <p className="text-3xl font-bold">{player.score}</p>
      </div>
      <div>
        <p className="text-xs text-gray-300">Darts</p>
        <p className="text-2xl font-bold">
          {player.shots}/{DARTS_PER_TURN}
        </p>
      </div>
    </div>
  );
}

/** Einheitliche Zeilen für die Spielerliste beider Spiele. */
function getRows(state: ScoreBoardProps['gameState']) {
  if (state.type === 'killer') {
    return state.players.map((p) => ({
      id: p.id,
      name: p.name,
      badge: `#${p.randomNumber}`,
      killer: p.killer,
      eliminated: p.eliminated,
      hits: p.hits as number | null,
    }));
  }
  return state.players.map((p) => ({
    id: p.id,
    name: p.name,
    badge: `${p.score}`,
    killer: false,
    eliminated: false,
    hits: null,
  }));
}

function ScoreBoard({ gameState }: ScoreBoardProps) {
  const rows = getRows(gameState);
  const current = rows[gameState.currentPlayerIndex];

  return (
    <div className="space-y-4">
      <div
        className={`rounded-lg p-6 text-white transition ${
          current.killer
            ? 'bg-gradient-to-r from-red-600 to-orange-600 ring-2 ring-yellow-400 shadow-lg shadow-red-500'
            : 'bg-gradient-to-r from-primary to-accent'
        }`}
      >
        <p className="text-sm text-gray-200 mb-1">Am Wurf</p>
        <h2 className="text-3xl font-bold mb-4 break-words">{current.name}</h2>
        {gameState.type === 'killer' ? (
          <KillerStatus state={gameState} />
        ) : (
          <Darts501Status state={gameState} />
        )}
      </div>

      <div className="bg-white/10 backdrop-blur-md rounded-lg p-4 border border-white/20">
        <h3 className="text-white font-bold mb-3 text-sm">SPIELER</h3>
        <div className="space-y-2">
          {rows.map((player, idx) => (
            <div
              key={player.id}
              className={`p-3 rounded-lg transition border-l-4 ${
                idx === gameState.currentPlayerIndex
                  ? 'bg-accent/30 border-accent'
                  : player.killer
                    ? 'bg-yellow-900/30 border-yellow-400 shadow-md shadow-yellow-500/30'
                    : 'bg-white/5 border-transparent'
              } ${player.eliminated ? 'opacity-40 line-through' : ''}`}
            >
              <div className="flex justify-between items-center gap-2">
                <span className={`font-bold ${player.killer ? 'text-yellow-400' : 'text-white'}`}>
                  {player.name}
                  {player.killer && ' 💀'}
                  {player.eliminated && ' ❌'}
                </span>
                <span className="text-lg font-black bg-white/20 px-3 py-1 rounded">
                  {player.badge}
                </span>
              </div>

              {player.hits !== null && (
                <div className="mt-2 w-full bg-white/20 rounded-full h-2 border border-white/30">
                  <div
                    className={`h-2 rounded-full transition-all duration-300 ${
                      player.killer
                        ? 'bg-gradient-to-r from-yellow-400 to-amber-500'
                        : 'bg-gradient-to-r from-blue-400 to-purple-500'
                    }`}
                    style={{ width: `${(player.hits / 3) * 100}%` }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <BackToMenuButton />
    </div>
  );
}

export default ScoreBoard;
