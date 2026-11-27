import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { Radius, Spacing } from '@/constants/theme';
import { TextTapSlopBodyS, touchSlop } from '@/constants/touch';
import { useTheme } from '@/hooks/use-theme';
import {
  INSPIRATION_LINKS_MAX,
  INSPIRATION_PHOTOS_MAX,
  INSPIRATION_TEXT_MAX_LENGTH,
  LINK_NOT_A_WEB_ADDRESS,
  toWebAddress,
  type InspirationPhoto,
} from '@/lib/gift-request-form';

import type { StepProps } from './steps';

const PLUS = require('@/assets/images/icons/inspiration/plus.svg');
const REMOVE_PHOTO = require('@/assets/images/icons/inspiration/remove.svg');
const LINK = require('@/assets/images/icons/inspiration/link.svg');
const REMOVE_LINK = require('@/assets/images/icons/inspiration/link-remove.svg');
const CAMERA = require('@/assets/images/icons/inspiration/camera.svg');
const LIBRARY = require('@/assets/images/icons/inspiration/image.svg');

const TEXT_LABEL = 'What you have in mind (optional)';
const PHOTOS_LABEL = 'Photos (optional)';
const LINKS_LABEL = 'Links (optional)';

/**
 * Step 4, "Inspiration" (T-02-10; Figma "Form - Inspiration" 10:2591, "… - Add photo" 10:2690,
 * "… - 3 photos and 3 links" 10:2625, "… - Link not a web address" 10:2737). Everything is
 * optional and nothing is sent here: the answers go with the sending of T-02-12.
 */
export function InspirationStep({ answers, update }: StepProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  // The red mark of the link field belongs to "Add", not to "Next", so it lives on this step.
  const [linkError, setLinkError] = useState<string>();

  const photos = answers.inspirationPhotos;
  const links = answers.inspirationLinks;

  const addPhoto = (photo: InspirationPhoto) => {
    if (photos.length >= INSPIRATION_PHOTOS_MAX) return;
    update({ inspirationPhotos: [...photos, photo] });
  };

  // The choice made in the sheet, opened once the sheet has closed (see BottomSheet onDismiss).
  const pending = useRef<PhotoSource | null>(null);

  const launch = async () => {
    const source = pending.current;
    pending.current = null;
    if (!source) return;
    const photo = await pickPhoto(source);
    if (photo) addPhoto(photo);
  };

  const choose = (source: PhotoSource) => {
    pending.current = source;
    setSheetOpen(false);
    // iOS shows the camera or the library only after the sheet is gone: onDismiss starts it there.
    if (Platform.OS !== 'ios') void launch();
  };

  const addLink = () => {
    // An empty field: "Add" does nothing (not decided on the card — raised with the PM).
    if (answers.inspirationLinkDraft.trim().length === 0) return;
    const address = toWebAddress(answers.inspirationLinkDraft);
    if (!address) {
      // Not added: the field turns red and keeps what was typed (F-02 BR-24).
      setLinkError(LINK_NOT_A_WEB_ADDRESS);
      return;
    }
    update({ inspirationLinks: [...links, address], inspirationLinkDraft: '' });
    // The added link pushes the empty field down, under the keyboard: close the keyboard so the
    // customer sees the link and the field for the next one.
    Keyboard.dismiss();
  };

  return (
    <View style={styles.form}>
      <TextArea
        label={TEXT_LABEL}
        value={answers.inspirationText}
        onChangeText={(inspirationText) => update({ inspirationText })}
        maxLength={INSPIRATION_TEXT_MAX_LENGTH}
      />

      <View style={styles.field}>
        <LabelRow label={PHOTOS_LABEL} count={photos.length} max={INSPIRATION_PHOTOS_MAX} />
        <View style={styles.tiles}>
          {photos.map((photo, i) => (
            <PhotoTile
              key={`${photo.uri}-${i}`}
              photo={photo}
              index={i}
              onRemove={() => update({ inspirationPhotos: photos.filter((_, j) => j !== i) })}
            />
          ))}
          {/* At 3/3 the tile is gone, so a fourth photo cannot be added (F-02 BR-10). */}
          {photos.length < INSPIRATION_PHOTOS_MAX ? <AddPhotoTile onPress={() => setSheetOpen(true)} /> : null}
        </View>
      </View>

      <View style={styles.field}>
        <LabelRow label={LINKS_LABEL} count={links.length} max={INSPIRATION_LINKS_MAX} />
        {links.map((link, i) => (
          <LinkRow
            key={`${link}-${i}`}
            link={link}
            onRemove={() => update({ inspirationLinks: links.filter((_, j) => j !== i) })}
          />
        ))}
        {/* At 3/3 the field is gone, so a fourth link cannot be added (F-02 BR-10). */}
        {links.length < INSPIRATION_LINKS_MAX ? (
          <TextField
            accessibilityLabel={LINKS_LABEL}
            testID="link input"
            placeholder="Paste a link"
            value={answers.inspirationLinkDraft}
            onChangeText={(inspirationLinkDraft) => {
              update({ inspirationLinkDraft });
              setLinkError(undefined);
            }}
            onSubmitEditing={addLink}
            error={linkError}
            autoCapitalize="none"
            keyboardType="url"
            textContentType="URL"
            returnKeyType="done"
            trailing={
              <Pressable onPress={addLink} accessibilityRole="button" hitSlop={ADD_SLOP} testID="link add">
                <ThemedText type="bodySMedium" themeColor="accent">
                  Add
                </ThemedText>
              </Pressable>
            }
          />
        ) : null}
      </View>

      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onDismiss={() => void launch()}
        style={styles.sheet}
        testID="photo sheet">
        <SheetRow icon={CAMERA} label="Take a photo" divider onPress={() => choose('camera')} />
        <SheetRow icon={LIBRARY} label="Choose from library" onPress={() => choose('library')} />
      </BottomSheet>
    </View>
  );
}

