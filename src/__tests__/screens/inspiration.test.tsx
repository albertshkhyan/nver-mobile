import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';

import NewRequestScreen from '@/app/new-request';
import {
  EMPTY_ANSWERS,
  LINK_NOT_A_WEB_ADDRESS,
  hasAnswers,
  toInspirationPayload,
  toWebAddress,
  validateStep,
} from '@/lib/gift-request-form';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useFocusEffect: jest.fn(),
}));

jest.mock('@/components/gift-request-form/date-wheel', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot use imports
  const { Pressable } = require('react-native');
  return {
    DateWheel: ({ minimumDate, onChange }: { minimumDate: Date; onChange: (d: Date) => void }) => (
      <Pressable testID="wheel" onPress={() => onChange(minimumDate)} />
    ),
  };
});

/**
 * The bottom sheet as iOS runs it (the platform of these tests): shown while visible, and once it
 * has closed it calls onDismiss — the moment the app may show the camera or the library.
 */
const mockDismissOrder: string[] = [];
jest.mock('@/components/ui/bottom-sheet', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot use imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot use imports
  const { Pressable, View } = require('react-native');
  return {
    BottomSheet: ({ visible = true, onClose, onDismiss, children, testID }: {
      visible?: boolean; onClose: () => void; onDismiss?: () => void; children: React.ReactNode; testID?: string;
    }) => {
      const wasVisible = React.useRef(visible);
      React.useEffect(() => {
        if (wasVisible.current && !visible) {
          mockDismissOrder.push('dismissed');
          onDismiss?.();
        }
        wasVisible.current = visible;
      }, [visible, onDismiss]);
      if (!visible) return null;
      return (
        <View testID={testID}>
          <Pressable testID={testID ? `${testID} scrim` : undefined} onPress={onClose} />
          {children}
        </View>
      );
    },
  };
});

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

const picker = jest.mocked(ImagePicker);
let photoNo = 0;
const pickedPhoto = () => {
  photoNo += 1;
  return {
    canceled: false,
    assets: [{ uri: `file:///photo-${photoNo}.jpg`, mimeType: 'image/jpeg', fileName: `photo-${photoNo}.jpg`, fileSize: 1000, width: 10, height: 10 }],
  } as unknown as ImagePicker.ImagePickerResult;
};

/** Steps 1 to 3 with their required answers, then "Next" to step 4. */
async function openInspiration() {
  await render(<NewRequestScreen />);
  await fireEvent.press(screen.getByTestId('chip Birthday'));
  await fireEvent.press(screen.getByTestId('date field'));
  await fireEvent.press(screen.getByTestId('wheel'));
  await fireEvent.press(screen.getByText('Done'));
  await fireEvent.press(screen.getByText('Next'));
  await fireEvent.press(screen.getByTestId('chip Parent'));
  await fireEvent.changeText(screen.getByTestId('Age input'), '58');
  await fireEvent.press(screen.getByText('Next'));
  await fireEvent.changeText(screen.getByTestId('What they like input'), 'Gardening');
  await fireEvent.press(screen.getByText('Next'));
}

const addLink = async (text: string) => {
  await fireEvent.changeText(screen.getByTestId('link input'), text);
  await fireEvent.press(screen.getByTestId('link add'));
};

const choose = async (label: 'Take a photo' | 'Choose from library') => {
  await fireEvent.press(screen.getByTestId('add photo'));
  await fireEvent.press(screen.getByText(label));
};

const addPhotoFromLibrary = async () => {
  picker.launchImageLibraryAsync.mockResolvedValueOnce(pickedPhoto());
  await choose('Choose from library');
};

describe('T-02-10 the link rule (F-02 BR-24)', () => {
  it('keeps an address with http:// or https:// as typed', () => {
    expect(toWebAddress('https://example.com/watch')).toBe('https://example.com/watch');
    expect(toWebAddress('http://example.com')).toBe('http://example.com');
  });

  it('puts https:// in front of an address typed without it (criterion 6)', () => {
    expect(toWebAddress('example.com/watch')).toBe('https://example.com/watch');
    expect(toWebAddress('  example.com/watch  ')).toBe('https://example.com/watch');
  });

  it('refuses text that is not a web address (criterion 7)', () => {
    for (const bad of ['silk scarf', 'scarf', 'ftp://example.com', 'https://', 'example .com', ''])
      expect(toWebAddress(bad)).toBeNull();
  });
});

