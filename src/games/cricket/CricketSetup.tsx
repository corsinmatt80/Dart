import { Skull } from 'lucide-react';
import SetupLayout, { RulesBox } from '../../components/SetupLayout';
import { SetupProps } from '../registry';

function CricketSetup({ onStart, onBack }: SetupProps<'cricket'>) {
  return (
    <SetupLayout
      title="🎯 Cricket"
      backgroundClassName="via-green-900"
      startClassName="from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500"
      onStart={() => onStart({})}
      onBack={onBack}
    >
      <div className="mb-6 p-4 bg-gradient-to-r from-red-600/30 to-orange-600/30 rounded-xl border border-red-500/30">
        <div className="flex items-center gap-3 mb-2">
          <Skull size={24} className="text-red-400" />
          <span className="font-bold text-white text-lg">Cut Throat</span>
        </div>
        <p className="text-red-200 text-sm">Punkte gehen an die Gegner – wer am wenigsten hat, gewinnt!</p>
      </div>

      <RulesBox>
        <li>🎯 <strong>Ziele:</strong> 15, 16, 17, 18, 19, 20, Bull</li>
        <li>✅ <strong>3 Treffer</strong> = Zahl geschlossen</li>
        <li>💀 <strong>Weitere Treffer</strong> = Punkte für alle, die die Zahl noch offen haben</li>
        <li>🏆 <strong>Sieg:</strong> Alle 7 geschlossen und am wenigsten Punkte</li>
      </RulesBox>
    </SetupLayout>
  );
}

export default CricketSetup;
