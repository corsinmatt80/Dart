import SetupLayout, { Rules } from '../../components/SetupLayout';
import { SetupProps } from '../registry';
import Motif from '../Motif';
import { useT } from '../../hooks/useT';

function KillerSetup({ onStart, onBack }: SetupProps<'killer'>) {
  const t = useT();
  return (
    <SetupLayout
      game="killer"
      title="Killer"
      motif={<Motif game="killer" />}
      onStart={() => onStart({})}
      onBack={onBack}
    >
      <Rules>
        <li>{t('Jeder bekommt eine zufällige Zahl von 1 bis 20.', 'Everyone gets a random number from 1 to 20.')}</li>
        <li>
          {t(
            'Triff deine Zahl dreimal, dann bist du Killer. Double zählt zwei, Triple drei Treffer.',
            'Hit your number three times to become a killer. A double counts two hits, a triple three.'
          )}
        </li>
        <li>
          {t(
            'Als Killer nimmst du den anderen Treffer weg, indem du ihre Zahl triffst.',
            "As a killer, you take hits away from the others by hitting their number."
          )}
        </li>
        <li>{t('Wer getroffen wird und nicht genug Treffer hat, ist raus.', "Whoever gets hit without enough hits left is out.")}</li>
        <li>{t('Wer übrig bleibt, gewinnt.', 'The last one standing wins.')}</li>
      </Rules>
    </SetupLayout>
  );
}

export default KillerSetup;
