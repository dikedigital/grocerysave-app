/**
 * A list ready for pricing, shared by the comparison and the optimisation (TECH_SPEC 6.3; decisions
 * D-169, D-170, D-172, D-175): the visible list, the stores (after the caller's chain preferences, or
 * all of them), one basket line per item, the current prices and the unit flags.
 *
 * **Unit rule (D-169, product owner, API iteration 11: "price one package and flag the row").** A line
 * whose item unit differs from its product's unit is priced as ONE package of the product, and is
 * flagged with what the user asked for, so the client can say "you asked for 500 ml; priced as 1 gal".
 * Items in the product's own unit keep their quantity.
 */
import type { BasketLine, ListItem, PriceTable, ShoppingList, Store, UserPreferences } from '../../../src/models';
import { filterStores } from '../../../src/utils/comparison';
import { normalizeUnit } from '../../../src/utils/parseList';
import type { Queryable } from '../db/pool';
import { loadPricing, loadStores } from './catalog';
import { getVisibleList } from './lists';
import { getPreferences } from './preferences';

/** The flag of a line priced as one package: the item's own quantity and unit, and the product's unit. */
export interface UnitMismatch {
  quantity: number;
  unit: string;
  productUnit: string;
}

/** A unit in one spelling: the canonical one when known (`KG` -> `kg`, `lbs` -> `lb`), else trimmed and lower-cased. */
export function canonicalUnit(unit: string): string {
  return normalizeUnit(unit) ?? unit.trim().toLowerCase();
}

export function sameUnit(a: string, b: string): boolean {
  return canonicalUnit(a) === canonicalUnit(b);
}

/** The distinct product ids of the items, in first-seen order. */
export function productIdsOf(items: readonly ListItem[]): string[] {
  return [...new Set(items.flatMap((item) => (item.productId === null ? [] : [item.productId])))];
}

/**
 * One basket line per item, in list order (TECH_SPEC 6.3, D-169): key = item id, label = item name,
 * the product (null when it matched none). Every item counts, completed ones included. The quantity is
 * the item's when its unit is the product's unit (or the product's unit is unknown), and **1**
 * otherwise, with a flag in `mismatches` (by line key).
 */
export function basketLines(
  items: readonly ListItem[],
  productUnits: ReadonlyMap<string, string>,
): { lines: BasketLine[]; mismatches: Map<string, UnitMismatch> } {
  const mismatches = new Map<string, UnitMismatch>();
  const lines = items.map((item) => {
    const productUnit = item.productId === null ? undefined : productUnits.get(item.productId);
    if (productUnit !== undefined && !sameUnit(item.unit, productUnit)) {
      mismatches.set(item.id, { quantity: item.quantity, unit: item.unit, productUnit });
      return { key: item.id, label: item.name, quantity: 1, productId: item.productId };
    }
    return { key: item.id, label: item.name, quantity: item.quantity, productId: item.productId };
  });
  return { lines, mismatches };
}

export interface Basket {
  list: ShoppingList;
  /** The stores considered, in the order of loadStores (D-168). */
  stores: Store[];
  lines: BasketLine[];
  prices: PriceTable;
  mismatches: Map<string, UnitMismatch>;
  /** The caller's preferences; null when they were not needed (allStores). */
  preferences: UserPreferences | null;
}

/**
 * The basket of a list the user can see, or null when they cannot see it (the caller answers 404).
 * `allStores` skips the chain preferences (and does not load them). Six statements at most, whatever
 * the size of the list (D-172): the list, its items, the stores, the preferences, and the prices with
 * the product units in one query.
 */
export async function loadBasket(db: Queryable, userId: string, listId: string, options: { allStores: boolean }): Promise<Basket | null> {
  const list = await getVisibleList(db, userId, listId);
  if (!list) return null;
  const allStores = await loadStores(db);
  const preferences = options.allStores ? null : await getPreferences(db, userId);
  const stores = preferences ? filterStores(allStores, preferences) : allStores;
  const { prices, units } = await loadPricing(db, productIdsOf(list.items), stores.map((store) => store.id));
  const { lines, mismatches } = basketLines(list.items, units);
  return { list, stores, lines, prices, mismatches, preferences };
}
