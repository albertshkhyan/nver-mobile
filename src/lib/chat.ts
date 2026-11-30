import type { ChatMessage } from '@/lib/api/chat';
import type { UploadFile } from '@/lib/api/client';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n: number) => String(n).padStart(2, '0');

/** "14:05" in the phone's time zone (F-07 BR-12, F-05 BR-17). */
export function formatChatTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "24 November 2026" in the phone's time zone: the line where the day changes. */
export function formatChatDay(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** A message of the customer on its way, or not sent (then "Not sent" and "Try again"). */
export type PendingMessage = { localId: string; sentAt: string; failed: boolean } & (
  | { kind: 'text'; text: string }
  | { kind: 'photo'; photo: UploadFile }
);

export type ChatRow =
  | { type: 'day'; key: string; label: string }
  | {
      type: 'message';
      key: string;
      from: ChatMessage['from'];
      kind: ChatMessage['kind'];
      text: string | null;
      photoUrl: string | null;
      /** A photo not sent yet, shown from the phone. */
      localUri: string | null;
      giftOption: ChatMessage['giftOption'];
      sentAt: string;
      /** "Concierge" above a message of the concierge (frames: above each run of them). */
      showFrom: boolean;
      pending: PendingMessage | null;
    };

/**
 * The rows of the chat, the oldest first: the messages read on opening and those that came after
 * (each once, by id, in the order they were sent), then the customer's messages on their way or
 * not sent, in their place at the end; a date line wherever the day changes.
 */
export function chatRows(loaded: readonly ChatMessage[], arrived: readonly ChatMessage[], pending: readonly PendingMessage[]): ChatRow[] {
  const seen = new Set<string>();
  const messages = [...loaded, ...arrived]
    .filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)))
    .sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt));

  const all: Extract<ChatRow, { type: 'message' }>[] = [
    ...messages.map((m) => ({
      type: 'message' as const,
      key: m.id,
      from: m.from,
      kind: m.kind,
      text: m.text,
      photoUrl: m.photo?.url ?? null,
      localUri: null,
      giftOption: m.giftOption,
      sentAt: m.sentAt,
      showFrom: false,
      pending: null,
    })),
    ...pending.map((p) => ({
      type: 'message' as const,
      key: p.localId,
      from: 'customer' as const,
      kind: p.kind,
      text: p.kind === 'text' ? p.text : null,
      photoUrl: null,
      localUri: p.kind === 'photo' ? p.photo.uri : null,
      giftOption: null,
      sentAt: p.sentAt,
      showFrom: false,
      pending: p,
    })),
  ];

  const rows: ChatRow[] = [];
  let day = '';
  // Who wrote the row above (null under a date line): "Concierge" starts each run of theirs.
  let lastFrom: ChatMessage['from'] | null = null;
  for (const m of all) {
    const label = formatChatDay(m.sentAt);
    if (label !== day) {
      day = label;
      rows.push({ type: 'day', key: `day ${label}`, label });
      lastFrom = null;
    }
    rows.push({ ...m, showFrom: m.from === 'concierge' && lastFrom !== 'concierge' });
    lastFrom = m.from;
  }
  return rows;
}
