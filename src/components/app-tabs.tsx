import { Image } from 'expo-image';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentRef, Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * T-01-11 — the navigation menu: the bar at the bottom of Home, My Gift Requests and Profile
 * (Figma "Navigation bar", company 61:58, with "Open" = Home / My Gift Requests / Profile).
 * Screens opened from these three live outside the (tabs) group, so the bar is not shown on them.
 * A tap on the item of the screen already open does nothing more (not decided on the card).
 */
const ITEMS = [
  {
    name: 'index',
    href: '/',
    label: 'Home',
    icon: require('@/assets/images/icons/nav/home.svg'),
    iconOpen: require('@/assets/images/icons/nav/home-active.svg'),
  },
  {
    name: 'gift-requests',
    href: '/gift-requests',
    label: 'My Gift Requests',
    icon: require('@/assets/images/icons/nav/gift.svg'),
    iconOpen: require('@/assets/images/icons/nav/gift-active.svg'),
  },
  {
    name: 'profile',
    href: '/profile',
    label: 'Profile',
    icon: require('@/assets/images/icons/nav/person.svg'),
    iconOpen: require('@/assets/images/icons/nav/person-active.svg'),
  },
] as const;

type Item = (typeof ITEMS)[number];

export default function AppTabs() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.slot} />
      <TabList
        accessibilityRole="tablist"
        style={[
          styles.bar,
          {
            backgroundColor: theme.background,
            borderTopColor: theme.border,
            // The frame keeps 24 under the labels; on phones with a home indicator, at least that.
            paddingBottom: Math.max(BAR_PADDING_BOTTOM, insets.bottom),
          },
        ]}>
        {ITEMS.map((item) => (
          <TabTrigger key={item.name} name={item.name} href={item.href} asChild>
            <NavItem item={item} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

type NavItemProps = TabTriggerSlotProps & { item: Item; ref?: Ref<ComponentRef<typeof Pressable>> };

function NavItem({ item, isFocused, ref, ...pressable }: NavItemProps) {
  return (
    <Pressable
      ref={ref}
      {...pressable}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={item.label}
      style={styles.item}>
      <Image source={isFocused ? item.iconOpen : item.icon} style={styles.icon} />
      <View>
        <ThemedText
          type="captionMedium"
          themeColor={isFocused ? 'text' : 'textSecondary'}
          style={styles.label}
          numberOfLines={1}>
          {item.label}
        </ThemedText>
      </View>
    </Pressable>
  );
}

/** Figma "Navigation bar": 80 high = 12 + icon 24 + 4 + label 16 + 24. */
const BAR_PADDING_TOP = 12;
const BAR_PADDING_BOTTOM = 24;
const ICON_SIZE = 24;

const styles = StyleSheet.create({
  tabs: {
    flex: 1,
  },
  slot: {
    flex: 1,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: BAR_PADDING_TOP,
    borderTopWidth: 1,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  label: {
    textAlign: 'center',
  },
});
