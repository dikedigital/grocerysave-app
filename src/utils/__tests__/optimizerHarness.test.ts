/**
 * Proves the equality harness (tests/fixtures/optimizerHarness.ts) and the instance generator
 * (tests/fixtures/cityInstances.ts) before they are used to check optimizePurchaseLarge:
 *
 *   1. the generator is deterministic and its corpus exercises what the large optimiser must get
 *      right (ties, heuristic routes, unpriced lines, clamped maxStores, errors...);
 *   2. with the exhaustive optimiser on BOTH sides the harness finds no difference, on every instance;
 *   3. every deliberately wrong optimiser below is caught (the harness is not blind);
 *   4. the purity check passes the exhaustive optimiser and catches impure ones.
 *
 * Decisions D-284 to D-286; MANUAL_TESTING M61.
 */
import { optimizePurchase } from '../optimizer';
import { planRoute } from '../route';
import { cityCorpus, cityInstance, edgeInstances, heuristicRouteCorpus, seededRandom, type OptimizerInstance } from '../../../tests/fixtures/cityInstances';
import { WRONG_OPTIMIZERS as WRONG } from '../../../tests/fixtures/wrongOptimizers';
import {
  checkPurity,
  compareOnInstance,
  diffValues,
  instanceFeatures,
  runOptimizer,
  type Optimizer,
  type Outcome,
} from '../../../tests/fixtures/optimizerHarness';

/**
 * The harness-proof corpus: 90 city instances of 1 to 10 stores (quick for the exhaustive optimiser
 * on both sides), 6 instances whose plans visit 9+ stores (heuristic routes) and the edge cases.
 */
const CORPUS: OptimizerInstance[] = [
  ...cityCorpus({ firstSeed: 1, count: 90, minStores: 1, maxStores: 10 }),
  ...heuristicRouteCorpus({ firstSeed: 1, count: 6, maxStores: 10 }),
  ...edgeInstances(),
];

const reference = new Map<OptimizerInstance, Outcome>();
const referenceOf = (instance: OptimizerInstance): Outcome => {
  let outcome = reference.get(instance);
  if (!outcome) {
    outcome = runOptimizer(optimizePurchase, instance);
    reference.set(instance, outcome);
  }
  return outcome;
};

