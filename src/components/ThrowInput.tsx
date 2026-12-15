import { useState } from 'react';
import { useAppStore } from '../store/appStore';
import { useGameActions } from '../hooks/useGameActions';
import { useCameraHits } from '../hooks/useCameraHits';
import DartInput from './DartInput';

/** Wurfeingabe von Hand oder per Kamera (Killer und 501). */
function ThrowInput({ disabled }: { disabled: boolean }) {
  const [inputMode, setInputMode] = useState<'camera' | 'manual'>('manual');
  const undoAvailable = useAppStore((s) => s.history.length > 0);
  const { throwDart, undoThrow } = useGameActions();
  useCameraHits(inputMode === 'camera', throwDart);

  return (
    <>
      {inputMode === 'manual' ? (
        <DartInput
          onHit={throwDart}
          onUndo={undoThrow}
          undoAvailable={undoAvailable}
          disabled={disabled}
        />
      ) : (
        <div className="bg-white/10 backdrop-blur-md rounded-lg p-8 border border-white/20 text-center">
          <div className="text-4xl mb-4">📱</div>
          <h2 className="text-2xl font-bold text-white mb-2">Kamera-Modus aktiv</h2>
          <p className="text-gray-300 mb-4">Auf einem anderen Gerät öffnen:</p>
          <p className="bg-blue-900/50 p-4 rounded text-blue-200 font-mono break-all mb-4">
            {window.location.origin}/#/camera
          </p>
          <p className="text-gray-400 text-sm">Erkannte Treffer werden automatisch eingetragen.</p>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        {(['manual', 'camera'] as const).map((mode) => (
          <button
            key={mode}
            onClick={() => setInputMode(mode)}
            className={`px-3 py-2 rounded-lg font-bold text-sm transition ${
              inputMode === mode
                ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white'
                : 'bg-white/20 hover:bg-white/30 text-white'
            }`}
          >
            {mode === 'manual' ? '👆 Manuell' : '📱 Kamera'}
          </button>
        ))}
      </div>
    </>
  );
}

export default ThrowInput;
