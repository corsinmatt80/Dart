import { Suspense, lazy, useEffect, useState } from 'react';
import { useAppStore } from './store/appStore';
import { getRouteFromHash, navigateToMenu } from './lib/navigation';
import { GameType } from './games/types';
import { GameStates } from './games/logic';
import { GameDefinition, gameRegistry, isGameType } from './games/registry';
import PlayerSetup from './components/PlayerSetup';
import { useT } from './hooks/useT';
import GameMenu from './components/GameMenu';
import { CameraDisplay, DisplayPage } from './remote/DisplayPage';
import { resumeLink, useLink } from './remote/link';
import './styles/global.css';

const CameraPage = lazy(() => import('./camera/CameraPage'));
// Aufnehmen und Prüfen brauchen den Mac als Speicher, daher nur im Entwicklungsserver
const CAMERA_ROUTES = import.meta.env.DEV ? ['spielen', 'kamera', 'aufnahmen'] : ['spielen'];
const LabelPage = import.meta.env.DEV ? lazy(() => import('./camera/LabelPage')) : null;

/** Zeigt das laufende Spiel dieses Typs oder, falls keines läuft, dessen Setup. */
function GameScreen<K extends GameType>({ type }: { type: K }) {
  const gameState = useAppStore((s) => s.gameState);
  const startGame = useAppStore((s) => s.startGame);
  const { Setup, Game }: GameDefinition<K> = gameRegistry[type];

  if (gameState?.type === type) {
    return <Game state={gameState as GameStates[K]} />;
  }
  return <Setup onStart={(options) => startGame(type, options)} onBack={navigateToMenu} />;
}

function App() {
  const hasPlayers = useAppStore((s) => s.players.length > 0);
  const language = useAppStore((s) => s.language);
  const t = useT();
  const [route, setRoute] = useState(getRouteFromHash);
  const view = useLink((s) => (s.role === 'anzeige' ? s.view : null));

  // Verbindung Handy ↔ Laptop nach dem Scannen oder Neuladen
  useEffect(resumeLink, []);

  // Für Vorlesefunktionen und Silbentrennung
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const handleHashChange = () => setRoute(getRouteFromHash());
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Laptop, während am Handy mit Kamera gespielt wird
  if (view) return <CameraDisplay view={view} />;
  if (route === 'anzeige') return <DisplayPage />;

  if (CAMERA_ROUTES.includes(route)) {
    return (
      <Suspense fallback={<p className="p-4 text-white">{t('Lädt …', 'Loading …')}</p>}>
        {route === 'aufnahmen' && LabelPage ? (
          <LabelPage />
        ) : (
          <CameraPage key={route} mode={route === 'spielen' ? 'spielen' : 'aufnehmen'} />
        )}
      </Suspense>
    );
  }

  if (!hasPlayers || route === 'players') return <PlayerSetup />;
  if (isGameType(route)) return <GameScreen key={route} type={route} />;
  return <GameMenu />;
}

export default App;
