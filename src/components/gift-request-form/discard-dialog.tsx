import { Modal, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Figma "Dialog" (10:2516): a centred card 326 wide, padding 24, radius 12, over the scrim
 * (color/text/primary at 40 %). "Keep editing" (outlined) keeps the customer in the form;
 * "Discard" (red) closes it (F-02 BR-8).
 */
export function DiscardDialog({
  visible,
  onKeepEditing,
  onDiscard,
}: {
  visible: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
}) {
  const theme = useTheme();

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onKeepEditing} statusBarTranslucent>
      <View style={styles.modal}>
        <View style={[StyleSheet.absoluteFill, styles.scrim, { backgroundColor: theme.text }]} />
        <View style={[styles.dialog, { backgroundColor: theme.background }]} accessibilityViewIsModal testID="discard dialog">
          <ThemedText type="headingS" accessibilityRole="header">
            Discard this gift request?
          </ThemedText>
          <View style={styles.answers}>
            <Button label="Keep editing" variant="outlined" onPress={onKeepEditing} style={styles.answer} />
            <Button label="Discard" variant="danger" onPress={onDiscard} style={styles.answer} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const DIALOG_WIDTH = 326;
const SCRIM_OPACITY = 0.4;

const styles = StyleSheet.create({
  modal: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.five,
  },
  scrim: {
    opacity: SCRIM_OPACITY,
  },
  dialog: {
    width: '100%',
    maxWidth: DIALOG_WIDTH,
    padding: Spacing.four,
    gap: Spacing.four,
    borderRadius: Radius.large,
  },
  answers: {
    flexDirection: 'row',
    gap: Spacing.twoHalf,
  },
  answer: {
    flex: 1,
  },
});
