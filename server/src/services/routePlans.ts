/**
 * A route through chosen stores (TECH_SPEC 6.3 **Routes**, 5.5; decisions D-182 to D-187):
 * `planRoute` with the stores looked up by id, the origin defaulting to the caller's saved home, the
 * mode to the saved travel mode, and a round trip by default.
 */
import type { LatLng, RoutePlan, TravelMode } from '../../../src/models';
import { planRoute } from '../../../src/utils/route';
import type { Queryable } from '../db/pool';
import { badRequest } from '../httpError';
import { unknownIdsMessage } from '../middleware/validate';
import { findStoresById } from './catalog';
import { getPreferences } from './preferences';

/** A validated request: distinct lower-case store ids, and the optional fields as sent. */
export interface RouteInput {
  storeIds: string[];
  /** Absent or null: the saved home. */
  origin?: LatLng | null;
  /** Absent: the saved travel mode. */
  mode?: TravelMode;
  /** Absent: true. */
  roundTrip?: boolean;
}

export const NO_ORIGIN_MESSAGE = 'origin: give an origin, or save a home location in your preferences';

/**
 * The route, or a 400 for an unknown store id or when there is neither an origin nor a saved home
 * (D-184). The stores are passed to `planRoute` in the order sent, which decides between equally short
 * orders (D-28). The caller's chain preferences do not apply: the stores are the ones asked for
 * (D-185). At most 3 statements: the token's user, the stores, and the preferences only when the
 * origin or the mode is missing (D-187).
 */
export async function planStoreRoute(db: Queryable, userId: string, input: RouteInput): Promise<RoutePlan> {
  const stores = await findStoresById(db, input.storeIds);
  const unknown = input.storeIds.filter((id) => !stores.has(id));
  if (unknown.length > 0) throw badRequest(unknownIdsMessage('storeIds', 'store', unknown));

  let origin = input.origin ?? null;
  let mode = input.mode;
  if (origin === null || mode === undefined) {
    const preferences = await getPreferences(db, userId);
    origin ??= preferences.home;
    mode ??= preferences.travelMode;
  }
  if (origin === null) throw badRequest(NO_ORIGIN_MESSAGE);

  return planRoute(origin, input.storeIds.map((id) => stores.get(id)!), { mode, roundTrip: input.roundTrip ?? true });
}
