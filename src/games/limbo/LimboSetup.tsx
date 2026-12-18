import { useState } from 'react';
import SetupLayout, { Choice, Rules } from '../../components/SetupLayout';
import { SetupProps } from '../registry';
import { MISS_POINTS } from './logic';
import Motif from '../Motif';
import { useT } from '../../hooks/useT';

const options = (values: number[]) => values.map((value) => ({ value, label: `${value}` }));

function LimboSetup({ onStart, onBack }: SetupProps<'limbo'>) {
  const [startLimit, setStartLimit] = useState(120);
  const [lives, setLives] = useState(3);
  const t = useT();

  return (
    <SetupLayout
      game="limbo"
      title="Limbo"
      motif={<Motif game="limbo" />}
      onStart={() => onStart({ startLimit, lives })}
      onBack={onBack}
    >
      <Choice label={t('Startlimit', 'Start limit')} value={startLimit} onChange={setStartLimit} options={options([60, 80, 100, 120, 150])} />
      <Choice label={t('Leben pro Spieler', 'Lives per player')} value={lives} onChange={setLives} options={options([1, 2, 3, 4, 5])} />
      <Rules>
        <li>
          {t(
            'Bleib mit drei Darts unter der Latte. Deine Summe ist das neue Limit.',
            'Stay under the bar with three darts. Your total becomes the new limit.'
          )}
        </li>
        <li>
          {t(
            `Daneben zählt ${MISS_POINTS} Punkte, absichtlich vorbei lohnt sich also nicht.`,
            `A miss counts ${MISS_POINTS} points, so missing on purpose doesn't pay.`
          )}
        </li>
        <li>
          {t(
            `Wer das Limit erreicht oder darüber ist, verliert ein Leben. Dann gilt wieder ${startLimit}.`,
            `Reaching or going over the limit costs a life. Then it's back to ${startLimit}.`
          )}
        </li>
        <li>{t('Wer übrig bleibt, gewinnt.', 'The last one standing wins.')}</li>
      </Rules>
    </SetupLayout>
  );
}

export default LimboSetup;
