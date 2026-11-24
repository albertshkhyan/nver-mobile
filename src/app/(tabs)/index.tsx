import { StyleSheet } from 'react-native';

import { HomeContent, HomeSkeleton, type HomeData } from '@/components/home-content';
import { StandardState } from '@/components/standard-state';
import { ThemedView } from '@/components/themed-view';
import { useScreenData } from '@/hooks/use-screen-data';
import { listGiftRequests } from '@/lib/api/gift-requests';
import { getMe } from '@/lib/api/users';
import { firstName } from '@/lib/gift-request-format';

/**
 * The reviews have no endpoint yet (T-06-04 has no Result): until then there is no approved
 * review to show, so part 4 is not shown (T-01-10: no approved review → part 4 hidden).
 */
async function loadHome(): Promise<HomeData> {
  const [me, items] = await Promise.all([getMe(), listGiftRequests()]);
  return {
    name: firstName(me.fullName),
    running: items.filter((item) => item.group === 'pending'),
    reviews: [],
  };
}

/** T-01-10 — the home screen (Figma 73:242, 73:106, 82:176, 82:271, 82:384). */
export default function HomeScreen() {
  const { data, state } = useScreenData(loadHome);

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
