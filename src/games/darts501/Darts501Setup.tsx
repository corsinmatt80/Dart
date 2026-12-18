import { useState } from 'react';
import SetupLayout, { Choice } from '../../components/SetupLayout';
import { SetupProps } from '../registry';
import { InMode, OutMode } from './logic';
import Motif from '../Motif';
import { useT } from '../../hooks/useT';

function Darts501Setup({ onStart, onBack }: SetupProps<'darts501'>) {
  const [startScore, setStartScore] = useState(501);
  const [inMode, setInMode] = useState<InMode>('straight');
  const [outMode, setOutMode] = useState<OutMode>('double');
  const t = useT();

  return (
    <SetupLayout
      game="darts501"
      title={`${startScore}`}
      motif={<Motif game="darts501" />}
      onStart={() => onStart({ startScore, inMode, outMode })}
      onBack={onBack}
    >
      <Choice
        label={t('Startwert', 'Start score')}
        value={startScore}
        onChange={setStartScore}
        options={[301, 501, 701].map((value) => ({ value, label: `${value}` }))}
      />
      <Choice
        label={t('Einstieg', 'Start')}
        value={inMode}
        onChange={setInMode}
        options={[
          { value: 'straight', label: 'Straight In', hint: t('Jeder Dart zählt sofort.', 'Every dart counts right away.') },
          { value: 'double', label: 'Double In', hint: t('Erst ab dem ersten Double wird gezählt.', 'Scoring starts with the first double.') },
        ]}
      />
      <Choice
        label="Finish"
        value={outMode}
        onChange={setOutMode}
        options={[
          { value: 'straight', label: 'Straight', hint: t('Der letzte Dart darf irgendwo stecken.', 'The last dart can land anywhere.') },
          { value: 'double', label: 'Double', hint: t('Der letzte Dart muss ein Double oder Bull 50 sein.', 'The last dart must be a double or Bull 50.') },
          { value: 'master', label: 'Master', hint: t('Der letzte Dart muss ein Double oder Triple sein.', 'The last dart must be a double or triple.') },
        ]}
      />
    </SetupLayout>
  );
}

export default Darts501Setup;
