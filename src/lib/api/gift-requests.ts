import { get, post, type UploadFile } from './client';

/** GET /api/v1/gift-requests — the Backend Result of T-02-08. */
export type GiftRequestStatus =
  | 'registered'
  | 'in_progress'
  | 'approved'
  | 'preparing'
  | 'ready_for_pickup'
  | 'completed'
  | 'canceled';

export type Occasion =
  | 'birthday'
  | 'anniversary'
  | 'wedding'
  | 'new_baby'
  | 'graduation'
  | 'holiday'
  | 'thank_you'
  | 'corporate'
  | 'other';

export type RecipientRelation =
  | 'partner'
  | 'parent'
  | 'child'
  | 'sibling'
  | 'friend'
  | 'colleague'
  | 'client'
  | 'other';

export type GiftingTier = 'classic' | 'signature' | 'prestige';

export type GiftRequestItem = {
  id: string;
  status: GiftRequestStatus;
  group: 'pending' | 'history';
  occasion: Occasion;
  occasionOther: string | null;
  recipientRelation: RecipientRelation;
  recipientRelationOther: string | null;
  /** YYYY-MM-DD */
  occasionDate: string;
  hasUnreadMessage: boolean;
  createdAt: string;
};

/** All the customer's gift requests, the newest first; [] when there is none. */
export async function listGiftRequests(): Promise<GiftRequestItem[]> {
  const result = await get<{ items: GiftRequestItem[] }>('/api/v1/gift-requests');
  return result.items;
}

/** The answer 201 of POST /api/v1/gift-requests (T-02-07 Result) — what the app uses of it. */
export type CreatedGiftRequest = {
  id: string;
  status: GiftRequestStatus;
  createdAt: string;
};

/**
 * POST /api/v1/gift-requests (T-02-07) — sends the form once. With photos it is multipart:
 * "data" (the answers as JSON) and up to 3 "photos" in the order they were added; without photos
 * a plain JSON body. A new try of the same form carries the same formId, so the server gives back
 * the first gift request instead of making a second (F-02 BR-27).
 */
export function createGiftRequest(
  data: Record<string, unknown>,
  photos: readonly UploadFile[],
): Promise<CreatedGiftRequest> {
  return post<CreatedGiftRequest>('/api/v1/gift-requests', {
    auth: true,
    body: data,
    files: photos.length > 0 ? { field: 'photos', dataField: 'data', items: photos } : undefined,
  });
}

/** A photo of a gift request; `url` is its path on the API, fetched with the access token. */
export type GiftRequestPhoto = { id: string; contentType: string; sizeBytes: number; url: string };

/** GET /api/v1/gift-requests/{id} — the Backend Result of T-02-08. No order ID (F-02 BR-17). */
export type GiftRequestDetails = {
  id: string;
  status: GiftRequestStatus;
  occasion: Occasion;
  occasionOther: string | null;
  /** YYYY-MM-DD */
  occasionDate: string;
  recipientRelation: RecipientRelation;
  recipientRelationOther: string | null;
  recipientAge: number;
  recipientGender: 'female' | 'male' | null;
  likes: string;
  hobbies: string | null;
  avoid: string | null;
  inspirationText: string | null;
  inspirationLinks: string[];
  photos: GiftRequestPhoto[];
  tier: GiftingTier;
  createdAt: string;
  /** Every status reached, the oldest first, each with its moment in UTC (T-05-05). */
  timeline: { status: GiftRequestStatus; reachedAt: string }[];
  /** Set with the move to Ready for Pickup and kept after it; null before (T-05-05). */
  pickup: { address: string; note: string | null } | null;
  /** null when not paid; a cancelled paid one has its refund (T-05-06, T-04-03). */
  payment: { amountUsd: number; paidAt: string | null; refund: unknown } | null;
  /** A message from the concierge the customer has not read since last opening the chat (T-07-04). */
  hasUnreadMessage: boolean;
  /** When the customer asked for a consultation; null until then (T-08-02). */
  consultationRequestedAt: string | null;
};

/** One gift request of the customer; 404 GIFT_REQUEST_NOT_FOUND for another's or an unknown id. */
export function getGiftRequest(id: string): Promise<GiftRequestDetails> {
  return get<GiftRequestDetails>(`/api/v1/gift-requests/${encodeURIComponent(id)}`);
}

/** GET /api/v1/gift-requests/{id}/gift-options — the Backend Result of T-03-05. */
export type GiftOption = {
  id: string;
  title: string;
  description: string;
  /** Whole US dollars. */
  priceUsd: number;
  /** A new id whenever the image is replaced; `url` is fetched with the access token. */
  image: { id: string; contentType: string; sizeBytes: number; url: string };
  /** The gift option that was paid, from Approved on; false until then. */
  selected: boolean;
  /** Raised by every change of the gift option; the checkout sends back the one it showed (T-04-02). */
  version: number;
  createdAt: string;
  updatedAt: string;
};

/** The gift options of the customer's gift request, in the order they were created; [] when none. */
export async function listGiftOptions(giftRequestId: string): Promise<GiftOption[]> {
  const result = await get<{ items: GiftOption[] }>(
    `/api/v1/gift-requests/${encodeURIComponent(giftRequestId)}/gift-options`,
  );
  return result.items;
}

/** A comment of the customer on a gift option (T-03-06 Result). */
export type GiftOptionComment = { id: string; text: string; createdAt: string };

const optionPath = (giftRequestId: string, giftOptionId: string) =>
  `/api/v1/gift-requests/${encodeURIComponent(giftRequestId)}/gift-options/${encodeURIComponent(giftOptionId)}`;

