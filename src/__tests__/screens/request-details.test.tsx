import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import RequestDetailsScreen, { detailsData } from '@/app/request/[id]';
import { ApiError } from '@/lib/api/client';
import { getGiftRequest, listGiftOptions, type GiftOption, type GiftRequestDetails } from '@/lib/api/gift-requests';

jest.mock('expo-router', () => {
  // jest.mock factories cannot use imports.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  return {
    router: { navigate: jest.fn() },
    useLocalSearchParams: () => ({ id: 'req-1' }),
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
  };
});

jest.mock('@/lib/api/gift-requests', () => ({ getGiftRequest: jest.fn(), listGiftOptions: jest.fn() }));
const mockGet = getGiftRequest as jest.MockedFunction<typeof getGiftRequest>;
const mockOptions = listGiftOptions as jest.MockedFunction<typeof listGiftOptions>;

const base: GiftRequestDetails = {
  id: 'req-1',
  status: 'registered',
  occasion: 'birthday',
  occasionOther: null,
  occasionDate: '2027-01-03',
  recipientRelation: 'parent',
  recipientRelationOther: null,
  recipientAge: 58,
  recipientGender: null,
  likes: 'Gardening',
  hobbies: null,
  avoid: null,
  inspirationText: null,
  inspirationLinks: [],
  photos: [],
  tier: 'signature',
  createdAt: '2026-11-27T10:00:00.000Z',
  timeline: [{ status: 'registered', reachedAt: '2026-11-20T10:24:00.000Z' }],
  pickup: null,
  payment: null,
};

