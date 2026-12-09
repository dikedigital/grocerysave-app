/**
 * optimizePurchaseLarge (src/utils/optimizerLarge.ts; README roadmap milestone 1; TECH_SPEC 5.7 draft;
 * decisions D-287 to D-292) against the exhaustive optimizePurchase, with the equality harness of
 * tests/fixtures/optimizerHarness.ts, proven in optimizerHarness.test.ts.
 *
 * "Equal" means deeply (strictly) equal: bestPlan, cheapestSingleStore, every byStoreCount entry,
 * unpricedKeys, the routes and the rounded costs; and the same error for the same bad input.
 *
 * The README success targets checked here:
 *   - exact equivalence on generated inputs of up to 16 stores;
 *   - 24 stores: three generated 24-store, 30-line instances (stores within 9 km of home, 0.5 per km,
 *     maxStores 24) in under 4 s in total, under 1.5 s in total without a home;
 *   - no fallback to exhaustive search: a 20-store instance in under 1.5 s (and, independent of the
 *     machine's speed, a small share of the subsets the exhaustive search visits);
 *   - deterministic and pure.
 * The 40-store target (opening hours, trip time limit) belongs to milestone 2.
 */
import type { BasketLine, LatLng, OptimizeOptions, PriceTable, Store } from '../../models';
import { optimizePurchase } from '../optimizer';
import { optimizePurchaseLarge, optimizePurchaseLargeWithStats, travelCentsAtLeast, travelCentsAtLeastExact } from '../optimizerLarge';
import { tieLost } from '../pruning';
import { roundTo, toCents } from '../money';
import { CITY_HOME, cityCorpus, cityInstance, edgeInstances, heuristicRouteCorpus, noHomeCorpus, seededRandom, stressCorpus, type OptimizerInstance } from '../../../tests/fixtures/cityInstances';
import { checkPurity, compareOnInstance, runOptimizer } from '../../../tests/fixtures/optimizerHarness';
import { GOLDEN_LINES, GOLDEN_PRICES, GOLDEN_STORES, GOLDEN_STORES_PORT_MARLOWE } from '../../../tests/fixtures/golden';
import { ROUTE_HOME } from '../../../tests/fixtures/route';
import { SMALL_HOME, SMALL_LINES, SMALL_PRICES, SMALL_STORES } from '../../../tests/fixtures/optimizerSmall';

/** Runs both optimisers on every instance and returns the labels and first differences of the unequal ones. */
function unequal(instances: OptimizerInstance[]): string[] {
  return instances
    .map((instance) => compareOnInstance(optimizePurchase, optimizePurchaseLarge, instance))
    .filter((comparison) => !comparison.equal)
    .map((comparison) => `${comparison.label}: ${comparison.differences.slice(0, 3).join(' | ')}`);
}

const instance = (label: string, lines: BasketLine[], stores: Store[], prices: PriceTable, options: OptimizeOptions): OptimizerInstance => ({ label, lines, stores, prices, options });

