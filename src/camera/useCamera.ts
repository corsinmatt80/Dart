import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraStatus = 'aus' | 'startet' | 'bereit' | 'fehler';

export interface CameraInfo {
  width: number;
  height: number;
  label: string;
  deviceId: string;
}

function describeError(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError')
    return 'Der Kamerazugriff wurde abgelehnt. Erlaube ihn in Safari über „Seiteneinstellungen“ (Symbol links in der Adressleiste) und lade die Seite neu.';
  if (name === 'NotFoundError') return 'Keine Kamera gefunden.';
  if (name === 'NotReadableError') return 'Die Kamera wird gerade von einer anderen App benutzt.';
  return `Die Kamera konnte nicht gestartet werden (${err instanceof Error ? err.message : err}).`;
}

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const attempt = useRef(0);
  const [status, setStatus] = useState<CameraStatus>('aus');
  const [error, setError] = useState('');
  const [info, setInfo] = useState<CameraInfo | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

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
            ? 'Dieser Browser unterstützt keinen Kamerazugriff.'
            : 'Die Kamera geht nur über https. Starte den Server mit „npm run dev:phone“.'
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
          setError('Die Kamera wurde unterbrochen.');
        });
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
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

  return { videoRef, status, error, info, devices, start };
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
