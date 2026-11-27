import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GiftRequestRow } from '@/components/gift-request-row';
import { Skeleton, StandardState } from '@/components/standard-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Radius, Spacing } from '@/constants/theme';
import { useScreenData } from '@/hooks/use-screen-data';
import { useTheme } from '@/hooks/use-theme';
import { listGiftRequests, type GiftRequestItem } from '@/lib/api/gift-requests';

const GIFT = require('@/assets/images/icons/nav/gift.svg');

type Tab = 'pending' | 'history';

/** The exact texts of the card and the frames (T-02-13). */
export const MyGiftRequestsText = {
  title: 'My Gift Requests',
  newRequest: 'New gift request',
  pending: 'Pending',
  history: 'History',
  pendingEmpty: 'No gift requests in progress.',
  historyEmpty: 'No completed or canceled gift requests.',
  noneTitle: 'No gift requests yet',
  noneText: 'Tell us about the occasion and your concierge will propose up to three gift options.',
} as const;

/** Figma component "Tabs" (110:539): two segments on a grey track, the open one white. */
function Tabs({ open, onOpen }: { open: Tab; onOpen: (tab: Tab) => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: theme.skeleton }]} accessibilityRole="tablist">
      {(['pending', 'history'] as const).map((tab) => {
        const selected = open === tab;
        return (
          <Pressable
            key={tab}
            onPress={() => onOpen(tab)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            testID={`tab ${tab}`}
            style={[styles.segment, selected ? [styles.segmentOpen, { backgroundColor: theme.background }] : null]}>
            <ThemedText type="bodySMedium" themeColor={selected ? 'text' : 'textSecondary'}>
              {tab === 'pending' ? MyGiftRequestsText.pending : MyGiftRequestsText.history}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** No gift request at all (Figma 107:1455): the gift icon, the two texts and the button; no tabs. */
function NoGiftRequests() {
  const theme = useTheme();
  return (
    <View style={styles.none} testID="no gift requests">
      <Image source={GIFT} style={styles.noneIcon} tintColor={theme.textSecondary} />
      <ThemedText type="bodySemiBold" style={styles.center}>
        {MyGiftRequestsText.noneTitle}
      </ThemedText>
      <ThemedText type="bodySRegular" themeColor="textSecondary" style={styles.center}>
        {MyGiftRequestsText.noneText}
      </ThemedText>
      <Button label={MyGiftRequestsText.newRequest} onPress={openForm} style={styles.noneButton} />
    </View>
  );
}

const openForm = () => router.push('/new-request');
const openDetails = (item: GiftRequestItem) => router.push({ pathname: '/request/[id]', params: { id: item.id } });

function MyGiftRequestsSkeleton() {
  return (
    <View style={styles.skeleton}>
      <Skeleton height={48} radius={Radius.medium} />
      <Skeleton height={32} radius={Radius.medium} />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} height={64} radius={Radius.medium} />
      ))}
    </View>
  );
}

/**
 * "My Gift Requests" (T-02-13; Figma 110:541, 110:599, 110:642, 110:672, 107:1455): the title,
 * "New gift request" (always there, opens the form at step 1), the tabs Pending and History, and
 * the rows of the open tab, the newest on top. The server's `group` says which tab a gift request
 * is in. A row opens its request details. No order ID. Pending is open whenever the screen opens.
 */
export default function GiftRequestsScreen() {
  const insets = useSafeAreaInsets();
  const { data, state } = useScreenData(listGiftRequests);
  const [tab, setTab] = useState<Tab>('pending');

  // "The Pending tab is open whenever the screen opens."
  useFocusEffect(useCallback(() => setTab('pending'), []));

  const rows = (data ?? []).filter((item) => item.group === tab);

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(FRAME_PADDING_TOP, insets.top + Spacing.two) },
        ]}>
        <ThemedText type="headingM" accessibilityRole="header">
          {MyGiftRequestsText.title}
        </ThemedText>
        <StandardState state={state} skeleton={<MyGiftRequestsSkeleton />}>
          {data && data.length === 0 ? (
            <NoGiftRequests />
          ) : data ? (
            <View style={styles.list}>
              <Button label={MyGiftRequestsText.newRequest} onPress={openForm} />
              <Tabs open={tab} onOpen={setTab} />
              {rows.length === 0 ? (
                <View style={styles.emptyTab}>
                  <ThemedText type="bodySRegular" themeColor="textSecondary" style={styles.center}>
                    {tab === 'pending' ? MyGiftRequestsText.pendingEmpty : MyGiftRequestsText.historyEmpty}
                  </ThemedText>
                </View>
              ) : (
                <View style={styles.rows} testID={`rows ${tab}`}>
                  {rows.map((item) => (
                    <GiftRequestRow key={item.id} item={item} onPress={() => openDetails(item)} />
                  ))}
                </View>
              )}
            </View>
          ) : null}
        </StandardState>
      </ScrollView>
    </ThemedView>
  );
}

/** Figma frames of the tab screens (390 × 844): the title starts 56 from the top. */
const FRAME_PADDING_TOP = 56;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.four,
  },
  list: {
    flex: 1,
    gap: Spacing.four,
  },
  rows: {
    gap: Spacing.two,
  },
  track: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.medium,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.one + 1,
    borderRadius: Radius.small + 2,
  },
  segmentOpen: {
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  emptyTab: {
    flex: 1,
    minHeight: 320,
    justifyContent: 'center',
  },
  none: {
    flex: 1,
    minHeight: 480,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.two,
  },
  noneIcon: {
    width: 40,
    height: 40,
    marginBottom: Spacing.two,
  },
  noneButton: {
    alignSelf: 'stretch',
    marginTop: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
  skeleton: {
    gap: Spacing.four,
  },
});
