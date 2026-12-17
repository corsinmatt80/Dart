import { useCallback, useEffect, useRef, useState } from 'react';
import { Recording, saveRecording } from './recordings';

const RETRY_MS = 3000;

/**
 * Schickt Aufnahmen der Reihe nach an den Mac. Sie bleiben in der Warteschlange,
 * bis er sie bestätigt hat.
 */
export function useUploads() {
  const queue = useRef<{ recording: Recording; image?: Blob }[]>([]);
  const sending = useRef(false);
  const [saved, setSaved] = useState(0);
  const [waiting, setWaiting] = useState(0);
  const [error, setError] = useState('');

  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      while (queue.current.length) {
        const next = queue.current[0];
        await saveRecording(next.recording, next.image);
        queue.current.shift();
        setWaiting(queue.current.length);
        if (next.image) setSaved((n) => n + 1);
      }
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      sending.current = false;
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (queue.current.length) void flush();
    }, RETRY_MS);
    return () => clearInterval(timer);
  }, [flush]);

  /** Ohne Bild werden nur die Angaben zu einer schon gesendeten Aufnahme ersetzt. */
  const add = useCallback(
    (recording: Recording, image?: Blob) => {
      queue.current.push({ recording, image });
      setWaiting(queue.current.length);
      void flush();
    },
    [flush]
  );
  const resetCount = useCallback(() => setSaved(0), []);

  return { add, saved, waiting, error, resetCount };
}
