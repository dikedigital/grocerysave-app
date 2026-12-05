/**
 * POST /api/routes/optimize without a database (TECH_SPEC 6.3 **Routes**; D-182 to D-187): the body
 * rules with the exact messages the API sends, and the service's defaults against a fake database.
 * The HTTP and Postgres side is in server/tests/routePlans.test.ts.
 */
import type { ZodError } from 'zod';
import type { Queryable } from '../../db/pool';
import { HttpError } from '../../httpError';
import { formatZodError } from '../../middleware/errorHandler';
import { unknownIdsMessage } from '../../middleware/validate';
import { NO_ORIGIN_MESSAGE, planStoreRoute } from '../../services/routePlans';
import { routeRequestSchema } from '../routePlans';

// Hex letters on purpose: the tests of ids in capitals must have something to upper-case.
const A = 'aaaaaaaa-1111-4bcd-8eef-abcdefabcdef';
const B = 'bbbbbbbb-2222-4fed-9cba-fedcbafedcba';
const refusal = (body: unknown) => {
  const result = routeRequestSchema.safeParse(body);
  return result.success ? null : formatZodError(result.error as ZodError);
};

describe('the body: what is accepted', () => {
  it.each([
    ['one store, nothing else', { storeIds: [A] }, { storeIds: [A] }],
    ['ids in capitals are read lower-case', { storeIds: [A.toUpperCase()] }, { storeIds: [A] }],
    ['every field', { storeIds: [A, B], origin: { lat: 29.2, lng: -81.045 }, mode: 'walking', roundTrip: false }, { storeIds: [A, B], origin: { lat: 29.2, lng: -81.045 }, mode: 'walking', roundTrip: false }],
    ['origin null (the saved home)', { storeIds: [A], origin: null }, { storeIds: [A], origin: null }],
    ['origin at the limits', { storeIds: [A], origin: { lat: -90, lng: 180 } }, { storeIds: [A], origin: { lat: -90, lng: 180 } }],
    ['origin with an extra key (dropped)', { storeIds: [A], origin: { lat: 1, lng: 2, label: 'home' } }, { storeIds: [A], origin: { lat: 1, lng: 2 } }],
    ['unknown keys are ignored', { storeIds: [A], userId: B, speed: 99 }, { storeIds: [A] }],
    ['roundTrip true', { storeIds: [A], roundTrip: true }, { storeIds: [A], roundTrip: true }],
    ['100 stores (the most)', { storeIds: Array.from({ length: 100 }, (_, i) => `${String(i).padStart(8, '0')}-0000-4000-8000-000000000000`) }, null],
  ])('%s', (_label, body, expected) => {
    const parsed = routeRequestSchema.parse(body);
    if (expected) expect(parsed).toEqual(expected);
  });
});

describe('the body: each malformed input is a 400 with its message', () => {
  it.each([
    // storeIds
    [{}, 'storeIds: is required'],
    [{ storeIds: [] }, 'storeIds: must contain at least 1 store'],
    [{ storeIds: A }, 'storeIds: must be a list of store ids'],
    [{ storeIds: null }, 'storeIds: must be a list of store ids'],
    [{ storeIds: [7] }, 'storeIds.0: must be a store id'],
    [{ storeIds: [A, 'freshmart'] }, 'storeIds.1: must be a store id'],
    [{ storeIds: [A, `${A} `] }, 'storeIds.1: must be a store id'],
    [{ storeIds: [A, B, A] }, 'storeIds.2: is listed more than once'],
    [{ storeIds: [A, A.toUpperCase()] }, 'storeIds.1: is listed more than once'],
    [{ storeIds: [A, A, A, B, B] }, 'storeIds.1: is listed more than once; storeIds.4: is listed more than once'],
    [{ storeIds: Array.from({ length: 101 }, () => A) }, 'storeIds: must contain at most 100 stores'],
    // origin
    [{ storeIds: [A], origin: { lat: 90.5, lng: 0 } }, 'origin.lat: must be from -90 to 90'],
    [{ storeIds: [A], origin: { lat: 0, lng: -180.5 } }, 'origin.lng: must be from -180 to 180'],
    [{ storeIds: [A], origin: { lat: 29.2 } }, 'origin.lng: is required'],
    [{ storeIds: [A], origin: {} }, 'origin.lat: is required; origin.lng: is required'],
    [{ storeIds: [A], origin: { lat: '29.2', lng: -81 } }, 'origin.lat: must be a number'],
    [{ storeIds: [A], origin: { lat: Infinity, lng: 0 } }, 'origin.lat: must be from -90 to 90'],
    [{ storeIds: [A], origin: '29.2,-81.045' }, 'origin: must be { lat, lng }'],
    [{ storeIds: [A], origin: [29.2, -81.045] }, 'origin: must be { lat, lng }'],
    // mode
    [{ storeIds: [A], mode: 'cycling' }, 'mode: must be "driving" or "walking"'],
    [{ storeIds: [A], mode: 'Walking' }, 'mode: must be "driving" or "walking"'],
    [{ storeIds: [A], mode: null }, 'mode: must be "driving" or "walking"'],
    // roundTrip
    [{ storeIds: [A], roundTrip: 'true' }, 'roundTrip: must be true or false'],
    [{ storeIds: [A], roundTrip: 1 }, 'roundTrip: must be true or false'],
    [{ storeIds: [A], roundTrip: null }, 'roundTrip: must be true or false'],
    // the body
    [[], 'The request body must be a JSON object'],
    [null, 'The request body must be a JSON object'],
    // all at once
    [{ storeIds: [], origin: { lat: 91, lng: 0 }, mode: 'bike', roundTrip: 'no' }, 'storeIds: must contain at least 1 store; origin.lat: must be from -90 to 90; mode: must be "driving" or "walking"; roundTrip: must be true or false'],
  ])('%p -> 400 %s', (body, message) => {
    expect(refusal(body)).toBe(message);
  });
});

