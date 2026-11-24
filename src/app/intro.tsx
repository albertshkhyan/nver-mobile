import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Radius, Spacing } from '@/constants/theme';
import { TextTapSlopBody } from '@/constants/touch';
import { useTheme } from '@/hooks/use-theme';
import { rememberIntroShown } from '@/lib/intro';

/** Exact texts of T-01-07; pictures exported from the Figma frames Intro 1, 2, 3 (7:5, 9:2, 9:17). */
const PAGES = [
  {
    title: 'A gift worth giving',
    body: 'Tell us the occasion, who the gift is for and what they like, and choose a gifting tier.',
    button: 'Next',
    picture: require('@/assets/images/intro/intro-1.png'),
  },
  {
    title: 'Chosen by your concierge',
    body: 'Your concierge proposes up to three gift options. Select the one you like.',
    button: 'Next',
    picture: require('@/assets/images/intro/intro-2.png'),
  },
  {
    title: 'Pay, follow, collect',
    body: 'Pay in the app, follow the progress, and collect your gift when it is ready.',
    button: 'Get started',
    picture: require('@/assets/images/intro/intro-3.png'),
  },
] as const;

/** The three intro screens (T-01-07), built from Figma frames Intro 1, 2 and 3. */
export default function IntroScreen() {
  const [page, setPage] = useState(0);
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const current = PAGES[page];
  const isLast = page === PAGES.length - 1;

  // The intro screens are shown once (T-01-07, F-01 BR-1).
  useEffect(() => {
    rememberIntroShown();
  }, []);

  const toRegistration = () => router.replace('/register');
  const onButton = () => (isLast ? toRegistration() : setPage(page + 1));

  return (
    <ThemedView
      style={[
        styles.screen,
        {
          paddingTop: Math.max(FRAME_PADDING_TOP, insets.top + Spacing.two),
          paddingBottom: Math.max(FRAME_PADDING_BOTTOM, insets.bottom + Spacing.three),
        },
      ]}>
      <View style={styles.top}>
        <View style={styles.skipRow}>
          <Pressable onPress={toRegistration} accessibilityRole="button" hitSlop={TextTapSlopBody}>
            <ThemedText type="body" themeColor="textSecondary">
              Skip
            </ThemedText>
          </Pressable>
        </View>
        <Image
          source={current.picture}
          style={styles.picture}
          contentFit="cover"
          accessibilityIgnoresInvertColors
          accessible={false}
        />
        <View style={styles.copy}>
          <ThemedText type="headingM" accessibilityRole="header">
            {current.title}
          </ThemedText>
          <ThemedText type="bodyRegular" themeColor="textSecondary">
            {current.body}
          </ThemedText>
        </View>
      </View>

      <View style={styles.bottom}>
        <View
          style={styles.dots}
          accessibilityLabel={`Screen ${page + 1} of ${PAGES.length}`}
          accessible>
          {PAGES.map((_, i) =>
            i === page ? (
              <View
                key={i}
                style={[styles.dot, styles.dotActive, { backgroundColor: theme.backgroundInverse }]}
              />
            ) : (
              <View
                key={i}
                style={[styles.dot, styles.dotIdle, { backgroundColor: theme.textTertiary }]}
              />
            ),
          )}
        </View>
        <Button label={current.button} onPress={onButton} />
      </View>
    </ThemedView>
  );
}

/** Figma frames Intro 1, 2, 3 (390 × 844). */
const FRAME_PADDING_TOP = 56;
const FRAME_PADDING_BOTTOM = 48;
const PICTURE_HEIGHT = 360;
const DOT_SIZE = 8;
const DOT_ACTIVE_WIDTH = 24;
const DOT_IDLE_OPACITY = 0.35;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: Spacing.three,
    justifyContent: 'space-between',
  },
  top: {
    gap: Spacing.four,
  },
  skipRow: {
    alignItems: 'flex-end',
  },
  picture: {
    width: '100%',
    height: PICTURE_HEIGHT,
    borderRadius: Radius.large,
  },
  copy: {
    gap: Spacing.two,
  },
  bottom: {
    gap: Spacing.four,
    alignItems: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  dot: {
    height: DOT_SIZE,
    borderRadius: Radius.small,
  },
  dotActive: {
    width: DOT_ACTIVE_WIDTH,
  },
  dotIdle: {
    width: DOT_SIZE,
    opacity: DOT_IDLE_OPACITY,
  },
});
