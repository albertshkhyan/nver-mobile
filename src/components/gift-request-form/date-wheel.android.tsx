import { DateTimePicker, Host } from '@expo/ui/jetpack-compose';

import { useTheme } from '@/hooks/use-theme';
import { toLocalISODate } from '@/lib/gift-request-form';

import type { DateWheelProps } from './date-wheel.types';

/**
 * Android: the phone's own date picker (Material 3), inline in the sheet; no day before
 * `minimumDate`. Android has no date wheel of its own, so the calendar of the system is used.
 */
export function DateWheel({ value, minimumDate, onChange, colorScheme }: DateWheelProps) {
  const theme = useTheme();
  return (
    <Host matchContents={{ vertical: true }} colorScheme={colorScheme} style={{ alignSelf: 'stretch' }}>
      <DateTimePicker
        // The Compose picker reads the day in UTC: pass the phone's calendar day as such.
        initialDate={`${toLocalISODate(value)}T00:00:00.000Z`}
        displayedComponents="date"
        variant="picker"
        showVariantToggle={false}
        showTitle={false}
        // The sheet already names the field; the picker's own headline would repeat the day.
        showHeadline={false}
        // The palette of the sheet (color/bg/default, charcoal for the chosen day) instead of
        // the Material default lilac.
        elementColors={{
          containerColor: theme.background,
          selectedDayContainerColor: theme.backgroundInverse,
          selectedDayContentColor: theme.textOnInverse,
          todayDateBorderColor: theme.backgroundInverse,
          todayContentColor: theme.text,
          selectedYearContainerColor: theme.backgroundInverse,
          selectedYearContentColor: theme.textOnInverse,
          dividerColor: theme.border,
        }}
        selectableDates={{ start: new Date(`${toLocalISODate(minimumDate)}T00:00:00.000Z`) }}
        onDateSelected={(date) => {
          if (!date) return;
          // Back from UTC midnight to the same calendar day at local midnight.
          onChange(new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
        }}
      />
    </Host>
  );
}
