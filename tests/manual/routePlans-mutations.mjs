/**
 * The deliberate-bug check for POST /api/routes/optimize (D-182 to D-187): each bug must make
 * server/tests/routePlans.test.ts (api) or server/src/routes/__tests__/routePlans.test.ts (unit) fail.
 *
 *   node tests/manual/routePlans-mutations.mjs             # needs Postgres and TEST_DATABASE_URL; about 2 minutes
 *   node tests/manual/routePlans-mutations.mjs --only unit
 */
import { runMutations } from './mutation-runner.mjs';

const ROUTE = 'server/src/routes/routePlans.ts';
const SERVICE = 'server/src/services/routePlans.ts';

runMutations(
  [
    // The body
    ['unit', 'an empty list accepted', ROUTE, "  .min(1, 'must contain at least 1 store')\n", ''],
    ['unit', 'no limit on the number of stores', ROUTE, '  .max(MAX_ROUTE_STORES, `must contain at most ${MAX_ROUTE_STORES} stores`)\n', ''],
    ['unit', 'a store listed twice accepted', ROUTE, "      if (seen.has(id) && !reported.has(id)) {", '      if (false) {'],
    ['unit', 'store ids not checked to be uuids', ROUTE, "      .refine(isUuid, 'must be a store id')\n", ''],
    ['unit', 'store ids not read lower-case', ROUTE, '      .transform((id) => id.toLowerCase()),', '      .transform((id) => id),'],
    ['unit', 'the origin not range-checked', ROUTE, "    origin: latLng('must be { lat, lng }').nullable().optional(),", "    origin: z.object({ lat: z.number(), lng: z.number() }).nullable().optional(),"],
    ['unit', 'origin null refused', ROUTE, "    origin: latLng('must be { lat, lng }').nullable().optional(),", "    origin: latLng('must be { lat, lng }').optional(),"],
    ['unit', 'any mode accepted', ROUTE, "    mode: z.enum(TRAVEL_MODES, { errorMap: () => ({ message: `must be ${TRAVEL_MODES.map((m) => `\"${m}\"`).join(' or ')}` }) }).optional(),", '    mode: z.string().optional(),'],
    ['unit', 'roundTrip coerced from text', ROUTE, "    roundTrip: z.boolean({ invalid_type_error: 'must be true or false' }).optional(),", "    roundTrip: z.coerce.boolean().optional(),"],
    // The defaults and refusals of the service
    ['unit', 'the saved home not used', SERVICE, '    origin ??= preferences.home;\n', ''],
    ['unit', 'the saved mode not used (always driving)', SERVICE, '    mode ??= preferences.travelMode;', "    mode ??= 'driving';"],
    ['unit', 'roundTrip false by default', SERVICE, 'roundTrip: input.roundTrip ?? true', 'roundTrip: input.roundTrip ?? false'],
    ['unit', 'no origin anywhere: a guess at 0, 0 instead of a 400', SERVICE, '  if (origin === null) throw badRequest(NO_ORIGIN_MESSAGE);', '  origin ??= { lat: 0, lng: 0 };'],
    ['unit', 'unknown store ids not refused', SERVICE, '  if (unknown.length > 0) throw badRequest', '  if (false) throw badRequest'],
    ['unit', 'the preferences always read', SERVICE, '  if (origin === null || mode === undefined) {', '  if (true) {'],
    // Over HTTP
    ['api', 'the route public (no token needed)', ROUTE, "  r.post('/optimize', async (req, res) => {\n    const user = authUser(req);", "  r.public.post('/optimize', async (req, res) => {\n    const user = { id: '00000000-0000-4000-8000-000000000000' };"],
    ['api', '201 instead of 200', ROUTE, '    res.json(await planStoreRoute(pool, user.id, input));', '    res.status(201).json(await planStoreRoute(pool, user.id, input));'],
    ['api', 'the stores given in another order to planRoute', SERVICE, 'input.storeIds.map((id) => stores.get(id)!)', '[...stores.values()]'],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern server/src/routes/__tests__/routePlans.test.ts',
    api: 'npx jest --selectProjects api --runInBand --testPathPattern server/tests/routePlans.test.ts',
  },
);