describe('optimizePurchaseLarge equals optimizePurchase on generated city inputs', () => {
  it('90 cities of 1 to 10 stores (homes or none, rates 0 to 2, walking, clamped maxStores, unsold lines)', () => {
    expect(unequal(cityCorpus({ firstSeed: 1, count: 90, minStores: 1, maxStores: 10 }))).toStrictEqual([]);
  });

  it('25 cities of 9 to 12 stores', () => {
    expect(unequal(cityCorpus({ firstSeed: 1000, count: 25, minStores: 9, maxStores: 12 }))).toStrictEqual([]);
  });

  it('10 cities whose plans visit 9 or more stores (routes from the heuristic, D-287)', () => {
    const corpus = [...heuristicRouteCorpus({ firstSeed: 1, count: 6, maxStores: 10 }), ...heuristicRouteCorpus({ firstSeed: 100, count: 4, maxStores: 11 })];
    // The corpus really has such plans.
    const heuristicPlans = corpus.filter((i) => optimizePurchaseLarge(i.lines, i.stores, i.prices, i.options).byStoreCount.some((p) => p.storeIds.length >= 9));
    expect(heuristicPlans.length).toBeGreaterThanOrEqual(6);
    expect(unequal(corpus)).toStrictEqual([]);
  });

  it('5 cities of 13 to 16 stores (calibrated chains; branch differences; no home; rate 0; walking; maxStores 5)', () => {
    // Three slower 14- to 16-store cities (16 x 30 seed 1, branch variation, 60 lines) are in the manual
    // corpus `sixteen` (M61.4): together they would cost the exhaustive optimiser about 9 s here.
    const corpus = [
      cityInstance({ seed: 2, stores: 16, lines: 30 }),
      cityInstance({ seed: 3, stores: 16, lines: 30, home: null }),
      cityInstance({ seed: 4, stores: 16, lines: 30, travelCostPerKm: 0 }),
      cityInstance({ seed: 6, stores: 13, lines: 25, branchVariation: 0.3, travelMode: 'walking', travelCostPerKm: 0.1 }),
      cityInstance({ seed: 7, stores: 15, lines: 40, maxStores: 5 }),
    ];
    expect(unequal(corpus)).toStrictEqual([]);
  });

  it('the city where a heuristic route gets longer when a stop is removed (seed 51, 11 stores, cheap travel)', () => {
    const corpus = [cityInstance({ seed: 51, stores: 11, lines: 30, travelCostPerKm: 0.02, branchVariation: 1, branchStockout: 0.05 })];
    expect(optimizePurchaseLarge(corpus[0].lines, corpus[0].stores, corpus[0].prices, corpus[0].options).byStoreCount.some((p) => p.storeIds.length >= 10)).toBe(true);
    expect(unequal(corpus)).toStrictEqual([]);
  });
});