/**
 * Opens the camera or the library and answers the photo, or null when the customer cancels or
 * the phone refuses access. What the app shows on a refused access is not decided (T-02-10 Out
 * of scope) — for now nothing happens; raised with the PM.
 */
type PhotoSource = 'camera' | 'library';

async function pickPhoto(source: PhotoSource): Promise<InspirationPhoto | null> {
  // Only pictures are offered (F-02 BR-26); one at a time, as in the frames.
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return null;
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return {
    uri: asset.uri,
    mimeType: asset.mimeType ?? null,
    fileName: asset.fileName ?? null,
    fileSize: asset.fileSize ?? null,
  };
}

/** Figma "Label row": the label (Body S/Medium) and the counter "n/3" (Caption/Regular, secondary). */
function LabelRow({ label, count, max }: { label: string; count: number; max: number }) {
  return (
    <View style={styles.labelRow}>
      <ThemedText type="bodySMedium">{label}</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary" testID={`${label} counter`}>
        {`${count}/${max}`}
      </ThemedText>
    </View>
  );
}

/** Figma "Add photo": a 100 × 100 tile, 1 px border, radius 8, "+" over "Add photo" (Caption/Medium). */
function AddPhotoTile({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Add photo"
      testID="add photo"
      style={({ pressed }) => [
        styles.tile,
        styles.addTile,
        { borderColor: theme.border, backgroundColor: theme.background, opacity: pressed ? 0.85 : 1 },
      ]}>
      <Image source={PLUS} style={styles.plus} />
      <ThemedText type="captionMedium" themeColor="textSecondary">
        Add photo
      </ThemedText>
    </Pressable>
  );
}

/** Figma "Photo n": the photo in a 100 × 100 tile, radius 8, with a round "×" (24, charcoal) 4 from the top right. */
function PhotoTile({ photo, index, onRemove }: { photo: InspirationPhoto; index: number; onRemove: () => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: theme.skeleton }]} testID={`photo ${index + 1}`}>
      <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`Remove photo ${index + 1}`}
        hitSlop={REMOVE_PHOTO_SLOP}
        testID={`remove photo ${index + 1}`}
        style={[styles.removePhoto, { backgroundColor: theme.backgroundInverse }]}>
        <Image source={REMOVE_PHOTO} style={styles.removePhotoIcon} />
      </Pressable>
    </View>
  );
}

