import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet } from 'react-native';

import { HomeContent, HomeSkeleton, type HomeData } from '@/components/home-content';
import { StandardState } from '@/components/standard-state';
import { ThemedView } from '@/components/themed-view';
import { useScreenData } from '@/hooks/use-screen-data';
import { listGiftRequests } from '@/lib/api/gift-requests';
import { listHomeReviews } from '@/lib/api/reviews';
import { getMe } from '@/lib/api/users';
import { firstName } from '@/lib/gift-request-format';
import { askOnce } from '@/lib/push';

/**
 * The profile, the gift requests and the reviews (T-06-04). An empty reviews answer leaves part 4
 * out. A failed reviews request shows the standard error for the whole screen, like the other two
 * calls (success criterion 12) — the card leaves open whether it should hide part 4 instead.
 */
async function loadHome(): Promise<HomeData> {
  const [me, items, reviews] = await Promise.all([getMe(), listGiftRequests(), listHomeReviews()]);
  return {
    name: firstName(me.fullName),
    running: items.filter((item) => item.group === 'pending'),
    reviews,
  };
}

/** T-01-10 — the home screen (Figma 73:242, 73:106, 82:176, 82:271, 82:384). */
export default function HomeScreen() {
  const { data, state } = useScreenData(loadHome);

  // T-09-04: the first time a logged-in customer reaches the home screen, the phone asks for push
  // notifications — once on this phone.
  useFocusEffect(
    useCallback(() => {
      askOnce().catch(() => undefined);
    }, []),
  );

  return (
    <ThemedView style={styles.screen}>
      <StandardState state={state} skeleton={<HomeSkeleton />}>
        {data ? <HomeContent data={data} /> : null}
      </StandardState>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
