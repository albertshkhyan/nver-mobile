import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StandardState } from '@/components/standard-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { FormSkeleton } from '@/components/ui/form-skeleton';
import { Radius, Spacing } from '@/constants/theme';
import { useRequest } from '@/hooks/use-request';
import { useScreenData } from '@/hooks/use-screen-data';
import { useTheme } from '@/hooks/use-theme';
import { protectedImage } from '@/lib/api/client';
import { getGiftRequest, listGiftOptions } from '@/lib/api/gift-requests';
import { CheckoutText, payForGiftOption, type CheckoutOutcome } from '@/lib/checkout';
import { formatPriceUsd } from '@/lib/gift-options';
import { occasionAndRecipient } from '@/lib/gift-request-format';

const CLOSE = require('@/assets/images/icons/close.svg');
const TICK = require('@/assets/images/icons/timeline/tick.svg');

/**
 * The dialog over the checkout after a payment that did not go through (Figma 180:3321, 180:3341):
 * a title, a text and "Back to gift options". One general message: Stripe's reason is not shown.
 */
function CheckoutDialog({ title, text, onBack }: { title: string; text: string; onBack: () => void }) {
  const theme = useTheme();
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onBack} statusBarTranslucent>
      <View style={[styles.scrim, { backgroundColor: 'rgba(55, 53, 47, 0.4)' }]}>
        <View style={[styles.dialog, { backgroundColor: theme.background }]} accessibilityViewIsModal testID="checkout dialog">
          <ThemedText type="headingS" accessibilityRole="header">
            {title}
          </ThemedText>
          <ThemedText type="bodyRegular" themeColor="textSecondary">
            {text}
          </ThemedText>
          <Button label={CheckoutText.back} onPress={onBack} />
        </View>
      </View>
    </Modal>
  );
}

/** "Payment successful" (Figma 180:3310): a full screen with a green tick and "View gift request". */
function PaymentSuccessful({ onView }: { onView: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ThemedView
      style={[styles.success, { paddingBottom: Math.max(FRAME_PADDING_BOTTOM, insets.bottom + Spacing.three) }]}
      testID="payment successful">
      <View style={styles.successMiddle}>
        <View style={[styles.tickCircle, { backgroundColor: '#DDEDEA' }]}>
          <Image source={TICK} style={styles.tick} tintColor={theme.success} />
        </View>
        <ThemedText type="headingM" style={styles.center} accessibilityRole="header">
          {CheckoutText.successTitle}
        </ThemedText>
        <ThemedText type="bodyRegular" themeColor="textSecondary" style={styles.center}>
          {CheckoutText.successText}
        </ThemedText>
      </View>
      <Button label="View gift request" onPress={onView} />
    </ThemedView>
  );
}

/**
 * The checkout (T-04-04; Figma 180:3296): "×", "Checkout" with the gift request under it, the
 * summary card of the selected gift option with "Total", and "Pay $…" with the two lines about
 * the ways to pay. The price is the gift option's, nothing added (F-04 BR-3). No order ID.
 * Opened by "Select this option" (T-03-09) with the gift request and the gift option.
 */
