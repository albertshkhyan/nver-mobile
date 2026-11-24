import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

import { ContentSkeleton } from './content-skeleton';

/** The standard states of a screen of the mobile app (T-01-08, F-01 BR-7), plus "ready". */
export type ScreenState = 'loading' | 'failed' | 'offline' | 'ready';

/** Exact texts of T-01-08 and Figma frames 5:32 and 5:38. */
export const StandardStateText = {
  failed: 'Something went wrong — try again',
  offline: 'No internet connection',
} as const;

export type StandardStateProps = {
  state: ScreenState;
  /** The skeleton in the shape of this screen's content. Defaults to the shape of Figma frame 5:4. */
  skeleton?: ReactNode;
  /** The content of the screen, shown when the state is "ready". */
  children?: ReactNode;
};

/**
 * Fills the content area of a screen with one of the standard states. The screen title and
 * the bottom bar are outside it and stay visible. "try again" is plain text: there is no
 * retry control (T-01-08).
 */
export function StandardState({ state, skeleton, children }: StandardStateProps) {
  if (state === 'ready') {
    return <>{children}</>;
  }

  if (state === 'loading') {
    return (
      <View
        style={styles.area}
        accessibilityState={{ busy: true }}
        testID="standard-state-loading">
        {skeleton ?? <ContentSkeleton />}
      </View>
    );
  }

  return (
    <View style={[styles.area, styles.centred]} testID={`standard-state-${state}`}>
      <ThemedText type="body" style={styles.message} accessibilityRole="text">
        {StandardStateText[state]}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  area: {
    flex: 1,
    padding: Spacing.three,
    overflow: 'hidden',
  },
  centred: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    textAlign: 'center',
  },
});
