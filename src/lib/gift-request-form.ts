import type { GiftingTier, Occasion, RecipientRelation } from '@/lib/api/gift-requests';

/**
 * The gift request form (T-02-09): its answers, the checks of each step and the fields they are
 * sent in. Nothing here calls the server; the answers go with the one sending call of T-02-12
 * (POST /api/v1/gift-requests, the Backend Result of T-02-07).
 */

export type Gender = 'female' | 'male';

export type GiftRequestAnswers = {
  // Step 1, Occasion
  occasion: Occasion | null;
  occasionOther: string;
  /** YYYY-MM-DD, a day of the phone's calendar */
  occasionDate: string | null;
  // Step 2, Recipient
  recipientRelation: RecipientRelation | null;
  recipientRelationOther: string;
  /** As typed; checked at "Next" and sent as a number. */
  recipientAge: string;
  recipientGender: Gender | null;
  // Step 3, Preferences
  likes: string;
  hobbies: string;
  avoid: string;
  // Step 4, Inspiration (T-02-10) — everything optional
  inspirationText: string;
  /** In the order they were added; sent in that order as the file parts "photos" (T-02-07). */
  inspirationPhotos: readonly InspirationPhoto[];
  /** Added links, each already starting with http:// or https:// (F-02 BR-24). */
  inspirationLinks: readonly string[];
  /** What is typed in the link field and not added yet; kept when the customer moves between steps. */
  inspirationLinkDraft: string;
  // Step 5, Gifting tier (T-02-11) — required
  tier: GiftingTier | null;
};

/** A photo chosen on the phone, kept until the sending of T-02-12 uploads it. */
export type InspirationPhoto = {
  /** A file on the phone (file:// or ph://), shown as the thumbnail and read at the sending. */
  uri: string;
  /** As the phone reports it; the server reads the real type from the file's bytes (T-02-07). */
  mimeType: string | null;
  fileName: string | null;
  fileSize: number | null;
};

export const EMPTY_ANSWERS: GiftRequestAnswers = {
  occasion: null,
  occasionOther: '',
  occasionDate: null,
  recipientRelation: null,
  recipientRelationOther: '',
  recipientAge: '',
  recipientGender: null,
  likes: '',
  hobbies: '',
  avoid: '',
  inspirationText: '',
  inspirationPhotos: [],
  inspirationLinks: [],
  inspirationLinkDraft: '',
  tier: null,
};

/** The six steps, in this order (F-02 BR-4). Steps 4–6 are built in T-02-10, T-02-11, T-02-12. */
export const STEP_TITLES = [
  'Occasion',
  'Recipient',
  'Preferences',
  'Inspiration',
  'Gifting tier',
  'Summary',
] as const;
export const STEP_COUNT = STEP_TITLES.length;

/** The chips, in the order of the card; the words are those of the frames. */
export const OCCASION_CHOICES: readonly { value: Occasion; label: string }[] = [
  { value: 'birthday', label: 'Birthday' },
  { value: 'anniversary', label: 'Anniversary' },
  { value: 'wedding', label: 'Wedding' },
  { value: 'new_baby', label: 'New baby' },
  { value: 'graduation', label: 'Graduation' },
  { value: 'holiday', label: 'Holiday' },
  { value: 'thank_you', label: 'Thank you' },
  { value: 'corporate', label: 'Corporate' },
  { value: 'other', label: 'Other' },
];

export const RECIPIENT_CHOICES: readonly { value: RecipientRelation; label: string }[] = [
  { value: 'partner', label: 'Partner' },
  { value: 'parent', label: 'Parent' },
  { value: 'child', label: 'Child' },
  { value: 'sibling', label: 'Sibling' },
  { value: 'friend', label: 'Friend' },
  { value: 'colleague', label: 'Colleague' },
  { value: 'client', label: 'Client' },
  { value: 'other', label: 'Other' },
];

