import { DARTS_PER_TURN } from '../games/types';

/** Zeigt, wie viele Darts der laufenden Aufnahme geworfen sind. */
function ShotDots({ shots }: { shots: number }) {
  return (
    <div
      className="flex items-center justify-center gap-2"
      role="img"
      aria-label={`${shots} von ${DARTS_PER_TURN} Darts geworfen`}
    >
      {Array.from({ length: DARTS_PER_TURN }, (_, i) => (
        <div
          key={i}
          className={`w-4 h-4 rounded-full transition-all ${
            i < shots
              ? 'bg-yellow-400 shadow-lg shadow-yellow-400/50'
              : 'bg-white/20 border border-white/40'
          }`}
        />
      ))}
    </div>
  );
}

export default ShotDots;