describe('the instance generator', () => {
  it('is deterministic: the same options give a deep-equal instance, another seed a different one', () => {
    const options = { seed: 42, stores: 14, lines: 25, branchVariation: 0.3, branchStockout: 0.05 };
    expect(cityInstance(options)).toStrictEqual(cityInstance(options));
    expect(cityInstance({ ...options, seed: 43 })).not.toStrictEqual(cityInstance(options));
    expect(cityCorpus({ firstSeed: 5, count: 10, minStores: 2, maxStores: 9 })).toStrictEqual(cityCorpus({ firstSeed: 5, count: 10, minStores: 2, maxStores: 9 }));
  });

  it('seededRandom is mulberry32: fixed values for seed 1, all in [0, 1)', () => {
    const random = seededRandom(1);
    const values = Array.from({ length: 1000 }, random);
    expect(values.slice(0, 3).map((v) => v.toFixed(10))).toStrictEqual(['0.6270739406', '0.0027357212', '0.5274470400']);
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it('builds city-like stores: within the radius of home, 8 chains whose branches share prices by default', () => {
    const instance = cityInstance({ seed: 7, stores: 24, lines: 30 });
    expect(instance.stores).toHaveLength(24);
    expect(new Set(instance.stores.map((s) => s.id)).size).toBe(24);
    expect(new Set(instance.stores.map((s) => s.chainId)).size).toBe(8);
    const home = instance.options.home!;
    for (const store of instance.stores) expect(planRoute(home, [store]).totalDistanceKm).toBeLessThanOrEqual(2 * 9 + 0.01);
    // Branches of one chain (store s and s + 8) charge the chain's price for every product they stock.
    for (const row of Object.values(instance.prices)) {
      for (let s = 0; s + 8 < 24; s += 1) {
        const a = row[instance.stores[s].id];
        const b = row[instance.stores[s + 8].id];
        if (a !== undefined && b !== undefined) expect(a).toBe(b);
      }
    }
    expect(instance.options).toStrictEqual({ maxStores: 24, travelCostPerKm: 0.5, travelMode: 'driving', home });
    expect(instance.lines).toHaveLength(30);
    // Prices are whole cents.
    for (const row of Object.values(instance.prices)) for (const price of Object.values(row)) expect(Math.round(price * 100) / 100).toBe(price);
  });

  it('branchVariation and branchStockout make branches of a chain differ', () => {
    const instance = cityInstance({ seed: 7, stores: 16, lines: 40, branchVariation: 1, branchStockout: 0.2 });
    let differentPrice = 0;
    let differentStock = 0;
    for (const row of Object.values(instance.prices)) {
      for (let s = 0; s + 8 < 16; s += 1) {
        const a = row[instance.stores[s].id];
        const b = row[instance.stores[s + 8].id];
        if (a !== undefined && b !== undefined && a !== b) differentPrice += 1;
        if ((a === undefined) !== (b === undefined)) differentStock += 1;
      }
    }
    expect(differentPrice).toBeGreaterThan(10);
    expect(differentStock).toBeGreaterThan(5);
  });

  it('the corpus exercises what the large optimiser must get right', () => {
    const features = CORPUS.map((instance) => instanceFeatures(instance, referenceOf(instance)));
    const count = (test: (f: (typeof features)[number]) => boolean) => features.filter(test).length;
    expect(count((f) => f.error)).toBeGreaterThanOrEqual(7);
    expect(count((f) => !f.error && f.home)).toBeGreaterThan(40);
    expect(count((f) => !f.error && !f.home)).toBeGreaterThan(10);
    expect(count((f) => f.anyHeuristicRoute)).toBeGreaterThanOrEqual(3); // plans of 9+ stops: heuristic routes
    expect(count((f) => f.maxCount >= 9)).toBeGreaterThanOrEqual(5);
    expect(count((f) => f.unpriced)).toBeGreaterThan(10);
    expect(count((f) => f.unavailableInBest)).toBeGreaterThanOrEqual(3);
    expect(count((f) => f.colocated)).toBeGreaterThan(10);
    expect(count((f) => f.fractionalQuantity)).toBeGreaterThan(30);
    expect(count((f) => f.clampedMaxStores)).toBeGreaterThanOrEqual(8);
  });
});

describe('the harness, with the exhaustive optimiser on both sides', () => {
  it(`finds no difference on any of the ${CORPUS.length} instances (results and errors)`, () => {
    const unequal = CORPUS.map((instance) => compareOnInstance(optimizePurchase, optimizePurchase, instance, referenceOf(instance))).filter((c) => !c.equal);
    expect(unequal.map((c) => `${c.label}: ${c.differences[0]}`)).toStrictEqual([]);
  });

  it('compares fresh runs too (not only a result with itself): two independent runs agree', () => {
    for (const instance of CORPUS.slice(0, 30)) {
      const comparison = compareOnInstance(optimizePurchase, optimizePurchase, instance);
      expect(comparison.differences).toStrictEqual([]);
      expect(comparison.reference).not.toBe(comparison.candidate);
    }
  });

  it('the exhaustive optimiser passes the purity check (frozen inputs, no clock, no randomness, repeatable)', () => {
    for (const instance of [...CORPUS.slice(0, 20), ...edgeInstances()]) expect([instance.label, checkPurity(optimizePurchase, instance)]).toStrictEqual([instance.label, []]);
  });
});

describe('the harness catches deliberately wrong optimisers', () => {
  it.each(Object.keys(WRONG))('%s', (name) => {
    const wrong = WRONG[name];
    // Edge and error instances first, then the rest; stop at the first instance that catches it.
    let caught: ReturnType<typeof compareOnInstance> | undefined;
    for (const instance of [...CORPUS].reverse()) {
      const comparison = compareOnInstance(optimizePurchase, wrong, instance, referenceOf(instance));
      if (!comparison.equal) {
        caught = comparison;
        break;
      }
    }
    expect(caught).toBeDefined();
    // Every reported difference names a path (or the error), so a manual run can show where.
    for (const line of caught!.differences) expect(line).toMatch(/^(result|error|expected|\.\.\. and \d+ more)/);
  });

  it('the purity check catches randomness, the clock, writes to the input and a changing answer', () => {
    const instance = CORPUS.find((i) => i.stores.length >= 3 && i.lines.length >= 3 && i.options.home !== null)!;
    const random: Optimizer = (lines, stores, prices, options) => (Math.random() < 2 ? optimizePurchase(lines, stores, prices, options) : optimizePurchase(lines, stores, prices, options));
    const clock: Optimizer = (lines, stores, prices, options) => (Date.now() > 0 ? optimizePurchase(lines, stores, prices, options) : optimizePurchase([], [], {}, options));
    const dateObject: Optimizer = (lines, stores, prices, options) => (new Date().getTime() > 0 ? optimizePurchase(lines, stores, prices, options) : optimizePurchase([], [], {}, options));
    const sortsInput: Optimizer = (lines, stores, prices, options) => optimizePurchase(lines.sort((a, b) => a.key.localeCompare(b.key)), stores, prices, options);
    const writesOption: Optimizer = (lines, stores, prices, options) => {
      (options as { maxStores: number }).maxStores = Math.floor(options.maxStores);
      return optimizePurchase(lines, stores, prices, options);
    };
    let calls = 0;
    const stateful: Optimizer = (lines, stores, prices, options) => {
      calls += 1;
      return optimizePurchase(lines, stores, prices, { ...options, maxStores: calls });
    };
    expect(checkPurity(random, instance)).toStrictEqual(['called Math.random']);
    expect(checkPurity(clock, instance)).toStrictEqual(['called Date.now']);
    expect(checkPurity(dateObject, instance)).toStrictEqual(['called new Date']);
    expect(checkPurity(sortsInput, instance).join(' ')).toMatch(/wrote to a frozen input/);
    expect(checkPurity(writesOption, { ...instance, options: { ...instance.options, maxStores: 2.5 } }).join(' ')).toMatch(/wrote to a frozen input/);
    expect(checkPurity(stateful, { ...instance, options: { ...instance.options, maxStores: 8 } }).join(' ')).toMatch(/two calls differ/);
  });

  it('diffValues is strict and names the path: -0, a missing key, an extra key, a length', () => {
    expect(diffValues({ a: 0 }, { a: -0 })).toStrictEqual(['result.a: expected 0, got -0']);
    expect(diffValues({ a: NaN }, { a: NaN })).toStrictEqual([]);
    expect(diffValues({ a: 1, b: 2 }, { a: 1 })).toStrictEqual(['result.b: missing (expected 2)']);
    expect(diffValues({ a: 1 }, { a: 1, c: [] })).toStrictEqual(['result.c: unexpected (got array(0))']);
    expect(diffValues({ a: [1, 2] }, { a: [1] })).toStrictEqual(['result.a.length: expected 2, got 1']);
    expect(diffValues({ a: [{ b: 'x' }] }, { a: [{ b: 'y' }] })).toStrictEqual(['result.a[0].b: expected "x", got "y"']);
    expect(diffValues({ a: null }, { a: {} })).toStrictEqual(['result.a: expected null, got object{}']);
    expect(diffValues([1, 2, 3], [4, 5, 6], 'x', 2)).toStrictEqual(['x[0]: expected 1, got 4', 'x[1]: expected 2, got 5', '... and 1 more difference(s)']);
  });
});
