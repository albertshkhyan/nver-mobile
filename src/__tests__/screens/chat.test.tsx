import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import ChatScreen from '@/app/chat/[id]';
import { getChat, markChatRead, sendChatText, type ChatMessage } from '@/lib/api/chat';
import { ApiError } from '@/lib/api/client';
import { getGiftRequest, type GiftRequestDetails } from '@/lib/api/gift-requests';
import { useChatSocket } from '@/lib/chat-socket';

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  return {
    router: { back: jest.fn(), push: jest.fn() },
    useLocalSearchParams: () => ({ id: 'req-1' }),
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
  };
});
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('@/lib/api/gift-requests', () => ({ getGiftRequest: jest.fn() }));
jest.mock('@/lib/api/chat', () => ({
  CHAT_TEXT_MAX_LENGTH: 1000,
  getChat: jest.fn(),
  sendChatText: jest.fn(),
  sendChatPhoto: jest.fn(),
  markChatRead: jest.fn(),
}));
jest.mock('@/lib/chat-socket', () => ({ useChatSocket: jest.fn() }));

const mockGetChat = getChat as jest.MockedFunction<typeof getChat>;
const mockSend = sendChatText as jest.MockedFunction<typeof sendChatText>;
const mockRead = markChatRead as jest.MockedFunction<typeof markChatRead>;
const mockSocket = useChatSocket as jest.MockedFunction<typeof useChatSocket>;

const details = {
  id: 'req-1',
  status: 'in_progress',
  occasion: 'birthday',
  occasionOther: null,
  recipientRelation: 'parent',
  recipientRelationOther: null,
} as unknown as GiftRequestDetails;

const at = (d: number, h: number, m: number) => new Date(2026, 10, d, h, m).toISOString();
const text = (id: string, from: ChatMessage['from'], sentAt: string, value: string): ChatMessage => ({
  id,
  kind: 'text',
  from,
  text: value,
  photo: null,
  giftOption: null,
  sentAt,
});

