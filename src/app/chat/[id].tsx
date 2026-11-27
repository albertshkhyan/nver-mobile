import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StandardState } from '@/components/standard-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { FormSkeleton } from '@/components/ui/form-skeleton';
import { Inter, Radius, Spacing } from '@/constants/theme';
import { useScreenData } from '@/hooks/use-screen-data';
import { useTheme } from '@/hooks/use-theme';
import {
  CHAT_TEXT_MAX_LENGTH,
  getChat,
  markChatRead,
  sendChatPhoto,
  sendChatText,
  type ChatMessage,
} from '@/lib/api/chat';
import { ApiError, protectedImage, type UploadFile } from '@/lib/api/client';
import { getGiftRequest } from '@/lib/api/gift-requests';
import { chatRows, formatChatTime, type ChatRow, type PendingMessage } from '@/lib/chat';
import { useChatSocket } from '@/lib/chat-socket';
import { formatPriceUsd } from '@/lib/gift-options';
import { occasionAndRecipient } from '@/lib/gift-request-format';

const BACK = require('@/assets/images/icons/chat/back.svg');
const PHOTO = require('@/assets/images/icons/chat/photo.svg');
const SEND = require('@/assets/images/icons/chat/send.svg');
const ALERT = require('@/assets/images/icons/chat/alert.svg');

/** The exact texts of the card and the frames (T-07-06). */
export const ChatText = {
  title: 'Concierge',
  from: 'Concierge',
  placeholder: 'Write a message',
  empty: 'This is your chat with the concierge about this gift request.',
  closed: 'This gift request is completed. You can read the chat but not send messages.',
  notSent: 'Not sent',
  tryAgain: 'Try again',
  consultation: 'Consultation requested',
  optionGone: 'This gift option is no longer available.',
} as const;

/**
 * The chat of one gift request (T-07-06; Figma 188:3658, 188:3699, 188:3735, 188:3767, 188:3787,
 * 188:3823): the back arrow, "Concierge" with the gift request under it, the messages the oldest
 * first with a date line where the day changes, and the composer — or, once the gift request is
 * Completed or Canceled, the line that says the chat can only be read. New messages arrive in real
 * time (T-07-04). No bar at the bottom. Opening the chat marks it read (T-07-03).
 */
export default function ChatScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const load = useCallback(async () => {
    const [details, chat] = await Promise.all([getGiftRequest(id), getChat(id)]);
    return { title: occasionAndRecipient(details), ...chat };
  }, [id]);
  const { data, state } = useScreenData(load);

  // Messages that arrived or were sent after the chat was read, and the customer's messages on
  // their way or not sent.
  const [arrived, setArrived] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [closed, setClosed] = useState(false);

  const add = useCallback((message: ChatMessage) => {
    setArrived((list) => (list.some((m) => m.id === message.id) ? list : [...list, message]));
  }, []);

  // A message from the concierge that arrives while the chat is open is read at once (T-07-04).
  const onRealtime = useCallback(
    (message: ChatMessage) => {
      add(message);
      if (message.from === 'concierge') markChatRead(id).catch(() => undefined);
    },
    [add, id],
  );
  useChatSocket(id, onRealtime);

  const send = useCallback(
    async (message: PendingMessage) => {
      setPending((list) => [...list.filter((m) => m.localId !== message.localId), { ...message, failed: false }]);
      try {
        const saved =
          message.kind === 'text'
            ? await sendChatText(id, message.text)
            : await sendChatPhoto(id, message.photo);
        add(saved);
        setPending((list) => list.filter((m) => m.localId !== message.localId));
      } catch (error) {
        // Any refusal keeps the message in its place with "Not sent" and "Try again" (BR-11). The
        // gift request became Completed or Canceled meanwhile: the composer gives way to the line.
        if (error instanceof ApiError && error.code === 'CHAT_CLOSED') setClosed(true);
        setPending((list) => list.map((m) => (m.localId === message.localId ? { ...m, failed: true } : m)));
      }
    },
    [add, id],
  );

  const rows = useMemo(() => chatRows(data?.items ?? [], arrived, pending), [data, arrived, pending]);
  const canSend = !!data?.canSend && !closed;

  return (
    <ThemedView style={styles.screen}>
      <View
        style={[
          styles.header,
          { borderColor: theme.border, paddingTop: Math.max(FRAME_HEADER_TOP, insets.top + Spacing.two) },
        ]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" hitSlop={Spacing.three}>
          <Image source={BACK} style={styles.icon} />
        </Pressable>
        <View>
          <ThemedText type="headingS" accessibilityRole="header">
            {ChatText.title}
          </ThemedText>
          {data ? (
            <ThemedText type="bodySRegular" themeColor="textSecondary" testID="chat subtitle">
              {data.title}
            </ThemedText>
          ) : null}
        </View>
      </View>

      <StandardState state={state} skeleton={<FormSkeleton />}>
        {data ? (
          <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            {rows.length === 0 ? (
              <View style={styles.empty}>
                <ThemedText type="bodyRegular" themeColor="textSecondary" style={styles.center}>
                  {ChatText.empty}
                </ThemedText>
              </View>
            ) : (
              <FlatList
                // Inverted: the newest message at the bottom, and the list opens there.
                inverted
                data={[...rows].reverse()}
                keyExtractor={(row) => row.key}
                renderItem={({ item }) => <Row row={item} onRetry={send} />}
                contentContainerStyle={styles.messages}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                testID="chat messages"
              />
            )}
            {canSend ? (
              <Composer
                bottom={Math.max(FRAME_COMPOSER_BOTTOM, insets.bottom + Spacing.two)}
                onText={(text) => send({ kind: 'text', localId: localId(), text, sentAt: now(), failed: false })}
                onPhoto={(photo) => send({ kind: 'photo', localId: localId(), photo, sentAt: now(), failed: false })}
              />
            ) : (
              <View
                style={[
                  styles.composer,
                  { borderColor: theme.border, paddingBottom: Math.max(FRAME_COMPOSER_BOTTOM, insets.bottom + Spacing.two) },
                ]}
                testID="chat closed">
                <ThemedText type="bodySRegular" themeColor="textSecondary" style={[styles.center, styles.flex]}>
                  {ChatText.closed}
                </ThemedText>
              </View>
            )}
          </KeyboardAvoidingView>
        ) : null}
      </StandardState>
    </ThemedView>
  );
}

