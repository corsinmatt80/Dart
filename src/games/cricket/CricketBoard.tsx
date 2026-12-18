import { useEffect, useRef } from 'react';
import { useT } from '../../hooks/useT';
import { CRICKET_TARGETS, CricketGameState, CricketPlayer, MARKS_TO_CLOSE } from './logic';

/** Kreidestriche: Strich, Kreuz, Kreuz im Kreis. Leicht schief wie von Hand. */
export function ChalkMark({ marks }: { marks: number }) {
  const t = useT();
  return (
    <svg
      viewBox="0 0 40 40"
      role="img"
      aria-label={t(`${marks} von ${MARKS_TO_CLOSE}`, `${marks} of ${MARKS_TO_CLOSE}`)}
      className={`h-full w-full ${marks >= MARKS_TO_CLOSE ? 'stroke-accent' : 'stroke-fg'}`}
      fill="none"
      strokeWidth="4.6"
      strokeLinecap="round"
    >
      {marks >= 1 && <path d="M11.5 29.5C16 23 22 17.5 28.8 10.4" />}
      {marks >= 2 && <path d="M11 11.2C17 16.4 23.5 22 29.4 28.6" />}
      {marks >= 3 && <path strokeWidth="3.6" d="M22 3.6C10.5 2 3 10.8 3.8 20.6S12.6 37 21.6 36.2 37 27.6 36 18.4 29.6 4.6 19.4 4.2" />}
    </svg>
  );
}

/** Bei zwei Spielern steht die Zahl wie auf der Kneipentafel in der Mitte, sonst links. */
function row<T>(cells: T[], middle: T): T[] {
  return cells.length === 2 ? [cells[0], middle, cells[1]] : [middle, ...cells];
}

function CricketBoard({ state }: { state: CricketGameState }) {
  const t = useT();
  const active = state.players[state.currentPlayerIndex];
  const activeHead = useRef<HTMLTableCellElement>(null);
  useEffect(() => {
    activeHead.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [active.id]);

  const shade = (p: CricketPlayer) => (p.id === active.id ? 'bg-white/10' : '');
  const sticky = state.players.length > 2 ? 'sticky left-0 z-10 bg-bg' : '';
  const size = 'text-[clamp(1.1rem,8cqh,3.6rem)]';

  return (
    <div className="stage">
      <div className="flex h-full flex-col rounded-lg border-[10px] border-[#7d5535] bg-bg shadow-[inset_0_2px_10px_rgba(0,0,0,0.5)]">
        <p className="truncate px-2 text-center text-sm leading-snug text-muted">
          {t(
            `Runde ${state.round} von ${state.maxRounds}, wenigste Punkte gewinnt`,
            `Round ${state.round} of ${state.maxRounds}, fewest points wins`
          )}
        </p>
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="h-full w-full table-fixed text-center font-display font-bold leading-none">
            <thead>
              <tr>
                {row(
                  state.players.map((p) => (
                    <th
                      key={p.id}
                      ref={p.id === active.id ? activeHead : undefined}
                      scope="col"
                      aria-current={p.id === active.id || undefined}
                      className={`w-20 truncate rounded-t-lg px-1 ${shade(p)} ${
                        p.id === active.id ? 'text-accent' : ''
                      } ${state.players.length > 3 ? 'text-2xl' : 'text-3xl'}`}
                    >
                      {p.name}
                    </th>
                  )),
                  <th key="zahl" className={`w-16 ${sticky}`}>
                    <span className="sr-only">{t('Zahl', 'Number')}</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {CRICKET_TARGETS.map((target) => {
                const dead = state.players.every((p) => p.marks[target] >= MARKS_TO_CLOSE);
                return (
                  <tr key={target} className="border-t border-dashed border-line">
                    {row(
                      state.players.map((p) => (
                        <td key={p.id} className={`py-0 ${shade(p)} ${dead ? 'opacity-30' : ''}`}>
                          <div className="mx-auto h-[8.2cqh] w-[8.2cqh]">
                            <ChalkMark marks={p.marks[target]} />
                          </div>
                        </td>
                      )),
                      <th
                        key="zahl"
                        scope="row"
                        className={`${size} ${sticky} ${dead ? 'text-line line-through' : ''}`}
                      >
                        {target === 25 ? 'Bull' : target}
                      </th>
                    )}
                  </tr>
                );
              })}
              <tr className="border-t-4 border-line">
                {row(
                  state.players.map((p) => (
                    <td key={p.id} className={`${size} ${shade(p)}`}>
                      {p.points}
                    </td>
                  )),
                  <th key="zahl" scope="row" className={`font-sans text-sm text-muted ${sticky}`}>
                    {t('Punkte', 'Points')}
                  </th>
                )}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default CricketBoard;
