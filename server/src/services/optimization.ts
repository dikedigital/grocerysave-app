/**
 * The purchase plan of a list (TECH_SPEC 6.3 `GET /lists/:id/optimization`, 5.4; decisions D-175 to
 * D-181): the basket (services/basket.ts, stores filtered by the caller's chain preferences), the
 * options from the caller's preferences with the query values overriding them, and `optimizePurchase`.
 *
 * Every plan line carries `unitMismatch` (D-169, D-175), as the comparison rows do: an extra field on
 * top of the fixed `PlanLine` model.
 */
import type { OptimizationResponse, OptimizationResult, OptimizeOptions, PlanLine, ShoppingPlan, UserPreferences } from '../../../src/models';
import { optimizePurchase } from '../../../src/utils/optimizer';
import type { Queryable } from '../db/pool';
import { loadBasket, type UnitMismatch } from './basket';
import { MAX_STORES, MIN_STORES } from './preferences';

/** Query values that replace the saved preferences for one request; absent means "use the saved one". */
export interface OptimizationOverrides {
  maxStores?: number;
  travelCostPerKm?: number;
}

/** A whole number of stores from 1 to 8: rounded down, then clamped (TECH_SPEC 6.3; D-177). */
export function clampStores(value: number): number {
  return Math.min(MAX_STORES, Math.max(MIN_STORES, Math.floor(value)));
}

/**
 * The options of one optimisation (pure; D-176, D-177): `maxStores` and `travelCostPerKm` from the
 * query when given, else from the caller's preferences; `travelMode` and `home` always from the
 * preferences. `maxStores` is clamped to 1..8 and a negative travel cost becomes 0.
 */
export function planOptions(preferences: Pick<UserPreferences, 'maxStores' | 'travelCostPerKm' | 'travelMode' | 'home'>, overrides: OptimizationOverrides): OptimizeOptions {
  return {
    maxStores: clampStores(overrides.maxStores ?? preferences.maxStores),
    travelCostPerKm: Math.max(0, overrides.travelCostPerKm ?? preferences.travelCostPerKm),
    travelMode: preferences.travelMode,
    home: preferences.home ? { lat: preferences.home.lat, lng: preferences.home.lng } : null,
  };
}

export type FlaggedPlanLine = PlanLine & { unitMismatch: UnitMismatch | null };

/** Every plan line of the result with its unit flag (new objects; the result is not changed). */
export function flagPlanLines(result: OptimizationResult, mismatches: ReadonlyMap<string, UnitMismatch>): OptimizationResult {
  const flag = (plan: ShoppingPlan | null): ShoppingPlan | null =>
    plan && {
      ...plan,
      stores: plan.stores.map((store) => ({
        ...store,
        lines: store.lines.map((line): FlaggedPlanLine => ({ ...line, unitMismatch: mismatches.get(line.key) ?? null })),
      })),
    };
  return {
    ...result,
    cheapestSingleStore: flag(result.cheapestSingleStore),
    bestPlan: flag(result.bestPlan),
    byStoreCount: result.byStoreCount.map((plan) => flag(plan) as ShoppingPlan),
  };
}

/**
 * The optimisation of a list the user can see, or null when they cannot see it (the caller answers
 * 404). An empty list, or no store left after the preferences, is a valid answer with null plans or
 * zero totals, never an error.
 */
export async function optimizeList(db: Queryable, userId: string, listId: string, overrides: OptimizationOverrides): Promise<OptimizationResponse | null> {
  const basket = await loadBasket(db, userId, listId, { allStores: false });
  if (!basket || !basket.preferences) return null;
  const options = planOptions(basket.preferences, overrides);
  const result = optimizePurchase(basket.lines, basket.stores, basket.prices, options);
  return { list: basket.list, stores: basket.stores, options, result: flagPlanLines(result, basket.mismatches) };
}
