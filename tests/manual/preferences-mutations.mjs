/**
 * The deliberate-bug check for the preferences round (D-159 to D-166): plants one bug at a time in
 * the preferences code, runs the tests that should notice it, and restores the file. Every bug must
 * be "caught" (the tests fail); a "SURVIVED" bug is a gap in the tests.
 *
 *   node tests/manual/preferences-mutations.mjs                # unit and api bugs (needs Jest, Postgres, TEST_DATABASE_URL)
 *   node tests/manual/preferences-mutations.mjs --only unit    # only the bugs the unit tests must catch (no database)
 *   node tests/manual/preferences-mutations.mjs --unit-cmd "<command>" --api-cmd "<command>"
 *
 * The files are restored after each bug, and also on Ctrl+C. Exit 1 when a bug survives or a
 * pattern is not found (the code changed: update this list).
 */
import { runMutations } from './mutation-runner.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const commands = {
  unit: option('--unit-cmd', 'npx jest --selectProjects unit --testPathPattern server/src/routes/__tests__/preferences.test.ts'),
  api: option('--api-cmd', 'npx jest --selectProjects api --runInBand --testPathPattern server/tests/preferences.test.ts'),
};

const ROUTE = 'server/src/routes/preferences.ts';
const SERVICE = 'server/src/services/preferences.ts';
const VALIDATE = 'server/src/middleware/validate.ts';

