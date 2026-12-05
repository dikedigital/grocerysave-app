/** The store label and count label of the plan view (TECH_SPEC 7.2.1). */
import type { Store } from '../../../models';
import { countLabel, labelWidth, mapLabel, planStoreLabel } from '../labels';

const store = (id: string, name: string, chainName: string): Store => ({
  id,
  chainId: chainName.toLowerCase(),
  chainName,
  name,
  address: '1 Main St',
  city: 'Springfield',
  location: { lat: 0, lng: 0 },
});

const BY_ID = new Map(
  [
    store('s-down', 'Downtown', 'Costco'),
    store('s-west', 'COSTCO Westend', 'Costco'),
    store('s-east', 'Eastside Foods', 'Eastside'),
    store('s-big', 'The Big Aldi Store', 'Aldi'),
  ].map((s) => [s.id, s])
);

describe('planStoreLabel', () => {
  it.each([
    ['s-down', 'Downtown (Costco)'], // the chain is appended when the name lacks it
    ['s-west', 'COSTCO Westend'], // contained, compared case-insensitively
    ['s-east', 'Eastside Foods'],
    ['s-big', 'The Big Aldi Store'], // contained anywhere in the name
    ['s-ghost', 's-ghost'], // not in the map: the id itself
    ['', ''],
  ])('%p -> %p', (storeId, label) => {
    expect(planStoreLabel(storeId, BY_ID)).toBe(label);
  });

  it('an empty map: every label is the id', () => {
    expect(planStoreLabel('s-down', new Map())).toBe('s-down');
  });
});

describe('countLabel', () => {
  it.each([
    [1, '1 store'],
    [2, '2 stores'],
    [3, '3 stores'],
    [8, '8 stores'],
    [0, '0 stores'], // singular only for exactly one
  ])('%p -> %p', (count, label) => {
    expect(countLabel(count)).toBe(label);
  });
});

describe('mapLabel (the name labels of the route map, 7.2.4)', () => {
  it.each([
    ['FreshMart Beacon Street', 'FreshMart Beacon Street'], // 23 characters: whole
    ['Twenty Four Chars Market', 'Twenty Four Chars Market'], // 24: whole
    ['GreenLeaf Market Old Town', 'GreenLeaf Market Old To\u2026'], // 25: the first 23 and an ellipsis
    ['Sunrise Market Harbor View', 'Sunrise Market Harbor V\u2026'], // 26
    ['', ''],
  ])('%p -> %p', (name, label) => {
    expect(mapLabel(name)).toBe(label);
  });

  it('a cut label is exactly 24 characters: 23 of the name and U+2026', () => {
    const label = mapLabel('A'.repeat(40));
    expect(Array.from(label)).toHaveLength(24);
    expect(label.endsWith('\u2026')).toBe(true);
  });

  it('counts characters, not UTF-16 units: an emoji is never split in two', () => {
    const name = `${'\u{1F34E}'.repeat(30)}`; // 30 apples, 60 UTF-16 units
    const label = mapLabel(name);
    expect(Array.from(label)).toHaveLength(24);
    expect(label).toBe(`${'\u{1F34E}'.repeat(23)}\u2026`);
    expect(mapLabel('\u{1F34E}'.repeat(24))).toBe('\u{1F34E}'.repeat(24)); // 24 characters (48 units): whole
  });

  it.each([
    ['7', '\u201c7\u201d'],
    ['42', '\u201c42\u201d'],
    ['5 km', '\u201c5 km\u201d'],
    ['200 m', '\u201c200 m\u201d'],
    ['2.5 km', '\u201c2.5 km\u201d'],
    ['7-Eleven', '7-Eleven'], // not only digits
    ['Store 7', 'Store 7'],
  ])('a name that is only digits, or reads like a distance, is quoted: %p -> %p', (name, label) => {
    expect(mapLabel(name)).toBe(label);
  });

  it('a long name of digits is cut, and then no longer only digits: not quoted', () => {
    expect(mapLabel('1234567890'.repeat(3))).toBe('12345678901234567890123\u2026');
  });
});

describe('labelWidth (the estimate the map places its labels by, D-257)', () => {
  // Chromium 141, bold 12 (stops) / regular 11 (other stores), em per character: lower case 0.64 / 0.56, capitals
  // 0.76 / 0.67, W 1.10 / 0.99, M 1.00 / 0.86, digits 0.70 / 0.64, CJK 1.00, emoji 1.25. The estimate must not be
  // narrower than those (so that a label it says fits does fit), and for ordinary names not much wider.
  it.each([
    ['lower case', 'abcdefghij', 0.66],
    ['capitals', 'ABCDEFGHIJ', 0.78],
    ['digits', '0123456789', 0.78],
    ['W and M', 'WMWMWMWMWM', 1.1],
    ['CJK', '東京中央卸売市場スー', 1],
    ['emoji', '🍎🍐🍊🍋🍌🍉🍇🍓🍒🍑', 1.25],
  ])('%s: %p em per character', (_kind, text, em) => {
    expect(labelWidth(text, 12)).toBeCloseTo(10 * 12 * em, 9);
    expect(labelWidth(text, 11)).toBeCloseTo(10 * 11 * em, 9);
  });

  it('never narrower than Chromium measured: "Sunrise Market Harbor V…" is 179 units bold; estimated 199.68', () => {
    expect(labelWidth('Sunrise Market Harbor V\u2026', 12)).toBeCloseTo(199.68, 9);
    expect(labelWidth('Sunrise Market Harbor V\u2026', 12)).toBeGreaterThanOrEqual(179);
  });

  it('counts characters, not UTF-16 units (an emoji is one character)', () => {
    expect(labelWidth('\u{1F34E}', 10)).toBe(12.5);
    expect(labelWidth('', 12)).toBe(0);
  });
});
