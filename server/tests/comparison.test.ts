/**
 * `GET /api/lists/:id/comparison` through HTTP against TEST_DATABASE_URL (TECH_SPEC 6.3, 5.3, 9;
 * decisions D-168 to D-174), with the real catalog and the real weekly feeds (4 snapshots, the latest
 * 2026-11-09 reproducing the spreadsheet, TECH_SPEC 9).
 *
 * The three proofs asked for:
 *   1. the golden list reproduces the spreadsheet (`golden list`);
 *   2. the latest snapshot is used, not an older one (`the latest snapshot`);
 *   3. an empty list gives zeros, not an error (`empty`).
 *
 * After every test: nothing was answered 500 and Postgres refused no input.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Pool } from 'pg';
import request from 'supertest';
import type { ComparisonResponse, ShoppingList, StoreTotal, UserPreferences } from '../../src/models';
import { roundTo } from '../../src/utils/money';
import { GOLDEN_CHAINS, GOLDEN_EXPECTED, GOLDEN_PRODUCTS } from '../../tests/fixtures/spreadsheet';
import { createApp, listApiRoutes } from '../src/app';
import { config } from '../src/config';
import { DEMO_EMAIL, WEEKLY_BASICS, seedCatalog, seedDemo } from '../src/db/seed';
import { syncPrices } from '../src/jobs/syncPrices';
import { createLogger, memorySink, silentLogger } from '../src/logger';
import { signToken } from '../src/services/tokens';
import { resetDatabase, testPool } from './helpers/db';
import { testSecret } from '../../tests/fixtures/credentials';

jest.setTimeout(120000);

const SECRET = testSecret();
const NOBODYS_LIST = '3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69';
/** Chain ids ordered by chain name (Budget Basket, City Pantry, ...), the store order of D-168. */
const CHAINS_BY_NAME = ['budgetbasket', 'citypantry', 'cornercoop', 'freshmart', 'greenleaf', 'harvest', 'sunrise', 'valugrocer'];
/** The golden basket's store totals on the 2026-11-02 snapshot (SQL sums over price_history, M32.2). */
const TOTALS_2026_11_02: Record<string, number> = {
  budgetbasket: 152.03, citypantry: 143.41, cornercoop: 149.01, freshmart: 138.11,
  greenleaf: 142.65, harvest: 157.42, sunrise: 137.56, valugrocer: 145.13,
};

let pool: Pool;
let app: ReturnType<typeof createApp>;
const sink = memorySink();

