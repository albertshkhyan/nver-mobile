import { describe, expect, it } from '@jest/globals';

import type { GiftOption } from '@/lib/api/gift-requests';
import { formatPriceUsd, giftOptionsView } from '@/lib/gift-options';

const option = (id: string, selected = false): GiftOption => ({
  id,
  title: `Option ${id}`,
  description: 'A gift',
  priceUsd: 1250,
  image: { id: `${id}-img`, contentType: 'image/jpeg', sizeBytes: 1, url: `/img/${id}` },
  selected,
  createdAt: '2026-11-16T10:00:00Z',
  updatedAt: '2026-11-16T10:00:00Z',
  version: 1,
});

describe('T-03-09 the gift options section', () => {
  it('no gift option, or still Registered → the empty box', () => {
    expect(giftOptionsView('in_progress', [])).toEqual({ kind: 'empty' });
    expect(giftOptionsView('registered', [])).toEqual({ kind: 'empty' });
  });

  it('In Progress with gift options → cards to select, in the order given', () => {
    const view = giftOptionsView('in_progress', [option('a'), option('b'), option('c')]);
    expect(view).toMatchObject({ kind: 'cards', mode: 'selectable' });
    expect(view.kind === 'cards' && view.items.map((o) => o.id)).toEqual(['a', 'b', 'c']);
  });

  it('from Approved on → read only', () => {
    for (const status of ['approved', 'preparing', 'ready_for_pickup', 'completed'] as const)
      expect(giftOptionsView(status, [option('a', true), option('b')])).toMatchObject({ kind: 'cards', mode: 'read-only' });
  });

  it('Canceled: no gift option → no section; paid → read only with the selected one', () => {
    expect(giftOptionsView('canceled', [])).toEqual({ kind: 'hidden' });
    expect(giftOptionsView('canceled', [option('a', true)])).toMatchObject({ kind: 'cards', mode: 'read-only' });
  });

  it('writes whole US dollars like "$1,250"', () => {
    expect(formatPriceUsd(1250)).toBe('$1,250');
    expect(formatPriceUsd(980)).toBe('$980');
    expect(formatPriceUsd(1234567)).toBe('$1,234,567');
  });
});
