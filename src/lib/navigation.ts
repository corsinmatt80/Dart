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
