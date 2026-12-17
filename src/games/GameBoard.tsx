import CricketBoard from './cricket/CricketBoard';
import Darts501Board from './darts501/Darts501Board';
import KillerBoard from './killer/KillerBoard';
import LimboBoard from './limbo/LimboBoard';
import { GameState } from './logic';

/** Spielstand im Stil des Spiels; füllt den Platz, den er bekommt. */
function GameBoard({ state }: { state: GameState }) {
  switch (state.type) {
    case 'darts501':
      return <Darts501Board state={state} />;
    case 'killer':
      return <KillerBoard state={state} />;
    case 'cricket':
      return <CricketBoard state={state} />;
    case 'limbo':
      return <LimboBoard state={state} />;
  }
}

export default GameBoard;
