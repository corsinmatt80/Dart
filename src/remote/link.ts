/**
 * Verbindung Handy ↔ Laptop: Das Handy filmt und erkennt die Darts, der Laptop
 * zeigt das Spiel gross an. Beide halten denselben Spielstand; wer etwas ändert,
 * schickt den neuen Stand. PeerJS vermittelt nur den Kontakt, die Daten gehen direkt.
 *
 * Rollen:
 *  - Anzeige (Laptop): zeigt den QR-Code und wartet.
 *  - Kamera (Handy): verbindet sich über den QR-Code mit der Anzeige.
 */
import Peer, { type DataConnection } from 'peerjs';
import { create } from 'zustand';
import { GameState } from '../games/logic';
import { HitData, Player } from '../games/types';
import { Language } from '../lib/i18n';
import { useAppStore } from '../store/appStore';
import type { Turn } from '../camera/turn';

export type LinkStatus = 'aus' | 'wartet' | 'verbunden' | 'getrennt';

/** Was das Handy gerade beim Spielen mit Kamera zeigt. */
export interface CameraView {
  turn: Turn;
  status: { text: string; className: string };
}

/** Korrekturen am Laptop; das Handy führt sie aus, weil es den Zug kennt. */
export type Command =
  | { type: 'naechster' }
  /** `index` -1 ergänzt einen Dart, `hit` null heisst „war kein Dart“ */
  | { type: 'dart'; index: number; hit: HitData | null };

interface Shared {
  players: Player[];
  gameState: GameState | null;
  history: GameState[];
  language: Language;
}

type Message =
  | { type: 'stand'; shared: Shared; /** nur beim Verbinden: so übernehmen? */ hello?: boolean }
  | { type: 'ansicht'; view: CameraView | null }
  | { type: 'befehl'; command: Command };

interface LinkState {
  role: 'anzeige' | 'kamera' | null;
  status: LinkStatus;
  /** Anzeige: ihre ID für den QR-Code */
  id: string;
  /** Anzeige: was das Handy zeigt, solange mit Kamera gespielt wird */
  view: CameraView | null;
}

export const useLink = create<LinkState>(() => ({ role: null, status: 'aus', id: '', view: null }));

const HISTORY = 60;
const DISPLAY_KEY = 'dart-anzeige';
const CAMERA_KEY = 'dart-kamera';
const RETRY_MS = 2000;

let peer: Peer | null = null;
let conn: DataConnection | null = null;
let retry: ReturnType<typeof setTimeout> | undefined;
let unsubscribe: (() => void) | null = null;
let applying = false;
let commandHandler: ((command: Command) => void) | null = null;
let lastView: CameraView | null = null;

function shared(): Shared {
  const { players, gameState, history, language } = useAppStore.getState();
  return { players, gameState, history: history.slice(-HISTORY), language };
}

function send(message: Message) {
  if (conn?.open) conn.send(message);
}

/** Den Stand der Gegenseite übernehmen, ohne ihn zurückzuschicken. */
function adopt(next: Shared) {
  applying = true;
  try {
    useAppStore.setState(next);
  } finally {
    applying = false;
  }
}

function receive(message: Message) {
  const { role } = useLink.getState();
  if (message.type === 'stand') {
    // Beim Verbinden gilt das Spiel, das am Laptop läuft; sonst das vom Handy
    if (message.hello && role === 'kamera' && message.shared.gameState?.gamePhase !== 'playing') {
      send({ type: 'stand', shared: shared() });
      return;
    }
    adopt(message.shared);
  } else if (message.type === 'ansicht') {
    if (role === 'anzeige') useLink.setState({ view: message.view });
  } else if (message.type === 'befehl') {
    commandHandler?.(message.command);
  }
}

function attach(next: DataConnection) {
  if (conn && conn !== next) conn.close();
  conn = next;
  next.on('open', () => {
    if (conn !== next) return;
    useLink.setState({ status: 'verbunden' });
    if (useLink.getState().role === 'anzeige') send({ type: 'stand', shared: shared(), hello: true });
    else send({ type: 'ansicht', view: lastView });
  });
  next.on('data', (data) => conn === next && receive(data as Message));
  const lost = () => {
    if (conn !== next) return;
    conn = null;
    useLink.setState({ status: 'getrennt', view: null });
    if (useLink.getState().role === 'kamera') schedule(connectToDisplay);
  };
  next.on('close', lost);
  next.on('error', lost);
}

function schedule(fn: () => void) {
  clearTimeout(retry);
  retry = setTimeout(fn, RETRY_MS);
}

