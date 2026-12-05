/**
 * The deliberate-bug check for GET /api/lists/:id/optimization (D-175 to D-181): each bug must make
 * server/tests/optimization.test.ts (api) or server/src/services/__tests__/optimization.test.ts (unit) fail.
 *
 *   node tests/manual/optimization-mutations.mjs           # needs Postgres and TEST_DATABASE_URL; about 4 minutes
 *   node tests/manual/optimization-mutations.mjs --only unit
 */
import { runMutations } from './mutation-runner.mjs';

const SERVICE = 'server/src/services/optimization.ts';
const ROUTE = 'server/src/routes/optimization.ts';

runMutations(
  [
    // Options: saved values and overrides (D-176)
    ['unit', 'the query ignored for maxStores', SERVICE, 'maxStores: clampStores(overrides.maxStores ?? preferences.maxStores)', 'maxStores: clampStores(preferences.maxStores)'],
    ['unit', 'the query ignored for the travel cost', SERVICE, 'Math.max(0, overrides.travelCostPerKm ?? preferences.travelCostPerKm)', 'Math.max(0, preferences.travelCostPerKm)'],
    ['unit', 'the saved preferences ignored (defaults instead)', SERVICE, 'maxStores: clampStores(overrides.maxStores ?? preferences.maxStores)', 'maxStores: clampStores(overrides.maxStores ?? 3)'],
    ['unit', 'the home dropped', SERVICE, 'home: preferences.home ? { lat: preferences.home.lat, lng: preferences.home.lng } : null,', 'home: null,'],
    ['unit', 'the travel mode fixed to driving', SERVICE, '    travelMode: preferences.travelMode,', "    travelMode: 'driving',"],
    // Clamps (D-177)
    ['unit', 'maxStores not clamped above', SERVICE, 'return Math.min(MAX_STORES, Math.max(MIN_STORES, Math.floor(value)));', 'return Math.max(MIN_STORES, Math.floor(value));'],
    ['unit', 'maxStores not clamped below', SERVICE, 'return Math.min(MAX_STORES, Math.max(MIN_STORES, Math.floor(value)));', 'return Math.min(MAX_STORES, Math.floor(value));'],
    ['unit', 'maxStores rounded instead of rounded down', SERVICE, 'Math.max(MIN_STORES, Math.floor(value))', 'Math.max(MIN_STORES, Math.round(value))'],
    ['unit', 'a negative travel cost kept', SERVICE, 'Math.max(0, overrides.travelCostPerKm ?? preferences.travelCostPerKm)', '(overrides.travelCostPerKm ?? preferences.travelCostPerKm)'],
    ['unit', 'the travel cost not rounded to cents', ROUTE, '    .transform((value) => roundCents(value))', '    .transform((value) => value)'],
    // Non-numeric values (D-177)
    ['unit', 'any text read with Number()', ROUTE, "    .refine((text) => DECIMAL.test(text), 'must be a number')", ''],
    ['unit', 'hexadecimal accepted', ROUTE, 'const DECIMAL = /^[+-]?(\\d+(\\.\\d*)?|\\.\\d+)([eE][+-]?\\d+)?$/;', 'const DECIMAL = /^([+-]?(\\d+(\\.\\d*)?|\\.\\d+)([eE][+-]?\\d+)?|0x[0-9a-f]+)$/i;'],
    ['unit', 'no upper limit on the travel cost', ROUTE, '.refine((value) => !(value > MAX_TRAVEL_COST_PER_KM), `must be at most ${MAX_TRAVEL_COST_PER_KM}`)', ''],
    ['unit', 'the first of a repeated key used', ROUTE, "    .string({ invalid_type_error: 'must be a number' })", "    .preprocess((v) => (Array.isArray(v) ? v[0] : v), z.string({ invalid_type_error: 'must be a number' }))"],
    // The flag on plan lines (D-169)
    ['unit', 'the flag not put on plan lines', SERVICE, 'unitMismatch: mismatches.get(line.key) ?? null', 'unitMismatch: null'],
    ['unit', 'only the best plan flagged', SERVICE, '    cheapestSingleStore: flag(result.cheapestSingleStore),', '    cheapestSingleStore: result.cheapestSingleStore,'],
    // Stores and access
    ['api', 'stores not filtered by the preferences', 'server/src/services/basket.ts', 'const stores = preferences ? filterStores(allStores, preferences) : allStores;', 'const stores = allStores;'],
    ['api', 'the query checked before the list (400 on someone else\'s list)', ROUTE, '      if (!(await findVisibleList(pool, user.id, id))) throw notFound(LIST_NOT_FOUND);\n      throw query.error;', '      throw query.error;'],
    ['api', 'the overrides saved as preferences', SERVICE, '  const options = planOptions(basket.preferences, overrides);', "  const options = planOptions(basket.preferences, overrides);\n  await db.query('UPDATE user_preferences SET max_stores = $2 WHERE user_id = $1', [userId, options.maxStores]);"],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern server/src/services/__tests__/optimization.test.ts',
    api: 'npx jest --selectProjects api --runInBand --testPathPattern server/tests/optimization.test.ts',
  },
);
