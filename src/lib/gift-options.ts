import type { GiftOption, GiftRequestStatus } from '@/lib/api/gift-requests';

/**
 * Section 5 of the request details, the gift options (T-03-09; F-03 BR-2, BR-8, BR-12, BR-13):
 * what the section shows for the status of the gift request and its gift options.
 */
export type GiftOptionsView =
  /** Not on the screen: a Canceled gift request that never had a gift option. */
  | { kind: 'hidden' }
  /** The grey box "Your concierge is preparing …": no gift option yet, or still Registered. */
  | { kind: 'empty' }
  /**
   * The cards. selectable: In Progress, each card with "Select this option". read-only: from
   * Approved on, and a Canceled one — the paid gift option marked "Selected".
   */
  | { kind: 'cards'; mode: 'selectable' | 'read-only'; items: GiftOption[] };

export const EMPTY_GIFT_OPTIONS_TEXT =
  'Your concierge is preparing up to three gift options. They will appear here.';

const READ_ONLY: readonly GiftRequestStatus[] = ['approved', 'preparing', 'ready_for_pickup', 'completed'];

export function giftOptionsView(status: GiftRequestStatus, items: readonly GiftOption[]): GiftOptionsView {
  if (status === 'canceled') {
    // A Canceled one that was not paid but has gift options is not decided on the card (T-03-09
    // Out of scope); it shows them read only, as a paid one does, until the PM decides.
    return items.length === 0 ? { kind: 'hidden' } : { kind: 'cards', mode: 'read-only', items: [...items] };
  }
  if (status === 'registered' || items.length === 0) return { kind: 'empty' };
  return { kind: 'cards', mode: READ_ONLY.includes(status) ? 'read-only' : 'selectable', items: [...items] };
}

/** Whole US dollars written like "$1,250" (F-03 BR-16). */
export function formatPriceUsd(amount: number): string {
  const whole = Math.round(amount);
  return `$${String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}
