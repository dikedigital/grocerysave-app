/**
 * Preferences without a database (TECH_SPEC 6.3 **Preferences**; decisions D-159 to D-166): the
 * defaults, the row mapping, the upsert parameters, every validation rule of PUT with the exact
 * message the API sends, and the chain-id lookup against a fake database. The HTTP and Postgres side
 * is in server/tests/preferences.test.ts.
 */
import type { ZodError } from 'zod';
import type { Queryable } from '../../db/pool';
import { formatZodError } from '../../middleware/errorHandler';
import {
  DEFAULT_PREFERENCES,
  PREFERENCE_FIELDS,
  defaultPreferences,
  sentFields,
  toPreferences,
  unknownChainIds,
  upsertParameters,
  type PreferencesRow,
} from '../../services/preferences';
import { preferencesPatchSchema, unknownChainsMessage } from '../preferences';

/** The message the API answers with for a body (formatZodError is what the error handler sends). */
function refusal(body: unknown): string | null {
  const result = preferencesPatchSchema.safeParse(body);
  return result.success ? null : formatZodError(result.error as ZodError);
}
const parse = (body: unknown) => preferencesPatchSchema.parse(body);

describe('defaults (TECH_SPEC 6.3, D-159)', () => {
  it('are exactly the spec object', () => {
    expect(defaultPreferences()).toEqual({
      includedChains: [], excludedChains: [], maxStores: 3, travelCostPerKm: 0, travelMode: 'driving',
      home: null, notifyDeals: true, dealThresholdPct: 10,
    });
    expect(Object.keys(defaultPreferences())).toEqual([...PREFERENCE_FIELDS]);
  });

  it('each call is a fresh copy: changing one never changes the next', () => {
    const first = defaultPreferences();
    first.includedChains.push('freshmart');
    first.maxStores = 8;
    expect(defaultPreferences()).toMatchObject({ includedChains: [], maxStores: 3 });
    expect(Object.isFrozen(DEFAULT_PREFERENCES) && Object.isFrozen(DEFAULT_PREFERENCES.includedChains)).toBe(true);
  });
});

describe('toPreferences', () => {
  const row: PreferencesRow = {
    included_chains: ['freshmart'], excluded_chains: ['harvest'], max_stores: 5, travel_cost_per_km: 0.35,
    travel_mode: 'walking', home_latitude: 29.2, home_longitude: -81.045, notify_deals: false, deal_threshold_pct: 12.5,
  };

  it('maps every column to the model, in the model order', () => {
    const prefs = toPreferences(row);
    expect(prefs).toEqual({
      includedChains: ['freshmart'], excludedChains: ['harvest'], maxStores: 5, travelCostPerKm: 0.35, travelMode: 'walking',
      home: { lat: 29.2, lng: -81.045 }, notifyDeals: false, dealThresholdPct: 12.5,
    });
    expect(Object.keys(prefs)).toEqual([...PREFERENCE_FIELDS]);
    expect(prefs.includedChains).not.toBe(row.included_chains);
  });

  it('home is null unless both coordinates are there; zero coordinates are a location; -0 reads as 0', () => {
    expect(toPreferences({ ...row, home_latitude: null, home_longitude: null }).home).toBeNull();
    expect(toPreferences({ ...row, home_latitude: 10, home_longitude: null }).home).toBeNull();
    expect(toPreferences({ ...row, home_latitude: null, home_longitude: 10 }).home).toBeNull();
    expect(toPreferences({ ...row, home_latitude: 0, home_longitude: 0 }).home).toEqual({ lat: 0, lng: 0 });
    expect(Object.is(toPreferences({ ...row, home_latitude: -0, home_longitude: -0 }).home?.lat, 0)).toBe(true);
  });
});

describe('upsert parameters (D-162)', () => {
  it('a first save inserts the defaults with the patch applied, and names only the fields sent', () => {
    expect(upsertParameters('u1', { maxStores: 5 })).toEqual(['u1', [], [], 5, 0, 'driving', null, null, true, 10, ['maxStores']]);
  });

  it('home sets both coordinates; home null clears both and counts as sent', () => {
    expect(upsertParameters('u1', { home: { lat: 1.5, lng: -2 } }).slice(6)).toEqual([1.5, -2, true, 10, ['home']]);
    expect(upsertParameters('u1', { home: null }).slice(6)).toEqual([null, null, true, 10, ['home']]);
  });

  it('a full patch: every value, every field named, in the model order', () => {
    const full = {
      dealThresholdPct: 20, notifyDeals: false, home: { lat: 3, lng: 4 }, travelMode: 'walking' as const,
      travelCostPerKm: 0.5, maxStores: 8, excludedChains: ['b'], includedChains: ['a'],
    };
    expect(upsertParameters('u1', full)).toEqual(['u1', ['a'], ['b'], 8, 0.5, 'walking', 3, 4, false, 20, [...PREFERENCE_FIELDS]]);
  });

  it('a key whose value is undefined is not sent', () => {
    expect(sentFields({ maxStores: undefined, notifyDeals: false })).toEqual(['notifyDeals']);
    expect(upsertParameters('u1', { maxStores: undefined })[3]).toBe(3);
    expect(sentFields({})).toEqual([]);
  });
});

