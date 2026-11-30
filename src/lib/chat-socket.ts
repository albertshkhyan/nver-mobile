import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';

import type { ChatMessage } from '@/lib/api/chat';
import { realtimeBaseUrl, refreshAccessToken } from '@/lib/api/client';
import { getSession } from '@/lib/session';

/**
 * The chat in real time (T-07-04): Socket.IO on the namespace /chat, with the access token in
 * `auth`. While the chat is open it is joined (`join { giftRequestId }`) and every new message of
 * it arrives as the event `message { giftRequestId, message }`, also the customer's own.
 *
 * Socket.IO's default transports are kept (polling, then websocket): on the test server WebSocket
 * frames do not pass the proxy yet, so it works there over long-polling only (T-07-04 Result).
 * When the access token ends the server disconnects; the token is refreshed and the socket
 * connects again. Nothing connects in the mock.
 */
export function useChatSocket(giftRequestId: string, onMessage: (message: ChatMessage) => void) {
  const handler = useRef(onMessage);
  useEffect(() => {
    handler.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    const url = realtimeBaseUrl();
    if (!url || !giftRequestId) return;

    const socket: Socket = io(`${url}/chat`, {
      path: '/socket.io',
      auth: (cb) => cb({ token: getSession().accessToken ?? '' }),
    });
    let refreshed = false;

    const renewAndConnect = () => {
      if (refreshed) return;
      refreshed = true;
      refreshAccessToken()
        .then(() => socket.connect())
        .catch(() => undefined);
    };

    socket.on('connect', () => {
      refreshed = false;
      socket.emit('join', { giftRequestId });
    });
    socket.on('message', (event: { giftRequestId: string; message: ChatMessage }) => {
      if (event?.giftRequestId === giftRequestId && event.message) handler.current(event.message);
    });
    socket.on('disconnect', (reason) => {
      // The server ends the connection when the access token ends: connect again with a fresh one.
      if (reason === 'io server disconnect') renewAndConnect();
    });
    socket.on('connect_error', (error: Error & { data?: { code?: string } }) => {
      if (error?.data?.code === 'UNAUTHORIZED') renewAndConnect();
    });

    return () => {
      socket.emit('leave', { giftRequestId });
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [giftRequestId]);
}