describe('unknownIdsMessage (shared with the chain ids, D-161)', () => {
  it('one id, several, more than 5, and a long one', () => {
    expect(unknownIdsMessage('storeIds', 'store', [A])).toBe(`storeIds: unknown store id "${A}"`);
    expect(unknownIdsMessage('storeIds', 'store', [A, B])).toBe(`storeIds: unknown store ids "${A}", "${B}"`);
    expect(unknownIdsMessage('x', 'y', ['1', '2', '3', '4', '5', '6'])).toBe('x: unknown y ids "1", "2", "3", "4", "5" and 1 more');
    expect(unknownIdsMessage('x', 'y', ['z'.repeat(41)])).toBe(`x: unknown y id "${'z'.repeat(40)}..."`);
  });
});

describe('planStoreRoute: defaults and refusals (fake database)', () => {
  const STORE_A = { id: A, chain_id: 'a', chain_name: 'A', name: 'Store A', address: '', city: '', latitude: 29.21, longitude: -81.03 };
  const STORE_B = { id: B, chain_id: 'b', chain_name: 'B', name: 'Store B', address: '', city: '', latitude: 29.18, longitude: -81.01 };

  function fakeDb(preferences: Record<string, unknown> | null) {
    const sql: string[] = [];
    const db = {
      query: async (text: string, params: unknown[]) => {
        sql.push(text.includes('user_preferences') ? 'preferences' : text.includes('FROM stores') ? 'stores' : text);
        if (text.includes('FROM stores')) return { rows: [STORE_A, STORE_B].filter((s) => (params[0] as string[]).includes(s.id)) };
        return { rows: preferences ? [preferences] : [] };
      },
    } as unknown as Queryable;
    return { db, sql };
  }
  const savedHome = {
    included_chains: [], excluded_chains: [], max_stores: 3, travel_cost_per_km: 0, travel_mode: 'walking',
    home_latitude: 29.2, home_longitude: -81.045, notify_deals: true, deal_threshold_pct: 10,
  };

  it('no origin, no mode: the saved home and the saved mode; a round trip', async () => {
    const { db, sql } = fakeDb(savedHome);
    const route = await planStoreRoute(db, 'u1', { storeIds: [A] });
    expect([route.origin, route.mode, route.roundTrip, route.stops.map((s) => s.name)]).toEqual([{ lat: 29.2, lng: -81.045 }, 'walking', true, ['Store A']]);
    expect(sql).toEqual(['stores', 'preferences']);
  });

  it('origin and mode given: the preferences are not read', async () => {
    const { db, sql } = fakeDb(savedHome);
    const route = await planStoreRoute(db, 'u1', { storeIds: [A, B], origin: { lat: 29.25, lng: -81.1 }, mode: 'driving', roundTrip: false });
    expect([route.origin, route.mode, route.roundTrip, route.returnDistanceKm]).toEqual([{ lat: 29.25, lng: -81.1 }, 'driving', false, 0]);
    expect(sql).toEqual(['stores']);
  });

  it('only the mode given: the saved home; only the origin given: the saved mode', async () => {
    expect((await planStoreRoute(fakeDb(savedHome).db, 'u1', { storeIds: [A], mode: 'driving' })).origin).toEqual({ lat: 29.2, lng: -81.045 });
    expect((await planStoreRoute(fakeDb(savedHome).db, 'u1', { storeIds: [A], origin: { lat: 0, lng: 0 } })).mode).toBe('walking');
  });

  it('origin null counts as absent', async () => {
    expect((await planStoreRoute(fakeDb(savedHome).db, 'u1', { storeIds: [A], origin: null })).origin).toEqual({ lat: 29.2, lng: -81.045 });
  });

  it.each([
    ['no preferences row at all', null],
    ['a row without a home', { ...savedHome, home_latitude: null, home_longitude: null }],
  ])('no origin and %s: 400 with the message; mode defaults to driving otherwise', async (_label, row) => {
    await expect(planStoreRoute(fakeDb(row).db, 'u1', { storeIds: [A] })).rejects.toEqual(new HttpError(400, NO_ORIGIN_MESSAGE));
    expect((await planStoreRoute(fakeDb(row).db, 'u1', { storeIds: [A], origin: { lat: 1, lng: 1 } })).mode).toBe(row ? 'walking' : 'driving');
  });

  it('an unknown store id: 400 naming it, before the origin is looked at', async () => {
    const unknown = '33333333-3333-4333-8333-333333333333';
    const { db, sql } = fakeDb(null);
    const refusal = planStoreRoute(db, 'u1', { storeIds: [A, unknown] });
    await expect(refusal).rejects.toBeInstanceOf(HttpError);
    await expect(refusal).rejects.toMatchObject({ status: 400, message: `storeIds: unknown store id "${unknown}"` });
    expect(sql).toEqual(['stores']);
  });

  it('ids reach the database lower-case, so ids sent in capitals are found', async () => {
    const route = await planStoreRoute(fakeDb(savedHome).db, 'u1', routeRequestSchema.parse({ storeIds: [A.toUpperCase()], origin: { lat: 29.2, lng: -81 } }));
    expect(route.stops.map((s) => s.storeId)).toEqual([A]);
  });

  it('the stores go to planRoute in the order sent (it decides equal-length ties, D-28)', async () => {
    const route = await planStoreRoute(fakeDb(savedHome).db, 'u1', { storeIds: [B, A], origin: { lat: 29.2, lng: -81.02 } });
    expect(route.stops.map((s) => s.storeId).sort()).toEqual([A, B].sort());
  });
});
