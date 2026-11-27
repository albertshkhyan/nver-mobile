import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, StyleSheet, View } from 'react-native';

import { DiscardDialog } from '@/components/gift-request-form/discard-dialog';
import { FormHeader } from '@/components/gift-request-form/form-header';
import { InspirationStep } from '@/components/gift-request-form/inspiration-step';
import { SummaryStep } from '@/components/gift-request-form/summary-step';
import { TierStep } from '@/components/gift-request-form/tier-step';
import {
  OccasionStep,
  PreferencesStep,
  RecipientStep,
  type StepProps,
} from '@/components/gift-request-form/steps';
import { ThemedText } from '@/components/themed-text';
import { AuthLayout } from '@/components/ui/auth-layout';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useRequest } from '@/hooks/use-request';
import { createGiftRequest } from '@/lib/api/gift-requests';
import {
  EMPTY_ANSWERS,
  STEP_COUNT,
  STEP_TITLES,
  firstInvalidStep,
  hasAnswers,
  newFormId,
  toGiftRequestPayload,
  validateStep,
  type FieldName,
  type GiftRequestAnswers,
  type StepErrors,
} from '@/lib/gift-request-form';

/** The fields whose mark an answer clears when the customer changes it. */
const CLEARS: Partial<Record<keyof GiftRequestAnswers, FieldName[]>> = {
  occasion: ['occasion', 'occasionOther'],
  occasionOther: ['occasionOther'],
  occasionDate: ['occasionDate'],
  recipientRelation: ['recipientRelation', 'recipientRelationOther'],
  recipientRelationOther: ['recipientRelationOther'],
  recipientAge: ['recipientAge'],
  likes: ['likes'],
  tier: ['tier'],
};

/** Steps 1 to 5; step 6, the Summary, has its own buttons and is drawn below. */
const STEPS: Record<number, (props: StepProps) => ReactNode> = {
  1: OccasionStep,
  2: RecipientStep,
  3: PreferencesStep,
  4: InspirationStep,
  5: TierStep,
};

/** The photos as the parts of the sending call, in the order they were added. */
function uploadFiles(answers: GiftRequestAnswers) {
  return answers.inspirationPhotos.map((p, i) => ({
    uri: p.uri,
    name: p.fileName ?? `photo-${i + 1}.jpg`,
    type: p.mimeType ?? 'image/jpeg',
  }));
}

/**
 * The gift request form (T-02-09 to T-02-12; F-02 BR-4 to BR-9, BR-27). It keeps every answer
 * while the customer moves between the steps; only "Send gift request" on the Summary sends, and
 * nothing is kept as a draft once the form is left.
 */
export default function NewRequestScreen() {
  const [step, setStep] = useState(1);
  const [answers, setAnswers] = useState<GiftRequestAnswers>(EMPTY_ANSWERS);
  const [errors, setErrors] = useState<StepErrors>({});
  const [asking, setAsking] = useState(false);
  const { state, run, submit, fail } = useRequest();
  // The form's own number, made when it is first sent and kept for every new try (F-02 BR-27).
  const formId = useRef<string | null>(null);

  const update = useCallback((patch: Partial<GiftRequestAnswers>) => {
    setAnswers((a) => ({ ...a, ...patch }));
    // A changed answer loses its red mark; the step is checked again at "Next".
    setErrors((e) => {
      const cleared = (Object.keys(patch) as (keyof GiftRequestAnswers)[]).flatMap((k) => CLEARS[k] ?? []);
      if (!cleared.some((f) => e[f])) return e;
      const next = { ...e };
      for (const f of cleared) delete next[f];
      return next;
    });
  }, []);

  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);

  // "×": asks only when answers have been entered (F-02 BR-8).
  const close = useCallback(() => {
    Keyboard.dismiss();
    if (hasAnswers(answers)) setAsking(true);
    else leave();
  }, [answers, leave]);

  // The system back of Android does what "×" does, so that no answer is lost without the question.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close]),
  );

  const next = () => {
    const found = validateStep(step, answers);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    Keyboard.dismiss();
    if (step < STEP_COUNT) setStep(step + 1);
  };

  const back = () => {
    Keyboard.dismiss();
    setErrors({});
    setStep(step - 1);
  };

  // "Edit" on the Summary: that step opens with everything entered.
  const edit = (target: number) => {
    setErrors({});
    setStep(target);
  };

  // "Send gift request": the one call of the form (T-02-12). A refusal or no answer shows the
  // standard state and gives the Summary back with every answer; a new try sends the same formId.
  const send = () =>
    submit(async () => {
      const invalid = firstInvalidStep(answers);
      if (invalid !== null) {
        // Cannot happen through the steps; if it does, the step with the problem opens marked.
        setErrors(validateStep(invalid, answers));
        setStep(invalid);
        return;
      }
      formId.current ??= newFormId();
      try {
        const created = await run(() =>
          createGiftRequest(toGiftRequestPayload(answers, formId.current!), uploadFiles(answers)),
        );
        // The form closes and the request details of the new gift request open (T-02-14).
        router.replace({ pathname: '/request/[id]', params: { id: created.id } });
      } catch (error) {
        fail(error);
      }
    });

  const Step = STEPS[step];
  const summary = step === STEP_COUNT;

  return (
    <>
      <AuthLayout
        // A new scroll position for each step.
        key={step}
        gap={Spacing.four}
        state={state}
        // The Summary scrolls under a bar fixed at the bottom (T-02-12).
        fixedBottom={summary}
        bottom={
          summary ? (
            <View style={styles.summaryButtons}>
              <Button label="Back" variant="outlined" onPress={back} style={styles.summaryBack} />
              <Button label="Send gift request" onPress={send} style={styles.button} />
            </View>
          ) : (
            <View style={styles.buttons}>
              {step > 1 ? <Button label="Back" variant="outlined" onPress={back} style={styles.button} /> : null}
              <Button label="Next" onPress={next} style={styles.button} />
            </View>
          )
        }>
        <FormHeader step={step} onClose={close} />
        <ThemedText type="headingM" accessibilityRole="header">
          {STEP_TITLES[step - 1]}
        </ThemedText>
        {summary ? (
          <SummaryStep answers={answers} onEdit={edit} />
        ) : (
          <Step answers={answers} update={update} errors={errors} />
        )}
      </AuthLayout>
      <DiscardDialog
        visible={asking}
        onKeepEditing={() => setAsking(false)}
        onDiscard={() => {
          setAsking(false);
          leave();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // Figma "Buttons": "Back" and "Next" side by side, 16 apart; "Next" alone on step 1.
  buttons: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: Spacing.three,
    paddingTop: Spacing.four,
  },
  button: {
    flex: 1,
  },
  // Figma "Bottom bar" of the Summary: "Back" 112 wide, "Send gift request" the rest, 16 apart.
  summaryButtons: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: Spacing.three,
  },
  summaryBack: {
    width: 112,
  },
});
