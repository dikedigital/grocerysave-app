import { heatColor, heatLegendSteps } from '../heatColor';
import type { Heat } from '../heatColor';

/** TECH_SPEC 7.1.2, rule 3: exactly these three properties. */
const LOWEST_STYLE = { backgroundColor: '#15803d', color: '#ffffff', fontWeight: 700 };

/**
 * The hue of a pastel style. Only the exact CSS form of rule 4 is accepted: `hsl(<hue> 85% 74%)`,
 * space-separated, a plain number for the hue (no unit, no commas).
 */
function hueOf(heat: Heat): number {
  const text = String(heat.style.backgroundColor);
  const match = /^hsl\((-?\d+(?:\.\d+)?) 85% 74%\)$/.exec(text);
  if (!match) throw new Error(`not a pastel hsl() colour: ${text}`);
  return Number(match[1]);
}

/** A pastel (non-lowest) heat with the given rank and a hue within 0.5 of `hue`. */
function expectPastel(heat: Heat, rank: 'middle' | 'highest', hue: number) {
  expect(heat.rank).toBe(rank);
  expect(Object.keys(heat.style).sort()).toEqual(['backgroundColor', 'color', 'fontWeight']);
  expect(heat.style.color).toBe('#111827');
  expect(heat.style.fontWeight).toBe(400);
  expect(Math.abs(hueOf(heat) - hue)).toBeLessThanOrEqual(0.5);
}

describe('heatColor: a row of 10, 12.5 and 15 (low 10, high 15)', () => {
  it('10, the lowest: deep green, white, bold', () => {
    expect(heatColor(10, 10, 15)).toEqual({ rank: 'lowest', style: LOWEST_STYLE });
  });

  it('12.5, half way: a middle pastel, hue about 41.91 (between the 0.34 and 0.67 stops)', () => {
    // position 0.5: 55 + (0.5 - 0.34) / (0.67 - 0.34) * (28 - 55) = 41.909...
    expectPastel(heatColor(12.5, 10, 15), 'middle', 41.91);
  });

  it('15, the highest: red pastel, exactly hsl(0 85% 74%)', () => {
    expect(heatColor(15, 10, 15)).toEqual({
      rank: 'highest',
      style: { backgroundColor: 'hsl(0 85% 74%)', color: '#111827', fontWeight: 400 },
    });
  });
});

describe('heatColor: values outside the range are clamped', () => {
  it.each([9.99, 5, 0, -100])('%p, below the low of 10, counts as the low', (value) => {
    expect(heatColor(value, 10, 15)).toEqual(heatColor(10, 10, 15));
    expect(heatColor(value, 10, 15).rank).toBe('lowest');
  });

  it.each([15.01, 20, 1000])('%p, above the high of 15, counts as the high', (value) => {
    expect(heatColor(value, 10, 15)).toEqual(heatColor(15, 10, 15));
    expect(heatColor(value, 10, 15).rank).toBe('highest');
  });
});

describe('heatColor: every value equal', () => {
  it('a row of 4, 4, 4 (low = high = 4): every value is the lowest', () => {
    for (const value of [4, 4, 4]) expect(heatColor(value, 4, 4)).toEqual({ rank: 'lowest', style: LOWEST_STYLE });
  });

  it('high below low counts as all equal: position 0, lowest, whatever the value', () => {
    expect(heatColor(7, 10, 1)).toEqual({ rank: 'lowest', style: LOWEST_STYLE });
    expect(heatColor(100, 10, 1).rank).toBe('lowest');
  });
});