describe('T-02-10 the values for the sending call (T-02-12, T-02-07 Result)', () => {
  it('sends [] and no text when nothing is given', () => {
    expect(toInspirationPayload(EMPTY_ANSWERS)).toEqual({ inspirationLinks: [] });
    expect(toInspirationPayload({ ...EMPTY_ANSWERS, inspirationText: '   ' })).toEqual({ inspirationLinks: [] });
  });

  it('sends the text and the links in the order they were added', () => {
    expect(
      toInspirationPayload({
        ...EMPTY_ANSWERS,
        inspirationText: ' A silk scarf ',
        inspirationLinks: ['https://a.com', 'https://b.com'],
      }),
    ).toEqual({ inspirationText: 'A silk scarf', inspirationLinks: ['https://a.com', 'https://b.com'] });
  });

  it('step 4 has no required field, and an emptied list is not an answer', () => {
    expect(validateStep(4, EMPTY_ANSWERS)).toEqual({});
    expect(hasAnswers({ ...EMPTY_ANSWERS, inspirationLinks: [] })).toBe(false);
    expect(hasAnswers({ ...EMPTY_ANSWERS, inspirationLinks: ['https://a.com'] })).toBe(true);
    expect(hasAnswers({ ...EMPTY_ANSWERS, inspirationLinkDraft: 'exa' })).toBe(true);
  });
});

