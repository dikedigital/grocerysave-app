/**
 * GET /api/deals and generateDealNotifications(pool), against TEST_DATABASE_URL (TECH_SPEC 6.3 **Deals
 * and notifications**, 5.6; decisions D-208 to D-214), with the real catalog and the four weekly feeds.
 *
 * Asked: deals are the price drops on products matched in the lists the caller can see, with the
 * caller's deal threshold and chain preferences, product and store names, best first; the generation
 * inserts one notification per deal for every user who wants them, with the title
 * "<product> is <N>% cheaper at <chain>" and a body with the old and new price like $5.00 and $3.90,
 * is safe to run again, and returns how many it inserted. Shown: the demo user's deals, and the
 * generation run twice.
 *
 * After every test: nothing was answered 500 and Postgres refused no input.
 */
import type { Pool } from 'pg';
import request from 'supertest';
import type { DealView, UserPreferences } from '../../src/models';
import { createApp, listApiRoutes } from '../src/app';
import { DEMO_EMAIL, PARTNER_EMAIL, PARTY_SUPPLIES, WEEKLY_BASICS, seedCatalog, seedDemo } from '../src/db/seed';
import { syncPrices } from '../src/jobs/syncPrices';
import { createLogger, memorySink, silentLogger } from '../src/logger';
import { generateDealNotifications } from '../src/services/notifications';
import { signToken } from '../src/services/tokens';
import { count, resetDatabase, testPool } from './helpers/db';
import { testSecret } from '../../tests/fixtures/credentials';

jest.setTimeout(120000);

const SECRET = testSecret();

/** The demo user's deals on the seeded data (threshold 10, every chain), best first: worked out in M38.2. */
const DEMO_DEALS: Array<[string, string, number, number, boolean]> = [
  ['Chicken Breast 2 lb', 'Corner Co-op Mill Lane', 11.49, 9.13, true],
  ['Butter 1 lb', 'GreenLeaf Market Old Town', 4.79, 3.9, true],
  ['Salmon Fillet 1 lb', 'Harvest Foods Lakeside', 9.49, 7.9, true],
  ['Large Eggs dozen', 'FreshMart Beacon Street', 5.89, 4.99, true],
  ['Toilet Paper 12 rolls', 'Sunrise Market Harbor View', 10.49, 8.9, true],
  ['Whole Milk 1 gal', 'Sunrise Market Harbor View', 4.69, 4.01, true],
  ['Cheddar Cheese 1 lb', 'Budget Basket Southside', 9.29, 7.99, false],
  ['Pasta Sauce 24 oz', 'ValuGrocer Westgate', 4.99, 4.3, false],
  ['Bananas 1 lb', 'City Pantry Downtown', 5.79, 4.99, false],
];
/** Their notification titles (N = the drop rounded: 20.54 -> 21, 18.58 -> 19, ..., 14.50 -> 14). */
const DEMO_TITLES = [
  'Chicken Breast 2 lb is 21% cheaper at Corner Co-op',
  'Butter 1 lb is 19% cheaper at GreenLeaf Market',
  'Salmon Fillet 1 lb is 17% cheaper at Harvest Foods',
  'Large Eggs dozen is 15% cheaper at FreshMart',
  'Toilet Paper 12 rolls is 15% cheaper at Sunrise Market',
  'Whole Milk 1 gal is 14% cheaper at Sunrise Market',
  'Cheddar Cheese 1 lb is 14% cheaper at Budget Basket',
  'Pasta Sauce 24 oz is 14% cheaper at ValuGrocer',
  'Bananas 1 lb is 14% cheaper at City Pantry',
];

let pool: Pool;
let app: ReturnType<typeof createApp>;
const sink = memorySink();
const quiet = { logger: silentLogger };

beforeAll(async () => {
  pool = testPool();
  await resetDatabase(pool);
  await seedCatalog(pool, quiet);
  await syncPrices(pool, quiet);
  app = createApp(pool, { jwtSecret: SECRET, logger: createLogger({ level: 'debug', sinks: [sink], component: 'test.http' }) });
});
afterAll(async () => {
  await pool.end();
});
beforeEach(async () => {
  await pool.query('TRUNCATE users, households CASCADE'); // notifications go with the users
  sink.records.length = 0;
});
afterEach(() => {
  expect(sink.records.filter((r) => r.event === 'request_failed' || r.event === 'response_failed')).toEqual([]);
  expect(sink.records.filter((r) => r.event === 'database_input_rejected')).toEqual([]);
});

