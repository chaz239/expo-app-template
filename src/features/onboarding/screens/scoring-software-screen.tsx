import { content } from '@/constants/content';

import { ChoiceStep } from '../components/choice-step';
import { useFlow } from '../hooks/use-flow';
import { useOnboarding } from '../store';

export default function ScoringSoftwareScreen() {
  const flow = useFlow('scoring-software');
  const selected = useOnboarding((state) => state.scoringSoftware);
  const set = useOnboarding((state) => state.set);
  return (
    <ChoiceStep
      flow={flow}
      title={content.software.title}
      subtitle={content.software.subtitle}
      options={content.software.options}
      selected={selected}
      onSelect={(value) => set('scoringSoftware', value)}
    />
  );
}
