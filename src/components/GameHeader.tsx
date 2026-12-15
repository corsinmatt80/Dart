import { ReactNode } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useAppStore } from '../store/appStore';

interface GameHeaderProps {
  title: string;
  titleClassName: string;
  /** Kleine Hinweise unter dem Titel, siehe `Badge`. */
  children?: ReactNode;
}

export function Badge({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`text-xs px-2 py-0.5 rounded ${className}`}>{children}</span>;
}

function GameHeader({ title, titleClassName, children }: GameHeaderProps) {
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  const toggleSound = useAppStore((s) => s.toggleSound);

  const handleToggle = () => {
    // Laufende Ansage sofort abbrechen
    if (soundEnabled) window.speechSynthesis?.cancel();
    toggleSound();
  };

  const label = soundEnabled ? 'Ton ausschalten' : 'Ton einschalten';
  return (
    <div className="flex justify-between items-center mb-4">
      <div>
        <h1 className={`text-2xl font-bold ${titleClassName}`}>{title}</h1>
        {children && <div className="flex flex-wrap gap-2 mt-1">{children}</div>}
      </div>
      <button
        onClick={handleToggle}
        className="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white transition"
        title={label}
        aria-label={label}
      >
        {soundEnabled ? <Volume2 size={24} /> : <VolumeX size={24} />}
      </button>
    </div>
  );
}

export default GameHeader;
