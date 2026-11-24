import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, StyleSheet, View } from 'react-native';

import { DiscardDialog } from '@/components/gift-request-form/discard-dialog';
import { FormHeader } from '@/components/gift-request-form/form-header';
import { InspirationStep } from '@/components/gift-request-form/inspiration-step';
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
import {
  EMPTY_ANSWERS,
  STEP_COUNT,
  STEP_TITLES,
  hasAnswers,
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
};

/** Steps 5 and 6 are built in T-02-11 and T-02-12; until then they show the frame only. */
function NotBuiltYet(_props: StepProps) {
  return null;
}

const STEPS: Record<number, (props: StepProps) => ReactNode> = {
  1: OccasionStep,
  2: RecipientStep,
  3: PreferencesStep,
  4: InspirationStep,
  5: NotBuiltYet,
  6: NotBuiltYet,
};

/**
 * The gift request form (T-02-09; F-02 BR-4 to BR-8). It keeps every answer while the customer
 * moves between the steps; nothing is sent before the last step (T-02-12) and nothing is kept as
 * a draft once the form is left.
 */
export default function NewRequestScreen() {
  const [step, setStep] = useState(1);
  const [answers, setAnswers] = useState<GiftRequestAnswers>(EMPTY_ANSWERS);
  const [errors, setErrors] = useState<StepErrors>({});
  const [asking, setAsking] = useState(false);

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

  const Step = STEPS[step];

  return (
    <>
      <AuthLayout
        // A new scroll position for each step.
        key={step}
        gap={Spacing.four}
        bottom={
          <View style={styles.buttons}>
            {step > 1 ? <Button label="Back" variant="outlined" onPress={back} style={styles.button} /> : null}
            <Button label="Next" onPress={next} style={styles.button} />
          </View>
        }>
        <FormHeader step={step} onClose={close} />
        <ThemedText type="headingM" accessibilityRole="header">
          {STEP_TITLES[step - 1]}
        </ThemedText>
        <Step answers={answers} update={update} errors={errors} />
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
});