beforeAll(async () => {
  pool = testPool();
  await resetDatabase(pool);
  await seedCatalog(pool, { logger: silentLogger });
  await syncPrices(pool, { logger: silentLogger }); // all four weekly snapshots of data/mock-api
  app = createApp(pool, { jwtSecret: SECRET, logger: createLogger({ level: 'debug', sinks: [sink], component: 'test.http' }) });
});
afterAll(async () => {
  await pool.end();
});
beforeEach(async () => {
  await pool.query('TRUNCATE users, households CASCADE');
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

const compare = (user: TestUser, listId: string, query = '') => request(app).get(`/api/lists/${listId}/comparison${query}`).set('Authorization', user.auth);

async function createList(user: TestUser, name: string, items: Array<{ name: string; quantity?: number; unit?: string }> = []): Promise<ShoppingList> {
  const created = await request(app).post('/api/lists').set('Authorization', user.auth).send({ name });
  expect(created.status).toBe(201);
  if (items.length > 0) {
    const added = await request(app).post(`/api/lists/${created.body.id}/items/bulk`).set('Authorization', user.auth).send({ items });
    expect(added.status).toBe(201);
  }
  return (await request(app).get(`/api/lists/${created.body.id}`).set('Authorization', user.auth)).body as ShoppingList;
}

/** The 16 spreadsheet products by their catalog names, one of each, in spreadsheet order. */
const goldenList = (user: TestUser) => createList(user, 'Golden basket', GOLDEN_PRODUCTS.map((product) => ({ name: product.name })));

async function setPreferences(user: TestUser, patch: Partial<UserPreferences>) {
  const res = await request(app).put('/api/preferences').set('Authorization', user.auth).send(patch);
  expect(res.status).toBe(200);
}

/** 200 and the body. */
async function comparisonOf(user: TestUser, listId: string, query = ''): Promise<ComparisonResponse> {
  const res = await compare(user, listId, query);
  expect(res.status).toBe(200);
  return res.body as ComparisonResponse;
}

const storeIdOf = (body: ComparisonResponse, chainId: string): string => {
  const store = body.stores.find((s) => s.chainId === chainId);
  if (!store) throw new Error(`no store of ${chainId} in the comparison`);
  return store.id;
};
const totalOf = (body: ComparisonResponse, chainId: string): StoreTotal => {
  const total = body.result.storeTotals.find((t) => t.storeId === storeIdOf(body, chainId));
  if (!total) throw new Error(`no store total for ${chainId}`);
  return total;
};
const totalsByChain = (body: ComparisonResponse) => Object.fromEntries(body.stores.map((s) => [s.chainId, totalOf(body, s.chainId).total]));
const cents = (amount: number) => Math.round(amount * 100);

/** Every figure of the spreadsheet (TECH_SPEC 9, tests/fixtures/spreadsheet.ts), checked on a response. */
function expectSpreadsheet(body: ComparisonResponse) {
  expect(body.stores.map((s) => s.chainId)).toEqual(CHAINS_BY_NAME);
  expect(body.result.storeIds).toEqual(body.stores.map((s) => s.id));

  // "Total cost", "Comp optimal" and "Comp lower", per supermarket: exact cents, percentages to 2 decimals.
  GOLDEN_CHAINS.forEach((chain, i) => {
    const total = totalOf(body, chain.id);
    expect([chain.id, total.total, total.vsOptimal, roundTo(total.vsOptimalPct, 2), total.vsCheapestStore, roundTo(total.vsCheapestStorePct, 2), total.complete, total.missingKeys]).toEqual([
      chain.id, GOLDEN_EXPECTED.storeTotals[i], GOLDEN_EXPECTED.vsOptimal[i], GOLDEN_EXPECTED.vsOptimalPct[i],
      GOLDEN_EXPECTED.vsCheapestStore[i], GOLDEN_EXPECTED.vsCheapestStorePct[i], true, [],
    ]);
  });

  // The totals row: Average, High, Low (optimal split), savings and savings %.
  const { summary } = body.result;
  expect(summary.optimalTotal).toBe(GOLDEN_EXPECTED.optimalTotal); // 115.56
  expect(summary.highTotal).toBe(GOLDEN_EXPECTED.highTotal); // 182.79
  expect(summary.averageTotal).toBeCloseTo(144.0925, 9); // unrounded (TECH_SPEC 9)
  expect(roundTo(summary.averageTotal, 2)).toBe(GOLDEN_EXPECTED.averageTotal); // 144.09
  expect(roundTo(summary.savings, 2)).toBe(GOLDEN_EXPECTED.savings); // 28.53
  expect(roundTo(summary.savingsPct, 2)).toBe(GOLDEN_EXPECTED.savingsPct); // 19.80
  expect(summary.cheapestStoreId).toBe(storeIdOf(body, GOLDEN_EXPECTED.cheapestChainId)); // sunrise, 134.61
  expect(summary.unpricedKeys).toEqual([]);

  // Every one of the 16 x 8 cells, and each row's Average / High / Low / savings / %.
  expect(body.result.rows).toHaveLength(GOLDEN_PRODUCTS.length);
  body.result.rows.forEach((row, p) => {
    const product = GOLDEN_PRODUCTS[p];
    const expected = GOLDEN_EXPECTED.rows[p];
    const cells = GOLDEN_CHAINS.map((chain) => [row.unitPrices[storeIdOf(body, chain.id)], row.lineTotals[storeIdOf(body, chain.id)]]);
    expect([product.sku, cells]).toEqual([product.sku, product.prices.map((price) => [price, price])]);
    expect([product.sku, roundTo(row.average ?? NaN, 2), row.high, row.low, roundTo(row.savings, 2), roundTo(row.savingsPct, 2)]).toEqual([
      product.sku, expected.average, expected.high, expected.low, expected.savings, expected.savingsPct,
    ]);
  });
}

describe('the golden list reproduces the spreadsheet (TECH_SPEC 9)', () => {
  it('a list of the 16 spreadsheet products, one of each: every total, percentage, row and cell', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await goldenList(ana);
    const { rows: products } = await pool.query<{ id: string; sku: string }>("SELECT id, sku FROM products WHERE sku BETWEEN 'GS-001' AND 'GS-016' ORDER BY sku");
    expect(list.items.map((item) => item.productId)).toEqual(products.map((p) => p.id)); // each name matched its product

    const body = await comparisonOf(ana, list.id);
    expectSpreadsheet(body);
    expect(totalOf(body, 'sunrise').total).toBe(134.61);
    // One row per item, in list order: key = item id, label = item name, the item's quantity and product.
    expect(body.result.rows.map(({ key, label, quantity, productId }) => ({ key, label, quantity, productId }))).toEqual(
      list.items.map((item) => ({ key: item.id, label: item.name, quantity: 1, productId: item.productId })),
    );
  });

  it('the seeded demo list "Weekly basics" (short names such as "Milk") gives the same figures', async () => {
    await seedDemo(pool, { logger: silentLogger });
    const { rows } = await pool.query<{ id: string }>('SELECT id FROM users WHERE email = $1', [DEMO_EMAIL]);
    const demo = { id: rows[0].id, auth: `Bearer ${signToken(rows[0].id, SECRET)}` };
    const lists = (await request(app).get('/api/lists').set('Authorization', demo.auth)).body as ShoppingList[];
    const weekly = lists.find((l) => l.name === WEEKLY_BASICS)!;
    const body = await comparisonOf(demo, weekly.id);
    expectSpreadsheet(body);
    expect(body.result.rows[0].label).toBe('Milk');
  });

  it('the answer carries the list exactly as GET /lists/:id shows it, and the stores as Store objects', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await goldenList(ana);
    const body = await comparisonOf(ana, list.id);
    expect(body.list).toEqual((await request(app).get(`/api/lists/${list.id}`).set('Authorization', ana.auth)).body);
    expect(Object.keys(body)).toEqual(['list', 'stores', 'result']);
    expect(body.stores.find((s) => s.chainId === 'freshmart')).toEqual({
      id: expect.any(String), chainId: 'freshmart', chainName: 'FreshMart', name: 'FreshMart Beacon Street',
      address: '1200 Beacon Street', city: 'Port Marlowe', location: { lat: 29.2105, lng: -81.0312 },
    });
  });
});