describe('heatColor: the hue scale (rule 5)', () => {
  it.each([
    [34, 55], // the yellow stop
    [67, 28], // the orange stop
    [100, 0],
    [17, 95],
    [50.5, 41.5],
    [83.5, 14],
    [1, 132.6],
  ])('on 0..100, value %p has hue %p (within 0.5)', (value, hue) => {
    expectPastel(heatColor(value, 0, 100), value === 100 ? 'highest' : 'middle', hue);
  });

  it('the stops are at 0.34 and 0.67, not at thirds', () => {
    // With stops at thirds, 34 would be 135 - 80 * 0.34 / 0.3333 < 54 and 67 would be near 27.
    expect(hueOf(heatColor(34, 0, 100))).toBeCloseTo(55, 6);
    expect(hueOf(heatColor(67, 0, 100))).toBeCloseTo(28, 6);
  });

  it('the hue falls steadily as the value grows', () => {
    const hues = Array.from({ length: 1000 }, (_, i) => hueOf(heatColor(i + 1, 0, 1000)));
    for (let i = 1; i < hues.length; i += 1) expect(hues[i]).toBeLessThan(hues[i - 1]);
    expect(hues[0]).toBeLessThanOrEqual(135);
    expect(hues[hues.length - 1]).toBe(0);
  });

  it('depends only on the relative position', () => {
    expect(heatColor(7.5, 5, 10)).toEqual(heatColor(50, 0, 100));
    expect(heatColor(12.5, 10, 15)).toEqual(heatColor(0.5, 0, 1));
  });
});

describe('heatColor: ranks (rule 2)', () => {
  it('only a value exactly at low is lowest, and only one exactly at high is highest', () => {
    expect(heatColor(10.000001, 10, 15).rank).toBe('middle');
    expect(heatColor(14.999999, 10, 15).rank).toBe('middle');
    expect(heatColor(10, 10, 15).rank).toBe('lowest');
    expect(heatColor(15, 10, 15).rank).toBe('highest');
  });

  it('a value just above low is a pastel, not the bold green', () => {
    const heat = heatColor(10.000001, 10, 15);
    expect(heat.style.backgroundColor).not.toBe('#15803d');
    expect(heat.style.fontWeight).toBe(400);
  });

  it('font weights are numbers, not strings', () => {
    expect(typeof heatColor(10, 10, 15).style.fontWeight).toBe('number');
    expect(typeof heatColor(12, 10, 15).style.fontWeight).toBe('number');
  });
});

describe('heatColor: results are independent objects', () => {
  it('changing a returned style does not change the next result', () => {
    const first = heatColor(10, 10, 15);
    (first.style as Record<string, unknown>).backgroundColor = 'purple';
    expect(heatColor(10, 10, 15).style).toEqual(LOWEST_STYLE);
  });
});

describe('heatLegendSteps', () => {
  it('by default: five steps, lowest, middle, middle, middle, highest', () => {
    expect(heatLegendSteps().map((step) => step.rank)).toEqual(['lowest', 'middle', 'middle', 'middle', 'highest']);
  });

  it('step i is heatColor(i, 0, count - 1)', () => {
    heatLegendSteps().forEach((step, i) => expect(step).toEqual(heatColor(i, 0, 4)));
    heatLegendSteps(3).forEach((step, i) => expect(step).toEqual(heatColor(i, 0, 2)));
  });

  it('the default colours: green, hues about 76.18, 41.91 and 21.21, then red', () => {
    const [first, ...rest] = heatLegendSteps();
    expect(first.style).toEqual(LOWEST_STYLE);
    const hues = rest.map(hueOf);
    expect(hues[0]).toBeCloseTo(76.18, 2);
    expect(hues[1]).toBeCloseTo(41.91, 2);
    expect(hues[2]).toBeCloseTo(21.21, 2);
    expect(hues[3]).toBe(0);
  });

  it.each([
    [3, ['lowest', 'middle', 'highest']],
    [2, ['lowest', 'highest']],
    [1, ['lowest']], // the all-equal case: heatColor(0, 0, 0)
    [0, []],
  ])('heatLegendSteps(%p) has ranks %p', (count, ranks) => {
    expect(heatLegendSteps(count).map((step) => step.rank)).toEqual(ranks);
  });
});
