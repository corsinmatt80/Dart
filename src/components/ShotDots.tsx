import { DARTS_PER_TURN } from '../games/types';

/** Zeigt, wie viele Darts der laufenden Aufnahme geworfen sind. */
function ShotDots({ shots }: { shots: number }) {
  return (
    <div className="flex gap-2" role="img" aria-label={`${shots} von ${DARTS_PER_TURN} Darts geworfen`}>
      {Array.from({ length: DARTS_PER_TURN }, (_, i) => (
        <span key={i} className={`h-4 w-4 rounded-full border-2 border-accent ${i < shots ? 'bg-accent' : ''}`} />
      ))}
    </div>
  );
}

export default ShotDots;
