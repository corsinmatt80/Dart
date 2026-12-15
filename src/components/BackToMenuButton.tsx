import { ArrowLeft } from 'lucide-react';
import { navigateToMenu } from '../lib/navigation';

/** Das Spiel bleibt gespeichert und lässt sich im Menü fortsetzen. */
function BackToMenuButton() {
  return (
    <button
      onClick={navigateToMenu}
      className="w-full px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg font-bold text-white transition flex items-center justify-center gap-2 border border-white/30"
    >
      <ArrowLeft size={18} /> Zurück zum Menü
    </button>
  );
}

export default BackToMenuButton;
