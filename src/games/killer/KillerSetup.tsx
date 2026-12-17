import SetupLayout, { Rules } from '../../components/SetupLayout';
import { SetupProps } from '../registry';
import Motif from '../Motif';

function KillerSetup({ onStart, onBack }: SetupProps<'killer'>) {
  return (
    <SetupLayout
      game="killer"
      title="Killer"
      motif={<Motif game="killer" />}
      onStart={() => onStart({})}
      onBack={onBack}
    >
      <Rules>
        <li>Jeder bekommt eine zufällige Zahl von 1 bis 20.</li>
        <li>Triff deine Zahl dreimal, dann bist du Killer. Double zählt zwei, Triple drei Treffer.</li>
        <li>Als Killer nimmst du den anderen Treffer weg, indem du ihre Zahl triffst.</li>
        <li>Wer getroffen wird und nicht genug Treffer hat, ist raus.</li>
        <li>Wer übrig bleibt, gewinnt.</li>
      </Rules>
    </SetupLayout>
  );
}

export default KillerSetup;
