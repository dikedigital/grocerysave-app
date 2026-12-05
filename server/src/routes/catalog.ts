/**
 * The catalog (TECH_SPEC 6.3 **Catalog**; decisions D-189 to D-193): `GET /api/chains`,
 * `GET /api/stores`, `GET /api/products?q=` and `GET /api/products/:id/price-history`. Every route
 * needs a token (declared through the RouteBuilder, D-117); the catalog is the same for every user.
 */
import { z } from 'zod';
import type { AppDeps } from '../deps';
import { notFound } from '../httpError';
import { characters, hasControlCharacters, pathId } from '../middleware/validate';
import { findProduct, loadChains, loadPriceHistory, loadStores, searchProducts } from '../services/catalog';
import type { RouteBuilder } from './define';

export const PRODUCT_NOT_FOUND = 'Product not found';
/** Longest search text (D-190). */
export const MAX_QUERY_LENGTH = 100;

/**
 * `q`: optional text, trimmed; empty (or only spaces) means every product. At most 100 characters, one
 * line (a NUL would be refused by Postgres, D-152), a single value (the key twice is a list). Other
 * query keys are ignored (D-190).
 */
export const productQuerySchema = z.object({
  q: z
    .string({ invalid_type_error: 'must be text' })
    .transform((value, ctx) => {
      const trimmed = value.trim();
      if (characters(trimmed) > MAX_QUERY_LENGTH) {
        ctx.addIssue({ code: 'custom', message: `must be at most ${MAX_QUERY_LENGTH} characters` });
        return z.NEVER;
      }
      if (hasControlCharacters(trimmed)) {
        ctx.addIssue({ code: 'custom', message: 'must not contain control characters' });
        return z.NEVER;
      }
      return trimmed;
    })
    .optional()
    .transform((value) => value ?? ''),
});

export function catalogRoutes(r: RouteBuilder, { pool }: AppDeps): void {
  r.get('/chains', async (_req, res) => {
    res.json(await loadChains(pool));
  });

  r.get('/stores', async (_req, res) => {
    res.json(await loadStores(pool));
  });

  r.get('/products', async (req, res) => {
    const { q } = productQuerySchema.parse(req.query);
    res.json(await searchProducts(pool, q));
  });

  r.get('/products/:id/price-history', async (req, res) => {
    // A malformed id is the same 404 as an unknown one, before any query (TECH_SPEC 6.1).
    const id = pathId(req.params.id, PRODUCT_NOT_FOUND);
    const product = await findProduct(pool, id);
    if (!product) throw notFound(PRODUCT_NOT_FOUND);
    res.json({ product, points: await loadPriceHistory(pool, id) });
  });
}
