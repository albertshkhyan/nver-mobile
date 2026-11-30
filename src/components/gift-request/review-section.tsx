import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextArea } from '@/components/ui/text-area';
import { Radius, RadiusFull, ReviewStateColors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Review } from '@/lib/api/gift-requests';

const STAR_EMPTY = require('@/assets/images/icons/review/star-empty-large.svg');
const STAR_ERROR = require('@/assets/images/icons/review/star-error-large.svg');
const STAR_FILLED = require('@/assets/images/icons/review/star-filled-large.svg');
const STAR_FILLED_SMALL = require('@/assets/images/icons/review/star-filled-small.svg');
const STAR_EMPTY_SMALL = require('@/assets/images/icons/review/star-empty-small.svg');

export const REVIEW_MAX_LENGTH = 500;

export const ReviewText = {
  title: 'Your review',
  label: 'What you thought (optional)',
  send: 'Send review',
  noRating: 'Choose a rating.',
  waiting: 'Waiting for approval',
  approved: 'Approved',
  rejected: 'Rejected',
  waitingNote: 'Other customers will see it once it is approved.',
} as const;

const STATE_LABEL: Record<Review['state'], string> = {
  waiting: ReviewText.waiting,
  approved: ReviewText.approved,
  rejected: ReviewText.rejected,
};

/**
 * Section 7 of the request details, "Your review" (T-06-06; Figma component 192:3779, frames
 * 192:4557, 192:4779, 192:5001, 192:5223, 192:5445, 192:5667). Shown once the gift request is
 * Completed. With no review yet: the form — five stars (required), the optional text of up to 500
 * characters and "Send review". With a review: read only, its state pill, its stars and its text;
 * nothing offers to edit, delete or replace it, also after a rejection (F-06 BR-3, BR-4).
 */
export function ReviewSection({
  review,
  onSend,
}: {
  review: Review | null;
  /** Sends the review; the screen shows its loading and error states. */
  onSend: (stars: number, text: string | null) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.section} testID="section review">
      <ThemedText type="headingS" accessibilityRole="header">
        {ReviewText.title}
      </ThemedText>
      <View style={[styles.box, { borderColor: theme.border, backgroundColor: theme.background }]}>
        {review ? <SentReview review={review} /> : <ReviewForm onSend={onSend} />}
      </View>
    </View>
  );
}

function ReviewForm({ onSend }: { onSend: (stars: number, text: string | null) => void }) {
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [noRating, setNoRating] = useState(false);

  const choose = (n: number) => {
    // A chosen star can be changed before sending, and choosing one takes the red outline and
    // "Choose a rating." away (neither is decided on the card — raised with the PM).
    setStars(n);
    setNoRating(false);
  };

  const send = () => {
    if (stars === 0) {
      setNoRating(true);
      return;
    }
    // An empty text, or one of spaces only, is no text (T-06-03).
    onSend(stars, text.trim() === '' ? null : text.trim());
  };

  return (
    <>
      <View style={styles.rating}>
        <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              onPress={() => choose(n)}
              accessibilityRole="radio"
              accessibilityLabel={`${n} ${n === 1 ? 'star' : 'stars'}`}
              accessibilityState={{ checked: stars === n }}
              hitSlop={Spacing.one}
              testID={`star ${n}`}>
              <Image
                source={n <= stars ? STAR_FILLED : noRating ? STAR_ERROR : STAR_EMPTY}
                style={styles.starLarge}
              />
            </Pressable>
          ))}
        </View>
        {noRating ? (
          <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite">
            {ReviewText.noRating}
          </ThemedText>
        ) : null}
      </View>
      <TextArea
        label={ReviewText.label}
        value={text}
        onChangeText={setText}
        maxLength={REVIEW_MAX_LENGTH}
        autoCapitalize="sentences"
        autoCorrect
      />
      <Button label={ReviewText.send} onPress={send} testID="send review" />
    </>
  );
}

function SentReview({ review }: { review: Review }) {
  return (
    <>
      <View style={[styles.pill, { backgroundColor: ReviewStateColors[review.state] }]} testID="review state">
        <ThemedText type="bodySMedium">{STATE_LABEL[review.state]}</ThemedText>
      </View>
      <View
        style={styles.starsSmall}
        accessible
        accessibilityLabel={`${review.stars} of 5 stars`}
        testID="review stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <Image key={n} source={n <= review.stars ? STAR_FILLED_SMALL : STAR_EMPTY_SMALL} style={styles.starSmall} />
        ))}
      </View>
      {/* A review sent without a text shows no text line (not decided on the card — raised with the PM). */}
      {review.text ? <ThemedText type="bodyRegular">{review.text}</ThemedText> : null}
      {review.state === 'waiting' ? (
        <ThemedText type="bodySRegular" themeColor="textSecondary">
          {ReviewText.waitingNote}
        </ThemedText>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.twoHalf,
  },
  box: {
    borderWidth: 1,
    borderRadius: Radius.medium,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  rating: {
    gap: Spacing.two,
  },
  stars: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  starLarge: {
    width: 32,
    height: 32,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: RadiusFull,
    paddingHorizontal: Spacing.twoHalf,
    paddingVertical: Spacing.one,
  },
  starsSmall: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  starSmall: {
    width: 20,
    height: 20,
  },
});