describe('optimizePurchaseLarge equals optimizePurchase on the existing optimiser fixtures', () => {
  it('the golden basket: maxStores 1 to 8, free travel and from home at 0, 0.35 and 2 per km, driving and walking', () => {
    const corpus: OptimizerInstance[] = [];
    for (let maxStores = 1; maxStores <= 8; maxStores += 1) {
      corpus.push(instance(`golden free ${maxStores}`, GOLDEN_LINES, GOLDEN_STORES, GOLDEN_PRICES, { maxStores, travelCostPerKm: 0, travelMode: 'driving', home: null }));
      for (const rate of [0, 0.35, 2]) {
        corpus.push(instance(`golden home ${rate} ${maxStores}`, GOLDEN_LINES, GOLDEN_STORES_PORT_MARLOWE, GOLDEN_PRICES, { maxStores, travelCostPerKm: rate, travelMode: 'driving', home: ROUTE_HOME }));
      }
    }
    corpus.push(instance('golden walking', GOLDEN_LINES, GOLDEN_STORES_PORT_MARLOWE, GOLDEN_PRICES, { maxStores: 8, travelCostPerKm: 0.35, travelMode: 'walking', home: ROUTE_HOME }));
    expect(unequal(corpus)).toStrictEqual([]);
    // The acceptance numbers of TECH_SPEC 9, through the large optimiser.
    const free = (maxStores: number) => optimizePurchaseLarge(GOLDEN_LINES, GOLDEN_STORES, GOLDEN_PRICES, { maxStores, travelCostPerKm: 0, travelMode: 'driving', home: null });
    expect(free(1).bestPlan!.grandTotal).toBe(134.61);
    expect(free(8).bestPlan!.grandTotal).toBe(115.56);
  });

  it('the small brute-force fixture (a price tie, a half-cent line, mirror-image stores): maxStores -2 to 9, with and without a home', () => {
    const corpus: OptimizerInstance[] = [];
    for (let maxStores = -2; maxStores <= 9; maxStores += 1) {
      corpus.push(instance(`small free ${maxStores}`, SMALL_LINES, SMALL_STORES, SMALL_PRICES, { maxStores, travelCostPerKm: 0, travelMode: 'driving', home: null }));
      corpus.push(instance(`small home ${maxStores}`, SMALL_LINES, SMALL_STORES, SMALL_PRICES, { maxStores, travelCostPerKm: 1, travelMode: 'driving', home: SMALL_HOME }));
    }
    expect(unequal(corpus)).toStrictEqual([]);
  });

  it('700 tiny random instances (the generators of optimizer.test.ts: 1-4 stores, gaps, ties, quantities, homes)', () => {
    const corpus: OptimizerInstance[] = [];
    const store = (id: string, location: LatLng = { lat: 0, lng: 0 }): Store => ({ id, chainId: id, chainName: id.toUpperCase(), name: `Store ${id}`, address: '', city: '', location });
    let seed = 47;
    const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed / 2147483648);
    const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
    for (let run = 0; run < 400; run += 1) {
      const stores = Array.from({ length: 1 + Math.floor(random() * 4) }, (_, i) => store(`s${i}`));
      const lines: BasketLine[] = Array.from({ length: 1 + Math.floor(random() * 6) }, (_, i) => ({ key: `l${i}`, label: `l${i}`, quantity: pick([1, 1, 2, 0.5, 1.5]), productId: random() < 0.1 ? null : `p${i}` }));
      const prices: PriceTable = {};
      lines.forEach((l) => {
        if (l.productId === null) return;
        prices[l.productId] = {};
        stores.forEach((s) => {
          if (random() < 0.7) prices[l.productId!][s.id] = pick([1, 1.5, 2, 2, 3, 4.99]);
        });
      });
      corpus.push(instance(`tiny free ${run}`, lines, stores, prices, { maxStores: Math.floor(random() * 6), travelCostPerKm: 0, travelMode: 'driving', home: null }));
    }
    seed = 4711;
    const at = (): LatLng => ({ lat: 29.15 + random() * 0.1, lng: -81.1 + random() * 0.1 });
    for (let run = 0; run < 300; run += 1) {
      const stores = Array.from({ length: 1 + Math.floor(random() * 4) }, (_, i) => store(`s${i}`, at()));
      const lines: BasketLine[] = Array.from({ length: 1 + Math.floor(random() * 5) }, (_, i) => ({ key: `l${i}`, label: `l${i}`, quantity: 1, productId: `p${i}` }));
      const prices: PriceTable = {};
      lines.forEach((l) => {
        prices[l.productId!] = {};
        stores.forEach((s) => {
          if (random() < 0.75) prices[l.productId!][s.id] = pick([1, 1.5, 2, 3, 4.99, 7]);
        });
      });
      corpus.push(instance(`tiny home ${run}`, lines, stores, prices, { maxStores: 1 + Math.floor(random() * 4), travelCostPerKm: pick([0, 0.2, 0.35, 1, 3]), travelMode: 'driving', home: at() }));
    }
    expect(unequal(corpus)).toStrictEqual([]);
  });
});

describe('optimizePurchaseLarge: ties, where only the last tie-breaks decide', () => {
  const city = cityInstance({ seed: 11, stores: 10, lines: 12 });
  const samePrice: PriceTable = Object.fromEntries(Object.keys(city.prices).map((product) => [product, Object.fromEntries(city.stores.map((s) => [s.id, 2]))]));

  it('every store charges the same for everything: fewest stores, then the earliest store, with and without travel', () => {
    const corpus = [null, ROUTE_HOME].flatMap((home) => [0, 0.5].map((rate) => instance(`same price ${home ? 'home' : 'no home'} ${rate}`, city.lines, city.stores, samePrice, { ...city.options, home, travelCostPerKm: rate })));
    expect(unequal(corpus)).toStrictEqual([]);
    expect(optimizePurchaseLarge(city.lines, city.stores, samePrice, { ...city.options, home: null }).bestPlan!.storeIds).toStrictEqual([city.stores[0].id]);
  });

  it('branches of a chain at the same place and the same prices: the earlier branch wins every tie', () => {
    const twins = city.stores.map((s, i) => (i % 2 === 1 ? { ...s, location: { ...city.stores[i - 1].location } } : s));
    const twinPrices: PriceTable = Object.fromEntries(Object.entries(city.prices).map(([product, row]) => [product, Object.fromEntries(twins.map((s, i) => [s.id, row[twins[i - (i % 2)].id] ?? 3]))]));
    const corpus = [0, 0.3, 5].map((rate) => instance(`twins ${rate}`, city.lines, twins, twinPrices, { ...city.options, travelCostPerKm: rate }));
    expect(unequal(corpus)).toStrictEqual([]);
  });
});