describe('T-07-06 the chat', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getGiftRequest as jest.MockedFunction<typeof getGiftRequest>).mockResolvedValue(details);
    mockRead.mockResolvedValue(undefined);
  });

  it('the header "Concierge" with the gift request, the messages, the date lines and the times', async () => {
    mockGetChat.mockResolvedValue({
      canSend: true,
      items: [
        text('c1', 'concierge', at(23, 10, 2), 'Does she prefer warm or cool colours?'),
        text('u1', 'customer', at(23, 10, 15), 'Warm colours.'),
        text('c2', 'concierge', at(24, 9, 31), 'This is the scarf from the atelier.'),
      ],
    });
    await render(<ChatScreen />);
    expect(await screen.findByText('Warm colours.')).toBeTruthy();
    // The title, and "Concierge" above each run of the concierge's messages (two days, two runs).
    expect(screen.getAllByText('Concierge')).toHaveLength(3);
    expect(screen.getByTestId('chat subtitle').props.children).toBe('Birthday · Parent');
    expect(screen.getByText('23 November 2026')).toBeTruthy();
    expect(screen.getByText('24 November 2026')).toBeTruthy();
    expect(screen.getByText('10:15')).toBeTruthy();
    expect(screen.getAllByTestId('message concierge')).toHaveLength(2);
    expect(screen.getAllByTestId('message customer')).toHaveLength(1);
  });

  it('an empty chat → the text in the middle', async () => {
    mockGetChat.mockResolvedValue({ canSend: true, items: [] });
    await render(<ChatScreen />);
    expect(await screen.findByText('This is your chat with the concierge about this gift request.')).toBeTruthy();
  });

  it('the field takes up to 1,000 characters; an empty field sends nothing; a text is sent', async () => {
    mockGetChat.mockResolvedValue({ canSend: true, items: [] });
    mockSend.mockResolvedValue(text('u9', 'customer', at(27, 12, 0), 'Hello'));
    await render(<ChatScreen />);
    const input = await screen.findByTestId('chat input');
    expect(input.props.maxLength).toBe(1000);
    expect(input.props.placeholder).toBe('Write a message');
    await fireEvent.press(screen.getByTestId('chat send'));
    expect(mockSend).not.toHaveBeenCalled();
    await fireEvent.changeText(input, '  Hello ');
    await fireEvent.press(screen.getByTestId('chat send'));
    expect(mockSend).toHaveBeenCalledWith('req-1', 'Hello');
    expect(await screen.findByText('12:00')).toBeTruthy();
  });

  it('a message not sent → "Not sent" and "Try again", which sends it again', async () => {
    mockGetChat.mockResolvedValue({ canSend: true, items: [] });
    mockSend.mockRejectedValueOnce(new ApiError(0, 'NETWORK'));
    await render(<ChatScreen />);
    await fireEvent.changeText(await screen.findByTestId('chat input'), 'Can my husband collect it?');
    await fireEvent.press(screen.getByTestId('chat send'));
    expect(await screen.findByText('Not sent')).toBeTruthy();
    expect(screen.getByText('Can my husband collect it?')).toBeTruthy();
    mockSend.mockResolvedValueOnce(text('u5', 'customer', at(27, 16, 11), 'Can my husband collect it?'));
    await fireEvent.press(screen.getByTestId('chat try again'));
    expect(mockSend).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('16:11')).toBeTruthy();
    expect(screen.queryByText('Not sent')).toBeNull();
  });

  it('Completed or Canceled → read only, the line in place of the field', async () => {
    mockGetChat.mockResolvedValue({ canSend: false, items: [text('c1', 'concierge', at(3, 12, 15), 'Thank you.')] });
    await render(<ChatScreen />);
    expect(await screen.findByText('This gift request is completed. You can read the chat but not send messages.')).toBeTruthy();
    expect(screen.queryByTestId('chat input')).toBeNull();
  });

  it('a gift option card: title and price, a tap goes to the request details; deleted → greyed line, no tap', async () => {
    mockGetChat.mockResolvedValue({
      canSend: true,
      items: [
        {
          ...text('g1', 'concierge', at(24, 11, 20), ''),
          kind: 'gift_option',
          text: null,
          giftOption: {
            id: 'o1', title: 'Porcelain tea set for two', description: '', priceUsd: 1480, selected: false, version: 1,
            image: { id: 'i1', contentType: 'image/jpeg', sizeBytes: 1, url: '/x' }, createdAt: '', updatedAt: '',
          },
        },
        { ...text('g2', 'concierge', at(24, 11, 21), ''), kind: 'gift_option', text: null, giftOption: null },
      ],
    });
    await render(<ChatScreen />);
    expect(await screen.findByText('Porcelain tea set for two')).toBeTruthy();
    expect(screen.getByText('$1,480')).toBeTruthy();
    expect(screen.getByText('This gift option is no longer available.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gift option card'));
    expect(router.back).toHaveBeenCalled();
  });

  it('"Consultation requested" as a dark bubble on the customer side', async () => {
    mockGetChat.mockResolvedValue({
      canSend: true,
      items: [{ ...text('k1', 'customer', at(24, 11, 40), ''), kind: 'consultation_requested', text: null }],
    });
    await render(<ChatScreen />);
    expect(await screen.findByText('Consultation requested')).toBeTruthy();
    expect(screen.getByTestId('message customer')).toBeTruthy();
  });

  it('real time: a new message from the concierge appears and is marked read', async () => {
    mockGetChat.mockResolvedValue({ canSend: true, items: [] });
    await render(<ChatScreen />);
    await screen.findByText('This is your chat with the concierge about this gift request.');
    const onMessage = mockSocket.mock.calls.at(-1)?.[1];
    await act(async () => onMessage?.(text('c7', 'concierge', at(27, 9, 0), 'Your gift is ready.')));
    expect(screen.getByText('Your gift is ready.')).toBeTruthy();
    expect(mockRead).toHaveBeenCalledWith('req-1');
  });
});
