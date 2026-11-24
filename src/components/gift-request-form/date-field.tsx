import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Radius, Spacing } from '@/constants/theme';
import { TextTapSlopBody } from '@/constants/touch';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { fromLocalISODate, startOfToday, toLocalISODate } from '@/lib/gift-request-form';
import { formatOccasionDate } from '@/lib/gift-request-format';

import { DateWheel } from './date-wheel';

const CALENDAR_ICON = require('@/assets/images/icons/calendar.svg');
const LABEL = 'Date of the occasion';

/**
 * Step 1, "Date of the occasion" (Figma "Field - Date of the occasion"): a field with a calendar
 * icon. A tap opens the phone's own date picker in a bottom sheet titled "Date of the occasion"
 * with "Done"; it starts at today (or at the day already chosen) and offers no past day.
 */
export function DateField({
  value,
  onChange,
  error,
}: {
  /** YYYY-MM-DD or null */
  value: string | null;
  onChange: (iso: string) => void;
  error?: string;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.field}>
      <ThemedText type="bodySMedium">{LABEL}</ThemedText>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={LABEL}
        accessibilityValue={value ? { text: formatOccasionDate(value) } : undefined}
        testID="date field"
        style={[styles.box, { backgroundColor: theme.background, borderColor: error ? theme.danger : theme.border }]}>
        <ThemedText type="bodyRegular" style={styles.value}>
          {value ? formatOccasionDate(value) : ''}
        </ThemedText>
        <Image source={CALENDAR_ICON} style={styles.icon} contentFit="contain" />
      </Pressable>
      {error ? (
        <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
      {open ? (
        <DateSheet
          initial={value}
          onDone={(iso) => {
            onChange(iso);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}

/** Figma "Bottom sheet" (10:2294): radius 12 on top, padding 16 / 16 / 48, header 20/28 + "Done". */
function DateSheet({
  initial,
  onDone,
  onClose,
}: {
  initial: string | null;
  onDone: (iso: string) => void;
  onClose: () => void;
}) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  // "Today" is read when the sheet opens, in the phone's time zone (F-02 BR-28).
  const [today] = useState(() => startOfToday());
  const [day, setDay] = useState(() => {
    const chosen = initial ? fromLocalISODate(initial) : null;
    return chosen && chosen >= today ? chosen : today;
  });

  return (
    <BottomSheet onClose={onClose} style={styles.sheet} testID="date sheet">
      <View style={styles.header}>
        <ThemedText type="headingS" accessibilityRole="header">
          {LABEL}
        </ThemedText>
        <Pressable
          onPress={() => onDone(toLocalISODate(day))}
          accessibilityRole="button"
          hitSlop={TextTapSlopBody}>
          <ThemedText type="body" themeColor="accent">
            Done
          </ThemedText>
        </Pressable>
      </View>
      <DateWheel value={day} minimumDate={today} onChange={setDay} colorScheme={scheme} />
    </BottomSheet>
  );
}

const INPUT_HEIGHT = 48;
const ICON_SIZE = 20;

const styles = StyleSheet.create({
  field: {
    gap: Spacing.two,
  },
  box: {
    height: INPUT_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.medium,
    paddingHorizontal: Spacing.three,
  },
  value: {
    flex: 1,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  // Figma "Bottom sheet" (10:2294): 16 above the header, 16 between the header and the wheel.
  sheet: {
    paddingTop: Spacing.three,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