describe('T-02-10 the step Inspiration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    photoNo = 0;
  });

  it('1. shows the step, nothing is required, and Next with all empty opens step 5', async () => {
    await openInspiration();
    expect(screen.getByText('Step 4 of 6')).toBeTruthy();
    expect(screen.getByText('Inspiration')).toBeTruthy();
    expect(screen.getByText('What you have in mind (optional)')).toBeTruthy();
    expect(screen.getByText('Photos (optional)')).toBeTruthy();
    expect(screen.getByText('Add photo')).toBeTruthy();
    expect(screen.getByText('Links (optional)')).toBeTruthy();
    expect(screen.getByTestId('link input').props.placeholder).toBe('Paste a link');
    expect(screen.getByTestId('Photos (optional) counter')).toHaveTextContent('0/3');
    expect(screen.getByTestId('Links (optional) counter')).toHaveTextContent('0/3');
    expect(screen.getByText('Back')).toBeTruthy();
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Step 5 of 6')).toBeTruthy();
  });

  it('2. the text box stops at 500 and counts n/500', async () => {
    await openInspiration();
    const box = screen.getByTestId('What you have in mind (optional) input');
    expect(box.props.maxLength).toBe(500);
    await fireEvent.changeText(box, 'x'.repeat(74));
    expect(screen.getByTestId('What you have in mind (optional) counter')).toHaveTextContent('74/500');
  });

  it('3. Add photo opens the sheet with its two choices; a tap outside closes it; only pictures are offered', async () => {
    await openInspiration();
    await fireEvent.press(screen.getByTestId('add photo'));
    const sheet = screen.getByTestId('photo sheet');
    expect(within(sheet).getByText('Take a photo')).toBeTruthy();
    expect(within(sheet).getByText('Choose from library')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('photo sheet scrim'));
    expect(screen.queryByTestId('photo sheet')).toBeNull();

    await addPhotoFromLibrary();
    expect(picker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: ['images'] }));
  });

  it('iOS: the library opens only once the sheet has finished closing', async () => {
    await openInspiration();
    mockDismissOrder.length = 0;
    picker.launchImageLibraryAsync.mockImplementationOnce(async () => {
      mockDismissOrder.push('library');
      return pickedPhoto();
    });
    await fireEvent.press(screen.getByTestId('add photo'));
    await fireEvent.press(screen.getByText('Choose from library'));
    expect(picker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);
    expect(mockDismissOrder).toEqual(['dismissed', 'library']);
    expect(screen.getByTestId('photo 1')).toBeTruthy();
  });

  it('closing the sheet without a choice opens nothing', async () => {
    await openInspiration();
    await fireEvent.press(screen.getByTestId('add photo'));
    await fireEvent.press(screen.getByTestId('photo sheet scrim'));
    expect(picker.launchImageLibraryAsync).not.toHaveBeenCalled();
    expect(picker.launchCameraAsync).not.toHaveBeenCalled();
  });

  it('3. Take a photo asks for the camera; a refusal adds nothing', async () => {
    await openInspiration();
    picker.requestCameraPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    await choose('Take a photo');
    expect(picker.launchCameraAsync).not.toHaveBeenCalled();
    expect(screen.getByTestId('Photos (optional) counter')).toHaveTextContent('0/3');

    picker.requestCameraPermissionsAsync.mockResolvedValueOnce({ granted: true } as never);
    picker.launchCameraAsync.mockResolvedValueOnce(pickedPhoto());
    await choose('Take a photo');
    expect(picker.launchCameraAsync).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: ['images'] }));
    expect(screen.getByTestId('photo 1')).toBeTruthy();
  });

  it('4. three photos → 3/3 and no tile; × takes one out and the tile is back', async () => {
    await openInspiration();
    await addPhotoFromLibrary();
    await addPhotoFromLibrary();
    await addPhotoFromLibrary();
    expect(screen.getByTestId('Photos (optional) counter')).toHaveTextContent('3/3');
    expect(screen.queryByTestId('add photo')).toBeNull();

    await fireEvent.press(screen.getByTestId('remove photo 2'));
    expect(screen.getByTestId('Photos (optional) counter')).toHaveTextContent('2/3');
    expect(screen.getByTestId('add photo')).toBeTruthy();
  });

  it('5. links: a row per link, 3/3 hides the field, × takes one out', async () => {
    await openInspiration();
    await addLink('https://example.com/watch');
    expect(screen.getByText('https://example.com/watch')).toBeTruthy();
    expect(screen.getByTestId('link input').props.value).toBe('');
    await addLink('https://example.com/b');
    await addLink('https://example.com/c');
    expect(screen.getByTestId('Links (optional) counter')).toHaveTextContent('3/3');
    expect(screen.getAllByTestId('link row')).toHaveLength(3);
    expect(screen.queryByTestId('link input')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Remove link https://example.com/b'));
    expect(screen.getByTestId('Links (optional) counter')).toHaveTextContent('2/3');
    expect(screen.getByTestId('link input')).toBeTruthy();
  });

  it('6. example.com/watch is added as https://example.com/watch', async () => {
    await openInspiration();
    await addLink('example.com/watch');
    expect(screen.getByText('https://example.com/watch')).toBeTruthy();
  });

  it('7. not a web address → not added, red, keeps the text, shows the exact error; typing clears it', async () => {
    await openInspiration();
    await addLink('silk scarf');
    expect(screen.getByText(LINK_NOT_A_WEB_ADDRESS)).toBeTruthy();
    expect(screen.getByText('Enter a web address, for example https://example.com.')).toBeTruthy();
    expect(screen.getByTestId('link input').props.value).toBe('silk scarf');
    expect(screen.queryAllByTestId('link row')).toHaveLength(0);

    await fireEvent.changeText(screen.getByTestId('link input'), 'silk scarf.com');
    expect(screen.queryByText(LINK_NOT_A_WEB_ADDRESS)).toBeNull();
  });

  it('an empty field: Add does nothing', async () => {
    await openInspiration();
    await addLink('   ');
    expect(screen.queryAllByTestId('link row')).toHaveLength(0);
    expect(screen.queryByText(LINK_NOT_A_WEB_ADDRESS)).toBeNull();
  });

  it('8. back to step 3 and forward again keeps the text, the photos, the links and the typed link', async () => {
    await openInspiration();
    await fireEvent.changeText(screen.getByTestId('What you have in mind (optional) input'), 'A silk scarf');
    await addPhotoFromLibrary();
    await addLink('example.com/watch');
    await fireEvent.changeText(screen.getByTestId('link input'), 'exa');

    await fireEvent.press(screen.getByText('Back'));
    expect(screen.getByText('Step 3 of 6')).toBeTruthy();
    await fireEvent.press(screen.getByText('Next'));

    expect(screen.getByTestId('What you have in mind (optional) input').props.value).toBe('A silk scarf');
    expect(screen.getByTestId('photo 1')).toBeTruthy();
    expect(screen.getByText('https://example.com/watch')).toBeTruthy();
    expect(screen.getByTestId('link input').props.value).toBe('exa');
  });

  it('× after only inspiration answers asks before leaving', async () => {
    await openInspiration();
    await addPhotoFromLibrary();
    await fireEvent.press(screen.getByTestId('form close'));
    expect(screen.getByTestId('discard dialog')).toBeTruthy();
  });
});
