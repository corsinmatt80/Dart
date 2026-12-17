import { Play, Smartphone, Users } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { navigateTo } from '../lib/navigation';
import { GameType } from '../games/types';
import { GAME_TYPES, gameRegistry } from '../games/registry';

function GameMenu() {
  const players = useAppStore((s) => s.players);
  const gameState = useAppStore((s) => s.gameState);
  const clearGame = useAppStore((s) => s.clearGame);
  const running = gameState?.gamePhase === 'playing' ? gameState : null;

  const selectGame = (game: GameType) => {
    if (running) {
      const title = gameRegistry[running.type].title;
      if (!window.confirm(`Das laufende ${title}-Spiel verwerfen und neu beginnen?`)) return;
    }
    clearGame();
    navigateTo(game);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-dark via-blue-900 to-dark flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <h1 className="text-4xl font-bold text-center mb-2 text-accent">Spielauswahl</h1>
        <p className="text-center text-gray-400 mb-12">Wähle dein Dart-Spiel</p>

        {running && (
          <button
            onClick={() => navigateTo(running.type)}
            className="w-full bg-green-600/40 border border-green-400 rounded-lg p-4 mb-4 text-left hover:bg-green-600/60 transition flex items-center gap-3"
          >
            <Play className="text-green-300 shrink-0" size={24} />
            <span>
              <span className="block text-white font-bold">
                {gameRegistry[running.type].title} fortsetzen
              </span>
              <span className="block text-green-200 text-sm">
                {running.players[running.currentPlayerIndex].name} ist am Wurf
              </span>
            </span>
          </button>
        )}

        {/* Handy-Kamera verbinden */}
        <button
          onClick={() => navigateTo('connect')}
          className="w-full bg-blue-600/30 border border-blue-500 rounded-lg p-4 mb-8 text-left hover:bg-blue-600/50 transition flex items-center gap-3"
        >
          <Smartphone className="text-blue-400" size={24} />
          <div className="flex-1">
            <h3 className="text-white font-bold">📱 Mit Handy-Kamera verbinden</h3>
            <p className="text-blue-200 text-sm">
              QR-Code anzeigen, mit dem Handy scannen — das Kamerabild wird hier live ausgewertet.
            </p>
          </div>
        </button>

        {import.meta.env.DEV && (
          <button
            onClick={() => navigateTo('kamera')}
            className="w-full bg-purple-600/30 border border-purple-400 rounded-lg p-4 mb-8 text-left hover:bg-purple-600/50 transition"
          >
            <span className="block text-white font-bold">🧪 Kamera-Test (nur lokal)</span>
            <span className="block text-purple-200 text-sm">
              Board ausrichten und Testwürfe aufnehmen, direkt auf diesem Gerät.
            </span>
          </button>
        )}

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {GAME_TYPES.map((type) => {
            const { title, description, icon: Icon, colorClassName } = gameRegistry[type];
            return (
              <button
                key={type}
                onClick={() => selectGame(type)}
                className="flex flex-col items-start text-left bg-white/10 backdrop-blur-md rounded-lg p-6 hover:bg-white/20 transition transform hover:scale-105 border border-white/30"
              >
                <Icon className={`${colorClassName} mb-4`} size={40} />
                <span className="text-2xl font-bold text-white mb-2">{title}</span>
                <span className="text-gray-300 mb-4">{description}</span>
                <span className={`${colorClassName} font-semibold mt-auto`}>Spielen →</span>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => navigateTo('players')}
          className="w-full px-6 py-3 bg-white/10 hover:bg-white/20 rounded-lg font-bold text-white transition flex items-center justify-center gap-2 border border-white/30"
        >
          <Users size={20} /> Spieler ändern
        </button>

        <div className="mt-8 bg-white/5 rounded-lg p-4 border border-white/20">
          <p className="text-gray-400 text-sm mb-2">Spieler ({players.length})</p>
          <div className="flex flex-wrap gap-2">
            {players.map((player) => (
              <span
                key={player.id}
                className="bg-accent/20 text-accent px-3 py-1 rounded-full text-sm"
              >
                {player.name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default GameMenu;
