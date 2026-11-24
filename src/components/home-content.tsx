import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GiftRequestRow } from '@/components/gift-request-row';
import { ReviewsCarousel, type HomeReview } from '@/components/reviews-carousel';
import { Skeleton } from '@/components/standard-state';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Radius, Spacing } from '@/constants/theme';
import { TextTapSlopBodyS } from '@/constants/touch';
import { useTheme } from '@/hooks/use-theme';
import type { GiftRequestItem } from '@/lib/api/gift-requests';

export const ROWS_ON_HOME = 3;

export type HomeData = { name: string; running: GiftRequestItem[]; reviews: HomeReview[] };

/** The four parts of the home screen (T-01-10; Figma 73:106 and its states). */
export function HomeContent({ data }: { data: HomeData }) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const rows = data.running.slice(0, ROWS_ON_HOME);

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(FRAME_PADDING_TOP, insets.top + Spacing.two) },
      ]}>
      {/* Part 1 and 2: the greeting and "New gift request" */}
      <View style={[styles.block, styles.greeting]}>
        <ThemedText type="headingL" accessibilityRole="header" numberOfLines={1}>
          {`Hello, ${data.name}`}
        </ThemedText>
        <Button label="New gift request" onPress={() => router.push('/new-request')} />
      </View>

      {/* Part 3: the running gift requests */}
      <View style={[styles.block, styles.section]}>
        <View style={styles.heading}>
          <ThemedText type="headingS">Your gift requests</ThemedText>
          {data.running.length > ROWS_ON_HOME ? (
            <Pressable
              onPress={() => router.navigate('/gift-requests')}
              accessibilityRole="link"
              hitSlop={TextTapSlopBodyS}>
              <ThemedText type="bodySMedium" themeColor="accent">
                See all
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
        {rows.length ? (
          <View style={styles.rows}>
            {rows.map((item) => (
              <GiftRequestRow
                key={item.id}
                item={item}
                onPress={() => router.push({ pathname: '/request/[id]', params: { id: item.id } })}
              />
            ))}
          </View>
        ) : (
          <View style={[styles.empty, { borderColor: theme.border }]}>
            <ThemedText type="bodyRegular" themeColor="textSecondary" style={styles.center}>
              You have no gift requests in progress.
            </ThemedText>
          </View>
        )}
      </View>

      {/* Part 4: the reviews — not shown at all when there is none */}
      {data.reviews.length ? (
        <View style={styles.section}>
          <ThemedText type="headingS">What our customers say</ThemedText>
          <ReviewsCarousel reviews={data.reviews} />
        </View>
      ) : null}
    </ScrollView>
  );
}

/** The standard loading state in the shape of the home screen (T-01-08). */
export function HomeSkeleton() {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.skeleton,
        { paddingTop: Math.max(FRAME_PADDING_TOP, insets.top + Spacing.two) - Spacing.three },
      ]}>
      <Skeleton width={200} height={40} />
      <Skeleton height={48} radius={Radius.medium} />
      <Skeleton width={180} height={28} />
      {Array.from({ length: ROWS_ON_HOME }, (_, i) => (
        <Skeleton key={i} height={80} radius={Radius.medium} />
      ))}
    </View>
  );
}

/** Figma Home: content padding 56 top, 16 left, 24 bottom; parts 32 apart; the empty box is as tall as three rows. */
const FRAME_PADDING_TOP = 56;
const EMPTY_HEIGHT = 3 * 80 + 2 * Spacing.two;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    gap: Spacing.five,
    paddingLeft: Spacing.three,
    paddingBottom: Spacing.four,
  },
  block: {
    marginRight: Spacing.three,
  },
  greeting: {
    gap: Spacing.four,
  },
  section: {
    gap: Spacing.three,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rows: {
    gap: Spacing.two,
  },
  empty: {
    height: EMPTY_HEIGHT,
    borderWidth: 1,
    borderRadius: Radius.medium,
    padding: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    textAlign: 'center',
  },
  skeleton: {
    gap: Spacing.four,
  },
});
