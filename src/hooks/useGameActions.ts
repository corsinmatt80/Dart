import { useCallback } from 'react';
import { useAppStore } from '../store/appStore';
import { normalizeHit } from '../games/types';
import { useSound } from './useSound';
import { useSpeak } from './useSpeak';

/** Spielaktionen inklusive passendem Sound und Sprachansage. */
export function useGameActions() {
  const { playSound, playSoundForHit } = useSound();
  const { speak } = useSpeak();

  const throwDart = useCallback(
    (hit: { value: number; multiplier: number }) => {
      const before = useAppStore.getState().gameState;
      useAppStore.getState().recordHit(hit);
      const after = useAppStore.getState().gameState;
      if (!after || after === before) return;

      const event = after.lastEvent;
      if (event && event.type !== 'turnEnd') {
        playSound(event.type);
      } else {
        playSoundForHit(normalizeHit(hit));
      }
      if (event) speak(event.speech);
    },
    [playSound, playSoundForHit, speak]
  );

  const undoThrow = useCallback(() => {
    useAppStore.getState().undo();
    playSound('undo');
  }, [playSound]);

  const endTurn = useCallback(() => {
    useAppStore.getState().endTurn();
    playSound('turn');
    const event = useAppStore.getState().gameState?.lastEvent;
    if (event) speak(event.speech);
  }, [playSound, speak]);

  return { throwDart, undoThrow, endTurn };
}
