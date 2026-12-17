import { ChalkMark } from './cricket/CricketBoard';
import { ScoreRing } from './darts501/Darts501Board';
import { Crosshair } from './killer/KillerBoard';
import { GameType } from './types';

interface MotifProps {
  game: GameType;
  /** Echte Zahl und Treffer statt des Beispiels */
  killer?: { randomNumber: number; hits: number };
}

/** Kleines Erkennungsbild je Spiel, aus denselben Teilen wie die grosse Anzeige. */
function Motif({ game, killer = { randomNumber: 13, hits: 2 } }: MotifProps) {
  if (game === 'cricket')
    return (
      <div className="grid h-full w-full grid-cols-2 gap-1" aria-hidden>
        {[1, 2, 3, 2].map((marks, i) => (
          <ChalkMark key={i} marks={marks} />
        ))}
      </div>
    );
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full font-display font-bold" aria-hidden>
      {game === 'darts501' && (
        <>
          <ScoreRing share={0.7} />
          <circle cx="100" cy="100" r="26" className="fill-[#1f9a57]" />
          <circle cx="100" cy="100" r="13" className="fill-[#e24232]" />
        </>
      )}
      {game === 'killer' && <Crosshair number={killer.randomNumber} hits={killer.hits} />}
      {game === 'limbo' && (
        <g strokeLinecap="round">
          <path d="M30 10V190M170 10V190" stroke="#ffd9a0" strokeWidth="9" />
          <path d="M16 50H184" className="stroke-line" strokeWidth="9" />
          <path d="M16 84H184" className="stroke-muted" strokeWidth="9" />
          <path d="M16 126H184" stroke="#ffe14d" strokeWidth="12" />
        </g>
      )}
    </svg>
  );
}

export default Motif;
