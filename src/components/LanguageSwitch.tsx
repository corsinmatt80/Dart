import { useAppStore } from '../store/appStore';
import { Language } from '../lib/i18n';

const LANGUAGES: { value: Language; label: string; name: string }[] = [
  { value: 'de', label: 'DE', name: 'Deutsch' },
  { value: 'en', label: 'EN', name: 'English' },
];

/** Deutsch oder Englisch; gilt für Anzeige und Ansagen. */
function LanguageSwitch() {
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  return (
    <div role="group" aria-label="Sprache / Language" className="flex shrink-0 rounded-lg border border-line bg-panel p-0.5">
      {LANGUAGES.map((l) => (
        <button
          key={l.value}
          onClick={() => setLanguage(l.value)}
          aria-pressed={language === l.value}
          aria-label={l.name}
          lang={l.value}
          className={`min-h-10 min-w-11 rounded-md px-2 text-sm font-bold ${
            language === l.value ? 'bg-accent text-on-accent' : 'text-muted'
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

export default LanguageSwitch;
