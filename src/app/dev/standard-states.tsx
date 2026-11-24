import { useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StandardState, type ScreenState } from '@/components/standard-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useScreenState } from '@/hooks/use-screen-state';
import { useTheme } from '@/hooks/use-theme';

const STATES: ScreenState[] = ['loading', 'failed', 'offline'];

/**
 * Development-only preview of the standard states (T-01-08), laid out like Figma frames
 * 5:4, 5:32 and 5:38: a stand-in header, the content area, and a stand-in bottom bar.
 * Open nver:///dev/standard-states?state=failed — tap the header to cycle the states.
 * ?state=live shows what useScreenState picks for an idle screen: "No internet connection"
 * when the phone is offline, otherwise the content ("[Content]").
 */
export default function StandardStatesPreview() {
  const params = useLocalSearchParams<{ state?: string }>();
  if (params.state === 'live') return <LivePreview />;
  return <FixedPreview initial={STATES.find((s) => s === params.state) ?? 'loading'} />;
}

function LivePreview() {
  const state = useScreenState({ isLoading: false });
  return (
    <Frame>
      <StandardState state={state}>
        <ThemedText type="body">[Content]</ThemedText>
      </StandardState>
    </Frame>
  );
}

function FixedPreview({ initial }: { initial: ScreenState }) {
  const [state, setState] = useState<ScreenState>(initial);
  const next = () => setState(STATES[(STATES.indexOf(state) + 1) % STATES.length]);

  return (
    <Frame onHeaderPress={next}>
      <StandardState state={state} />
    </Frame>
  );
}

function Frame({ children, onHeaderPress }: { children: ReactNode; onHeaderPress?: () => void }) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <ThemedView style={styles.screen}>
      <Pressable
        onPress={onHeaderPress}
        style={[
          styles.header,
          { paddingTop: Math.max(HEADER_TOP, insets.top + Spacing.two), borderColor: theme.border },
        ]}>
        <ThemedText type="bodySemiBold">[Screen title]</ThemedText>
      </Pressable>
      <View style={styles.content}>{children}</View>
      <View style={[styles.bottomBar, { borderColor: theme.border }]} />
    </ThemedView>
  );
}

/** Figma frames 5:4 / 5:32 / 5:38: header padding-top 56, bottom bar 80 high. */
const HEADER_TOP = 56;
const BOTTOM_BAR_HEIGHT = 80;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.three,
    // Figma header is 96 high with its stroke inside: 56 + 24 title + 15 + 1 border.
    paddingBottom: Spacing.three - 1,
    borderBottomWidth: 1,
  },
  bottomBar: {
    height: BOTTOM_BAR_HEIGHT,
    borderTopWidth: 1,
  },
});
