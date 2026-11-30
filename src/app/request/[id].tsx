import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  RequestAnswers,
  SectionHeading,
  TierSection,
  type RequestAnswersData,
} from '@/components/gift-request/request-answers';
import { CancelSection } from '@/components/gift-request/cancel-section';
import { ChatWayIn } from '@/components/gift-request/chat-way-in';
import { ConsultationSection } from '@/components/gift-request/consultation-section';
import { GiftOptionsSection } from '@/components/gift-request/gift-options-section';
import { ReviewSection } from '@/components/gift-request/review-section';
import { PickupSection, StatusSection } from '@/components/gift-request/status-section';
import { StandardState } from '@/components/standard-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BackButton } from '@/components/ui/back-button';
import { FormSkeleton } from '@/components/ui/form-skeleton';
import { Spacing } from '@/constants/theme';
import { useRequest } from '@/hooks/use-request';
import { useScreenData } from '@/hooks/use-screen-data';
import { protectedImage } from '@/lib/api/client';
import {
  askForAlternatives,
  askForConsultation,
  cancelGiftRequest,
  getGiftRequest,
  getReview,
  listComments,
  listGiftOptions,
  sendReview,
  writeComment,
  type GiftOption,
  type GiftOptionComment,
  type GiftRequestDetails,
} from '@/lib/api/gift-requests';
import { giftOptionsView } from '@/lib/gift-options';
import { OccasionLabel, RecipientLabel, occasionAndRecipient } from '@/lib/gift-request-format';
import { genderText } from '@/lib/gift-request-form';

/** Section 3 "Your request": the answers as sent; an optional answer not given is null. */
export function detailsData(g: GiftRequestDetails): RequestAnswersData {
  return {
    // With Other, the text the customer typed (how it is written is not decided — T-02-14).
    occasion: g.occasion === 'other' && g.occasionOther ? g.occasionOther : OccasionLabel[g.occasion],
    occasionDate: g.occasionDate,
    relation:
      g.recipientRelation === 'other' && g.recipientRelationOther
        ? g.recipientRelationOther
        : RecipientLabel[g.recipientRelation],
    age: String(g.recipientAge),
    gender: genderText(g.recipientGender),
    likes: g.likes,
    hobbies: g.hobbies || null,
    avoid: g.avoid || null,
    inspirationText: g.inspirationText || null,
    // The API serves a photo only with the access token, so the thumbnails send it (T-02-08).
    photos: g.photos.map((p) => ({ key: p.id, source: protectedImage(p.url, p.id) })),
    links: g.inspirationLinks,
  };
}

/**
 * The request details (T-02-14; Figma 118:471, 115:473, 118:645, 118:558, 118:813, 118:726): one
 * gift request as the customer sent it. Header: the back arrow, which opens "My Gift Requests",
 * and "occasion · who" as the title. No bar at the bottom; nothing can be edited; no order ID.
 *
 * The sections, top to bottom (F-02 BR-20, BR-21). Built: 1 and 2 (T-05-07), 5 (T-03-09, T-03-10),
 * "Ask for a consultation" (T-08-03), 6 (T-07-06), 3 and 4 (T-02-14), 7 (T-06-06), 8 (T-05-10);
 * the others are built by their own tasks in the places marked below, and until then are not on
 * the screen:
 *   1 the status and the timeline (T-05-07) · 2 the pickup address (T-05-07) · 5 the gift options
 *   (T-03-09, T-03-10) · "Ask for a consultation" (T-08-03) · 6 the way into the chat (T-07-06) ·
 *   3 "Your request" · 4 "Gifting tier" · 7 the review (T-06-06) · 8 the cancel button (T-05-10)
 */
