import { Image } from 'expo-image';
import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, RadiusFull, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const STAR = require('@/assets/images/icons/home/star.svg');
const STAR_EMPTY = require('@/assets/images/icons/home/star-empty.svg');

/**
 * A review on the home screen (T-01-10, part 4; F-06 BR-10): 1 to 5 stars, the text if any, the
 * author's first name only. The fields are not final: they come with the Result of T-06-04.
 */
export type HomeReview = { stars: number; text: string | null; firstName: string };

const CARD_WIDTH = 300;
const CARD_HEIGHT = 160;
const CARD_GAP = Spacing.twoHalf;
const STAR_SIZE = 16;
const TEXT_LINES = 4;

/** The row of review cards with dots under it (Figma "Reviews" and "Dots" on Home). */
export function ReviewsCarousel({ reviews }: { reviews: HomeReview[] }) {
  const theme = useTheme();
  const [index, setIndex] = useState(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (CARD_WIDTH + CARD_GAP));
    setIndex(Math.min(Math.max(i, 0), reviews.length - 1));
  };

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={CARD_WIDTH + CARD_GAP}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.row}>
        {reviews.map((review, i) => (
          <View
            key={i}
            style={[styles.card, { borderColor: theme.border, backgroundColor: theme.background }]}>
            <View style={styles.stars} accessible accessibilityLabel={`${review.stars} of 5 stars`}>
              {Array.from({ length: 5 }, (_, s) => (
                <Image key={s} source={s < review.stars ? STAR : STAR_EMPTY} style={styles.star} />
              ))}
            </View>
            {review.text ? (
              <ThemedText type="bodySRegular" numberOfLines={TEXT_LINES}>
                {review.text}
              </ThemedText>
            ) : null}
            <ThemedText type="captionMedium" themeColor="textSecondary">
              {review.firstName}
            </ThemedText>
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {reviews.map((_, i) => (
          <View
            key={i}
            style={
              i === index
                ? [styles.dot, styles.dotActive, { backgroundColor: theme.backgroundInverse }]
                : [styles.dot, styles.dotIdle, { backgroundColor: theme.textTertiary }]
            }
          />
        ))}
      </View>
    </View>
  );
}

const DOT = 8;

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.three,
  },
  row: {
    gap: CARD_GAP,
    paddingRight: Spacing.three,
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    padding: Spacing.three,
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.medium,
    overflow: 'hidden',
  },
  stars: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  star: {
    width: STAR_SIZE,
    height: STAR_SIZE,
  },
  dots: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  dot: {
    height: DOT,
    borderRadius: RadiusFull,
  },
  dotActive: {
    width: 24,
  },
  dotIdle: {
    width: DOT,
    opacity: 0.35,
  },
});
