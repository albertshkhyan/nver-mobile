import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { RadiusFull, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { STEP_COUNT } from '@/lib/gift-request-form';

const CLOSE_ICON = require('@/assets/images/icons/close.svg');

/**
 * Figma component "Form header" (Step=1…6): "×" on the left (leaves the form), "Step n of 6" on
 * the right (Body S/Medium, color/text/secondary), and under them a progress bar in six parts,
 * 4 high with gaps of 8 — the parts up to this step charcoal, the rest color/border/default.
 */
export function FormHeader({ step, onClose }: { step: number; onClose: () => void }) {
  const theme = useTheme();

  return (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          testID="form close"
          hitSlop={Spacing.three}>
          <Image source={CLOSE_ICON} style={styles.icon} contentFit="contain" />
        </Pressable>
        <ThemedText type="bodySMedium" themeColor="textSecondary">
          {`Step ${step} of ${STEP_COUNT}`}
        </ThemedText>
      </View>
      <View
        style={styles.progress}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 1, max: STEP_COUNT, now: step }}>
        {Array.from({ length: STEP_COUNT }, (_, i) => (
          <View
            key={i}
            style={[styles.part, { backgroundColor: i < step ? theme.backgroundInverse : theme.border }]}
          />
        ))}
      </View>
    </View>
  );
}

const ICON_SIZE = 24;
const PART_HEIGHT = 4;

const styles = StyleSheet.create({
  header: {
    gap: Spacing.three,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  progress: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  part: {
    flex: 1,
    height: PART_HEIGHT,
    borderRadius: RadiusFull,
  },
});
