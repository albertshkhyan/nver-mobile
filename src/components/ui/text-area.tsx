import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Inter, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TextAreaProps = Omit<TextInputProps, 'style' | 'value' | 'maxLength'> & {
  label: string;
  value: string;
  /** Typing stops at this length; the counter shows "n/maxLength". */
  maxLength: number;
  /** The red text under the box, left of the counter; the border turns color/danger. */
  error?: string;
};

/**
 * Figma "Field - What they like" and its siblings: the label (Body S/Medium), a box 96 high
 * (padding 12 / 16, radius 8, 1 px border), and under it the error on the left and the counter
 * (Caption/Regular, color/text/secondary) on the right.
 */
export function TextArea({ label, value, maxLength, error, ...input }: TextAreaProps) {
  const theme = useTheme();

  return (
    <View style={styles.field}>
      <ThemedText type="bodySMedium">{label}</ThemedText>
      <TextInput
        accessibilityLabel={label}
        testID={`${label} input`}
        multiline
        textAlignVertical="top"
        placeholderTextColor={theme.textTertiary}
        selectionColor={theme.text}
        value={value}
        maxLength={maxLength}
        {...input}
        style={[
          styles.box,
          { color: theme.text, backgroundColor: theme.background, borderColor: error ? theme.danger : theme.border },
        ]}
      />
      <View style={styles.under}>
        {error ? (
          <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </ThemedText>
        ) : (
          <View style={styles.error} />
        )}
        <ThemedText type="caption" themeColor="textSecondary" testID={`${label} counter`}>
          {`${value.length}/${maxLength}`}
        </ThemedText>
      </View>
    </View>
  );
}

const BOX_HEIGHT = 96;

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  box: {
    height: BOX_HEIGHT,
    borderWidth: 1,
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.twoHalf,
    paddingBottom: Spacing.twoHalf,
    fontFamily: Inter.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  under: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  error: {
    flex: 1,
  },
});