describe('T-02-14 the request details', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockOptions.mockResolvedValue([]);
  });

  it('shows the header "occasion · who", "Your request" and "Gifting tier"; nothing to edit', async () => {
    mockGet.mockResolvedValue(base);
    await render(<RequestDetailsScreen />);
    expect(await screen.findByText('Birthday · Parent')).toBeTruthy();
    expect(mockGet).toHaveBeenCalledWith('req-1');
    expect(screen.getByText('Your request')).toBeTruthy();
    expect(screen.getByText('Birthday')).toBeTruthy();
    expect(screen.getByText('3 January 2027')).toBeTruthy();
    expect(screen.getByText('Parent')).toBeTruthy();
    expect(screen.getByText('58')).toBeTruthy();
    expect(screen.getByText('Gardening')).toBeTruthy();
    expect(screen.getByText('Gifting tier')).toBeTruthy();
    expect(screen.getByText('Signature')).toBeTruthy();
    expect(screen.getByText('$1,000 to $3,000')).toBeTruthy();
    // Optional answers left empty, and the whole inspiration group, are left out.
    for (const label of ['Gender', 'Hobbies', 'What to avoid', 'Inspiration', 'Photos', 'Links'])
      expect(screen.queryByText(label)).toBeNull();
    // A sent gift request cannot be edited.
    expect(screen.queryByText('Edit')).toBeNull();
  });

  it('shows every answer that was given, Other texts as typed, photos in order and links without https://', () => {
    const data = detailsData({
      ...base,
      occasion: 'other',
      occasionOther: 'Promotion',
      recipientRelation: 'other',
      recipientRelationOther: 'Mentor',
      recipientGender: 'male',
      hobbies: 'Chess',
      avoid: 'Strong scents',
      inspirationText: 'Like last year',
      inspirationLinks: ['https://example.com/a'],
      photos: [
        { id: 'p1', contentType: 'image/jpeg', sizeBytes: 1, url: '/api/v1/gift-requests/req-1/photos/p1' },
        { id: 'p2', contentType: 'image/jpeg', sizeBytes: 1, url: '/api/v1/gift-requests/req-1/photos/p2' },
      ],
    });
    expect(data).toMatchObject({
      occasion: 'Promotion',
      relation: 'Mentor',
      gender: 'Male',
      hobbies: 'Chess',
      avoid: 'Strong scents',
      inspirationText: 'Like last year',
      links: ['https://example.com/a'],
    });
    expect(data.photos.map((p) => p.key)).toEqual(['p1', 'p2']);
  });

  it('the back arrow opens "My Gift Requests"', async () => {
    mockGet.mockResolvedValue(base);
    await render(<RequestDetailsScreen />);
    await screen.findByText('Birthday · Parent');
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(router.navigate).toHaveBeenCalledWith('/gift-requests');
  });

  it("another customer's or an unknown gift request → the standard error, the arrow still there", async () => {
    mockGet.mockRejectedValue(new ApiError(404, 'GIFT_REQUEST_NOT_FOUND'));
    await render(<RequestDetailsScreen />);
    expect(await screen.findByText('Something went wrong — try again')).toBeTruthy();
    expect(screen.getByLabelText('Back')).toBeTruthy();
    expect(screen.queryByText('Your request')).toBeNull();
  });

  describe('T-05-07 the status, the timeline and the pickup address', () => {
    it('just sent: the pill Registered, Registered current with its date, five stages ahead, no pickup', async () => {
      mockGet.mockResolvedValue(base);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getByTestId('status pill')).toBeTruthy();
      expect(screen.getByTestId('stage Registered').props.accessibilityLabel).toMatch(/^Registered, \d+ November 2026, \d\d:\d\d, current$/);
      for (const s of ['In Progress', 'Approved', 'Preparing', 'Ready for Pickup', 'Completed'])
        expect(screen.getByTestId(`stage ${s}`).props.accessibilityLabel).toBe(`${s}, not reached yet`);
      expect(screen.queryByText('Pickup address')).toBeNull();
      expect(screen.queryByText('Your payment is refunded in full.')).toBeNull();
    });

    it('Ready for Pickup with a note: the pickup address with its note; no button to confirm the pickup', async () => {
      mockGet.mockResolvedValue({
        ...base,
        status: 'ready_for_pickup',
        timeline: [
          { status: 'registered', reachedAt: '2026-11-20T10:24:00.000Z' },
          { status: 'in_progress', reachedAt: '2026-11-21T09:15:00.000Z' },
          { status: 'approved', reachedAt: '2026-11-23T16:40:00.000Z' },
          { status: 'preparing', reachedAt: '2026-11-24T11:02:00.000Z' },
          { status: 'ready_for_pickup', reachedAt: '2026-12-02T15:30:00.000Z' },
        ],
        pickup: { address: '12 Abovyan Street, Yerevan 0001, Armenia', note: 'Open daily 10:00–20:00.' },
      });
      await render(<RequestDetailsScreen />);
      expect(await screen.findByText('Pickup address')).toBeTruthy();
      expect(screen.getByText('12 Abovyan Street, Yerevan 0001, Armenia')).toBeTruthy();
      expect(screen.getByText('Open daily 10:00–20:00.')).toBeTruthy();
      expect(screen.getByTestId('stage Ready for Pickup').props.accessibilityLabel).toMatch(/, current$/);
      expect(screen.queryByRole('button', { name: /pick/i })).toBeNull();
    });

    const canceled: GiftRequestDetails = {
      ...base,
      status: 'canceled',
      timeline: [
        { status: 'registered', reachedAt: '2026-11-20T10:24:00.000Z' },
        { status: 'in_progress', reachedAt: '2026-11-21T09:15:00.000Z' },
        { status: 'canceled', reachedAt: '2026-11-23T19:30:00.000Z' },
      ],
      payment: { amountUsd: 1250, paidAt: '2026-11-22T10:00:00.000Z', refund: { status: 'succeeded' } },
    };

    it('Canceled and paid: the refund line, the stages reached, then Canceled', async () => {
      mockGet.mockResolvedValue(canceled);
      await render(<RequestDetailsScreen />);
      expect(await screen.findByText('Your payment is refunded in full.')).toBeTruthy();
      expect(screen.getByTestId('stage Canceled')).toBeTruthy();
      expect(screen.queryByTestId('stage Approved')).toBeNull();
      expect(screen.queryByTestId('stage Completed')).toBeNull();
    });

    it('Canceled and not paid: no refund line', async () => {
      mockGet.mockResolvedValue({ ...canceled, payment: null });
      await render(<RequestDetailsScreen />);
      await screen.findByTestId('stage Canceled');
      expect(screen.queryByText('Your payment is refunded in full.')).toBeNull();
    });
  });

  describe('T-03-09 the gift options', () => {
    const option = (id: string, title: string, selected = false): GiftOption => ({
      id,
      title,
      description: 'A silk scarf hand-painted with peonies.',
      priceUsd: 1250,
      image: { id: `${id}-img`, contentType: 'image/jpeg', sizeBytes: 1, url: `/img/${id}` },
      selected,
      createdAt: '2026-11-16T10:00:00Z',
      updatedAt: '2026-11-16T10:00:00Z',
    });

    it('none yet → the empty box with its text', async () => {
      mockGet.mockResolvedValue(base);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getByText('Gift options')).toBeTruthy();
      expect(
        screen.getByText('Your concierge is preparing up to three gift options. They will appear here.'),
      ).toBeTruthy();
      expect(screen.queryByText('Select this option')).toBeNull();
    });

    it('In Progress → each card with the title, the price "$1,250" and "Select this option"', async () => {
      mockGet.mockResolvedValue({ ...base, status: 'in_progress' });
      mockOptions.mockResolvedValue([option('a', 'Silk scarf'), option('b', 'Tea set')]);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getByText('Silk scarf')).toBeTruthy();
      expect(screen.getByText('Tea set')).toBeTruthy();
      expect(screen.getAllByText('$1,250')).toHaveLength(2);
      expect(screen.getAllByText('Select this option')).toHaveLength(2);
      expect(screen.queryByTestId('selected pill')).toBeNull();
      // A tap marks nothing as selected.
      await fireEvent.press(screen.getByTestId('select Silk scarf'));
      expect(screen.queryByTestId('selected pill')).toBeNull();
    });

    it('from Approved on → no "Select this option"; the paid one has "Selected"; the others stay', async () => {
      mockGet.mockResolvedValue({ ...base, status: 'approved' });
      mockOptions.mockResolvedValue([option('a', 'Silk scarf', true), option('b', 'Tea set')]);
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getByText('Selected')).toBeTruthy();
      expect(screen.getByText('Tea set')).toBeTruthy();
      expect(screen.queryByText('Select this option')).toBeNull();
    });

    it('Canceled with no gift option → no section', async () => {
      mockGet.mockResolvedValue({ ...base, status: 'canceled', timeline: [] });
      await render(<RequestDetailsScreen />);
      await screen.findByText('Birthday · Parent');
      expect(screen.getByText('Your request')).toBeTruthy();
      expect(screen.queryByText('Gift options')).toBeNull();
    });
  });
});
