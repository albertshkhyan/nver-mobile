import { describe, expect, it } from '@jest/globals';

import { formatReachedAt, timelineStages, type TimelineEntry } from '@/lib/gift-request-timeline';

const at = (status: TimelineEntry['status'], reachedAt: string): TimelineEntry => ({ status, reachedAt });

describe('T-05-07 the timeline', () => {
  it('just sent: Registered is current, the five after it are ahead with no date', () => {
    const stages = timelineStages('registered', [at('registered', '2026-11-20T10:24:00Z')]);
    expect(stages.map((s) => [s.label, s.state, s.reachedAt != null])).toEqual([
      ['Registered', 'current', true],
      ['In Progress', 'ahead', false],
      ['Approved', 'ahead', false],
      ['Preparing', 'ahead', false],
      ['Ready for Pickup', 'ahead', false],
      ['Completed', 'ahead', false],
    ]);
  });

  it('In Progress: Registered reached, In Progress current, four ahead', () => {
    const stages = timelineStages('in_progress', [
      at('registered', '2026-11-20T10:24:00Z'),
      at('in_progress', '2026-11-21T09:15:00Z'),
    ]);
    expect(stages.map((s) => s.state)).toEqual(['reached', 'current', 'ahead', 'ahead', 'ahead', 'ahead']);
  });

  it('Completed: six stages with a date each, Completed current', () => {
    const all = (['registered', 'in_progress', 'approved', 'preparing', 'ready_for_pickup', 'completed'] as const).map(
      (s, i) => at(s, `2026-11-2${i}T10:00:00Z`),
    );
    const stages = timelineStages('completed', all);
    expect(stages.every((s) => s.reachedAt)).toBe(true);
    expect(stages.at(-1)).toMatchObject({ label: 'Completed', state: 'current' });
  });

  it('Canceled: the stages reached, then Canceled; nothing after it', () => {
    const stages = timelineStages('canceled', [
      at('registered', '2026-11-20T10:24:00Z'),
      at('in_progress', '2026-11-21T09:15:00Z'),
      at('approved', '2026-11-23T16:40:00Z'),
      at('canceled', '2026-11-23T19:30:00Z'),
    ]);
    expect(stages.map((s) => [s.label, s.state])).toEqual([
      ['Registered', 'reached'],
      ['In Progress', 'reached'],
      ['Approved', 'reached'],
      ['Canceled', 'canceled'],
    ]);
  });

  it('a reached status the server has no date for stays reached, without a date', () => {
    const stages = timelineStages('preparing', [at('registered', '2026-11-20T10:24:00Z')]);
    expect(stages[1]).toMatchObject({ label: 'In Progress', state: 'reached', reachedAt: null });
  });

  it('writes "24 November 2026, 14:05" in the time zone of the phone', () => {
    // Jest runs in the time zone of the machine: build the moment from local parts.
    const local = new Date(2026, 10, 24, 14, 5).toISOString();
    expect(formatReachedAt(local)).toBe('24 November 2026, 14:05');
    expect(formatReachedAt(new Date(2026, 0, 3, 9, 7).toISOString())).toBe('3 January 2026, 09:07');
  });
});
