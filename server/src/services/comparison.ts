/**
 * The price comparison of a list (TECH_SPEC 6.3 `GET /lists/:id/comparison`, 5.3; decisions D-168 to
 * D-175): the basket (services/basket.ts) and `compareBasket`.
 *
 * Each row carries `unitMismatch` (D-169, D-175): null, or what the user asked for when the line
 * was priced as one package because the item's unit is not the product's. It is an extra field on top
 * of the fixed `ComparisonRow` model.
 */
import type { ComparisonResponse, ComparisonRow } from '../../../src/models';
import { compareBasket } from '../../../src/utils/comparison';
import type { Queryable } from '../db/pool';
import { loadBasket, type UnitMismatch } from './basket';

export type FlaggedComparisonRow = ComparisonRow & { unitMismatch: UnitMismatch | null };
export type FlaggedComparisonResponse = ComparisonResponse & { result: ComparisonResponse['result'] & { rows: FlaggedComparisonRow[] } };

/**
 * The comparison of a list the user can see, or null when they cannot see it (the caller answers
 * 404). `allStores` skips the chain preferences. An empty list, or no store left after the
 * preferences, is a valid comparison with zero totals, never an error.
 */
export async function compareList(db: Queryable, userId: string, listId: string, options: { allStores: boolean }): Promise<FlaggedComparisonResponse | null> {
  const basket = await loadBasket(db, userId, listId, options);
  if (!basket) return null;
  const result = compareBasket(basket.lines, basket.stores, basket.prices);
  return {
    list: basket.list,
    stores: basket.stores,
    result: { ...result, rows: result.rows.map((row) => ({ ...row, unitMismatch: basket.mismatches.get(row.key) ?? null })) },
  };
}