interface TestUser {
  id: string;
  auth: string;
}
async function makeUser(email: string): Promise<TestUser> {
  const { rows } = await pool.query<{ id: string }>("INSERT INTO users (email, password_hash) VALUES ($1, 'x') RETURNING id", [email]);
  return { id: rows[0].id, auth: `Bearer ${signToken(rows[0].id, SECRET)}` };
}
async function seededUsers(): Promise<{ demo: TestUser; partner: TestUser }> {
  await seedDemo(pool, quiet);
  const ids = Object.fromEntries((await pool.query<{ email: string; id: string }>('SELECT email, id FROM users')).rows.map((r) => [r.email, r.id]));
  const as = (email: string) => ({ id: ids[email], auth: `Bearer ${signToken(ids[email], SECRET)}` });
  return { demo: as(DEMO_EMAIL), partner: as(PARTNER_EMAIL) };
}
const deals = async (user: TestUser): Promise<DealView[]> => {
  const res = await request(app).get('/api/deals').set('Authorization', user.auth);
  expect(res.status).toBe(200);
  return res.body;
};
const summary = (list: DealView[]) => list.map((d) => [d.productName, d.storeName, d.oldPrice, d.newPrice, d.onSale]);
const setPreferences = async (user: TestUser, patch: Partial<UserPreferences>) =>
  expect((await request(app).put('/api/preferences').set('Authorization', user.auth).send(patch)).status).toBe(200);
const listWith = async (user: TestUser, names: string[], householdId: string | null = null) => {
  const list = (await request(app).post('/api/lists').set('Authorization', user.auth).send({ name: 'Mine', householdId })).body;
  await request(app).post(`/api/lists/${list.id}/items/bulk`).set('Authorization', user.auth).send({ items: names.map((name) => ({ name })) });
  return list.id as string;
};
const notificationsOf = async (userId: string) =>
  (await pool.query('SELECT type, title, body, product_id, store_id, effective_date, old_price, new_price, read_at FROM notifications WHERE user_id = $1 ORDER BY old_price DESC', [userId])).rows;

/**
 * The drops of at least `threshold` % between each store's two latest snapshots of the given products,
 * computed in SQL, independently of detectDeals: [product, store, old, new].
 */
async function dropsInSql(productIds: string[], threshold: number): Promise<string[]> {
  const { rows } = await pool.query(
    `WITH ranked AS (
       SELECT store_id, product_id, price, effective_date,
              row_number() OVER (PARTITION BY store_id, product_id ORDER BY effective_date DESC) AS n
         FROM price_history WHERE product_id = ANY($1::uuid[]))
     SELECT p.name AS product, s.name AS store, old.price AS old, new.price AS new
       FROM ranked new JOIN ranked old ON old.store_id = new.store_id AND old.product_id = new.product_id AND old.n = 2
       JOIN products p ON p.id = new.product_id JOIN stores s ON s.id = new.store_id
      WHERE new.n = 1 AND new.price < old.price AND (old.price - new.price) * 100 >= $2 * old.price`,
    [productIds, threshold],
  );
  return rows.map((r) => `${r.product} | ${r.store} | ${r.old} | ${r.new}`).sort();
}

describe('GET /api/deals: the demo user', () => {
  it('9 deals on the products of "Weekly basics" and "Party supplies", threshold 10 %, every chain, best first, with names', async () => {
    const { demo } = await seededUsers();
    const body = await deals(demo);
    expect(summary(body)).toEqual(DEMO_DEALS);
    expect(body.map((d) => d.dropPct)).toEqual([...body.map((d) => d.dropPct)].sort((a, b) => b - a));
    expect(Object.keys(body[0])).toEqual(['storeId', 'productId', 'date', 'oldPrice', 'newPrice', 'dropPct', 'onSale', 'productName', 'storeName']);
    expect(body.every((d) => d.date === '2026-11-09')).toBe(true);
    expect(body[0].dropPct).toBeCloseTo(((11.49 - 9.13) / 11.49) * 100, 9);
  });

  it('the same set as an independent SQL computation of the drops of at least 10 % (detectDeals not used)', async () => {
    const { demo } = await seededUsers();
    const { rows } = await pool.query(
      `SELECT DISTINCT li.product_id FROM list_items li JOIN shopping_lists l ON l.id = li.list_id JOIN users u ON u.id = l.owner_id WHERE u.email = $1 AND li.product_id IS NOT NULL`,
      [DEMO_EMAIL],
    );
    const expected = await dropsInSql(rows.map((r) => r.product_id), 10);
    expect(expected).toHaveLength(9);
    expect((await deals(demo)).map((d) => `${d.productName} | ${d.storeName} | ${d.oldPrice} | ${d.newPrice}`).sort()).toEqual(expected);
  });
});

