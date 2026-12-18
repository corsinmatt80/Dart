import { Suspense, lazy, useEffect, useState } from 'react';
import { useAppStore } from './store/appStore';
import { getRouteFromHash, navigateToMenu } from './lib/navigation';
import { GameType } from './games/types';
import { GameStates } from './games/logic';
import { GameDefinition, gameRegistry, isGameType } from './games/registry';
import PlayerSetup from './components/PlayerSetup';
import { useT } from './hooks/useT';
import GameMenu from './components/GameMenu';
import PhoneCamera from './pages/PhoneCamera';
import DesktopReceiver from './pages/DesktopReceiver';
import './styles/global.css';

// DesktopReceiver importiert die Navigation von hier
export { navigateToMenu };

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
  const recordHit = useAppStore((s) => s.recordHit);
  const language = useAppStore((s) => s.language);
  const t = useT();
  const [route, setRoute] = useState(getRouteFromHash);

  // Für Vorlesefunktionen und Silbentrennung
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const handleHashChange = () => setRoute(getRouteFromHash());
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    // Listen for hits from smartphone (if desktop is open)
    const handleDartHit = (event: Event) => {
      const customEvent = event as CustomEvent;
      if (customEvent.detail) {
        recordHit(customEvent.detail);
      }
    };

    window.addEventListener('dartHit', handleDartHit);

    // Also sync with localStorage (Polling)
    const syncInterval = setInterval(() => {
      try {
        const hits = JSON.parse(localStorage.getItem('mobile_hits') || '[]');
        if (hits.length > 0) {
          // Take last hit
          const lastHit = hits[hits.length - 1];
          // Check if we already processed it (deduplication)
          const lastProcessedTimestamp = localStorage.getItem('last_hit_timestamp');
          if (!lastProcessedTimestamp || lastHit.timestamp > parseInt(lastProcessedTimestamp)) {
            recordHit(lastHit);
            localStorage.setItem('last_hit_timestamp', lastHit.timestamp.toString());
          }
        }
      } catch (err) {
        console.error('Sync error:', err);
      }
    }, 500);

    return () => {
      window.removeEventListener('dartHit', handleDartHit);
      clearInterval(syncInterval);
    };
  }, [recordHit]);

  // Handy-Kamera-Seite (wird per QR-Code geoeffnet)
  if (route === 'camera') return <PhoneCamera />;

  // Desktop-Empfaenger (zeigt QR, empfaengt Stream, fuehrt Detection aus)
  if (route === 'connect') return <DesktopReceiver />;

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