describe('optimizePurchaseLarge without a home: the store-selection block (step 2, D-294 to D-299)', () => {
  const noHome = (i: OptimizerInstance): OptimizerInstance => ({ ...i, label: `${i.label} [no home]`, options: { ...i.options, home: null } });

  it('400 no-home cities of 2 to 12 stores: few chains (identical branches), cross-chain ties, stock-outs, odd maxStores and travel rates', () => {
    const corpus = noHomeCorpus({ firstSeed: 1, count: 400, minStores: 2, maxStores: 12 });
    expect(corpus.every((i) => i.options.home === null)).toBe(true);
    expect(unequal(corpus)).toStrictEqual([]);
  });

  it('15 no-home cities of 13 to 16 stores and up to 150 lines', () => {
    expect(unequal(noHomeCorpus({ firstSeed: 5000, count: 15, minStores: 13, maxStores: 16, maxLines: 150 }))).toStrictEqual([]);
  });

  it('every corpus of step 1 with the home removed (cities, heuristic-route cities, ties, sparse stock, edge cases)', () => {
    const corpus = [
      ...cityCorpus({ firstSeed: 1, count: 90, minStores: 1, maxStores: 10 }),
      ...heuristicRouteCorpus({ firstSeed: 1, count: 10, maxStores: 11 }),
      ...stressCorpus({ firstSeed: 1, count: 150, kind: 'ties' }),
      ...stressCorpus({ firstSeed: 1, count: 150, kind: 'sparse' }),
      ...edgeInstances(),
    ].map(noHome);
    expect(unequal(corpus)).toStrictEqual([]);
  });

  it('the later branch of a chain is the only 2-store plan: both optimisers choose it', () => {
    // Stores 0 and 2 are branches of one chain (identical prices); store 1 ties them on milk and has no coffee.
    const stores: Store[] = [0, 1, 2].map((i) => ({ id: `s${i}`, chainId: i === 1 ? 'b' : 'a', chainName: i === 1 ? 'B' : 'A', name: `Store ${i}`, address: '', city: '', location: { lat: 29.2, lng: -81.05 + i / 100 } }));
    const lines: BasketLine[] = [
      { key: 'milk', label: 'Milk', quantity: 1, productId: 'milk' },
      { key: 'coffee', label: 'Coffee', quantity: 1, productId: 'coffee' },
    ];
    const prices: PriceTable = { milk: { s0: 1, s1: 1, s2: 1 }, coffee: { s0: 5, s2: 5 } };
    const edge = instance('later branch', lines, stores, prices, { maxStores: 3, travelCostPerKm: 0, travelMode: 'driving', home: null });
    expect(unequal([edge])).toStrictEqual([]);
    const result = optimizePurchaseLarge(lines, stores, prices, edge.options);
    expect(result.byStoreCount.map((p) => p.storeIds)).toStrictEqual([['s0'], ['s1', 's2']]);
    expect(result.bestPlan!.storeIds).toStrictEqual(['s0']); // 6.00 either way: one store wins the tie
  });

  it('the stats name the block that ran: storeSelection when travel is free, withTravel otherwise, none when there is nothing to search', () => {
    const city = cityInstance({ seed: 61, stores: 12, lines: 20 });
    const stats = (options: OptimizeOptions, lines = city.lines, stores = city.stores) => optimizePurchaseLargeWithStats(lines, stores, city.prices, options).stats;
    expect(stats({ ...city.options, home: null }).search).toBe('storeSelection');
    expect(stats({ ...city.options, home: null }).storeClasses).toBe(8); // 12 stores of 8 chains
    expect(stats(city.options).search).toBe('withTravel');
    expect(stats({ ...city.options, travelCostPerKm: 0 }).search).toBe('storeSelection'); // a home, but free travel (D-300)
    expect(stats(city.options).storeClasses).toBe(0);
    expect(stats({ ...city.options, home: null }, []).search).toBe('none');
    expect(stats({ ...city.options, home: null }, city.lines, []).search).toBe('none');
  });

  it('scale without a home: three 40-store, 150-line cities in under 1.5 s in total, with a few dozen class sets each', () => {
    const cities = [1, 2, 3].map((seed) => cityInstance({ seed, stores: 40, lines: 150, home: null }));
    optimizePurchaseLarge(cities[0].lines, cities[0].stores, cities[0].prices, cities[0].options); // warm-up
    let ms = 0;
    for (const city of cities) {
      const started = performance.now();
      const { stats } = optimizePurchaseLargeWithStats(city.lines, city.stores, city.prices, city.options);
      ms += performance.now() - started;
      expect(stats.storeClasses).toBe(8); // 5 branches of each of 8 chains
      expect(stats.candidates).toBeLessThan(500);
    }
    expect(ms).toBeLessThan(1500);
  });

  it('deterministic and pure without a home (40 stores, 150 lines; identical branches)', () => {
    expect(checkPurity(optimizePurchaseLarge, cityInstance({ seed: 4, stores: 40, lines: 150, home: null }))).toStrictEqual([]);
    expect(checkPurity(optimizePurchaseLarge, noHomeCorpus({ firstSeed: 77, count: 1, minStores: 10, maxStores: 10 })[0])).toStrictEqual([]);
  });
});

