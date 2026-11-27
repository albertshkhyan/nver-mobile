import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Inter, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  /** The label over the field; absent on the "Other" fields of the gift request form. */
  label?: string;
  /** The text under the field (Caption/Regular, color/danger); the border turns color/danger. */
  error?: string;
  /** A red border with no text under it, when the text of the error is under another field. */
  invalid?: boolean;
  /** A green line under the field (Caption/Regular, color/success), e.g. "Name saved.". */
  success?: string;
  /** A tap inside the field on its right, e.g. "Save" of the profile name. */
  trailing?: ReactNode;
  /** A charcoal border while the person types (the comment field of T-03-10). */
  active?: boolean;
  /** Shown greyed and not editable (Figma "Read-only"). */
  readOnly?: boolean;
};

/**
 * A field of the Figma frames ("Field - …"): the label in Body S/Medium, the input 48 high with a
 * 1 px border and radius 8, the error text under it. maxLength stops typing at the longest length.
 */
export function TextField({
  label,
  error,
  invalid,
  success,
  trailing,
  active,
  readOnly,
  ...input
}: TextFieldProps) {
  const theme = useTheme();

  return (
    <View style={styles.field}>
      {label ? <ThemedText type="bodySMedium">{label}</ThemedText> : null}
      <View
        style={[
          styles.box,
          {
            backgroundColor: readOnly ? theme.backgroundSubtle : theme.background,
            borderColor: error || invalid ? theme.danger : active ? theme.backgroundInverse : theme.border,
          },
        ]}>
        <TextInput
          accessibilityLabel={label}
          testID={label ? `${label} input` : undefined}
          placeholderTextColor={theme.textTertiary}
          selectionColor={theme.text}
          autoCorrect={false}
          editable={!readOnly}
          {...input}
          style={[styles.input, { color: readOnly ? theme.textSecondary : theme.text }]}
        />
        {trailing}
      </View>
      {error ? (
        <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : success ? (
        <ThemedText type="caption" themeColor="success" accessibilityLiveRegion="polite">
          {success}
        </ThemedText>
      ) : null}
    </View>
  );
}

const INPUT_HEIGHT = 48;

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  box: {
    height: INPUT_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.three,
  },
  input: {
    flex: 1,
    height: '100%',
    padding: 0,
    fontFamily: Inter.regular,
    fontSize: 16,
  },
});
