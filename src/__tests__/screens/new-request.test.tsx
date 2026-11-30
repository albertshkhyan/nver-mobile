import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';

import NewRequestScreen from '@/app/new-request';
import {
  EMPTY_ANSWERS,
  FieldError,
  hasAnswers,
  parseAge,
  toLocalISODate,
  toStepsOneToThreePayload,
  validateStep,
  type GiftRequestAnswers,
} from '@/lib/gift-request-form';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useFocusEffect: jest.fn(),
}));

/** The native wheel stands in as a button that turns it to a given day. */
let mockWheelTo: Date | null = null;
jest.mock('@/components/gift-request-form/date-wheel', () => {
  const { Pressable, Text } = require('react-native');
  return {
    DateWheel: ({ minimumDate, onChange }: { minimumDate: Date; onChange: (d: Date) => void }) => (
      <Pressable testID="wheel" onPress={() => onChange(mockWheelTo ?? minimumDate)}>
        <Text>{`min ${minimumDate.toDateString()}`}</Text>
      </Pressable>
    ),
  };
});

const filled: GiftRequestAnswers = {
  ...EMPTY_ANSWERS,
  occasion: 'birthday',
  occasionDate: '2027-01-03',
  recipientRelation: 'parent',
  recipientAge: '58',
  likes: 'Gardening',
};

describe('T-02-09 checks of the steps', () => {
  it('step 1: nothing entered → both texts', () => {
    expect(validateStep(1, EMPTY_ANSWERS)).toEqual({
      occasion: 'Choose an occasion.',
      occasionDate: 'Choose a date.',
    });
  });

  it('step 1 and 2: Other with an empty (or only spaces) text', () => {
    expect(validateStep(1, { ...filled, occasion: 'other', occasionOther: '  ' })).toEqual({
      occasionOther: 'Enter the occasion.',
    });
    expect(validateStep(2, { ...filled, recipientRelation: 'other' })).toEqual({
      recipientRelationOther: 'Enter who they are to you.',
    });
  });

  it('step 2: the age', () => {
    expect(validateStep(2, { ...EMPTY_ANSWERS })).toEqual({
      recipientRelation: 'Choose who they are to you.',
      recipientAge: 'Enter an age.',
    });
    for (const bad of ['121', '-1', '2.5', 'abc'])
      expect(validateStep(2, { ...filled, recipientAge: bad }).recipientAge).toBe(FieldError.ageRange);
    expect(parseAge('0')).toBe(0);
    expect(parseAge('120')).toBe(120);
    expect(validateStep(2, { ...filled, recipientAge: '0' })).toEqual({});
  });

  it('step 2: gender may stay empty', () => {
    expect(validateStep(2, { ...filled, recipientGender: null })).toEqual({});
  });

  it('step 3: what they like is required, the other two are not', () => {
    expect(validateStep(3, { ...filled, likes: ' ' })).toEqual({ likes: 'Tell us what they like.' });
    expect(validateStep(3, filled)).toEqual({});
  });

  it('knows when answers have been entered', () => {
    expect(hasAnswers(EMPTY_ANSWERS)).toBe(false);
    expect(hasAnswers({ ...EMPTY_ANSWERS, hobbies: 'x' })).toBe(true);
  });

  it('writes the phone day as YYYY-MM-DD with no time-zone shift', () => {
    expect(toLocalISODate(new Date(2027, 0, 3, 23, 59))).toBe('2027-01-03');
  });
});

describe('T-02-09 the values for the sending call (T-02-12)', () => {
  it('sends the fields of the Backend result, with the phone time zone', () => {
    expect(toStepsOneToThreePayload({ ...filled, recipientGender: 'female', hobbies: ' ' }, 'Asia/Yerevan')).toEqual({
      occasion: 'birthday',
      occasionDate: '2027-01-03',
      timeZone: 'Asia/Yerevan',
      recipientRelation: 'parent',
      recipientAge: 58,
      recipientGender: 'female',
      likes: 'Gardening',
    });
  });

  it('sends an Other text only with Other', () => {
    const p = toStepsOneToThreePayload({ ...filled, occasionOther: 'kept but not sent', recipientRelation: 'other', recipientRelationOther: ' Mentor ' }, 'UTC');
    expect(p.occasionOther).toBeUndefined();
    expect(p.recipientRelationOther).toBe('Mentor');
  });
});

