import type { CSSProperties } from 'react';

export type HeatRank = 'lowest' | 'highest' | 'middle';

export interface Heat {
  style: CSSProperties;
  rank: HeatRank;
}

/** The lowest value of a row: deep green with white bold text, off the hue scale (TECH_SPEC 7.1.2). */
const LOWEST_STYLE = { backgroundColor: '#15803d', color: '#ffffff', fontWeight: 700 } as const;

/** Hue stops of the pastel scale: green, yellow, orange, red (TECH_SPEC 7.1.2, step 5). */
const HUE_STOPS: ReadonlyArray<readonly [position: number, hue: number]> = [
  [0, 135],
  [0.34, 55],
  [0.67, 28],
  [1, 0],
];

/** Linear interpolation of the hue between the stops around `position` (0 to 1). */
function hueAt(position: number): number {
  for (let i = 1; i < HUE_STOPS.length; i += 1) {
    const [toPosition, toHue] = HUE_STOPS[i];
    if (position <= toPosition) {
      const [fromPosition, fromHue] = HUE_STOPS[i - 1];
      return fromHue + ((position - fromPosition) / (toPosition - fromPosition)) * (toHue - fromHue);
    }
  }
  return HUE_STOPS[HUE_STOPS.length - 1][1];
}

/**
 * Heat colour of `value` between the lowest and highest value of its row (or column).
 * The lowest value is deep green with white bold text; everything above it is a pastel on the
 * green -> yellow -> orange -> red scale with dark text, so text stays readable on every step.
 * When every value is equal they are all "lowest".
 */
export function heatColor(value: number, low: number, high: number): Heat {
  // Clamped, so a value below low counts as low and one above high as high. When high is not
  // above low every value is equal, and all of them are the lowest.
  const position = high > low ? Math.min(1, Math.max(0, (value - low) / (high - low))) : 0;
  if (position === 0) return { style: { ...LOWEST_STYLE }, rank: 'lowest' };
  return {
    style: { backgroundColor: `hsl(${hueAt(position)} 85% 74%)`, color: '#111827', fontWeight: 400 },
    rank: position === 1 ? 'highest' : 'middle',
  };
}

/** Swatches for a legend, from lowest to highest, using the same colours as the table. */
export function heatLegendSteps(count = 5): Heat[] {
  // Element i is heatColor(i, 0, count - 1); count 1 is the all-equal case (a single "lowest").
  return Array.from({ length: Math.max(0, count) }, (_, i) => heatColor(i, 0, count - 1));
}
