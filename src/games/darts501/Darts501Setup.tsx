import { useState } from 'react';
import SetupLayout from '../../components/SetupLayout';
import { SetupProps } from '../registry';
import { InMode, OutMode } from './logic';

function Darts501Setup({ onStart, onBack }: SetupProps<'darts501'>) {
  const [startScore, setStartScore] = useState<number>(501);
  const [inMode, setInMode] = useState<InMode>('straight');
  const [outMode, setOutMode] = useState<OutMode>('double');

  const scoreOptions = [301, 501, 701];

  const inModeOptions: { value: InMode; label: string; desc: string }[] = [
    { value: 'straight', label: 'Straight In', desc: 'Sofort punkten' },
    { value: 'double', label: 'Double In', desc: 'Mit Double starten' },
  ];

  const outModeOptions: { value: OutMode; label: string; desc: string }[] = [
    { value: 'straight', label: 'Straight Out', desc: 'Beliebig auschecken' },
    { value: 'double', label: 'Double Out', desc: 'Mit Double beenden' },
    { value: 'master', label: 'Master Out', desc: 'Double oder Triple' },
  ];

  return (
    <SetupLayout
      title={`🎯 ${startScore} Setup`}
      backgroundClassName="via-blue-900"
      startClassName="from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500"
      onStart={() => onStart({ startScore, inMode, outMode })}
      onBack={onBack}
    >
      {/* Start Score */}
      <div className="mb-6">
        <p className="block text-gray-300 text-sm font-bold mb-3">Startwert</p>
        <div className="grid grid-cols-3 gap-2">
          {scoreOptions.map((score) => (
            <button
              key={score}
              onClick={() => setStartScore(score)}
              className={`py-3 rounded-lg font-black text-xl transition ${
                startScore === score
                  ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white ring-2 ring-yellow-400'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {score}
            </button>
          ))}
        </div>
      </div>

      {/* In Mode */}
      <div className="mb-6">
        <p className="block text-gray-300 text-sm font-bold mb-3">Einstieg</p>
        <div className="space-y-2">
          {inModeOptions.map((option) => (
            <button
              key={option.value}
              onClick={() => setInMode(option.value)}
              className={`w-full p-3 rounded-lg text-left transition ${
                inMode === option.value
                  ? 'bg-gradient-to-r from-green-600 to-emerald-600 text-white ring-2 ring-yellow-400'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <div className="font-bold">{option.label}</div>
              <div className={`text-sm ${inMode === option.value ? 'text-green-100' : 'text-gray-400'}`}>
                {option.desc}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Out Mode */}
      <div className="mb-6">
        <p className="block text-gray-300 text-sm font-bold mb-3">Finish</p>
        <div className="space-y-2">
          {outModeOptions.map((option) => (
            <button
              key={option.value}
              onClick={() => setOutMode(option.value)}
              className={`w-full p-3 rounded-lg text-left transition ${
                outMode === option.value
                  ? 'bg-gradient-to-r from-red-600 to-orange-600 text-white ring-2 ring-yellow-400'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <div className="font-bold">{option.label}</div>
              <div className={`text-sm ${outMode === option.value ? 'text-red-100' : 'text-gray-400'}`}>
                {option.desc}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Summary */}
      <div className="mb-6 p-4 bg-white/5 rounded-lg border border-white/10">
        <p className="text-gray-400 text-sm mb-2">Zusammenfassung:</p>
        <p className="text-white font-bold text-lg">
          {startScore} • {inModeOptions.find(o => o.value === inMode)?.label} • {outModeOptions.find(o => o.value === outMode)?.label}
        </p>
      </div>
    </SetupLayout>
  );
}

export default Darts501Setup;
