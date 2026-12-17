import { useAppStore } from '../store/appStore';
import { navigateTo } from '../lib/navigation';

/** Wechselt im laufenden Spiel zur Kamera-Ansicht. */
function CameraPlayButton() {
  const playing = useAppStore((s) => s.gameState?.gamePhase === 'playing');
  if (!playing) return null;
  return (
    <button
      onClick={() => navigateTo('spielen')}
      className="mb-4 w-full rounded-xl bg-green-600 px-4 py-3 font-bold text-white"
    >
      📷 Mit der Kamera dieses Handys spielen (Testversion)
    </button>
  );
}

export default CameraPlayButton;
