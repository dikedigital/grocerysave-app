/**
 * Preferences through HTTP against TEST_DATABASE_URL (TECH_SPEC 6.3 **Preferences**; decisions D-159
 * to D-166): GET /api/preferences and PUT /api/preferences, with the real catalog's 8 chains.
 *
 * After every test: nothing was answered 500 and Postgres refused no input (a refusal by Postgres
 * would mean a rule the route forgot to check, D-111).
 */
import type { Pool } from 'pg';
import request from 'supertest';
import type { UserPreferences } from '../../src/models';
import { createApp, listApiRoutes } from '../src/app';
import { DEMO_EMAIL, PARTNER_EMAIL, seedCatalog, seedDemo } from '../src/db/seed';
import { createLogger, memorySink, silentLogger } from '../src/logger';
import { signToken } from '../src/services/tokens';
import { count, resetDatabase, testPool } from './helpers/db';
import { testSecret } from '../../tests/fixtures/credentials';

jest.setTimeout(60000);

const SECRET = testSecret();
const PATH = '/api/preferences';

/** TECH_SPEC 6.3, written out on purpose (not imported from the code under test). */
const DEFAULTS: UserPreferences = {
  includedChains: [], excludedChains: [], maxStores: 3, travelCostPerKm: 0, travelMode: 'driving',
  home: null, notifyDeals: true, dealThresholdPct: 10,
};

let pool: Pool;
let app: ReturnType<typeof createApp>;
const sink = memorySink();

