import { describe, expect, it } from '@jest/globals';

import type { ChatMessage } from '@/lib/api/chat';
import { chatRows, formatChatDay, formatChatTime } from '@/lib/chat';

const msg = (id: string, from: ChatMessage['from'], sentAt: string, text = id): ChatMessage => ({
  id,
  kind: 'text',
  from,
  text,
  photo: null,
  giftOption: null,
  sentAt,
});

describe('T-07-06 the chat rows', () => {
  it('formats the time "14:05" and the day "24 November 2026" in the phone time zone', () => {
    const local = new Date(2026, 10, 24, 14, 5).toISOString();
    expect(formatChatTime(local)).toBe('14:05');
    expect(formatChatDay(local)).toBe('24 November 2026');
  });

  it('the oldest first, a date line where the day changes, "Concierge" above each run of theirs', () => {
    const d1 = (h: number, m = 0) => new Date(2026, 10, 23, h, m).toISOString();
    const d2 = (h: number, m = 0) => new Date(2026, 10, 24, h, m).toISOString();
    const rows = chatRows(
      [msg('c2', 'concierge', d2(9, 30)), msg('c1', 'concierge', d1(10, 2)), msg('u1', 'customer', d1(10, 15))],
      [msg('c3', 'concierge', d2(9, 31)), msg('c1', 'concierge', d1(10, 2))],
      [],
    );
    expect(rows.map((r) => (r.type === 'day' ? r.label : `${r.key}${r.showFrom ? '+' : ''}`))).toEqual([
      '23 November 2026',
      'c1+',
      'u1',
      '24 November 2026',
      'c2+',
      'c3',
    ]);
  });

  it('messages on their way or not sent come last, in their place', () => {
    const t = new Date(2026, 10, 24, 16, 10).toISOString();
    const rows = chatRows([msg('c1', 'concierge', t)], [], [
      { kind: 'text', localId: 'l1', text: 'Can my husband collect it?', sentAt: t, failed: true },
    ]);
    const last = rows.at(-1);
    expect(last?.type === 'message' && last.pending?.failed).toBe(true);
    expect(last?.type === 'message' && last.from).toBe('customer');
  });
});
