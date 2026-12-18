import { Heart } from 'lucide-react';
import Others, { upcoming } from '../../components/Others';
import { DARTS_PER_TURN } from '../types';
import { LimboGameState, throwTotal } from './logic';
import { useT } from '../../hooks/useT';

function Lives({ lives, max, size }: { lives: number; max: number; size: number }) {
  const t = useT();
  return (
    <span className="flex gap-1" role="img" aria-label={t(`${lives} von ${max} Leben`, `${lives} of ${max} lives`)}>
      {Array.from({ length: max }, (_, i) => (
        <Heart key={i} size={size} className={i < lives ? 'fill-accent text-accent' : 'text-line'} />
      ))}
    </span>
  );
}

/** Die Latte liegt so hoch wie das Limit; die geworfenen Punkte steigen ihr entgegen. */
function LimboBoard({ state }: { state: LimboGameState }) {
  const t = useT();
  const active = state.players[state.currentPlayerIndex];
  const { currentLimit: limit, options } = state;
  const total = throwTotal(active);
  const left = limit - 1 - total;
  const height = (points: number) => `${Math.min(100, (points / options.startLimit) * 100)}%`;
  const high = limit / options.startLimit > 0.55;
  const setter = state.players.find((p) => p.id === state.lastPlayerWhoSet);

  return (
    <div className="stage">
      <div className="stage-split">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          <p className="flex items-center justify-between gap-3 font-display text-4xl font-bold leading-tight">
            <span className="truncate">{active.name}</span>
            <Lives lives={active.lives} max={options.lives} size={28} />
          </p>
          <div className="hero rounded-b-xl bg-gradient-to-b from-[#54246f] via-[#8c3168] to-[#c8503f]">
            <div
              className={`absolute inset-x-0 bottom-0 transition-[height] duration-500 ${
                left < 0 ? 'bg-stop' : 'bg-[#2e1442]/60'
              }`}
              style={{ height: height(total) }}
            />
            {/* Pfosten mit Kerben */}
            <div className="absolute inset-y-0 left-0 w-2.5 bg-[#ffd9a0]" />
            <div className="absolute inset-y-0 right-0 w-2.5 bg-[#ffd9a0]" />
            <div
              className="absolute -inset-x-1 h-3.5 translate-y-1/2 rounded-full bg-[#ffe14d] shadow-[0_0_18px_rgba(255,225,77,0.7)] transition-[bottom] duration-700"
              style={{ bottom: height(limit) }}
            />
            <div
              className="absolute inset-x-4 flex flex-col items-center text-center leading-none"
              style={high ? { top: `calc(100% - ${height(limit)} + 16px)` } : { bottom: `calc(${height(limit)} + 16px)` }}
            >
              <span className="text-[max(1rem,5cqh)] font-bold">
                {t('Wirf unter', 'Throw under')}
                {setter && setter.id !== active.id && (
                  <span className="font-medium"> ({t('von', 'by')} {setter.name})</span>
                )}
              </span>
              <span className="font-display text-[min(36cqh,60cqw)] font-bold leading-[0.95]">{limit}</span>
              <span className="text-[max(1.1rem,6.5cqh)] font-bold">
                {active.shots === 0
                  ? `${DARTS_PER_TURN} Darts`
                  : left < 0
                    ? t(`${total}, zu viel!`, `${total}, too many!`)
                    : t(`${total} geworfen, ${left} frei`, `${total} thrown, ${left} to go`)}
              </span>
            </div>
          </div>
        </div>
        <Others players={upcoming(state)} value={(p) => <Lives lives={p.lives} max={options.lives} size={16} />} />
      </div>
    </div>
  );
}

export default LimboBoard;
