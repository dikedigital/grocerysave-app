/**
 * `POST /api/routes/optimize` through HTTP against TEST_DATABASE_URL (TECH_SPEC 6.3 **Routes**, 5.5;
 * decisions D-182 to D-187), with the real stores of data/stores.csv.
 *
 * What was asked: the origin defaults to the saved home (400 when neither exists), the mode to the
 * saved travel mode, roundTrip to true; an empty list, malformed input, an unknown store id and an
 * invalid origin are each a 400. Distances from the demo home (29.2, -81.045) were worked out with
 * planRoute on data/stores.csv (M34).
 *
 * After every test: nothing was answered 500 and Postgres refused no input.
 */
import type { Pool } from 'pg';
import request from 'supertest';
import type { RoutePlan, UserPreferences } from '../../src/models';
import { createApp, listApiRoutes } from '../src/app';
import { seedCatalog } from '../src/db/seed';
import { createLogger, memorySink, silentLogger } from '../src/logger';
import { signToken } from '../src/services/tokens';
import { resetDatabase, testPool } from './helpers/db';
import { testSecret } from '../../tests/fixtures/credentials';

jest.setTimeout(60000);

const SECRET = testSecret();
const PATH = '/api/routes/optimize';
const HOME = { lat: 29.2, lng: -81.045 };
const NO_ORIGIN = 'origin: give an origin, or save a home location in your preferences';
const NOBODYS_STORE = '3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69';

let pool: Pool;
let app: ReturnType<typeof createApp>;
const sink = memorySink();
/** Store id by chain id (one store per chain in data/stores.csv). */
let store: Record<string, string>;
let allStores: string[];

