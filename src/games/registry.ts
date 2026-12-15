import { ComponentType } from 'react';
import { CircleDot, LucideIcon, Skull, Target, TrendingDown } from 'lucide-react';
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
  icon: LucideIcon;
  colorClassName: string;
  Setup: ComponentType<SetupProps<K>>;
  Game: ComponentType<{ state: GameStates[K] }>;
}

/** Oberfläche aller Spiele; der Schlüssel ist zugleich die Route (`#/killer`). */
export const gameRegistry: { [K in GameType]: GameDefinition<K> } = {
  killer: {
    title: 'Killer',
    description:
      'Der Klassiker zum Ausscheiden: Triff dreimal deine Zahl und jage dann die anderen.',
    icon: Skull,
    colorClassName: 'text-red-500',
    Setup: KillerSetup,
    Game: KillerGame,
  },
  darts501: {
    title: '501',
    description: 'Das Profi-Spiel: Von 301, 501 oder 701 genau auf 0 herunterspielen.',
    icon: Target,
    colorClassName: 'text-accent',
    Setup: Darts501Setup,
    Game: Darts501Game,
  },
  cricket: {
    title: 'Cricket',
    description:
      'Cut Throat: Schliesse 15–20 und Bull. Punkte gehen an die Gegner, wer am wenigsten hat, gewinnt.',
    icon: CircleDot,
    colorClassName: 'text-green-400',
    Setup: CricketSetup,
    Game: CricketGame,
  },
  limbo: {
    title: 'Limbo',
    description: 'Wie tief kommst du? Bleib mit 3 Darts unter dem Limit und setze das nächste.',
    icon: TrendingDown,
    colorClassName: 'text-purple-400',
    Setup: LimboSetup,
    Game: LimboGame,
  },
};

export const GAME_TYPES = Object.keys(gameRegistry) as GameType[];

export function isGameType(route: string): route is GameType {
  return Object.prototype.hasOwnProperty.call(gameRegistry, route);
}
