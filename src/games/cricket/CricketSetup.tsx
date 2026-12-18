import SetupLayout, { Rules } from '../../components/SetupLayout';
import { SetupProps } from '../registry';
import Motif from '../Motif';
import { useT } from '../../hooks/useT';

function CricketSetup({ onStart, onBack }: SetupProps<'cricket'>) {
  const t = useT();
  return (
    <SetupLayout
      game="cricket"
      title="Cricket"
      motif={<Motif game="cricket" />}
      onStart={() => onStart({})}
      onBack={onBack}
    >
      <p className="text-lg font-bold">
        {t(
          'Cut Throat: Punkte sind schlecht. Wer am wenigsten hat, gewinnt.',
          'Cut Throat: points are bad. Whoever has the fewest wins.'
        )}
      </p>
      <Rules>
        <li>{t('Es zählen nur 15 bis 20 und Bull.', 'Only 15 to 20 and Bull count.')}</li>
        <li>{t('Drei Treffer schliessen eine Zahl. Double zählt zwei, Triple drei.', 'Three hits close a number. A double counts two, a triple three.')}</li>
        <li>{t('Weitere Treffer geben allen Punkte, die die Zahl noch offen haben.', 'Further hits give points to everyone who still has the number open.')}</li>
        <li>{t('Wer alles geschlossen und am wenigsten Punkte hat, gewinnt.', 'Whoever has closed everything and has the fewest points wins.')}</li>
      </Rules>
    </SetupLayout>
  );
}

export default CricketSetup;
