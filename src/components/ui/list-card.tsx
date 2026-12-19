import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon';
import { colors, layout, shadow } from '@/constants/theme';

export function ListCard({
  title,
  subtitle,
  symbol,
  symbolTint = colors.fairway,
  trailing,
  footer,
  onPress,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string;
  symbol?: IconName;
  symbolTint?: string;
  trailing?: ReactNode;
  footer?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const body = (
    <>
      <View style={styles.row}>
        {symbol ? (
          <View style={styles.iconWrap}>
            <Icon name={symbol} size={17} weight="semibold" color={symbolTint} />
          </View>
        ) : null}
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {trailing}
        {onPress ? (
          <Icon name="chevron.right" size={13} weight="semibold" color={colors.disabledFill} />
        ) : null}
      </View>
      {footer}
    </>
  );
  const label = accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title);
  if (!onPress) {
    return (
      <View style={styles.card} accessible accessibilityLabel={label}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: layout.cardRadius,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardStroke,
    padding: 14,
    gap: 10,
    ...shadow.soft,
  },
  pressed: {
    opacity: 0.7,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  text: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
  },
  subtitle: {
    fontSize: 13,
    color: colors.secondaryText,
  },
});
