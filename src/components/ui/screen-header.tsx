import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon';
import { content } from '@/constants/content';
import { colors } from '@/constants/theme';

export function HeaderButton({
  symbol,
  label,
  onPress,
  tint = colors.ink,
  disabled = false,
}: {
  symbol: IconName;
  label: string;
  onPress: () => void;
  tint?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      <Icon name={symbol} size={17} weight="semibold" color={tint} />
    </Pressable>
  );
}

export function ScreenHeader({
  title,
  large = false,
  showBack = false,
  onBack,
  trailing,
}: {
  title: string;
  large?: boolean;
  showBack?: boolean;
  onBack?: () => void;
  trailing?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <View style={styles.row}>
        {showBack ? (
          <HeaderButton
            symbol="chevron.left"
            label={content.common.back}
            onPress={onBack ?? router.back}
          />
        ) : null}
        <Text
          style={[styles.title, large ? styles.titleLarge : null]}
          numberOfLines={1}
          accessibilityRole="header"
        >
          {title}
        </Text>
        <View style={styles.trailing}>{trailing}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 40,
  },
  title: {
    flex: 1,
    fontSize: 19,
    fontWeight: '700',
    color: colors.ink,
  },
  titleLarge: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  button: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  pressed: {
    opacity: 0.6,
  },
  disabled: {
    opacity: 0.4,
  },
});
