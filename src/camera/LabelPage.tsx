import { MouseEvent, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, FolderOpen, ZoomIn, ZoomOut } from 'lucide-react';
import { DARTBOARD_ORDER, HitData, normalizeHit } from '../games/types';
import { navigateTo } from '../lib/navigation';
import { RADII, boardBounds, hitAt, hitLabel, wireDistance } from '../vision/board';
import { TipResult, findTip } from '../vision/findTip';
import { Point, apply, invert } from '../vision/homography';
import BoardOverlay from './BoardOverlay';
import { importGames } from './importGames';
import { loadPixels } from './frames';
import { Label, Recording, imageUrl, listRecordings, saveRecording } from './recordings';

const FIELDS: HitData[] = [
  normalizeHit({ value: 0, multiplier: 1 }),
  normalizeHit({ value: 25, multiplier: 2 }),
  normalizeHit({ value: 25, multiplier: 1 }),
  ...[...DARTBOARD_ORDER]
    .sort((a, b) => b - a)
    .flatMap((value) => [3, 2, 1].map((multiplier) => normalizeHit({ value, multiplier }))),
];

const key = (r: Recording) => `${r.session}/${r.id}`;

/** Was die App im Spiel gezählt hat und was es laut Review war. */
function gameResult(items: Recording[]) {
  const name = (hit: HitData | null) => (hit ? hitLabel(hit) : 'nichts');
  const reviewed = items.filter((r) => {
    const wasDart = r.label?.type === 'dart';
    return r.game && r.label && (wasDart || r.game.event === 'dart');
  });
  const right = reviewed.filter(
    (r) =>
      r.game!.event === 'dart' && r.label!.type === 'dart' && name(r.game!.hit) === name(r.label!.hit)
  );
  return { total: reviewed.length, right: right.length };
}

