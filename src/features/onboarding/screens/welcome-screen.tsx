import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { PrimaryCTA } from '@/components/ui/primary-cta';
import { brand } from '@/constants/brand';
import { content } from '@/constants/content';
import { colors, layout, shadow } from '@/constants/theme';

import { OnboardingScaffold } from '../components/onboarding-scaffold';
import { useFlow } from '../hooks/use-flow';

export default function WelcomeScreen() {
  const flow = useFlow('welcome');
  const { advance, goTo } = flow;
  return (
    <OnboardingScaffold flow={flow} ctaTitle={null} variant="accent">
      <View style={styles.root}>
        <View style={styles.grow} />
        <View style={styles.mark}>
          <Icon name="flag.fill" size={34} weight="semibold" color={colors.white} />
        </View>
        <Text style={styles.wordmark}>{brand.wordmark}</Text>
        <Text style={styles.tagline}>{content.welcome.tagline}</Text>
        <View style={styles.steps}>
          {content.welcome.steps.map((step) => (
            <View key={step.label} style={styles.step}>
              <Icon name={step.symbol} size={18} weight="semibold" color={colors.fairway} />
              <Text style={styles.stepLabel}>{step.label}</Text>
            </View>
          ))}
        </View>
        <View style={styles.grow} />
        <PrimaryCTA title={content.welcome.getStarted} onPress={advance} />
        <Pressable
          onPress={() => goTo('sign-in')}
          accessibilityRole="button"
          accessibilityLabel={`${content.welcome.signInPrompt}${content.welcome.signInAction}`}
          style={styles.signInWrap}
        >
          <Text style={styles.signIn}>
            {content.welcome.signInPrompt}
            <Text style={styles.signInBold}>{content.welcome.signInAction}</Text>
          </Text>
        </Pressable>
      </View>
    </OnboardingScaffold>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: layout.margin,
    paddingBottom: 12,
  },
  grow: {
    flex: 1,
  },
  mark: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: colors.fairway,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  wordmark: {
    marginTop: 22,
    fontSize: 20,
    fontWeight: '700',
    color: colors.fairway,
  },
  tagline: {
    marginTop: 8,
    fontSize: 40,
    lineHeight: 44,
    fontWeight: '800',
    letterSpacing: -1,
    color: colors.ink,
  },
  steps: {
    marginTop: 28,
    gap: 14,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepLabel: {
    fontSize: 17,
    color: colors.inkSoft,
  },
  signInWrap: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  signIn: {
    fontSize: 15,
    color: colors.secondaryText,
  },
  signInBold: {
    fontWeight: '700',
    color: colors.ink,
  },
});
