import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon';
import { colors } from '@/constants/theme';

export type BadgeTone = 'neutral' | 'good' | 'warning' | 'danger' | 'info';

const tones: Record<BadgeTone, { fill: string; ink: string }> = {
  neutral: { fill: colors.surfaceMuted, ink: colors.inkSoft },
  good: { fill: colors.fairwaySoft, ink: colors.fairway },
  warning: { fill: colors.warningSoft, ink: colors.warning },
  danger: { fill: colors.dangerSoft, ink: colors.danger },
  info: { fill: colors.accentSoft, ink: colors.accent },
};

export function Badge({
  label,
  tone = 'neutral',
  symbol,
}: {
  label: string;
  tone?: BadgeTone;
  symbol?: IconName;
}) {
  const palette = tones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.fill }]}>
      {symbol ? <Icon name={symbol} size={11} weight="bold" color={palette.ink} /> : null}
      <Text style={[styles.label, { color: palette.ink }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
});
