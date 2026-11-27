import { StyleSheet, View } from 'react-native';

import { RequestAnswers, TierSection, type RequestAnswersData } from '@/components/gift-request/request-answers';
import { Spacing } from '@/constants/theme';
import {
  genderText,
  occasionText,
  optionalText,
  relationText,
  type GiftRequestAnswers,
} from '@/lib/gift-request-form';

/** The form's answers as the shared view takes them; empty optional answers become null. */
export function summaryData(a: GiftRequestAnswers): RequestAnswersData {
  return {
    occasion: occasionText(a),
    occasionDate: a.occasionDate ?? '',
    relation: relationText(a),
    age: a.recipientAge.trim(),
    gender: genderText(a.recipientGender),
    likes: a.likes.trim(),
    hobbies: optionalText(a.hobbies),
    avoid: optionalText(a.avoid),
    inspirationText: optionalText(a.inspirationText),
    photos: a.inspirationPhotos.map((p, i) => ({ key: `${p.uri}-${i}`, source: { uri: p.uri } })),
    links: [...a.inspirationLinks],
  };
}

/**
 * Step 6, "Summary" (T-02-12; Figma 142:940, 142:851, 142:1029): the answers of steps 1 to 5 in
 * one bordered box, four groups split by thin lines, and the gifting tier under the box — drawn
 * as section 3 and 4 of the request details are, with "Edit" on each group.
 */
export function SummaryStep({
  answers,
  onEdit,
}: {
  answers: GiftRequestAnswers;
  onEdit: (step: number) => void;
}) {
  return (
    <View style={styles.summary}>
      <RequestAnswers data={summaryData(answers)} onEdit={onEdit} />
      {answers.tier ? <TierSection tier={answers.tier} onEdit={onEdit} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    gap: Spacing.four,
  },
});
