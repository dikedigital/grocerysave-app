/**
 * `GET /api/lists/:id/optimization[?maxStores=&travelCostPerKm=]` (TECH_SPEC 6.3; decisions D-175 to
 * D-181). Needs a token (declared through the RouteBuilder, D-117).
 *
 * Order of checks, as for every list route (D-129, D-173): the id is a uuid and the list is visible
 * (else 404 `List not found`), then the query string (400).
 */
import type { Request } from 'express';
import { z } from 'zod';
import { roundCents } from '../../../src/utils/money';
import type { AppDeps } from '../deps';
import { notFound } from '../httpError';
import { authUser } from '../middleware/auth';
import { pathId } from '../middleware/validate';
import { findVisibleList } from '../services/lists';
import { optimizeList } from '../services/optimization';
import { MAX_TRAVEL_COST_PER_KM } from '../services/preferences';
import type { RouteBuilder } from './define';
import { LIST_NOT_FOUND } from './lists';

/**
 * A decimal number as written in a URL (D-177): optional sign, digits with an optional fraction, an
 * optional exponent. Not: an empty value, spaces, `0x10`, `1,5`, `Infinity`, `NaN`, `3abc`.
 */
const DECIMAL = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;

/** One query value that is a decimal number (a repeated key is a list, so it is refused too). */
const numberText = () =>
  z
    .string({ invalid_type_error: 'must be a number' })
    .refine((text) => DECIMAL.test(text), 'must be a number')
    .transform(Number);

/**
 * `maxStores`: any decimal number; clamping to 1..8 (rounding down) is the service's job (D-177), so
 * `0`, `-5`, `9`, `2.7` and even `1e400` are accepted. `travelCostPerKm`: rounded to cents like the
 * saved preference (D-160); a negative value becomes 0 later; above the preference's maximum is a 400.
 * Other query keys are ignored.
 */
export const optimizationQuerySchema = z.object({
  maxStores: numberText().optional(),
  travelCostPerKm: numberText()
    .refine((value) => !(value > MAX_TRAVEL_COST_PER_KM), `must be at most ${MAX_TRAVEL_COST_PER_KM}`)
    .transform((value) => roundCents(value))
    .optional(),
});

export function optimizationRoutes(r: RouteBuilder, { pool }: AppDeps): void {
  const listId = (req: Request) => pathId(req.params.id, LIST_NOT_FOUND);

  r.get('/:id/optimization', async (req, res) => {
    const user = authUser(req);
    const id = listId(req);
    const query = optimizationQuerySchema.safeParse(req.query);
    if (!query.success) {
      // 404 before 400 (D-173): only this path pays for the extra visibility query.
      if (!(await findVisibleList(pool, user.id, id))) throw notFound(LIST_NOT_FOUND);
      throw query.error;
    }
    const plan = await optimizeList(pool, user.id, id, query.data);
    if (!plan) throw notFound(LIST_NOT_FOUND);
    res.json(plan);
  });
}
