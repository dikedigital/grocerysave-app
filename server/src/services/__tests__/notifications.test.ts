/**
 * Deals and deal notifications without a database (TECH_SPEC 6.3; D-208 to D-214): the title and body
 * of a notification, and `dealsFor`, the pure core shared by GET /api/deals and the generation. The
 * HTTP and Postgres side is in server/tests/deals.test.ts.
 */
import type { PricePoint, Store } from '../../../../src/models';
import { STALE_AFTER_SNAPSHOTS, dealsFor, newerSnapshots } from '../deals';
import { dealBody, dealTitle } from '../notifications';

describe('the title: "<product> is <N>% cheaper at <chain>", N rounded to a whole number (D-210)', () => {
  it.each([
    [22, 'Butter 1 lb is 22% cheaper at GreenLeaf Market'], // the spec's example: $5.00 -> $3.90
    [22.4, 'Butter 1 lb is 22% cheaper at GreenLeaf Market'],
    [22.5, 'Butter 1 lb is 23% cheaper at GreenLeaf Market'], // half rounds up (away from zero)
    [14.498934, 'Butter 1 lb is 14% cheaper at GreenLeaf Market'],
    [100, 'Butter 1 lb is 100% cheaper at GreenLeaf Market'],
  ])('%p%%', (dropPct, title) => {
    expect(dealTitle('Butter 1 lb', dropPct, 'GreenLeaf Market')).toBe(title);
  });

  it('the spec\'s example computed: $5.00 -> $3.90 is exactly 22%', () => {
    expect(dealTitle('Butter 1 lb', ((500 - 390) / 500) * 100, 'GreenLeaf Market')).toBe('Butter 1 lb is 22% cheaper at GreenLeaf Market');
  });
});

describe('the body: the old and the new price like $5.00 and $3.90 (D-210)', () => {
  it('old price, new price, store, on sale, feed date', () => {
    expect(dealBody({ oldPrice: 5, newPrice: 3.9, storeName: 'GreenLeaf Market Old Town', date: '2026-11-09', onSale: true })).toBe(
      'Was $5.00, now $3.90 at GreenLeaf Market Old Town (on sale), in the prices of 2026-11-09.',
    );
    expect(dealBody({ oldPrice: 1234.5, newPrice: 999, storeName: 'X', date: '2026-11-16', onSale: false })).toBe(
      'Was $1,234.50, now $999.00 at X, in the prices of 2026-11-16.',
    );
  });
});

