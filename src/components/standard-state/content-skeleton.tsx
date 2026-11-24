import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';

import { Skeleton } from './skeleton';

const ROWS = 4;

/**
 * The skeleton of Figma frame 5:4 (Mobile app - Standard state - Loading): a heading line,
 * a large block and four list rows. A screen whose content has another shape passes its own
 * skeleton, built from <Skeleton />, to <StandardState skeleton={...} />.
 */
export function ContentSkeleton() {
  return (
    <View style={styles.content}>
      <Skeleton width={200} height={24} />
      <Skeleton height={160} radius={Radius.large} />
      <View style={styles.rows}>
        {Array.from({ length: ROWS }, (_, i) => (
          <View key={i} style={styles.row}>
            <Skeleton width={48} height={48} radius={Radius.medium} />
            <View style={styles.lines}>
              <Skeleton height={16} />
              <Skeleton width={160} height={12} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.four,
  },
  rows: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  lines: {
    flex: 1,
    gap: Spacing.two,
  },
});
