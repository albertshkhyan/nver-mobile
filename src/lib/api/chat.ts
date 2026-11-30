import { get, post, type UploadFile } from '@/lib/api/client';
import type { GiftOption } from '@/lib/api/gift-requests';

/**
 * The chat of a gift request — the Backend Results of T-07-03 (messages) and T-07-04 (real time,
 * read marks). Every admin is "concierge"; the customer paths carry no admin name or e-mail.
 */
export type ChatMessage = {
  id: string;
  /** consultation_requested: the line "Consultation requested" from the customer (T-08-02). */
  kind: 'text' | 'photo' | 'gift_option' | 'consultation_requested';
  from: 'customer' | 'concierge';
  text: string | null;
  /** url is the protected photo path of the message. */
  photo: { contentType: string; sizeBytes: number; url: string } | null;
  /** The gift option as it is now; null with kind gift_option when it was deleted. */
  giftOption: GiftOption | null;
  sentAt: string;
};

export type Chat = {
  /** false once the gift request is Completed or Canceled: reading only. */
  canSend: boolean;
  /** The oldest first. */
  items: ChatMessage[];
};

export const CHAT_TEXT_MAX_LENGTH = 1000;

const base = (giftRequestId: string) => `/api/v1/gift-requests/${encodeURIComponent(giftRequestId)}/chat`;

/** GET …/chat/messages — opening the chat; it also marks it read up to these messages. */
export function getChat(giftRequestId: string): Promise<Chat> {
  return get<Chat>(`${base(giftRequestId)}/messages`);
}

/**
 * POST …/chat/messages with a text of up to 1,000 characters. Refusals: 409 CHAT_CLOSED,
 * 400 VALIDATION_FAILED, 404 GIFT_REQUEST_NOT_FOUND.
 */
export function sendChatText(giftRequestId: string, text: string): Promise<ChatMessage> {
  return post<ChatMessage>(`${base(giftRequestId)}/messages`, { auth: true, body: { text } });
}

/**
 * POST …/chat/messages with one photo (JPEG, PNG, HEIC or WebP, up to 10 MB). Refusals as for a
 * text, and 413 PHOTO_TOO_LARGE, 415 PHOTO_TYPE_NOT_ALLOWED.
 */
export function sendChatPhoto(giftRequestId: string, photo: UploadFile): Promise<ChatMessage> {
  return post<ChatMessage>(`${base(giftRequestId)}/messages`, {
    auth: true,
    files: { field: 'photo', dataField: 'data', items: [photo] },
  });
}

/** POST …/chat/read — marks a message that arrived while the chat is open as read; 204. */
export function markChatRead(giftRequestId: string): Promise<void> {
  return post<void>(`${base(giftRequestId)}/read`, { auth: true });
}
