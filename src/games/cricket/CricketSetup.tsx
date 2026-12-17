import SetupLayout, { Rules } from '../../components/SetupLayout';
import { SetupProps } from '../registry';
import Motif from '../Motif';

function CricketSetup({ onStart, onBack }: SetupProps<'cricket'>) {
  return (
    <SetupLayout
      game="cricket"
      title="Cricket"
      motif={<Motif game="cricket" />}
      onStart={() => onStart({})}
      onBack={onBack}
    >
      <p className="text-lg font-bold">Cut Throat: Punkte sind schlecht. Wer am wenigsten hat, gewinnt.</p>
      <Rules>
        <li>Es zählen nur 15 bis 20 und Bull.</li>
        <li>Drei Treffer schliessen eine Zahl. Double zählt zwei, Triple drei.</li>
        <li>Weitere Treffer geben allen Punkte, die die Zahl noch offen haben.</li>
        <li>Wer alles geschlossen und am wenigsten Punkte hat, gewinnt.</li>
      </Rules>
    </SetupLayout>
  );
}

export default CricketSetup;
