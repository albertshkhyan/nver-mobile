import { get } from './client';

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
