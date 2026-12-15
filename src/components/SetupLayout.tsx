import { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

interface SetupLayoutProps {
  title: string;
  /** Mittlere Farbe des Hintergrundverlaufs, z. B. `via-red-900`. */
  backgroundClassName: string;
  startClassName: string;
  onStart: () => void;
  onBack: () => void;
  children: ReactNode;
}

function SetupLayout({
  title,
  backgroundClassName,
  startClassName,
  onStart,
  onBack,
  children,
}: SetupLayoutProps) {
  return (
    <div
      className={`min-h-screen bg-gradient-to-br from-dark ${backgroundClassName} to-dark p-4 flex items-center justify-center`}
    >
      <div className="w-full max-w-md bg-white/10 backdrop-blur-md rounded-2xl p-6 border border-white/20 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={onBack}
            aria-label="Zurück zum Menü"
            className="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white transition"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-2xl font-bold text-white">{title}</h1>
        </div>

        {children}

        <button
          onClick={onStart}
          className={`w-full py-4 bg-gradient-to-r rounded-xl font-black text-xl text-white transition shadow-lg ${startClassName}`}
        >
          🎯 Spiel starten!
        </button>
      </div>
    </div>
  );
}

export function RulesBox({ children }: { children: ReactNode }) {
  return (
    <div className="mb-6 p-4 bg-white/5 rounded-lg border border-white/10">
      <p className="text-gray-400 text-sm mb-2">Spielregeln:</p>
      <ul className="text-white text-sm space-y-2">{children}</ul>
    </div>
  );
}

export default SetupLayout;