beforeAll(async () => {
  pool = testPool();
  await resetDatabase(pool);
  await seedCatalog(pool, { logger: silentLogger }); // the 8 chains of data/stores.csv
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

const getPrefs = (user: TestUser) => request(app).get(PATH).set('Authorization', user.auth);
/** A string body is sent as it is (to write `1e400` or broken JSON); anything else as JSON. */
const put = (user: TestUser, body: unknown) =>
  request(app).put(PATH).set('Authorization', user.auth).set('Content-Type', 'application/json').send(typeof body === 'string' ? body : JSON.stringify(body));

/** The stored row, every column (updated_at included), or null. */
async function stored(userId: string): Promise<Record<string, unknown> | null> {
  const { rows } = await pool.query('SELECT * FROM user_preferences WHERE user_id = $1', [userId]);
  return rows[0] ?? null;
}

/** PUT is 200 with the full object `expected`, and GET then answers the same. */
async function saves(user: TestUser, body: unknown, expected: UserPreferences) {
  const res = await put(user, body);
  expect([res.status, res.body]).toEqual([200, expected]);
  expect(Object.keys(res.body)).toEqual(Object.keys(DEFAULTS));
  const after = await getPrefs(user);
  expect([after.status, after.body]).toEqual([200, expected]);
}

/** PUT is 400 with exactly `error`, and the stored row (or its absence) did not change at all. */
async function refused(user: TestUser, body: unknown, error: string) {
  const before = await stored(user.id);
  const res = await put(user, body);
  expect([res.status, res.body]).toEqual([400, { error }]);
  expect(await stored(user.id)).toEqual(before);
}

describe('GET /api/preferences', () => {
  it('a user who never saved any gets exactly the TECH_SPEC 6.3 defaults, and no row is written', async () => {
    const ana = await makeUser('ana@example.com');
    const res = await getPrefs(ana);
    expect([res.status, res.body]).toEqual([200, DEFAULTS]);
    expect(Object.keys(res.body)).toEqual(Object.keys(DEFAULTS));
    expect(await count(pool, 'user_preferences')).toBe(0);
  });

  it('a row holding only user_id (the schema defaults) reads exactly as the spec defaults', async () => {
    const ana = await makeUser('ana@example.com');
    await pool.query('INSERT INTO user_preferences (user_id) VALUES ($1)', [ana.id]);
    expect((await getPrefs(ana)).body).toEqual(DEFAULTS);
  });

  it('a stored row: numbers are JSON numbers, the home is { lat, lng }', async () => {
    const ana = await makeUser('ana@example.com');
    await pool.query(
      `INSERT INTO user_preferences (user_id, included_chains, excluded_chains, max_stores, travel_cost_per_km, travel_mode,
         home_latitude, home_longitude, notify_deals, deal_threshold_pct)
       VALUES ($1, '{freshmart,harvest}', '{sunrise}', 5, 0.35, 'walking', 29.2, -81.045, false, 12.5)`,
      [ana.id],
    );
    expect((await getPrefs(ana)).body).toEqual({
      includedChains: ['freshmart', 'harvest'], excludedChains: ['sunrise'], maxStores: 5, travelCostPerKm: 0.35,
      travelMode: 'walking', home: { lat: 29.2, lng: -81.045 }, notifyDeals: false, dealThresholdPct: 12.5,
    });
  });

  it('the seeded demo user has home 29.2 / -81.045 and the defaults otherwise; the partner (no row) has the defaults', async () => {
    await seedDemo(pool, { logger: silentLogger });
    const ids = Object.fromEntries((await pool.query<{ email: string; id: string }>('SELECT email, id FROM users')).rows.map((r) => [r.email, r.id]));
    const as = (email: string): TestUser => ({ id: ids[email], auth: `Bearer ${signToken(ids[email], SECRET)}` });
    expect((await getPrefs(as(DEMO_EMAIL))).body).toEqual({ ...DEFAULTS, home: { lat: 29.2, lng: -81.045 } });
    expect((await getPrefs(as(PARTNER_EMAIL))).body).toEqual(DEFAULTS);
  });

  it('each user reads their own preferences', async () => {
    const ana = await makeUser('ana@example.com');
    const ben = await makeUser('ben@example.com');
    await saves(ana, { maxStores: 6 }, { ...DEFAULTS, maxStores: 6 });
    expect((await getPrefs(ben)).body).toEqual(DEFAULTS);
    expect(await stored(ben.id)).toBeNull();
  });
});

describe('access and paths', () => {
  it('both routes are declared, and need a token (D-117)', () => {
    const routes = listApiRoutes(app).filter((r) => r.path === PATH);
    expect(routes.map((r) => `${r.method} ${r.access}`).sort()).toEqual(['GET signed-in', 'PUT signed-in']);
  });

  it('without a token or with a bad one: 401, nothing written', async () => {
    for (const header of [undefined, 'Bearer garbage']) {
      const get = request(app).get(PATH);
      const save = request(app).put(PATH).send({ maxStores: 5 });
      if (header) {
        get.set('Authorization', header);
        save.set('Authorization', header);
      }
      expect((await get).status).toBe(401);
      expect((await save).status).toBe(401);
    }
    expect(await count(pool, 'user_preferences')).toBe(0);
  });

  it('other methods and sub-paths are the JSON 404, with or without a token (D-108, D-109)', async () => {
    const ana = await makeUser('ana@example.com');
    for (const [method, path] of [['patch', PATH], ['post', PATH], ['delete', PATH], ['get', `${PATH}/x`], ['put', `${PATH}/maxStores`]] as const) {
      for (const header of [undefined, ana.auth]) {
        const req = request(app)[method](path);
        if (header) req.set('Authorization', header);
        const res = await req;
        expect([method, path, res.status, res.body]).toEqual([method, path, 404, { error: `Not found: ${method.toUpperCase()} ${path}` }]);
      }
    }
  });
});

describe('PUT /api/preferences: merge', () => {
  it('a first partial save creates the row: the field sent, the defaults for the rest', async () => {
    const ana = await makeUser('ana@example.com');
    await saves(ana, { maxStores: 5 }, { ...DEFAULTS, maxStores: 5 });
    expect(await stored(ana.id)).toMatchObject({ max_stores: 5, travel_mode: 'driving', home_latitude: null, included_chains: [] });
  });

  it('each later save changes only what it sends; everything saved before stays', async () => {
    const ana = await makeUser('ana@example.com');
    let expected: UserPreferences = { ...DEFAULTS };
    const steps: Array<Partial<UserPreferences>> = [
      { maxStores: 5 },
      { travelMode: 'walking' },
      { home: { lat: 29.2, lng: -81.045 } },
      { notifyDeals: false, dealThresholdPct: 25 },
      { includedChains: ['freshmart', 'harvest'] },
      { excludedChains: ['sunrise'] },
      { travelCostPerKm: 0.35 },
      { maxStores: 2 },
    ];
    for (const step of steps) {
      expected = { ...expected, ...step };
      await saves(ana, step, expected);
    }
    expect(expected).toEqual({
      includedChains: ['freshmart', 'harvest'], excludedChains: ['sunrise'], maxStores: 2, travelCostPerKm: 0.35,
      travelMode: 'walking', home: { lat: 29.2, lng: -81.045 }, notifyDeals: false, dealThresholdPct: 25,
    });
  });

  it('a full object is stored as sent, column by column', async () => {
    const ana = await makeUser('ana@example.com');
    const full: UserPreferences = {
      includedChains: ['greenleaf', 'valugrocer'], excludedChains: ['cornercoop'], maxStores: 8, travelCostPerKm: 1.25,
      travelMode: 'walking', home: { lat: -33.8688, lng: 151.2093 }, notifyDeals: false, dealThresholdPct: 0,
    };
    await saves(ana, full, full);
    expect(await stored(ana.id)).toMatchObject({
      included_chains: ['greenleaf', 'valugrocer'], excluded_chains: ['cornercoop'], max_stores: 8, travel_cost_per_km: 1.25,
      travel_mode: 'walking', home_latitude: -33.8688, home_longitude: 151.2093, notify_deals: false, deal_threshold_pct: 0,
    });
  });

  it('home: null clears the location (both columns); a save without home keeps it', async () => {
    const ana = await makeUser('ana@example.com');
    await saves(ana, { home: { lat: 29.2, lng: -81.045 }, maxStores: 4 }, { ...DEFAULTS, home: { lat: 29.2, lng: -81.045 }, maxStores: 4 });
    await saves(ana, { travelMode: 'walking' }, { ...DEFAULTS, home: { lat: 29.2, lng: -81.045 }, maxStores: 4, travelMode: 'walking' });
    await saves(ana, { home: null }, { ...DEFAULTS, maxStores: 4, travelMode: 'walking' });
    expect(await stored(ana.id)).toMatchObject({ home_latitude: null, home_longitude: null });
    // Clearing an already empty home is fine too.
    await saves(ana, { home: null }, { ...DEFAULTS, maxStores: 4, travelMode: 'walking' });
  });

  it('the seeded demo user can clear the seeded home and set another', async () => {
    await seedDemo(pool, { logger: silentLogger });
    const { rows } = await pool.query<{ id: string }>('SELECT id FROM users WHERE email = $1', [DEMO_EMAIL]);
    const demo = { id: rows[0].id, auth: `Bearer ${signToken(rows[0].id, SECRET)}` };
    await saves(demo, { home: null }, DEFAULTS);
    await saves(demo, { home: { lat: 29.21, lng: -81.03 } }, { ...DEFAULTS, home: { lat: 29.21, lng: -81.03 } });
  });

  it('{} changes nothing: 200 with the current object, no row created, the stored row not touched (D-159)', async () => {
    const ana = await makeUser('ana@example.com');
    const first = await put(ana, {});
    expect([first.status, first.body]).toEqual([200, DEFAULTS]);
    expect(await stored(ana.id)).toBeNull();
    await saves(ana, { maxStores: 7 }, { ...DEFAULTS, maxStores: 7 });
    const before = await stored(ana.id);
    const res = await put(ana, {});
    expect([res.status, res.body]).toEqual([200, { ...DEFAULTS, maxStores: 7 }]);
    expect(await stored(ana.id)).toEqual(before); // updated_at included
  });

  it('unknown keys are ignored: they cannot reach another user or another column', async () => {
    const ana = await makeUser('ana@example.com');
    const ben = await makeUser('ben@example.com');
    await saves(ana, { maxStores: 4, userId: ben.id, user_id: ben.id, updatedAt: '2000-01-01', foo: 1 }, { ...DEFAULTS, maxStores: 4 });
    expect(await stored(ben.id)).toBeNull();
    // Only unknown keys (a typo): nothing to change, as for {}.
    expect((await put(ana, { maxstores: 8 })).body).toEqual({ ...DEFAULTS, maxStores: 4 });
  });

  it('the limits of every rule are accepted', async () => {
    const ana = await makeUser('ana@example.com');
    const cases: Array<[Partial<UserPreferences>, Partial<UserPreferences>]> = [
      [{ maxStores: 1 }, { maxStores: 1 }],
      [{ maxStores: 8 }, { maxStores: 8 }],
      [{ travelCostPerKm: 0 }, { travelCostPerKm: 0 }],
      [{ travelCostPerKm: 99999999.99 }, { travelCostPerKm: 99999999.99 }],
      [{ dealThresholdPct: 0 }, { dealThresholdPct: 0 }],
      [{ dealThresholdPct: 100 }, { dealThresholdPct: 100 }],
      [{ home: { lat: 90, lng: 180 } }, { home: { lat: 90, lng: 180 } }],
      [{ home: { lat: -90, lng: -180 } }, { home: { lat: -90, lng: -180 } }],
      [{ home: { lat: 0, lng: 0 } }, { home: { lat: 0, lng: 0 } }],
      [{ travelMode: 'walking' }, { travelMode: 'walking' }],
      [{ travelMode: 'driving' }, { travelMode: 'driving' }],
      [{ notifyDeals: false }, { notifyDeals: false }],
      [{ notifyDeals: true }, { notifyDeals: true }],
    ];
    let expected = { ...DEFAULTS };
    for (const [body, change] of cases) {
      expected = { ...expected, ...change };
      await saves(ana, body, expected);
    }
  });

  it('3.0 is the integer 3; -0 is 0', async () => {
    const ana = await makeUser('ana@example.com');
    await saves(ana, '{"maxStores":3.0,"travelCostPerKm":-0,"home":{"lat":-0,"lng":-0}}', { ...DEFAULTS, maxStores: 3, home: { lat: 0, lng: 0 } });
    // JSON cannot show -0, so look at the columns: double precision would keep a -0.
    const row = await stored(ana.id);
    expect([Object.is(row?.home_latitude, 0), Object.is(row?.home_longitude, 0), row?.travel_cost_per_km]).toEqual([true, true, 0]);
  });

  it('amounts are rounded as stored: travel cost to cents, the threshold to 2 decimals, half away from zero (D-160)', async () => {
    const ana = await makeUser('ana@example.com');
    await saves(ana, { travelCostPerKm: 0.125, dealThresholdPct: 12.345 }, { ...DEFAULTS, travelCostPerKm: 0.13, dealThresholdPct: 12.35 });
    await saves(ana, { travelCostPerKm: 0.004, dealThresholdPct: 99.996 }, { ...DEFAULTS, travelCostPerKm: 0, dealThresholdPct: 100 });
    expect(await stored(ana.id)).toMatchObject({ travel_cost_per_km: 0, deal_threshold_pct: 100 });
  });

  it('chain lists: real ids are stored in the order sent, duplicates once; [] empties a list', async () => {
    const ana = await makeUser('ana@example.com');
    await saves(ana, { includedChains: ['valugrocer', 'freshmart', 'valugrocer'], excludedChains: ['sunrise'] }, {
      ...DEFAULTS, includedChains: ['valugrocer', 'freshmart'], excludedChains: ['sunrise'],
    });
    await saves(ana, { includedChains: [] }, { ...DEFAULTS, excludedChains: ['sunrise'] });
  });

  it('every one of the 8 chains is accepted, in both lists at once (excluded wins when filtering, TECH_SPEC 5.3)', async () => {
    const ana = await makeUser('ana@example.com');
    const chains = (await pool.query<{ id: string }>('SELECT id FROM chains ORDER BY id')).rows.map((r) => r.id);
    expect(chains).toHaveLength(8);
    await saves(ana, { includedChains: chains, excludedChains: chains }, { ...DEFAULTS, includedChains: chains, excludedChains: chains });
  });

  it('only the chain lists that are sent are checked: a stored id that no longer exists does not block other changes (D-163)', async () => {
    const ana = await makeUser('ana@example.com');
    await pool.query("INSERT INTO user_preferences (user_id, excluded_chains) VALUES ($1, '{retired}')", [ana.id]);
    await saves(ana, { includedChains: ['freshmart'], maxStores: 2 }, { ...DEFAULTS, includedChains: ['freshmart'], excludedChains: ['retired'], maxStores: 2 });
    // Sending it back (what the client's store section does today) is refused: the question of D-163.
    await refused(ana, { excludedChains: ['retired', 'harvest'] }, 'excludedChains: unknown chain id "retired"');
  });

  it('saves of different fields at the same moment all survive (one statement, merged in Postgres, D-162)', async () => {
    const ana = await makeUser('ana@example.com');
    const changes: Array<Partial<UserPreferences>> = [
      { includedChains: ['freshmart'] }, { excludedChains: ['harvest'] }, { maxStores: 6 }, { travelCostPerKm: 0.5 },
      { travelMode: 'walking' }, { home: { lat: 1, lng: 2 } }, { notifyDeals: false }, { dealThresholdPct: 33 },
    ];
    const answers = await Promise.all(changes.map((change) => put(ana, change)));
    expect(answers.map((res) => res.status)).toEqual(changes.map(() => 200));
    expect((await getPrefs(ana)).body).toEqual(Object.assign({}, DEFAULTS, ...changes));
    expect(await count(pool, 'user_preferences')).toBe(1);
  });

  it('one user\'s save never touches another user\'s row', async () => {
    const ana = await makeUser('ana@example.com');
    const ben = await makeUser('ben@example.com');
    await saves(ben, { maxStores: 2, home: { lat: 5, lng: 5 } }, { ...DEFAULTS, maxStores: 2, home: { lat: 5, lng: 5 } });
    const bens = await stored(ben.id);
    await saves(ana, { maxStores: 7, home: null }, { ...DEFAULTS, maxStores: 7 });
    expect(await stored(ben.id)).toEqual(bens);
  });
});

describe('PUT /api/preferences: every rule is a 400 that writes nothing (TECH_SPEC 6.3)', () => {
  /** [body (a string is sent as raw JSON), exact error]. */
  const RULES: Array<[string, unknown, string]> = [
    // maxStores: an integer in 1..8
    ['maxStores 0', { maxStores: 0 }, 'maxStores: must be a whole number from 1 to 8'],
    ['maxStores 9', { maxStores: 9 }, 'maxStores: must be a whole number from 1 to 8'],
    ['maxStores -1', { maxStores: -1 }, 'maxStores: must be a whole number from 1 to 8'],
    ['maxStores 2.5', { maxStores: 2.5 }, 'maxStores: must be a whole number from 1 to 8'],
    ['maxStores 1e400', '{"maxStores":1e400}', 'maxStores: must be a whole number from 1 to 8'],
    ['maxStores "3"', { maxStores: '3' }, 'maxStores: must be a number'],
    ['maxStores null', { maxStores: null }, 'maxStores: must be a number'],
    // travelCostPerKm: not negative (and within the column)
    ['travelCostPerKm -0.01', { travelCostPerKm: -0.01 }, 'travelCostPerKm: must be 0 or more'],
    ['travelCostPerKm -0.001 (rounds to 0, still negative)', { travelCostPerKm: -0.001 }, 'travelCostPerKm: must be 0 or more'],
    ['travelCostPerKm -1e400', '{"travelCostPerKm":-1e400}', 'travelCostPerKm: must be 0 or more'],
    ['travelCostPerKm 1e8', { travelCostPerKm: 100000000 }, 'travelCostPerKm: must be at most 99999999.99'],
    ['travelCostPerKm 1e400', '{"travelCostPerKm":1e400}', 'travelCostPerKm: must be at most 99999999.99'],
    ['travelCostPerKm "0.5"', { travelCostPerKm: '0.5' }, 'travelCostPerKm: must be a number'],
    // dealThresholdPct: 0..100
    ['dealThresholdPct -0.01', { dealThresholdPct: -0.01 }, 'dealThresholdPct: must be from 0 to 100'],
    ['dealThresholdPct 100.01', { dealThresholdPct: 100.01 }, 'dealThresholdPct: must be from 0 to 100'],
    ['dealThresholdPct 100.004 (rounds to 100, still outside)', { dealThresholdPct: 100.004 }, 'dealThresholdPct: must be from 0 to 100'],
    ['dealThresholdPct 1000', { dealThresholdPct: 1000 }, 'dealThresholdPct: must be from 0 to 100'],
    ['dealThresholdPct "10"', { dealThresholdPct: '10' }, 'dealThresholdPct: must be a number'],
    // home: latitude -90..90, longitude -180..180, both present; or null
    ['home lat 90.0001', { home: { lat: 90.0001, lng: 0 } }, 'home.lat: must be from -90 to 90'],
    ['home lat -91', { home: { lat: -91, lng: 0 } }, 'home.lat: must be from -90 to 90'],
    ['home lng 180.5', { home: { lat: 0, lng: 180.5 } }, 'home.lng: must be from -180 to 180'],
    ['home lng -181', { home: { lat: 0, lng: -181 } }, 'home.lng: must be from -180 to 180'],
    ['home lat 1e400', '{"home":{"lat":1e400,"lng":0}}', 'home.lat: must be from -90 to 90'],
    ['home without lng', { home: { lat: 29.2 } }, 'home.lng: is required'],
    ['home without lat', { home: { lng: -81.045 } }, 'home.lat: is required'],
    ['home {}', { home: {} }, 'home.lat: is required; home.lng: is required'],
    ['home with text coordinates', { home: { lat: '29.2', lng: '-81.045' } }, 'home.lat: must be a number; home.lng: must be a number'],
    ['home as text', { home: '29.2,-81.045' }, 'home: must be { lat, lng } or null'],
    ['home as an array', { home: [29.2, -81.045] }, 'home: must be { lat, lng } or null'],
    // travelMode
    ['travelMode "Driving"', { travelMode: 'Driving' }, 'travelMode: must be "driving" or "walking"'],
    ['travelMode "cycling"', { travelMode: 'cycling' }, 'travelMode: must be "driving" or "walking"'],
    ['travelMode null', { travelMode: null }, 'travelMode: must be "driving" or "walking"'],
    // notifyDeals
    ['notifyDeals "true"', { notifyDeals: 'true' }, 'notifyDeals: must be true or false'],
    ['notifyDeals 1', { notifyDeals: 1 }, 'notifyDeals: must be true or false'],
    ['notifyDeals null', { notifyDeals: null }, 'notifyDeals: must be true or false'],
    // chain ids: text in a list, and each one in `chains`
    ['includedChains ["nope"]', { includedChains: ['nope'] }, 'includedChains: unknown chain id "nope"'],
    ['excludedChains ["freshmart", "nope", "nada"]', { excludedChains: ['freshmart', 'nope', 'nada'] }, 'excludedChains: unknown chain ids "nope", "nada"'],
    ['both lists with unknown ids', { includedChains: ['x1'], excludedChains: ['harvest', 'x2'] }, 'includedChains: unknown chain id "x1"; excludedChains: unknown chain id "x2"'],
    ['a chain id in another case', { includedChains: ['FreshMart'] }, 'includedChains: unknown chain id "FreshMart"'],
    ['a chain id with a space', { includedChains: ['freshmart '] }, 'includedChains: unknown chain id "freshmart "'],
    ['an empty chain id', { includedChains: [''] }, 'includedChains: unknown chain id ""'],
    ['a chain id with a NUL byte (never sent to Postgres)', { excludedChains: ['fresh\u0000mart'] }, 'excludedChains: unknown chain id "fresh\\u0000mart"'],
    ['a chain name instead of its id', { includedChains: ['FreshMart Supermarket'] }, 'includedChains: unknown chain id "FreshMart Supermarket"'],
    ['7 unknown ids', { includedChains: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }, 'includedChains: unknown chain ids "a", "b", "c", "d", "e" and 2 more'],
    ['101 chain ids', { includedChains: Array.from({ length: 101 }, () => 'freshmart') }, 'includedChains: must contain at most 100 chain ids'],
    ['includedChains "freshmart"', { includedChains: 'freshmart' }, 'includedChains: must be a list of chain ids'],
    ['excludedChains null', { excludedChains: null }, 'excludedChains: must be a list of chain ids'],
    ['excludedChains [7]', { excludedChains: [7] }, 'excludedChains.0: must be a chain id (text)'],
    // all together; a valid field does not get through next to a bad one
    ['three bad fields', { maxStores: 0, travelMode: 'bike', notifyDeals: 'no' }, 'maxStores: must be a whole number from 1 to 8; travelMode: must be "driving" or "walking"; notifyDeals: must be true or false'],
    ['a good field and a bad one', { maxStores: 5, home: { lat: 95, lng: 0 } }, 'home.lat: must be from -90 to 90'],
    ['a good field and an unknown chain', { maxStores: 5, home: { lat: 1, lng: 1 }, includedChains: ['nope'] }, 'includedChains: unknown chain id "nope"'],
    // the body itself
    ['an array body', '[]', 'The request body must be a JSON object'],
    ['broken JSON', '{"maxStores":', 'Malformed JSON body'],
    ['a JSON string', '"maxStores"', 'Malformed JSON body'],
  ];

  it.each(RULES)('%s, for a user without a row: nothing is created', async (_label, body, error) => {
    const ana = await makeUser('ana@example.com');
    await refused(ana, body, error);
    expect(await stored(ana.id)).toBeNull();
  });

  it.each(RULES)('%s, for a user with a row: the row is unchanged (updated_at included)', async (_label, body, error) => {
    const ana = await makeUser('ana@example.com');
    await saves(ana, { maxStores: 4, home: { lat: 10, lng: 20 }, includedChains: ['greenleaf'] }, {
      ...DEFAULTS, maxStores: 4, home: { lat: 10, lng: 20 }, includedChains: ['greenleaf'],
    });
    await refused(ana, body, error);
  });
});

describe('what is logged (D-165)', () => {
  it('a save logs preferences_updated with the user and the field names, never the values', async () => {
    const ana = await makeUser('ana@example.com');
    await saves(ana, { home: { lat: 29.2345, lng: -81.0456 }, includedChains: ['greenleaf'], maxStores: 6 }, {
      ...DEFAULTS, home: { lat: 29.2345, lng: -81.0456 }, includedChains: ['greenleaf'], maxStores: 6,
    });
    const saved = sink.records.filter((r) => r.event === 'preferences_updated');
    expect(saved).toEqual([expect.objectContaining({ level: 'info', userId: ana.id, changed: ['includedChains', 'maxStores', 'home'] })]);
    const everything = JSON.stringify(sink.records);
    expect(everything).not.toContain('29.2345');
    expect(everything).not.toContain('81.0456');
    expect(everything).not.toContain('greenleaf');
  });

  it('{} and refused saves log no preferences_updated', async () => {
    const ana = await makeUser('ana@example.com');
    await put(ana, {});
    await put(ana, { maxStores: 0 });
    await put(ana, { includedChains: ['nope'] });
    expect(sink.records.filter((r) => r.event === 'preferences_updated')).toEqual([]);
  });
});
