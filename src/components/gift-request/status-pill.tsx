import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { RadiusFull, Spacing, StatusColors } from '@/constants/theme';
import type { GiftRequestStatus } from '@/lib/api/gift-requests';
import { StatusLabel } from '@/lib/gift-request-format';

/**
 * The status of a gift request as a pill in the colour of its status (F-02 BR-16).
 * small: the row of "My Gift Requests" and the home screen (Caption/Medium).
 * medium: section 1 of the request details (Body S, 28 high — T-05-07).
 */
export function StatusPill({ status, size = 'small' }: { status: GiftRequestStatus; size?: 'small' | 'medium' }) {
  const medium = size === 'medium';
  return (
    <View
      style={[styles.pill, medium ? styles.medium : styles.small, { backgroundColor: StatusColors[status] }]}
      testID="status pill">
      <ThemedText type={medium ? 'bodySRegular' : 'captionMedium'}>
        {StatusLabel[status]}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderRadius: RadiusFull,
  },
  small: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  medium: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.twoHalf,
    paddingVertical: Spacing.one,
  },
});