export default function RequestDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  // The details, their gift options (T-03-09) and the comments of each gift option (T-03-10) are
  // read together; any of them failing shows the standard error of the screen. The server gives
  // the comments by gift option (T-03-06), so there is one call per gift option.
  const load = useCallback(async () => {
    const [details, giftOptions] = await Promise.all([getGiftRequest(id ?? ''), listGiftOptions(id ?? '')]);
    // The review (T-06-06) exists only for a Completed gift request.
    const [lists, review] = await Promise.all([
      Promise.all(giftOptions.map((o) => listComments(id ?? '', o.id))),
      details.status === 'completed' ? getReview(id ?? '') : Promise.resolve(null),
    ]);
    const comments: Record<string, GiftOptionComment[]> = {};
    giftOptions.forEach((o, i) => {
      comments[o.id] = lists[i];
    });
    return { ...details, giftOptions, comments, review };
  }, [id]);
  const { data, state, reload } = useScreenData(load);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  // Comments sent on this visit, shown under the older ones without reading everything again.
  const [sentComments, setSentComments] = useState<Record<string, GiftOptionComment[]>>({});
  // Sending a comment or a request: the standard loading and error states (T-01-08) over the screen.
  const sending = useRequest();

  const comment = async (option: GiftOption, text: string) => {
    try {
      const saved = await sending.run(() => writeComment(id ?? '', option.id, text));
      setSentComments((c) => ({ ...c, [option.id]: [...(c[option.id] ?? []), saved] }));
      return true;
    } catch (error) {
      // 409 GIFT_REQUEST_NOT_IN_PROGRESS, 404 GIFT_OPTION_NOT_FOUND and the rest have no text of
      // their own on the card: the standard error.
      sending.fail(error);
      return false;
    }
  };

  // "Cancel gift request" in the question (T-05-10): the screen goes back to the top and reads the
  // gift request again, which then shows Canceled with its timeline, and the line about the refund
  // when it was paid (T-05-07); the cancel button is gone. A refusal (409 CANCEL_NOT_ALLOWED once it
  // reached Preparing) has no text of its own: the standard error.
  const cancel = async () => {
    try {
      await sending.run(() => cancelGiftRequest(id ?? ''));
      scroll.current?.scrollTo({ y: 0, animated: false });
      reload();
    } catch (error) {
      sending.fail(error);
    }
  };

  const askAlternatives = async (note: string | null) => {
    try {
      await sending.run(() => askForAlternatives(id ?? '', note));
      return true;
    } catch (error) {
      sending.fail(error);
      return false;
    }
  };

  // "Ask for a consultation" (T-08-03): sent at once, with no question. The screen reads the gift
  // request again, which then has consultationRequestedAt and shows "Consultation requested" in
  // place of the button. A refusal (409 CONSULTATION_ALREADY_REQUESTED, CONSULTATION_NOT_IN_TIER,
  // CONSULTATION_NOT_IN_STATUS) has no text of its own: the standard error.
  const askConsultation = async () => {
    try {
      await sending.run(() => askForConsultation(id ?? ''));
      reload();
    } catch (error) {
      sending.fail(error);
    }
  };

  // "Send review" (T-06-06): the screen reads the gift request again, which then shows the sent
  // review, read only, waiting for approval. A refusal (409 REVIEW_ALREADY_EXISTS,
  // GIFT_REQUEST_NOT_COMPLETED, 400 VALIDATION_FAILED) has no text of its own: the standard error.
  const review = async (stars: number, text: string | null) => {
    try {
      await sending.run(() => sendReview(id ?? '', stars, text));
      reload();
    } catch (error) {
      sending.fail(error);
    }
  };

  // "Select this option" opens the checkout (T-04-04). The tap marks nothing as selected (F-03
  // BR-8): only a paid gift option is, which the screen reads again when it comes back into view.
  const select = (option: GiftOption) =>
    router.push({ pathname: '/checkout', params: { id: id ?? '', optionId: option.id } });

  const back = () => router.navigate('/gift-requests');

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        ref={scroll}
        // A tap on a button while the keyboard is open (the comment's send arrow, "Send" in the
        // alternatives sheet, which React Native routes through this ScrollView) acts at once
        // instead of only closing the keyboard.
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(FRAME_PADDING_TOP, insets.top + Spacing.two),
            paddingBottom: Math.max(FRAME_PADDING_BOTTOM, insets.bottom + Spacing.three),
          },
        ]}>
        {/* Figma "Header": the arrow back, 24 below it the title (Heading/M). */}
        <View style={styles.header}>
          <BackButton onPress={back} />
          {data ? (
            <ThemedText type="headingM" accessibilityRole="header" testID="request title">
              {occasionAndRecipient(data)}
            </ThemedText>
          ) : null}
        </View>

        <StandardState state={state} skeleton={<FormSkeleton />}>
          {data ? (
            <View style={styles.sections}>
              {/* 1 · Status and timeline — T-05-07 */}
              <StatusSection
                status={data.status}
                timeline={data.timeline ?? []}
                refunded={data.status === 'canceled' && data.payment != null}
              />
              {/* 2 · Pickup address — T-05-07, from Ready for Pickup on, kept when Completed */}
              {data.pickup ? <PickupSection address={data.pickup.address} note={data.pickup.note} /> : null}
              {/* 5 · Gift options — T-03-09 (comments and "Ask for alternatives": T-03-10) */}
              <GiftOptionsSection
                view={giftOptionsView(data.status, data.giftOptions)}
                onSelect={select}
                comments={withSent(data.comments, sentComments)}
                onComment={comment}
                onAskForAlternatives={askAlternatives}
              />
              {/* "Ask for a consultation" — T-08-03, Signature and Prestige */}
              <ConsultationSection
                tier={data.tier}
                status={data.status}
                requestedAt={data.consultationRequestedAt}
                onAsk={askConsultation}
              />
              {/* 6 · Chat — T-07-06: the way in; the dot goes once the chat was opened (read on focus). */}
              <ChatWayIn
                unread={data.hasUnreadMessage}
                onPress={() => router.push({ pathname: '/chat/[id]', params: { id: id ?? '' } })}
              />
              <View style={styles.section} testID="section your request">
                <SectionHeading title="Your request" />
                <RequestAnswers data={detailsData(data)} />
              </View>
              <TierSection tier={data.tier} />
              {/* 7 · Review — T-06-06, once Completed */}
              {data.status === 'completed' ? <ReviewSection review={data.review} onSend={review} /> : null}
              {/* 8 · Cancel — T-05-10, while cancelling is allowed */}
              <CancelSection status={data.status} onCancel={cancel} />
            </View>
          ) : null}
        </StandardState>
      </ScrollView>
      {sending.state !== 'ready' ? (
        <ThemedView style={StyleSheet.absoluteFill}>
          <StandardState state={sending.state} skeleton={<FormSkeleton />} />
        </ThemedView>
      ) : null}
    </ThemedView>
  );
}

/** The comments read from the server, with the ones sent on this visit after them. */
function withSent(
  loaded: Record<string, GiftOptionComment[]>,
  sent: Record<string, GiftOptionComment[]>,
): Record<string, GiftOptionComment[]> {
  const all: Record<string, GiftOptionComment[]> = { ...loaded };
  for (const [optionId, list] of Object.entries(sent)) {
    const known = new Set((all[optionId] ?? []).map((c) => c.id));
    all[optionId] = [...(all[optionId] ?? []), ...list.filter((c) => !known.has(c.id))];
  }
  return all;
}

/** Figma frames of the request details (390 wide): the header starts 56 from the top. */
const FRAME_PADDING_TOP = 56;
const FRAME_PADDING_BOTTOM = 48;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.three,
    gap: Spacing.five,
  },
  header: {
    gap: Spacing.four,
  },
  sections: {
    gap: Spacing.five,
  },
  section: {
    gap: Spacing.twoHalf,
  },
});