describe('T-02-09 the form screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockWheelTo = null;
  });

  const chooseToday = async () => {
    await fireEvent.press(screen.getByTestId('date field'));
    await fireEvent.press(screen.getByTestId('wheel'));
    await fireEvent.press(screen.getByText('Done'));
  };

  it('shows the frame of step 1: ×, Step 1 of 6, the title, Next and no Back', async () => {
    await render(<NewRequestScreen />);
    expect(screen.getByTestId('form close')).toBeTruthy();
    expect(screen.getByText('Step 1 of 6')).toBeTruthy();
    expect(screen.getByText('Occasion')).toBeTruthy();
    expect(screen.getByText('Next')).toBeTruthy();
    expect(screen.queryByText('Back')).toBeNull();
    for (const c of ['Birthday', 'Anniversary', 'Wedding', 'New baby', 'Graduation', 'Holiday', 'Thank you', 'Corporate', 'Other'])
      expect(screen.getByTestId(`chip ${c}`)).toBeTruthy();
  });

  it('marks the empty required fields and stays on step 1', async () => {
    await render(<NewRequestScreen />);
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Choose an occasion.')).toBeTruthy();
    expect(screen.getByText('Choose a date.')).toBeTruthy();
    expect(screen.getByText('Step 1 of 6')).toBeTruthy();
  });

  it('opens the sheet starting at today, and writes the day chosen with "Done"', async () => {
    await render(<NewRequestScreen />);
    await fireEvent.press(screen.getByTestId('date field'));
    const sheet = screen.getByTestId('date sheet');
    expect(within(sheet).getByText('Date of the occasion')).toBeTruthy();
    expect(within(sheet).getByText(`min ${new Date().toDateString()}`)).toBeTruthy();
    mockWheelTo = new Date(2027, 0, 3);
    await fireEvent.press(screen.getByTestId('wheel'));
    await fireEvent.press(screen.getByText('Done'));
    expect(screen.queryByTestId('date sheet')).toBeNull();
    expect(screen.getByText('3 January 2027')).toBeTruthy();
  });

  it('Other opens a text field that stops at 100 characters', async () => {
    await render(<NewRequestScreen />);
    await fireEvent.press(screen.getByTestId('chip Other'));
    expect(screen.getByTestId('Other occasion input').props.maxLength).toBe(100);
    await chooseToday();
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Enter the occasion.')).toBeTruthy();
  });

  it('keeps every answer when moving back and forth, and Back needs no check', async () => {
    await render(<NewRequestScreen />);
    await fireEvent.press(screen.getByTestId('chip Birthday'));
    await chooseToday();
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Step 2 of 6')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('chip Parent'));
    await fireEvent.changeText(screen.getByTestId('Age input'), '58');
    await fireEvent.press(screen.getByTestId('chip Female'));
    await fireEvent.press(screen.getByTestId('chip Female')); // tapped again → empty
    expect(screen.getByTestId('chip Female').props.accessibilityState.selected).toBe(false);
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Step 3 of 6')).toBeTruthy();

    // Back with the required field empty.
    await fireEvent.press(screen.getByText('Back'));
    expect(screen.getByText('Step 2 of 6')).toBeTruthy();
    expect(screen.getByTestId('chip Parent').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('Age input').props.value).toBe('58');
    await fireEvent.press(screen.getByText('Back'));
    expect(screen.getByTestId('chip Birthday').props.accessibilityState.selected).toBe(true);
  });

  it('step 3: counters, the 500 limit and "Tell us what they like."', async () => {
    await render(<NewRequestScreen />);
    await fireEvent.press(screen.getByTestId('chip Birthday'));
    await chooseToday();
    await fireEvent.press(screen.getByText('Next'));
    await fireEvent.press(screen.getByTestId('chip Parent'));
    await fireEvent.changeText(screen.getByTestId('Age input'), '120');
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Preferences')).toBeTruthy();
    expect(screen.getByTestId('What they like input').props.maxLength).toBe(500);
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Tell us what they like.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('What they like input'), 'Jazz');
    expect(screen.getByTestId('What they like counter').props.children).toBe('4/500');
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Step 4 of 6')).toBeTruthy();
  });

  const chipOrder = () =>
    screen
      .queryAllByTestId(/^chip /)
      .map((c) => c.props.testID.replace(/^chip /, ''));

  const toStep2 = async () => {
    await fireEvent.press(screen.getByTestId('chip Birthday'));
    await chooseToday();
    await fireEvent.press(screen.getByText('Next'));
  };

  it('2. the chips stand in the order of the card: nine on step 1, eight and the gender on step 2', async () => {
    await render(<NewRequestScreen />);
    expect(chipOrder()).toEqual(['Birthday', 'Anniversary', 'Wedding', 'New baby', 'Graduation', 'Holiday', 'Thank you', 'Corporate', 'Other']);
    await toStep2();
    expect(chipOrder()).toEqual(['Partner', 'Parent', 'Child', 'Sibling', 'Friend', 'Colleague', 'Client', 'Other', 'Female', 'Male']);
    expect(screen.getByText('Who they are to you')).toBeTruthy();
    expect(screen.getByText('Gender (optional)')).toBeTruthy();
  });

  it('5. step 2: nothing entered marks both; 121 is out of range; Other stops at 100', async () => {
    await render(<NewRequestScreen />);
    await toStep2();
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Choose who they are to you.')).toBeTruthy();
    expect(screen.getByText('Enter an age.')).toBeTruthy();
    expect(screen.getByText('Step 2 of 6')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('chip Other'));
    expect(screen.getByTestId('Other recipient input').props.maxLength).toBe(100);
    await fireEvent.changeText(screen.getByTestId('Age input'), '121');
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByText('Enter who they are to you.')).toBeTruthy();
    expect(screen.getByText('Enter an age from 0 to 120.')).toBeTruthy();
    expect(screen.getByText('Step 2 of 6')).toBeTruthy();
  });

  it('7. step 3: the two optional boxes stop at 500 and count n/500', async () => {
    await render(<NewRequestScreen />);
    await toStep2();
    await fireEvent.press(screen.getByTestId('chip Parent'));
    await fireEvent.changeText(screen.getByTestId('Age input'), '0');
    await fireEvent.press(screen.getByText('Next'));
    for (const label of ['Hobbies (optional)', 'What to avoid (optional)']) {
      expect(screen.getByTestId(`${label} input`).props.maxLength).toBe(500);
      await fireEvent.changeText(screen.getByTestId(`${label} input`), 'Chess');
      expect(screen.getByTestId(`${label} counter`).props.children).toBe('5/500');
    }
  });

  it('× with no answers leaves at once', async () => {
    await render(<NewRequestScreen />);
    await fireEvent.press(screen.getByTestId('form close'));
    expect(router.back).toHaveBeenCalled();
  });

  it('× with answers asks; Keep editing stays; Discard leaves', async () => {
    await render(<NewRequestScreen />);
    await fireEvent.press(screen.getByTestId('chip Wedding'));
    await fireEvent.press(screen.getByTestId('form close'));
    expect(screen.getByText('Discard this gift request?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Keep editing'));
    expect(router.back).not.toHaveBeenCalled();
    expect(screen.getByTestId('chip Wedding').props.accessibilityState.selected).toBe(true);

    await fireEvent.press(screen.getByTestId('form close'));
    await fireEvent.press(screen.getByText('Discard'));
    expect(router.back).toHaveBeenCalled();
  });
});