/** Figma "Link": a 48 high row, 1 px border, radius 8 — link icon, the address on one line, "×". */
function LinkRow({ link, onRemove }: { link: string; onRemove: () => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.linkRow, { borderColor: theme.border, backgroundColor: theme.background }]} testID="link row">
      <Image source={LINK} style={styles.linkIcon} />
      <ThemedText type="bodyRegular" numberOfLines={1} ellipsizeMode="tail" style={styles.linkText}>
        {link}
      </ThemedText>
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`Remove link ${link}`}
        hitSlop={REMOVE_LINK_SLOP}>
        <Image source={REMOVE_LINK} style={styles.removeLinkIcon} />
      </Pressable>
    </View>
  );
}

/** Figma "Take a photo" / "Choose from library": 56 high, icon 24, 16 apart, Body/Medium. */
function SheetRow({
  icon,
  label,
  divider,
  onPress,
}: {
  icon: number;
  label: string;
  divider?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.sheetRow,
        divider ? { borderBottomWidth: 1, borderColor: theme.border } : null,
        { opacity: pressed ? 0.6 : 1 },
      ]}>
      <Image source={icon} style={styles.sheetIcon} />
      <ThemedText type="body">{label}</ThemedText>
    </Pressable>
  );
}

const TILE = 100;
const TILE_GAP = Spacing.twoHalf;
const REMOVE_PHOTO_SIZE = 24;
const REMOVE_LINK_SIZE = 20;
const LINK_ROW_PADDING_RIGHT = Spacing.twoHalf;

/** "Add" sits 16 from the right edge of the 48 high field, like "Save" of the profile name. */
const ADD_SLOP = { ...TextTapSlopBodyS, right: Spacing.three };
/** The round "×" is 4 from the tile's right edge and the next tile is 12 further: stop halfway. */
const REMOVE_PHOTO_SLOP = touchSlop(
  { width: REMOVE_PHOTO_SIZE, height: REMOVE_PHOTO_SIZE },
  { right: 4 + TILE_GAP / 2 },
);
/** The link "×" fills the row's height and stops at its right edge (rows are 8 apart). */
const REMOVE_LINK_SLOP = touchSlop(
  { width: REMOVE_LINK_SIZE, height: REMOVE_LINK_SIZE },
  { right: LINK_ROW_PADDING_RIGHT },
);

const styles = StyleSheet.create({
  // Figma "Form": fields 24 apart; inside a field 8 apart.
  form: {
    gap: Spacing.four,
  },
  field: {
    gap: Spacing.two,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tiles: {
    flexDirection: 'row',
    gap: TILE_GAP,
  },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: Radius.medium,
    overflow: 'hidden',
  },
  addTile: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
  },
  plus: {
    width: 24,
    height: 24,
  },
  removePhoto: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: REMOVE_PHOTO_SIZE,
    height: REMOVE_PHOTO_SIZE,
    borderRadius: REMOVE_PHOTO_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePhotoIcon: {
    width: 16,
    height: 16,
  },
  linkRow: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.medium,
    paddingLeft: Spacing.three,
    paddingRight: LINK_ROW_PADDING_RIGHT,
  },
  linkIcon: {
    width: 16,
    height: 16,
  },
  linkText: {
    flex: 1,
  },
  removeLinkIcon: {
    width: REMOVE_LINK_SIZE,
    height: REMOVE_LINK_SIZE,
  },
  // Figma "Bottom sheet" (10:2725): 8 above the first row, rows 56 high.
  sheet: {
    paddingTop: Spacing.two,
  },
  sheetRow: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  sheetIcon: {
    width: 24,
    height: 24,
  },
});
