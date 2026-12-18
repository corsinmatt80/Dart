import { useCallback } from 'react';
import { useAppStore } from '../store/appStore';

/** Wählt zwischen deutschem und englischem Text: `t('Zurück', 'Back')`. */
export function useT() {
  const language = useAppStore((s) => s.language);
  return useCallback((de: string, en: string) => (language === 'en' ? en : de), [language]);
}

/** Dasselbe ausserhalb von Komponenten. */
export function tr(de: string, en: string): string {
  return useAppStore.getState().language === 'en' ? en : de;
}
