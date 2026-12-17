import { GameEvent } from '../games/types';

/** Meldet Bust oder Ausscheiden, bis der nächste Dart fliegt. */
function EventBanner({ event }: { event: GameEvent | null }) {
  if (event?.type !== 'bust' && event?.type !== 'kill') return null;
  return (
    <p
      role="status"
      className="land break-words rounded-xl bg-fg px-4 py-2 text-center font-display text-3xl font-bold leading-tight text-bg"
    >
      {event.type === 'bust' ? `${event.playerName}: Bust!` : `${event.playerName} ist raus!`}
    </p>
  );
}

export default EventBanner;
