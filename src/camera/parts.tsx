import { ReactNode } from 'react';
import { X } from 'lucide-react';
import { useT } from '../hooks/useT';
import { hitLabel } from '../vision/board';
import { TurnDart } from './turn';

/** Ein erkannter Dart; antippen korrigiert ihn. */
export function DartSlot({ dart, onClick }: { dart: TurnDart; onClick: () => void }) {
  const t = useT();
  const label = hitLabel(dart.hit, t('Daneben', 'Miss'));
  return (
    <button
      onClick={onClick}
      className={`land h-[4.5rem] min-w-0 rounded-xl border font-display font-bold leading-none ${
        dart.unsure ? 'border-signal bg-signal text-black' : 'border-line bg-panel'
      } ${dart.counted ? '' : 'line-through opacity-50'}`}
    >
      <span className={dart.hit.value === 0 ? 'text-2xl' : 'text-5xl'}>{label}</span>
      {dart.unsure && <span className="block font-sans text-xs font-bold">{t('bitte prüfen', 'please check')}</span>}
    </button>
  );
}

/** Fenster, das von unten hereinkommt, in Daumennähe. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const t = useT();
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70"
    >
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-t-3xl border-t border-line bg-bg p-4 pb-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-3xl font-bold leading-none">{label}</h2>
          <button onClick={onClose} aria-label={t('Schliessen', 'Close')} autoFocus className="icon-btn">
            <X size={24} />
          </button>
        </div>
        <div className="grid gap-2">{children}</div>
      </div>
    </div>
  );
}
