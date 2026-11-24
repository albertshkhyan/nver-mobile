import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, RadiusFull, Spacing, StatusColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GiftRequestItem } from '@/lib/api/gift-requests';
import { StatusLabel, formatOccasionDate, occasionAndRecipient } from '@/lib/gift-request-format';

const UNREAD_MARK = require('@/assets/images/icons/home/unread.svg');

/**
 * The component "Gift request row" (Figma 72:121; personal copy 10:1436), used on Home (T-01-10)
 * and in "My Gift Requests" (T-02-13): occasion · recipient, the date, the status pill, and the
 * blue unread mark when the concierge has a message the customer has not read.
 */
export function GiftRequestRow({ item, onPress }: { item: GiftRequestItem; onPress: () => void }) {
  const theme = useTheme();
  const title = occasionAndRecipient(item);
  const date = formatOccasionDate(item.occasionDate);
  const status = StatusLabel[item.status];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${date}, ${status}${item.hasUnreadMessage ? ', unread message' : ''}`}
      style={({ pressed }) => [
        styles.row,
        {
          borderColor: theme.border,
          backgroundColor: theme.background,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      <View style={styles.text}>
        <View style={styles.titleRow}>
          {item.hasUnreadMessage ? <Image source={UNREAD_MARK} style={styles.unread} /> : null}
          <ThemedText type="body" numberOfLines={1} style={styles.title}>
            {title}
          </ThemedText>
        </View>
        <ThemedText type="bodySRegular" themeColor="textSecondary">
          {date}
        </ThemedText>
      </View>
      <View style={[styles.pill, { backgroundColor: StatusColors[item.status] }]}>
        <ThemedText type="captionMedium">{status}</ThemedText>
      </View>
    </Pressable>
  );
}

const ROW_HEIGHT = 80;
const UNREAD_SIZE = 8;

const styles = StyleSheet.create({
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    padding: Spacing.three,
    borderWidth: 1,
    borderRadius: Radius.medium,
  },
  text: {
    flex: 1,
    gap: Spacing.one,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  title: {
    flex: 1,
  },
  unread: {
    width: UNREAD_SIZE,
    height: UNREAD_SIZE,
  },
  pill: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: RadiusFull,
  },
});
