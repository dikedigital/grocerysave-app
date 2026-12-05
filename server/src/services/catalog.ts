/**
 * The catalog (TECH_SPEC 3): products, stores with their chain, and the current prices. List items
 * are matched against all products (TECH_SPEC 6.3); comparisons price them at the stores.
 */
import type { Chain, PricePoint, PriceTable, Product, Store } from '../../../src/models';
import type { Queryable } from '../db/pool';

/** Every product, by SKU: one query (about 40 rows in the seeded catalog). */
export async function loadProducts(db: Queryable): Promise<Product[]> {
  const { rows } = await db.query<Product>('SELECT id, sku, name, category, unit, aliases FROM products ORDER BY sku');
  return rows;
}

interface StoreRow {
  id: string;
  chain_id: string;
  chain_name: string;
  name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
}

/**
 * Every store with its chain's name, **ordered by chain name, then store name** (the order TECH_SPEC
 * 6.3 gives `GET /stores`), then id, so the order never changes between calls. The comparison uses
 * this order for its columns and for ties (D-168). Names sort by the database's collation.
 */
export async function loadStores(db: Queryable): Promise<Store[]> {
  const { rows } = await db.query<StoreRow>(
    `SELECT s.id, s.chain_id, c.name AS chain_name, s.name, s.address, s.city, s.latitude, s.longitude
       FROM stores s JOIN chains c ON c.id = s.chain_id
      ORDER BY c.name, s.name, s.id`,
  );
  return rows.map(toStore);
}

function toStore(row: StoreRow): Store {
  return {
    id: row.id,
    chainId: row.chain_id,
    chainName: row.chain_name,
    name: row.name,
    address: row.address,
    city: row.city,
    location: { lat: row.latitude, lng: row.longitude },
  };
}

/** The stores with these ids (lower-case uuids), in one query, by id; ids that match no store are absent (D-182). */
export async function findStoresById(db: Queryable, ids: readonly string[]): Promise<Map<string, Store>> {
  if (ids.length === 0) return new Map();
  const { rows } = await db.query<StoreRow>(
    `SELECT s.id, s.chain_id, c.name AS chain_name, s.name, s.address, s.city, s.latitude, s.longitude
       FROM stores s JOIN chains c ON c.id = s.chain_id
      WHERE s.id = ANY($1::uuid[])`,
    [ids],
  );
  return new Map(rows.map((row) => [row.id, toStore(row)]));
}

/**
 * For the given products: each one's catalog unit, and its current price (`current_prices`: the row
 * with the latest `effective_date` per store and product) at each of the given stores, as
 * `prices[productId][storeId]`, in **one** query (D-169, D-170, D-172). A product a store has no
 * price for is absent from `prices`; its unit is still known. Nothing is queried without products.
 */
export async function loadPricing(
  db: Queryable,
  productIds: readonly string[],
  storeIds: readonly string[],
): Promise<{ prices: PriceTable; units: Map<string, string> }> {
  const prices: PriceTable = {};
  const units = new Map<string, string>();
  if (productIds.length === 0) return { prices, units };
  const { rows } = await db.query<{ product_id: string; unit: string; store_id: string | null; price: number | null }>(
    `SELECT p.id AS product_id, p.unit, cp.store_id, cp.price
       FROM products p
       LEFT JOIN current_prices cp ON cp.product_id = p.id AND cp.store_id = ANY($2::uuid[])
      WHERE p.id = ANY($1::uuid[])`,
    [productIds, storeIds],
  );
  for (const row of rows) {
    units.set(row.product_id, row.unit);
    if (row.store_id !== null && row.price !== null) (prices[row.product_id] ??= {})[row.store_id] = Number(row.price);
  }
  return { prices, units };
}

/** Every chain as `{ id, name }`, by name, then id (D-189). The feed provider is not part of the model. */
export async function loadChains(db: Queryable): Promise<Chain[]> {
  const { rows } = await db.query<Chain>('SELECT id, name FROM chains ORDER BY name, id');
  return rows;
}

/** `text` with the LIKE wildcards `%` and `_` (and the escape character `\`) made literal. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/**
 * The products whose name or any alias **contains** `q`, ignoring case (`ILIKE`), by name, then SKU;
 * every product when `q` is empty (TECH_SPEC 6.3; D-190). `q` arrives trimmed and validated by the
 * router. One query.
 */
export async function searchProducts(db: Queryable, q: string): Promise<Product[]> {
  if (q === '') {
    const { rows } = await db.query<Product>('SELECT id, sku, name, category, unit, aliases FROM products ORDER BY name, sku');
    return rows;
  }
  const { rows } = await db.query<Product>(
    `SELECT id, sku, name, category, unit, aliases FROM products p
      WHERE p.name ILIKE $1 ESCAPE '\\'
         OR EXISTS (SELECT 1 FROM unnest(p.aliases) AS alias WHERE alias ILIKE $1 ESCAPE '\\')
      ORDER BY p.name, p.sku`,
    [`%${escapeLike(q)}%`],
  );
  return rows;
}

/** The product with this (lower-case uuid) id, or null. */
export async function findProduct(db: Queryable, id: string): Promise<Product | null> {
  const { rows } = await db.query<Product>('SELECT id, sku, name, category, unit, aliases FROM products WHERE id = $1', [id]);
  return rows[0] ?? null;
}

/**
 * Every price point of a product, at every store: oldest feed date first, then by store in the order
 * of loadStores (chain name, store name, id) (TECH_SPEC 6.3; D-191). One query.
 */
export async function loadPriceHistory(db: Queryable, productId: string): Promise<PricePoint[]> {
  const { rows } = await db.query<{ store_id: string; product_id: string; effective_date: string; price: number; regular_price: number; on_sale: boolean }>(
    `SELECT ph.store_id, ph.product_id, ph.effective_date, ph.price, ph.regular_price, ph.on_sale
       FROM price_history ph
       JOIN stores s ON s.id = ph.store_id
       JOIN chains c ON c.id = s.chain_id
      WHERE ph.product_id = $1
      ORDER BY ph.effective_date, c.name, s.name, s.id`,
    [productId],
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