let counter = 0;
const localId = () => `local-${Date.now()}-${counter++}`;
const now = () => new Date().toISOString();

function Composer({
  bottom,
  onText,
  onPhoto,
}: {
  bottom: number;
  onText: (text: string) => void;
  onPhoto: (photo: UploadFile) => void;
}) {
  const theme = useTheme();
  const [text, setText] = useState('');
  // The field grows with its text up to five lines and shrinks again when it is cleared.
  const [height, setHeight] = useState(FIELD_MIN_HEIGHT);

  // An empty field (or spaces only) sends nothing (what the arrow does then is not decided on the
  // card — raised with the PM).
  const sendText = () => {
    const value = text.trim();
    if (!value) return;
    setText('');
    onText(value);
  };

  // The photo button opens the phone's library, one picture at a time (how it picks a photo is
  // not decided on the card — raised with the PM). The server takes JPEG, PNG, HEIC or WebP up to
  // 10 MB and refuses the rest, which then shows "Not sent".
  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;
    const type = asset.mimeType ?? 'image/jpeg';
    onPhoto({ uri: asset.uri, type, name: asset.fileName ?? `photo.${type.split('/')[1] ?? 'jpg'}` });
  };

  return (
    <View style={[styles.composer, { borderColor: theme.border, paddingBottom: bottom }]}>
      <Pressable onPress={pickPhoto} accessibilityRole="button" accessibilityLabel="Send a photo" hitSlop={Spacing.two} testID="chat photo">
        <Image source={PHOTO} style={styles.icon} />
      </Pressable>
      <TextInput
        value={text}
        onChangeText={setText}
        maxLength={CHAT_TEXT_MAX_LENGTH}
        placeholder={ChatText.placeholder}
        placeholderTextColor={theme.textTertiary}
        selectionColor={theme.text}
        accessibilityLabel={ChatText.placeholder}
        testID="chat input"
        multiline
        onContentSizeChange={(e) =>
          setHeight(Math.min(FIELD_MAX_HEIGHT, Math.max(FIELD_MIN_HEIGHT, e.nativeEvent.contentSize.height + FIELD_PADDING * 2)))
        }
        style={[
          styles.field,
          { height: text ? height : FIELD_MIN_HEIGHT, borderColor: theme.border, color: theme.text, backgroundColor: theme.background },
        ]}
      />
      <Pressable onPress={sendText} accessibilityRole="button" accessibilityLabel="Send" hitSlop={Spacing.two} testID="chat send">
        <Image source={SEND} style={styles.icon} />
      </Pressable>
    </View>
  );
}

function Row({ row, onRetry }: { row: ChatRow; onRetry: (message: PendingMessage) => void }) {
  if (row.type === 'day') {
    return (
      <ThemedText type="caption" themeColor="textSecondary" style={[styles.center, styles.rowGap]}>
        {row.label}
      </ThemedText>
    );
  }
  const fromCustomer = row.from === 'customer';
  return (
    <View style={[styles.message, fromCustomer ? styles.right : styles.left]} testID={`message ${row.from}`}>
      {row.showFrom ? (
        <ThemedText type="captionMedium" themeColor="textSecondary">
          {ChatText.from}
        </ThemedText>
      ) : null}
      <MessageBody row={row} />
      {row.pending?.failed ? (
        <View style={styles.notSent}>
          <Image source={ALERT} style={styles.alert} />
          <ThemedText type="captionMedium" themeColor="danger">
            {ChatText.notSent}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            ·
          </ThemedText>
          <Pressable onPress={() => row.pending && onRetry(row.pending)} accessibilityRole="button" hitSlop={Spacing.two} testID="chat try again">
            <ThemedText type="captionMedium" themeColor="accent">
              {ChatText.tryAgain}
            </ThemedText>
          </Pressable>
        </View>
      ) : row.pending ? null : (
        <ThemedText type="caption" themeColor="textSecondary">
          {formatChatTime(row.sentAt)}
        </ThemedText>
      )}
    </View>
  );
}

