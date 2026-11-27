import type {
  GiftRequestItem,
  GiftRequestStatus,
  Occasion,
  RecipientRelation,
} from '@/lib/api/gift-requests';

/**
 * The words shown for the values of occasion and recipientRelation. The cards leave them "not
 * decided" for the rows (T-01-10, Out of scope); these are the chip labels of the form, in the
 * same order as the values (T-02-09, steps Occasion and Recipient).
 */
export const OccasionLabel: Record<Occasion, string> = {
  birthday: 'Birthday',
  anniversary: 'Anniversary',
  wedding: 'Wedding',
  new_baby: 'New baby',
  graduation: 'Graduation',
  holiday: 'Holiday',
  thank_you: 'Thank you',
  corporate: 'Corporate',
  other: 'Other',
};

export const RecipientLabel: Record<RecipientRelation, string> = {
  partner: 'Partner',
  parent: 'Parent',
  child: 'Child',
  sibling: 'Sibling',
  friend: 'Friend',
  colleague: 'Colleague',
  client: 'Client',
  other: 'Other',
};

/** The status words of the pills (Figma "Gift request row"; F-02 BR-16). */
export const StatusLabel: Record<GiftRequestStatus, string> = {
  registered: 'Registered',
  in_progress: 'In Progress',
  approved: 'Approved',
  preparing: 'Preparing',
  ready_for_pickup: 'Ready for Pickup',
  completed: 'Completed',
  canceled: 'Canceled',
};

/** "occasion · who the gift is for"; "other" shows the text the customer typed. */
export function occasionAndRecipient(
  item: Pick<GiftRequestItem, 'occasion' | 'occasionOther' | 'recipientRelation' | 'recipientRelationOther'>,
): string {
  const occasion =
    item.occasion === 'other' && item.occasionOther
      ? item.occasionOther
      : OccasionLabel[item.occasion];
  const recipient =
    item.recipientRelation === 'other' && item.recipientRelationOther
      ? item.recipientRelationOther
      : RecipientLabel[item.recipientRelation];
  return `${occasion} · ${recipient}`;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "2027-02-14" → "14 February 2027". Read as a calendar date, with no time zone. */
export function formatOccasionDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d || m > 12) return date;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** The first word of the name — "Anna Petrosyan" → "Anna" (F-01 BR-8). */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}
