/**
 * The deliberate-bug check for GET /api/deals and generateDealNotifications (D-208 to D-214): each bug
 * must make server/tests/deals.test.ts (api) or server/src/services/__tests__/notifications.test.ts (unit) fail.
 *
 *   node tests/manual/deals-mutations.mjs                 # needs Postgres and TEST_DATABASE_URL; about 4 minutes
 *   node tests/manual/deals-mutations.mjs --only unit
 */
import { runMutations } from './mutation-runner.mjs';

const DEALS = 'server/src/services/deals.ts';
const NOTIFY = 'server/src/services/notifications.ts';

runMutations(
  [
    // Which deals (the pure core)
    ['unit', 'the chain preferences ignored', DEALS, '  const stores = filterStores([...inputs.stores], inputs.preferences);', '  const stores = [...inputs.stores];'],
    ['unit', 'a fixed threshold of 10', DEALS, 'detectDeals(points, inputs.preferences.dealThresholdPct)', 'detectDeals(points, 10)'],
    ['unit', 'every product, not only the lists\' ones', DEALS, '(point) => products.has(point.productId) && storeNames.has(point.storeId)', '(point) => storeNames.has(point.storeId)'],
    ['unit', 'the chain name instead of the store name', DEALS, '  const storeNames = new Map(stores.map((store) => [store.id, store.name]));', '  const storeNames = new Map(stores.map((store) => [store.id, store.chainName]));'],
    ['unit', 'worst first', DEALS, '  return detectDeals(points, inputs.preferences.dealThresholdPct)\n', '  return detectDeals(points, inputs.preferences.dealThresholdPct).reverse()\n'],
    // The title and body
    ['unit', 'N not rounded', NOTIFY, '  return `${productName} is ${roundTo(dropPct, 0)}% cheaper at ${chainName}`;', '  return `${productName} is ${dropPct}% cheaper at ${chainName}`;'],
    ['unit', 'N rounded down', NOTIFY, '  return `${productName} is ${roundTo(dropPct, 0)}% cheaper at ${chainName}`;', '  return `${productName} is ${Math.floor(dropPct)}% cheaper at ${chainName}`;'],
    ['unit', 'prices without the $ format', NOTIFY, 'Was ${formatMoney(deal.oldPrice)}, now ${formatMoney(deal.newPrice)}', 'Was ${deal.oldPrice}, now ${deal.newPrice}'],
    ['api', 'the title names the store, not the chain', NOTIFY, "title: dealTitle(deal.productName, deal.dropPct, chainNames.get(deal.storeId) ?? ''),", 'title: dealTitle(deal.productName, deal.dropPct, deal.storeName),'],
    // Whose lists
    ['api', 'only the lists the user owns (no sharing)', DEALS, "      WHERE ${visibleListCondition('l', '$1')}`,", '      WHERE l.owner_id = $1`,'],
    ['api', 'every list of every user', DEALS, "      WHERE ${visibleListCondition('l', '$1')}`,", '      WHERE $1::uuid IS NOT NULL`,'],
    ['api', 'the regular price compared instead of the price paid', DEALS, '    price: Number(row.price),', '    price: Number(row.regular_price),'],
    // Who is notified
    ['api', 'everyone, even with notifications off', NOTIFY, '      WHERE p.user_id IS NULL OR p.notify_deals', '      WHERE true'],
    ['api', 'users without saved preferences left out', NOTIFY, '      WHERE p.user_id IS NULL OR p.notify_deals', '      WHERE p.notify_deals'],
    ['api', 'the generation ignores sharing', NOTIFY, "       JOIN shopping_lists l ON ${visibleListCondition('l', 'u.id')}", '       JOIN shopping_lists l ON l.owner_id = u.id'],
    ['api', 'everyone gets the default threshold', NOTIFY, "preferences: row.has_preferences ? toPreferences(row) : defaultPreferences() }", 'preferences: defaultPreferences() }'],
    // Running again
    ['api', 'no ON CONFLICT (a second run fails)', NOTIFY, '       ON CONFLICT (user_id, type, product_id, store_id, effective_date) DO NOTHING`,', '`,'],
    ['api', 'the deals counted, not the rows inserted', NOTIFY, '  return inserted;\n}', '  return rows.length;\n}'],
    ['api', 'the feed date not stored (one notification per product and store, ever)', NOTIFY, 'batch.map((r) => r.date),', "batch.map(() => '2000-01-01'),"],
    ['api', 'one INSERT per notification', NOTIFY, 'export const INSERT_BATCH = 1000;', 'export const INSERT_BATCH = 1;'],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern server/src/services/__tests__/notifications.test.ts',
    api: 'npx jest --selectProjects api --runInBand --testPathPattern server/tests/deals.test.ts',
  },
);