describe('optimizePurchaseLarge with a home and a travel cost of 0: store selection, then only the final plans routed (D-300)', () => {
  const rateZero = (i: OptimizerInstance): OptimizerInstance => ({ ...i, label: `${i.label} [home, rate 0]`, options: { ...i.options, home: i.options.home ?? CITY_HOME, travelCostPerKm: 0 } });

  it('equal to the exhaustive optimiser: cities, heuristic-route cities (routes of 9+ stops), ties, few-chain cities, edge and error cases', () => {
    const corpus = [
      ...cityCorpus({ firstSeed: 1, count: 40, minStores: 1, maxStores: 9 }),
      ...heuristicRouteCorpus({ firstSeed: 1, count: 3, maxStores: 10 }),
      ...stressCorpus({ firstSeed: 1, count: 60, kind: 'ties' }),
      ...noHomeCorpus({ firstSeed: 1, count: 100, minStores: 2, maxStores: 9 }),
      ...edgeInstances(),
    ].map(rateZero);
    expect(unequal(corpus)).toStrictEqual([]);
  });

  it('the store-selection block runs, and only the final plans are routed (plus the exhaustive search\'s first route, D-290)', () => {
    for (const seed of [1, 2, 3]) {
      const city = cityInstance({ seed, stores: 24, lines: 30, travelCostPerKm: 0 });
      const { result, stats } = optimizePurchaseLargeWithStats(city.lines, city.stores, city.prices, city.options);
      expect(stats.search).toBe('storeSelection');
      // cheapestSingleStore, bestPlan and each byStoreCount plan (some are the same set), and the first route.
      expect(stats.routes).toBeLessThanOrEqual(result.byStoreCount.length + 3);
      expect(result.bestPlan!.route).not.toBeNull();
      expect(result.byStoreCount.every((plan) => plan.route !== null && plan.travelCost === 0)).toBe(true);
    }
  });
});

describe('optimizePurchaseLarge: the cutting rules under stress (D-289)', () => {
  it('150 cities where many plans cost exactly the same (prices from 2 or 3 amounts): the tie-breaks decide', () => {
    expect(unequal(stressCorpus({ firstSeed: 1, count: 150, kind: 'ties' }))).toStrictEqual([]);
  });

  it('150 cities with sparse stock (plans of different sizes miss different numbers of lines)', () => {
    expect(unequal(stressCorpus({ firstSeed: 1, count: 150, kind: 'sparse' }))).toStrictEqual([]);
  });
});