describe('the latest snapshot, not an older one', () => {
  it('every one of the 128 prices is the 2026-11-09 row of price_history; the older snapshots would give other totals', async () => {
    const ana = await makeUser('ana@example.com');
    const body = await comparisonOf(ana, (await goldenList(ana)).id);
    const { rows } = await pool.query<{ store_id: string; product_id: string; effective_date: string; price: number }>(
      `SELECT ph.store_id, ph.product_id, ph.effective_date, ph.price FROM price_history ph JOIN products p ON p.id = ph.product_id
        WHERE p.sku BETWEEN 'GS-001' AND 'GS-016'`,
    );
    // Four snapshots are stored for every golden product at every store (so there is an older one to pick by mistake).
    expect([...new Set(rows.map((r) => r.effective_date))].sort()).toEqual(['2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09']);
    expect(rows).toHaveLength(16 * 8 * 4);
    const at = (date: string) => new Map(rows.filter((r) => r.effective_date === date).map((r) => [`${r.product_id}|${r.store_id}`, r.price]));
    const latest = at('2026-11-09');
    const cells = body.result.rows.flatMap((row) => body.result.storeIds.map((storeId) => [`${row.productId}|${storeId}`, row.unitPrices[storeId]] as const));
    expect(cells).toHaveLength(128);
    expect(cells.filter(([cell, price]) => latest.get(cell) !== price)).toEqual([]);
    // Each older snapshot differs from the latest at every store: picking one would change every total.
    for (const date of ['2026-10-19', '2026-10-26', '2026-11-02']) {
      const older = at(date);
      for (const storeId of body.result.storeIds) {
        const olderTotal = body.result.rows.reduce((sum, row) => sum + cents(older.get(`${row.productId}|${storeId}`) ?? NaN), 0);
        expect([date, storeId, olderTotal === cents(body.result.storeTotals.find((t) => t.storeId === storeId)!.total)]).toEqual([date, storeId, false]);
      }
    }
  });

  it('week by week: with the feeds up to 2026-11-02 it shows that week; when the 2026-11-09 feed arrives, the spreadsheet', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await goldenList(ana);
    const weeks = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-weeks-'));
    try {
      for (const chain of fs.readdirSync(path.join(config.dataDir, 'mock-api'))) {
        fs.mkdirSync(path.join(weeks, 'mock-api', chain), { recursive: true });
        for (const file of ['2026-10-19.csv', '2026-10-26.csv', '2026-11-02.csv']) {
          fs.copyFileSync(path.join(config.dataDir, 'mock-api', chain, file), path.join(weeks, 'mock-api', chain, file));
        }
      }
      await pool.query('TRUNCATE price_history');
      await syncPrices(pool, { dataDir: weeks, logger: silentLogger });
      const before = await comparisonOf(ana, list.id);
      expect(totalsByChain(before)).toEqual(TOTALS_2026_11_02);
      expect(before.result.summary.cheapestStoreId).toBe(storeIdOf(before, 'sunrise')); // 137.56 that week
    } finally {
      fs.rmSync(weeks, { recursive: true, force: true });
      await syncPrices(pool, { logger: silentLogger }); // the 2026-11-09 feed arrives (and the state is restored)
    }
    expectSpreadsheet(await comparisonOf(ana, list.id));
  });

  it('a later snapshot wins at once; a row with an older date written afterwards does not', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await goldenList(ana);
    const ids = async (chainId: string, sku: string) =>
      (await pool.query<{ store_id: string; product_id: string }>(
        'SELECT s.id AS store_id, p.id AS product_id FROM stores s, products p WHERE s.chain_id = $1 AND p.sku = $2', [chainId, sku],
      )).rows[0];
    const freshmartMilk = await ids('freshmart', 'GS-001');
    const sunriseMilk = await ids('sunrise', 'GS-001');
    try {
      await pool.query("INSERT INTO price_history (store_id, product_id, price, regular_price, effective_date) VALUES ($1, $2, 2.50, 3.20, '2026-11-16')", [freshmartMilk.store_id, freshmartMilk.product_id]);
      await pool.query("INSERT INTO price_history (store_id, product_id, price, regular_price, effective_date) VALUES ($1, $2, 0.01, 0.01, '2026-01-01')", [sunriseMilk.store_id, sunriseMilk.product_id]);
      const body = await comparisonOf(ana, list.id);
      const milk = body.result.rows[0];
      expect([milk.unitPrices[freshmartMilk.store_id], milk.unitPrices[sunriseMilk.store_id]]).toEqual([2.5, 4.01]);
      expect([totalOf(body, 'freshmart').total, totalOf(body, 'sunrise').total]).toEqual([134.81, 134.61]); // 135.51 - 3.20 + 2.50
    } finally {
      await pool.query("DELETE FROM price_history WHERE effective_date IN ('2026-11-16', '2026-01-01')");
    }
    expectSpreadsheet(await comparisonOf(ana, list.id));
  });

  it('a product missing from a store\'s latest feed keeps its last known price (current_prices is per store and product, D-170)', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await goldenList(ana);
    const { rows: [gone] } = await pool.query(
      `DELETE FROM price_history ph USING stores s, products p
        WHERE s.id = ph.store_id AND p.id = ph.product_id AND s.chain_id = 'harvest' AND p.sku = 'GS-011' AND ph.effective_date = '2026-11-09'
        RETURNING ph.store_id, ph.product_id, ph.price, ph.regular_price, ph.on_sale, ph.effective_date`,
    );
    try {
      const body = await comparisonOf(ana, list.id);
      const bananas = body.result.rows[10];
      expect(bananas.unitPrices[storeIdOf(body, 'harvest')]).toBe(2.92); // the 2026-11-02 price (292 cents), not 2.90
      expect(totalOf(body, 'harvest')).toMatchObject({ total: 154.53, complete: true }); // 154.51 - 2.90 + 2.92
    } finally {
      await pool.query(
        'INSERT INTO price_history (store_id, product_id, price, regular_price, on_sale, effective_date) VALUES ($1, $2, $3, $4, $5, $6)',
        [gone.store_id, gone.product_id, gone.price, gone.regular_price, gone.on_sale, gone.effective_date],
      );
    }
  });

  it('a store with no price at all for a product: that cell is null and the store is incomplete, left out of average and cheapest', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await goldenList(ana);
    const { rows: gone } = await pool.query(
      `DELETE FROM price_history ph USING stores s, products p
        WHERE s.id = ph.store_id AND p.id = ph.product_id AND s.chain_id = 'harvest' AND p.sku = 'GS-011'
        RETURNING ph.store_id, ph.product_id, ph.price, ph.regular_price, ph.on_sale, ph.effective_date`,
    );
    expect(gone).toHaveLength(4);
    try {
      const body = await comparisonOf(ana, list.id);
      const bananas = body.result.rows[10];
      expect(bananas.unitPrices[storeIdOf(body, 'harvest')]).toBeNull();
      expect(totalOf(body, 'harvest')).toEqual({
        storeId: storeIdOf(body, 'harvest'), total: 151.61, missingKeys: [bananas.key], complete: false,
        vsOptimal: 36.05, vsOptimalPct: expect.any(Number), vsCheapestStore: 0, vsCheapestStorePct: 0, // 154.51 - 2.90; D-14
      });
      // The average is over the 7 complete stores: (1152.74 - 154.51) / 7.
      expect(body.result.summary.averageTotal).toBeCloseTo((115274 - 15451) / 700, 9);
      expect(body.result.summary.cheapestStoreId).toBe(storeIdOf(body, 'sunrise'));
    } finally {
      for (const row of gone) {
        await pool.query(
          'INSERT INTO price_history (store_id, product_id, price, regular_price, on_sale, effective_date) VALUES ($1, $2, $3, $4, $5, $6)',
          [row.store_id, row.product_id, row.price, row.regular_price, row.on_sale, row.effective_date],
        );
      }
    }
  });
});

