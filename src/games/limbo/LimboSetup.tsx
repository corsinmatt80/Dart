import { useState } from 'react';
import SetupLayout, { Choice, Rules } from '../../components/SetupLayout';
import { SetupProps } from '../registry';
import { MISS_POINTS } from './logic';
import Motif from '../Motif';

const options = (values: number[]) => values.map((value) => ({ value, label: `${value}` }));

function LimboSetup({ onStart, onBack }: SetupProps<'limbo'>) {
  const [startLimit, setStartLimit] = useState(120);
  const [lives, setLives] = useState(3);

  return (
    <SetupLayout
      game="limbo"
      title="Limbo"
      motif={<Motif game="limbo" />}
      onStart={() => onStart({ startLimit, lives })}
      onBack={onBack}
    >
      <Choice label="Startlimit" value={startLimit} onChange={setStartLimit} options={options([60, 80, 100, 120, 150])} />
      <Choice label="Leben pro Spieler" value={lives} onChange={setLives} options={options([1, 2, 3, 4, 5])} />
      <Rules>
        <li>Bleib mit drei Darts unter der Latte. Deine Summe ist das neue Limit.</li>
        <li>Daneben zählt {MISS_POINTS} Punkte, absichtlich vorbei lohnt sich also nicht.</li>
        <li>Wer das Limit erreicht oder darüber ist, verliert ein Leben. Dann gilt wieder {startLimit}.</li>
        <li>Wer übrig bleibt, gewinnt.</li>
      </Rules>
    </SetupLayout>
  );
}

export default LimboSetup;
