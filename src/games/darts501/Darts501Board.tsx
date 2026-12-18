import { DARTS_PER_TURN } from '../types';
import Others, { upcoming } from '../../components/Others';
import { checkout } from './checkout';
import { Darts501GameState } from './logic';
import { useT } from '../../hooks/useT';

const SEGMENTS = 20;

function segment(index: number): string {
  const at = (angle: number, r: number) => {
    const a = (angle * Math.PI) / 180;
    return `${(100 + r * Math.sin(a)).toFixed(2)} ${(100 - r * Math.cos(a)).toFixed(2)}`;
  };
  const from = index * 18 + 0.8;
  const to = (index + 1) * 18 - 0.8;
  return `M${at(from, 98)}A98 98 0 0 1 ${at(to, 98)}L${at(to, 87)}A87 87 0 0 0 ${at(from, 87)}Z`;
}

/** Double-Ring der Scheibe als Anzeige: Feld um Feld erlischt er bis zum Checkout. */
export function ScoreRing({ share }: { share: number }) {
  const lit = Math.ceil(share * SEGMENTS);
  return (
    <>
      {Array.from({ length: SEGMENTS }, (_, i) => (
        <path
          key={i}
          d={segment(i)}
          className={`transition-[fill] duration-500 ${
            i >= lit ? 'fill-panel' : i % 2 ? 'fill-[#1f9a57]' : 'fill-[#e24232]'
          }`}
        />
      ))}
    </>
  );
}

function Legs({ count, className }: { count: number; className: string }) {
  if (!count) return null;
  return (
    <span className={`whitespace-nowrap font-sans font-bold text-muted ${className}`}>
      {count} {count === 1 ? 'Leg' : 'Legs'}
    </span>
  );
}

function Darts501Board({ state }: { state: Darts501GameState }) {
  const t = useT();
  const active = state.players[state.currentPlayerIndex];
  const way = active.hasStarted ? checkout(active.score, DARTS_PER_TURN - active.shots, state.options.outMode) : null;
  return (
    <div className="stage">
      <div className="stage-split">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1">
          <p className="flex items-baseline justify-center gap-3 font-display text-4xl font-bold leading-tight">
            <span className="truncate">{active.name}</span>
            <Legs count={active.legsWon} className="text-base" />
          </p>
          <div className="hero">
            <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full font-display font-bold">
              <ScoreRing share={active.score / state.options.startScore} />
              <text x="100" y="100" dy="0.35em" textAnchor="middle" fontSize="92" className="fill-fg tabular-nums">
                {active.score}
              </text>
              <text x="100" y="158" textAnchor="middle" fontSize="17" className="fill-[#f5c430]">
                {active.hasStarted ? way?.join('  ') : t('Double zum Start', 'Double to start')}
              </text>
            </svg>
          </div>
        </div>
        <Others
          players={upcoming(state)}
          value={(p) => p.score}
          note={(p) => <Legs count={p.legsWon} className="text-sm" />}
        />
      </div>
    </div>
  );
}

export default Darts501Board;
