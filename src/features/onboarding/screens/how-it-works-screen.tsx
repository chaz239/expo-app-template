import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { TitleBlock } from '@/components/ui/title-block';
import { content } from '@/constants/content';
import { colors, layout } from '@/constants/theme';

import { OnboardingScaffold } from '../components/onboarding-scaffold';
import { useFlow } from '../hooks/use-flow';

export default function HowItWorksScreen() {
  const flow = useFlow('how-it-works');
  return (
    <OnboardingScaffold flow={flow} ctaTitle={content.howItWorks.cta}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TitleBlock title={content.howItWorks.title} subtitle={content.howItWorks.subtitle} />
        <View style={styles.steps}>
          {content.howItWorks.steps.map((step, index) => (
            <View key={step.title} style={styles.step}>
              <View style={styles.iconWrap}>
                <Icon name={step.symbol} size={20} weight="semibold" color={colors.fairway} />
              </View>
              <View style={styles.stepText}>
                <Text style={styles.stepTitle}>{`${index + 1}. ${step.title}`}</Text>
                <Text style={styles.stepBody}>{step.body}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </OnboardingScaffold>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
    gap: 30,
  },
  steps: {
    paddingHorizontal: layout.margin,
    gap: 22,
  },
  step: {
    flexDirection: 'row',
    gap: 14,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.fairwaySoft,
  },
  stepText: {
    flex: 1,
    gap: 4,
  },
  stepTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.ink,
  },
  stepBody: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.secondaryText,
  },
});