describe('PUT body: what is accepted (TECH_SPEC 6.3)', () => {
  it('{} and unknown keys: nothing to change (unknown keys are dropped)', () => {
    expect(parse({})).toEqual({});
    expect(parse({ userId: 'x', foo: 1, maxstores: 5 })).toEqual({});
  });

  it.each([
    ['maxStores 1', { maxStores: 1 }, { maxStores: 1 }],
    ['maxStores 8', { maxStores: 8 }, { maxStores: 8 }],
    ['maxStores 3.0 (an integer in JSON)', JSON.parse('{"maxStores":3.0}'), { maxStores: 3 }],
    ['travelCostPerKm 0', { travelCostPerKm: 0 }, { travelCostPerKm: 0 }],
    ['travelCostPerKm 0.35', { travelCostPerKm: 0.35 }, { travelCostPerKm: 0.35 }],
    ['travelCostPerKm -0 (is 0, not negative)', { travelCostPerKm: -0 }, { travelCostPerKm: 0 }],
    ['travelCostPerKm the column maximum', { travelCostPerKm: 99999999.99 }, { travelCostPerKm: 99999999.99 }],
    ['dealThresholdPct 0', { dealThresholdPct: 0 }, { dealThresholdPct: 0 }],
    ['dealThresholdPct 100', { dealThresholdPct: 100 }, { dealThresholdPct: 100 }],
    ['dealThresholdPct 12.5', { dealThresholdPct: 12.5 }, { dealThresholdPct: 12.5 }],
    ['home at the limits', { home: { lat: 90, lng: -180 } }, { home: { lat: 90, lng: -180 } }],
    ['home at the other limits', { home: { lat: -90, lng: 180 } }, { home: { lat: -90, lng: 180 } }],
    ['home 0, 0', { home: { lat: 0, lng: 0 } }, { home: { lat: 0, lng: 0 } }],
    ['home with an extra key (dropped)', { home: { lat: 29.2, lng: -81.045, label: 'x' } }, { home: { lat: 29.2, lng: -81.045 } }],
    ['home null (clears)', { home: null }, { home: null }],
    ['travelMode driving', { travelMode: 'driving' }, { travelMode: 'driving' }],
    ['travelMode walking', { travelMode: 'walking' }, { travelMode: 'walking' }],
    ['notifyDeals false', { notifyDeals: false }, { notifyDeals: false }],
    ['notifyDeals true', { notifyDeals: true }, { notifyDeals: true }],
    ['includedChains []', { includedChains: [] }, { includedChains: [] }],
    ['chain ids: duplicates removed, first kept', { excludedChains: ['b', 'a', 'b', 'a'] }, { excludedChains: ['b', 'a'] }],
  ])('%s', (_label, body, expected) => {
    expect(parse(body)).toEqual(expected);
  });

  it('100 chain ids (the most) are accepted', () => {
    const ids = Array.from({ length: 100 }, (_, i) => `c${i}`);
    expect(parse({ includedChains: ids })).toEqual({ includedChains: ids });
  });

  it('rounds as stored: travel cost to cents, threshold to 2 decimals, half away from zero (D-160)', () => {
    expect(parse({ travelCostPerKm: 0.125 }).travelCostPerKm).toBe(0.13);
    expect(parse({ travelCostPerKm: 1.005 }).travelCostPerKm).toBe(1.01);
    expect(parse({ travelCostPerKm: 0.004 }).travelCostPerKm).toBe(0);
    expect(parse({ dealThresholdPct: 12.345 }).dealThresholdPct).toBe(12.35);
    expect(parse({ dealThresholdPct: 99.996 }).dealThresholdPct).toBe(100);
    expect(Object.is(parse({ home: { lat: -0, lng: -0 } }).home?.lat, 0)).toBe(true);
  });
});