export const GENDER_CHOICES: readonly { value: Gender; label: string }[] = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
];

/** The text fields stop at these lengths (the limits of the server, T-02-07). */
export const OTHER_MAX_LENGTH = 100;
export const PREFERENCE_MAX_LENGTH = 500;
export const AGE_MIN = 0;
export const AGE_MAX = 120;

/** The red texts under a marked field — exact, from the card and the frames. */
export const FieldError = {
  occasion: 'Choose an occasion.',
  occasionOther: 'Enter the occasion.',
  occasionDate: 'Choose a date.',
  recipientRelation: 'Choose who they are to you.',
  recipientRelationOther: 'Enter who they are to you.',
  ageEmpty: 'Enter an age.',
  ageRange: 'Enter an age from 0 to 120.',
  likes: 'Tell us what they like.',
  tier: 'Choose a gifting tier.',
} as const;

export type FieldName =
  | 'occasion'
  | 'occasionOther'
  | 'occasionDate'
  | 'recipientRelation'
  | 'recipientRelationOther'
  | 'recipientAge'
  | 'likes'
  | 'tier';

export type StepErrors = Partial<Record<FieldName, string>>;

/** A text counts as empty when it holds only spaces (the server trims the outer spaces). */
function isBlank(text: string): boolean {
  return text.trim().length === 0;
}

/** The age as a whole number from 0 to 120, or null when it is not one ("2.5", "-1", "121", "abc"). */
export function parseAge(text: string): number | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= AGE_MIN && n <= AGE_MAX ? n : null;
}

/**
 * The required fields of a step that are empty or not valid, with their texts (F-02 BR-7, BR-23).
 * Steps 4 and 6 have nothing required and answer {}.
 */
export function validateStep(step: number, a: GiftRequestAnswers): StepErrors {
  const errors: StepErrors = {};
  if (step === 1) {
    if (!a.occasion) errors.occasion = FieldError.occasion;
    else if (a.occasion === 'other' && isBlank(a.occasionOther))
      errors.occasionOther = FieldError.occasionOther;
    if (!a.occasionDate) errors.occasionDate = FieldError.occasionDate;
  } else if (step === 2) {
    if (!a.recipientRelation) errors.recipientRelation = FieldError.recipientRelation;
    else if (a.recipientRelation === 'other' && isBlank(a.recipientRelationOther))
      errors.recipientRelationOther = FieldError.recipientRelationOther;
    if (isBlank(a.recipientAge)) errors.recipientAge = FieldError.ageEmpty;
    else if (parseAge(a.recipientAge) === null) errors.recipientAge = FieldError.ageRange;
  } else if (step === 3) {
    if (isBlank(a.likes)) errors.likes = FieldError.likes;
  } else if (step === 5) {
    if (!a.tier) errors.tier = FieldError.tier;
  }
  return errors;
}

/** True when the customer has entered anything — "×" then asks before leaving (F-02 BR-8). */
export function hasAnswers(a: GiftRequestAnswers): boolean {
  return (Object.keys(EMPTY_ANSWERS) as (keyof GiftRequestAnswers)[]).some((k) => {
    const value = a[k];
    // A list counts by what is in it: photos added and all taken out again leave nothing entered.
    return Array.isArray(value) ? value.length > 0 : value !== EMPTY_ANSWERS[k];
  });
}

// ---- Step 4, Inspiration (T-02-10; F-02 BR-10, BR-24, BR-26) ----

/** Up to 500 characters of text, 3 photos and 3 links (F-02 BR-10). */
export const INSPIRATION_TEXT_MAX_LENGTH = 500;
export const INSPIRATION_PHOTOS_MAX = 3;
export const INSPIRATION_LINKS_MAX = 3;

/** Exact, from the card and the frame "Link not a web address". */
export const LINK_NOT_A_WEB_ADDRESS = 'Enter a web address, for example https://example.com.';

