export type Language = 'de' | 'en';

/** Ein Text in beiden Sprachen; so bleiben die Spielregeln frei von der Spracheinstellung. */
export interface Text {
  de: string;
  en: string;
}

export const text = (de: string, en: string): Text => ({ de, en });

/** Ältere Spielstände haben die Ansage noch als einfachen deutschen Text. */
export function pick(value: Text | string, language: Language): string {
  return typeof value === 'string' ? value : value[language];
}

/** Deutsch für deutschsprachige Geräte, sonst Englisch. */
export function detectLanguage(): Language {
  const languages = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language];
  return languages.some((l) => /^de\b/i.test(l)) ? 'de' : 'en';
}
