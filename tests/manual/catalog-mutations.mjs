/**
 * The deliberate-bug check for the catalog endpoints (D-189 to D-193): each bug must make
 * server/tests/catalog.test.ts (api) or server/src/routes/__tests__/catalog.test.ts (unit) fail.
 *
 *   node tests/manual/catalog-mutations.mjs               # needs Postgres and TEST_DATABASE_URL; about 2 minutes
 *   node tests/manual/catalog-mutations.mjs --only unit
 */
import { runMutations } from './mutation-runner.mjs';

const SERVICE = 'server/src/services/catalog.ts';
const ROUTE = 'server/src/routes/catalog.ts';

runMutations(
  [
    // Chains and stores
    ['api', 'chains by id', SERVICE, "'SELECT id, name FROM chains ORDER BY name, id'", "'SELECT id, name FROM chains ORDER BY id'"],
    ['api', 'chains with their provider', SERVICE, "'SELECT id, name FROM chains ORDER BY name, id'", "'SELECT id, name, provider FROM chains ORDER BY name, id'"],
    ['api', 'stores by chain id', SERVICE, 'ORDER BY c.name, s.name, s.id`,\n  );\n  return rows.map(toStore);', 'ORDER BY s.chain_id, s.name, s.id`,\n  );\n  return rows.map(toStore);'],
    ['api', 'stores by store name only', SERVICE, 'ORDER BY c.name, s.name, s.id`,\n  );\n  return rows.map(toStore);', 'ORDER BY s.name, s.id`,\n  );\n  return rows.map(toStore);'],
    // The product search
    ['api', 'the search case-sensitive (LIKE)', SERVICE, "      WHERE p.name ILIKE $1 ESCAPE '\\\\'\n         OR EXISTS (SELECT 1 FROM unnest(p.aliases) AS alias WHERE alias ILIKE $1 ESCAPE '\\\\')", "      WHERE p.name LIKE $1 ESCAPE '\\\\'\n         OR EXISTS (SELECT 1 FROM unnest(p.aliases) AS alias WHERE alias LIKE $1 ESCAPE '\\\\')"],
    ['api', 'aliases not searched', SERVICE, "\n         OR EXISTS (SELECT 1 FROM unnest(p.aliases) AS alias WHERE alias ILIKE $1 ESCAPE '\\\\')", ''],
    ['api', 'names not searched', SERVICE, "      WHERE p.name ILIKE $1 ESCAPE '\\\\'\n         OR EXISTS", '      WHERE EXISTS'],
    ['api', 'whole words only (no substring)', SERVICE, '    [`%${escapeLike(q)}%`],', '    [escapeLike(q)],'],
    ['api', 'wildcards not escaped', SERVICE, '    [`%${escapeLike(q)}%`],', '    [`%${q}%`],'],
    ['api', 'a product found twice (name and alias) listed twice', SERVICE, "    `SELECT id, sku, name, category, unit, aliases FROM products p\n      WHERE p.name ILIKE $1 ESCAPE '\\\\'\n         OR EXISTS (SELECT 1 FROM unnest(p.aliases) AS alias WHERE alias ILIKE $1 ESCAPE '\\\\')", "    `SELECT p.id, sku, name, category, unit, aliases FROM products p, unnest(p.aliases || p.name) AS alias\n      WHERE alias ILIKE $1 ESCAPE '\\\\'"],
    ['api', 'results by SKU', SERVICE, '      ORDER BY p.name, p.sku`', '      ORDER BY p.sku`'],
    // (Skipping the empty-q branch altogether is not a bug: the pattern is then '%%', which matches everything.)
    ['api', 'an empty q finds nothing', SERVICE, "  if (q === '') {", "  if (q === '') return [];\n  if (false) {"],
    ['unit', 'q not trimmed', ROUTE, '      const trimmed = value.trim();', '      const trimmed = value;'],
    ['unit', 'no length limit on q', ROUTE, '      if (characters(trimmed) > MAX_QUERY_LENGTH) {', '      if (false) {'],
    ['unit', 'control characters accepted', ROUTE, '      if (hasControlCharacters(trimmed)) {', '      if (false) {'],
    ['unit', '% not escaped', SERVICE, 'return text.replace(/[\\\\%_]/g,', 'return text.replace(/[\\\\_]/g,'],
    // The price history
    ['api', 'newest first', SERVICE, '      ORDER BY ph.effective_date, c.name, s.name, s.id`,', '      ORDER BY ph.effective_date DESC, c.name, s.name, s.id`,'],
    ['api', 'points by store id within a date', SERVICE, '      ORDER BY ph.effective_date, c.name, s.name, s.id`,', '      ORDER BY ph.effective_date, s.id`,'],
    ['api', 'only the latest snapshot', SERVICE, '      WHERE ph.product_id = $1\n', '      WHERE ph.product_id = $1 AND ph.effective_date = (SELECT max(effective_date) FROM price_history)\n'],
    ['api', 'the regular price as the price', SERVICE, '    price: Number(row.price),', '    price: Number(row.regular_price),'],
    ['api', 'an unknown product: 200 with no points', ROUTE, '    if (!product) throw notFound(PRODUCT_NOT_FOUND);', "    if (!product) { res.json({ product: null, points: [] }); return; }"],
    ['api', 'a malformed id sent to Postgres', ROUTE, '    const id = pathId(req.params.id, PRODUCT_NOT_FOUND);', '    const id = req.params.id;'],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern server/src/routes/__tests__/catalog.test.ts',
    api: 'npx jest --selectProjects api --runInBand --testPathPattern server/tests/catalog.test.ts',
  },
);
