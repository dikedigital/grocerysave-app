/**
 * The deliberate-bug check for GET /api/lists/:id/comparison (D-168 to D-175) and the shared basket
 * (services/basket.ts, services/catalog.ts): each bug must make server/tests/comparison.test.ts (api)
 * or the unit tests of services/__tests__/ (basket, comparison) fail.
 *
 *   node tests/manual/comparison-mutations.mjs             # needs Postgres and TEST_DATABASE_URL; about 4 minutes
 *   node tests/manual/comparison-mutations.mjs --only unit
 */
import { runMutations } from './mutation-runner.mjs';

const CATALOG = 'server/src/services/catalog.ts';
const BASKET = 'server/src/services/basket.ts';
const SERVICE = 'server/src/services/comparison.ts';
const ROUTE = 'server/src/routes/comparison.ts';
const PRICES = 'LEFT JOIN current_prices cp ON cp.product_id = p.id AND cp.store_id = ANY($2::uuid[])';

runMutations(
  [
    // Which prices
    ['api', 'the oldest snapshot instead of the latest', CATALOG, PRICES, "LEFT JOIN (SELECT DISTINCT ON (store_id, product_id) * FROM price_history ORDER BY store_id, product_id, effective_date ASC) cp ON cp.product_id = p.id AND cp.store_id = ANY($2::uuid[])"],
    ['api', 'the latest row by ingestion, not by feed date', CATALOG, PRICES, "LEFT JOIN (SELECT DISTINCT ON (store_id, product_id) * FROM price_history ORDER BY store_id, product_id, ingested_at DESC, id DESC) cp ON cp.product_id = p.id AND cp.store_id = ANY($2::uuid[])"],
    ['api', 'the regular price instead of the price paid', CATALOG, 'SELECT p.id AS product_id, p.unit, cp.store_id, cp.price', 'SELECT p.id AS product_id, p.unit, cp.store_id, cp.regular_price AS price'],
    ['api', 'one pricing query per product', BASKET, '  const { prices, units } = await loadPricing(db, productIdsOf(list.items), stores.map((store) => store.id));', "  const prices = {};\n  const units = new Map();\n  for (const productId of productIdsOf(list.items)) {\n    const one = await loadPricing(db, [productId], stores.map((store) => store.id));\n    Object.assign(prices, one.prices);\n    for (const [k, v] of one.units) units.set(k, v);\n  }"],
    ['api', 'pricing queried even without products', CATALOG, '  if (productIds.length === 0) return { prices, units };\n', ''],
    // Which stores
    ['api', 'the preferences ignored', BASKET, 'const stores = preferences ? filterStores(allStores, preferences) : allStores;', 'const stores = allStores;'],
    ['api', 'allStores ignored', BASKET, 'const preferences = options.allStores ? null : await getPreferences(db, userId);', 'const preferences = await getPreferences(db, userId);'],
    ['unit', 'allStores=false read as true', ROUTE, ".transform((value) => value === 'true')", '.transform((value) => value !== undefined)'],
    ['unit', 'allStores accepts any value', ROUTE, "    .enum(['true', 'false'], { errorMap: () => ({ message: 'must be \"true\" or \"false\"' }) })", '    .string()'],
    ['api', 'stores ordered by chain id', CATALOG, 'ORDER BY c.name, s.name, s.id', 'ORDER BY s.chain_id, s.name, s.id'],
    ['api', 'store location swapped', CATALOG, 'location: { lat: row.latitude, lng: row.longitude }', 'location: { lat: row.longitude, lng: row.latitude }'],
    // Which lines, and the unit rule (D-169)
    ['unit', 'quantity always 1', BASKET, "    return { key: item.id, label: item.name, quantity: item.quantity, productId: item.productId };", "    return { key: item.id, label: item.name, quantity: 1, productId: item.productId };"],
    ['unit', 'completed items left out', BASKET, '  const lines = items.map((item) => {', '  const lines = items.filter((item) => !item.completed).map((item) => {'],
    ['unit', 'unmatched items left out', BASKET, '  const lines = items.map((item) => {', '  const lines = items.filter((item) => item.productId !== null).map((item) => {'],
    ['unit', 'the product id as the line key', BASKET, "    return { key: item.id, label: item.name, quantity: item.quantity, productId: item.productId };", "    return { key: item.productId ?? item.id, label: item.name, quantity: item.quantity, productId: item.productId };"],
    ['unit', 'units not compared (the quantity always used)', BASKET, 'if (productUnit !== undefined && !sameUnit(item.unit, productUnit)) {', 'if (false) {'],
    ['unit', 'a mismatch priced at the item quantity (flagged but not one package)', BASKET, "      return { key: item.id, label: item.name, quantity: 1, productId: item.productId };", "      return { key: item.id, label: item.name, quantity: item.quantity, productId: item.productId };"],
    ['unit', 'units compared as typed (no canonical spelling)', BASKET, '  return normalizeUnit(unit) ?? unit.trim().toLowerCase();', '  return unit;'],
    ['unit', 'the flag without the product unit', BASKET, 'mismatches.set(item.id, { quantity: item.quantity, unit: item.unit, productUnit });', "mismatches.set(item.id, { quantity: item.quantity, unit: item.unit, productUnit: '' });"],
    ['api', 'the flag not put on the rows', SERVICE, 'unitMismatch: basket.mismatches.get(row.key) ?? null', 'unitMismatch: null'],
    ['api', 'the units of another product', CATALOG, '    units.set(row.product_id, row.unit);', "    units.set(row.product_id, 'each');"],
    ['api', 'an empty list refused', BASKET, '  const { lines, mismatches } = basketLines(list.items, units);', "  if (list.items.length === 0) throw new Error('empty list');\n  const { lines, mismatches } = basketLines(list.items, units);"],
    // Access and order of checks
    ['api', 'the query checked before the list (400 on someone else\'s list)', ROUTE, '      if (!(await findVisibleList(pool, user.id, id))) throw notFound(LIST_NOT_FOUND);\n      throw query.error;', '      throw query.error;'],
    ['api', 'any list compared (no visibility check)', BASKET, '  const list = await getVisibleList(db, userId, listId);', "  const { rows: [row] } = await db.query('SELECT owner_id FROM shopping_lists WHERE id = $1', [listId]);\n  const list = row ? await getVisibleList(db, row.owner_id, listId) : null;"],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern "server/src/services/__tests__/(basket|comparison).test.ts"',
    api: 'npx jest --selectProjects api --runInBand --testPathPattern server/tests/comparison.test.ts',
  },
);
