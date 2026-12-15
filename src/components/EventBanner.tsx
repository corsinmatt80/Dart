import { GameEvent } from '../games/types';

/** Meldet Bust oder Ausscheiden, bis der nächste Dart fliegt. */
function EventBanner({ event }: { event: GameEvent | null }) {
  if (event?.type !== 'bust' && event?.type !== 'kill') return null;
  return (
    <div
      role="status"
      className="mb-4 rounded-xl border border-red-400 bg-red-600/40 p-3 text-center font-bold text-white"
    >
      {event.type === 'bust' ? `❌ ${event.playerName}: BUST!` : `💀 ${event.playerName} ist raus!`}
    </div>
  );
}

export default EventBanner;