beforeAll(async () => {
  pool = testPool();
  await resetDatabase(pool);
  await seedCatalog(pool, { logger: silentLogger });
  app = createApp(pool, { jwtSecret: SECRET, logger: createLogger({ level: 'debug', sinks: [sink], component: 'test.http' }) });
  const { rows } = await pool.query<{ id: string; chain_id: string }>('SELECT id, chain_id FROM stores ORDER BY chain_id');
  store = Object.fromEntries(rows.map((r) => [r.chain_id, r.id]));
  // The order of data/stores.csv, which the expected all-8 route below was worked out with.
  allStores = ['freshmart', 'valugrocer', 'greenleaf', 'harvest', 'citypantry', 'budgetbasket', 'cornercoop', 'sunrise'].map((c) => store[c]);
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

async function makeUser(email: string, preferences?: Partial<UserPreferences>): Promise<TestUser> {
  const { rows } = await pool.query<{ id: string }>("INSERT INTO users (email, password_hash) VALUES ($1, 'x') RETURNING id", [email]);
  const user = { id: rows[0].id, auth: `Bearer ${signToken(rows[0].id, SECRET)}` };
  if (preferences) expect((await request(app).put('/api/preferences').set('Authorization', user.auth).send(preferences)).status).toBe(200);
  return user;
}
/** A user whose saved home is the demo home (and the given other preferences). */
const userAtHome = (email: string, preferences: Partial<UserPreferences> = {}) => makeUser(email, { home: HOME, ...preferences });

const post = (user: TestUser, body: unknown) =>
  request(app).post(PATH).set('Authorization', user.auth).set('Content-Type', 'application/json').send(typeof body === 'string' ? body : JSON.stringify(body));

async function route(user: TestUser, body: unknown): Promise<RoutePlan> {
  const res = await post(user, body);
  expect([res.status, res.body.error]).toEqual([200, undefined]);
  return res.body as RoutePlan;
}
const chainOf = (id: string) => Object.keys(store).find((chain) => store[chain] === id);

describe('a route', () => {
  it('one store from the saved home: FreshMart, 1.78 km there and back, driving, round trip', async () => {
    const ana = await userAtHome('ana@example.com');
    const plan = await route(ana, { storeIds: [store.freshmart] });
    expect(plan).toEqual({
      mode: 'driving', origin: HOME, roundTrip: true,
      stops: [{ storeId: store.freshmart, name: 'FreshMart Beacon Street', location: { lat: 29.2105, lng: -81.0312 }, legDistanceKm: 1.78, legDurationMin: 3 }],
      returnDistanceKm: 1.78, totalDistanceKm: 3.55, totalDurationMin: 5,
    });
  });

  it('all 8 stores: the shortest round trip, 29.68 km, 45 min; the stores in visiting order', async () => {
    const ana = await userAtHome('ana@example.com');
    const plan = await route(ana, { storeIds: allStores });
    expect(plan.stops.map((s) => [chainOf(s.storeId), s.legDistanceKm])).toEqual([
      ['freshmart', 1.78], ['greenleaf', 1.82], ['citypantry', 2.68], ['sunrise', 2.42],
      ['budgetbasket', 4.07], ['valugrocer', 5.1], ['harvest', 6.25], ['cornercoop', 3.4],
    ]);
    expect([plan.returnDistanceKm, plan.totalDistanceKm, plan.totalDurationMin]).toEqual([2.16, 29.68, 45]);
  });

  it('the same 8 stores sent in another order give the same route length (order only breaks ties, D-28)', async () => {
    const ana = await userAtHome('ana@example.com');
    const reversed = await route(ana, { storeIds: [...allStores].reverse() });
    expect(reversed.totalDistanceKm).toBe(29.68);
    expect(reversed.stops).toHaveLength(8);
  });

  it('equally short routes keep the order sent (D-28): two stores at the same spot, asked both ways round', async () => {
    const ana = await userAtHome('ana@example.com');
    await pool.query("INSERT INTO chains (id, name, provider) VALUES ('zz-twin', 'Twin Foods', 'standard')");
    const { rows } = await pool.query<{ id: string; name: string }>(
      "INSERT INTO stores (chain_id, name, latitude, longitude) VALUES ('zz-twin', 'Twin East', 29.21, -81.03), ('zz-twin', 'Twin West', 29.21, -81.03) RETURNING id, name",
    );
    try {
      const [east, west] = rows;
      expect((await route(ana, { storeIds: [east.id, west.id] })).stops.map((s) => s.name)).toEqual(['Twin East', 'Twin West']);
      expect((await route(ana, { storeIds: [west.id, east.id] })).stops.map((s) => s.name)).toEqual(['Twin West', 'Twin East']);
    } finally {
      await pool.query("DELETE FROM chains WHERE id = 'zz-twin'");
    }
  });

  it('the answer is exactly a RoutePlan (the fields of src/models, nothing else)', async () => {
    const ana = await userAtHome('ana@example.com');
    const plan = await route(ana, { storeIds: [store.sunrise, store.harvest] });
    expect(Object.keys(plan).sort()).toEqual(['mode', 'origin', 'returnDistanceKm', 'roundTrip', 'stops', 'totalDistanceKm', 'totalDurationMin']);
    expect(Object.keys(plan.stops[0]).sort()).toEqual(['legDistanceKm', 'legDurationMin', 'location', 'name', 'storeId']);
  });

  it('store ids in capitals are the same stores', async () => {
    const ana = await userAtHome('ana@example.com');
    expect((await route(ana, { storeIds: [store.freshmart.toUpperCase()] })).stops[0].storeId).toBe(store.freshmart);
  });

  it('stores of chains the user excluded can still be routed: the route is of the stores asked for (D-185)', async () => {
    const ana = await userAtHome('ana@example.com', { excludedChains: ['freshmart'] });
    expect((await route(ana, { storeIds: [store.freshmart] })).stops).toHaveLength(1);
  });

  it('200, not 201: nothing is created; and nothing is written', async () => {
    const ana = await userAtHome('ana@example.com');
    const before = JSON.stringify((await pool.query('SELECT * FROM user_preferences')).rows);
    expect((await post(ana, { storeIds: [store.freshmart] })).status).toBe(200);
    expect(JSON.stringify((await pool.query('SELECT * FROM user_preferences')).rows)).toBe(before);
  });
});

describe('defaults: origin from the saved home, mode from the saved travel mode, roundTrip true', () => {
  it('origin given: it is used instead of the saved home', async () => {
    const ana = await userAtHome('ana@example.com');
    const atHarvest = { lat: 29.2418, lng: -81.0764 };
    const plan = await route(ana, { storeIds: [store.freshmart, store.sunrise, store.harvest], origin: atHarvest });
    expect(plan.origin).toEqual(atHarvest);
    expect(plan.totalDistanceKm).toBe(18.54);
  });

  it('origin given by a user who never saved a home: fine', async () => {
    const ben = await makeUser('ben@example.com');
    expect((await route(ben, { storeIds: [store.freshmart], origin: HOME })).totalDistanceKm).toBe(3.55);
  });

  it('origin null means "the saved home"', async () => {
    const ana = await userAtHome('ana@example.com');
    expect((await route(ana, { storeIds: [store.freshmart], origin: null })).origin).toEqual(HOME);
  });

  it.each([
    ['a user with no preferences at all', undefined],
    ['a user whose preferences have no home', { maxStores: 2 }],
    ['a user who cleared the home', { home: null }],
  ])('no origin and no saved home (%s): 400', async (_label, preferences) => {
    const ben = await makeUser('ben@example.com', preferences as Partial<UserPreferences> | undefined);
    for (const body of [{ storeIds: [store.freshmart] }, { storeIds: [store.freshmart], origin: null }]) {
      const res = await post(ben, body);
      expect([res.status, res.body]).toEqual([400, { error: NO_ORIGIN }]);
    }
  });

  it('mode: the saved travel mode when not sent (walking: 43 min for the same 3.55 km); a mode sent wins', async () => {
    const ana = await userAtHome('ana@example.com', { travelMode: 'walking' });
    const walking = await route(ana, { storeIds: [store.freshmart] });
    expect([walking.mode, walking.totalDistanceKm, walking.totalDurationMin]).toEqual(['walking', 3.55, 43]);
    const driving = await route(ana, { storeIds: [store.freshmart], mode: 'driving' });
    expect([driving.mode, driving.totalDurationMin]).toEqual(['driving', 5]);
  });

  it('mode: driving for a user who never saved preferences', async () => {
    const ben = await makeUser('ben@example.com');
    expect((await route(ben, { storeIds: [store.freshmart], origin: HOME })).mode).toBe('driving');
  });

  it('roundTrip: true when not sent; false ends at the last store (all 8: 25.82 km one way)', async () => {
    const ana = await userAtHome('ana@example.com');
    const round = await route(ana, { storeIds: allStores });
    expect([round.roundTrip, round.returnDistanceKm]).toEqual([true, 2.16]);
    const oneWay = await route(ana, { storeIds: allStores, roundTrip: false });
    expect([oneWay.roundTrip, oneWay.returnDistanceKm, oneWay.totalDistanceKm, oneWay.totalDurationMin]).toEqual([false, 0, 25.82, 39]);
    expect(oneWay.stops.map((s) => chainOf(s.storeId)).slice(-2)).toEqual(['cornercoop', 'harvest']); // no way back, so another end
  });
});

describe('each refusal is a 400 (TECH_SPEC 6.3)', () => {
  const unknownMessage = (id: string) => `storeIds: unknown store id "${id}"`;
  const CASES: Array<[string, () => unknown, () => string]> = [
    // an empty list
    ['an empty list', () => ({ storeIds: [] }), () => 'storeIds: must contain at least 1 store'],
    // malformed input
    ['no storeIds', () => ({ origin: HOME }), () => 'storeIds: is required'],
    ['storeIds not a list', () => ({ storeIds: store.freshmart }), () => 'storeIds: must be a list of store ids'],
    ['a store id that is not a uuid', () => ({ storeIds: ['freshmart'] }), () => 'storeIds.0: must be a store id'],
    ['a store id that is a number', () => ({ storeIds: [store.freshmart, 42] }), () => 'storeIds.1: must be a store id'],
    ['a store listed twice', () => ({ storeIds: [store.freshmart, store.sunrise, store.freshmart] }), () => 'storeIds.2: is listed more than once'],
    ['101 store ids', () => ({ storeIds: Array.from({ length: 101 }, () => store.freshmart) }), () => 'storeIds: must contain at most 100 stores'],
    ['an unknown mode', () => ({ storeIds: [store.freshmart], mode: 'cycling' }), () => 'mode: must be "driving" or "walking"'],
    ['a mode in capitals', () => ({ storeIds: [store.freshmart], mode: 'WALKING' }), () => 'mode: must be "driving" or "walking"'],
    ['roundTrip as text', () => ({ storeIds: [store.freshmart], roundTrip: 'false' }), () => 'roundTrip: must be true or false'],
    ['a body that is a list', () => '[]', () => 'The request body must be a JSON object'],
    ['broken JSON', () => '{"storeIds":[', () => 'Malformed JSON body'],
    // an unknown store id
    ['an unknown store id', () => ({ storeIds: [store.freshmart, NOBODYS_STORE] }), () => unknownMessage(NOBODYS_STORE)],
    ['an unknown store id in capitals', () => ({ storeIds: [NOBODYS_STORE.toUpperCase()] }), () => unknownMessage(NOBODYS_STORE)],
    ['two unknown store ids', () => ({ storeIds: [NOBODYS_STORE, '00000000-0000-4000-8000-000000000000'] }), () => `storeIds: unknown store ids "${NOBODYS_STORE}", "00000000-0000-4000-8000-000000000000"`],
    // an invalid origin
    ['a latitude above 90', () => ({ storeIds: [store.freshmart], origin: { lat: 90.1, lng: 0 } }), () => 'origin.lat: must be from -90 to 90'],
    ['a longitude below -180', () => ({ storeIds: [store.freshmart], origin: { lat: 0, lng: -181 } }), () => 'origin.lng: must be from -180 to 180'],
    ['a missing longitude', () => ({ storeIds: [store.freshmart], origin: { lat: 29.2 } }), () => 'origin.lng: is required'],
    ['text coordinates', () => ({ storeIds: [store.freshmart], origin: { lat: '29.2', lng: '-81.045' } }), () => 'origin.lat: must be a number; origin.lng: must be a number'],
    ['an infinite latitude (1e400)', () => `{"storeIds":["${store.freshmart}"],"origin":{"lat":1e400,"lng":0}}`, () => 'origin.lat: must be from -90 to 90'],
    ['an origin that is text', () => ({ storeIds: [store.freshmart], origin: 'home' }), () => 'origin: must be { lat, lng }'],
    ['an origin that is a list', () => ({ storeIds: [store.freshmart], origin: [29.2, -81.045] }), () => 'origin: must be { lat, lng }'],
    // several at once
    ['everything wrong', () => ({ storeIds: [], origin: { lat: 100, lng: 0 }, mode: 'bike', roundTrip: 1 }), () => 'storeIds: must contain at least 1 store; origin.lat: must be from -90 to 90; mode: must be "driving" or "walking"; roundTrip: must be true or false'],
  ];

  it.each(CASES)('%s', async (_label, body, error) => {
    const ana = await userAtHome('ana@example.com');
    const res = await post(ana, body());
    expect([res.status, res.body]).toEqual([400, { error: error() }]);
  });

  it('an unknown store id comes before a missing origin', async () => {
    const ben = await makeUser('ben@example.com');
    expect((await post(ben, { storeIds: [NOBODYS_STORE] })).body).toEqual({ error: unknownMessage(NOBODYS_STORE) });
  });
});

describe('access and cost', () => {
  it('the route is declared and needs a token (D-117)', async () => {
    expect(listApiRoutes(app).find((r) => r.path === PATH)).toEqual({ method: 'POST', path: PATH, access: 'signed-in' });
    expect((await request(app).post(PATH).send({ storeIds: [store.freshmart], origin: HOME })).status).toBe(401);
  });

  it('other methods and paths under /api/routes are the JSON 404 (D-108, D-109)', async () => {
    const ana = await userAtHome('ana@example.com');
    for (const [method, path] of [['get', PATH], ['put', PATH], ['post', '/api/routes'], ['post', '/api/routes/plan']] as const) {
      const res = await request(app)[method](path).set('Authorization', ana.auth).send({ storeIds: [store.freshmart] });
      expect([method, path, res.status, res.body]).toEqual([method, path, 404, { error: `Not found: ${method.toUpperCase()} ${path}` }]);
    }
  });

  it('SQL statements: 3 with the defaults (user, stores, preferences), 2 when origin and mode are sent; 1 query for 8 stores', async () => {
    const ana = await userAtHome('ana@example.com');
    const count = async (body: unknown) => {
      const spy = jest.spyOn(pool, 'query');
      try {
        await route(ana, body);
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };
    expect(await count({ storeIds: allStores })).toBe(3);
    expect(await count({ storeIds: [store.freshmart] })).toBe(3);
    expect(await count({ storeIds: allStores, origin: HOME, mode: 'walking' })).toBe(2);
  });
});
