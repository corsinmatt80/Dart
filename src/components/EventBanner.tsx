import { GameEvent } from '../games/types';
import { useT } from '../hooks/useT';

/** Meldet Bust oder Ausscheiden, bis der nächste Dart fliegt. */
function EventBanner({ event }: { event: GameEvent | null }) {
  const t = useT();
  if (event?.type !== 'bust' && event?.type !== 'kill') return null;
  return (
    <p
      role="status"
      className="land break-words rounded-xl bg-fg px-4 py-2 text-center font-display text-3xl font-bold leading-tight text-bg"
    >
      {event.type === 'bust' ? `${event.playerName}: Bust!` : t(`${event.playerName} ist raus!`, `${event.playerName} is out!`)}
    </p>
  );
}

export default EventBanner;
