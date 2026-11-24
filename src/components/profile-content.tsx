import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Skeleton } from '@/components/standard-state';
import { ThemedText } from '@/components/themed-text';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { TextTapSlopBodyS } from '@/constants/touch';
import { useTheme } from '@/hooks/use-theme';
import { MaxLength } from '@/lib/auth-form';

const LOCK = require('@/assets/images/icons/profile/lock.svg');
const CHEVRON = require('@/assets/images/icons/profile/chevron-right.svg');
const LOG_OUT = require('@/assets/images/icons/profile/log-out.svg');

export type ProfileContentProps = {
  name: string;
  email: string;
  onNameChange: (name: string) => void;
  onSave: () => void;
  onChangePassword: () => void;
  onLogOut: () => void;
  nameError?: string;
  nameSaved?: boolean;
  passwordChanged?: boolean;
};

/** The user profile (T-01-12; Figma 98:1168 and its states, personal copy 10:1143). */
export function ProfileContent(props: ProfileContentProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(FRAME_PADDING_TOP, insets.top + Spacing.two) },
      ]}>
      <ThemedText type="headingM" accessibilityRole="header">
        Profile
      </ThemedText>

      <View style={styles.group}>
        <ThemedText type="bodySMedium" themeColor="textSecondary">
          Personal details
        </ThemedText>
        <View style={styles.fields}>
          <TextField
            label="Full name"
            value={props.name}
            onChangeText={props.onNameChange}
            maxLength={MaxLength.fullName}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            error={props.nameError}
            success={props.nameSaved ? 'Name saved.' : undefined}
            trailing={
              <Pressable onPress={props.onSave} accessibilityRole="button" hitSlop={SAVE_SLOP}>
                <ThemedText type="bodySMedium" themeColor="accent">
                  Save
                </ThemedText>
              </Pressable>
            }
          />
          <TextField label="E-mail" value={props.email} readOnly />
        </View>
      </View>

      <View style={styles.group}>
        <ThemedText type="bodySMedium" themeColor="textSecondary">
          Account
        </ThemedText>
        <View style={styles.list}>
          <Pressable
            onPress={props.onChangePassword}
            accessibilityRole="button"
            style={styles.listRow}>
            <View pointerEvents="none" style={[styles.separator, { backgroundColor: theme.border }]} />
            <View style={styles.label}>
              <Image source={LOCK} style={styles.icon} />
              <ThemedText type="body">Change password</ThemedText>
            </View>
            <Image source={CHEVRON} style={styles.chevron} />
          </Pressable>
          <Pressable onPress={props.onLogOut} accessibilityRole="button" style={styles.listRow}>
            <View style={styles.label}>
              <Image source={LOG_OUT} style={styles.icon} />
              <ThemedText type="body" themeColor="danger">
                Log out
              </ThemedText>
            </View>
          </Pressable>
          {/* Figma strokes sit inside the 96 px list, so the outline is drawn over the rows, not around them. */}
          <View pointerEvents="none" style={[styles.listOutline, { borderColor: theme.border }]} />
        </View>
        {props.passwordChanged ? (
          <ThemedText type="caption" themeColor="success" accessibilityLiveRegion="polite">
            Password changed.
          </ThemedText>
        ) : null}
      </View>
    </ScrollView>
  );
}

/** The standard loading state in the shape of the profile (T-01-08). */
export function ProfileSkeleton() {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.skeleton,
        { paddingTop: Math.max(FRAME_PADDING_TOP, insets.top + Spacing.two) - Spacing.three },
      ]}>
      <Skeleton width={120} height={32} />
      <Skeleton width={120} height={20} />
      <Skeleton height={48} radius={Radius.medium} />
      <Skeleton height={48} radius={Radius.medium} />
      <Skeleton width={80} height={20} />
      <Skeleton height={96} radius={Radius.medium} />
    </View>
  );
}

/**
 * "Save" sits inside the 48 high name field, 16 from its right edge: its tap area fills the field's
 * height and reaches that edge; on the left it stops 8 into the field, where typing starts.
 */
const SAVE_SLOP = { ...TextTapSlopBodyS, right: Spacing.three };

/** Figma Profile: padding 56 / 16 / 24; title and groups 32 apart; inside a group 12; fields 16. */
const FRAME_PADDING_TOP = 56;
const ROW_HEIGHT = 48;

const styles = StyleSheet.create({
  content: {
    gap: Spacing.five,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
  },
  group: {
    gap: Spacing.twoHalf,
  },
  fields: {
    gap: Spacing.three,
  },
  list: {
    borderRadius: Radius.medium,
    overflow: 'hidden',
  },
  listOutline: {
    ...StyleSheet.absoluteFill,
    borderWidth: 1,
    borderRadius: Radius.medium,
  },
  listRow: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
  },
  separator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 1,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
  },
  icon: {
    width: 20,
    height: 20,
  },
  chevron: {
    width: 24,
    height: 24,
  },
  skeleton: {
    gap: Spacing.three,
  },
});
