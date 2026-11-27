import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GiftRequestStatus } from '@/lib/api/gift-requests';

/** While cancelling is allowed (F-05 BR-6): before Preparing. */
export const CANCELLABLE: readonly GiftRequestStatus[] = ['registered', 'in_progress', 'approved'];

export const CancelText = {
  button: 'Cancel gift request',
  title: 'Cancel this gift request?',
  note: 'If you have paid, the payment is refunded in full.',
  keep: 'Keep it',
} as const;

/**
 * Section 8 of the request details (T-05-10; Figma 195:5466, 195:5551; component 195:4667): the
 * outlined button with the red label "Cancel gift request", while the gift request is Registered,
 * In Progress or Approved. It opens the question, a centred dialog with the note about the refund
 * (the same whether paid or not) and the answers "Cancel gift request" (red) and "Keep it". No
 * reason is asked (F-05 BR-7).
 */
export function CancelSection({
  status,
  onCancel,
}: {
  status: GiftRequestStatus;
  /** Cancels on the server; the screen shows its loading and error states. */
  onCancel: () => void;
}) {
  const theme = useTheme();
  const [asking, setAsking] = useState(false);
  if (!CANCELLABLE.includes(status)) return null;

  return (
    <View testID="section cancel">
      <Button label={CancelText.button} variant="outlined-danger" onPress={() => setAsking(true)} testID="cancel button" />
      <Modal transparent animationType="fade" visible={asking} onRequestClose={() => setAsking(false)} statusBarTranslucent>
        <View style={[styles.scrim, { backgroundColor: 'rgba(55, 53, 47, 0.4)' }]}>
          <View style={[styles.dialog, { backgroundColor: theme.background }]} accessibilityViewIsModal testID="cancel dialog">
            <ThemedText type="headingS" accessibilityRole="header">
              {CancelText.title}
            </ThemedText>
            <ThemedText type="bodyRegular" themeColor="textSecondary">
              {CancelText.note}
            </ThemedText>
            <View style={styles.answers}>
              <Button
                label={CancelText.button}
                variant="danger"
                testID="cancel confirm"
                onPress={() => {
                  // The dialog closes; the screen's loading state shows while the call runs (what
                  // shows then is not decided on the card — raised with the PM).
                  setAsking(false);
                  onCancel();
                }}
              />
              <Button label={CancelText.keep} variant="outlined" onPress={() => setAsking(false)} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.five,
  },
  dialog: {
    borderRadius: Radius.large,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  answers: {
    gap: Spacing.twoHalf,
    marginTop: Spacing.one,
  },
});
