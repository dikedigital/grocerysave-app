/**
 * The catalog's pure parts (TECH_SPEC 6.3 **Catalog**; D-190): the `q` rules with the exact
 * messages the API sends, and the escaping of LIKE wildcards. The HTTP and Postgres side is in
 * server/tests/catalog.test.ts.
 */
import type { ZodError } from 'zod';
import { formatZodError } from '../../middleware/errorHandler';
import { escapeLike } from '../../services/catalog';
import { productQuerySchema } from '../catalog';

describe('escapeLike', () => {
  it.each([
    ['milk', 'milk'],
    ['50%', '50\\%'],
    ['a_b', 'a\\_b'],
    ['back\\slash', 'back\\\\slash'],
    ['%_\\', '\\%\\_\\\\'],
    ['1.5 qt', '1.5 qt'],
    ["o'brien", "o'brien"],
  ])('%p -> %p', (text, escaped) => {
    expect(escapeLike(text)).toBe(escaped);
  });
});

describe('the q query value', () => {
  it.each([
    [{}, ''],
    [{ q: '' }, ''],
    [{ q: '   ' }, ''],
    [{ q: 'milk' }, 'milk'],
    [{ q: '  Whole MILK ' }, 'Whole MILK'],
    [{ q: 'x'.repeat(100) }, 'x'.repeat(100)],
    [{ q: 'evoo', sort: 'name' }, 'evoo'],
  ])('%p -> q %p', (query, q) => {
    expect(productQuerySchema.parse(query)).toEqual({ q });
  });

  // Labels, not %p: a NUL byte in a test title would make the saved logs binary.
  it.each([
    ['101 characters', { q: 'x'.repeat(101) }, 'q: must be at most 100 characters'],
    ['a NUL byte', { q: 'mi\u0000lk' }, 'q: must not contain control characters'],
    ['a newline', { q: 'milk\neggs' }, 'q: must not contain control characters'],
    ['the key twice (a list)', { q: ['milk', 'eggs'] }, 'q: must be text'],
    ['an object (q[a]=b)', { q: { a: 'b' } }, 'q: must be text'],
  ])('%s -> 400 %s', (_label, query, message) => {
    const result = productQuerySchema.safeParse(query);
    expect(result.success ? null : formatZodError(result.error as ZodError)).toBe(message);
  });
});
