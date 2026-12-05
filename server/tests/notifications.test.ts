/**
 * Notifications and sync through HTTP against TEST_DATABASE_URL (TECH_SPEC 6.3 **Deals and
 * notifications**, **Sync**; decisions D-215 to D-220): GET /api/notifications,
 * POST /api/notifications/:id/read, POST /api/notifications/read-all, GET /api/sync/status,
 * POST /api/sync/run; and the stale-deal rule (D-46, decided in iteration 17).
 *
 * Asked: notifications newest first; a missing one or another user's is 404; read-all returns how many
 * were unread; the 40 most recent runs, newest first; a sync run followed by the notification
 * generation, returning the runs. And: notifications off, a deal added, a run creates nothing; turned
 * on, it appears on the next run.
 *
 * After every test: nothing was answered 500 and Postgres refused no input.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Pool } from 'pg';
import request from 'supertest';
import type { DealView, Notification, SyncRun } from '../../src/models';
import { createApp, listApiRoutes } from '../src/app';
import { config } from '../src/config';
import { DEMO_EMAIL, PARTNER_EMAIL, seedCatalog, seedDemo } from '../src/db/seed';
import { syncPrices } from '../src/jobs/syncPrices';
import { createLogger, memorySink, silentLogger } from '../src/logger';
import { generateDealNotifications } from '../src/services/notifications';
import { signToken } from '../src/services/tokens';
import { count, resetDatabase, testPool } from './helpers/db';
import { testSecret } from '../../tests/fixtures/credentials';

jest.setTimeout(180000);

const SECRET = testSecret();
const NOBODY = '3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69';
const quiet = { logger: silentLogger };

let pool: Pool;
let app: ReturnType<typeof createApp>;
const sink = memorySink();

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
async function seededUsers(): Promise<{ demo: TestUser; partner: TestUser }> {
  await seedDemo(pool, quiet);
  const ids = Object.fromEntries((await pool.query<{ email: string; id: string }>('SELECT email, id FROM users')).rows.map((r) => [r.email, r.id]));
  const as = (email: string) => ({ id: ids[email], auth: `Bearer ${signToken(ids[email], SECRET)}` });
  return { demo: as(DEMO_EMAIL), partner: as(PARTNER_EMAIL) };
}
async function makeUser(email: string): Promise<TestUser> {
  const { rows } = await pool.query<{ id: string }>("INSERT INTO users (email, password_hash) VALUES ($1, 'x') RETURNING id", [email]);
  return { id: rows[0].id, auth: `Bearer ${signToken(rows[0].id, SECRET)}` };
}
const call = (user: TestUser, method: 'get' | 'post' | 'put', p: string, body?: unknown) => {
  const req = request(app)[method](`/api${p}`).set('Authorization', user.auth);
  return body === undefined ? req : req.send(body as object);
};
const notificationsOf = async (user: TestUser): Promise<Notification[]> => {
  const res = await call(user, 'get', '/notifications');
  expect(res.status).toBe(200);
  return res.body;
};

describe('GET /api/notifications: the caller\'s, newest first', () => {
  it('after a generation: the demo user\'s 9, biggest drop first within the run; the partner\'s none; Notification shape', async () => {
    const { demo, partner } = await seededUsers();
    expect(await notificationsOf(demo)).toEqual([]);
    await generateDealNotifications(pool, quiet);
    const mine = await notificationsOf(demo);
    expect(mine.map((n) => n.title)).toEqual([
      'Chicken Breast 2 lb is 21% cheaper at Corner Co-op',
      'Butter 1 lb is 19% cheaper at GreenLeaf Market',
      'Salmon Fillet 1 lb is 17% cheaper at Harvest Foods',
      'Large Eggs dozen is 15% cheaper at FreshMart',
      'Toilet Paper 12 rolls is 15% cheaper at Sunrise Market',
      'Whole Milk 1 gal is 14% cheaper at Sunrise Market',
      'Cheddar Cheese 1 lb is 14% cheaper at Budget Basket',
      'Pasta Sauce 24 oz is 14% cheaper at ValuGrocer',
      'Bananas 1 lb is 14% cheaper at City Pantry',
    ]);
    expect(mine[0]).toEqual({
      id: expect.any(String), type: 'deal', title: 'Chicken Breast 2 lb is 21% cheaper at Corner Co-op',
      body: 'Was $11.49, now $9.13 at Corner Co-op Mill Lane (on sale), in the prices of 2026-11-09.',
      productId: expect.any(String), storeId: expect.any(String), oldPrice: 11.49, newPrice: 9.13,
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/), readAt: null,
    });
    expect(await notificationsOf(partner)).toEqual([]);
  });

  it('newer notifications come first, whatever their drop', async () => {
    const ana = await makeUser('ana@example.com');
    const insert = (title: string, created: string, oldPrice: number, newPrice: number) =>
      pool.query('INSERT INTO notifications (user_id, title, created_at, old_price, new_price, effective_date) VALUES ($1, $2, $3, $4, $5, $6)', [ana.id, title, created, oldPrice, newPrice, created.slice(0, 10)]);
    await insert('oldest, big drop', '2026-11-01T10:00:00Z', 10, 1);
    await insert('newest, small drop', '2026-11-10T10:00:00Z', 10, 9);
    await insert('middle', '2026-11-05T10:00:00Z', 10, 5);
    expect((await notificationsOf(ana)).map((n) => n.title)).toEqual(['newest, small drop', 'middle', 'oldest, big drop']);
  });
});

describe('POST /api/notifications/:id/read', () => {
  it('marks it read: 200 with readAt; again keeps the first readAt', async () => {
    const { demo } = await seededUsers();
    await generateDealNotifications(pool, quiet);
    const [first] = await notificationsOf(demo);
    const res = await call(demo, 'post', `/notifications/${first.id}/read`);
    expect([res.status, res.body.id, typeof res.body.readAt]).toEqual([200, first.id, 'string']);
    expect({ ...res.body, readAt: null }).toEqual(first);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const again = await call(demo, 'post', `/notifications/${first.id}/read`);
    expect([again.status, again.body.readAt]).toEqual([200, res.body.readAt]);
    expect((await notificationsOf(demo)).filter((n) => n.readAt !== null).map((n) => n.id)).toEqual([first.id]);
  });

  it('another user\'s, a missing one and a malformed id: the same 404, nothing changes', async () => {
    const { demo, partner } = await seededUsers();
    await generateDealNotifications(pool, quiet);
    const [first] = await notificationsOf(demo);
    for (const id of [first.id, NOBODY, 'not-a-uuid']) {
      const res = await call(partner, 'post', `/notifications/${id}/read`);
      expect([id, res.status, res.body]).toEqual([id, 404, { error: 'Notification not found' }]);
    }
    expect((await notificationsOf(demo)).every((n) => n.readAt === null)).toBe(true);
  });
});

describe('POST /api/notifications/read-all', () => {
  it('returns how many were unread: 9, then 8 after one was read first, then 0; other users untouched', async () => {
    const { demo } = await seededUsers();
    const ana = await makeUser('ana@example.com');
    const list = (await call(ana, 'post', '/lists', { name: 'x' })).body;
    await call(ana, 'post', `/lists/${list.id}/items`, { name: 'butter' });
    await generateDealNotifications(pool, quiet);
    const [first] = await notificationsOf(demo);
    await call(demo, 'post', `/notifications/${first.id}/read`);
    const res = await call(demo, 'post', '/notifications/read-all');
    expect([res.status, res.body]).toEqual([200, { updated: 8 }]);
    expect((await call(demo, 'post', '/notifications/read-all')).body).toEqual({ updated: 0 });
    expect((await notificationsOf(demo)).every((n) => n.readAt !== null)).toBe(true);
    expect((await notificationsOf(ana)).map((n) => n.readAt)).toEqual([null]);
  });

  it('a user without notifications: { updated: 0 }', async () => {
    const ana = await makeUser('ana@example.com');
    expect((await call(ana, 'post', '/notifications/read-all')).body).toEqual({ updated: 0 });
  });
});

describe('notifications off, a deal added, a run creates nothing; turned on, it appears on the next run', () => {
  it('through POST /api/sync/run, as the settings page does', async () => {
    const ana = await makeUser('ana@example.com');
    expect((await call(ana, 'put', '/preferences', { notifyDeals: false })).status).toBe(200);
    // A deal added: butter is on her list, and GreenLeaf sells it at 3.90 instead of 4.79.
    const list = (await call(ana, 'post', '/lists', { name: 'Shopping' })).body;
    await call(ana, 'post', `/lists/${list.id}/items`, { name: 'butter' });
    expect((await call(ana, 'get', '/deals')).body.map((d: DealView) => d.productName)).toEqual(['Butter 1 lb']);

    const off = await call(ana, 'post', '/sync/run');
    expect(off.status).toBe(200);
    expect(await notificationsOf(ana)).toEqual([]);

    expect((await call(ana, 'put', '/preferences', { notifyDeals: true })).status).toBe(200);
    expect(await notificationsOf(ana)).toEqual([]); // nothing until the next run
    await call(ana, 'post', '/sync/run');
    expect((await notificationsOf(ana)).map((n) => n.title)).toEqual(['Butter 1 lb is 19% cheaper at GreenLeaf Market']);
  });

  it('a new deal from a new weekly feed, with notifications off then on', async () => {
    const ana = await makeUser('ana@example.com');
    await call(ana, 'put', '/preferences', { notifyDeals: false });
    const list = (await call(ana, 'post', '/lists', { name: 'Shopping' })).body;
    await call(ana, 'post', `/lists/${list.id}/items`, { name: 'coffee' });
    expect((await call(ana, 'get', '/deals')).body).toEqual([]); // no coffee deal in the delivered feeds
    const week = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-week-'));
    try {
      fs.cpSync(path.join(config.dataDir, 'mock-api'), path.join(week, 'mock-api'), { recursive: true });
      const latest = fs.readFileSync(path.join(week, 'mock-api/freshmart/2026-11-09.csv'), 'utf8');
      expect(latest).toMatch(/^GS-007,Ground Coffee 12 oz,8\.17,8\.17,false$/m);
      fs.writeFileSync(path.join(week, 'mock-api/freshmart/2026-11-16.csv'), latest.replace(/^GS-007,Ground Coffee 12 oz,8\.17,8\.17,false$/m, 'GS-007,Ground Coffee 12 oz,6.49,8.17,true'));
      const weekly = createApp(pool, { jwtSecret: SECRET, logger: silentLogger, dataDir: week });
      const run = (user: TestUser) => request(weekly).post('/api/sync/run').set('Authorization', user.auth);
      expect((await run(ana)).status).toBe(200);
      expect((await call(ana, 'get', '/deals')).body.map((d: DealView) => `${d.productName} ${d.oldPrice} -> ${d.newPrice} ${d.date}`)).toEqual(['Ground Coffee 12 oz 8.17 -> 6.49 2026-11-16']);
      expect(await notificationsOf(ana)).toEqual([]);
      await call(ana, 'put', '/preferences', { notifyDeals: true });
      await run(ana);
      expect((await notificationsOf(ana)).map((n) => [n.title, n.oldPrice, n.newPrice])).toEqual([['Ground Coffee 12 oz is 21% cheaper at FreshMart', 8.17, 6.49]]);
    } finally {
      fs.rmSync(week, { recursive: true, force: true });
      await pool.query("DELETE FROM price_history WHERE effective_date = '2026-11-16'");
    }
  });
});

describe('GET /api/sync/status and POST /api/sync/run', () => {
  it('POST /sync/run: 200 { runs }, one ok run per chain, newest in GET /sync/status; then the generation ran', async () => {
    const { demo } = await seededUsers();
    const res = await call(demo, 'post', '/sync/run');
    expect(res.status).toBe(200);
    const runs = res.body.runs as SyncRun[];
    expect(runs.map((r) => [r.chainId, r.status, r.rowsIngested, r.error])).toEqual(
      ['budgetbasket', 'citypantry', 'cornercoop', 'freshmart', 'greenleaf', 'harvest', 'sunrise', 'valugrocer'].map((c) => [c, 'ok', expect.any(Number), null]),
    );
    expect(runs.reduce((sum, r) => sum + r.rowsIngested, 0)).toBe(1136);
    expect(Object.keys(runs[0])).toEqual(['id', 'chainId', 'startedAt', 'finishedAt', 'status', 'rowsIngested', 'error']);
    // Then the notifications: the demo user's 9.
    expect(await notificationsOf(demo)).toHaveLength(9);
    // The runs are the newest in the status.
    const status = (await call(demo, 'get', '/sync/status')).body as SyncRun[];
    expect(status.slice(0, 8).map((r) => r.id).sort()).toEqual(runs.map((r) => r.id).sort());
  });

  it('GET /sync/status: the 40 most recent runs, newest first', async () => {
    const ana = await makeUser('ana@example.com');
    await pool.query('DELETE FROM sync_runs');
    await pool.query(
      `INSERT INTO sync_runs (chain_id, started_at, finished_at, status, rows_ingested)
       SELECT 'freshmart', timestamptz '2026-11-01' + n * interval '1 hour', timestamptz '2026-11-01' + n * interval '1 hour' + interval '1 second', 'ok', n
         FROM generate_series(1, 45) AS n`,
    );
    const status = (await call(ana, 'get', '/sync/status')).body as SyncRun[];
    expect(status).toHaveLength(40);
    expect(status.map((r) => r.rowsIngested)).toEqual(Array.from({ length: 40 }, (_, i) => 45 - i)); // n = 45 is the newest
    expect(status[0]).toEqual({ id: expect.any(Number), chainId: 'freshmart', startedAt: '2026-11-02T21:00:00.000Z', finishedAt: '2026-11-02T21:00:01.000Z', status: 'ok', rowsIngested: 45, error: null });
  });

  it('a failed chain is reported in the runs (status error, message), and the request still answers 200', async () => {
    const ana = await makeUser('ana@example.com');
    await pool.query("INSERT INTO chains (id, name, provider) VALUES ('mystery', 'Mystery Mart', 'toString')");
    try {
      const runs = (await call(ana, 'post', '/sync/run')).body.runs as SyncRun[];
      expect(runs.find((r) => r.chainId === 'mystery')).toMatchObject({ status: 'error', error: expect.stringContaining('Unknown price provider') });
      expect(runs.filter((r) => r.status === 'ok')).toHaveLength(8);
    } finally {
      await pool.query("DELETE FROM chains WHERE id = 'mystery'");
    }
  });

  it('two requests at the same moment share one sync: the same runs, 8 new runs in all, not 16 (D-219)', async () => {
    const ana = await makeUser('ana@example.com');
    const before = await count(pool, 'sync_runs');
    const [a, b] = await Promise.all([call(ana, 'post', '/sync/run'), call(ana, 'post', '/sync/run')]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(b.body.runs).toEqual(a.body.runs);
    expect(await count(pool, 'sync_runs')).toBe(before + 8);
    expect(sink.records.filter((r) => r.event === 'sync_requested').map((r) => r.joined)).toEqual([false, true]);
    // After it finished, a new request starts a new sync.
    await call(ana, 'post', '/sync/run');
    expect(await count(pool, 'sync_runs')).toBe(before + 16);
  });

  it('the notifications failing after the sync: logged, and the runs still answered (D-220)', async () => {
    const { demo } = await seededUsers();
    await pool.query(`CREATE FUNCTION gs_refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'refused by test'; END $$;
      CREATE TRIGGER gs_refuse BEFORE INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION gs_refuse();`);
    try {
      const res = await call(demo, 'post', '/sync/run');
      expect([res.status, res.body.runs.length]).toEqual([200, 8]);
      expect(sink.records.filter((r) => r.event === 'after_sync_failed')).toEqual([expect.objectContaining({ level: 'error', error: expect.stringContaining('refused by test') })]);
      expect(await count(pool, 'notifications')).toBe(0);
    } finally {
      await pool.query('DROP TRIGGER gs_refuse ON notifications; DROP FUNCTION gs_refuse();');
    }
    await call(demo, 'post', '/sync/run');
    expect(await count(pool, 'notifications')).toBe(9); // the next sync generates them
  });
});

describe('stale deals: gone after 3 newer snapshots without the product (D-46 decided, D-215)', () => {
  it('Large Eggs at FreshMart: with 1 and 2 newer FreshMart snapshots without eggs it stays; with 3 it goes, and is not notified', async () => {
    const { demo } = await seededUsers();
    const { rows: [ids] } = await pool.query("SELECT s.id AS store_id, p.id AS product_id FROM stores s, products p WHERE s.chain_id = 'freshmart' AND p.sku = 'GS-011'");
    const eggsAtFreshMart = async () => ((await call(demo, 'get', '/deals')).body as DealView[]).some((d) => d.productName === 'Large Eggs dozen' && d.storeName === 'FreshMart Beacon Street');
    const addSnapshot = (date: string) =>
      pool.query('INSERT INTO price_history (store_id, product_id, price, regular_price, effective_date) VALUES ($1, $2, 1.09, 1.09, $3)', [ids.store_id, ids.product_id, date]);
    try {
      expect(await eggsAtFreshMart()).toBe(true);
      await addSnapshot('2026-11-16'); // FreshMart publishes a week without eggs (bananas only, in this test)
      expect(await eggsAtFreshMart()).toBe(true);
      await addSnapshot('2026-11-23');
      expect(await eggsAtFreshMart()).toBe(true);
      await addSnapshot('2026-11-30');
      expect(await eggsAtFreshMart()).toBe(false);
      expect(await generateDealNotifications(pool, quiet)).toBe(8); // 9 minus the stale one
      expect((await notificationsOf(demo)).map((n) => n.title)).not.toContain('Large Eggs dozen is 15% cheaper at FreshMart');
      expect((await call(demo, 'get', '/deals')).body).toHaveLength(8);
    } finally {
      await pool.query("DELETE FROM price_history WHERE effective_date IN ('2026-11-16', '2026-11-23', '2026-11-30')");
    }
  });

  it('an already sent notification of a deal that became stale stays', async () => {
    const { demo } = await seededUsers();
    await generateDealNotifications(pool, quiet);
    const { rows: [ids] } = await pool.query("SELECT s.id AS store_id, p.id AS product_id FROM stores s, products p WHERE s.chain_id = 'freshmart' AND p.sku = 'GS-011'");
    try {
      for (const date of ['2026-11-16', '2026-11-23', '2026-11-30']) {
        await pool.query('INSERT INTO price_history (store_id, product_id, price, regular_price, effective_date) VALUES ($1, $2, 1.09, 1.09, $3)', [ids.store_id, ids.product_id, date]);
      }
      expect(await notificationsOf(demo)).toHaveLength(9);
    } finally {
      await pool.query("DELETE FROM price_history WHERE effective_date IN ('2026-11-16', '2026-11-23', '2026-11-30')");
    }
  });
});

describe('access', () => {
  it('the five routes are declared and need a token (D-117)', async () => {
    const routes = listApiRoutes(app).filter((r) => /^\/api\/(notifications|sync)/.test(r.path)).map((r) => `${r.method} ${r.path} ${r.access}`);
    expect(routes.sort()).toEqual([
      'GET /api/notifications signed-in', 'GET /api/sync/status signed-in', 'POST /api/notifications/:id/read signed-in',
      'POST /api/notifications/read-all signed-in', 'POST /api/sync/run signed-in',
    ]);
    const runsBefore = await count(pool, 'sync_runs');
    for (const [method, p] of [['get', '/api/notifications'], ['post', '/api/notifications/read-all'], ['post', `/api/notifications/${NOBODY}/read`], ['get', '/api/sync/status'], ['post', '/api/sync/run']] as const) {
      expect([p, (await request(app)[method](p)).status]).toEqual([p, 401]);
    }
    expect(await count(pool, 'sync_runs')).toBe(runsBefore); // no sync without a token
  });

  it('every endpoint of src/services/api.ts now exists (33, plus GET /api/health)', () => {
    expect(listApiRoutes(app)).toHaveLength(34);
  });
});
