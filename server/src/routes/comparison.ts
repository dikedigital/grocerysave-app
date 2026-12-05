/**
 * `GET /api/lists/:id/comparison[?allStores=true]` (TECH_SPEC 6.3; decisions D-168 to D-174). Needs a
 * token (declared through the RouteBuilder, D-117).
 *
 * Order of checks, as for every list route (D-129): the id is a uuid and the list is visible (else
 * 404 `List not found`), then the query string (400). So a bad `allStores` on someone else's list is
 * a 404: nothing about the list is revealed.
 */
import type { Request } from 'express';
import { z } from 'zod';
import type { AppDeps } from '../deps';
import { notFound } from '../httpError';
import { authUser } from '../middleware/auth';
import { pathId } from '../middleware/validate';
import { compareList } from '../services/comparison';
import { findVisibleList } from '../services/lists';
import type { RouteBuilder } from './define';
import { LIST_NOT_FOUND } from './lists';

/**
 * `allStores` is absent, `true` or `false`, exactly (D-171). The client sends `allStores=true` or
 * nothing; anything else (`1`, `yes`, `TRUE`, an empty value, the key twice) is a 400 rather than a
 * silent guess. Other query keys are ignored.
 */
export const comparisonQuerySchema = z.object({
  allStores: z
    .enum(['true', 'false'], { errorMap: () => ({ message: 'must be "true" or "false"' }) })
    .optional()
    .transform((value) => value === 'true'),
});

export function comparisonRoutes(r: RouteBuilder, { pool }: AppDeps): void {
  const listId = (req: Request) => pathId(req.params.id, LIST_NOT_FOUND);

  r.get('/:id/comparison', async (req, res) => {
    const user = authUser(req);
    const id = listId(req);
    const query = comparisonQuerySchema.safeParse(req.query);
    if (!query.success) {
      // 404 before 400 (D-129, D-173): a bad query on a list the caller cannot see is a 404. Only
      // this path pays for the extra visibility query.
      if (!(await findVisibleList(pool, user.id, id))) throw notFound(LIST_NOT_FOUND);
      throw query.error;
    }
    const comparison = await compareList(pool, user.id, id, { allStores: query.data.allStores });
    if (!comparison) throw notFound(LIST_NOT_FOUND);
    res.json(comparison);
  });
}
