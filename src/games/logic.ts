import { GameLogic, GameType } from './types';
import { KillerGameState, killerLogic } from './killer/logic';
import { Darts501GameState, darts501Logic } from './darts501/logic';
import { CricketGameState, cricketLogic } from './cricket/logic';
import { LimboGameState, limboLogic } from './limbo/logic';

export interface GameStates {
  killer: KillerGameState;
  darts501: Darts501GameState;
  cricket: CricketGameState;
  limbo: LimboGameState;
}

export type GameState = GameStates[GameType];
export type GameOptions<K extends GameType> = GameStates[K]['options'];

/** Regeln aller Spiele. Die zugehörige Oberfläche steht in `registry.ts`. */
export const gameLogic: { [K in GameType]: GameLogic<GameStates[K]> } = {
  killer: killerLogic,
  darts501: darts501Logic,
  cricket: cricketLogic,
  limbo: limboLogic,
};

/** TypeScript kann `state.type` und Regelwerk nicht selbst verknüpfen, daher der Cast. */
export function logicFor(state: GameState): GameLogic<GameState> {
  return gameLogic[state.type] as unknown as GameLogic<GameState>;
}
