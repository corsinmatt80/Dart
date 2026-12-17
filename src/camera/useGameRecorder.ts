import { useCallback, useRef } from 'react';
import { HitData } from '../games/types';
import { Mat3 } from '../vision/homography';
import { Box } from '../vision/findTip';
import type { BoardEvent } from '../vision/throwTracker';
import { Recording, newSession, recordingId } from './recordings';
import { CameraInfo } from './useCamera';
import { useUploads } from './useUploads';

/** Gespeichert wird nur lokal: die veröffentlichte Seite hat keinen Mac dahinter. */
export const CAN_RECORD = import.meta.env.DEV;

export interface Shot {
  image: Promise<Blob>;
  width: number;
  height: number;
  H: Mat3;
  change: Box | null;
}

/** Speichert beim Spielen jedes ausgewertete Bild samt Ergebnis fürs Review. */
export function useGameRecorder(info: CameraInfo) {
  const { add, saved, waiting, error } = useUploads();
  const session = useRef({ name: '', count: 0, last: null as string | null });
  const records = useRef(new Map<string, Recording>());

  const begin = useCallback(() => {
    session.current = { name: newSession(), count: 0, last: null };
    records.current.clear();
  }, []);

  /** Gibt die Kennung zurück, unter der sich das Ergebnis später korrigieren lässt. */
  const save = useCallback(
    (shot: Shot, event: BoardEvent | null, hit: HitData | null): string | undefined => {
      if (!CAN_RECORD) return undefined;
      const s = session.current;
      const id = recordingId(++s.count);
      const recording: Recording = {
        session: s.name,
        id,
        time: new Date().toISOString(),
        kind: event ? 'aenderung' : 'start',
        before: s.last,
        width: shot.width,
        height: shot.height,
        H: event?.H ?? shot.H,
        confidence: 1,
        change: shot.change,
        camera: info.label,
        videoSize: [info.width, info.height],
        label: null,
        game: event
          ? {
              event: event.type,
              tip: event.type === 'dart' || event.type === 'unklar' ? event.found.tip : null,
              hit,
              corrected: null,
            }
          : undefined,
      };
      s.last = id;
      records.current.set(id, recording);
      shot.image.then(
        // Eine Korrektur kann schneller sein als das Bild: immer den neusten Stand senden
        (image) => add(records.current.get(id) ?? recording, image),
        (err) => console.error('Bild nicht gespeichert:', err)
      );
      return id;
    },
    [add, info]
  );

  /** Der Dart wurde im Spiel von Hand geändert oder als Fehlalarm entfernt. */
  const correct = useCallback(
    (id: string | undefined, corrected: HitData | 'kein Dart') => {
      const recording = id ? records.current.get(id) : undefined;
      if (!id || !recording?.game) return;
      const updated = { ...recording, game: { ...recording.game, corrected } };
      records.current.set(id, updated);
      add(updated);
    },
    [add]
  );

  return { begin, save, correct, saved, waiting, error };
}
