import { usePathname } from 'expo-router';
import { Tabs, TabList, TabTrigger, TabSlot } from 'expo-router/ui';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const TABS = [
  { name: 'index', href: '/', label: 'Home' },
  { name: 'gift-requests', href: '/gift-requests', label: 'My Gift Requests' },
  { name: 'profile', href: '/profile', label: 'Profile' },
] as const;

export default function AppTabs() {
  const pathname = usePathname();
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
            backgroundColor: theme.backgroundElement,
            borderTopColor: theme.backgroundSelected,
            paddingBottom: Math.max(insets.bottom, Spacing.two),
          },
        ]}>
        {TABS.map((tab) => {
          const selected = pathname === tab.href;

          return (
            <TabTrigger
              key={tab.name}
              name={tab.name}
              href={tab.href}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={styles.tab}>
              <ThemedView
                type={selected ? 'backgroundSelected' : 'backgroundElement'}
                style={styles.tabLabel}>
                <ThemedText
                  type="small"
                  themeColor={selected ? 'text' : 'textSecondary'}
                  style={styles.label}>
                  {tab.label}
                </ThemedText>
              </ThemedView>
            </TabTrigger>
          );
        })}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flex: 1,
  },
  slot: {
    flex: 1,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    marginHorizontal: Spacing.one,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.two,
  },
  label: {
    textAlign: 'center',
  },
});
