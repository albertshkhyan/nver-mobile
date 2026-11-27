import { Image } from 'expo-image';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GiftOptionComment } from '@/lib/api/gift-requests';
import { formatReachedAt } from '@/lib/gift-request-timeline';

const SEND = require('@/assets/images/icons/comments/send.svg');
export const COMMENT_MAX_LENGTH = 500;

/**
 * The comments of a gift option (T-03-10; Figma component "Comment" 176:2539): the label
 * "Comments", then one grey bubble per comment with its text and its date and time, the oldest on
 * top. Nothing edits, deletes or answers a comment. No "Comments" part when there is none.
 * The date and time are in the time zone of the phone, as on the timeline (not decided on the
 * card — raised with the PM).
 */
export function CommentsPart({ comments }: { comments: readonly GiftOptionComment[] }) {
  const theme = useTheme();
  if (comments.length === 0) return null;
  return (
    <View style={styles.comments} testID="comments">
      <ThemedText type="bodySMedium">Comments</ThemedText>
      {comments.map((c) => (
        <View key={c.id} style={[styles.bubble, { backgroundColor: theme.backgroundSubtle }]}>
          <ThemedText type="bodySRegular">{c.text}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {formatReachedAt(c.createdAt)}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

/**
 * "Write a comment" with the send arrow (Figma 178:3019), while the gift request is In Progress.
 * While the customer types: a dark border, a blue arrow and the counter "n/500"; typing stops at
 * 500. An empty comment is not sent (the server refuses it — T-03-06 "Differs from the card").
 * After a comment is sent the field is emptied and the keyboard closes (not decided on the card —
 * raised with the PM).
 */
export function CommentField({
  title,
  onSend,
}: {
  /** The gift option, for the screen reader. */
  title: string;
  /** Sends the comment; resolves true when it was saved. */
  onSend: (text: string) => Promise<boolean>;
}) {
  const theme = useTheme();
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const typing = focused || text.length > 0;
  const canSend = text.trim().length > 0;

  const send = async () => {
    if (!canSend) return;
    if (await onSend(text.trim())) {
      setText('');
      // The comment shows above the field: close the keyboard so it and the rest of the section
      // are in view.
      Keyboard.dismiss();
    }
  };

  return (
    <View style={styles.field}>
      <TextField
        accessibilityLabel={`Write a comment on ${title}`}
        testID={`comment input ${title}`}
        placeholder="Write a comment"
        value={text}
        onChangeText={setText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        maxLength={COMMENT_MAX_LENGTH}
        autoCapitalize="sentences"
        autoCorrect
        active={typing}
        trailing={
          <Pressable
            onPress={send}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send comment"
            accessibilityState={{ disabled: !canSend }}
            hitSlop={Spacing.two}
            testID={`send comment ${title}`}>
            <Image source={SEND} style={styles.send} tintColor={typing ? theme.accent : theme.textTertiary} />
          </Pressable>
        }
      />
      {typing ? (
        <ThemedText type="caption" themeColor="textTertiary" style={styles.counter}>
          {`${text.length}/${COMMENT_MAX_LENGTH}`}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  comments: {
    gap: Spacing.two,
  },
  bubble: {
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.twoHalf,
    paddingVertical: Spacing.two,
    gap: Spacing.half,
  },
  field: {
    gap: Spacing.one,
  },
  send: {
    width: 20,
    height: 20,
  },
  counter: {
    alignSelf: 'flex-end',
  },
});
