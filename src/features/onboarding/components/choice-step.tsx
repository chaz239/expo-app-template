import { ScrollView, StyleSheet } from 'react-native';

import { GlassGroup } from '@/components/ui/glass';
import type { IconName } from '@/components/ui/icon';
import { SelectionRow } from '@/components/ui/selection-row';
import { TitleBlock } from '@/components/ui/title-block';
import { layout } from '@/constants/theme';

import type { OnboardingFlow } from '../hooks/use-flow';
import { OnboardingScaffold } from './onboarding-scaffold';

export function ChoiceStep<T extends string>({
  flow,
  title,
  subtitle,
  options,
  selected,
  onSelect,
}: {
  flow: OnboardingFlow;
  title: string;
  subtitle: string;
  options: readonly { id: T; label: string; caption?: string; symbol: IconName }[];
  selected: T | undefined;
  onSelect: (value: T) => void;
}) {
  return (
    <OnboardingScaffold flow={flow} ctaTitle={null}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TitleBlock title={title} subtitle={subtitle} />
        <GlassGroup spacing={11} style={styles.group}>
          {options.map((option) => (
            <SelectionRow
              key={option.id}
              title={option.label}
              caption={option.caption}
              symbol={option.symbol}
              showRadio
              selected={selected === option.id}
              onPress={() => flow.selectAndAdvance(() => onSelect(option.id))}
            />
          ))}
        </GlassGroup>
      </ScrollView>
    </OnboardingScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 40,
    gap: 28,
  },
  group: {
    paddingHorizontal: layout.margin,
  },
});
