/**
 * The comparison's query rule (TECH_SPEC 6.3; D-171). Basket lines and the unit rule are in
 * basket.test.ts; the HTTP and Postgres side, including the golden spreadsheet, in
 * server/tests/comparison.test.ts.
 */
import type { ZodError } from 'zod';
import { formatZodError } from '../../middleware/errorHandler';
import { comparisonQuerySchema } from '../../routes/comparison';

describe('the allStores query value (D-171)', () => {
  it.each([
    [{}, false],
    [{ allStores: 'true' }, true],
    [{ allStores: 'false' }, false],
    [{ other: 'x', allStores: 'true' }, true],
  ])('%p -> allStores %p', (query, expected) => {
    expect(comparisonQuerySchema.parse(query)).toEqual({ allStores: expected });
  });

  it.each([[{ allStores: '1' }], [{ allStores: 'TRUE' }], [{ allStores: 'yes' }], [{ allStores: '' }], [{ allStores: ['true', 'true'] }], [{ allStores: { a: '1' } }]])(
    '%p -> 400 allStores: must be "true" or "false"',
    (query) => {
      const result = comparisonQuerySchema.safeParse(query);
      expect(result.success ? null : formatZodError(result.error as ZodError)).toBe('allStores: must be "true" or "false"');
    },
  );
});
