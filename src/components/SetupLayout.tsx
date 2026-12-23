import { ReactNode } from 'react';
import { ArrowLeft, Camera } from 'lucide-react';
import { GameType } from '../games/types';
import { keepCamera, navigateTo } from '../lib/navigation';
import { useT } from '../hooks/useT';
import { useLink } from '../remote/link';

interface SetupLayoutProps {
  game: GameType;
  title: string;
  motif: ReactNode;
  onStart: () => void;
  onBack: () => void;
  children: ReactNode;
}

function SetupLayout({ game, title, motif, onStart, onBack, children }: SetupLayoutProps) {
  const t = useT();
  // Laptop mit verbundenem Handy: Das Handy filmt, hier läuft nur die Anzeige
  const display = useLink((s) => s.role === 'anzeige');
  return (
    <main data-world={game} className="min-h-dvh px-4 pb-6">
      <div className="mx-auto max-w-md">
        <header className="flex items-start justify-between pt-2">
          <button onClick={onBack} aria-label={t('Zurück zum Menü', 'Back to menu')} className="icon-btn -ml-2">
            <ArrowLeft size={24} />
          </button>
          <div className="h-28 w-28">{motif}</div>
        </header>
        <h1 className="mb-6 font-display text-6xl font-bold leading-none">{title}</h1>

        <div className="space-y-6">{children}</div>

        <div className="mt-8 grid gap-2">
          {display ? (
            <button onClick={onStart} className="btn-go">
              {t('Spiel starten, das Handy filmt', 'Start game, the phone films')}
            </button>
          ) : (
            <>
              <button
                onClick={() => {
                  onStart();
                  navigateTo('spielen');
                }}
                className="btn-go"
              >
                <Camera size={22} /> {t('Mit Kamera spielen', 'Play with camera')}
              </button>
              <button
                onClick={() => {
                  // Lief die Kamera noch im Hintergrund, ist sie jetzt nicht mehr gefragt
                  keepCamera(false);
                  onStart();
                }}
                className="btn"
              >
                {t('Ohne Kamera, von Hand eintragen', 'Without camera, enter by hand')}
              </button>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

interface ChoiceProps<T> {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
}

/** Auswahl aus wenigen Möglichkeiten nebeneinander; der Hinweis gilt für die gewählte. */
export function Choice<T extends string | number>({ label, value, options, onChange }: ChoiceProps<T>) {
  const hint = options.find((o) => o.value === value)?.hint;
  return (
    <fieldset>
      <legend className="mb-2 font-bold">{label}</legend>
      <div className="flex gap-1 rounded-xl border border-line bg-panel p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={o.value === value}
            className={`min-h-12 flex-1 rounded-lg px-1 text-lg font-bold ${
              o.value === value ? 'bg-accent text-on-accent' : ''
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {hint && <p className="mt-2 text-muted">{hint}</p>}
    </fieldset>
  );
}

export function Rules({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5 marker:text-accent">{children}</ul>;
}

export default SetupLayout;
