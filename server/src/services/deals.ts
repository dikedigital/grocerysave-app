/**
 * Deals: the price drops on the products of the lists a user can see (TECH_SPEC 6.3 **Deals**, 5.6;
 * decisions D-208 to D-214). Shared by `GET /api/deals` and `generateDealNotifications`
 * (services/notifications.ts), so a notification is always a deal the user would see on the deals page.
 *
 * For one user: the products matched by the items of their visible lists (the one visibility rule,
 * D-202), the stores that pass their chain preferences, every price point of those products at those
 * stores, `detectDeals` with their threshold, then the product and store names. Best first: the order
 * of `detectDeals` (drop descending, then product id, then store id).
 */
import type { DealView, PricePoint, Store, UserPreferences } from '../../../src/models';
import { filterStores } from '../../../src/utils/comparison';
import { detectDeals } from '../../../src/utils/deals';
import type { Queryable } from '../db/pool';
import { loadStores } from './catalog';
import { visibleListCondition } from './lists';
import { getPreferences } from './preferences';

/**
 * A deal is dropped once its store has published this many newer snapshots that no longer list the
 * product (D-46, product owner, API iteration 17: "remove after 3 syncs"; D-215). One or two newer
 * snapshots without the product leave it on the page.
 */
export const STALE_AFTER_SNAPSHOTS = 3;

/** Everything a user's deals depend on, already loaded (pure input of `dealsFor`). */
export interface DealInputs {
  /** Products of the user's visible lists. */
  productIds: readonly string[];
  /** Every store, in `loadStores` order. */
  stores: readonly Store[];
  /** Price points of (at least) those products. */
  points: readonly PricePoint[];
  productNames: ReadonlyMap<string, string>;
  preferences: Pick<UserPreferences, 'includedChains' | 'excludedChains' | 'dealThresholdPct'>;
  /** Each store's feed dates ('YYYY-MM-DD', any order): the snapshots it published (D-215). */
  storeDates: ReadonlyMap<string, readonly string[]>;
}

/** How many snapshots the store published after `date` (D-215). */
export function newerSnapshots(storeDates: ReadonlyMap<string, readonly string[]>, storeId: string, date: string): number {
  return (storeDates.get(storeId) ?? []).filter((other) => other > date).length;
}

/**
 * One user's deals (pure, D-208): the points of their products at the stores that pass their chain
 * preferences, through `detectDeals` with their threshold, without the stale ones (a drop whose store
 * has since published STALE_AFTER_SNAPSHOTS snapshots without the product, D-215), with the names added.
 */
export function dealsFor(inputs: DealInputs): DealView[] {
  const stores = filterStores([...inputs.stores], inputs.preferences);
  const storeNames = new Map(stores.map((store) => [store.id, store.name]));
  const products = new Set(inputs.productIds);
  const points = inputs.points.filter((point) => products.has(point.productId) && storeNames.has(point.storeId));
  return detectDeals(points, inputs.preferences.dealThresholdPct)
    .filter((deal) => newerSnapshots(inputs.storeDates, deal.storeId, deal.date) < STALE_AFTER_SNAPSHOTS)
    .map((deal) => ({
    ...deal,
    productName: inputs.productNames.get(deal.productId) ?? '',
    storeName: storeNames.get(deal.storeId) ?? '',
  }));
}

/** The products (id and name) matched by the items of the lists the user can see, completed items included (D-208). */
export async function listProductsOf(db: Queryable, userId: string): Promise<Map<string, string>> {
  const { rows } = await db.query<{ id: string; name: string }>(
    `SELECT DISTINCT p.id, p.name
       FROM shopping_lists l
       JOIN list_items li ON li.list_id = l.id
       JOIN products p ON p.id = li.product_id
      WHERE ${visibleListCondition('l', '$1')}`,
    [userId],
  );
  return new Map(rows.map((row) => [row.id, row.name]));
}

interface PointRow {
  store_id: string;
  product_id: string;
  effective_date: string;
  price: number;
  regular_price: number;
  on_sale: boolean;
}

/** Every price point of the products (all stores, all dates), in one query. */
export async function loadPricePoints(db: Queryable, productIds: readonly string[]): Promise<PricePoint[]> {
  if (productIds.length === 0) return [];
  const { rows } = await db.query<PointRow>(
    'SELECT store_id, product_id, effective_date, price, regular_price, on_sale FROM price_history WHERE product_id = ANY($1::uuid[])',
    [productIds],
  );
  return rows.map((row) => ({
    storeId: row.store_id,
    productId: row.product_id,
    date: row.effective_date,
    price: Number(row.price),
    regularPrice: Number(row.regular_price),
    onSale: row.on_sale,
  }));
}

/** Each store's feed dates: the distinct `effective_date`s of its price rows, one query (D-215). */
export async function loadStoreDates(db: Queryable): Promise<Map<string, string[]>> {
  const { rows } = await db.query<{ store_id: string; effective_date: string }>('SELECT DISTINCT store_id, effective_date FROM price_history');
  const dates = new Map<string, string[]>();
  for (const row of rows) dates.set(row.store_id, [...(dates.get(row.store_id) ?? []), row.effective_date]);
  return dates;
}

/** `GET /api/deals` for one user: 5 statements after the token's user, whatever the size of the lists (D-213, D-215). */
export async function dealsForUser(db: Queryable, userId: string): Promise<DealView[]> {
  const productNames = await listProductsOf(db, userId);
  if (productNames.size === 0) return [];
  const productIds = [...productNames.keys()];
  const preferences = await getPreferences(db, userId);
  const stores = await loadStores(db);
  const points = await loadPricePoints(db, productIds);
  const storeDates = await loadStoreDates(db);
  return dealsFor({ productIds, stores, points, productNames, preferences, storeDates });
}
