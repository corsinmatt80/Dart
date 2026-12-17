import { ComponentType } from 'react';
import { GameType } from './types';
import { GameOptions, GameStates } from './logic';
import KillerSetup from './killer/KillerSetup';
import KillerGame from './killer/KillerGame';
import Darts501Setup from './darts501/Darts501Setup';
import Darts501Game from './darts501/Darts501Game';
import CricketSetup from './cricket/CricketSetup';
import CricketGame from './cricket/CricketGame';
import LimboSetup from './limbo/LimboSetup';
import LimboGame from './limbo/LimboGame';

export interface SetupProps<K extends GameType> {
  onStart: (options: GameOptions<K>) => void;
  onBack: () => void;
}

export interface GameDefinition<K extends GameType> {
  title: string;
  description: string;
  Setup: ComponentType<SetupProps<K>>;
  Game: ComponentType<{ state: GameStates[K] }>;
}

/** Oberfläche aller Spiele; der Schlüssel ist zugleich die Route (`#/killer`). */
export const gameRegistry: { [K in GameType]: GameDefinition<K> } = {
  killer: {
    title: 'Killer',
    description: 'Triff dreimal deine Zahl, dann jag die anderen.',
    Setup: KillerSetup,
    Game: KillerGame,
  },
  darts501: {
    title: '501',
    description: 'Spiel dich genau auf null herunter.',
    Setup: Darts501Setup,
    Game: Darts501Game,
  },
  cricket: {
    title: 'Cricket',
    description: 'Schliess deine Zahlen und gib den anderen die Punkte.',
    Setup: CricketSetup,
    Game: CricketGame,
  },
  limbo: {
    title: 'Limbo',
    description: 'Bleib mit drei Darts unter der Latte.',
    Setup: LimboSetup,
    Game: LimboGame,
  },
};

export const GAME_TYPES = Object.keys(gameRegistry) as GameType[];

export function isGameType(route: string): route is GameType {
  return Object.prototype.hasOwnProperty.call(gameRegistry, route);
}
