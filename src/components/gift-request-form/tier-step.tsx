import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GiftingTier } from '@/lib/api/gift-requests';
import { TIER_CHOICES } from '@/lib/gift-request-form';

import type { StepProps } from './steps';

type CardState = 'default' | 'selected' | 'error';

/**
 * Figma component "Tier card" (138:5581): a round radio mark on the left; the name (Body/Semi Bold)
 * and the budget (Body S, secondary) on the top line; the description under them. Default — 1 px
 * color/border/default; Selected — 2 px charcoal and a filled mark; Error — 1 px color/danger.
 */
function TierCard({
  name,
  description,
  budget,
  state,
  onPress,
}: {
  name: string;
  description: string;
  budget: string;
  state: CardState;
  onPress: () => void;
}) {
  const theme = useTheme();
  const selected = state === 'selected';
  const markColor = state === 'error' ? theme.danger : selected ? theme.backgroundInverse : theme.textTertiary;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected, checked: selected }}
      accessibilityLabel={`${name}, ${budget}. ${description}`}
      testID={`tier ${name}`}
      style={({ pressed }) => [
        styles.card,
        {
          borderColor: state === 'error' ? theme.danger : selected ? theme.backgroundInverse : theme.border,
          backgroundColor: theme.background,
        },
        // 2 px when selected, with 1 px less padding, so the text does not move.
        selected ? styles.cardSelected : null,
        pressed && !selected ? { backgroundColor: theme.backgroundSubtle } : null,
      ]}>
      <View style={[styles.mark, { borderColor: markColor }, selected ? { backgroundColor: markColor } : null]}>
        {selected ? <View style={[styles.dot, { backgroundColor: theme.background }]} /> : null}
      </View>
      <View style={styles.texts}>
        <View style={styles.topLine}>
          <ThemedText type="bodySemiBold" style={styles.name}>
            {name}
          </ThemedText>
          <ThemedText type="bodySRegular" themeColor="textSecondary">
            {budget}
          </ThemedText>
        </View>
        <ThemedText type="bodySRegular" themeColor="textSecondary">
          {description}
        </ThemedText>
      </View>
    </Pressable>
  );
}

/**
 * Step 5, "Gifting tier" (T-02-11; Figma 138:5582, 138:5625, 138:5669): Classic, Signature and
 * Prestige as stacked cards, 12 apart. One tier only is ever selected; with none, "Next" marks the
 * three cards red and shows "Choose a gifting tier." under them. No call is made on this step.
 */
export function TierStep({ answers, update, errors }: StepProps) {
  const error = errors.tier;
  const stateOf = (tier: GiftingTier): CardState =>
    answers.tier === tier ? 'selected' : error ? 'error' : 'default';

  return (
    <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel="Gifting tier">
      {TIER_CHOICES.map((t) => (
        <TierCard
          key={t.value}
          name={t.name}
          description={t.description}
          budget={t.budget}
          state={stateOf(t.value)}
          onPress={() => update({ tier: t.value })}
        />
      ))}
      {error ? (
        <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const MARK = 20;

const styles = StyleSheet.create({
  list: {
    gap: Spacing.twoHalf,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.twoHalf,
    padding: Spacing.three,
    borderWidth: 1,
    borderRadius: Radius.medium,
  },
  cardSelected: {
    borderWidth: 2,
    padding: Spacing.three - 1,
  },
  mark: {
    width: MARK,
    height: MARK,
    marginTop: (24 - MARK) / 2,
    borderRadius: MARK / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  texts: {
    flex: 1,
    gap: Spacing.one,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  name: {
    flexShrink: 1,
  },
});
