import { Image, type ImageSource } from 'expo-image';
import { Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GiftingTier } from '@/lib/api/gift-requests';
import { formatOccasionDate } from '@/lib/gift-request-format';
import { linkText, tierChoice } from '@/lib/gift-request-form';

const LINK = require('@/assets/images/icons/inspiration/link.svg');
const EDIT_SLOP = { top: 12, bottom: 12, left: 16, right: 16 };

/**
 * What the customer entered, as the Summary of the form (T-02-12) and section 3 "Your request" of
 * the request details (T-02-14) show it. Both screens draw it the same way (Figma 142:851,
 * 115:473); an optional answer that is null was left empty and is left out.
 */
export type RequestAnswersData = {
  occasion: string;
  /** YYYY-MM-DD */
  occasionDate: string;
  relation: string;
  age: string;
  gender: string | null;
  likes: string;
  hobbies: string | null;
  avoid: string | null;
  inspirationText: string | null;
  /** source null: the photo cannot be fetched (the mock keeps no files); the thumbnail stays grey. */
  photos: { key: string; source: ImageSource | null }[];
  /** As sent, with http(s)://; shown without it. */
  links: string[];
};

/** "Edit" on the first line of a group (Summary only), with the step it opens. */
export type EditTarget = { step: number; what: string };
type OnEdit = (step: number) => void;

function Edit({ target, onEdit }: { target: EditTarget; onEdit: OnEdit }) {
  return (
    <Pressable
      onPress={() => onEdit(target.step)}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${target.what}`}
      hitSlop={EDIT_SLOP}
      testID={`edit ${target.what}`}>
      <ThemedText type="bodySRegular" themeColor="accent">
        Edit
      </ThemedText>
    </Pressable>
  );
}

/** One answer: its label (Body S, secondary) over its value (Body), 4 apart. */
function Answer({ label, edit, children }: { label: string; edit?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.answer}>
      <View style={styles.labelRow}>
        <ThemedText type="bodySRegular" themeColor="textSecondary">
          {label}
        </ThemedText>
        {edit}
      </View>
      {typeof children === 'string' ? <ThemedText type="bodyRegular">{children}</ThemedText> : children}
    </View>
  );
}

export const EDIT_TARGETS = {
  occasion: { step: 1, what: 'Occasion' },
  recipient: { step: 2, what: 'Recipient' },
  preferences: { step: 3, what: 'Preferences' },
  inspiration: { step: 4, what: 'Inspiration' },
  tier: { step: 5, what: 'Gifting tier' },
} as const satisfies Record<string, EditTarget>;

/**
 * The bordered box of the answers in four groups split by thin lines: occasion and date; who,
 * age, gender; what they like, hobbies, what to avoid; inspiration with its photos and links.
 * The whole inspiration group is left out when it is empty. With `onEdit`, each group has "Edit".
 */
export function RequestAnswers({ data, onEdit }: { data: RequestAnswersData; onEdit?: OnEdit }) {
  const theme = useTheme();
  const edit = (target: EditTarget) => (onEdit ? <Edit target={target} onEdit={onEdit} /> : undefined);

  const groups: ReactNode[] = [
    <View key="occasion" style={styles.group}>
      <Answer label="Occasion" edit={edit(EDIT_TARGETS.occasion)}>
        {data.occasion}
      </Answer>
      <Answer label="Date of the occasion">{formatOccasionDate(data.occasionDate)}</Answer>
    </View>,
    <View key="recipient" style={styles.group}>
      <Answer label="Who they are to you" edit={edit(EDIT_TARGETS.recipient)}>
        {data.relation}
      </Answer>
      <Answer label="Age">{data.age}</Answer>
      {data.gender ? <Answer label="Gender">{data.gender}</Answer> : null}
    </View>,
    <View key="preferences" style={styles.group}>
      <Answer label="What they like" edit={edit(EDIT_TARGETS.preferences)}>
        {data.likes}
      </Answer>
      {data.hobbies ? <Answer label="Hobbies">{data.hobbies}</Answer> : null}
      {data.avoid ? <Answer label="What to avoid">{data.avoid}</Answer> : null}
    </View>,
  ];

  const parts: { label: string; body: ReactNode }[] = [];
  if (data.inspirationText) parts.push({ label: 'Inspiration', body: data.inspirationText });
  if (data.photos.length > 0)
    parts.push({
      label: 'Photos',
      body: (
        <View style={styles.thumbnails}>
          {data.photos.map((p, i) => (
            <Image
              key={p.key}
              source={p.source}
              style={[styles.thumbnail, { backgroundColor: theme.skeleton }]}
              contentFit="cover"
              accessible
              accessibilityLabel={`Photo ${i + 1}`}
            />
          ))}
        </View>
      ),
    });
  if (data.links.length > 0)
    parts.push({
      label: 'Links',
      body: (
        <View style={styles.links}>
          {data.links.map((link, i) => (
            <View key={`${link}-${i}`} style={styles.link}>
              <Image source={LINK} style={styles.linkIcon} tintColor={theme.accent} />
              <ThemedText type="bodyRegular" themeColor="accent" numberOfLines={1} style={styles.linkText}>
                {linkText(link)}
              </ThemedText>
            </View>
          ))}
        </View>
      ),
    });
  if (parts.length > 0)
    groups.push(
      <View key="inspiration" style={styles.group}>
        {parts.map((p, i) => (
          // "Edit" sits on the first line of the group, whichever answer comes first.
          <Answer key={p.label} label={p.label} edit={i === 0 ? edit(EDIT_TARGETS.inspiration) : undefined}>
            {p.body}
          </Answer>
        ))}
      </View>,
    );

  return (
    <View style={[styles.box, { borderColor: theme.border }]}>
      {groups.map((g, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={[styles.divider, { backgroundColor: theme.border }]} /> : null}
          {g}
        </Fragment>
      ))}
    </View>
  );
}

/** A section heading (Heading/S) with "Edit" on the right on the Summary. */
export function SectionHeading({ title, edit }: { title: string; edit?: ReactNode }) {
  return (
    <View style={styles.labelRow}>
      <ThemedText type="headingS" accessibilityRole="header">
        {title}
      </ThemedText>
      {edit}
    </View>
  );
}

/** "Gifting tier": the heading and a bordered row with the tier name and its budget on the right. */
export function TierSection({ tier, onEdit }: { tier: GiftingTier; onEdit?: OnEdit }) {
  const theme = useTheme();
  const t = tierChoice(tier);
  return (
    <View style={styles.section}>
      <SectionHeading
        title="Gifting tier"
        edit={onEdit ? <Edit target={EDIT_TARGETS.tier} onEdit={onEdit} /> : undefined}
      />
      <View style={[styles.tierBox, { borderColor: theme.border }]}>
        <ThemedText type="bodyRegular">{t.name}</ThemedText>
        <ThemedText type="bodySRegular" themeColor="textSecondary">
          {t.budget}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.twoHalf,
  },
  box: {
    borderWidth: 1,
    borderRadius: Radius.medium,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  group: {
    gap: Spacing.three,
  },
  divider: {
    height: 1,
  },
  answer: {
    gap: Spacing.one,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  thumbnails: {
    flexDirection: 'row',
    gap: Spacing.twoHalf,
    marginTop: Spacing.one,
  },
  thumbnail: {
    width: 100,
    height: 100,
    borderRadius: Radius.medium,
  },
  links: {
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  linkIcon: {
    width: 16,
    height: 16,
  },
  linkText: {
    flex: 1,
  },
  tierBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: Radius.medium,
    padding: Spacing.three,
  },
});
