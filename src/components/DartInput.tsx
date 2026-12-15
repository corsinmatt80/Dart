import { useState } from 'react';
import { HitData } from '../games/types';

interface DartInputProps {
  onHit: (hit: HitData) => void;
  onUndo?: () => void;
  undoAvailable?: boolean;
  disabled?: boolean;
}

function DartInput({ onHit, onUndo, undoAvailable = false, disabled = false }: DartInputProps) {
  const [selectedMultiplier, setSelectedMultiplier] = useState<1 | 2 | 3>(1);

  const dartNumbers = Array.from({ length: 20 }, (_, i) => i + 1);

  const hit = (value: number, multiplier: 1 | 2 | 3) =>
    onHit({ value, multiplier, points: value * multiplier });

  return (
    <div className="w-full space-y-4 p-4 bg-gradient-to-b from-gray-900 to-black rounded-lg">
      {/* Multiplier Selection */}
      <div className="grid grid-cols-3 gap-3">
        {([1, 2, 3] as const).map((mult) => (
          <button
            key={mult}
            onClick={() => setSelectedMultiplier(mult)}
            disabled={disabled}
            className={`py-3 px-3 rounded text-base font-bold transition ${
              selectedMultiplier === mult
                ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white ring-1 ring-yellow-400'
                : 'bg-gray-700 hover:bg-gray-600 text-gray-200 disabled:opacity-50'
            }`}
          >
            {mult}x
          </button>
        ))}
      </div>

      {/* Dartscheibe Felder Grid - 5 Spalten */}
      <div className="grid grid-cols-5 gap-1.5">
        {dartNumbers.map((num) => (
          <button
            key={num}
            onClick={() => hit(num, selectedMultiplier)}
            disabled={disabled}
            className="aspect-square bg-gradient-to-br from-gray-700 to-gray-800 hover:from-blue-600 hover:to-purple-600 text-white font-bold text-base rounded transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
          >
            {num}
          </button>
        ))}
      </div>

      {/* Bull Options - kompakt */}
      <div className="grid grid-cols-4 gap-2">
        <button
          onClick={() => hit(25, 1)}
          disabled={disabled}
          className="py-3 bg-red-600 hover:bg-red-700 text-white font-bold text-base rounded transition disabled:opacity-50"
        >
          25
        </button>
        <button
          onClick={() => hit(25, 2)}
          disabled={disabled}
          className="py-3 bg-red-700 hover:bg-red-800 text-white font-bold text-base rounded transition disabled:opacity-50"
        >
          50
        </button>
        <button
          onClick={() => hit(0, 1)}
          disabled={disabled}
          className="py-3 bg-gray-600 hover:bg-gray-500 text-white font-bold text-sm rounded transition disabled:opacity-50"
        >
          Daneben
        </button>
        <button
          onClick={onUndo}
          disabled={!undoAvailable}
          className="py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm rounded transition disabled:opacity-50"
        >
          ↶ Zurück
        </button>
      </div>
    </div>
  );
}

export default DartInput;
