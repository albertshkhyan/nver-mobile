import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Radius, RadiusFull, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { protectedImage } from '@/lib/api/client';
import type { GiftOption, GiftOptionComment } from '@/lib/api/gift-requests';
import { EMPTY_GIFT_OPTIONS_TEXT, formatPriceUsd, type GiftOptionsView } from '@/lib/gift-options';

import { AskForAlternatives } from './ask-for-alternatives';
import { CommentField, CommentsPart } from './gift-option-comments';
import { SectionHeading } from './request-answers';

const TICK = require('@/assets/images/icons/timeline/tick.svg');
const DESCRIPTION_LINES = 4;

/**
 * The description in grey, cut at 4 lines with "Show more" (F-03 BR-4). The full text is laid out
 * once, invisibly, to know whether it is longer than 4 lines. What a tap on "Show more" does is
 * not decided on the card (T-03-09 Out of scope), so it does nothing yet.
 */
function Description({ text }: { text: string }) {
  const [lines, setLines] = useState<number | null>(null);
  return (
    <View>
      <ThemedText type="bodySRegular" themeColor="textSecondary" numberOfLines={DESCRIPTION_LINES}>
        {text}
      </ThemedText>
      <ThemedText
        type="bodySRegular"
        style={styles.measure}
        onTextLayout={(e) => setLines(e.nativeEvent.lines.length)}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {text}
      </ThemedText>
      {lines !== null && lines > DESCRIPTION_LINES ? (
        <ThemedText type="bodySRegular" themeColor="accent" style={styles.showMore}>
          Show more
        </ThemedText>
      ) : null}
    </View>
  );
}

/** The charcoal pill "Selected" with a tick, on the gift option that was paid. */
function SelectedPill() {
  const theme = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: theme.backgroundInverse }]} testID="selected pill">
      <Image source={TICK} style={styles.pillTick} tintColor={theme.textOnInverse} />
      <ThemedText type="captionMedium" themeColor="textOnInverse">
        Selected
      </ThemedText>
    </View>
  );
}

/**
 * Figma component "Gift option card" (168:7269): Selectable, Selected or Read-only. The image
 * across the top, the title (semi bold) with the price on its right, the description, and on a
 * selectable card "Select this option". The image is fetched with the access token (T-03-05).
 * Under the description: its comments, and while In Progress the field to write one (T-03-10).
 */
function GiftOptionCard({
  option,
  selectable,
  onSelect,
  comments,
  onComment,
}: {
  option: GiftOption;
  selectable: boolean;
  onSelect: (option: GiftOption) => void;
  comments: readonly GiftOptionComment[];
  /** Set while comments can be written (In Progress). */
  onComment?: (option: GiftOption, text: string) => Promise<boolean>;
}) {
  const theme = useTheme();
  const selected = option.selected;
  const price = formatPriceUsd(option.priceUsd);
  return (
    <View
      style={[
        styles.card,
        { borderColor: selected ? theme.backgroundInverse : theme.border, backgroundColor: theme.background },
        selected ? styles.cardSelected : null,
      ]}
      testID={`gift option ${option.title}`}>
      <Image
        source={protectedImage(option.image.url, option.image.id)}
        style={[styles.image, { backgroundColor: theme.skeleton }]}
        contentFit="cover"
        accessible
        accessibilityLabel={`Image of ${option.title}`}
      />
      <View style={styles.body}>
        {selected ? <SelectedPill /> : null}
        <View style={styles.titleRow} accessible accessibilityLabel={`${option.title}, ${price}`}>
          <ThemedText type="bodySemiBold" style={styles.title}>
            {option.title}
          </ThemedText>
          <ThemedText type="bodySemiBold">{price}</ThemedText>
        </View>
        <Description text={option.description} />
        {/* The comments of this gift option — T-03-10 */}
        <CommentsPart comments={comments} />
        {onComment ? <CommentField title={option.title} onSend={(text) => onComment(option, text)} /> : null}
        {selectable ? (
          <Button
            label="Select this option"
            onPress={() => onSelect(option)}
            accessibilityLabel={`Select this option: ${option.title}`}
            testID={`select ${option.title}`}
          />
        ) : null}
      </View>
    </View>
  );
}

/**
 * Section 5 of the request details (T-03-09; Figma 168:7318, 169:1721, 169:1902, 169:2102): the
 * heading "Gift options" and the cards in the order the server gives them, or the grey box before
 * any gift option exists. Nothing is marked as selected by a tap: only a paid gift option is.
 */
export function GiftOptionsSection({
  view,
  onSelect,
  comments,
  onComment,
  onAskForAlternatives,
}: {
  view: GiftOptionsView;
  onSelect: (option: GiftOption) => void;
  /** giftOptionId → its comments, the oldest first (T-03-10). */
  comments: Readonly<Record<string, readonly GiftOptionComment[]>>;
  onComment: (option: GiftOption, text: string) => Promise<boolean>;
  onAskForAlternatives: (note: string | null) => Promise<boolean>;
}) {
  const theme = useTheme();
  if (view.kind === 'hidden') return null;
  return (
    <View style={styles.section} testID="section gift options">
      <SectionHeading title="Gift options" />
      {view.kind === 'empty' ? (
        <View style={[styles.empty, { borderColor: theme.border }]}>
          <ThemedText type="bodyRegular" themeColor="textSecondary" style={styles.emptyText}>
            {EMPTY_GIFT_OPTIONS_TEXT}
          </ThemedText>
        </View>
      ) : (
        <View style={styles.cards}>
          {view.items.map((option) => (
            <GiftOptionCard
              key={option.id}
              option={option}
              selectable={view.mode === 'selectable'}
              onSelect={onSelect}
              comments={comments[option.id] ?? []}
              // Comments are written, and alternatives asked for, only while In Progress, which is
              // when the cards are selectable; from Approved on they are read only (F-03 BR-12).
              onComment={view.mode === 'selectable' ? onComment : undefined}
            />
          ))}
          {view.mode === 'selectable' ? <AskForAlternatives onSend={onAskForAlternatives} /> : null}
        </View>
      )}
    </View>
  );
}

const IMAGE_HEIGHT = 200;

const styles = StyleSheet.create({
  section: {
    gap: Spacing.twoHalf,
  },
  cards: {
    gap: Spacing.three,
  },
  card: {
    borderWidth: 1,
    borderRadius: Radius.medium,
    overflow: 'hidden',
  },
  cardSelected: {
    borderWidth: 2,
  },
  image: {
    width: '100%',
    height: IMAGE_HEIGHT,
  },
  body: {
    padding: Spacing.three,
    gap: Spacing.twoHalf,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  title: {
    flex: 1,
  },
  measure: {
    position: 'absolute',
    left: 0,
    right: 0,
    opacity: 0,
  },
  showMore: {
    marginTop: Spacing.one,
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: RadiusFull,
  },
  pillTick: {
    width: 12,
    height: 12,
  },
  empty: {
    height: 160,
    borderWidth: 1,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
  },
  emptyText: {
    textAlign: 'center',
  },
});
