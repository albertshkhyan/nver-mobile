import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { GiftRequestStatus } from '@/lib/api/gift-requests';
import {
  REFUNDED_IN_FULL,
  formatReachedAt,
  timelineStages,
  type StageState,
  type TimelineEntry,
} from '@/lib/gift-request-timeline';

import { SectionHeading } from './request-answers';
import { StatusPill } from './status-pill';

const TICK = require('@/assets/images/icons/timeline/tick.svg');
const CROSS = require('@/assets/images/icons/timeline/cross.svg');
const LOCATION = require('@/assets/images/icons/timeline/location.svg');

const DOT = 20;
/** The name line is 24 high; the dot sits in its middle. */
const DOT_TOP = (24 - DOT) / 2;

/** The mark of a stage (Figma "Timeline stage"): Reached, Current, Ahead or Canceled. */
function StageDot({ state }: { state: StageState }) {
  const theme = useTheme();
  if (state === 'reached' || state === 'canceled') {
    const color = state === 'canceled' ? theme.danger : theme.backgroundInverse;
    return (
      <View style={[styles.dot, { backgroundColor: color }]}>
        <Image source={state === 'canceled' ? CROSS : TICK} style={styles.glyph} tintColor={theme.background} />
      </View>
    );
  }
  if (state === 'current') {
    return (
      <View style={[styles.dot, styles.ring, { borderColor: theme.backgroundInverse }]}>
        <View style={[styles.core, { backgroundColor: theme.backgroundInverse }]} />
      </View>
    );
  }
  return <View style={[styles.dot, styles.ring, { borderColor: theme.textTertiary, borderWidth: 1.5 }]} />;
}

/**
 * Section 1 of the request details (T-05-07; Figma 150:5924, 153:7568, 153:7673): one bordered box
 * with the status pill, for a cancelled paid gift request the line about the refund, and the
 * timeline — dots joined by a thin line, the line under the last stage hidden.
 */
export function StatusSection({
  status,
  timeline,
  refunded,
}: {
  status: GiftRequestStatus;
  timeline: readonly TimelineEntry[];
  /** A cancelled gift request that was paid (F-05 BR-15). */
  refunded: boolean;
}) {
  const theme = useTheme();
  const stages = timelineStages(status, timeline);

  return (
    <View style={[styles.box, { borderColor: theme.border }]} testID="section status">
      <View style={styles.top}>
        <StatusPill status={status} size="medium" />
        {status === 'canceled' && refunded ? (
          <ThemedText type="bodySRegular" themeColor="textSecondary">
            {REFUNDED_IN_FULL}
          </ThemedText>
        ) : null}
      </View>
      <View accessibilityRole="list" accessibilityLabel="Timeline">
        {stages.map((stage, i) => {
          const last = i === stages.length - 1;
          const date = stage.reachedAt ? formatReachedAt(stage.reachedAt) : null;
          const name =
            stage.state === 'current' ? 'bodySemiBold' : ('bodyRegular' as 'bodySemiBold' | 'bodyRegular');
          const nameColor =
            stage.state === 'ahead' ? 'textTertiary' : stage.state === 'canceled' ? 'danger' : 'text';
          return (
            <View
              key={stage.status}
              style={[styles.stage, last ? null : styles.stageGap]}
              accessible
              accessibilityLabel={`${stage.label}${date ? `, ${date}` : ''}${
                stage.state === 'current' ? ', current' : stage.state === 'ahead' ? ', not reached yet' : ''
              }`}
              testID={`stage ${stage.label}`}>
              <View style={styles.rail}>
                <StageDot state={stage.state} />
                {last ? null : <View style={[styles.line, { backgroundColor: theme.border }]} />}
              </View>
              <View style={styles.texts}>
                <ThemedText type={name} themeColor={nameColor}>
                  {stage.label}
                </ThemedText>
                {date ? (
                  <ThemedText type="bodySRegular" themeColor="textSecondary">
                    {date}
                  </ThemedText>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Section 2 of the request details (T-05-07; Figma 153:7131, 153:7276): "Pickup address" and a box
 * with the location icon, the address and, in grey, the admin's note when there is one. There from
 * Ready for Pickup on; the customer confirms nothing here (F-05 BR-10).
 */
export function PickupSection({ address, note }: { address: string; note: string | null }) {
  const theme = useTheme();
  return (
    <View style={styles.section} testID="section pickup">
      <SectionHeading title="Pickup address" />
      <View style={[styles.pickupBox, { borderColor: theme.border }]}>
        <Image source={LOCATION} style={styles.location} tintColor={theme.textSecondary} />
        <View style={styles.texts}>
          <ThemedText type="bodyRegular">{address}</ThemedText>
          {note ? (
            <ThemedText type="bodySRegular" themeColor="textSecondary">
              {note}
            </ThemedText>
          ) : null}
        </View>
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
  top: {
    gap: Spacing.two,
  },
  stage: {
    flexDirection: 'row',
    gap: Spacing.twoHalf,
  },
  stageGap: {
    paddingBottom: Spacing.three,
  },
  rail: {
    width: DOT,
    alignItems: 'center',
  },
  dot: {
    width: DOT,
    height: DOT,
    marginTop: DOT_TOP,
    borderRadius: DOT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    borderWidth: 2,
  },
  core: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  glyph: {
    width: 12,
    height: 12,
  },
  // The thin line from under this dot down to the next one.
  line: {
    flex: 1,
    width: 1,
    marginTop: DOT_TOP,
    marginBottom: -(Spacing.three + DOT_TOP),
  },
  texts: {
    flex: 1,
    gap: Spacing.one,
  },
  pickupBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.medium,
    padding: Spacing.three,
  },
  location: {
    width: 16,
    height: 16,
    marginTop: 4,
  },
});