/** The comments of one gift option, the oldest first; [] when none. */
export async function listComments(giftRequestId: string, giftOptionId: string): Promise<GiftOptionComment[]> {
  const result = await get<{ items: GiftOptionComment[] }>(`${optionPath(giftRequestId, giftOptionId)}/comments`);
  return result.items;
}

/**
 * Writes a comment, 1 to 500 characters (T-03-06): 201 with the comment. Refused: 400
 * VALIDATION_FAILED (empty or too long), 409 GIFT_REQUEST_NOT_IN_PROGRESS, 404 GIFT_OPTION_NOT_FOUND.
 */
export function writeComment(giftRequestId: string, giftOptionId: string, text: string): Promise<GiftOptionComment> {
  return post<GiftOptionComment>(`${optionPath(giftRequestId, giftOptionId)}/comments`, {
    auth: true,
    body: { text },
  });
}

/**
 * Asks for alternatives with an optional note of up to 500 characters (T-03-06): 201. Refused:
 * 409 GIFT_REQUEST_NOT_IN_PROGRESS, 409 GIFT_REQUEST_HAS_NO_GIFT_OPTIONS.
 */
export function askForAlternatives(
  giftRequestId: string,
  note: string | null,
): Promise<{ id: string; note: string | null; createdAt: string }> {
  return post(`/api/v1/gift-requests/${encodeURIComponent(giftRequestId)}/alternatives-requests`, {
    auth: true,
    body: { note },
  });
}

/** A payment of a gift option (T-04-02 Result). */
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'option_changed';
export type Payment = {
  id: string;
  status: PaymentStatus;
  giftOptionId: string;
  /** Exactly the price of the gift option. */
  amountUsd: number;
  paidAt: string | null;
};

/**
 * POST /api/v1/gift-requests/{id}/payments — pays for a gift option with the ConfirmationToken
 * that Stripe's payment sheet made; no amount is sent, the server takes the price. 201 with the
 * payment, and clientSecret only while the customer has to act (3-D Secure). Refused: 402
 * PAYMENT_FAILED, 409 GIFT_OPTION_CHANGED, 409 GIFT_REQUEST_NOT_IN_PROGRESS, 503 SERVICE_UNAVAILABLE.
 */
export function startPayment(
  giftRequestId: string,
  body: { giftOptionId: string; giftOptionVersion: number; confirmationTokenId: string },
): Promise<Payment & { clientSecret: string | null }> {
  return post(`/api/v1/gift-requests/${encodeURIComponent(giftRequestId)}/payments`, { auth: true, body });
}

/** GET …/payments/{paymentId} — the state of a payment, read until it is not pending. */
export function getPayment(giftRequestId: string, paymentId: string): Promise<Payment> {
  return get<Payment>(
    `/api/v1/gift-requests/${encodeURIComponent(giftRequestId)}/payments/${encodeURIComponent(paymentId)}`,
  );
}

/**
 * POST /api/v1/gift-requests/{id}/cancel — the customer cancels their gift request while it is
 * Registered, In Progress or Approved; no body, no reason (T-05-06 Result). 200 with the status
 * canceled, canceledAt and the payment (refunded in full when it was paid). Refused: 409
 * CANCEL_NOT_ALLOWED from Preparing on, 404 GIFT_REQUEST_NOT_FOUND.
 */
export function cancelGiftRequest(
  giftRequestId: string,
): Promise<{ id: string; status: 'canceled'; canceledAt: string; payment: GiftRequestDetails['payment'] }> {
  return post(`/api/v1/gift-requests/${encodeURIComponent(giftRequestId)}/cancel`, { auth: true });
}

/**
 * POST /api/v1/gift-requests/{giftRequestId}/consultation — the Backend Result of T-08-02. No body.
 * Refusals: 409 CONSULTATION_ALREADY_REQUESTED, CONSULTATION_NOT_IN_TIER (Classic),
 * CONSULTATION_NOT_IN_STATUS (Approved or later, Canceled); 404 GIFT_REQUEST_NOT_FOUND.
 */
export function askForConsultation(giftRequestId: string): Promise<{ requestedAt: string; chatMessageId: string }> {
  return post(`/api/v1/gift-requests/${encodeURIComponent(giftRequestId)}/consultation`, { auth: true });
}

/** The customer's review of a Completed gift request (the Backend Result of T-06-03). */
export type Review = {
  id: string;
  /** 1 to 5. */
  stars: number;
  /** null when none was written. */
  text: string | null;
  state: 'waiting' | 'approved' | 'rejected';
  createdAt: string;
};

/** GET /api/v1/gift-requests/{giftRequestId}/review — the review in any state, or null. */
export async function getReview(giftRequestId: string): Promise<Review | null> {
  const { review } = await get<{ review: Review | null }>(
    `/api/v1/gift-requests/${encodeURIComponent(giftRequestId)}/review`,
  );
  return review;
}

/**
 * POST /api/v1/gift-requests/{giftRequestId}/review — leaves the review; it starts as waiting.
 * Refusals: 409 GIFT_REQUEST_NOT_COMPLETED, 409 REVIEW_ALREADY_EXISTS, 400 VALIDATION_FAILED,
 * 404 GIFT_REQUEST_NOT_FOUND.
 */
export function sendReview(giftRequestId: string, stars: number, text: string | null): Promise<Review> {
  return post(`/api/v1/gift-requests/${encodeURIComponent(giftRequestId)}/review`, {
    auth: true,
    body: { stars, text },
  });
}
