/**
 * Deliberately wrong optimisers, each a plausible bug of a faster solver, built from the exhaustive
 * optimizePurchase. The harness must catch every one of them (src/utils/__tests__/optimizerHarness.test.ts,
 * `npx tsx tests/manual/optimize-large.ts --wrong`): a harness that lets one through could also let a
 * real bug of optimizePurchaseLarge through. Decision D-285.
 */
import type { OptimizationResult } from '../../src/models';
import { optimizePurchase } from '../../src/utils/optimizer';
import type { OptimizerInstance } from './cityInstances';
import type { Optimizer } from './optimizerHarness';

/** A wrong optimiser built from the exhaustive one: the same answer, changed afterwards by `bug`. */
const tampered = (bug: (result: OptimizationResult, instance: OptimizerInstance) => void): Optimizer => (lines, stores, prices, options) => {
  const result = structuredClone(optimizePurchase(lines, stores, prices, options));
  bug(result, { label: '', lines, stores, prices, options });
  return result;
};

/** Deliberately wrong optimisers, each a plausible bug of a faster solver. */
export const WRONG_OPTIMIZERS: Record<string, Optimizer> = {
  'ties go to the later store (stores searched in reverse)': (lines, stores, prices, options) => optimizePurchase(lines, [...stores].reverse(), prices, options),
  'maxStores capped at 8 (as the API does)': (lines, stores, prices, options) => optimizePurchase(lines, stores, prices, { ...options, maxStores: Math.min(options.maxStores, 8) }),
  'byStoreCount stops at 8 stores': tampered((result) => {
    result.byStoreCount = result.byStoreCount.filter((plan) => plan.storeIds.length <= 8);
  }),
  'byStoreCount without its largest count': tampered((result) => {
    result.byStoreCount.pop();
  }),
  'best plan grand total one cent high': tampered((result) => {
    if (result.bestPlan) result.bestPlan.grandTotal = Math.round(result.bestPlan.grandTotal * 100 + 1) / 100;
  }),
  'travel cost from the unrounded distance': (lines, stores, prices, options) => {
    const result = structuredClone(optimizePurchase(lines, stores, prices, options));
    for (const plan of [result.bestPlan, result.cheapestSingleStore, ...result.byStoreCount]) {
      if (!plan?.route) continue;
      const unrounded = plan.route.stops.reduce((sum, stop) => sum + stop.legDistanceKm, 0) + plan.route.returnDistanceKm;
      plan.travelCost = Math.round(unrounded * options.travelCostPerKm * 100) / 100;
    }
    return result;
  },
  'route of the best plan visited backwards': tampered((result) => {
    if (result.bestPlan?.route && result.bestPlan.route.stops.length > 1) result.bestPlan.route.stops.reverse();
  }),
  'unpricedKeys left out': tampered((result) => {
    result.unpricedKeys = [];
  }),
  'savings from the items totals (travel forgotten)': tampered((result) => {
    if (result.cheapestSingleStore && result.bestPlan) {
      result.savingsVsSingleStore = Math.round((result.cheapestSingleStore.itemsTotal - result.bestPlan.itemsTotal) * 100) / 100;
    }
  }),
  'cheapest single store chosen without travel': (lines, stores, prices, options) => {
    const result = optimizePurchase(lines, stores, prices, options);
    const free = optimizePurchase(lines, stores, prices, { ...options, home: null });
    if (!free.cheapestSingleStore || !result.cheapestSingleStore) return result;
    const storeId = free.cheapestSingleStore.storeIds[0];
    if (storeId === undefined || storeId === result.cheapestSingleStore.storeIds[0]) return result;
    const alone = optimizePurchase(lines, stores.filter((store) => store.id === storeId), prices, { ...options, maxStores: 1 });
    return { ...result, cheapestSingleStore: alone.cheapestSingleStore };
  },
  'an extra field on every plan': tampered((result) => {
    for (const plan of result.byStoreCount) (plan as unknown as Record<string, unknown>).score = 0;
  }),
  'errors swallowed (an empty result instead)': (lines, stores, prices, options) => {
    try {
      return optimizePurchase(lines, stores, prices, options);
    } catch {
      return { cheapestSingleStore: null, bestPlan: null, byStoreCount: [], savingsVsSingleStore: 0, unpricedKeys: [] };
    }
  },
  'errors reworded': (lines, stores, prices, options) => {
    try {
      return optimizePurchase(lines, stores, prices, options);
    } catch (error) {
      throw new RangeError(`optimizePurchaseLarge: invalid input (${(error as Error).message.length})`);
    }
  },
  'errors of another class': (lines, stores, prices, options) => {
    try {
      return optimizePurchase(lines, stores, prices, options);
    } catch (error) {
      throw new TypeError((error as Error).message);
    }
  },
};