const HAS_SCHEME = /^https?:\/\//i;
/**
 * http(s)://, a host of at least two dot-separated parts (letters of any script, digits, "-"),
 * an optional port, then an optional path, query or fragment; no spaces anywhere.
 * The card gives examples only (example.com/watch, https://example.com/watch) and leaves the
 * exact check open (T-02-10 Out of scope, "Not decided") — this is the narrowest reading that
 * accepts both and refuses text that is not an address. Raised with the PM.
 */
const WEB_ADDRESS = /^https?:\/\/[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+(:\d{1,5})?([/?#]\S*)?$/iu;

/**
 * The link as it is kept and sent, or null when it is not a web address. An address typed
 * without http:// or https:// gets https:// in front (F-02 BR-24): "example.com/watch" →
 * "https://example.com/watch".
 */
export function toWebAddress(typed: string): string | null {
  const text = typed.trim();
  if (text.length === 0) return null;
  const withScheme = HAS_SCHEME.test(text) ? text : `https://${text}`;
  return WEB_ADDRESS.test(withScheme) ? withScheme : null;
}

/** The inspiration as the sending call of T-02-12 takes it (T-02-07 Result). */
export type InspirationPayload = {
  /** Left out when empty: an empty text counts as not given. */
  inspirationText?: string;
  /** [] when none. */
  inspirationLinks: string[];
};

export function toInspirationPayload(a: GiftRequestAnswers): InspirationPayload {
  const payload: InspirationPayload = { inspirationLinks: [...a.inspirationLinks] };
  if (!isBlank(a.inspirationText)) payload.inspirationText = a.inspirationText.trim();
  return payload;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** A Date as the calendar day of the phone, YYYY-MM-DD (F-02 BR-28: "today" is the phone's). */
export function toLocalISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** YYYY-MM-DD → a Date at local midnight of that day. */
export function fromLocalISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Today on the phone, at local midnight — the first day the date picker offers. */
export function startOfToday(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** The IANA time zone of the phone, for example Asia/Yerevan; the server counts "today" in it. */
export function phoneTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The fields of steps 1 to 3 as the sending call of T-02-12 takes them (T-02-07 Result). */
export type StepsOneToThreePayload = {
  occasion: Occasion;
  occasionOther?: string;
  occasionDate: string;
  timeZone: string;
  recipientRelation: RecipientRelation;
  recipientRelationOther?: string;
  recipientAge: number;
  recipientGender: Gender | null;
  likes: string;
  hobbies?: string;
  avoid?: string;
};

/**
 * The answers of steps 1 to 3, ready to send. An "Other" text goes only with Other (the server
 * refuses it otherwise); empty optional texts are left out. Call only after every step passed
 * validateStep.
 */
export function toStepsOneToThreePayload(
  a: GiftRequestAnswers,
  timeZone: string = phoneTimeZone(),
): StepsOneToThreePayload {
  if (!a.occasion || !a.occasionDate || !a.recipientRelation) {
    throw new Error('toStepsOneToThreePayload: a required answer of steps 1–3 is missing');
  }
  const age = parseAge(a.recipientAge);
  if (age === null) throw new Error('toStepsOneToThreePayload: the age is not valid');

  const payload: StepsOneToThreePayload = {
    occasion: a.occasion,
    occasionDate: a.occasionDate,
    timeZone,
    recipientRelation: a.recipientRelation,
    recipientAge: age,
    recipientGender: a.recipientGender,
    likes: a.likes.trim(),
  };
  if (a.occasion === 'other') payload.occasionOther = a.occasionOther.trim();
  if (a.recipientRelation === 'other') payload.recipientRelationOther = a.recipientRelationOther.trim();
  if (!isBlank(a.hobbies)) payload.hobbies = a.hobbies.trim();
  if (!isBlank(a.avoid)) payload.avoid = a.avoid.trim();
  return payload;
}

// ---- Step 5, Gifting tier (T-02-11; F-02 BR-11, BR-12) ----

/** The three tiers, lowest to highest; the texts are word for word from the card and the frames. */
export const TIER_CHOICES: readonly {
  value: GiftingTier;
  name: string;
  description: string;
  budget: string;
}[] = [
  { value: 'classic', name: 'Classic', description: 'A refined gift for a special occasion.', budget: 'Up to $1,000' },
  {
    value: 'signature',
    name: 'Signature',
    description: 'A distinctive gift, with a consultation with your concierge if you wish.',
    budget: '$1,000 to $3,000',
  },
  {
    value: 'prestige',
    name: 'Prestige',
    description: 'Our most exclusive gifts, with a consultation with your concierge if you wish.',
    budget: 'Over $3,000',
  },
];

export function tierChoice(tier: GiftingTier) {
  return TIER_CHOICES.find((t) => t.value === tier)!;
}

// ---- Step 6, Summary and sending (T-02-12; F-02 BR-5, BR-9, BR-24, BR-27, BR-28) ----

/**
 * The occasion as the Summary shows it: the chip's word, or the text typed with "Other".
 * How an "Other" text is written is not decided on the card (T-02-12 Out of scope); the app shows
 * the text as typed until the PM decides.
 */
export function occasionText(a: GiftRequestAnswers): string {
  if (a.occasion === 'other') return a.occasionOther.trim();
  return OCCASION_CHOICES.find((c) => c.value === a.occasion)?.label ?? '';
}

export function relationText(a: GiftRequestAnswers): string {
  if (a.recipientRelation === 'other') return a.recipientRelationOther.trim();
  return RECIPIENT_CHOICES.find((c) => c.value === a.recipientRelation)?.label ?? '';
}

export function genderText(gender: Gender | null): string | null {
  return GENDER_CHOICES.find((c) => c.value === gender)?.label ?? null;
}

/** A link as the Summary row shows it: without http(s):// (the frame "example.com/…"). */
export function linkText(address: string): string {
  return address.replace(HAS_SCHEME, '');
}

/** True when the customer gave any inspiration; otherwise the group is left out of the Summary. */
export function hasInspiration(a: GiftRequestAnswers): boolean {
  return !isBlank(a.inspirationText) || a.inspirationPhotos.length > 0 || a.inspirationLinks.length > 0;
}

/** An optional text as the Summary shows it, or null when it was left empty (then it is left out). */
export function optionalText(text: string): string | null {
  return isBlank(text) ? null : text.trim();
}

/** The whole form as the "data" of POST /api/v1/gift-requests (T-02-07 Result). */
export type GiftRequestPayload = StepsOneToThreePayload &
  InspirationPayload & {
    formId: string;
    tier: GiftingTier;
  };

/** Every step passed: the answers ready to send, with the form's own number (F-02 BR-27). */
export function toGiftRequestPayload(
  a: GiftRequestAnswers,
  formId: string,
  timeZone: string = phoneTimeZone(),
): GiftRequestPayload {
  if (!a.tier) throw new Error('toGiftRequestPayload: the tier is missing');
  return {
    formId,
    ...toStepsOneToThreePayload(a, timeZone),
    ...toInspirationPayload(a),
    tier: a.tier,
  };
}

/** The first step whose checks fail, or null when the whole form can be sent. */
export function firstInvalidStep(a: GiftRequestAnswers): number | null {
  for (let step = 1; step <= STEP_COUNT; step += 1) {
    if (Object.keys(validateStep(step, a)).length > 0) return step;
  }
  return null;
}

/**
 * A new number for a form, made once when it is first sent and sent again with every new try
 * (F-02 BR-27): a UUID v4.
 */
export function newFormId(): string {
  const random = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID;
  if (typeof random === 'function') return random.call((globalThis as { crypto: object }).crypto);
  const hex = [...Array(32)].map(() => Math.floor(Math.random() * 16).toString(16));
  hex[12] = '4';
  hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const h = hex.join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
