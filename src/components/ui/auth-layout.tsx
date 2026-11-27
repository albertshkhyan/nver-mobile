import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StandardState, type ScreenState } from '@/components/standard-state';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { FormSkeleton } from './form-skeleton';

export type AuthLayoutProps = {
  /** The top block of the frame ("Top"). */
  children: ReactNode;
  /** The bottom block of the frame ("Bottom" or "Button"); absent on the code screens. */
  bottom?: ReactNode;
  /** The gap inside "Top": 32 on the screens with a form title, 24 on the screens with an arrow back. */
  gap?: number;
  /** The standard state of the screen (T-01-08); any state but "ready" replaces the whole content. */
  state?: ScreenState;
  /**
   * The bottom block in a bar fixed at the bottom of the screen, with a thin line above it, while
   * the content scrolls under it (the Summary of the gift request form, T-02-12).
   */
  fixedBottom?: boolean;
};

/**
 * The frame of the account screens (registration, code, login, "Forgot password"):
 * padding 56 / 16 / 48 (at least the safe area), "Top" at the top and "Bottom" at the bottom.
 */
export function AuthLayout({
  children,
  bottom,
  gap = Spacing.five,
  state = 'ready',
  fixedBottom = false,
}: AuthLayoutProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const padding = {
    paddingTop: Math.max(FRAME_PADDING_TOP, insets.top + Spacing.two),
    // With a fixed bar the content only needs room to scroll its end above the bar.
    paddingBottom: fixedBottom ? Spacing.four : Math.max(FRAME_PADDING_BOTTOM, insets.bottom + Spacing.three),
  };

  const covered = state !== 'ready';

  useEffect(() => {
    if (covered) Keyboard.dismiss();
  }, [covered]);

  // The form stays mounted under a standard state: its fields keep their values, and iOS does
  // not take the form's disappearance for a finished login (which offered "Save Password?" after
  // a failed request). While covered it is hidden from touch and from screen readers.
  return (
    <ThemedView style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.screen}
        // Padding on both platforms: Android draws edge to edge (SDK 54+), so the window is not
        // resized for the keyboard and the button would stay under it.
        behavior="padding"
        pointerEvents={covered ? 'none' : 'auto'}
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
        <ScrollView
          contentContainerStyle={[styles.content, padding]}
          keyboardShouldPersistTaps="handled"
          bounces={false}>
          <View style={{ gap }}>{children}</View>
          {bottom && !fixedBottom ? <View style={styles.bottom}>{bottom}</View> : null}
        </ScrollView>
        {bottom && fixedBottom ? (
          <View
            style={[
              styles.bar,
              {
                borderTopColor: theme.border,
                backgroundColor: theme.background,
                paddingBottom: Math.max(Spacing.three, insets.bottom),
              },
            ]}>
            {bottom}
          </View>
        ) : null}
      </KeyboardAvoidingView>
      {covered ? (
        <ThemedView style={StyleSheet.absoluteFill}>
          <StandardState state={state} skeleton={<FormSkeleton />} />
        </ThemedView>
      ) : null}
    </ThemedView>
  );
}

/** Figma frames of the account screens (390 × 844). */
const FRAME_PADDING_TOP = 56;
const FRAME_PADDING_BOTTOM = 48;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
  },
  bottom: {
    gap: Spacing.three,
    alignItems: 'center',
  },
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
});
