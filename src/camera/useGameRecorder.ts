import { useCallback, useRef, useState } from 'react';
import { HitData } from '../games/types';
import { Mat3 } from '../vision/homography';
import { Box } from '../vision/findTip';
import type { BoardEvent } from '../vision/throwTracker';
import { storeRecording, tidy } from './gameStore';
import { Recording, newSession, recordingId } from './recordings';
import { CameraInfo } from './useCamera';
import { useUploads } from './useUploads';

/**
 * Im Entwicklungsserver gehen die Bilder an den Mac. Die veröffentlichte Seite
 * hat keinen Mac dahinter: dort bleiben sie auf dem Handy, bis man sie teilt.
 */
export const ON_MAC = import.meta.env.DEV;

export interface Shot {
  image: Promise<Blob>;
  width: number;
  height: number;
  H: Mat3;
  change: Box | null;
}

/** Speichert beim Spielen jedes ausgewertete Bild samt Ergebnis fürs Review. */
export function useGameRecorder(info: CameraInfo) {
  const uploads = useUploads();
  const { add: upload } = uploads;
  const [stored, setStored] = useState(0);
  // Der Reihe nach, damit eine Korrektur nie vor ihrem Bild ankommt
  const writing = useRef(Promise.resolve());
  const add = useCallback(
    (recording: Recording, image?: Blob) => {
      if (ON_MAC) {
        upload(recording, image);
        return;
      }
      writing.current = writing.current
        .then(() => storeRecording(recording, image))
        .then(() => setStored((n) => n + 1))
        .catch((err) => console.error('Wurf nicht gespeichert:', err));
    },
    [upload]
  );
  const session = useRef({ name: '', count: 0, last: null as string | null });
  const records = useRef(new Map<string, Recording>());

  const begin = useCallback(() => {
    // Online können mehrere Leute zur selben Sekunde starten
    const suffix = ON_MAC ? '' : `_${Math.random().toString(36).slice(2, 8)}`;
    session.current = { name: newSession() + suffix, count: 0, last: null };
    records.current.clear();
    if (!ON_MAC)
      writing.current = writing.current
        .then(tidy)
        .catch((err) => console.error('Alte Würfe nicht gelöscht:', err));
  }, []);

  /** Gibt die Kennung zurück, unter der sich das Ergebnis später korrigieren lässt. */
  const save = useCallback(
    (shot: Shot, event: BoardEvent | null, hit: HitData | null): string => {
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

  const { saved, waiting, error } = uploads;
  return { begin, save, correct, saved, waiting, error, stored };
}
