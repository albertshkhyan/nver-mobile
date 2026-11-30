import { Image } from 'expo-image';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const CHAT = require('@/assets/images/icons/chat/chat.svg');
const CHEVRON = require('@/assets/images/icons/profile/chevron-right.svg');
const UNREAD = require('@/assets/images/icons/home/unread.svg');

export const CHAT_WAY_IN = 'Chat with the concierge';

/**
 * Section 6 of the request details (T-07-06; Figma component 187:3309, frames 187:4017, 187:4227):
 * a bordered row with the chat icon, "Chat with the concierge" and the arrow, on every gift
 * request. A message from the concierge not read yet adds the blue dot, the same mark as on the
 * row in "My Gift Requests".
 */
export function ChatWayIn({ unread, onPress }: { unread: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={unread ? `${CHAT_WAY_IN}, unread message` : CHAT_WAY_IN}
      testID="chat way in"
      style={({ pressed }) => [
        styles.row,
        { borderColor: theme.border, backgroundColor: theme.background, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Image source={CHAT} style={styles.icon} />
      <ThemedText type="body" style={styles.label}>
        {CHAT_WAY_IN}
      </ThemedText>
      {unread ? <Image source={UNREAD} style={styles.dot} testID="chat unread" /> : null}
      <Image source={CHEVRON} style={styles.icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.twoHalf,
    borderWidth: 1,
    borderRadius: Radius.medium,
  },
  icon: {
    width: 24,
    height: 24,
  },
  label: {
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
  },
});
