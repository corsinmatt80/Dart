import { ReactNode } from 'react';
import { CRICKET_TARGETS, CricketGameState, MARKS_TO_CLOSE } from '../games/cricket/logic';
import { Darts501GameState } from '../games/darts501/logic';
import { KillerGameState } from '../games/killer/logic';
import { LimboGameState, throwTotal } from '../games/limbo/logic';
import { GameState } from '../games/logic';

/** Spielstand, gross genug, um ihn von der Wurflinie aus zu lesen. */
function CameraScore({ state }: { state: GameState }) {
  switch (state.type) {
    case 'darts501':
      return <Score501 state={state} />;
    case 'killer':
      return <ScoreKiller state={state} />;
    case 'cricket':
      return <ScoreCricket state={state} />;
    case 'limbo':
      return <ScoreLimbo state={state} />;
  }
}

function Panel({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-purple-600 p-4 text-center">
      <p className="break-words text-3xl font-black text-yellow-200">{name}</p>
      {children}
    </div>
  );
}

function Big({ children }: { children: ReactNode }) {
  return <p className="text-[min(42vw,38vh)] font-black leading-none tabular-nums">{children}</p>;
}

function Others({ rows }: { rows: { id: string; name: string; out?: boolean; value: ReactNode }[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2">
      {rows.map((r) => (
        <li
          key={r.id}
          className={`flex min-w-0 items-center justify-between gap-2 rounded-xl bg-white/10 p-3 ${r.out ? 'opacity-40' : ''}`}
        >
          <span className={`truncate ${r.out ? 'line-through' : ''}`}>{r.name}</span>
          <b className="shrink-0 text-2xl">{r.value}</b>
        </li>
      ))}
    </ul>
  );
}

function Score501({ state }: { state: Darts501GameState }) {
  const active = state.players[state.currentPlayerIndex];
  return (
    <>
      <Panel name={active.name}>
        <Big>{active.score}</Big>
        {!active.hasStarted && <p className="text-xl font-bold text-yellow-300">Double zum Starten</p>}
      </Panel>
      <Others
        rows={state.players.filter((p) => p !== active).map((p) => ({ id: p.id, name: p.name, value: p.score }))}
      />
    </>
  );
}

function Dots({ filled, max }: { filled: number; max: number }) {
  return (
    <span role="img" aria-label={`${filled} von ${max} Treffern`}>
      {'●'.repeat(filled) + '○'.repeat(max - filled)}
    </span>
  );
}

function ScoreKiller({ state }: { state: KillerGameState }) {
  const active = state.players[state.currentPlayerIndex];
  const others = state.players.filter((p) => p !== active);
  return (
    <>
      <Panel name={active.name}>
        {active.killer ? (
          <>
            <p className="text-5xl font-black">💀 KILLER</p>
            <p className="mt-2 text-xl font-bold">Triff die Zahlen der anderen:</p>
            <ul className="mt-2 flex flex-wrap justify-center gap-3">
              {others
                .filter((p) => !p.eliminated)
                .map((p) => (
                  <li key={p.id} className="min-w-0 max-w-full rounded-xl bg-black/25 px-5 py-2">
                    <span className="block text-7xl font-black leading-none">{p.randomNumber}</span>
                    <span className="block truncate text-sm">{p.name}</span>
                  </li>
                ))}
            </ul>
          </>
        ) : (
          <>
            <p className="text-xl font-bold">Triff deine Zahl</p>
            <Big>{active.randomNumber}</Big>
            <p className="text-5xl">
              <Dots filled={active.hits} max={3} />
            </p>
          </>
        )}
      </Panel>
      <Others
        rows={others.map((p) => ({
          id: p.id,
          name: `${p.killer ? '💀 ' : ''}${p.name}`,
          out: p.eliminated,
          value: (
            <>
              {p.randomNumber}{' '}
              <span className="text-base">
                <Dots filled={p.hits} max={3} />
              </span>
            </>
          ),
        }))}
      />
    </>
  );
}

const MARKS = ['', '╱', '╳', '⊗'];

function ScoreCricket({ state }: { state: CricketGameState }) {
  const active = state.players[state.currentPlayerIndex];
  const cell = (id: string) => (id === active.id ? 'bg-blue-600/50' : '');
  return (
    <>
      <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-purple-600 p-2 text-center">
        <p className="break-words text-4xl font-black text-yellow-200">{active.name}</p>
        <p className="text-sm">
          Runde {state.round} von {state.maxRounds} · wenigste Punkte gewinnt
        </p>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white/10">
        <table className="w-full table-fixed text-center">
          <thead>
            <tr>
              <th className="w-20">
                <span className="sr-only">Zahl</span>
              </th>
              {state.players.map((p) => (
                <th
                  key={p.id}
                  scope="col"
                  className={`truncate px-1 py-2 ${p.id === active.id ? 'bg-blue-600/50 text-yellow-200' : ''}`}
                >
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CRICKET_TARGETS.map((target) => {
              const dead = state.players.every((p) => p.marks[target] >= MARKS_TO_CLOSE);
              return (
                <tr key={target} className={`border-t border-white/15 ${dead ? 'opacity-30' : ''}`}>
                  <th scope="row" className="py-1 text-3xl font-black">
                    {target === 25 ? 'Bull' : target}
                  </th>
                  {state.players.map((p) => (
                    <td
                      key={p.id}
                      aria-label={`${p.marks[target]} von ${MARKS_TO_CLOSE}`}
                      className={`text-3xl font-black ${cell(p.id)} ${p.marks[target] >= MARKS_TO_CLOSE ? 'text-lime-400' : ''}`}
                    >
                      {MARKS[p.marks[target]]}
                    </td>
                  ))}
                </tr>
              );
            })}
            <tr className="border-t-2 border-white/40">
              <th scope="row">Punkte</th>
              {state.players.map((p) => (
                <td key={p.id} className={`py-1 text-4xl font-black tabular-nums ${cell(p.id)}`}>
                  {p.points}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

function Lives({ lives, max }: { lives: number; max: number }) {
  return (
    <span role="img" aria-label={`${lives} von ${max} Leben`}>
      {max > 5 ? `❤️ ${lives}` : '❤️'.repeat(lives) + '🖤'.repeat(max - lives)}
    </span>
  );
}

function ScoreLimbo({ state }: { state: LimboGameState }) {
  const active = state.players[state.currentPlayerIndex];
  const total = throwTotal(active);
  const left = state.currentLimit - 1 - total;
  return (
    <>
      <Panel name={active.name}>
        <p className="text-xl font-bold">Wirf unter</p>
        <Big>{state.currentLimit}</Big>
        <p className={`text-3xl font-black ${left < 0 ? 'text-red-300' : 'text-lime-300'}`}>
          {active.shots === 0 ? '3 Darts' : left < 0 ? `${total}: zu viel` : `${total}, noch ${left} übrig`}
        </p>
        <p className="mt-1 text-3xl">
          <Lives lives={active.lives} max={state.options.lives} />
        </p>
      </Panel>
      <Others
        rows={state.players
          .filter((p) => p !== active)
          .map((p) => ({
            id: p.id,
            name: p.name,
            out: p.eliminated,
            value: (
              <span className="text-base">
                {p.eliminated ? 'raus' : <Lives lives={p.lives} max={state.options.lives} />}
              </span>
            ),
          }))}
      />
    </>
  );
}

export default CameraScore;