describe('an empty list gives zeros, not an error', () => {
  it('200: no rows; every store total 0 and complete; every summary figure 0; the first store counts as cheapest (D-24)', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await createList(ana, 'Empty');
    const res = await compare(ana, list.id);
    expect(res.status).toBe(200);
    const body = res.body as ComparisonResponse;
    expect(body.list).toMatchObject({ id: list.id, items: [] });
    expect(body.stores.map((s) => s.chainId)).toEqual(CHAINS_BY_NAME);
    expect(body.result.rows).toEqual([]);
    expect(body.result.storeTotals).toEqual(body.stores.map((s) => ({
      storeId: s.id, total: 0, missingKeys: [], complete: true, vsOptimal: 0, vsOptimalPct: 0, vsCheapestStore: 0, vsCheapestStorePct: 0,
    })));
    expect(body.result.summary).toEqual({
      averageTotal: 0, highTotal: 0, optimalTotal: 0, savings: 0, savingsPct: 0, cheapestStoreId: body.stores[0].id, unpricedKeys: [],
    });
  });

  it('an empty list with every chain excluded (no stores at all): 200, no columns, zeros, no cheapest store', async () => {
    const ana = await makeUser('ana@example.com');
    await setPreferences(ana, { excludedChains: CHAINS_BY_NAME });
    const body = await comparisonOf(ana, (await createList(ana, 'Empty')).id);
    expect(body.stores).toEqual([]);
    expect(body.result).toEqual({
      storeIds: [], rows: [], storeTotals: [],
      summary: { averageTotal: 0, highTotal: 0, optimalTotal: 0, savings: 0, savingsPct: 0, cheapestStoreId: null, unpricedKeys: [] },
    });
  });

  it('a list of items that match no product: a row of nulls each, all unpriced, zero totals', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await createList(ana, 'Party', [{ name: 'Birthday candles' }, { name: 'Paper hats' }]);
    expect(list.items.map((i) => i.productId)).toEqual([null, null]);
    const body = await comparisonOf(ana, list.id);
    expect(body.result.rows.map((r) => [r.label, Object.values(r.unitPrices).every((v) => v === null), r.average, r.savings])).toEqual([
      ['Birthday candles', true, null, 0], ['Paper hats', true, null, 0],
    ]);
    expect(body.result.summary).toMatchObject({ optimalTotal: 0, highTotal: 0, averageTotal: 0, unpricedKeys: list.items.map((i) => i.id) });
    expect(body.result.storeTotals.every((t) => t.total === 0 && t.complete)).toBe(true);
  });

  it('the same list with items can be emptied again and still compares', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await createList(ana, 'Short', [{ name: 'milk' }]);
    expect((await request(app).delete(`/api/lists/${list.id}/items/${list.items[0].id}`).set('Authorization', ana.auth)).status).toBe(204);
    expect((await comparisonOf(ana, list.id)).result.summary.optimalTotal).toBe(0);
  });
});

