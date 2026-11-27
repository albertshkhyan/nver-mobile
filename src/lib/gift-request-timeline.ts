import type { GiftRequestStatus } from '@/lib/api/gift-requests';
import { StatusLabel } from '@/lib/gift-request-format';

/**
 * The timeline of section 1 of the request details (T-05-07; F-05 BR-1, BR-2, BR-11, BR-13):
 * which stages are shown, and how each looks. The server gives every status reached with the
 * moment it was reached (T-05-05 Result); the app only places them.
 */

/** The six stages, in their order (F-05 BR-2). Canceled is not a stage of its own. */
export const STAGES = [
  'registered',
  'in_progress',
  'approved',
  'preparing',
  'ready_for_pickup',
  'completed',
] as const satisfies readonly GiftRequestStatus[];

/** Figma component "Timeline stage" (150:5878). */
export type StageState = 'reached' | 'current' | 'ahead' | 'canceled';

export type TimelineEntry = { status: GiftRequestStatus; reachedAt: string };

export type TimelineStage = {
  status: GiftRequestStatus;
  label: string;
  state: StageState;
  /** The moment it was reached (ISO 8601, UTC), or null for a stage ahead or one with no date. */
  reachedAt: string | null;
};

/**
 * The stages to draw for a gift request in `status` with the `timeline` of the server.
 * - Not cancelled: the six stages; the ones before the status are reached, the status is the
 *   current stage, the ones after it are ahead with no date.
 * - Canceled: the stages it reached, then "Canceled"; no stage after it.
 * A reached status the server has no date for is still shown as reached, without a date
 * (gift requests set by hand while testing — T-05-05 "Differs from the card").
 */
export function timelineStages(status: GiftRequestStatus, timeline: readonly TimelineEntry[]): TimelineStage[] {
  const dateOf = (s: GiftRequestStatus) => timeline.find((e) => e.status === s)?.reachedAt ?? null;

  if (status === 'canceled') {
    const reached = STAGES.filter((s) => timeline.some((e) => e.status === s)).map(
      (s): TimelineStage => ({ status: s, label: StatusLabel[s], state: 'reached', reachedAt: dateOf(s) }),
    );
    return [
      ...reached,
      { status: 'canceled', label: StatusLabel.canceled, state: 'canceled', reachedAt: dateOf('canceled') },
    ];
  }

  const current = STAGES.indexOf(status);
  return STAGES.map((s, i): TimelineStage => {
    const state: StageState = i < current ? 'reached' : i === current ? 'current' : 'ahead';
    return { status: s, label: StatusLabel[s], state, reachedAt: state === 'ahead' ? null : dateOf(s) };
  });
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * "24 November 2026, 14:05": day, month in full, year, 24-hour time — in the time zone of the
 * phone, so the same moment reads in each device's own time (F-05 BR-17).
 */
export function formatReachedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The line under the pill of a cancelled gift request that was paid (F-05 BR-15). */
export const REFUNDED_IN_FULL = 'Your payment is refunded in full.';
