import { useEffect, useState } from 'react';
import { Share2, Trash2 } from 'lucide-react';
import { deleteAll, markShared, packAll, storedCount } from './gameStore';
import { useT } from '../hooks/useT';

/** Gespeicherte Würfe als Datei weitergeben. `saved` ändert sich mit jedem neuen Wurf. */
function ShareThrows({ saved }: { saved: number }) {
  const [count, setCount] = useState(0);
  const [pack, setPack] = useState<{ file: File; keys: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const t = useT();

  useEffect(() => {
    setPack(null);
    storedCount().then(setCount, () => setCount(0));
  }, [saved]);

  if (!count) return null;

  const prepare = async () => {
    setBusy(true);
    setMessage('');
    try {
      setPack(await packAll());
    } catch (err) {
      setMessage(t(`Das hat nicht geklappt (${err instanceof Error ? err.message : err}).`, `That didn't work (${err instanceof Error ? err.message : err}).`));
    }
    setBusy(false);
  };

  // Eigener Tipp: Safari erlaubt das Teilen nur direkt nach einer Berührung
  const share = async () => {
    if (!pack) return;
    if (navigator.canShare?.({ files: [pack.file] })) {
      try {
        await navigator.share({ files: [pack.file] });
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError'))
          setMessage(t('Teilen ging nicht. Versuche es nochmal.', 'Sharing failed. Please try again.'));
        return;
      }
    } else {
      const url = URL.createObjectURL(pack.file);
      const link = document.createElement('a');
      link.href = url;
      link.download = pack.file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }
    await markShared(pack.keys).catch(() => {});
    setMessage(t('Danke! Beim nächsten Spiel werden diese Bilder vom Handy gelöscht.', 'Thanks! These images will be deleted from the phone at the next game.'));
  };

  const remove = async () => {
    if (!window.confirm(t('Alle gespeicherten Würfe von diesem Handy löschen?', 'Delete all saved throws from this phone?'))) return;
    await deleteAll().catch(() => {});
    setCount(0);
  };

  return (
    <div className="panel p-3 text-center text-sm text-muted">
      <p>
        {t(
          `${count} Bilder nur auf diesem Handy gespeichert. Teile sie, um die Erkennung zu verbessern. Zu sehen sind das Board und was daneben hängt.`,
          `${count} images saved only on this phone. Share them to improve detection. They show the board and whatever hangs next to it.`
        )}
      </p>
      <div className="mt-2 flex gap-2">
        <button
          onClick={pack ? share : prepare}
          disabled={busy}
          className={`${pack ? 'btn-go' : 'btn'} flex-1 text-base`}
        >
          <Share2 size={18} />
          {busy
            ? t('Wird vorbereitet …', 'Preparing …')
            : pack
              ? t(`Jetzt senden (${Math.max(1, Math.round(pack.file.size / 1e6))} MB)`, `Send now (${Math.max(1, Math.round(pack.file.size / 1e6))} MB)`)
              : t('Würfe teilen', 'Share throws')}
        </button>
        <button onClick={remove} aria-label={t('Gespeicherte Würfe löschen', 'Delete saved throws')} className="btn">
          <Trash2 size={18} />
        </button>
      </div>
      {message && (
        <p role="status" className="mt-2 text-fg">
          {message}
        </p>
      )}
    </div>
  );
}

export default ShareThrows;