describe('stores: the caller\'s chain preferences, unless allStores=true', () => {
  it('stores are ordered by chain name, then store name (D-168); every chain is there by default', async () => {
    const ana = await makeUser('ana@example.com');
    const body = await comparisonOf(ana, (await createList(ana, 'x')).id);
    expect(body.stores.map((s) => s.chainName)).toEqual([
      'Budget Basket', 'City Pantry', 'Corner Co-op', 'FreshMart', 'GreenLeaf Market', 'Harvest Foods', 'Sunrise Market', 'ValuGrocer',
    ]);
  });

  it('by chain NAME, not chain id, then by store name (the seeded ids happen to sort like the names, so two stores are added)', async () => {
    const ana = await makeUser('ana@example.com');
    // Chain id "aaa-zeta" sorts first, its name "Zeta Foods" last; "FreshMart Airport" comes before "FreshMart Beacon Street".
    await pool.query("INSERT INTO chains (id, name, provider) VALUES ('aaa-zeta', 'Zeta Foods', 'standard')");
    await pool.query("INSERT INTO stores (chain_id, name, latitude, longitude) VALUES ('aaa-zeta', 'Zeta Central', 29.2, -81.05), ('freshmart', 'FreshMart Airport', 29.1, -81.1)");
    try {
      const body = await comparisonOf(ana, (await createList(ana, 'x')).id);
      expect(body.stores.map((s) => s.name)).toEqual([
        'Budget Basket Southside', 'City Pantry Downtown', 'Corner Co-op Mill Lane', 'FreshMart Airport', 'FreshMart Beacon Street',
        'GreenLeaf Market Old Town', 'Harvest Foods Lakeside', 'Sunrise Market Harbor View', 'ValuGrocer Westgate', 'Zeta Central',
      ]);
    } finally {
      await pool.query("DELETE FROM stores WHERE name = 'FreshMart Airport'");
      await pool.query("DELETE FROM chains WHERE id = 'aaa-zeta'");
    }
  });

  it('includedChains keeps only those chains, and every figure is over them only', async () => {
    const ana = await makeUser('ana@example.com');
    await setPreferences(ana, { includedChains: ['sunrise', 'freshmart'] });
    const body = await comparisonOf(ana, (await goldenList(ana)).id);
    expect(body.stores.map((s) => s.chainId)).toEqual(['freshmart', 'sunrise']);
    expect(body.result.storeIds).toEqual(body.stores.map((s) => s.id));
    expect(totalsByChain(body)).toEqual({ freshmart: 135.51, sunrise: 134.61 });
    expect(body.result.summary.averageTotal).toBeCloseTo(135.06, 9);
    const optimal = GOLDEN_PRODUCTS.reduce((sum, p) => sum + Math.min(cents(p.prices[0]), cents(p.prices[7])), 0) / 100; // freshmart, sunrise
    expect(body.result.summary.optimalTotal).toBe(optimal);
    expect(body.result.rows.every((row) => Object.keys(row.unitPrices).length === 2)).toBe(true);
  });

  it('excludedChains removes a chain: without sunrise the cheapest is freshmart, 135.51', async () => {
    const ana = await makeUser('ana@example.com');
    await setPreferences(ana, { excludedChains: ['sunrise'] });
    const body = await comparisonOf(ana, (await goldenList(ana)).id);
    expect(body.stores.map((s) => s.chainId)).toEqual(CHAINS_BY_NAME.filter((c) => c !== 'sunrise'));
    expect(body.result.summary.cheapestStoreId).toBe(storeIdOf(body, 'freshmart'));
    expect(totalOf(body, 'freshmart')).toMatchObject({ total: 135.51, vsCheapestStore: 0, vsCheapestStorePct: 0 });
    const optimal = GOLDEN_PRODUCTS.reduce((sum, p) => sum + Math.min(...p.prices.slice(0, 7).map(cents)), 0) / 100;
    expect(body.result.summary.optimalTotal).toBe(optimal);
  });

  it('a chain both included and excluded is excluded (TECH_SPEC 5.3)', async () => {
    const ana = await makeUser('ana@example.com');
    await setPreferences(ana, { includedChains: ['sunrise', 'harvest'], excludedChains: ['sunrise'] });
    const body = await comparisonOf(ana, (await createList(ana, 'x')).id);
    expect(body.stores.map((s) => s.chainId)).toEqual(['harvest']);
  });

  it('allStores=true ignores the preferences (all 8, the spreadsheet); allStores=false applies them', async () => {
    const ana = await makeUser('ana@example.com');
    await setPreferences(ana, { includedChains: ['harvest'], excludedChains: ['sunrise'] });
    const list = await goldenList(ana);
    expectSpreadsheet(await comparisonOf(ana, list.id, '?allStores=true'));
    expect((await comparisonOf(ana, list.id, '?allStores=false')).stores.map((s) => s.chainId)).toEqual(['harvest']);
    expect((await comparisonOf(ana, list.id)).stores.map((s) => s.chainId)).toEqual(['harvest']);
  });

  it('every chain excluded: no stores, every line unpriced, zeros', async () => {
    const ana = await makeUser('ana@example.com');
    await setPreferences(ana, { excludedChains: CHAINS_BY_NAME });
    const list = await goldenList(ana);
    const body = await comparisonOf(ana, list.id);
    expect([body.stores, body.result.storeIds, body.result.storeTotals]).toEqual([[], [], []]);
    expect(body.result.summary).toEqual({
      averageTotal: 0, highTotal: 0, optimalTotal: 0, savings: 0, savingsPct: 0, cheapestStoreId: null, unpricedKeys: list.items.map((i) => i.id),
    });
  });

  it('the caller\'s preferences count, not another user\'s', async () => {
    const ana = await makeUser('ana@example.com');
    const ben = await makeUser('ben@example.com');
    await setPreferences(ben, { includedChains: ['harvest'] });
    expect((await comparisonOf(ana, (await createList(ana, 'x')).id)).stores).toHaveLength(8);
  });
});

