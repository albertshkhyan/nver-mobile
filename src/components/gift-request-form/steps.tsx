import { Platform, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ChipGroup } from '@/components/ui/chip';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import {
  GENDER_CHOICES,
  OCCASION_CHOICES,
  OTHER_MAX_LENGTH,
  PREFERENCE_MAX_LENGTH,
  RECIPIENT_CHOICES,
  type GiftRequestAnswers,
  type StepErrors,
} from '@/lib/gift-request-form';

import { DateField } from './date-field';

export type StepProps = {
  answers: GiftRequestAnswers;
  update: (patch: Partial<GiftRequestAnswers>) => void;
  errors: StepErrors;
};

/** The red text under a group of chips (Caption/Regular, color/danger). */
function GroupError({ text }: { text?: string }) {
  return text ? (
    <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite">
      {text}
    </ThemedText>
  ) : null;
}

/** Step 1, "Occasion": nine chips with no label (the title names them), Other's text, the date. */
export function OccasionStep({ answers, update, errors }: StepProps) {
  return (
    <View style={styles.form}>
      <View style={styles.field}>
        <ChipGroup
          choices={OCCASION_CHOICES}
          value={answers.occasion}
          onChange={(occasion) => update({ occasion })}
          error={!!errors.occasion}
          accessibilityLabel="Occasion"
        />
        <GroupError text={errors.occasion} />
        {answers.occasion === 'other' ? (
          <TextField
            accessibilityLabel="Other occasion"
            testID="Other occasion input"
            value={answers.occasionOther}
            onChangeText={(occasionOther) => update({ occasionOther })}
            maxLength={OTHER_MAX_LENGTH}
            autoCapitalize="sentences"
            autoCorrect
            error={errors.occasionOther}
          />
        ) : null}
      </View>
      <DateField
        value={answers.occasionDate}
        onChange={(occasionDate) => update({ occasionDate })}
        error={errors.occasionDate}
      />
    </View>
  );
}

/** Step 2, "Recipient": who they are (eight chips), Other's text, age, gender (optional). */
export function RecipientStep({ answers, update, errors }: StepProps) {
  return (
    <View style={styles.form}>
      <View style={styles.field}>
        <ThemedText type="bodySMedium">Who they are to you</ThemedText>
        <ChipGroup
          choices={RECIPIENT_CHOICES}
          value={answers.recipientRelation}
          onChange={(recipientRelation) => update({ recipientRelation })}
          error={!!errors.recipientRelation}
          accessibilityLabel="Who they are to you"
        />
        <GroupError text={errors.recipientRelation} />
        {answers.recipientRelation === 'other' ? (
          <TextField
            accessibilityLabel="Who they are to you, other"
            testID="Other recipient input"
            value={answers.recipientRelationOther}
            onChangeText={(recipientRelationOther) => update({ recipientRelationOther })}
            maxLength={OTHER_MAX_LENGTH}
            autoCapitalize="sentences"
            autoCorrect
            error={errors.recipientRelationOther}
          />
        ) : null}
      </View>
      <TextField
        label="Age"
        value={answers.recipientAge}
        onChangeText={(recipientAge) => update({ recipientAge })}
        // A keyboard with "-" and "." too, so that "-1" and "2.5" can be typed and are refused
        // with their text, as the card checks them.
        keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
        error={errors.recipientAge}
      />
      <View style={styles.field}>
        <ThemedText type="bodySMedium">Gender (optional)</ThemedText>
        <ChipGroup
          choices={GENDER_CHOICES}
          value={answers.recipientGender}
          onChange={(recipientGender) => update({ recipientGender })}
          clearable
          accessibilityLabel="Gender (optional)"
        />
      </View>
    </View>
  );
}

/** Step 3, "Preferences": three text boxes of up to 500 characters with a counter. */
export function PreferencesStep({ answers, update, errors }: StepProps) {
  return (
    <View style={styles.form}>
      <TextArea
        label="What they like"
        value={answers.likes}
        onChangeText={(likes) => update({ likes })}
        maxLength={PREFERENCE_MAX_LENGTH}
        error={errors.likes}
      />
      <TextArea
        label="Hobbies (optional)"
        value={answers.hobbies}
        onChangeText={(hobbies) => update({ hobbies })}
        maxLength={PREFERENCE_MAX_LENGTH}
      />
      <TextArea
        label="What to avoid (optional)"
        value={answers.avoid}
        onChangeText={(avoid) => update({ avoid })}
        maxLength={PREFERENCE_MAX_LENGTH}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Figma "Form": fields 24 apart; inside a field 8 apart.
  form: {
    gap: Spacing.four,
  },
  field: {
    gap: Spacing.two,
  },
});
