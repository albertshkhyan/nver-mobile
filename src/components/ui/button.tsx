import { Pressable, StyleSheet, type PressableProps, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ButtonVariant = 'primary' | 'outlined' | 'danger' | 'outlined-danger';

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  /**
   * primary — dark (color/bg/inverse), "Next";
   * outlined — color/bg/default with a 1 px color/border/default border, "Back", "Keep editing";
   * danger — red (color/danger/default), "Discard".
   */
  variant?: ButtonVariant;
  /** Extra layout, e.g. flex: 1 for two buttons side by side. */
  style?: ViewStyle;
};

/** The buttons of the Figma frames ("Button", "Back", "Next", "Discard"): 48 high, radius 8, Body/Medium. */
export function Button({ label, variant = 'primary', style, ...rest }: ButtonProps) {
  const theme = useTheme();

  const look: ViewStyle =
    variant === 'outlined' || variant === 'outlined-danger'
      ? { backgroundColor: theme.background, borderWidth: 1, borderColor: theme.border }
      : { backgroundColor: variant === 'danger' ? theme.danger : theme.backgroundInverse };

  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [styles.button, look, { opacity: pressed ? 0.85 : 1 }, style]}>
      <ThemedText
        type="body"
        themeColor={variant === 'outlined' ? 'text' : variant === 'outlined-danger' ? 'danger' : 'textOnInverse'}
        style={variant === 'danger' ? styles.onDanger : undefined}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const BUTTON_HEIGHT = 48;

const styles = StyleSheet.create({
  button: {
    alignSelf: 'stretch',
    height: BUTTON_HEIGHT,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // color/text/on-accent: white on the red button in both themes.
  onDanger: {
    color: '#FFFFFF',
  },
});