describe('the bound helpers of optimizePurchaseLarge (D-289, D-291)', () => {
  /** What optimizePurchase charges for a trip of `km`: the distance rounded to 2 decimals, times the rate, in cents. */
  const charged = (km: number, rate: number) => toCents(roundTo(km, 2) * rate);

  it('the travel cost bounds are never above what a trip at least that long is charged, also at rounding edges', () => {
    const random = seededRandom(99);
    const rates = [0, 0.01, 0.35, 0.5, 1, 3.33];
    const lengths: number[] = [];
    for (let i = 0; i < 500; i += 1) lengths.push(random() * 60);
    // Lengths just below, at and just above every point of the first 6 km where the rounded distance steps.
    for (let c = 0; c < 600; c += 1) for (const d of [-1e-9, 0, 1e-9, 0.004, 0.0049999, 0.005, 0.0050001]) lengths.push(c / 100 + d);
    const failures: string[] = [];
    for (const rate of rates) {
      for (const km of lengths) {
        if (km < 0) continue;
        const trip = charged(km, rate);
        if (travelCentsAtLeast(km, rate) > trip) failures.push(`fast bound at ${km} km, ${rate}/km`);
        if (travelCentsAtLeastExact(km, rate) > trip) failures.push(`exact bound at ${km} km, ${rate}/km`);
        // A longer trip is never charged less (monotone), so the bound covers it too.
        if (charged(km + 0.004, rate) < trip) failures.push(`not monotone at ${km} km, ${rate}/km`);
      }
    }
    expect(failures.slice(0, 5)).toStrictEqual([]);
  });

  it('the bounds are useful: the fast one within 2 cents of the charge at 0.5 per km, the exact one within 1 cent', () => {
    for (let c = 0; c < 5000; c += 7) {
      const km = c / 137;
      expect(charged(km, 0.5) - travelCentsAtLeast(km, 0.5)).toBeLessThanOrEqual(2);
      expect(charged(km, 0.5) - travelCentsAtLeastExact(km, 0.5)).toBeLessThanOrEqual(1);
    }
    expect(travelCentsAtLeast(0, 2)).toBe(0);
    expect(travelCentsAtLeast(5, 0)).toBe(0);
  });

  it('tieLost is only true when EVERY set of the branch comes after the best plan (brute force over all sets)', () => {
    const random = seededRandom(7);
    let trueAnswers = 0;
    for (let run = 0; run < 3000; run += 1) {
      const n = 3 + Math.floor(random() * 6);
      const firstOpen = 1 + Math.floor(random() * (n - 1));
      const chosen = Array.from({ length: firstOpen }, (_, s) => s).filter(() => random() < 0.5);
      const k = chosen.length + 1 + Math.floor(random() * (n - firstOpen));
      const best = Array.from({ length: n }, (_, s) => s).filter(() => random() < k / n).slice(0, k);
      if (best.length !== k) continue;
      // Every set of the branch: chosen plus (k - chosen) stores from firstOpen..n-1.
      const sets: number[][] = [];
      const pick = (from: number, taken: number[]) => {
        if (taken.length === k - chosen.length) sets.push([...chosen, ...taken]);
        else for (let s = from; s < n; s += 1) pick(s + 1, [...taken, s]);
      };
      pick(firstOpen, []);
      const after = (a: number[], b: number[]) => a.findIndex((v, i) => v !== b[i]) !== -1 && a[a.findIndex((v, i) => v !== b[i])] > b[a.findIndex((v, i) => v !== b[i])];
      if (tieLost(chosen, firstOpen, best)) {
        trueAnswers += 1;
        expect(sets.every((set) => after(set, best))).toBe(true);
      }
    }
    expect(trueAnswers).toBeGreaterThan(300); // the rule does cut, not only stay safe
    expect(tieLost([0, 2], 3, [0, 1, 5])).toBe(true); // {0, 2, x} comes after {0, 1, 5}
    expect(tieLost([0, 1], 3, [0, 2, 5])).toBe(false); // {0, 1, x} comes first
    expect(tieLost([0], 2, [0, 1, 5])).toBe(true); // the best set's 1 is no longer reachable
    expect(tieLost([0], 1, [0, 3, 5])).toBe(false); // {0, 1, 2} would come first
  });
});