/** Aufnahmen durchgehen und die Dartspitzen antippen; geht am Handy und am Mac. */
function LabelPage() {
  const [items, setItems] = useState<Recording[] | null>(null);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);

  const load = () =>
    listRecordings()
      .then((all) => {
        const changes = all.filter((r) => r.kind !== 'start');
        setItems(changes);
        const open = changes.findIndex((r) => !r.label);
        setIndex(open < 0 ? 0 : open);
      })
      .catch((err) => setError(String(err.message ?? err)));
  useEffect(() => void load(), []);

  const [imported, setImported] = useState('');
  const openShared = async (files: FileList | null) => {
    if (!files?.length) return;
    setError('');
    setImported('Wird geöffnet …');
    try {
      const { added, known } = await importGames([...files]);
      setImported(`${added} neue Bilder geöffnet${known ? `, ${known} waren schon da` : ''}.`);
      await load();
    } catch (err) {
      setImported('');
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const item = items?.[index];
  const done = items?.filter((r) => r.label).length ?? 0;
  const darts = (items ?? []).flatMap((r) => (r.label?.type === 'dart' && r.label.computed ? [r.label] : []));
  const correct = darts.filter((l) => hitLabel(l.hit) === hitLabel(l.computed!)).length;

  const played = gameResult(items ?? []);

  const save = async (label: Label) => {
    if (!items || !item) return;
    const updated = { ...item, label };
    try {
      await saveRecording(updated);
    } catch (err) {
      setError(`Nicht gespeichert: ${err instanceof Error ? err.message : err}`);
      return;
    }
    setError('');
    const next = items.map((r) => (r === item ? updated : r));
    setItems(next);
    const after = next.findIndex((r, i) => i > index && !r.label);
    setIndex(after >= 0 ? after : Math.min(index + 1, next.length - 1));
  };

  return (
    <div className="min-h-screen bg-dark p-4 text-white">
      <div className="mx-auto max-w-3xl">
        <div className="mb-3 flex items-center gap-3">
          <button
            onClick={() => (window.history.length > 1 ? window.history.back() : navigateTo('kamera'))}
            aria-label="Zurück"
            className="rounded-lg bg-white/10 p-2"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-bold text-accent">Würfe prüfen</h1>
          {items && (
            <span className="ml-auto text-sm text-gray-300">
              {done}/{items.length} fertig
            </span>
          )}
        </div>
        <label className="mb-3 flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm focus-within:ring-2">
          <FolderOpen size={18} /> Geteilte Würfe öffnen
          <input
            type="file"
            multiple
            accept=".zip,.jpg,.json"
            className="sr-only"
            onChange={(e) => {
              const input = e.currentTarget;
              void openShared(input.files).finally(() => (input.value = ''));
            }}
          />
        </label>
        {imported && (
          <p role="status" className="mb-3 text-sm text-green-300">
            {imported}
          </p>
        )}
        {darts.length > 0 && (
          <p className="mb-3 text-sm text-gray-300">
            Feld aus der Spitze richtig berechnet: {correct} von {darts.length}
          </p>
        )}
        {played.total > 0 && (
          <p className="mb-3 text-sm text-gray-300">
            Im Spiel richtig gezählt: <b className="text-white">{played.right} von {played.total}</b> geprüften Würfen
          </p>
        )}
        {error && (
          <p role="alert" className="mb-3 rounded-lg border border-red-400 bg-red-600/40 p-3 text-sm">
            {error}
          </p>
        )}
        {items?.length === 0 && <p>Noch keine Aufnahmen vorhanden.</p>}
        {item && items && (
          <>
            <Editor
              key={key(item)}
              item={item}
              before={item.before ? imageUrl({ session: item.session, id: item.before }) : null}
              onSave={save}
            />
            <div className="mt-4 flex items-center justify-between">
              <button
                onClick={() => setIndex(index - 1)}
                disabled={index === 0}
                aria-label="Vorheriges Bild"
                className="rounded-lg bg-white/10 p-3 disabled:opacity-40"
              >
                <ChevronLeft size={20} />
              </button>
              <span className="text-sm text-gray-300">
                Bild {index + 1} von {items.length}
              </span>
              <button
                onClick={() => setIndex(index + 1)}
                disabled={index === items.length - 1}
                aria-label="Nächstes Bild"
                className="rounded-lg bg-white/10 p-3 disabled:opacity-40"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Was im Spiel daraus wurde; was stimmt, geht mit einem Tipp durch. */
function GameNote({ game, onSave }: { game: NonNullable<Recording['game']>; onSave: (label: Label) => void }) {
  const quick: { text: string; label: Label } | null =
    game.event === 'dart' && game.hit && !game.corrected
      ? {
          text: `Stimmt, ${hitLabel(game.hit)}`,
          label: { type: 'dart', tip: game.tip, hit: game.hit, computed: game.hit },
        }
      : game.corrected === 'kein Dart' || game.event === 'nichts' || game.event === 'verloren'
      ? { text: 'Stimmt, kein neuer Dart', label: { type: 'ungueltig' } }
      : game.event === 'gezogen'
        ? { text: 'Stimmt, Darts gezogen', label: { type: 'gezogen' } }
        : null;
  return (
    <div className="space-y-2 rounded-lg border border-yellow-400/60 p-3" role="status">
      <p>
        Im Spiel:{' '}
        <b>
          {game.event === 'dart' && game.hit
            ? hitLabel(game.hit)
            : { dart: '', unklar: 'Dart unklar', gezogen: 'Darts gezogen', nichts: 'kein neuer Dart', verloren: 'Board nicht gefunden' }[game.event]}
        </b>
        {game.corrected === 'kein Dart' && ', im Spiel entfernt'}
        {game.corrected && game.corrected !== 'kein Dart' && (
          <>
            , dort korrigiert auf <b>{hitLabel(game.corrected)}</b>. Tippe noch auf den Einstich.
          </>
        )}
      </p>
      {quick && (
        <button
          onClick={() => onSave(quick.label)}
          className="w-full rounded-lg bg-green-600 px-3 py-4 text-lg font-bold"
        >
          {quick.text}
        </button>
      )}
    </div>
  );
}

interface View {
  x: number;
  y: number;
  size: number;
}

/** Die ganze Scheibe, mittig. */
function boardView(item: Recording): View {
  const b = boardBounds(item.H, item.width, item.height, 10);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, size: Math.max(b.width, b.height) };
}

/** Nah am Dart, aber nie über die Scheibe hinaus; ohne Dart die ganze Scheibe. */
function startView(item: Recording, tip: Point | null): View {
  const board = boardView(item);
  const guess = tip ?? item.game?.tip;
  if (!guess) return board;
  const p = apply(invert(item.H), guess.x, guess.y);
  if (Math.hypot(p.x, p.y) > RADII.board) return board;
  const size = board.size * 0.5;
  const room = (board.size - size) / 2;
  const keep = (v: number, center: number) => Math.min(center + room, Math.max(center - room, v));
  return { x: keep(guess.x, board.x), y: keep(guess.y, board.y), size };
}

interface EditorProps {
  item: Recording;
  before: string | null;
  onSave: (label: Label) => void;
}

function Editor({ item, before, onSave }: EditorProps) {
  const old = item.label?.type === 'dart' ? item.label : null;
  const full = Math.max(item.width, item.height);
  // Aus dem Spiel: Ergebnis und Korrektur sind schon eingetragen
  const { game } = item;
  const corrected = game?.corrected && game.corrected !== 'kein Dart' ? game.corrected : null;
  const trusted = game?.event === 'dart' && !game.corrected ? game.tip : null;
  const [tip, setTip] = useState<Point | null>(old ? old.tip : trusted);
  const [manual, setManual] = useState<HitData | null>(old?.hit ?? corrected);
  const [showBefore, setShowBefore] = useState(false);
  const [lines, setLines] = useState(true);
  const [view, setView] = useState(() => startView(item, tip));

  // Automatische Suche nur als Vorschlag: die Markierung soll unabhängig bleiben
  const [found, setFound] = useState<TipResult | null | undefined>(undefined);
  useEffect(() => {
    if (!before || !item.change || item.game) return;
    let cancelled = false;
    (async () => {
      const old = await loadPixels(before);
      const now = await loadPixels(imageUrl(item));
      if (!cancelled) setFound(findTip(old, now, item.H, item.change!));
    })().catch(() => !cancelled && setFound(null));
    return () => {
      cancelled = true;
    };
  }, [before, item]);

  const G = useMemo(() => invert(item.H), [item.H]);
  const foundBoard = found && apply(G, found.tip.x, found.tip.y);
  const board = tip && apply(G, tip.x, tip.y);
  const computed = board && hitAt(board);
  const hit = manual ?? computed;
  const close = board ? wireDistance(board) < 2 : false;

  const tap = (e: MouseEvent<SVGSVGElement>) => {
    const matrix = e.currentTarget.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
    setTip({ x: p.x, y: p.y });
    setManual(corrected);
  };
  const zoom = (factor: number) =>
    setView((v) => ({
      ...(tip ?? v),
      size: Math.min(full, Math.max(full / 25, v.size * factor)),
    }));
  const nudge = (dx: number, dy: number) => {
    setTip((t) => t && { x: t.x + dx, y: t.y + dy });
    setManual(corrected);
  };

  const cross = view.size / 40;
  const button = 'rounded-lg bg-white/20 px-3 py-3 font-bold disabled:opacity-40';

  return (
    <div className="space-y-3">
      <svg
        viewBox={`${view.x - view.size / 2} ${view.y - view.size / 2} ${view.size} ${view.size}`}
        onClick={tap}
        className="aspect-square max-h-[60vh] w-full cursor-crosshair rounded-lg bg-black"
        role="img"
        aria-label="Aufnahme, tippe auf die Dartspitze"
      >
        <image href={imageUrl(item)} width={item.width} height={item.height} />
        {before && (
          <image
            href={before}
            width={item.width}
            height={item.height}
            visibility={showBefore ? 'visible' : 'hidden'}
          />
        )}
        {lines && <BoardOverlay H={item.H} color="rgba(34,211,238,0.6)" />}
        {found && (
          <circle
            cx={found.tip.x}
            cy={found.tip.y}
            r={cross}
            fill="none"
            stroke="#facc15"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            pointerEvents="none"
          />
        )}
        {tip && (
          <g stroke="#f0f" strokeWidth={2} pointerEvents="none">
            <line x1={tip.x - cross} x2={tip.x + cross} y1={tip.y} y2={tip.y} vectorEffect="non-scaling-stroke" />
            <line y1={tip.y - cross} y2={tip.y + cross} x1={tip.x} x2={tip.x} vectorEffect="non-scaling-stroke" />
          </g>
        )}
      </svg>

      <div className="grid grid-cols-4 gap-2 text-sm">
        <button onClick={() => zoom(0.6)} aria-label="Vergrössern" className={`${button} flex justify-center`}>
          <ZoomIn size={18} />
        </button>
        <button onClick={() => zoom(1.6)} aria-label="Verkleinern" className={`${button} flex justify-center`}>
          <ZoomOut size={18} />
        </button>
        <button onClick={() => setShowBefore(!showBefore)} disabled={!before} aria-pressed={showBefore} className={button}>
          {showBefore ? 'Nachher' : 'Vorher'}
        </button>
        <button onClick={() => setLines(!lines)} aria-pressed={lines} className={button}>
          Linien
        </button>
        <button onClick={() => setView(boardView(item))} className={`${button} col-span-4`}>
          Ganze Scheibe
        </button>
        {tip &&
          (
            [
              ['←', 'links', -1, 0],
              ['↑', 'oben', 0, -1],
              ['↓', 'unten', 0, 1],
              ['→', 'rechts', 1, 0],
            ] as const
          ).map(([arrow, name, dx, dy]) => (
            <button key={name} onClick={() => nudge(dx, dy)} aria-label={`Spitze nach ${name}`} className={button}>
              {arrow}
            </button>
          ))}
      </div>

      {game && <GameNote game={game} onSave={onSave} />}

      {before && item.change && !game && (
        <div className="flex items-center gap-3 rounded-lg border border-yellow-400/60 p-3" role="status">
          <p className="flex-1">
            {found === undefined && 'Suche die Spitze …'}
            {found === null && 'Automatik: kein neuer Dart gefunden'}
            {foundBoard && (
              <>
                Automatik (gelber Kreis): <b>{hitLabel(hitAt(foundBoard))}</b>
              </>
            )}
          </p>
          {found && (
            <button
              onClick={() => {
                setTip(found.tip);
                setManual(null);
              }}
              className="rounded-lg bg-yellow-500 px-3 py-2 font-bold text-black"
            >
              Stimmt genau
            </button>
          )}
        </div>
      )}

      <div className="rounded-lg bg-white/10 p-3">
        <p className="text-sm text-gray-300">
          {tip ? 'Berechnetes Feld' : 'Tippe dorthin, wo die Spitze im Board steckt.'}
        </p>
        {computed && (
          <p className="text-4xl font-black">
            {hitLabel(computed)}
            {close && <span className="ml-3 text-sm font-normal text-yellow-300">knapp am Draht</span>}
          </p>
        )}
        <label className="mt-2 block text-sm text-gray-300">
          Wirkliches Feld
          <select
            value={hit ? hitLabel(hit) : ''}
            onChange={(e) => setManual(FIELDS.find((f) => hitLabel(f) === e.target.value) ?? null)}
            className="mt-1 w-full rounded-lg border border-white/30 bg-gray-800 px-3 py-2 text-base text-white"
          >
            <option value="" disabled>
              Auswählen, falls die Spitze verdeckt ist
            </option>
            {FIELDS.map((f) => (
              <option key={hitLabel(f)}>{hitLabel(f)}</option>
            ))}
          </select>
        </label>
      </div>

      <button
        onClick={() => hit && onSave({ type: 'dart', tip, hit, computed: computed ?? null })}
        disabled={!hit}
        className="w-full rounded-lg bg-green-600 px-3 py-4 text-lg font-bold disabled:opacity-40"
      >
        Speichern und weiter
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => onSave({ type: 'gezogen' })} className={button}>
          Darts gezogen
        </button>
        <button onClick={() => onSave({ type: 'ungueltig' })} className={button}>
          Kein neuer Dart
        </button>
      </div>
    </div>
  );
}

export default LabelPage;