describe('GET /api/deals: the caller\'s threshold, chain preferences and visible lists', () => {
  it('the threshold: 15 % keeps 5, 0 % keeps every drop, 100 % none', async () => {
    const { demo } = await seededUsers();
    await setPreferences(demo, { dealThresholdPct: 15 });
    expect((await deals(demo)).map((d) => d.productName)).toEqual(['Chicken Breast 2 lb', 'Butter 1 lb', 'Salmon Fillet 1 lb', 'Large Eggs dozen', 'Toilet Paper 12 rolls']);
    await setPreferences(demo, { dealThresholdPct: 0 });
    const all = await deals(demo);
    expect(all.length).toBeGreaterThan(9);
    expect(all.every((d) => d.newPrice < d.oldPrice)).toBe(true);
    await setPreferences(demo, { dealThresholdPct: 100 });
    expect(await deals(demo)).toEqual([]);
  });

  it('the chain preferences: Sunrise excluded drops its two deals; only Harvest leaves the salmon', async () => {
    const { demo } = await seededUsers();
    await setPreferences(demo, { excludedChains: ['sunrise'] });
    expect((await deals(demo)).map((d) => d.storeName)).not.toContain('Sunrise Market Harbor View');
    expect(await deals(demo)).toHaveLength(7);
    await setPreferences(demo, { excludedChains: [], includedChains: ['harvest'] });
    expect(summary(await deals(demo))).toEqual([['Salmon Fillet 1 lb', 'Harvest Foods Lakeside', 9.49, 7.9, true]]);
  });

  it('the lists the caller can see: the partner sees the shared "Party supplies" (no drop there), not "Weekly basics"', async () => {
    const { demo, partner } = await seededUsers();
    expect(await deals(partner)).toEqual([]);
    // A product with a deal added to the SHARED list reaches the partner; added to the private one, it does not.
    const lists = (await request(app).get('/api/lists').set('Authorization', demo.auth)).body as Array<{ id: string; name: string }>;
    await request(app).post(`/api/lists/${lists.find((l) => l.name === PARTY_SUPPLIES)!.id}/items`).set('Authorization', demo.auth).send({ name: 'butter' });
    expect(summary(await deals(partner))).toEqual([['Butter 1 lb', 'GreenLeaf Market Old Town', 4.79, 3.9, true]]);
    await request(app).post(`/api/lists/${lists.find((l) => l.name === WEEKLY_BASICS)!.id}/items`).set('Authorization', demo.auth).send({ name: 'toilet paper' });
    expect((await deals(partner)).map((d) => d.productName)).toEqual(['Butter 1 lb']);
  });

  it('a user without lists, or with unmatched items only, has no deals; a product counts once, completed items too', async () => {
    const ana = await makeUser('ana@example.com');
    expect(await deals(ana)).toEqual([]);
    await listWith(ana, ['Birthday candles']);
    expect(await deals(ana)).toEqual([]);
    const listId = await listWith(ana, ['milk', 'whole milk', 'butter']);
    const list = (await request(app).get(`/api/lists/${listId}`).set('Authorization', ana.auth)).body;
    await request(app).patch(`/api/lists/${listId}/items/${list.items[2].id}`).set('Authorization', ana.auth).send({ completed: true });
    expect((await deals(ana)).map((d) => d.productName)).toEqual(['Butter 1 lb', 'Whole Milk 1 gal']);
  });

  it('a new, lower price in a later snapshot is a new deal against the week before', async () => {
    const ana = await makeUser('ana@example.com');
    await listWith(ana, ['bananas']);
    const { rows: [ids] } = await pool.query("SELECT s.id AS store_id, p.id AS product_id FROM stores s, products p WHERE s.chain_id = 'freshmart' AND p.sku = 'GS-011'");
    await pool.query("INSERT INTO price_history (store_id, product_id, price, regular_price, effective_date) VALUES ($1, $2, 0.79, 1.09, '2026-11-16')", [ids.store_id, ids.product_id]);
    try {
      expect(summary(await deals(ana))).toContainEqual(['Bananas 1 lb', 'FreshMart Beacon Street', 1.09, 0.79, false]);
    } finally {
      await pool.query("DELETE FROM price_history WHERE effective_date = '2026-11-16'");
    }
  });

  it('needs a token; 6 SQL statements whatever the lists (the user, the products, the preferences, the stores, the prices, the feed dates)', async () => {
    expect(listApiRoutes(app).find((r) => r.path === '/api/deals')).toEqual({ method: 'GET', path: '/api/deals', access: 'signed-in' });
    expect((await request(app).get('/api/deals')).status).toBe(401);
    const { demo } = await seededUsers();
    const spy = jest.spyOn(pool, 'query');
    try {
      await deals(demo);
      expect(spy.mock.calls.length).toBe(6); // 5 before the stale-deal rule (D-215) added the stores' feed dates
    } finally {
      spy.mockRestore();
    }
  });
});

