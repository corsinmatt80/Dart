import { useState } from 'react';
import { HitData } from '../games/types';
import { useT } from '../hooks/useT';

interface DartInputProps {
  onHit: (hit: HitData) => void;
  disabled?: boolean;
}

const MULTIPLIERS = [
  { value: 1, label: 'Single' },
  { value: 2, label: 'Double' },
  { value: 3, label: 'Triple' },
] as const;

function DartInput({ onHit, disabled = false }: DartInputProps) {
  const [selected, setSelected] = useState<1 | 2 | 3>(1);
  const t = useT();
  const hit = (value: number, multiplier: 1 | 2 | 3) => onHit({ value, multiplier, points: value * multiplier });
  const prefix = { 1: '', 2: 'D', 3: 'T' }[selected];

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-panel p-1">
        {MULTIPLIERS.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => setSelected(value)}
            disabled={disabled}
            aria-pressed={selected === value}
            className={`min-h-11 rounded-lg font-bold disabled:opacity-40 ${
              selected === value ? 'bg-accent text-on-accent' : 'text-fg'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            onClick={() => hit(n, selected)}
            disabled={disabled}
            aria-label={prefix + n}
            className="btn px-0 font-display text-2xl"
          >
            <span>
              {prefix && <span className="text-base text-accent">{prefix}</span>}
              {n}
            </span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <button onClick={() => hit(0, 1)} disabled={disabled} className="btn px-1">
          {t('Daneben', 'Miss')}
        </button>
        <button onClick={() => hit(25, 1)} disabled={disabled} className="btn px-1">
          Bull 25
        </button>
        <button onClick={() => hit(25, 2)} disabled={disabled} className="btn px-1">
          Bull 50
        </button>
      </div>
    </div>
  );
}

export default DartInput;
