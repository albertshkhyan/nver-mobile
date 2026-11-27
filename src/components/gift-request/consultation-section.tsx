import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GiftingTier, GiftRequestStatus } from '@/lib/api/gift-requests';

const CHAT = require('@/assets/images/icons/consultation/chat.svg');
const CHECK = require('@/assets/images/icons/consultation/check.svg');

export const ConsultationText = {
  button: 'Ask for a consultation',
  requested: 'Consultation requested',
  requestedNote: 'Your concierge will arrange it in the chat.',
} as const;

/** F-08 BR-1, BR-2: Signature and Prestige, while Registered or In Progress. */
const TIERS: readonly GiftingTier[] = ['signature', 'prestige'];
const STATUSES: readonly GiftRequestStatus[] = ['registered', 'in_progress'];

export function consultationShown(tier: GiftingTier, status: GiftRequestStatus) {
  return TIERS.includes(tier) && STATUSES.includes(status);
}

/**
 * "Ask for a consultation" (T-08-03; Figma component 199:4846, frames 199:5788, 199:6208, 199:6630):
 * under the gift options and "Ask for alternatives", above the way into the chat. Default: the
 * light blue button with the blue chat icon; pressing it sends at once, with no question (BR-3).
 * Requested: in its place, the grey box with the green tick — once per gift request (BR-4), also
 * when the request details are opened again. From Approved on neither is shown: the frames of those
 * statuses have neither (whether the box should stay there is not decided — raised with the PM).
 */
export function ConsultationSection({
  tier,
  status,
  requestedAt,
  onAsk,
}: {
  tier: GiftingTier;
  status: GiftRequestStatus;
  /** consultationRequestedAt of the gift request (T-08-02): null until it was asked for. */
  requestedAt: string | null | undefined;
  /** Sends the request; the screen shows its loading and error states. */
  onAsk: () => void;
}) {
  const theme = useTheme();
  if (!consultationShown(tier, status)) return null;

  if (requestedAt) {
    return (
      <View style={[styles.requested, { backgroundColor: theme.backgroundSubtle }]} testID="consultation requested">
        <Image source={CHECK} style={styles.icon} />
        <View style={styles.requestedText}>
          <ThemedText type="body">{ConsultationText.requested}</ThemedText>
          <ThemedText type="bodySRegular" themeColor="textSecondary">
            {ConsultationText.requestedNote}
          </ThemedText>
        </View>
      </View>
    );
  }

  return (
    <Pressable
      onPress={onAsk}
      accessibilityRole="button"
      accessibilityLabel={ConsultationText.button}
      testID="consultation button"
      style={({ pressed }) => [styles.button, { backgroundColor: theme.accentSubtle, opacity: pressed ? 0.7 : 1 }]}>
      <Image source={CHAT} style={styles.icon} />
      <ThemedText type="body">{ConsultationText.button}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 48,
    borderRadius: Radius.medium,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  icon: {
    width: 20,
    height: 20,
  },
  requested: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.twoHalf,
    padding: Spacing.twoHalf,
    borderRadius: Radius.medium,
  },
  requestedText: {
    flex: 1,
    gap: Spacing.one,
  },
});
