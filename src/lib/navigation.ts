import { create } from 'zustand';

/** Route aus dem URL-Hash, ohne Query-Parameter wie `?h=...`. */
export function getRouteFromHash(): string {
  const raw = window.location.hash.replace(/^#\/?/, '');
  return raw.split('?')[0].toLowerCase();
}

export function navigateTo(route: string) {
  window.location.hash = `#/${route}`;
}

export function navigateToMenu() {
  window.location.hash = '';
}

/**
 * Läuft die Kamera zum Spielen, bleibt sie im Menü und im Setup im Hintergrund an:
 * Ausrichtung und Verbindung zum Laptop gehen so nicht verloren.
 */
export const useCameraHold = create<{ kept: boolean }>(() => ({ kept: false }));

export function keepCamera(kept: boolean) {
  if (useCameraHold.getState().kept !== kept) useCameraHold.setState({ kept });
}

/** Bewusst ohne Kamera weiter, z. B. „Ohne Kamera weiterspielen“. */
export function leaveCamera(route: string) {
  keepCamera(false);
  navigateTo(route);
}
