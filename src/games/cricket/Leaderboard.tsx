import { CRICKET_TARGETS, CricketGameState, closedCount, rankPlayers } from './logic';
import { useT } from '../../hooks/useT';

function Leaderboard({ state }: { state: CricketGameState }) {
  const t = useT();
  return (
    <ol className="mb-4 space-y-2">
      {rankPlayers(state).map((p, i) => (
        <li key={p.id} className={`panel flex items-center gap-3 px-4 py-2 ${i === 0 ? 'border-accent' : ''}`}>
          <span className="w-6 font-display text-3xl font-bold text-accent">{i + 1}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bold">{p.name}</span>
            <span className="block text-sm text-muted">
              {t(
                `${closedCount(p)} von ${CRICKET_TARGETS.length} geschlossen`,
                `${closedCount(p)} of ${CRICKET_TARGETS.length} closed`
              )}
            </span>
          </span>
          <span className="font-display text-3xl font-bold">{p.points}</span>
        </li>
      ))}
    </ol>
  );
}

export default Leaderboard;
