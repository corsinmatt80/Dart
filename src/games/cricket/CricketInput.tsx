import { Fragment } from 'react';
import { HitData } from '../types';
import { CRICKET_TARGETS } from './logic';
import { useT } from '../../hooks/useT';

const LABELS = { 1: 'Single', 2: 'Double', 3: 'Triple' } as const;

/** Nur die Felder, die bei Cricket zählen; alles andere ist „Daneben“. */
function CricketInput({ onHit, disabled = false }: { onHit: (hit: HitData) => void; disabled?: boolean }) {
  const t = useT();
  const hit = (value: number, multiplier: 1 | 2 | 3) => onHit({ value, multiplier, points: value * multiplier });
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[3rem_repeat(3,1fr)] items-center gap-1.5">
        {CRICKET_TARGETS.map((target) => (
          <Fragment key={target}>
            <span className="text-center font-display text-2xl font-bold">{target === 25 ? 'Bull' : target}</span>
            {([1, 2, 3] as const).map((m) =>
              target === 25 && m === 3 ? (
                <span key={m} />
              ) : (
                <button
                  key={m}
                  onClick={() => hit(target, m)}
                  disabled={disabled}
                  aria-label={`${LABELS[m]} ${target === 25 ? 'Bull' : target}`}
                  className="btn min-h-11 px-1"
                >
                  {target === 25 ? target * m : LABELS[m]}
                </button>
              )
            )}
          </Fragment>
        ))}
      </div>
      <button onClick={() => hit(0, 1)} disabled={disabled} className="btn w-full">
        {t('Daneben oder andere Zahl', 'Miss or other number')}
      </button>
    </div>
  );
}

export default CricketInput;
