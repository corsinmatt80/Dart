import { useState } from 'react';
import SetupLayout, { Choice } from '../../components/SetupLayout';
import { SetupProps } from '../registry';
import { InMode, OutMode } from './logic';
import Motif from '../Motif';

function Darts501Setup({ onStart, onBack }: SetupProps<'darts501'>) {
  const [startScore, setStartScore] = useState(501);
  const [inMode, setInMode] = useState<InMode>('straight');
  const [outMode, setOutMode] = useState<OutMode>('double');

  return (
    <SetupLayout
      game="darts501"
      title={`${startScore}`}
      motif={<Motif game="darts501" />}
      onStart={() => onStart({ startScore, inMode, outMode })}
      onBack={onBack}
    >
      <Choice
        label="Startwert"
        value={startScore}
        onChange={setStartScore}
        options={[301, 501, 701].map((value) => ({ value, label: `${value}` }))}
      />
      <Choice
        label="Einstieg"
        value={inMode}
        onChange={setInMode}
        options={[
          { value: 'straight', label: 'Straight In', hint: 'Jeder Dart zählt sofort.' },
          { value: 'double', label: 'Double In', hint: 'Erst ab dem ersten Double wird gezählt.' },
        ]}
      />
      <Choice
        label="Finish"
        value={outMode}
        onChange={setOutMode}
        options={[
          { value: 'straight', label: 'Straight', hint: 'Der letzte Dart darf irgendwo stecken.' },
          { value: 'double', label: 'Double', hint: 'Der letzte Dart muss ein Double oder Bull 50 sein.' },
          { value: 'master', label: 'Master', hint: 'Der letzte Dart muss ein Double oder Triple sein.' },
        ]}
      />
    </SetupLayout>
  );
}

export default Darts501Setup;
