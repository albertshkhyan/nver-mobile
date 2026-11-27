import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import RequestDetailsScreen, { detailsData } from '@/app/request/[id]';
import { ApiError } from '@/lib/api/client';
import { getGiftRequest, type GiftRequestDetails } from '@/lib/api/gift-requests';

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

jest.mock('@/lib/api/gift-requests', () => ({ getGiftRequest: jest.fn() }));
const mockGet = getGiftRequest as jest.MockedFunction<typeof getGiftRequest>;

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
};

describe('T-02-14 the request details', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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
});
