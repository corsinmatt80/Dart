import { useEffect, useState } from 'react';
import { Share2, Trash2 } from 'lucide-react';
import { deleteAll, markShared, packAll, storedCount } from './gameStore';

/** Gespeicherte Würfe als Datei weitergeben. `saved` ändert sich mit jedem neuen Wurf. */
function ShareThrows({ saved }: { saved: number }) {
  const [count, setCount] = useState(0);
  const [pack, setPack] = useState<{ file: File; keys: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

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
      setMessage(`Das hat nicht geklappt (${err instanceof Error ? err.message : err}).`);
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
          setMessage('Teilen ging nicht. Versuche es nochmal.');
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
    setMessage('Danke! Beim nächsten Spiel werden diese Bilder vom Handy gelöscht.');
  };

  const remove = async () => {
    if (!window.confirm('Alle gespeicherten Würfe von diesem Handy löschen?')) return;
    await deleteAll().catch(() => {});
    setCount(0);
  };

  return (
    <div className="rounded-xl bg-white/10 p-3 text-center text-sm text-gray-300">
      <p>
        {count} Bilder nur auf diesem Handy gespeichert. Teile sie, um die Erkennung zu verbessern. Zu sehen
        sind das Board und was daneben hängt.
      </p>
      <div className="mt-2 flex gap-2">
        <button
          onClick={pack ? share : prepare}
          disabled={busy}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-3 text-base font-bold text-white disabled:opacity-40 ${
            pack ? 'bg-green-600' : 'bg-white/20'
          }`}
        >
          <Share2 size={18} />
          {busy
            ? 'Wird vorbereitet …'
            : pack
              ? `Jetzt senden (${Math.max(1, Math.round(pack.file.size / 1e6))} MB)`
              : 'Würfe teilen'}
        </button>
        <button onClick={remove} aria-label="Gespeicherte Würfe löschen" className="rounded-lg bg-white/20 px-4 text-white">
          <Trash2 size={18} />
        </button>
      </div>
      {message && (
        <p role="status" className="mt-2 text-white">
          {message}
        </p>
      )}
    </div>
  );
}

export default ShareThrows;
