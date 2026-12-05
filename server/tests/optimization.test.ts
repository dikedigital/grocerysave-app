/**
 * `GET /api/lists/:id/optimization` through HTTP against TEST_DATABASE_URL (TECH_SPEC 6.3, 5.4, 9;
 * decisions D-175 to D-181), with the real catalog, the real weekly feeds and the real store
 * locations.
 *
 * What was asked: the golden list with maxStores=1 (134.61) and with maxStores=8 and free travel
 * (115.56); a case where the saved preferences differ from a query override; the clamps; non-numeric
 * values are 400; stores filtered by the preferences.
 *
 * After every test: nothing was answered 500 and Postgres refused no input.
 */
import type { Pool } from 'pg';
import request from 'supertest';
import type { OptimizationResponse, PlanLine, ShoppingList, ShoppingPlan, UserPreferences } from '../../src/models';
import { GOLDEN_CHAINS, GOLDEN_PRODUCTS } from '../../tests/fixtures/spreadsheet';
import { createApp, listApiRoutes } from '../src/app';
import { DEMO_EMAIL, WEEKLY_BASICS, seedCatalog, seedDemo } from '../src/db/seed';
import { syncPrices } from '../src/jobs/syncPrices';
import { createLogger, memorySink, silentLogger } from '../src/logger';
import { signToken } from '../src/services/tokens';
import { resetDatabase, testPool } from './helpers/db';
import { testSecret } from '../../tests/fixtures/credentials';

jest.setTimeout(120000);

const SECRET = testSecret();
const NOBODYS_LIST = '3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69';
const DEMO_HOME = { lat: 29.2, lng: -81.045 };

let pool: Pool;
let app: ReturnType<typeof createApp>;
const sink = memorySink();