/** [project whose tests must catch it, label, file, exact text, replacement]. */
const MUTATIONS = [
  ['unit', 'maxStores up to 9', SERVICE, 'export const MAX_STORES = 8;', 'export const MAX_STORES = 9;'],
  ['unit', 'maxStores not required to be an integer', ROUTE, '(value) => Number.isInteger(value) && value >= MIN_STORES', '(value) => value >= MIN_STORES'],
  ['unit', 'travel cost: sign checked after rounding (-0.001 accepted)', ROUTE, '  if (value < 0) {\n    ctx.addIssue({ code: \'custom\', message: \'must be 0 or more\' });', '  if (roundCents(value) < 0) {\n    ctx.addIssue({ code: \'custom\', message: \'must be 0 or more\' });'],
  ['unit', 'travel cost: no upper limit', ROUTE, '  if (!(value <= MAX_TRAVEL_COST_PER_KM)) {', '  if (false) {'],
  ['unit', 'travel cost not rounded to cents', ROUTE, '  return roundCents(value);', '  return value;'],
  ['unit', 'threshold: range checked after rounding (100.004 accepted)', ROUTE, '  if (!(value >= 0 && value <= MAX_DEAL_THRESHOLD_PCT)) {', '  if (!(roundTo(value, 2) >= 0 && roundTo(value, 2) <= MAX_DEAL_THRESHOLD_PCT)) {'],
  ['unit', 'threshold: no upper limit', ROUTE, 'value >= 0 && value <= MAX_DEAL_THRESHOLD_PCT', 'value >= 0'],
  ['unit', 'latitude allowed to 180', VALIDATE, '{ lat: coordinate(90), lng: coordinate(180) }', '{ lat: coordinate(180), lng: coordinate(180) }'],
  ['unit', 'longitude limited to 90', VALIDATE, '{ lat: coordinate(90), lng: coordinate(180) }', '{ lat: coordinate(90), lng: coordinate(90) }'],
  ['unit', 'a coordinate may be missing', VALIDATE, '{ lat: coordinate(90), lng: coordinate(180) }', '{ lat: coordinate(90).optional(), lng: coordinate(180).optional() }'],
  ['unit', 'home null refused', ROUTE, "const home = latLng('must be { lat, lng } or null').nullable();", "const home = latLng('must be { lat, lng } or null');"],
  ['unit', 'another travel mode accepted ("Driving")', SERVICE, "export const TRAVEL_MODES = ['driving', 'walking'] as const", "export const TRAVEL_MODES = ['driving', 'walking', 'Driving'] as const"],
  ['unit', 'notifyDeals coerced ("true", 1 accepted)', ROUTE, "const notifyDeals = z.boolean({ invalid_type_error: 'must be true or false' });", "const notifyDeals = z.coerce.boolean({ invalid_type_error: 'must be true or false' });"],
  ['unit', 'chain ids not de-duplicated', ROUTE, '  .transform((ids) => [...new Set(ids)]);', '  .transform((ids) => ids);'],
  ['unit', 'chain lists not limited', ROUTE, '  .max(MAX_CHAIN_IDS, ', '  .max(100000, '],
  ['unit', 'unknown keys rejected instead of ignored', ROUTE, '  OBJECT_BODY,\n);\n\n/** `includedChains: unknown', '  OBJECT_BODY,\n).strict();\n\n/** `includedChains: unknown'],
  ['unit', 'unknown ids: long ids not cut in the message', VALIDATE, 'characters(id) > MAX_ECHOED_ID ?', 'false ?'],
  ['unit', 'defaults: maxStores 4', SERVICE, '  maxStores: 3,\n  travelCostPerKm: 0,', '  maxStores: 4,\n  travelCostPerKm: 0,'],
  ['unit', 'a half home (one coordinate) read as a location', SERVICE, 'row.home_latitude === null || row.home_longitude === null ?', 'row.home_latitude === null && row.home_longitude === null ?'],
  ['unit', 'every field named as sent (the merge overwrites everything)', SERVICE, '  return PREFERENCE_FIELDS.filter((field) => patch[field] !== undefined);', '  return [...PREFERENCE_FIELDS];'],
  ['unit', 'home null stores 0, 0', SERVICE, '    full.home ? full.home.lat : null,\n    full.home ? full.home.lng : null,', '    full.home ? full.home.lat : 0,\n    full.home ? full.home.lng : 0,'],
  ['unit', 'a NUL chain id sent to Postgres', SERVICE, '(id) => id.length <= MAX_CHAIN_ID_LENGTH && !hasControlCharacters(id)', '(id) => id.length <= MAX_CHAIN_ID_LENGTH'],
  ['unit', 'chain ids compared ignoring case', SERVICE, "  return distinct.filter((id) => !known.has(id));", "  return distinct.filter((id) => !known.has(id) && ![...known].some((k) => k.toLowerCase() === id.toLowerCase()));"],
  // Bugs only the database can show.
  ['api', 'the merge keeps nothing: every column overwritten', SERVICE, "  max_stores         = CASE WHEN 'maxStores'        = ANY($11::text[]) THEN EXCLUDED.max_stores         ELSE p.max_stores         END,", '  max_stores         = EXCLUDED.max_stores,'],
  ['api', 'home cleared by every save', SERVICE, "  home_latitude      = CASE WHEN 'home'             = ANY($11::text[]) THEN EXCLUDED.home_latitude      ELSE p.home_latitude      END,", '  home_latitude      = EXCLUDED.home_latitude,'],
  ['api', 'chain existence not checked', ROUTE, '    if (problems.length > 0) throw badRequest', '    if (false) throw badRequest'],
  ['api', 'GET writes a row with the defaults', SERVICE, "  return rows[0] ? toPreferences(rows[0]) : defaultPreferences();", "  if (rows[0]) return toPreferences(rows[0]);\n  await db.query('INSERT INTO user_preferences (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [userId]);\n  return defaultPreferences();"],
  ['api', 'read-merge-write in JavaScript (loses concurrent saves)', SERVICE, "  const { rows } = await db.query<PreferencesRow>(UPSERT_PREFERENCES_SQL, upsertParameters(userId, patch));", "  const current = await getPreferences(db, userId);\n  await new Promise((resolve) => setTimeout(resolve, 20));\n  const merged = { ...current, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) };\n  const { rows } = await db.query<PreferencesRow>(UPSERT_PREFERENCES_SQL, upsertParameters(userId, merged));"],
  ['api', '{} writes a row', ROUTE, '    if (changed.length === 0) {', '    if (false) {'],
  ['api', 'the log carries the values', ROUTE, "{ userId: user.id, changed });", "{ userId: user.id, changed, patch });"],
  ['api', 'mass assignment: the user id taken from the body', ROUTE, '    const saved = await savePreferences(pool, user.id, patch);', '    const saved = await savePreferences(pool, (req.body as { userId?: string }).userId ?? user.id, patch);'],
];

runMutations(MUTATIONS, commands);
