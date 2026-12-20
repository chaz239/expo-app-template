import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';

const SEGMENT_SLOP = { top: 3, bottom: 3 };

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.track} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            hitSlop={SEGMENT_SLOP}
            style={[styles.segment, selected ? styles.selected : null]}
          >
            <Text style={[styles.label, selected ? styles.labelSelected : null]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: 10,
    padding: 3,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    backgroundColor: colors.white,
    boxShadow: `0px 1px 4px ${colors.hairline}`,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  labelSelected: {
    color: colors.ink,
  },
});