describe('optimizePurchaseLarge: the same rules and errors as optimizePurchase', () => {
  it.each(edgeInstances().map((e) => [e.label, e] as const))('%s', (_label, edge) => {
    const comparison = compareOnInstance(optimizePurchase, optimizePurchaseLarge, edge);
    expect(comparison.differences).toStrictEqual([]);
  });

  it('errors name optimizePurchaseLarge where optimizePurchase names itself (D-286)', () => {
    const base = cityInstance({ seed: 3, stores: 3, lines: 3 });
    expect(() => optimizePurchaseLarge(base.lines, base.stores, base.prices, { ...base.options, maxStores: NaN })).toThrow(new RangeError('optimizePurchaseLarge: maxStores must be a number (got NaN)'));
    expect(() => optimizePurchaseLarge(base.lines, base.stores, base.prices, { ...base.options, travelCostPerKm: -1 })).toThrow(new RangeError('optimizePurchaseLarge: travelCostPerKm must be a finite number >= 0 (got -1)'));
    expect(() => optimizePurchaseLarge(base.lines, base.stores, base.prices, { ...base.options, home: { lat: NaN, lng: 0 } })).toThrow(new RangeError('planRoute: the origin needs finite lat and lng'));
  });

  it('a store without coordinates: the same error as the exhaustive search, naming it by its place in the same route (D-290)', () => {
    const base = cityInstance({ seed: 12, stores: 7, lines: 10, branchVariation: 1 });
    for (let bad = 0; bad < 7; bad += 1) {
      const stores = base.stores.map((s, i) => (i === bad ? { ...s, location: { lat: 29.2, lng: Infinity } } : s));
      for (const maxStores of [1, 3, 7]) {
        const edge = instance(`bad store ${bad}, max ${maxStores}`, base.lines, stores, base.prices, { ...base.options, maxStores });
        const comparison = compareOnInstance(optimizePurchase, optimizePurchaseLarge, edge);
        expect([edge.label, comparison.differences]).toStrictEqual([edge.label, []]);
        expect(comparison.reference.kind).toBe('error');
      }
    }
    // A store without coordinates that buys nothing is never routed, by either optimiser.
    const idle = base.stores.map((s, i) => (i === 6 ? { ...s, location: { lat: NaN, lng: NaN } } : s));
    const nothingAt6 = Object.fromEntries(Object.entries(base.prices).map(([p, row]) => [p, Object.fromEntries(Object.entries(row).filter(([id]) => id !== base.stores[6].id))]));
    const comparison = compareOnInstance(optimizePurchase, optimizePurchaseLarge, instance('idle bad store', base.lines, idle, nothingAt6, base.options));
    expect(comparison.differences).toStrictEqual([]);
    expect(comparison.reference.kind).toBe('result');
  });
});

describe('optimizePurchaseLarge: deterministic and pure', () => {
  it('frozen inputs, no randomness, no clock, the same answer twice (small, large, no home, errors)', () => {
    const corpus = [
      cityInstance({ seed: 21, stores: 8, lines: 15 }),
      cityInstance({ seed: 22, stores: 24, lines: 30 }),
      cityInstance({ seed: 23, stores: 24, lines: 30, home: null }),
      ...edgeInstances(),
    ];
    for (const i of corpus) expect([i.label, checkPurity(optimizePurchaseLarge, i)]).toStrictEqual([i.label, []]);
  });

  it('no state between calls: answers do not depend on what was solved before', () => {
    const a = cityInstance({ seed: 31, stores: 12, lines: 20 });
    const b = cityInstance({ seed: 32, stores: 12, lines: 20 });
    const aFirst = runOptimizer(optimizePurchaseLarge, a);
    runOptimizer(optimizePurchaseLarge, b);
    const aAgain = runOptimizer(optimizePurchaseLarge, a);
    expect(aAgain.kind === 'result' && aFirst.kind === 'result' && aAgain.result).toStrictEqual(aFirst.kind === 'result' && aFirst.result);
  });
});

