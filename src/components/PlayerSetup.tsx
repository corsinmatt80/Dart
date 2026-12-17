import { useState } from 'react';
import { useAppStore } from '../store/appStore';
import { getRouteFromHash, navigateToMenu } from '../lib/navigation';
import { MAX_PLAYERS, MIN_PLAYERS } from '../games/types';
import { Plus, X } from 'lucide-react';

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function PlayerSetup() {
  const { players: savedPlayers, setPlayers, gameState } = useAppStore();
  const [playerNames, setPlayerNames] = useState<string[]>(() =>
    savedPlayers.length > 0 ? savedPlayers.map((p) => p.name) : ['Spieler 1', 'Spieler 2']
  );
  const [newPlayerName, setNewPlayerName] = useState('');

  const isFull = playerNames.length >= MAX_PLAYERS;

  const addPlayer = () => {
    if (newPlayerName.trim() && !isFull) {
      setPlayerNames([...playerNames, newPlayerName]);
      setNewPlayerName('');
    }
  };

  const removePlayer = (index: number) => {
    if (playerNames.length > MIN_PLAYERS) {
      setPlayerNames(playerNames.filter((_, i) => i !== index));
    }
  };

  const updatePlayerName = (index: number, name: string) => {
    const updated = [...playerNames];
    updated[index] = name;
    setPlayerNames(updated);
  };

  const savePlayers = () => {
    // Ein eingetippter, noch nicht hinzugefügter Name soll nicht verloren gehen
    const players = [...playerNames, isFull ? '' : newPlayerName]
      .map((name) => name.trim())
      .filter(Boolean)
      .map((name) => ({ id: generateUUID(), name }));

    if (players.length < MIN_PLAYERS) {
      alert(`Bitte mindestens ${MIN_PLAYERS} Namen eingeben`);
      return;
    }
    if (
      gameState?.gamePhase === 'playing' &&
      !window.confirm('Neue Spieler beenden das laufende Spiel. Fortfahren?')
    ) {
      return;
    }
    setPlayers(players);
    if (getRouteFromHash() === 'players') navigateToMenu();
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-6 pt-6">
      <h1 className="font-display text-5xl font-bold leading-none">Wer spielt mit?</h1>
      <p className="mb-6 mt-2 text-muted">In dieser Reihenfolge wird geworfen.</p>

      <ol className="space-y-2">
        {playerNames.map((name, index) => (
          <li key={index} className="flex items-center gap-2">
            <span className="w-7 shrink-0 text-center font-display text-3xl font-bold text-accent">{index + 1}</span>
            <input
              type="text"
              value={name}
              onChange={(e) => updatePlayerName(index, e.target.value)}
              className="field"
              placeholder={`Spieler ${index + 1}`}
              aria-label={`Name von Spieler ${index + 1}`}
            />
            <button
              onClick={() => removePlayer(index)}
              disabled={playerNames.length <= MIN_PLAYERS}
              aria-label={`${name || `Spieler ${index + 1}`} entfernen`}
              className="icon-btn text-muted disabled:opacity-30"
            >
              <X size={22} />
            </button>
          </li>
        ))}
        <li className="flex items-center gap-2 pt-2">
          <span className="w-7 shrink-0" />
          <input
            type="text"
            value={newPlayerName}
            onChange={(e) => setNewPlayerName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
            className="field border-dashed"
            disabled={isFull}
            placeholder={isFull ? `Höchstens ${MAX_PLAYERS} Spieler` : 'Weiterer Name'}
            aria-label="Weiterer Spieler"
          />
          <button
            onClick={addPlayer}
            disabled={isFull || !newPlayerName.trim()}
            aria-label="Hinzufügen"
            className="icon-btn border border-line bg-panel disabled:opacity-40"
          >
            <Plus size={22} />
          </button>
        </li>
      </ol>

      <button onClick={savePlayers} className="btn-go mt-8 w-full">
        Weiter zur Spielauswahl
      </button>
    </main>
  );
}

export default PlayerSetup;