describe('generateDealNotifications(pool)', () => {
  it('the demo user: 9 notifications, one per deal, titles and bodies as specified; a second run inserts 0', async () => {
    const { demo, partner } = await seededUsers();
    expect(await generateDealNotifications(pool, quiet)).toBe(9);
    const rows = await notificationsOf(demo.id); // ordered by old price, highest first
    expect(rows.map((r) => r.title).sort()).toEqual([...DEMO_TITLES].sort());
    expect(rows[0]).toEqual({
      type: 'deal', title: 'Chicken Breast 2 lb is 21% cheaper at Corner Co-op',
      body: 'Was $11.49, now $9.13 at Corner Co-op Mill Lane (on sale), in the prices of 2026-11-09.',
      product_id: expect.any(String), store_id: expect.any(String), effective_date: '2026-11-09', old_price: 11.49, new_price: 9.13, read_at: null,
    });
    // Every notification is one of the demo user's deals, with the same product, store and prices.
    const shown = (await deals(demo)).map((d) => `${d.productId}|${d.storeId}|${d.oldPrice}|${d.newPrice}`).sort();
    expect(rows.map((r) => `${r.product_id}|${r.store_id}|${r.old_price}|${r.new_price}`).sort()).toEqual(shown);
    expect(await notificationsOf(partner.id)).toEqual([]);

    // Again, with the same prices: nothing new, nothing changed.
    const before = (await pool.query('SELECT * FROM notifications ORDER BY id')).rows;
    expect(await generateDealNotifications(pool, quiet)).toBe(0);
    expect((await pool.query('SELECT * FROM notifications ORDER BY id')).rows).toEqual(before);
  });

  it('a read notification is not sent again', async () => {
    const { demo } = await seededUsers();
    await generateDealNotifications(pool, quiet);
    await pool.query('UPDATE notifications SET read_at = now() WHERE user_id = $1', [demo.id]);
    expect(await generateDealNotifications(pool, quiet)).toBe(0);
    expect(await count(pool, 'notifications')).toBe(9);
  });

  it('only users who want them: notifications off means none; turned on later, they come on the next run', async () => {
    const { demo } = await seededUsers();
    await setPreferences(demo, { notifyDeals: false });
    expect(await generateDealNotifications(pool, quiet)).toBe(0);
    await setPreferences(demo, { notifyDeals: true });
    expect(await generateDealNotifications(pool, quiet)).toBe(9);
  });

  it('a user who never saved preferences wants them (the default is on) and gets the default threshold, 10 %', async () => {
    const ana = await makeUser('ana@example.com');
    await listWith(ana, ['butter', 'milk', 'bananas']);
    expect(await count(pool, 'user_preferences')).toBe(0);
    expect(await generateDealNotifications(pool, quiet)).toBe(3); // butter at GreenLeaf, milk at Sunrise, bananas at City Pantry
    expect((await notificationsOf(ana.id)).map((r) => r.title)).toEqual([
      'Bananas 1 lb is 14% cheaper at City Pantry', // old price 5.79
      'Butter 1 lb is 19% cheaper at GreenLeaf Market', // 4.79
      'Whole Milk 1 gal is 14% cheaper at Sunrise Market', // 4.69
    ]);
  });

  it('each user gets their own deals: their lists, threshold and chains', async () => {
    const ana = await makeUser('ana@example.com');
    const bo = await makeUser('bo@example.com');
    await listWith(ana, ['butter', 'milk']);
    await listWith(bo, ['butter', 'milk']);
    await setPreferences(bo, { excludedChains: ['greenleaf'], dealThresholdPct: 12 });
    await generateDealNotifications(pool, quiet);
    const titles = async (u: TestUser) => (await notificationsOf(u.id)).map((r) => r.title);
    expect(await titles(ana)).toEqual(['Butter 1 lb is 19% cheaper at GreenLeaf Market', 'Whole Milk 1 gal is 14% cheaper at Sunrise Market']);
    expect(await titles(bo)).toEqual(['Whole Milk 1 gal is 14% cheaper at Sunrise Market']);
  });

  it('a household member is notified about the products of the shared list', async () => {
    const { demo, partner } = await seededUsers();
    const lists = (await request(app).get('/api/lists').set('Authorization', demo.auth)).body as Array<{ id: string; name: string }>;
    await request(app).post(`/api/lists/${lists.find((l) => l.name === PARTY_SUPPLIES)!.id}/items`).set('Authorization', demo.auth).send({ name: 'butter' });
    expect(await generateDealNotifications(pool, quiet)).toBe(10); // 9 for the demo user (butter was already his), 1 for the partner
    expect((await notificationsOf(partner.id)).map((r) => r.title)).toEqual(['Butter 1 lb is 19% cheaper at GreenLeaf Market']);
  });

  it('a new drop in a later snapshot is a new notification; the earlier ones stay', async () => {
    const ana = await makeUser('ana@example.com');
    await listWith(ana, ['butter']);
    expect(await generateDealNotifications(pool, quiet)).toBe(1);
    const { rows: [ids] } = await pool.query("SELECT s.id AS store_id, p.id AS product_id FROM stores s, products p WHERE s.chain_id = 'greenleaf' AND p.sku = 'GS-008'");
    await pool.query("INSERT INTO price_history (store_id, product_id, price, regular_price, on_sale, effective_date) VALUES ($1, $2, 3.00, 4.79, true, '2026-11-16')", [ids.store_id, ids.product_id]);
    try {
      expect(await generateDealNotifications(pool, quiet)).toBe(1);
      // notificationsOf orders by old price, highest first.
      expect((await notificationsOf(ana.id)).map((r) => [r.title, r.effective_date])).toEqual([
        ['Butter 1 lb is 19% cheaper at GreenLeaf Market', '2026-11-09'], // 4.79 -> 3.90, kept
        ['Butter 1 lb is 23% cheaper at GreenLeaf Market', '2026-11-16'], // 3.90 -> 3.00, new
      ]);
    } finally {
      await pool.query("DELETE FROM price_history WHERE effective_date = '2026-11-16'");
    }
  });

  it('two runs at the same moment: 9 inserted in all, 9 rows', async () => {
    await seededUsers();
    const [a, b] = await Promise.all([generateDealNotifications(pool, quiet), generateDealNotifications(pool, quiet)]);
    expect([a + b, await count(pool, 'notifications')]).toEqual([9, 9]);
  });

  it('no users, no lists, no deals: 0, and it still works', async () => {
    expect(await generateDealNotifications(pool, quiet)).toBe(0);
    await makeUser('ana@example.com');
    expect(await generateDealNotifications(pool, quiet)).toBe(0);
  });

  it('a fixed number of SQL statements for 50 users (users, products, names, stores, prices, feed dates, one INSERT); logged with counts', async () => {
    for (let i = 0; i < 50; i += 1) await listWith(await makeUser(`u${i}@example.com`), ['butter', 'milk']);
    const records = memorySink();
    const spy = jest.spyOn(pool, 'query');
    let inserted = 0;
    try {
      inserted = await generateDealNotifications(pool, { logger: createLogger({ level: 'info', sinks: [records] }) });
      expect(spy.mock.calls.length).toBe(7); // 6 before D-215
    } finally {
      spy.mockRestore();
    }
    expect(inserted).toBe(100);
    expect(records.records).toEqual([expect.objectContaining({ event: 'deal_notifications_generated', users: 50, deals: 100, inserted: 100, alreadyNotified: 0 })]);
  });
});
