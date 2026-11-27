import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Figma "Scrim": color/text/primary at 40 %. */
const SCRIM_OPACITY = 0.4;
/** Figma "Bottom sheet": 48 under the content, or more on a phone with a home indicator. */
const SHEET_PADDING_BOTTOM = 48;

export type BottomSheetProps = {
  /** Shown while true (default). Keep the sheet mounted and switch this to get onDismiss. */
  visible?: boolean;
  onClose: () => void;
  /**
   * iOS only: called once the sheet has finished closing. Another screen that iOS shows over the
   * app (the camera, the photo library) must wait for it, or iOS does not show it at all.
   */
  onDismiss?: () => void;
  children: ReactNode;
  /** The inner layout of the sheet (padding top, gap); its sides and bottom are set here. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Figma "Bottom sheet" (the date of the occasion, 10:2294; "Add photo", 10:2725): white, radius 12
 * on top, 16 on the sides, over the scrim. A tap on the scrim or the system back closes it.
 */
export function BottomSheet({ visible = true, onClose, onDismiss, children, style, testID }: BottomSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={onClose}
      onDismiss={onDismiss}
      statusBarTranslucent>
      {/* The sheet rises with the keyboard, so a field in it (the note of T-03-10) stays in view. */}
      <KeyboardAvoidingView style={styles.modal} behavior="padding">
        <Pressable
          style={[StyleSheet.absoluteFill, styles.scrim, { backgroundColor: theme.text }]}
          onPress={onClose}
          accessibilityLabel="Close"
          testID={testID ? `${testID} scrim` : undefined}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              paddingBottom: Math.max(SHEET_PADDING_BOTTOM, insets.bottom + Spacing.three),
            },
            style,
          ]}
          testID={testID}>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modal: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    opacity: SCRIM_OPACITY,
  },
  sheet: {
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
    paddingHorizontal: Spacing.three,
  },
});