describe('PUT body: every rule has its 400 and its message (TECH_SPEC 6.3)', () => {
  it.each([
    // maxStores: an integer in 1..8
    [{ maxStores: 0 }, 'maxStores: must be a whole number from 1 to 8'],
    [{ maxStores: 9 }, 'maxStores: must be a whole number from 1 to 8'],
    [{ maxStores: -1 }, 'maxStores: must be a whole number from 1 to 8'],
    [{ maxStores: 2.5 }, 'maxStores: must be a whole number from 1 to 8'],
    [{ maxStores: Infinity }, 'maxStores: must be a whole number from 1 to 8'],
    [{ maxStores: '3' }, 'maxStores: must be a number'],
    [{ maxStores: null }, 'maxStores: must be a number'],
    [{ maxStores: true }, 'maxStores: must be a number'],
    [{ maxStores: [3] }, 'maxStores: must be a number'],
    // travelCostPerKm: not negative
    [{ travelCostPerKm: -0.01 }, 'travelCostPerKm: must be 0 or more'],
    [{ travelCostPerKm: -0.001 }, 'travelCostPerKm: must be 0 or more'],
    [{ travelCostPerKm: -Infinity }, 'travelCostPerKm: must be 0 or more'],
    [{ travelCostPerKm: 100000000 }, 'travelCostPerKm: must be at most 99999999.99'],
    [{ travelCostPerKm: 99999999.995 }, 'travelCostPerKm: must be at most 99999999.99'],
    [{ travelCostPerKm: Infinity }, 'travelCostPerKm: must be at most 99999999.99'],
    [{ travelCostPerKm: '0.5' }, 'travelCostPerKm: must be a number'],
    [{ travelCostPerKm: null }, 'travelCostPerKm: must be a number'],
    // dealThresholdPct: 0..100
    [{ dealThresholdPct: -0.01 }, 'dealThresholdPct: must be from 0 to 100'],
    [{ dealThresholdPct: -5 }, 'dealThresholdPct: must be from 0 to 100'],
    [{ dealThresholdPct: 100.01 }, 'dealThresholdPct: must be from 0 to 100'],
    [{ dealThresholdPct: 100.004 }, 'dealThresholdPct: must be from 0 to 100'],
    [{ dealThresholdPct: 1000 }, 'dealThresholdPct: must be from 0 to 100'],
    [{ dealThresholdPct: Infinity }, 'dealThresholdPct: must be from 0 to 100'],
    [{ dealThresholdPct: '10' }, 'dealThresholdPct: must be a number'],
    [{ dealThresholdPct: null }, 'dealThresholdPct: must be a number'],
    // home: both coordinates, in range, or null
    [{ home: { lat: 90.0001, lng: 0 } }, 'home.lat: must be from -90 to 90'],
    [{ home: { lat: -91, lng: 0 } }, 'home.lat: must be from -90 to 90'],
    [{ home: { lat: 0, lng: 180.5 } }, 'home.lng: must be from -180 to 180'],
    [{ home: { lat: 0, lng: -181 } }, 'home.lng: must be from -180 to 180'],
    [{ home: { lat: 100, lng: 200 } }, 'home.lat: must be from -90 to 90; home.lng: must be from -180 to 180'],
    [{ home: { lat: Infinity, lng: 0 } }, 'home.lat: must be from -90 to 90'],
    [{ home: { lat: 29.2 } }, 'home.lng: is required'],
    [{ home: { lng: -81.045 } }, 'home.lat: is required'],
    [{ home: {} }, 'home.lat: is required; home.lng: is required'],
    [{ home: { lat: null, lng: null } }, 'home.lat: must be a number; home.lng: must be a number'],
    [{ home: { lat: '29.2', lng: '-81.045' } }, 'home.lat: must be a number; home.lng: must be a number'],
    [{ home: '29.2,-81.045' }, 'home: must be { lat, lng } or null'],
    [{ home: [29.2, -81.045] }, 'home: must be { lat, lng } or null'],
    [{ home: true }, 'home: must be { lat, lng } or null'],
    [{ home: 0 }, 'home: must be { lat, lng } or null'],
    // travelMode: driving or walking, exactly
    [{ travelMode: 'Driving' }, 'travelMode: must be "driving" or "walking"'],
    [{ travelMode: 'cycling' }, 'travelMode: must be "driving" or "walking"'],
    [{ travelMode: '' }, 'travelMode: must be "driving" or "walking"'],
    [{ travelMode: ' walking' }, 'travelMode: must be "driving" or "walking"'],
    [{ travelMode: null }, 'travelMode: must be "driving" or "walking"'],
    [{ travelMode: 1 }, 'travelMode: must be "driving" or "walking"'],
    // notifyDeals: a boolean
    [{ notifyDeals: 'true' }, 'notifyDeals: must be true or false'],
    [{ notifyDeals: 'yes' }, 'notifyDeals: must be true or false'],
    [{ notifyDeals: 1 }, 'notifyDeals: must be true or false'],
    [{ notifyDeals: 0 }, 'notifyDeals: must be true or false'],
    [{ notifyDeals: null }, 'notifyDeals: must be true or false'],
    // chain lists: lists of text (existence is checked against the database afterwards)
    [{ includedChains: 'freshmart' }, 'includedChains: must be a list of chain ids'],
    [{ includedChains: null }, 'includedChains: must be a list of chain ids'],
    [{ includedChains: { 0: 'freshmart' } }, 'includedChains: must be a list of chain ids'],
    [{ excludedChains: ['freshmart', 7] }, 'excludedChains.1: must be a chain id (text)'],
    [{ excludedChains: [null] }, 'excludedChains.0: must be a chain id (text)'],
    // the body itself
    [[], 'The request body must be a JSON object'],
    [[{ maxStores: 5 }], 'The request body must be a JSON object'],
    [null, 'The request body must be a JSON object'],
    // several problems at once are reported together
    [{ maxStores: 0, travelMode: 'bike', notifyDeals: 'no' }, 'maxStores: must be a whole number from 1 to 8; travelMode: must be "driving" or "walking"; notifyDeals: must be true or false'],
  ])('%p -> 400 %s', (body, message) => {
    expect(refusal(body)).toBe(message);
  });

  it('101 chain ids -> 400 includedChains: must contain at most 100 chain ids', () => {
    expect(refusal({ includedChains: Array.from({ length: 101 }, (_, i) => `c${i}`) })).toBe('includedChains: must contain at most 100 chain ids');
  });

  it('a valid field next to an invalid one does not get through', () => {
    expect(refusal({ maxStores: 5, travelMode: 'bike' })).toBe('travelMode: must be "driving" or "walking"');
  });
});

