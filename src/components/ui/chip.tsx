import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { RadiusFull, Spacing } from '@/constants/theme';
import { touchSlop } from '@/constants/touch';
import { useTheme } from '@/hooks/use-theme';

export type ChipState = 'default' | 'selected' | 'error';

/**
 * Figma component "Chip" (10:2092 in the copy, 123:2874 in the company file): Body S/Medium,
 * padding 8 / 16, fully rounded. Default — 1 px color/border/default; Selected — charcoal
 * (color/bg/inverse) with white text; Error — 1 px color/danger/default.
 */
export function Chip({
  label,
  state,
  onPress,
}: {
  label: string;
  state: ChipState;
  onPress: () => void;
}) {
  const theme = useTheme();
  const selected = state === 'selected';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={label}
      testID={`chip ${label}`}
      hitSlop={CHIP_SLOP}
      style={({ pressed }) => [
        styles.chip,
        selected
          ? { backgroundColor: theme.backgroundInverse, borderColor: theme.backgroundInverse }
          : {
              backgroundColor: theme.background,
              borderColor: state === 'error' ? theme.danger : theme.border,
            },
        { opacity: pressed ? 0.85 : 1 },
      ]}>
      <ThemedText type="bodySMedium" themeColor={selected ? 'textOnInverse' : 'text'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export type ChipGroupProps<T extends string> = {
  choices: readonly { value: T; label: string }[];
  value: T | null;
  /** A tap on another chip moves the choice; a tap on the chosen one calls with null only if `clearable`. */
  onChange: (value: T | null) => void;
  /** Red borders on all chips of the group. */
  error?: boolean;
  /** Gender: a tap on the chosen chip empties the group. */
  clearable?: boolean;
  accessibilityLabel?: string;
};

/** A group of chips that wrap over several lines, one chosen at a time (gap 8). */
export function ChipGroup<T extends string>({
  choices,
  value,
  onChange,
  error,
  clearable,
  accessibilityLabel,
}: ChipGroupProps<T>) {
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {choices.map((c) => (
        <Chip
          key={c.value}
          label={c.label}
          state={value === c.value ? 'selected' : error ? 'error' : 'default'}
          onPress={() => onChange(value === c.value ? (clearable ? null : c.value) : c.value)}
        />
      ))}
    </View>
  );
}

/**
 * A chip is drawn 36 high with 8 between chips. Half of that gap on each side gives a 44 high
 * tap area (iOS's minimum) without two chips sharing a point; 48 would need a larger gap,
 * which the approved frames do not have.
 */
export const CHIP_HEIGHT = 36;
export const CHIP_SLOP = touchSlop(
  { height: CHIP_HEIGHT },
  { top: Spacing.two / 2, bottom: Spacing.two / 2, left: Spacing.two / 2, right: Spacing.two / 2 },
);

const styles = StyleSheet.create({
  chip: {
    borderWidth: 1,
    borderRadius: RadiusFull,
    paddingVertical: Spacing.two - 1,
    paddingHorizontal: Spacing.three - 1,
  },
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
