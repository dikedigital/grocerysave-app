/**
 * `GET /api/deals` (TECH_SPEC 6.3 **Deals**; decisions D-208 to D-214): the price drops on the products
 * of the lists the caller can see, with the caller's deal threshold and chain preferences, names added,
 * best first. Needs a token (D-117).
 */
import type { AppDeps } from '../deps';
import { authUser } from '../middleware/auth';
import { dealsForUser } from '../services/deals';
import type { RouteBuilder } from './define';

export function dealRoutes(r: RouteBuilder, { pool }: AppDeps): void {
  r.get('/', async (req, res) => {
    res.json(await dealsForUser(pool, authUser(req).id));
  });
}
