import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { CHIP_HEIGHT, ChipGroup } from '@/components/ui/chip';
import { TextLink } from '@/components/ui/text-link';
import { Spacing } from '@/constants/theme';
import { MinTouchTarget, TextTapSlopBody, TextTapSlopBodyS, touchSlop } from '@/constants/touch';

/* Tap areas grow with hitSlop only: the drawn size of each control (the Figma look) stays the same. */

type Slop = { top: number; bottom: number; left: number; right: number };

describe('touchSlop', () => {
  it('brings one line of Body S (20) and of Body (24) to 48 high', () => {
    expect(TextTapSlopBodyS.top + 20 + TextTapSlopBodyS.bottom).toBe(MinTouchTarget);
    expect(TextTapSlopBody.top + 24 + TextTapSlopBody.bottom).toBe(MinTouchTarget);
  });

  it('gives the shortest text tap ("Skip", about 32 wide) at least 48 in width', () => {
    expect(TextTapSlopBody.left + 32 + TextTapSlopBody.right).toBeGreaterThanOrEqual(MinTouchTarget);
  });

  it('never grows a control that is already 48 or larger', () => {
    expect(touchSlop({ width: 56, height: 48 })).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
  });

  it('stops at the cap of each side', () => {
    expect(touchSlop({ height: 20 }, { top: 3 })).toMatchObject({ top: 3, bottom: 14 });
  });
});

describe('Chip tap areas', () => {
  const choices = [
    { value: 'a', label: 'Birthday' },
    { value: 'b', label: 'Wedding' },
  ] as const;

  it('are 44 high and stop halfway into the 8 gap, so two chips never share a point', async () => {
    await render(<ChipGroup choices={choices} value={null} onChange={() => {}} />);
    const slop = screen.getByTestId('chip Birthday').props.hitSlop as Slop;

    expect(slop.top + CHIP_HEIGHT + slop.bottom).toBe(44);
    for (const side of [slop.top, slop.bottom, slop.left, slop.right]) {
      expect(side * 2).toBeLessThanOrEqual(Spacing.two);
    }
  });

  it('still choose on a tap', async () => {
    const onChange = jest.fn();
    await render(<ChipGroup choices={choices} value={null} onChange={onChange} />);
    await fireEvent.press(screen.getByTestId('chip Wedding'));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('TextLink tap area', () => {
  it('is 48 high and still opens on a tap', async () => {
    const onPress = jest.fn();
    await render(<TextLink lead="Don’t have an account?" label="Create account" onPress={onPress} />);
    const link = screen.getByRole('link', { name: 'Create account' });
    const slop = link.props.hitSlop as Slop;

    expect(slop.top + 20 + slop.bottom).toBe(MinTouchTarget);
    await fireEvent.press(link);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