describe('unknown chain ids (D-161)', () => {
  it('the message names the field, quotes each id, and cuts long lists and long ids', () => {
    expect(unknownChainsMessage('includedChains', ['nope'])).toBe('includedChains: unknown chain id "nope"');
    expect(unknownChainsMessage('excludedChains', ['a', 'B'])).toBe('excludedChains: unknown chain ids "a", "B"');
    expect(unknownChainsMessage('includedChains', ['1', '2', '3', '4', '5', '6', '7'])).toBe(
      'includedChains: unknown chain ids "1", "2", "3", "4", "5" and 2 more',
    );
    expect(unknownChainsMessage('includedChains', ['x'.repeat(41)])).toBe(`includedChains: unknown chain id "${'x'.repeat(40)}..."`);
    expect(unknownChainsMessage('includedChains', ['a"b\n'])).toBe('includedChains: unknown chain id "a\\"b\\n"');
  });

  /** A database that knows some chain ids and records what it was asked. */
  function fakeDb(known: string[]) {
    const calls: Array<{ sql: string; params: unknown[] }> = [];
    const db = {
      query: async (sql: string, params: unknown[]) => {
        calls.push({ sql, params });
        const asked = params[0] as string[];
        return { rows: known.filter((id) => asked.includes(id)).map((id) => ({ id })) };
      },
    } as unknown as Queryable;
    return { db, calls };
  }

  it('one query for all ids; the unknown ones come back once each, in the order given', async () => {
    const { db, calls } = fakeDb(['freshmart', 'harvest']);
    expect(await unknownChainIds(db, ['zeta', 'freshmart', 'alpha', 'zeta', 'harvest'])).toEqual(['zeta', 'alpha']);
    expect(calls).toEqual([{ sql: 'SELECT id FROM chains WHERE id = ANY($1::text[])', params: [['zeta', 'freshmart', 'alpha', 'harvest']] }]);
  });

  it('ids are exact: another case is another id', async () => {
    const { db } = fakeDb(['freshmart']);
    expect(await unknownChainIds(db, ['FreshMart', 'freshmart ', 'freshmart'])).toEqual(['FreshMart', 'freshmart ']);
  });

  it('an id with a control character (NUL) or over 100 characters is unknown without being sent to Postgres', async () => {
    const { db, calls } = fakeDb(['freshmart']);
    expect(await unknownChainIds(db, ['fresh\u0000mart', 'x'.repeat(101), 'freshmart'])).toEqual(['fresh\u0000mart', 'x'.repeat(101)]);
    expect(calls[0].params).toEqual([['freshmart']]);
    const none = fakeDb([]);
    expect(await unknownChainIds(none.db, ['\u0000'])).toEqual(['\u0000']);
    expect(none.calls).toEqual([]);
  });

  it('no ids: no query', async () => {
    const { db, calls } = fakeDb(['freshmart']);
    expect(await unknownChainIds(db, [])).toEqual([]);
    expect(calls).toEqual([]);
  });
});
