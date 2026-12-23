import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useAppStore } from './store/appStore';
import { getRouteFromHash, keepCamera, navigateTo, navigateToMenu, useCameraHold } from './lib/navigation';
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
  const gameType = useAppStore((s) => s.gameState?.type);
  const t = useT();
  const [route, setRoute] = useState(getRouteFromHash);
  const display = useLink((s) => s.role === 'anzeige');
  const view = useLink((s) => (s.role === 'anzeige' ? s.view : null));
  // Der Laptop filmt nie selbst, auch wenn er einmal auf der Kamera-Seite war
  const kept = useCameraHold((s) => s.kept) && !display;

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

  // Handy: Die Kamera bleibt im Menü und Setup an; ein laufendes Spiel geht zurück zur Kamera
  const otherPage = route === 'anzeige' || (route !== 'spielen' && CAMERA_ROUTES.includes(route));
  useEffect(() => {
    if (display) keepCamera(false);
    else if (route === 'spielen') keepCamera(true);
    else if (otherPage) keepCamera(false);
    else if (kept && isGameType(route) && gameType === route) navigateTo('spielen');
  }, [route, otherPage, kept, gameType, display]);

  // Handy: Wird am Laptop ein neues Spiel gestartet, gleich zurück zur Kamera
  const hadGame = useRef(!!gameType);
  useEffect(() => {
    if (kept && gameType && !hadGame.current && route !== 'spielen') navigateTo('spielen');
    hadGame.current = !!gameType;
  }, [gameType]); // eslint-disable-line react-hooks/exhaustive-deps

  // Laptop: Sobald am Handy ein Spiel läuft, es zeigen. Wer selbst ins Menü geht,
  // bleibt dort, bis ein neues Spiel beginnt (auch wenn sich das Handy neu verbindet).
  const watching = !!view;
  const follow = useRef(true);
  useEffect(() => {
    if (!gameType) follow.current = true;
  }, [gameType]);
  useEffect(() => {
    if (watching && route !== gameType) follow.current = false;
  }, [route]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const type = useAppStore.getState().gameState?.type;
    if (watching && type && follow.current) navigateTo(type);
  }, [watching]);

  if (view && gameType === route) return <CameraDisplay view={view} />;
  if (route === 'anzeige') return <DisplayPage />;

  if (route !== 'spielen' && CAMERA_ROUTES.includes(route)) {
    return (
      <Suspense fallback={<p className="p-4 text-white">{t('Lädt …', 'Loading …')}</p>}>
        {route === 'aufnahmen' && LabelPage ? <LabelPage /> : <CameraPage key={route} mode="aufnehmen" />}
      </Suspense>
    );
  }

  const camera = CAMERA_ROUTES.includes('spielen') && (route === 'spielen' || kept);
  const screen =
    route === 'spielen' ? null : !hasPlayers || route === 'players' ? (
      <PlayerSetup />
    ) : isGameType(route) ? (
      kept && gameType === route ? null : <GameScreen key={route} type={route} />
    ) : (
      <GameMenu />
    );

  return (
    <>
      {camera && (
        <Suspense fallback={<p className="p-4 text-white">{t('Lädt …', 'Loading …')}</p>}>
          <CameraPage mode="spielen" />
        </Suspense>
      )}
      {/* Deckt die Kamera zu, ohne sie anzuhalten (iOS hält versteckte Videos an) */}
      {camera && screen ? <div className="fixed inset-0 z-40 overflow-y-auto bg-bg">{screen}</div> : screen}
    </>
  );
}

export default App;
