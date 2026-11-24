import type { DateWheelProps } from './date-wheel.types';

/**
 * Web and tests: no native picker. The mobile app uses date-wheel.ios.tsx and
 * date-wheel.android.tsx; this stand-in only keeps the sheet usable elsewhere.
 */
export function DateWheel(_props: DateWheelProps) {
  return null;
}
