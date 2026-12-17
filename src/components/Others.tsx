import { ReactNode } from 'react';
import { BaseGameState, Player } from '../games/types';

/** Die anderen Spieler in der Reihenfolge, in der sie drankommen. */
export function upcoming<P extends Player>({ players, currentPlayerIndex: i }: BaseGameState<P>): P[] {
  return [...players.slice(i + 1), ...players.slice(0, i)];
}

interface OthersProps<P extends Player> {
  players: P[];
  value: (player: P) => ReactNode;
  /** Klein unter dem Namen */
  note?: (player: P) => ReactNode;
}

function Others<P extends Player>({ players, value, note }: OthersProps<P>) {
  return (
    <div className="stage-others">
      <ul className="grid grid-cols-2 gap-2">
        {players.map((p) => (
          <li
            key={p.id}
            className={`panel flex min-h-12 min-w-0 items-center justify-between gap-2 px-3 py-1 ${
              p.eliminated ? 'opacity-40' : ''
            }`}
          >
            <span className="min-w-0 leading-tight">
              <span className={`block truncate font-bold ${p.eliminated ? 'line-through' : ''}`}>{p.name}</span>
              {note?.(p)}
            </span>
            <span className="flex shrink-0 items-center gap-2 font-display text-3xl font-bold leading-none tabular-nums">
              {value(p)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default Others;
