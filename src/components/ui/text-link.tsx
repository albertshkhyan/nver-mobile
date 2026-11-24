import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { TextTapSlopBodyS } from '@/constants/touch';

export type TextLinkProps = {
  label: string;
  onPress: () => void;
  /** Plain text before the tap, as in "Already have an account? Log in". */
  lead?: string;
};

/** A tap in Body S/Medium, color/accent, optionally after a Body S/Regular secondary line. */
export function TextLink({ label, onPress, lead }: TextLinkProps) {
  const link = (
    <Pressable onPress={onPress} accessibilityRole="link" hitSlop={TextTapSlopBodyS}>
      <ThemedText type="bodySMedium" themeColor="accent">
        {label}
      </ThemedText>
    </Pressable>
  );

  if (!lead) return link;

  return (
    <View style={styles.row}>
      <ThemedText type="bodySRegular" themeColor="textSecondary">
        {lead}
      </ThemedText>
      {link}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
