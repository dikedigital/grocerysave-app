/**
 * Basket lines (TECH_SPEC 6.3; D-169 as decided in API iteration 11: "price one package and flag the
 * row"): one line per item; an item whose unit is not its product's unit is priced as one package
 * and flagged.
 */
import type { ListItem } from '../../../../src/models';
import { basketLines, canonicalUnit, productIdsOf, sameUnit } from '../basket';

const item = (id: string, overrides: Partial<ListItem> = {}): ListItem => ({
  id, listId: 'l1', name: `item ${id}`, quantity: 1, unit: 'each', category: 'Other', note: null, productId: null, completed: false, ...overrides,
});
const UNITS = new Map([['p-milk', 'gal'], ['p-bread', 'loaf'], ['p-oil', 'bottle'], ['p-bananas', 'lb']]);

describe('basketLines: one line per item (D-169)', () => {
  it('in list order: key = item id, label = item name, the product; completed items too', () => {
    const items = [
      item('a', { name: 'Milk', quantity: 2, unit: 'gal', productId: 'p-milk', completed: true }),
      item('b', { name: 'Birthday candles', quantity: 3 }),
      item('c', { name: 'bananas', quantity: 1.5, unit: 'lb', productId: 'p-bananas' }),
    ];
    expect(basketLines(items, UNITS)).toEqual({
      lines: [
        { key: 'a', label: 'Milk', quantity: 2, productId: 'p-milk' },
        { key: 'b', label: 'Birthday candles', quantity: 3, productId: null },
        { key: 'c', label: 'bananas', quantity: 1.5, productId: 'p-bananas' },
      ],
      mismatches: new Map(),
    });
  });

  it('no items, no lines', () => {
    expect(basketLines([], UNITS)).toEqual({ lines: [], mismatches: new Map() });
  });
});

describe('the unit rule: another unit than the product\'s is priced as ONE package, and flagged (D-169)', () => {
  it('500 ml of a 1-gallon product: quantity 1, flag { 500, ml, gal }', () => {
    const { lines, mismatches } = basketLines([item('a', { name: 'milk', quantity: 500, unit: 'ml', productId: 'p-milk' })], UNITS);
    expect(lines).toEqual([{ key: 'a', label: 'milk', quantity: 1, productId: 'p-milk' }]);
    expect(mismatches).toEqual(new Map([['a', { quantity: 500, unit: 'ml', productUnit: 'gal' }]]));
  });

  it('"each" is another unit too: 2 each of a bottled product is one bottle, flagged', () => {
    const { lines, mismatches } = basketLines([item('a', { quantity: 2, unit: 'each', productId: 'p-oil' })], UNITS);
    expect([lines[0].quantity, mismatches.get('a')]).toEqual([1, { quantity: 2, unit: 'each', productUnit: 'bottle' }]);
  });

  it('the same unit in another spelling is the same unit: the quantity is kept, no flag', () => {
    const items = [
      item('a', { quantity: 3, unit: 'LBS', productId: 'p-bananas' }),
      item('b', { quantity: 2, unit: 'Loaf', productId: 'p-bread' }),
      item('c', { quantity: 4, unit: ' gal ', productId: 'p-milk' }),
    ];
    const { lines, mismatches } = basketLines(items, UNITS);
    expect([lines.map((l) => l.quantity), mismatches.size]).toEqual([[3, 2, 4], 0]);
  });

  it('unmatched items, and a product whose unit is unknown, keep their quantity and get no flag', () => {
    const { lines, mismatches } = basketLines([item('a', { quantity: 5, unit: 'ml' }), item('b', { quantity: 2, unit: 'ml', productId: 'p-unknown' })], UNITS);
    expect([lines.map((l) => l.quantity), mismatches.size]).toEqual([[5, 2], 0]);
  });

  it('canonicalUnit and sameUnit', () => {
    expect([canonicalUnit('KG'), canonicalUnit('lbs'), canonicalUnit(' Loaf '), canonicalUnit('Sachet')]).toEqual(['kg', 'lb', 'loaf', 'sachet']);
    // The list parser reads "unit" as a spelling of "each", so an item in "each" fits the product sold by "unit".
    expect([sameUnit('lbs', 'lb'), sameUnit('l', 'gal'), sameUnit('each', 'unit'), sameUnit('each', 'pack')]).toEqual([true, false, true, false]);
  });
});

describe('productIdsOf', () => {
  it('each product once, in first-seen order; unmatched items add nothing', () => {
    expect(productIdsOf([item('a', { productId: 'p2' }), item('b'), item('c', { productId: 'p1' }), item('d', { productId: 'p2' })])).toEqual(['p2', 'p1']);
    expect(productIdsOf([item('x')])).toEqual([]);
  });
});
