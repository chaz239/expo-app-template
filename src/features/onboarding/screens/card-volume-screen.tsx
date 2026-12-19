import { content } from '@/constants/content';

import { ChoiceStep } from '../components/choice-step';
import { useFlow } from '../hooks/use-flow';
import { useOnboarding } from '../store';

export default function CardVolumeScreen() {
  const flow = useFlow('card-volume');
  const selected = useOnboarding((state) => state.cardVolume);
  const set = useOnboarding((state) => state.set);
  return (
    <ChoiceStep
      flow={flow}
      title={content.volume.title}
      subtitle={content.volume.subtitle}
      options={content.volume.options}
      selected={selected}
      onSelect={(value) => set('cardVolume', value)}
    />
  );
}
