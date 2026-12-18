import { Volume2, VolumeX } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useT } from '../hooks/useT';

function SoundButton({ className = 'icon-btn', text = false }: { className?: string; text?: boolean }) {
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  const toggleSound = useAppStore((s) => s.toggleSound);
  const t = useT();
  const label = soundEnabled ? t('Ton ausschalten', 'Sound off') : t('Ton einschalten', 'Sound on');
  return (
    <button
      onClick={() => {
        // Laufende Ansage sofort abbrechen
        if (soundEnabled) window.speechSynthesis?.cancel();
        toggleSound();
      }}
      className={className}
      aria-label={label}
    >
      {soundEnabled ? <Volume2 size={22} /> : <VolumeX size={22} />}
      {text && label}
    </button>
  );
}

export default SoundButton;