export default function CheckoutScreen() {
  const { id, optionId } = useLocalSearchParams<{ id: string; optionId: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [outcome, setOutcome] = useState<CheckoutOutcome | null>(null);
  const paying = useRequest();

  // The gift request (for the line under the title) and the gift option as it is now, with the
  // version the payment sends back (T-04-02).
  const load = useCallback(async () => {
    const [details, options] = await Promise.all([getGiftRequest(id ?? ''), listGiftOptions(id ?? '')]);
    return { details, option: options.find((o) => o.id === optionId) ?? null };
  }, [id, optionId]);
  const { data, state } = useScreenData(load);

  // "×", "Back to gift options" and "View gift request" all go back to the request details, which
  // read the gift request again when they come into view (In Progress, or Approved and Selected).
  const leave = () => router.back();

  const pay = () =>
    paying.submit(async () => {
      if (!data?.option) return;
      try {
        // The loading state shows only while the server works, not while Stripe's sheet is open.
        const result = await payForGiftOption(id ?? '', data.option, paying.run);
        if (result !== 'canceled') setOutcome(result);
      } catch (error) {
        // No text of its own (503 with no Stripe keys, no connection, …): the standard state.
        paying.fail(error);
      }
    });

  if (outcome === 'succeeded') return <PaymentSuccessful onView={leave} />;

  const price = data?.option ? formatPriceUsd(data.option.priceUsd) : '';
  // A gift option deleted before the checkout read it: the same message as a changed one.
  const gone = data !== null && data.option === null;

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(FRAME_PADDING_TOP, insets.top + Spacing.two),
            paddingBottom: Math.max(FRAME_PADDING_BOTTOM, insets.bottom + Spacing.three),
          },
        ]}>
        <View style={styles.top}>
          <Pressable
            onPress={leave}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={Spacing.three}
            style={styles.close}
            testID="checkout close">
            <Image source={CLOSE} style={styles.closeIcon} tintColor={theme.text} />
          </Pressable>
          <View>
            <ThemedText type="headingM" accessibilityRole="header">
              Checkout
            </ThemedText>
            {data ? (
              <ThemedText type="bodySRegular" themeColor="textSecondary">
                {occasionAndRecipient(data.details)}
              </ThemedText>
            ) : null}
          </View>

          <StandardState state={state} skeleton={<FormSkeleton />}>
            {data?.option ? (
              <View style={[styles.card, { borderColor: theme.border }]} testID="checkout summary">
                <Image
                  source={protectedImage(data.option.image.url, data.option.image.id)}
                  style={[styles.image, { backgroundColor: theme.skeleton }]}
                  contentFit="cover"
                  accessible
                  accessibilityLabel={`Image of ${data.option.title}`}
                />
                <View style={styles.cardBody}>
                  <ThemedText type="bodySemiBold">{data.option.title}</ThemedText>
                  <ThemedText type="bodySRegular" themeColor="textSecondary" numberOfLines={4}>
                    {data.option.description}
                  </ThemedText>
                  <View style={[styles.divider, { backgroundColor: theme.border }]} />
                  <View style={styles.total} accessible accessibilityLabel={`Total ${price}`}>
                    <ThemedText type="bodySRegular" themeColor="textSecondary">
                      Total
                    </ThemedText>
                    <ThemedText type="headingS">{price}</ThemedText>
                  </View>
                </View>
              </View>
            ) : null}
          </StandardState>
        </View>

        {data?.option ? (
          <View style={styles.bottom}>
            <Button label={`Pay ${price}`} onPress={pay} style={styles.payButton} />
            <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
              {CheckoutText.payWays}
            </ThemedText>
            <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
              {CheckoutText.stripe}
            </ThemedText>
          </View>
        ) : null}
      </ScrollView>

      {paying.state !== 'ready' ? (
        <ThemedView style={StyleSheet.absoluteFill}>
          <StandardState state={paying.state} skeleton={<FormSkeleton />} />
        </ThemedView>
      ) : null}

      {outcome === 'failed' ? (
        <CheckoutDialog title={CheckoutText.failedTitle} text={CheckoutText.failedText} onBack={leave} />
      ) : null}
      {outcome === 'changed' || gone ? (
        <CheckoutDialog title={CheckoutText.changedTitle} text={CheckoutText.changedText} onBack={leave} />
      ) : null}
    </ThemedView>
  );
}

/** Figma frames of the checkout (390 × 844). */
const FRAME_PADDING_TOP = 56;
const FRAME_PADDING_BOTTOM = 48;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    gap: Spacing.five,
  },
  top: {
    gap: Spacing.four,
  },
  close: {
    alignSelf: 'flex-start',
  },
  closeIcon: {
    width: 24,
    height: 24,
  },
  card: {
    borderWidth: 1,
    borderRadius: Radius.medium,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: 200,
  },
  cardBody: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  divider: {
    height: 1,
    marginVertical: Spacing.one,
  },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottom: {
    gap: Spacing.one,
  },
  payButton: {
    marginBottom: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  scrim: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  dialog: {
    borderRadius: Radius.large,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  success: {
    flex: 1,
    paddingHorizontal: Spacing.three,
    justifyContent: 'space-between',
  },
  successMiddle: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  tickCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: {
    width: 28,
    height: 28,
  },
});
