import { Skull } from 'lucide-react';
import Others, { upcoming } from '../../components/Others';
import { KillerGameState, KillerPlayer } from './logic';
import { useT } from '../../hooks/useT';

const HITS_TO_KILL = 3;

function third(index: number): string {
  const at = (angle: number) => {
    const a = (angle * Math.PI) / 180;
    return `${(100 + 78 * Math.sin(a)).toFixed(2)} ${(100 - 78 * Math.cos(a)).toFixed(2)}`;
  };
  return `M${at(index * 120 + 8)}A78 78 0 0 1 ${at(index * 120 + 112)}`;
}

/** Fadenkreuz um die eigene Zahl; jeder Treffer füllt ein Drittel des Rings. */
export function Crosshair({ number, hits }: { number: number; hits: number }) {
  return (
    <>
      <g className="stroke-fg" strokeWidth="3" strokeLinecap="round">
        <path d="M100 4V34M100 166V196M4 100H34M166 100H196" />
      </g>
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={third(i)}
          fill="none"
          strokeWidth="13"
          className={`transition-[stroke] duration-500 ${i < hits ? 'stroke-accent' : 'stroke-line'}`}
        />
      ))}
      <text x="100" y="100" dy="0.35em" textAnchor="middle" fontSize="104" className="fill-fg">
        {number}
      </text>
    </>
  );
}

function Hits({ hits }: { hits: number }) {
  const t = useT();
  return (
    <span className="flex gap-1" role="img" aria-label={t(`${hits} von ${HITS_TO_KILL} Treffern`, `${hits} of ${HITS_TO_KILL} hits`)}>
      {Array.from({ length: HITS_TO_KILL }, (_, i) => (
        <span key={i} className={`h-4 w-2 rounded-sm ${i < hits ? 'bg-accent' : 'bg-line'}`} />
      ))}
    </span>
  );
}

/** Die Gejagten: wer keine Treffer mehr hat, ist beim nächsten draussen. */
function Targets({ players }: { players: KillerPlayer[] }) {
  // Höchstens drei nebeneinander, damit die Zahlen gross bleiben
  const columns = Math.min(3, players.length > 4 ? 3 : Math.min(2, players.length));
  const rows = Math.ceil(players.length / columns);
  return (
    <ul
      className="grid h-full gap-2 overflow-y-auto"
      style={{
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(7rem, 1fr))`,
      }}
    >
      {players.map((p) => (
        <li
          key={p.id}
          className={`hero flex flex-col items-center justify-center rounded-2xl border-2 bg-panel ${
            p.hits === 0 ? 'border-accent' : 'border-line'
          }`}
        >
          <span className="font-display text-[min(56cqh,92cqw)] font-bold leading-[0.9]">{p.randomNumber}</span>
          <span className="max-w-full truncate px-2 text-lg font-bold">{p.name}</span>
          <span className="flex items-center gap-2">
            {p.killer && <Skull size={18} aria-label="Killer" />}
            <Hits hits={p.hits} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function KillerBoard({ state }: { state: KillerGameState }) {
  const t = useT();
  const active = state.players[state.currentPlayerIndex];
  const others = upcoming(state);

  if (active.killer) {
    const out = others.filter((p) => p.eliminated);
    return (
      <div className="stage">
        <div className="flex h-full flex-col gap-2 text-center">
          <p className="flex items-center justify-center gap-3 font-display text-4xl font-bold leading-none">
            <Skull size={34} className="shrink-0 text-accent" />
            <span className="truncate">{active.name}</span>
          </p>
          <p className="text-lg font-bold text-accent">{t('Du bist Killer. Triff die Zahlen der anderen!', "You're the killer. Hit the others' numbers!")}</p>
          <div className="min-h-0 flex-1">
            <Targets players={others.filter((p) => !p.eliminated)} />
          </div>
          {out.length > 0 && <p className="truncate text-muted">{t('Raus', 'Out')}: {out.map((p) => p.name).join(', ')}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="stage">
      <div className="stage-split">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 text-center">
          <p className="truncate font-display text-4xl font-bold leading-tight">{active.name}</p>
          <div className="hero">
            <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full font-display font-bold">
              <Crosshair number={active.randomNumber} hits={active.hits} />
            </svg>
          </div>
          <p className="text-lg font-bold text-muted">
            {t(
              `Triff deine Zahl, noch ${HITS_TO_KILL - active.hits}× bis Killer`,
              `Hit your number, ${HITS_TO_KILL - active.hits} more to become killer`
            )}
          </p>
        </div>
        <Others
          players={others}
          value={(p) => (
            <>
              {p.killer ? <Skull size={22} className="text-accent" aria-label="Killer" /> : <Hits hits={p.hits} />}
              {p.randomNumber}
            </>
          )}
        />
      </div>
    </div>
  );
}

export default KillerBoard;
