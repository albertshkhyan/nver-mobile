import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export const CODE_LENGTH = 6;

export type CodeInputProps = {
  value: string;
  onChange: (code: string) => void;
  /** Called once the sixth digit is entered. */
  onComplete: (code: string) => void;
  /** A line under the boxes: "error" in color/danger (boxes turn danger too), "success" in color/success. */
  message?: { kind: 'error' | 'success'; text: string };
};

/**
 * The code entry of the Figma frames ("Code entry"): six digit boxes 56 high, 8 apart, radius 8,
 * digits in Heading/S. Takes digits only and exactly 6 of them (F-00 BR-23).
 */
export function CodeInput({ value, onChange, onComplete, message }: CodeInputProps) {
  const theme = useTheme();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const isError = message?.kind === 'error';

  const handleChange = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    onChange(digits);
    if (digits.length === CODE_LENGTH && digits !== value) onComplete(digits);
  };

  return (
    <View style={styles.entry}>
      <Pressable
        style={styles.digits}
        onPress={() => input.current?.focus()}
        accessibilityLabel="Code"
        accessibilityHint="Enter the 6-digit code">
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <View
            key={i}
            style={[styles.digit, { borderColor: isError ? theme.danger : theme.border }]}>
            <ThemedText type="headingS">{value[i] ?? ''}</ThemedText>
          </View>
        ))}
      </Pressable>
      <TextInput
        ref={input}
        value={value}
        onChangeText={handleChange}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH}
        autoFocus
        caretHidden
        style={styles.hiddenInput}
        testID="code-input"
      />
      {message ? (
        <ThemedText
          type="caption"
          themeColor={isError ? 'danger' : 'success'}
          accessibilityLiveRegion="polite">
          {message.text}
        </ThemedText>
      ) : null}
    </View>
  );
}

const DIGIT_HEIGHT = 56;

const styles = StyleSheet.create({
  entry: {
    gap: Spacing.two,
  },
  digits: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  digit: {
    flex: 1,
    height: DIGIT_HEIGHT,
    borderWidth: 1,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hiddenInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
});
