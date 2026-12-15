import SetupLayout, { RulesBox } from '../../components/SetupLayout';
import { SetupProps } from '../registry';

function KillerSetup({ onStart, onBack }: SetupProps<'killer'>) {
  return (
    <SetupLayout
      title="💀 Killer"
      backgroundClassName="via-red-900"
      startClassName="from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500"
      onStart={() => onStart({})}
      onBack={onBack}
    >
      <RulesBox>
        <li>🎯 <strong>Jeder erhält eine zufällige Zahl</strong> (1–20)</li>
        <li>💪 <strong>Triff deine Zahl 3x</strong>, um KILLER zu werden (Double zählt 2, Triple 3)</li>
        <li>💀 <strong>Als KILLER:</strong> Triff die Zahlen der anderen, um ihnen Treffer abzuziehen</li>
        <li>❌ <strong>Getroffen ohne genug Treffer</strong> = ausgeschieden</li>
        <li>👑 <strong>Wer übrig bleibt</strong>, gewinnt!</li>
      </RulesBox>
    </SetupLayout>
  );
}

export default KillerSetup;