describe('basket lines (D-169, D-175)', () => {
  it('quantity multiplies the unit price; the line total is rounded to cents', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await createList(ana, 'Quantities', [{ name: 'milk', quantity: 2 }, { name: 'bananas', quantity: 1.5 }]);
    const body = await comparisonOf(ana, list.id);
    const [milk, bananas] = body.result.rows;
    expect([milk.quantity, milk.unitPrices[storeIdOf(body, 'freshmart')], milk.lineTotals[storeIdOf(body, 'freshmart')]]).toEqual([2, 3.2, 6.4]);
    expect([bananas.quantity, bananas.unitPrices[storeIdOf(body, 'freshmart')], bananas.lineTotals[storeIdOf(body, 'freshmart')]]).toEqual([1.5, 1.09, 1.64]); // 1.635
    expect(totalOf(body, 'freshmart').total).toBe(8.04);
  });

  it('another unit than the product\'s: priced as ONE package and the row flagged (D-169, product owner iteration 11)', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await createList(ana, 'Units', [{ name: 'milk', quantity: 500, unit: 'ml' }, { name: 'milk', quantity: 2, unit: 'l' }, { name: 'milk', quantity: 2 }]);
    expect(list.items.map((i) => [i.quantity, i.unit])).toEqual([[500, 'ml'], [2, 'l'], [2, 'gal']]);
    const body = await comparisonOf(ana, list.id);
    const rows = body.result.rows as Array<(typeof body.result.rows)[number] & { unitMismatch: unknown }>;
    // 500 ml and 2 l are one gallon each (3.20 at FreshMart), flagged; 2 gal is 2 gallons, not flagged.
    expect(rows.map((r) => [r.quantity, r.lineTotals[storeIdOf(body, 'freshmart')], r.unitMismatch])).toEqual([
      [1, 3.2, { quantity: 500, unit: 'ml', productUnit: 'gal' }],
      [1, 3.2, { quantity: 2, unit: 'l', productUnit: 'gal' }],
      [2, 6.4, null],
    ]);
    expect(totalOf(body, 'freshmart').total).toBe(12.8);
  });

  it('every row carries unitMismatch (null on the golden list: every item is in its product\'s unit)', async () => {
    const ana = await makeUser('ana@example.com');
    const body = await comparisonOf(ana, (await goldenList(ana)).id);
    expect(body.result.rows.map((r) => (r as { unitMismatch?: unknown }).unitMismatch)).toEqual(Array(16).fill(null));
  });

  it('completed items, repeated products and unmatched items each get their row, in list order', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await createList(ana, 'Mixed', [{ name: 'milk' }, { name: 'Birthday candles' }, { name: 'whole milk' }]);
    await request(app).patch(`/api/lists/${list.id}/items/${list.items[0].id}`).set('Authorization', ana.auth).send({ completed: true });
    const body = await comparisonOf(ana, list.id);
    expect(body.result.rows.map((r) => [r.key, r.label, r.low])).toEqual([
      [list.items[0].id, 'milk', 2.99], [list.items[1].id, 'Birthday candles', null], [list.items[2].id, 'whole milk', 2.99],
    ]);
    expect(body.result.summary.unpricedKeys).toEqual([list.items[1].id]);
    expect(body.result.summary.optimalTotal).toBe(5.98);
  });
});

