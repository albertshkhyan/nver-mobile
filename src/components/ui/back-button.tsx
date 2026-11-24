import { Image } from 'expo-image';
import { Pressable, StyleSheet } from 'react-native';

import { Spacing } from '@/constants/theme';

const BACK_ICON = require('@/assets/images/icons/back.svg');
const ICON_SIZE = 24;

/** The arrow back of the Figma frames ("Back", 24 × 24), exported from Figma as SVG. */
export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={Spacing.three}
      style={styles.button}>
      <Image source={BACK_ICON} style={styles.icon} contentFit="contain" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
});
