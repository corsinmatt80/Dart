// useSpeak.ts: React hook for speech synthesis
import { useCallback } from 'react';
import { useAppStore } from '../store/appStore';
import { Text, pick } from '../lib/i18n';

export function useSpeak() {
  // Speaks a given text string
  const speak = useCallback((text: Text | string) => {
    const { soundEnabled, language } = useAppStore.getState();
    if (!soundEnabled) return;
    if (!('speechSynthesis' in window)) return;
    // Cancel any ongoing speech
    window.speechSynthesis.cancel();
    const utter = new window.SpeechSynthesisUtterance(pick(text, language));
    utter.lang = language === 'en' ? 'en-GB' : 'de-DE';
    utter.rate = 1.05;
    utter.pitch = 1.1;
    utter.volume = 1;
    window.speechSynthesis.speak(utter);
  }, []);

  return { speak };
}