/** Jede eigene Änderung am Spielstand geht an die Gegenseite. */
function watchStore() {
  unsubscribe?.();
  let pending = false;
  unsubscribe = useAppStore.subscribe((s, prev) => {
    if (applying || pending) return;
    if (
      s.players === prev.players &&
      s.gameState === prev.gameState &&
      s.history === prev.history &&
      s.language === prev.language
    )
      return;
    // Mehrere Änderungen hintereinander (Korrektur = Undo + neu) als ein Stand
    pending = true;
    queueMicrotask(() => {
      pending = false;
      send({ type: 'stand', shared: shared() });
    });
  });
}

/** Schon so verbunden? Dann nichts neu aufbauen, die ID wäre sonst kurz belegt. */
function running(role: 'anzeige' | 'kamera', id: string): boolean {
  const link = useLink.getState();
  return link.role === role && link.id === id && !!peer && !peer.destroyed;
}

function makeId(): string {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let s = 'dart-';
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function openPeer(id: string | undefined, onOpen: () => void) {
  peer?.destroy();
  const next = id ? new Peer(id) : new Peer();
  peer = next;
  next.on('open', () => peer === next && onOpen());
  next.on('error', (err) => {
    if (peer !== next) return;
    console.warn('Verbindung:', err.type, err.message);
    const { role } = useLink.getState();
    // Nach einem Neuladen ist die alte ID kurz noch belegt; das Handy wartet auf den Laptop
    if (role === 'anzeige' && err.type !== 'peer-unavailable') schedule(() => startDisplay(id));
    if (role === 'kamera') schedule(connectToDisplay);
  });
  next.on('disconnected', () => peer === next && !next.destroyed && next.reconnect());
  return next;
}

/** Laptop: wartet auf ein Handy. Die ID bleibt beim Neuladen gleich. */
export function startDisplay(id = sessionStorage.getItem(DISPLAY_KEY) || makeId()) {
  if (running('anzeige', id)) return;
  stop();
  sessionStorage.setItem(DISPLAY_KEY, id);
  useLink.setState({ role: 'anzeige', status: 'wartet', id, view: null });
  watchStore();
  const host = openPeer(id, () => {});
  host.on('connection', (next) => host === peer && attach(next));
}

function connectToDisplay() {
  const id = sessionStorage.getItem(CAMERA_KEY);
  if (!id || useLink.getState().role !== 'kamera') return;
  const go = () => attach(peer!.connect(id, { reliable: true }));
  if (peer?.open) go();
  else openPeer(undefined, go);
}

/** Handy: verbindet sich mit der Anzeige `id` aus dem QR-Code. */
export function joinDisplay(id: string) {
  if (running('kamera', id)) return;
  stop();
  sessionStorage.setItem(CAMERA_KEY, id);
  useLink.setState({ role: 'kamera', status: 'wartet', id, view: null });
  watchStore();
  connectToDisplay();
}

/** Nach einem Neuladen wieder verbinden; ein QR-Code im Link hat Vorrang. */
export function resumeLink() {
  const fromLink = new URLSearchParams(window.location.hash.split('?')[1] || '').get('anzeige');
  if (fromLink) {
    joinDisplay(fromLink);
    // Nicht nochmals verbinden, wenn die Seite später neu lädt
    window.history.replaceState(null, '', window.location.href.split('?')[0]);
  } else if (sessionStorage.getItem(CAMERA_KEY)) joinDisplay(sessionStorage.getItem(CAMERA_KEY)!);
  else if (sessionStorage.getItem(DISPLAY_KEY)) startDisplay();
}

export function stop() {
  clearTimeout(retry);
  unsubscribe?.();
  unsubscribe = null;
  conn?.close();
  conn = null;
  peer?.destroy();
  peer = null;
  lastView = null;
  sessionStorage.removeItem(DISPLAY_KEY);
  sessionStorage.removeItem(CAMERA_KEY);
  useLink.setState({ role: null, status: 'aus', id: '', view: null });
}

/** Link, den das Handy über den QR-Code öffnet. */
export function cameraUrl(id: string): string {
  return `${window.location.origin}${window.location.pathname}#/spielen?anzeige=${id}`;
}

/** Handy: zeigt dem Laptop, was gerade los ist (null = nicht im Kamera-Spiel). */
export function sendView(view: CameraView | null) {
  lastView = view;
  if (useLink.getState().role === 'kamera') send({ type: 'ansicht', view });
}

/** Laptop: Korrektur ans Handy schicken. */
export function sendCommand(command: Command) {
  send({ type: 'befehl', command });
}

/** Handy: Korrekturen vom Laptop ausführen. */
export function onCommand(handler: ((command: Command) => void) | null) {
  commandHandler = handler;
}
