import { useCallback, useEffect, useRef, useState } from 'react';
import { tr } from '../hooks/useT';

export type CameraStatus = 'aus' | 'startet' | 'bereit' | 'fehler';

/** Zoom der Kamera selbst (kein Ausschnitt): nur wo der Browser ihn anbietet. */
export interface CameraZoom {
  min: number;
  max: number;
  step: number;
  value: number;
}

const ZOOM_KEY = 'dart-zoom';

type ZoomCapabilities = MediaTrackCapabilities & { zoom?: { min: number; max: number; step?: number } };
type ZoomSettings = MediaTrackSettings & { zoom?: number };

function savedZooms(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(ZOOM_KEY) || '{}');
  } catch {
    return {};
  }
}

export interface CameraInfo {
  width: number;
  height: number;
  label: string;
  deviceId: string;
}

function describeError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError')
    return tr(
      'Der Kamerazugriff wurde abgelehnt. Erlaube ihn in Safari über „Seiteneinstellungen“ (Symbol links in der Adressleiste) und lade die Seite neu.',
      'Camera access was denied. Allow it in Safari under “Website Settings” (icon on the left of the address bar) and reload the page.'
    );
  if (name === 'NotFoundError') return tr('Keine Kamera gefunden.', 'No camera found.');
  if (name === 'NotReadableError') return tr('Die Kamera wird gerade von einer anderen App benutzt.', 'The camera is being used by another app.');
  return tr(
    `Die Kamera konnte nicht gestartet werden (${err instanceof Error ? err.message : err}).`,
    `The camera could not be started (${err instanceof Error ? err.message : err}).`
  );
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const attempt = useRef(0);
  const [status, setStatus] = useState<CameraStatus>('aus');
  const [error, setError] = useState('');
  const [info, setInfo] = useState<CameraInfo | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [zoom, setZoomState] = useState<CameraZoom | null>(null);

  const stop = useCallback(() => {
    attempt.current++;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const start = useCallback(
    async (deviceId?: string) => {
      stop();
      const current = attempt.current;
      setStatus('startet');
      setError('');
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('fehler');
        setError(
          window.isSecureContext
            ? tr('Dieser Browser unterstützt keinen Kamerazugriff.', 'This browser does not support camera access.')
            : tr('Die Kamera geht nur über https. Starte den Server mit „npm run dev:phone“.', 'The camera only works over https. Start the server with “npm run dev:phone”.')
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'environment' }),
            // Der Triple-Ring ist nur 8 mm breit, daher so viel Auflösung wie möglich
            width: { ideal: 3840 },
            height: { ideal: 2160 },
            frameRate: { ideal: 30 },
          },
        });
        if (current !== attempt.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        track.addEventListener('ended', () => {
          if (streamRef.current !== stream) return;
          setStatus('fehler');
          setError(tr('Die Kamera wurde unterbrochen.', 'The camera was interrupted.'));
        });
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        if (current !== attempt.current) return;
        // Zoom wie beim letzten Mal mit dieser Kamera
        const range = (track.getCapabilities?.() as ZoomCapabilities | undefined)?.zoom;
        const id = track.getSettings().deviceId ?? '';
        if (range && range.max > range.min) {
          const saved = savedZooms()[id];
          let value = (track.getSettings() as ZoomSettings).zoom ?? range.min;
          if (saved && saved >= range.min && saved <= range.max) {
            await track.applyConstraints({ advanced: [{ zoom: saved } as MediaTrackConstraintSet] }).catch(() => {});
            value = (track.getSettings() as ZoomSettings).zoom ?? saved;
          }
          setZoomState({ min: range.min, max: range.max, step: range.step || 0.1, value });
        } else setZoomState(null);
        if (current !== attempt.current) return;
        setInfo({
          width: video.videoWidth,
          height: video.videoHeight,
          label: track.label,
          deviceId: track.getSettings().deviceId ?? '',
        });
        setStatus('bereit');
        const all = await navigator.mediaDevices.enumerateDevices();
        setDevices(all.filter((d) => d.kind === 'videoinput'));
      } catch (err) {
        if (current !== attempt.current) return;
        setStatus('fehler');
        setError(describeError(err));
      }
    },
    [stop]
  );

  // Dreht man das Handy, ändert sich die Bildgrösse im laufenden Stream
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onResize = () =>
      setInfo((i) => i && { ...i, width: video.videoWidth, height: video.videoHeight });
    video.addEventListener('resize', onResize);
    return () => video.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => stop, [stop]);

  const setZoom = useCallback(async (value: number) => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    setZoomState((z) => z && { ...z, value });
    try {
      await track.applyConstraints({ advanced: [{ zoom: value } as MediaTrackConstraintSet] });
      const id = track.getSettings().deviceId ?? '';
      localStorage.setItem(ZOOM_KEY, JSON.stringify({ ...savedZooms(), [id]: value }));
    } catch {
      // Manche Kameras lehnen einzelne Stufen ab; dann bleibt der alte Zoom
    }
  }, []);

  return { videoRef, status, error, info, devices, start, zoom, setZoom };
}

/** Hält den Bildschirm an, solange `active` gilt (ab iOS 16.4). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let disposed = false;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (disposed) void next.release();
        else lock = next;
      } catch {
        // z. B. im Stromsparmodus; dann greift die normale Bildschirmsperre
      }
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, [active]);
}
