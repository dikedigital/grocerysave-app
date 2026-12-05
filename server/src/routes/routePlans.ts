/**
 * `POST /api/routes/optimize` `{ storeIds, origin?, mode?, roundTrip? }` (TECH_SPEC 6.3 **Routes**;
 * decisions D-182 to D-187). Needs a token (declared through the RouteBuilder, D-117). Answers the
 * `RoutePlan` of `planRoute` with 200: it computes, it creates nothing.
 *
 * Order of checks: the body's shape, every field at once (400); then the store ids against the
 * database (400); then the origin, given or saved (400).
 */
import { z } from 'zod';
import type { AppDeps } from '../deps';
import { authUser } from '../middleware/auth';
import { OBJECT_BODY, isUuid, latLng } from '../middleware/validate';
import { TRAVEL_MODES } from '../services/preferences';
import { planStoreRoute } from '../services/routePlans';
import type { RouteBuilder } from './define';

/** Most stores one route may visit (D-182); the catalog has 8. */
export const MAX_ROUTE_STORES = 100;

/**
 * Store ids: a list of 1 to 100 uuids (any case, read lower-case), each at most once (D-182). A
 * malformed id is a 400 here, not a 404: it is a field of the body, not a path (like D-130).
 */
const storeIds = z
  .array(
    z
      .string({ invalid_type_error: 'must be a store id' })
      .refine(isUuid, 'must be a store id')
      .transform((id) => id.toLowerCase()),
    { required_error: 'is required', invalid_type_error: 'must be a list of store ids' },
  )
  .min(1, 'must contain at least 1 store')
  .max(MAX_ROUTE_STORES, `must contain at most ${MAX_ROUTE_STORES} stores`)
  .superRefine((ids, ctx) => {
    // A list that is already too long gets that one message, not one per repeat.
    if (ids.length > MAX_ROUTE_STORES) return;
    const seen = new Set<string>();
    const reported = new Set<string>();
    for (const [index, id] of ids.entries()) {
      // Each repeated id once, at its first repeat.
      if (seen.has(id) && !reported.has(id)) {
        ctx.addIssue({ code: 'custom', path: [index], message: 'is listed more than once' });
        reported.add(id);
      }
      seen.add(id);
    }
  });

export const routeRequestSchema = z.object(
  {
    storeIds,
    /** `{ lat, lng }` in range (D-183); absent or null: the saved home. */
    origin: latLng('must be { lat, lng }').nullable().optional(),
    mode: z.enum(TRAVEL_MODES, { errorMap: () => ({ message: `must be ${TRAVEL_MODES.map((m) => `"${m}"`).join(' or ')}` }) }).optional(),
    roundTrip: z.boolean({ invalid_type_error: 'must be true or false' }).optional(),
  },
  OBJECT_BODY,
);

export function routePlanRoutes(r: RouteBuilder, { pool }: AppDeps): void {
  r.post('/optimize', async (req, res) => {
    const user = authUser(req);
    const input = routeRequestSchema.parse(req.body);
    res.json(await planStoreRoute(pool, user.id, input));
  });
}
