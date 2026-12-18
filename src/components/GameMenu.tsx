import { Camera, ChevronRight, LucideIcon, Monitor, Play, Tags, Users } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { navigateTo } from '../lib/navigation';
import { GameType } from '../games/types';
import { GAME_TYPES, gameRegistry } from '../games/registry';
import Motif from '../games/Motif';
import { useT } from '../hooks/useT';
import LanguageSwitch from './LanguageSwitch';

function GameMenu() {
  const players = useAppStore((s) => s.players);
  const gameState = useAppStore((s) => s.gameState);
  const clearGame = useAppStore((s) => s.clearGame);
  const t = useT();
  const running = gameState?.gamePhase === 'playing' ? gameState : null;

  const selectGame = (game: GameType) => {
    if (running) {
      const title = gameRegistry[running.type].title;
      if (!window.confirm(t(`Das laufende ${title}-Spiel verwerfen und neu beginnen?`, `Discard the current ${title} game and start over?`))) return;
    }
    clearGame();
    navigateTo(game);
  };

  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-4 pb-8 pt-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <h1 className="font-display text-5xl font-bold leading-none">{t('Was spielt ihr?', 'What are you playing?')}</h1>
        <LanguageSwitch />
      </div>

      <button onClick={() => navigateTo('players')} className="btn mb-4 w-full justify-start text-left">
        <Users size={20} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">{players.map((p) => p.name).join(', ')}</span>
        <span className="shrink-0 text-muted">{t('Ändern', 'Change')}</span>
      </button>

      {running && (
        <button
          data-world={running.type}
          onClick={() => navigateTo(running.type)}
          className="mb-4 flex w-full items-center gap-4 rounded-2xl border-2 border-accent p-4 text-left active:scale-[0.98]"
        >
          <Play className="shrink-0 fill-accent text-accent" size={28} />
          <span className="min-w-0">
            <span className="block font-display text-2xl font-bold">{t(`${gameRegistry[running.type].title} fortsetzen`, `Continue ${gameRegistry[running.type].title}`)}</span>
            <span className="block truncate text-muted">
              {t(`${running.players[running.currentPlayerIndex].name} ist am Wurf`, `${running.players[running.currentPlayerIndex].name} to throw`)}
            </span>
          </span>
        </button>
      )}

      <div className="grid grid-cols-2 gap-3">
        {GAME_TYPES.map((type) => (
          <button
            key={type}
            data-world={type}
            onClick={() => selectGame(type)}
            className="flex flex-col rounded-2xl border border-line p-4 text-left transition-transform active:scale-[0.97]"
          >
            <span className="mb-3 aspect-square w-3/4 max-w-36">
              <Motif game={type} />
            </span>
            <span className="font-display text-4xl font-bold leading-none">{gameRegistry[type].title}</span>
            <span className="mt-1 text-[15px] leading-snug text-muted">{t(gameRegistry[type].description.de, gameRegistry[type].description.en)}</span>
          </button>
        ))}
      </div>

      <div className="mt-6 divide-y divide-line border-y border-line">
        <MenuRow
          icon={Monitor}
          onClick={() => navigateTo('connect')}
          title={t('Anzeige am Computer', 'Computer display')}
          text={t('Kamerabild vom Handy auf diesem Bildschirm auswerten', 'Analyse the phone camera on this screen')}
        />
        {import.meta.env.DEV && (
          <>
            <MenuRow icon={Tags} onClick={() => navigateTo('aufnahmen')} title="Würfe prüfen" text="Nur lokal" />
            <MenuRow icon={Camera} onClick={() => navigateTo('kamera')} title="Testwürfe aufnehmen" text="Nur lokal" />
          </>
        )}
      </div>
    </main>
  );
}

interface MenuRowProps {
  icon: LucideIcon;
  onClick: () => void;
  title: string;
  text: string;
}

function MenuRow({ icon: Icon, onClick, title, text }: MenuRowProps) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 py-3 text-left">
      <Icon size={20} className="shrink-0 text-muted" />
      <span className="flex-1">
        <span className="block font-bold">{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
      <ChevronRight size={20} className="text-muted" />
    </button>
  );
}

export default GameMenu;
