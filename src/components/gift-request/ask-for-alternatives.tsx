import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { TextArea } from '@/components/ui/text-area';
import { Spacing } from '@/constants/theme';

export const NOTE_MAX_LENGTH = 500;
export const ALTERNATIVES_SENT = 'Request sent. Your concierge will update the options.';

/**
 * "Ask for alternatives" under the gift options (T-03-10; Figma component 176:2549, frames 178:3226,
 * 178:3443): an outlined button that opens a sheet with "Note (optional)" and "Send". The note may
 * stay empty. After "Send" the sheet closes and the green line shows under the button until the
 * customer leaves the screen; the button stays and can be used again.
 */
export function AskForAlternatives({
  onSend,
}: {
  /** Sends the request; resolves true when it was saved. */
  onSend: (note: string | null) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);

  const send = async () => {
    Keyboard.dismiss();
    const trimmed = note.trim();
    // The sheet closes first, so the standard loading state of the screen is not under it.
    setOpen(false);
    if (await onSend(trimmed.length > 0 ? trimmed : null)) {
      setNote('');
      setSent(true);
    } else {
      // Refused or no answer: the screen shows the standard state; the note is kept for a new try.
      setSent(false);
    }
  };

  return (
    <View style={styles.wrap} testID="ask for alternatives">
      <Button label="Ask for alternatives" variant="outlined" onPress={() => setOpen(true)} />
      {sent ? (
        <ThemedText type="caption" themeColor="success" accessibilityLiveRegion="polite">
          {ALTERNATIVES_SENT}
        </ThemedText>
      ) : null}
      <BottomSheet visible={open} onClose={() => setOpen(false)} style={styles.sheet} testID="alternatives sheet">
        <ThemedText type="headingS" accessibilityRole="header">
          Ask for alternatives
        </ThemedText>
        <TextArea
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          maxLength={NOTE_MAX_LENGTH}
          autoCapitalize="sentences"
          autoCorrect
        />
        <Button label="Send" onPress={send} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.two,
  },
  sheet: {
    paddingTop: Spacing.four,
    gap: Spacing.three,
  },
});
