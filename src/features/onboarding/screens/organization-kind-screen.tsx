import { content } from '@/constants/content';

import { ChoiceStep } from '../components/choice-step';
import { useFlow } from '../hooks/use-flow';
import { useOnboarding } from '../store';

export default function OrganizationKindScreen() {
  const flow = useFlow('organization-kind');
  const selected = useOnboarding((state) => state.organizationKind);
  const set = useOnboarding((state) => state.set);
  return (
    <ChoiceStep
      flow={flow}
      title={content.organizationKind.title}
      subtitle={content.organizationKind.subtitle}
      options={content.organizationKind.options}
      selected={selected}
      onSelect={(value) => set('organizationKind', value)}
    />
  );
}
