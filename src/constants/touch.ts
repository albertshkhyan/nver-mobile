import type { Insets } from 'react-native';

/**
 * The smallest tap area we aim for: 48 × 48 (Android's 48 dp; above iOS's 44 pt).
 * Reached with hitSlop, so the drawn size of a control — the approved Figma look — never changes.
 */
export const MinTouchTarget = 48;

/**
 * The hitSlop that grows a control drawn `width` × `height` to MinTouchTarget on each axis.
 * `max` caps each side, so the tap area stops halfway to a neighbouring control and two tap
 * areas never overlap. Where a cap is lower than needed the area stays smaller than 48 —
 * that is the price of not moving anything on screen.
 */
export function touchSlop(
  size: { width?: number; height: number },
  max: Partial<Insets> = {},
): Required<Insets> {
  const grow = (drawn: number | undefined) =>
    drawn === undefined ? 0 : Math.max(0, Math.ceil((MinTouchTarget - drawn) / 2));
  const vertical = grow(size.height);
  // A text tap has no known width; 8 on each side brings the shortest word we use ("Skip") to 48.
  const horizontal = size.width === undefined ? TEXT_SIDE_SLOP : grow(size.width);
  const cap = (v: number, side?: number) => (side === undefined ? v : Math.min(v, side));
  return {
    top: cap(vertical, max.top),
    bottom: cap(vertical, max.bottom),
    left: cap(horizontal, max.left),
    right: cap(horizontal, max.right),
  };
}

const TEXT_SIDE_SLOP = 8;

/** A tap that is one line of Body S (line height 20): "Log in", "Send again", "See all", "Save". */
export const TextTapSlopBodyS = touchSlop({ height: 20 });

/** A tap that is one line of Body (line height 24): "Skip", "Done". */
export const TextTapSlopBody = touchSlop({ height: 24 });