describe('dealsFor: the lists\' products, the chain preferences, the threshold, the names (D-208)', () => {
  const store = (id: string, chainId: string): Store => ({ id, chainId, chainName: chainId.toUpperCase(), name: `${chainId} store`, address: '', city: '', location: { lat: 0, lng: 0 } });
  const stores = [store('s-a', 'alpha'), store('s-b', 'beta')];
  const point = (storeId: string, productId: string, date: string, price: number, onSale = false): PricePoint => ({ storeId, productId, date, price, regularPrice: price, onSale });
  const points = [
    point('s-a', 'milk', '2026-11-02', 4.0), point('s-a', 'milk', '2026-11-09', 3.0, true), // 25%
    point('s-b', 'milk', '2026-11-02', 4.0), point('s-b', 'milk', '2026-11-09', 3.8), // 5%
    point('s-a', 'eggs', '2026-11-02', 5.0), point('s-a', 'eggs', '2026-11-09', 4.0), // 20%
    point('s-b', 'tea', '2026-11-02', 2.0), point('s-b', 'tea', '2026-11-09', 1.0), // 50%, not on the lists
  ];
  const names = new Map([['milk', 'Whole Milk'], ['eggs', 'Eggs'], ['tea', 'Tea']]);
  const storeDates = new Map([['s-a', ['2026-11-02', '2026-11-09']], ['s-b', ['2026-11-02', '2026-11-09']]]);
  const run = (preferences: { includedChains?: string[]; excludedChains?: string[]; dealThresholdPct?: number }, productIds = ['milk', 'eggs'], dates = storeDates) =>
    dealsFor({ productIds, stores, points, productNames: names, preferences: { includedChains: [], excludedChains: [], dealThresholdPct: 10, ...preferences }, storeDates: dates }).map(
      (d) => `${d.productName}@${d.storeName} ${d.dropPct}`,
    );

  it('only the lists\' products; best first; the names added', () => {
    expect(run({})).toEqual(['Whole Milk@alpha store 25', 'Eggs@alpha store 20']);
    const [first] = dealsFor({ productIds: ['milk'], stores, points, productNames: names, preferences: { includedChains: [], excludedChains: [], dealThresholdPct: 10 }, storeDates });
    expect(first).toEqual({ storeId: 's-a', productId: 'milk', date: '2026-11-09', oldPrice: 4, newPrice: 3, dropPct: 25, onSale: true, productName: 'Whole Milk', storeName: 'alpha store' });
  });

  it('the threshold is the user\'s', () => {
    expect(run({ dealThresholdPct: 0 })).toEqual(['Whole Milk@alpha store 25', 'Eggs@alpha store 20', 'Whole Milk@beta store 5']);
    expect(run({ dealThresholdPct: 21 })).toEqual(['Whole Milk@alpha store 25']);
    expect(run({ dealThresholdPct: 100 })).toEqual([]);
  });

  it('the stores are those of the user\'s chain preferences', () => {
    expect(run({ excludedChains: ['alpha'], dealThresholdPct: 0 })).toEqual(['Whole Milk@beta store 5']);
    expect(run({ includedChains: ['beta'], dealThresholdPct: 0 })).toEqual(['Whole Milk@beta store 5']);
  });

  it('no products, no deals', () => {
    expect(run({}, [])).toEqual([]);
  });
});

describe('stale deals: gone once the store has published 3 newer snapshots without the product (D-46, D-215)', () => {
  const store = (id: string): Store => ({ id, chainId: id, chainName: id, name: id, address: '', city: '', location: { lat: 0, lng: 0 } });
  const points: PricePoint[] = [
    { storeId: 's-a', productId: 'milk', date: '2026-11-02', price: 4, regularPrice: 4, onSale: false },
    { storeId: 's-a', productId: 'milk', date: '2026-11-09', price: 3, regularPrice: 4, onSale: true },
  ];
  const later = ['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07'];
  const deals = (newer: number, otherStoreNewer = 0) =>
    dealsFor({
      productIds: ['milk'], stores: [store('s-a'), store('s-b')], points, productNames: new Map([['milk', 'Milk']]),
      preferences: { includedChains: [], excludedChains: [], dealThresholdPct: 10 },
      storeDates: new Map([['s-a', ['2026-11-02', '2026-11-09', ...later.slice(0, newer)]], ['s-b', ['2026-11-09', ...later.slice(0, otherStoreNewer)]]]),
    }).length;

  it('the limit is 3', () => {
    expect(STALE_AFTER_SNAPSHOTS).toBe(3);
  });

  it.each([[0, 1], [1, 1], [2, 1], [3, 0], [4, 0]])('%p newer snapshot(s) of the store without the product: %p deal(s)', (newer, expected) => {
    expect(deals(newer)).toBe(expected);
  });

  it('another store\'s snapshots do not count', () => {
    expect(deals(0, 4)).toBe(1);
  });

  it('newerSnapshots counts only later dates of that store; a store without dates has none', () => {
    const dates = new Map([['s-a', ['2026-11-09', '2026-11-02', '2026-11-16']]]);
    expect([newerSnapshots(dates, 's-a', '2026-11-09'), newerSnapshots(dates, 's-a', '2026-11-02'), newerSnapshots(dates, 's-x', '2026-11-09')]).toEqual([1, 2, 0]);
  });
});
