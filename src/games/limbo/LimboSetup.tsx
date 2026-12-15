import { useState } from 'react';
import { Heart, Target } from 'lucide-react';
import SetupLayout, { RulesBox } from '../../components/SetupLayout';
import { SetupProps } from '../registry';
import { MISS_POINTS } from './logic';

const LIMIT_OPTIONS = [60, 80, 100, 120, 150];
const LIVES_OPTIONS = [1, 2, 3, 4, 5];

function LimboSetup({ onStart, onBack }: SetupProps<'limbo'>) {
  const [startLimit, setStartLimit] = useState(120);
  const [lives, setLives] = useState(3);

  return (
    <SetupLayout
      title="🎯 Limbo"
      backgroundClassName="via-purple-900"
      startClassName="from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500"
      onStart={() => onStart({ startLimit, lives })}
      onBack={onBack}
    >
      {/* Start Limit Selection */}
      <div className="mb-6">
        <p className="flex items-center gap-2 text-gray-300 text-sm font-bold mb-3">
          <Target size={16} className="text-purple-400" />
          Startlimit
        </p>
        <div className="grid grid-cols-5 gap-2">
          {LIMIT_OPTIONS.map((limit) => (
            <button
              key={limit}
              onClick={() => setStartLimit(limit)}
              className={`py-3 rounded-xl font-bold text-lg transition ${
                startLimit === limit
                  ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white ring-2 ring-yellow-400'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {limit}
            </button>
          ))}
        </div>
      </div>

      {/* Lives Selection */}
      <div className="mb-6">
        <p className="flex items-center gap-2 text-gray-300 text-sm font-bold mb-3">
          <Heart size={16} className="text-red-400" />
          Leben pro Spieler
        </p>
        <div className="grid grid-cols-5 gap-2">
          {LIVES_OPTIONS.map((l) => (
            <button
              key={l}
              onClick={() => setLives(l)}
              className={`py-3 rounded-xl font-bold text-lg transition flex items-center justify-center gap-1 ${
                lives === l
                  ? 'bg-gradient-to-r from-red-600 to-orange-600 text-white ring-2 ring-yellow-400'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {l}
              <Heart size={14} className={lives === l ? 'fill-white' : ''} />
            </button>
          ))}
        </div>
      </div>

      <RulesBox>
        <li>🎯 <strong>3 Darts</strong> pro Aufnahme</li>
        <li>📉 <strong>Die Summe muss UNTER</strong> dem aktuellen Limit liegen</li>
        <li>🎯 <strong>Deine Summe</strong> = neues Limit für den Nächsten</li>
        <li>❌ <strong>Daneben = {MISS_POINTS} Punkte!</strong></li>
        <li>💔 <strong>Limit erreicht oder darüber</strong> = ein Leben weniger, Limit wieder {startLimit}</li>
        <li>👑 <strong>Wer übrig bleibt</strong>, gewinnt!</li>
      </RulesBox>
    </SetupLayout>
  );
}

export default LimboSetup;