describe('access, input and cost', () => {
  it('the route is declared and needs a token (D-117)', () => {
    expect(listApiRoutes(app).find((r) => r.path === '/api/lists/:id/comparison')).toEqual({ method: 'GET', path: '/api/lists/:id/comparison', access: 'signed-in' });
  });

  it('someone else\'s list, a list that does not exist and a malformed id are the same 404; an upper-case id is the same list', async () => {
    const ana = await makeUser('ana@example.com');
    const ben = await makeUser('ben@example.com');
    const list = await createList(ana, 'Ana only', [{ name: 'milk' }]);
    for (const id of [list.id, NOBODYS_LIST, 'not-a-uuid', `${list.id}x`]) {
      const res = await compare(ben, id);
      expect([id, res.status, res.body]).toEqual([id, 404, { error: 'List not found' }]);
    }
    expect((await compare(ana, list.id.toUpperCase())).status).toBe(200);
  });

  it.each([['1'], ['yes'], ['TRUE'], ['True'], [''], ['true&allStores=true'], ['true&allStores=false']])(
    'allStores=%s is 400 on your own list and 404 on someone else\'s (D-171, D-173)',
    async (value) => {
      const ana = await makeUser('ana@example.com');
      const ben = await makeUser('ben@example.com');
      const list = await createList(ana, 'x');
      const own = await compare(ana, list.id, `?allStores=${value}`);
      expect([own.status, own.body]).toEqual([400, { error: 'allStores: must be "true" or "false"' }]);
      const other = await compare(ben, list.id, `?allStores=${value}`);
      expect([other.status, other.body]).toEqual([404, { error: 'List not found' }]);
    },
  );

  it('other query keys are ignored', async () => {
    const ana = await makeUser('ana@example.com');
    await setPreferences(ana, { includedChains: ['harvest'] });
    const list = await createList(ana, 'x');
    expect((await comparisonOf(ana, list.id, '?sort=price&allstores=true')).stores).toHaveLength(1);
  });

  it('reading changes nothing: the list and its updated_at, the items and the preferences are untouched', async () => {
    const ana = await makeUser('ana@example.com');
    const list = await goldenList(ana);
    const snapshot = async () =>
      JSON.stringify([
        (await pool.query('SELECT * FROM shopping_lists ORDER BY id')).rows,
        (await pool.query('SELECT * FROM list_items ORDER BY id')).rows,
        (await pool.query('SELECT * FROM user_preferences ORDER BY user_id')).rows,
      ]);
    const before = await snapshot();
    await comparisonOf(ana, list.id);
    await comparisonOf(ana, list.id, '?allStores=true');
    expect(await snapshot()).toBe(before);
  });

  it('a fixed number of SQL statements, whatever the list size (D-172)', async () => {
    const ana = await makeUser('ana@example.com');
    const count = async (listId: string, query = '') => {
      const spy = jest.spyOn(pool, 'query');
      try {
        await comparisonOf(ana, listId, query);
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };
    const one = await createList(ana, 'one', [{ name: 'milk' }]);
    const golden = await goldenList(ana);
    const big = await createList(ana, 'big', Array.from({ length: 120 }, (_, i) => ({ name: GOLDEN_PRODUCTS[i % 16].name })));
    // The token's user, the list, its items, the stores, the preferences, all prices in one query.
    expect([await count(one.id), await count(golden.id), await count(big.id)]).toEqual([6, 6, 6]);
    expect(await count(golden.id, '?allStores=true')).toBe(5); // no preferences needed
    expect(await count((await createList(ana, 'empty')).id)).toBe(5); // no products: no price query
  });
});