describe('optimizePurchaseLarge: the README targets (milestone 1)', () => {
  const TARGET_24 = [1, 2, 3].map((seed) => cityInstance({ seed, stores: 24, lines: 30 }));
  const TARGET_24_NO_HOME = [1, 2, 3].map((seed) => cityInstance({ seed, stores: 24, lines: 30, home: null }));
  const TARGET_20 = cityInstance({ seed: 1, stores: 20, lines: 30 });

  it('the target instances are the README ones: 24 stores within 9 km, 30 lines, 0.5 per km, maxStores 24', () => {
    for (const i of TARGET_24) {
      expect(i.stores).toHaveLength(24);
      expect(i.lines).toHaveLength(30);
      expect(i.options).toStrictEqual({ maxStores: 24, travelCostPerKm: 0.5, travelMode: 'driving', home: { lat: 29.2, lng: -81.045 } });
    }
    expect(TARGET_24_NO_HOME.every((i) => i.options.home === null)).toBe(true);
  });

  it('no fallback to exhaustive search: under 1% of the subsets are even costed, and few are routed (work counts, any machine)', () => {
    for (const i of [...TARGET_24, ...TARGET_24_NO_HOME, TARGET_20]) {
      const { stats } = optimizePurchaseLargeWithStats(i.lines, i.stores, i.prices, i.options);
      expect(stats.candidates).toBeLessThan(stats.exhaustiveSubsets / 100);
      expect(stats.routes).toBeLessThan(500);
    }
  });

  it('the exact round trip is checked before routing, and it saves routes (156 for the three 24-store instances; 203 without it)', () => {
    let routes = 0;
    let exactBounds = 0;
    for (const i of TARGET_24) {
      const { stats } = optimizePurchaseLargeWithStats(i.lines, i.stores, i.prices, i.options);
      routes += stats.routes;
      exactBounds += stats.exactBounds;
    }
    expect(exactBounds).toBeGreaterThan(0);
    expect(routes).toBeLessThanOrEqual(170);
  });

  it('timing: 24 stores x 3 in under 4 s (home) and 1.5 s (no home); 20 stores in under 1.5 s', () => {
    optimizePurchaseLarge(TARGET_20.lines, TARGET_20.stores, TARGET_20.prices, TARGET_20.options); // warm-up (JIT)
    const seconds = (instances: OptimizerInstance[]) => instances.reduce((sum, i) => sum + runOptimizer(optimizePurchaseLarge, i).ms, 0) / 1000;
    const home24 = seconds(TARGET_24);
    const noHome24 = seconds(TARGET_24_NO_HOME);
    const twenty = seconds([TARGET_20]);
    expect({ home24: home24 < 4, noHome24: noHome24 < 1.5, twenty: twenty < 1.5 }).toStrictEqual({ home24: true, noHome24: true, twenty: true });
  });

  it('the stats describe the work without changing the answer', () => {
    const i = cityInstance({ seed: 41, stores: 10, lines: 12 });
    const { result, stats } = optimizePurchaseLargeWithStats(i.lines, i.stores, i.prices, i.options);
    expect(result).toStrictEqual(optimizePurchaseLarge(i.lines, i.stores, i.prices, i.options));
    expect(stats.exhaustiveSubsets).toBe(1023);
    expect(Object.keys(stats).sort()).toStrictEqual(['candidates', 'cuts', 'deadEnds', 'exactBounds', 'exhaustiveSubsets', 'nodes', 'realisations', 'routes', 'search', 'storeClasses']);
  });
});