function MessageBody({ row }: { row: Extract<ChatRow, { type: 'message' }> }) {
  const theme = useTheme();
  const fromCustomer = row.from === 'customer';
  const bubble = [styles.bubble, { backgroundColor: fromCustomer ? theme.backgroundInverse : theme.skeleton }];
  const textColor = fromCustomer ? 'textOnInverse' : 'text';

  if (row.kind === 'photo') {
    // A tap on a photo does nothing (not decided on the card — raised with the PM).
    const source = row.localUri ? { uri: row.localUri } : row.photoUrl ? protectedImage(row.photoUrl, row.key) : null;
    return (
      <Image
        source={source}
        style={[styles.photo, { backgroundColor: theme.skeleton }]}
        contentFit="cover"
        accessible
        accessibilityLabel="Photo"
      />
    );
  }

  if (row.kind === 'gift_option') {
    const option = row.giftOption;
    if (!option) {
      // A deleted gift option: the card stays, greyed, and a tap does nothing. The server gives no
      // title for it any more (T-07-03), so only the line shows.
      return (
        <View style={[styles.card, { borderColor: theme.border, backgroundColor: theme.background }]} testID="gift option gone">
          <View style={[styles.cardImage, { backgroundColor: theme.skeleton, opacity: 0.4 }]} />
          <View style={styles.cardBody}>
            <ThemedText type="caption" themeColor="textSecondary">
              {ChatText.optionGone}
            </ThemedText>
          </View>
        </View>
      );
    }
    // A tap opens the gift options on the request details, where the chat was opened from.
    return (
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel={`${option.title}, ${formatPriceUsd(option.priceUsd)}`}
        style={[styles.card, { borderColor: theme.border, backgroundColor: theme.background }]}
        testID="gift option card">
        <Image
          source={protectedImage(option.image.url, option.image.id)}
          style={[styles.cardImage, { backgroundColor: theme.skeleton }]}
          contentFit="cover"
        />
        <View style={styles.cardBody}>
          <ThemedText type="bodySMedium">{option.title}</ThemedText>
          <ThemedText type="bodySRegular" themeColor="textSecondary">
            {formatPriceUsd(option.priceUsd)}
          </ThemedText>
        </View>
      </Pressable>
    );
  }

  const text = row.kind === 'consultation_requested' ? ChatText.consultation : row.text;
  return (
    <View style={bubble}>
      <ThemedText type="bodySRegular" themeColor={textColor}>
        {text}
      </ThemedText>
    </View>
  );
}

/** Figma chat frames (390 × 844): the header starts 56 from the top, the composer ends 32 above the bottom. */
const FRAME_HEADER_TOP = 56;
const FRAME_COMPOSER_BOTTOM = 32;
/** Figma "Field": 40 high, radius/full. */
const FIELD_MIN_HEIGHT = 40;
const FIELD_MAX_HEIGHT = 120;
const FIELD_PADDING = 10;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.twoHalf,
    borderBottomWidth: 1,
  },
  icon: {
    width: 24,
    height: 24,
  },
  body: {
    flex: 1,
  },
  // The list is inverted, so its start is the bottom of the screen: the messages sit above the
  // composer, as in the frames, also when there are few.
  messages: {
    padding: Spacing.three,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
  flex: {
    flex: 1,
  },
  rowGap: {
    marginVertical: Spacing.one,
  },
  message: {
    gap: Spacing.one,
    marginVertical: Spacing.one,
  },
  left: {
    alignItems: 'flex-start',
  },
  right: {
    alignItems: 'flex-end',
  },
  bubble: {
    maxWidth: 280,
    paddingHorizontal: Spacing.twoHalf,
    paddingVertical: Spacing.two,
    borderRadius: Radius.large,
  },
  photo: {
    width: 220,
    height: 160,
    borderRadius: Radius.large,
  },
  card: {
    width: 240,
    borderWidth: 1,
    borderRadius: Radius.large,
    overflow: 'hidden',
  },
  cardImage: {
    width: '100%',
    height: 140,
  },
  cardBody: {
    padding: Spacing.twoHalf,
    gap: Spacing.one,
  },
  notSent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  alert: {
    width: 12,
    height: 12,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.twoHalf,
    borderTopWidth: 1,
  },
  field: {
    flex: 1,
    borderWidth: 1,
    // Figma radius/full on a field 40 high; it grows with a longer text and keeps the round ends.
    borderRadius: 20,
    paddingHorizontal: Spacing.three,
    // No lineHeight: on iOS it makes a multiline field taller than the 40 of the frame.
    paddingTop: FIELD_PADDING,
    paddingBottom: FIELD_PADDING,
    fontFamily: Inter.regular,
    fontSize: 16,
  },
});
