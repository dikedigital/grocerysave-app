/**
 * The optimisation's options and query rules (TECH_SPEC 6.3; D-176, D-177) and the plan-line flags
 * (D-169, D-175). The HTTP and Postgres side, with the golden list, is in
 * server/tests/optimization.test.ts.
 */
import type { ZodError } from 'zod';
import type { OptimizationResult, ShoppingPlan, UserPreferences } from '../../../../src/models';
import { formatZodError } from '../../middleware/errorHandler';
import { optimizationQuerySchema } from '../../routes/optimization';
import { clampStores, flagPlanLines, planOptions } from '../optimization';

const saved: Pick<UserPreferences, 'maxStores' | 'travelCostPerKm' | 'travelMode' | 'home'> = {
  // Not the defaults (3 stores, 0 per km, driving, no home): a test must tell saved values from defaults.
  maxStores: 5, travelCostPerKm: 0.35, travelMode: 'walking', home: { lat: 29.2, lng: -81.045 },
};

describe('planOptions: the saved preferences, overridden by the query (D-176)', () => {
  it('no query: the saved values', () => {
    expect(planOptions(saved, {})).toEqual({ maxStores: 5, travelCostPerKm: 0.35, travelMode: 'walking', home: { lat: 29.2, lng: -81.045 } });
  });

  it('each query value replaces only its own option; travel mode and home always come from the preferences', () => {
    expect(planOptions(saved, { maxStores: 8 })).toEqual({ ...planOptions(saved, {}), maxStores: 8 });
    expect(planOptions(saved, { travelCostPerKm: 0 })).toEqual({ ...planOptions(saved, {}), travelCostPerKm: 0 });
    expect(planOptions(saved, { maxStores: 1, travelCostPerKm: 1.2 })).toEqual({ maxStores: 1, travelCostPerKm: 1.2, travelMode: 'walking', home: { lat: 29.2, lng: -81.045 } });
  });

  it('a user without a home: home null (no travel)', () => {
    expect(planOptions({ ...saved, home: null }, {}).home).toBeNull();
  });

  it('the home is a copy', () => {
    expect(planOptions(saved, {}).home).not.toBe(saved.home);
  });

  it.each([
    [0, 1], [-5, 1], [1, 1], [2.7, 2], [8, 8], [9, 8], [100, 8], [Infinity, 8], [-Infinity, 1], [0.5, 1],
  ])('maxStores %p is clamped to %p (TECH_SPEC 6.3; rounded down first, D-177)', (value, expected) => {
    expect(clampStores(value)).toBe(expected);
    expect(planOptions(saved, { maxStores: value }).maxStores).toBe(expected);
  });

  it.each([[-3, 0], [-0.01, 0], [-0, 0], [0, 0], [2.5, 2.5]])('travelCostPerKm %p becomes %p', (value, expected) => {
    expect(Object.is(planOptions(saved, { travelCostPerKm: value }).travelCostPerKm, expected)).toBe(true);
  });
});

describe('the query string (D-177)', () => {
  it.each([
    [{}, {}],
    [{ maxStores: '8' }, { maxStores: 8 }],
    [{ maxStores: '0' }, { maxStores: 0 }],
    [{ maxStores: '-5' }, { maxStores: -5 }],
    [{ maxStores: '2.7' }, { maxStores: 2.7 }],
    [{ maxStores: '+3' }, { maxStores: 3 }],
    [{ maxStores: '1e1' }, { maxStores: 10 }],
    [{ maxStores: '.5' }, { maxStores: 0.5 }],
    [{ travelCostPerKm: '0' }, { travelCostPerKm: 0 }],
    [{ travelCostPerKm: '0.35' }, { travelCostPerKm: 0.35 }],
    [{ travelCostPerKm: '0.125' }, { travelCostPerKm: 0.13 }],
    [{ travelCostPerKm: '-2' }, { travelCostPerKm: -2 }],
    [{ travelCostPerKm: '99999999.99' }, { travelCostPerKm: 99999999.99 }],
    [{ maxStores: '2', travelCostPerKm: '1', sort: 'x' }, { maxStores: 2, travelCostPerKm: 1 }],
  ])('%p -> %p', (query, expected) => {
    expect(optimizationQuerySchema.parse(query)).toEqual(expected);
  });

  const refusal = (query: unknown) => {
    const result = optimizationQuerySchema.safeParse(query);
    return result.success ? null : formatZodError(result.error as ZodError);
  };

  it.each([['abc'], [''], [' 3'], ['3abc'], ['0x10'], ['1,5'], ['Infinity'], ['NaN'], ['1e'], ['--1'], ['.'], [['2', '3']]])(
    'maxStores=%p -> 400 maxStores: must be a number',
    (value) => {
      expect(refusal({ maxStores: value })).toBe('maxStores: must be a number');
      expect(refusal({ travelCostPerKm: value })).toBe('travelCostPerKm: must be a number');
    },
  );

  it('a travel cost above the preference maximum (1e400 included) -> 400', () => {
    expect(refusal({ travelCostPerKm: '100000000' })).toBe('travelCostPerKm: must be at most 99999999.99');
    expect(refusal({ travelCostPerKm: '1e400' })).toBe('travelCostPerKm: must be at most 99999999.99');
  });

  it('both wrong: both reported', () => {
    expect(refusal({ maxStores: 'x', travelCostPerKm: 'y' })).toBe('maxStores: must be a number; travelCostPerKm: must be a number');
  });
});

describe('flagPlanLines (D-169, D-175)', () => {
  const line = (key: string) => ({ key, label: key, quantity: 1, unitPrice: 2, lineTotal: 2 });
  const plan = (keys: string[]): ShoppingPlan => ({
    storeIds: ['s1'], stores: [{ storeId: 's1', lines: keys.map(line), subtotal: 2 * keys.length }],
    itemsTotal: 2 * keys.length, travelDistanceKm: 0, travelCost: 0, grandTotal: 2 * keys.length, unavailableKeys: [], route: null,
  });
  const result: OptimizationResult = { cheapestSingleStore: plan(['a', 'b']), bestPlan: plan(['a']), byStoreCount: [plan(['b'])], savingsVsSingleStore: 0, unpricedKeys: [] };

  it('every line of every plan gets unitMismatch: the flag, or null; the input is not changed', () => {
    const before = JSON.stringify(result);
    const flagged = flagPlanLines(result, new Map([['a', { quantity: 500, unit: 'ml', productUnit: 'gal' }]]));
    expect(flagged.cheapestSingleStore?.stores[0].lines).toEqual([
      { ...line('a'), unitMismatch: { quantity: 500, unit: 'ml', productUnit: 'gal' } },
      { ...line('b'), unitMismatch: null },
    ]);
    expect(flagged.bestPlan?.stores[0].lines[0]).toMatchObject({ key: 'a', unitMismatch: { unit: 'ml' } });
    expect(flagged.byStoreCount[0].stores[0].lines[0]).toMatchObject({ key: 'b', unitMismatch: null });
    expect(JSON.stringify(result)).toBe(before);
  });

  it('null plans stay null', () => {
    const empty: OptimizationResult = { cheapestSingleStore: null, bestPlan: null, byStoreCount: [], savingsVsSingleStore: 0, unpricedKeys: [] };
    expect(flagPlanLines(empty, new Map())).toEqual(empty);
  });
});
