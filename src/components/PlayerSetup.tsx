import { useEffect, useState } from 'react';
import { useAppStore } from '../store/appStore';
import { getRouteFromHash, navigateToMenu } from '../lib/navigation';
import { MAX_PLAYERS, MIN_PLAYERS } from '../games/types';
import { Plus, X } from 'lucide-react';
import { useT, tr } from '../hooks/useT';
import LanguageSwitch from './LanguageSwitch';

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function PlayerSetup() {
  const { players: savedPlayers, setPlayers, gameState } = useAppStore();
  const t = useT();
  const [playerNames, setPlayerNames] = useState<string[]>(() =>
    savedPlayers.length > 0 ? savedPlayers.map((p) => p.name) : [1, 2].map((n) => tr(`Spieler ${n}`, `Player ${n}`))
  );
  const [newPlayerName, setNewPlayerName] = useState('');
  const language = useAppStore((s) => s.language);

  // Unveränderte Vorschläge wie „Spieler 1“ wechseln mit der Sprache
  useEffect(() => {
    setPlayerNames((names) =>
      names.map((name) => name.replace(/^(?:Spieler|Player) (\d+)$/, (_, n) => tr(`Spieler ${n}`, `Player ${n}`)))
    );
  }, [language]);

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
      alert(t(`Bitte mindestens ${MIN_PLAYERS} Namen eingeben`, `Please enter at least ${MIN_PLAYERS} names`));
      return;
    }
    if (
      gameState?.gamePhase === 'playing' &&
      !window.confirm(t('Neue Spieler beenden das laufende Spiel. Fortfahren?', 'New players end the current game. Continue?'))
    ) {
      return;
    }
    setPlayers(players);
    if (getRouteFromHash() === 'players') navigateToMenu();
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-6 pt-6">
      <div className="flex items-start justify-between gap-3">
        <h1 className="font-display text-5xl font-bold leading-none">{t('Wer spielt mit?', "Who's playing?")}</h1>
        <LanguageSwitch />
      </div>
      <p className="mb-6 mt-2 text-muted">{t('In dieser Reihenfolge wird geworfen.', 'Players throw in this order.')}</p>

      <ol className="space-y-2">
        {playerNames.map((name, index) => (
          <li key={index} className="flex items-center gap-2">
            <span className="w-7 shrink-0 text-center font-display text-3xl font-bold text-accent">{index + 1}</span>
            <input
              type="text"
              value={name}
              onChange={(e) => updatePlayerName(index, e.target.value)}
              className="field"
              placeholder={t(`Spieler ${index + 1}`, `Player ${index + 1}`)}
              aria-label={t(`Name von Spieler ${index + 1}`, `Name of player ${index + 1}`)}
            />
            <button
              onClick={() => removePlayer(index)}
              disabled={playerNames.length <= MIN_PLAYERS}
              aria-label={t(`${name || `Spieler ${index + 1}`} entfernen`, `Remove ${name || `player ${index + 1}`}`)}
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
            placeholder={isFull ? t(`Höchstens ${MAX_PLAYERS} Spieler`, `At most ${MAX_PLAYERS} players`) : t('Weiterer Name', 'Another name')}
            aria-label={t('Weiterer Spieler', 'Another player')}
          />
          <button
            onClick={addPlayer}
            disabled={isFull || !newPlayerName.trim()}
            aria-label={t('Hinzufügen', 'Add')}
            className="icon-btn border border-line bg-panel disabled:opacity-40"
          >
            <Plus size={22} />
          </button>
        </li>
      </ol>

      <button onClick={savePlayers} className="btn-go mt-8 w-full">
        {t('Weiter zur Spielauswahl', 'Continue to game selection')}
      </button>
    </main>
  );
}

export default PlayerSetup;
