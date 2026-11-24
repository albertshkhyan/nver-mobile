import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Skeleton } from '@/components/standard-state';
import { Radius, Spacing } from '@/constants/theme';

const FIELDS = 3;
/** The content area of the standard state already has padding 16; the frames start 56 from the top. */
const FRAME_PADDING_TOP = 56;

/**
 * The standard loading state (T-01-08) in the shape of an account screen: a title, the fields
 * and the button, using the sizes of the Figma frames.
 */
export function FormSkeleton() {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.content,
        { paddingTop: Math.max(FRAME_PADDING_TOP, insets.top + Spacing.two) - Spacing.three },
      ]}>
      <Skeleton width={200} height={32} />
      {Array.from({ length: FIELDS }, (_, i) => (
        <View key={i} style={styles.field}>
          <Skeleton width={80} height={20} />
          <Skeleton height={48} radius={Radius.medium} />
        </View>
      ))}
      <Skeleton height={48} radius={Radius.medium} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.five,
  },
  field: {
    gap: Spacing.two,
  },
  button: {
    marginTop: Spacing.three,
  },
});