beforeAll(async () => {
  pool = testPool();
  await resetDatabase(pool);
  await seedCatalog(pool, { logger: silentLogger });
  await syncPrices(pool, { logger: silentLogger });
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

/** The seeded demo user (home 29.2 / -81.045, TECH_SPEC 4.3) and their "Weekly basics" list. */
async function demo(): Promise<{ user: TestUser; weekly: string }> {
  await seedDemo(pool, { logger: silentLogger });
  const { rows } = await pool.query<{ id: string }>('SELECT id FROM users WHERE email = $1', [DEMO_EMAIL]);
  const user = { id: rows[0].id, auth: `Bearer ${signToken(rows[0].id, SECRET)}` };
  const lists = (await request(app).get('/api/lists').set('Authorization', user.auth)).body as ShoppingList[];
  return { user, weekly: lists.find((l) => l.name === WEEKLY_BASICS)!.id };
}

const optimize = (user: TestUser, listId: string, query = '') => request(app).get(`/api/lists/${listId}/optimization${query}`).set('Authorization', user.auth);

async function plan(user: TestUser, listId: string, query = ''): Promise<OptimizationResponse> {
  const res = await optimize(user, listId, query);
  expect(res.status).toBe(200);
  return res.body as OptimizationResponse;
}

async function createList(user: TestUser, name: string, items: Array<{ name: string; quantity?: number; unit?: string }> = []): Promise<string> {
  const created = await request(app).post('/api/lists').set('Authorization', user.auth).send({ name });
  expect(created.status).toBe(201);
  if (items.length > 0) expect((await request(app).post(`/api/lists/${created.body.id}/items/bulk`).set('Authorization', user.auth).send({ items })).status).toBe(201);
  return created.body.id as string;
}

const goldenList = (user: TestUser) => createList(user, 'Golden basket', GOLDEN_PRODUCTS.map((product) => ({ name: product.name })));

async function setPreferences(user: TestUser, patch: Partial<UserPreferences>) {
  const res = await request(app).put('/api/preferences').set('Authorization', user.auth).send(patch);
  expect(res.status).toBe(200);
}

/** Chain id of each store of the answer. */
const chainOf = (body: OptimizationResponse) => new Map(body.stores.map((s) => [s.id, s.chainId]));
const chainsOf = (body: OptimizationResponse, p: ShoppingPlan | null) => (p ? p.storeIds.map((id) => chainOf(body).get(id)) : null);
/** Where each line is bought: label -> chain id. */
const boughtAt = (body: OptimizationResponse, p: ShoppingPlan) =>
  Object.fromEntries(p.stores.flatMap((s) => s.lines.map((line) => [line.label, chainOf(body).get(s.storeId)])));

describe('the golden list (TECH_SPEC 9)', () => {
  it('maxStores=1: the best single store, Sunrise Market, 134.61', async () => {
    const ana = await makeUser('ana@example.com');
    const body = await plan(ana, await goldenList(ana), '?maxStores=1');
    expect(body.options).toEqual({ maxStores: 1, travelCostPerKm: 0, travelMode: 'driving', home: null });
    const best = body.result.bestPlan!;
    expect([chainsOf(body, best), best.itemsTotal, best.travelDistanceKm, best.travelCost, best.grandTotal, best.unavailableKeys, best.route]).toEqual([
      ['sunrise'], 134.61, 0, 0, 134.61, [], null,
    ]);
    // Every line at the Sunrise column of the spreadsheet.
    const sunrise = GOLDEN_CHAINS.findIndex((c) => c.id === 'sunrise');
    expect(best.stores[0].lines.map((l) => [l.label, l.quantity, l.unitPrice, l.lineTotal])).toEqual(
      GOLDEN_PRODUCTS.map((p) => [p.name, 1, p.prices[sunrise], p.prices[sunrise]]),
    );
    expect(best.stores[0].subtotal).toBe(134.61);
    expect(body.result.cheapestSingleStore).toEqual(best);
    expect(body.result.byStoreCount.map((p) => p.grandTotal)).toEqual([134.61]);
    expect(body.result.savingsVsSingleStore).toBe(0);
    expect(body.result.unpricedKeys).toEqual([]);
  });

  it('maxStores=8 and free travel: the optimal split over all 8 stores, 115.56, each item at its lowest price', async () => {
    const ana = await makeUser('ana@example.com');
    const body = await plan(ana, await goldenList(ana), '?maxStores=8&travelCostPerKm=0');
    expect(body.options).toEqual({ maxStores: 8, travelCostPerKm: 0, travelMode: 'driving', home: null });
    const best = body.result.bestPlan!;
    expect([best.itemsTotal, best.travelCost, best.grandTotal, best.storeIds.length, best.route]).toEqual([115.56, 0, 115.56, 8, null]);
    // Each product at the chain with its row low (every low is at one chain only).
    expect(boughtAt(body, best)).toEqual(
      Object.fromEntries(GOLDEN_PRODUCTS.map((p) => [p.name, GOLDEN_CHAINS[p.prices.indexOf(Math.min(...p.prices))].id])),
    );
    expect(body.result.cheapestSingleStore?.grandTotal).toBe(134.61);
    expect(body.result.savingsVsSingleStore).toBe(19.05); // 134.61 - 115.56
    // The best plan for each exact number of stores (stage-4 figures, M11.1).
    expect(body.result.byStoreCount.map((p) => [p.storeIds.length, p.grandTotal])).toEqual([
      [1, 134.61], [2, 124.7], [3, 119.36], [4, 117.78], [5, 116.4], [6, expect.any(Number)], [7, expect.any(Number)], [8, 115.56],
    ]);
  });

  it('the seeded demo user, who has a home: maxStores=8 and free travel is still 115.56, now with a route and no travel cost', async () => {
    const { user, weekly } = await demo();
    const body = await plan(user, weekly, '?maxStores=8&travelCostPerKm=0');
    expect(body.options).toEqual({ maxStores: 8, travelCostPerKm: 0, travelMode: 'driving', home: DEMO_HOME });
    const best = body.result.bestPlan!;
    expect([best.itemsTotal, best.travelCost, best.grandTotal, best.storeIds.length, best.travelDistanceKm]).toEqual([115.56, 0, 115.56, 8, 29.68]);
    expect(best.route).toMatchObject({ mode: 'driving', origin: DEMO_HOME, roundTrip: true, totalDistanceKm: 29.68 });
    expect(best.route!.stops.map((s) => s.storeId)).toEqual(best.storeIds); // stores in route order
    expect((await plan(user, weekly, '?maxStores=1&travelCostPerKm=0')).result.bestPlan?.grandTotal).toBe(134.61);
  });

  it('the answer: the list, the stores (all 8 here), the options, the result with a unit flag on every plan line', async () => {
    const ana = await makeUser('ana@example.com');
    const listId = await goldenList(ana);
    const body = await plan(ana, listId);
    expect(Object.keys(body)).toEqual(['list', 'stores', 'options', 'result']);
    expect(body.list).toEqual((await request(app).get(`/api/lists/${listId}`).set('Authorization', ana.auth)).body);
    expect(body.stores).toHaveLength(8);
    const lines = body.result.bestPlan!.stores.flatMap((s) => s.lines) as Array<PlanLine & { unitMismatch: unknown }>;
    expect(lines).toHaveLength(16);
    expect(lines.every((l) => l.unitMismatch === null)).toBe(true);
  });
});

describe('saved preferences, and query values that override them (D-176)', () => {
  it('the demo user saves maxStores 1 at 0.35/km; the query overrides one option or both, for that request only', async () => {
    const { user, weekly } = await demo();
    await setPreferences(user, { maxStores: 1, travelCostPerKm: 0.35 });

    // Saved values only: one store, travel costed from home. FreshMart is 1.78 km away: 135.51 + 1.24
    // beats Sunrise, 134.61 + 2.61 (7.46 km).
    const saved = await plan(user, weekly);
    expect(saved.options).toEqual({ maxStores: 1, travelCostPerKm: 0.35, travelMode: 'driving', home: DEMO_HOME });
    const savedBest = saved.result.bestPlan!;
    expect([chainsOf(saved, savedBest), savedBest.itemsTotal, savedBest.travelDistanceKm, savedBest.travelCost, savedBest.grandTotal]).toEqual([
      ['freshmart'], 135.51, 3.55, 1.24, 136.75,
    ]);

    // Both overridden: 8 stores, free travel: 115.56.
    const both = await plan(user, weekly, '?maxStores=8&travelCostPerKm=0');
    expect(both.options).toEqual({ maxStores: 8, travelCostPerKm: 0, travelMode: 'driving', home: DEMO_HOME });
    expect(both.result.bestPlan?.grandTotal).toBe(115.56);

    // Only the travel cost overridden: still one store (saved), now free travel: Sunrise, 134.61.
    const freeTravel = await plan(user, weekly, '?travelCostPerKm=0');
    expect(freeTravel.options).toMatchObject({ maxStores: 1, travelCostPerKm: 0 });
    expect([chainsOf(freeTravel, freeTravel.result.bestPlan), freeTravel.result.bestPlan?.grandTotal]).toEqual([['sunrise'], 134.61]);

    // Only maxStores overridden: the saved 0.35/km still costs the travel; 4 stores win at 122.75.
    const moreStores = await plan(user, weekly, '?maxStores=8');
    expect(moreStores.options).toMatchObject({ maxStores: 8, travelCostPerKm: 0.35 });
    const best = moreStores.result.bestPlan!;
    expect([chainsOf(moreStores, best), best.itemsTotal, best.travelDistanceKm, best.travelCost, best.grandTotal]).toEqual([
      ['citypantry', 'freshmart', 'greenleaf', 'cornercoop'], 118.65, 11.7, 4.1, 122.75,
    ]);

    // The overrides were not saved.
    expect((await request(app).get('/api/preferences').set('Authorization', user.auth)).body).toMatchObject({ maxStores: 1, travelCostPerKm: 0.35 });
    expect((await plan(user, weekly)).result.bestPlan?.grandTotal).toBe(136.75);
  });

  it('a user with no saved preferences gets the defaults: 3 stores, free travel, no home: 119.36', async () => {
    const ana = await makeUser('ana@example.com');
    const body = await plan(ana, await goldenList(ana));
    expect(body.options).toEqual({ maxStores: 3, travelCostPerKm: 0, travelMode: 'driving', home: null });
    expect([chainsOf(body, body.result.bestPlan), body.result.bestPlan?.grandTotal]).toEqual([['citypantry', 'greenleaf', 'sunrise'], 119.36]);
  });

  it('the travel mode and the home always come from the preferences: walking gives walking routes', async () => {
    const { user, weekly } = await demo();
    await setPreferences(user, { travelMode: 'walking' });
    const body = await plan(user, weekly, '?maxStores=1&travelCostPerKm=0.35');
    expect(body.options).toEqual({ maxStores: 1, travelCostPerKm: 0.35, travelMode: 'walking', home: DEMO_HOME });
    expect(body.result.bestPlan?.route).toMatchObject({ mode: 'walking', totalDistanceKm: 3.55 });
    expect(body.result.bestPlan?.route?.totalDurationMin).toBe(43); // 3.55 km at 5 km/h (TECH_SPEC 5.5)
  });

  it('the home cleared: no route, no travel cost, whatever the rate', async () => {
    const { user, weekly } = await demo();
    await setPreferences(user, { home: null, travelCostPerKm: 5 });
    const best = (await plan(user, weekly, '?maxStores=1')).result.bestPlan!;
    expect([best.route, best.travelDistanceKm, best.travelCost, best.grandTotal]).toEqual([null, 0, 0, 134.61]);
  });

  it('the caller\'s preferences count, not another user\'s', async () => {
    const ana = await makeUser('ana@example.com');
    const ben = await makeUser('ben@example.com');
    await setPreferences(ben, { maxStores: 1, includedChains: ['harvest'] });
    const body = await plan(ana, await goldenList(ana));
    expect([body.options.maxStores, body.stores.length]).toEqual([3, 8]);
  });
});

describe('clamping (TECH_SPEC 6.3; D-177)', () => {
  it.each([
    ['0', 1], ['-5', 1], ['1', 1], ['2.7', 2], ['8', 8], ['9', 8], ['100', 8], ['1e400', 8], ['.5', 1],
  ])('maxStores=%s plans with at most %p store(s)', async (value, expected) => {
    const ana = await makeUser('ana@example.com');
    const body = await plan(ana, await goldenList(ana), `?maxStores=${value}&travelCostPerKm=0`);
    expect(body.options.maxStores).toBe(expected);
    expect(body.result.bestPlan!.storeIds.length).toBeLessThanOrEqual(expected);
    expect(body.result.byStoreCount).toHaveLength(expected);
  });

  it('a negative travel cost is 0: the plan is the free-travel one, even from a home', async () => {
    const { user, weekly } = await demo();
    for (const value of ['-3', '-0.01', '-0', '-1e400']) {
      const body = await plan(user, weekly, `?maxStores=8&travelCostPerKm=${value}`);
      expect([value, body.options.travelCostPerKm, body.result.bestPlan?.travelCost, body.result.bestPlan?.grandTotal]).toEqual([value, 0, 0, 115.56]);
    }
  });

  it('the travel cost is rounded to cents, as a saved one is (0.125 -> 0.13)', async () => {
    const { user, weekly } = await demo();
    const body = await plan(user, weekly, '?maxStores=1&travelCostPerKm=0.125');
    expect(body.options.travelCostPerKm).toBe(0.13);
    // At 0.13/km Sunrise wins: 134.61 + 7.46 km x 0.13 (0.97) = 135.58, against FreshMart 135.51 + 0.46 = 135.97.
    const best = body.result.bestPlan!;
    expect([chainsOf(body, best), best.travelDistanceKm, best.travelCost, best.grandTotal]).toEqual([['sunrise'], 7.46, 0.97, 135.58]);
  });
});

describe('non-numeric values are 400 (TECH_SPEC 6.3; D-177)', () => {
  it.each([
    ['maxStores=abc', 'maxStores: must be a number'],
    ['maxStores=', 'maxStores: must be a number'],
    ['maxStores=3abc', 'maxStores: must be a number'],
    ['maxStores=0x10', 'maxStores: must be a number'],
    ['maxStores=Infinity', 'maxStores: must be a number'],
    ['maxStores=NaN', 'maxStores: must be a number'],
    ['maxStores=1,5', 'maxStores: must be a number'],
    ['maxStores=%203', 'maxStores: must be a number'],
    ['maxStores=2&maxStores=3', 'maxStores: must be a number'],
    ['travelCostPerKm=cheap', 'travelCostPerKm: must be a number'],
    ['travelCostPerKm=', 'travelCostPerKm: must be a number'],
    ['travelCostPerKm=0.5km', 'travelCostPerKm: must be a number'],
    ['travelCostPerKm=1e400', 'travelCostPerKm: must be at most 99999999.99'],
    ['travelCostPerKm=100000000', 'travelCostPerKm: must be at most 99999999.99'],
    ['maxStores=x&travelCostPerKm=y', 'maxStores: must be a number; travelCostPerKm: must be a number'],
  ])('?%s -> 400 "%s" on your own list, 404 on someone else\'s (D-173)', async (query, error) => {
    const ana = await makeUser('ana@example.com');
    const ben = await makeUser('ben@example.com');
    const listId = await createList(ana, 'x', [{ name: 'milk' }]);
    const own = await optimize(ana, listId, `?${query}`);
    expect([own.status, own.body]).toEqual([400, { error }]);
    const other = await optimize(ben, listId, `?${query}`);
    expect([other.status, other.body]).toEqual([404, { error: 'List not found' }]);
  });

  it('other query keys are ignored (allStores is not an option of this route)', async () => {
    const ana = await makeUser('ana@example.com');
    await setPreferences(ana, { includedChains: ['harvest'] });
    const body = await plan(ana, await goldenList(ana), '?allStores=true&maxstores=1');
    expect([body.stores.length, body.options.maxStores]).toEqual([1, 3]);
  });
});

describe('stores filtered by the preferences', () => {
  it('only FreshMart and Sunrise: every plan uses those two; 8 allowed, 2 used: 126.60', async () => {
    const ana = await makeUser('ana@example.com');
    await setPreferences(ana, { includedChains: ['sunrise', 'freshmart'] });
    const body = await plan(ana, await goldenList(ana), '?maxStores=8&travelCostPerKm=0');
    expect(body.stores.map((s) => s.chainId)).toEqual(['freshmart', 'sunrise']);
    expect(body.options.maxStores).toBe(8); // the option as asked, clamped to 1..8 only (D-178)
    expect([chainsOf(body, body.result.bestPlan), body.result.bestPlan?.grandTotal]).toEqual([['freshmart', 'sunrise'], 126.6]);
    expect(body.result.byStoreCount.map((p) => p.grandTotal)).toEqual([134.61, 126.6]);
  });

  it('Sunrise excluded: the best single store is FreshMart, 135.51', async () => {
    const ana = await makeUser('ana@example.com');
    await setPreferences(ana, { excludedChains: ['sunrise'] });
    const body = await plan(ana, await goldenList(ana), '?maxStores=1');
    expect([body.stores.length, chainsOf(body, body.result.bestPlan), body.result.bestPlan?.grandTotal]).toEqual([7, ['freshmart'], 135.51]);
  });

  it('every chain excluded: no stores, no plans, every line unpriced; 200', async () => {
    const ana = await makeUser('ana@example.com');
    await setPreferences(ana, { excludedChains: ['budgetbasket', 'citypantry', 'cornercoop', 'freshmart', 'greenleaf', 'harvest', 'sunrise', 'valugrocer'] });
    const listId = await goldenList(ana);
    const body = await plan(ana, listId);
    expect(body.stores).toEqual([]);
    expect(body.result).toEqual({ cheapestSingleStore: null, bestPlan: null, byStoreCount: [], savingsVsSingleStore: 0, unpricedKeys: body.list.items.map((i) => i.id) });
  });
});

describe('lines', () => {
  it('an empty list: 200, plans with no stores and zero totals', async () => {
    const ana = await makeUser('ana@example.com');
    const body = await plan(ana, await createList(ana, 'Empty'));
    expect(body.result.byStoreCount).toEqual([]);
    expect(body.result.bestPlan).toMatchObject({ storeIds: [], stores: [], itemsTotal: 0, grandTotal: 0 });
    expect([body.result.savingsVsSingleStore, body.result.unpricedKeys]).toEqual([0, []]);
  });

  it('another unit than the product\'s: one package, flagged on the plan line (D-169)', async () => {
    const ana = await makeUser('ana@example.com');
    const body = await plan(ana, await createList(ana, 'Units', [{ name: 'milk', quantity: 500, unit: 'ml' }, { name: 'bananas', quantity: 2 }]), '?maxStores=1');
    const lines = body.result.bestPlan!.stores[0].lines as Array<PlanLine & { unitMismatch: unknown }>;
    expect(chainsOf(body, body.result.bestPlan)).toEqual(['freshmart']); // 3.20 + 2 x 1.09 = 5.38, the cheapest single store
    expect(lines.map((l) => [l.label, l.quantity, l.unitPrice, l.lineTotal, l.unitMismatch])).toEqual([
      ['milk', 1, 3.2, 3.2, { quantity: 500, unit: 'ml', productUnit: 'gal' }],
      ['bananas', 2, 1.09, 2.18, null],
    ]);
  });

  it('an unmatched item is unpriced and in no plan', async () => {
    const ana = await makeUser('ana@example.com');
    const listId = await createList(ana, 'Party', [{ name: 'milk' }, { name: 'Birthday candles' }]);
    const body = await plan(ana, listId, '?maxStores=1');
    const candles = body.list.items.find((i) => i.name === 'Birthday candles')!;
    expect(body.result.unpricedKeys).toEqual([candles.id]);
    expect(body.result.bestPlan?.stores.flatMap((s) => s.lines.map((l) => l.label))).toEqual(['milk']);
  });
});

describe('access, cost and speed', () => {
  it('the route is declared and needs a token (D-117)', () => {
    expect(listApiRoutes(app).find((r) => r.path === '/api/lists/:id/optimization')).toEqual({ method: 'GET', path: '/api/lists/:id/optimization', access: 'signed-in' });
  });

  it('someone else\'s list, a missing one and a malformed id are the same 404; an upper-case id is the same list', async () => {
    const ana = await makeUser('ana@example.com');
    const ben = await makeUser('ben@example.com');
    const listId = await createList(ana, 'Ana only', [{ name: 'milk' }]);
    for (const id of [listId, NOBODYS_LIST, 'not-a-uuid']) {
      const res = await optimize(ben, id);
      expect([id, res.status, res.body]).toEqual([id, 404, { error: 'List not found' }]);
    }
    expect((await optimize(ana, listId.toUpperCase())).status).toBe(200);
  });

  it('reading changes nothing (the list, its items, the preferences)', async () => {
    const { user, weekly } = await demo();
    const snapshot = async () =>
      JSON.stringify([
        (await pool.query('SELECT * FROM shopping_lists ORDER BY id')).rows,
        (await pool.query('SELECT * FROM list_items ORDER BY id')).rows,
        (await pool.query('SELECT * FROM user_preferences ORDER BY user_id')).rows,
      ]);
    const before = await snapshot();
    await plan(user, weekly, '?maxStores=8&travelCostPerKm=9');
    expect(await snapshot()).toBe(before);
  });

  it('6 SQL statements whatever the list size; 5 for an empty list', async () => {
    const ana = await makeUser('ana@example.com');
    const count = async (listId: string, query = '') => {
      const spy = jest.spyOn(pool, 'query');
      try {
        await plan(ana, listId, query);
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };
    const one = await createList(ana, 'one', [{ name: 'milk' }]);
    const golden = await goldenList(ana);
    const big = await createList(ana, 'big', Array.from({ length: 120 }, (_, i) => ({ name: GOLDEN_PRODUCTS[i % 16].name })));
    expect([await count(one), await count(golden, '?maxStores=8'), await count(big, '?maxStores=8')]).toEqual([6, 6, 6]);
    expect(await count(await createList(ana, 'empty'))).toBe(5);
  });

  it('8 stores, 16 items, maxStores 8, a home and a travel cost: well under the 2 s of TECH_SPEC 5.4', async () => {
    const { user, weekly } = await demo();
    await plan(user, weekly, '?maxStores=8&travelCostPerKm=0.35'); // warm-up
    const started = Date.now();
    const body = await plan(user, weekly, '?maxStores=8&travelCostPerKm=0.35');
    expect(Date.now() - started).toBeLessThan(2000);
    expect(body.result.bestPlan?.grandTotal).toBe(122.75);
  });
});
