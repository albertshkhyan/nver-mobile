import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import GiftRequestsScreen from '@/app/(tabs)/gift-requests';
import { ApiError } from '@/lib/api/client';
import { listGiftRequests, type GiftRequestItem } from '@/lib/api/gift-requests';

jest.mock('expo-router', () => {
  // jest.mock factories cannot use imports.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  return {
    router: { push: jest.fn() },
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
  };
});
jest.mock('@/lib/api/gift-requests', () => ({ listGiftRequests: jest.fn() }));
const mockList = listGiftRequests as jest.MockedFunction<typeof listGiftRequests>;

const item = (id: string, status: GiftRequestItem['status'], occasion: GiftRequestItem['occasion'], date: string): GiftRequestItem => ({
  id,
  status,
  group: status === 'completed' || status === 'canceled' ? 'history' : 'pending',
  occasion,
  occasionOther: null,
  recipientRelation: 'partner',
  recipientRelationOther: null,
  occasionDate: date,
  hasUnreadMessage: false,
  createdAt: '2026-11-20T10:00:00Z',
});

// The server gives them the newest first.
const all = [
  item('a', 'registered', 'anniversary', '2027-02-14'),
  item('b', 'completed', 'wedding', '2026-09-12'),
  item('c', 'preparing', 'birthday', '2027-01-03'),
  item('d', 'canceled', 'holiday', '2025-12-25'),
];

describe('T-02-13 "My Gift Requests"', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the title, "New gift request", the tabs with Pending open and its rows, newest first; no order ID', async () => {
    mockList.mockResolvedValue(all);
    await render(<GiftRequestsScreen />);
    expect(await screen.findByText('Anniversary · Partner')).toBeTruthy();
    expect(screen.getByText('My Gift Requests')).toBeTruthy();
    expect(screen.getByText('New gift request')).toBeTruthy();
    expect(screen.getByTestId('tab pending').props.accessibilityState.selected).toBe(true);
    const rows = within(screen.getByTestId('rows pending'));
    const titles = rows.getAllByText(/ · Partner$/).map((t) => t.props.children);
    expect(titles).toEqual(['Anniversary · Partner', 'Birthday · Partner']);
    expect(screen.getByText('14 February 2027')).toBeTruthy();
    expect(screen.getByText('Registered')).toBeTruthy();
    expect(screen.queryByText('Completed')).toBeNull();
    expect(screen.queryByText(/NV-\d+/)).toBeNull();
  });

  it('History holds Completed and Canceled', async () => {
    mockList.mockResolvedValue(all);
    await render(<GiftRequestsScreen />);
    await screen.findByText('Anniversary · Partner');
    await fireEvent.press(screen.getByTestId('tab history'));
    expect(screen.getByText('Wedding · Partner')).toBeTruthy();
    expect(screen.getByText('Holiday · Partner')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('Canceled')).toBeTruthy();
    expect(screen.queryByText('Anniversary · Partner')).toBeNull();
  });

  it('a row opens its request details; "New gift request" opens the form', async () => {
    mockList.mockResolvedValue(all);
    await render(<GiftRequestsScreen />);
    await fireEvent.press(await screen.findByText('Anniversary · Partner'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/request/[id]', params: { id: 'a' } });
    await fireEvent.press(screen.getByText('New gift request'));
    expect(router.push).toHaveBeenCalledWith('/new-request');
  });

  it('an empty tab shows its text; the tabs and the button stay', async () => {
    mockList.mockResolvedValue([all[0]]);
    await render(<GiftRequestsScreen />);
    await screen.findByText('Anniversary · Partner');
    await fireEvent.press(screen.getByTestId('tab history'));
    expect(screen.getByText('No completed or canceled gift requests.')).toBeTruthy();
    expect(screen.getByText('New gift request')).toBeTruthy();
  });

  it('no Pending → "No gift requests in progress."', async () => {
    mockList.mockResolvedValue([all[1]]);
    await render(<GiftRequestsScreen />);
    expect(await screen.findByText('No gift requests in progress.')).toBeTruthy();
    expect(screen.getByTestId('tab history')).toBeTruthy();
  });

  it('no gift request at all → the gift icon, the two texts and the button; no tabs', async () => {
    mockList.mockResolvedValue([]);
    await render(<GiftRequestsScreen />);
    expect(await screen.findByText('No gift requests yet')).toBeTruthy();
    expect(
      screen.getByText('Tell us about the occasion and your concierge will propose up to three gift options.'),
    ).toBeTruthy();
    expect(screen.queryByTestId('tab pending')).toBeNull();
    await fireEvent.press(screen.getByText('New gift request'));
    expect(router.push).toHaveBeenCalledWith('/new-request');
  });

  it('a refusal → "Something went wrong — try again"', async () => {
    mockList.mockRejectedValue(new ApiError(403, 'FORBIDDEN'));
    await render(<GiftRequestsScreen />);
    expect(await screen.findByText('Something went wrong — try again')).toBeTruthy();
  });
});
