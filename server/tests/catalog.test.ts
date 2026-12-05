/**
 * The catalog through HTTP against TEST_DATABASE_URL (TECH_SPEC 6.3 **Catalog**; decisions D-189 to
 * D-193), with the real catalog (data/stores.csv, data/products.csv) and all four weekly feeds:
 * GET /api/chains, GET /api/stores, GET /api/products?q=, GET /api/products/:id/price-history.
 *
 * Asked: stores ordered by chain name then store name; products matched case-insensitively on the
 * name or any alias (including a search by alias and one in another letter case), everything when q
 * is empty; price points oldest first; 404 for an unknown product.
 *
 * After every test: nothing was answered 500 and Postgres refused no input.
 */
import type { Pool } from 'pg';
import request from 'supertest';
import type { Chain, PriceHistoryResponse, Product, Store } from '../../src/models';
import { createApp, listApiRoutes } from '../src/app';
import { seedCatalog } from '../src/db/seed';
import { syncPrices } from '../src/jobs/syncPrices';
import { createLogger, memorySink, silentLogger } from '../src/logger';
import { signToken } from '../src/services/tokens';
import { count, resetDatabase, testPool } from './helpers/db';
import { testSecret } from '../../tests/fixtures/credentials';

jest.setTimeout(60000);

const SECRET = testSecret();
const NOBODYS_PRODUCT = '3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69';

let pool: Pool;
let app: ReturnType<typeof createApp>;
const sink = memorySink();
let auth: string;

beforeAll(async () => {
  pool = testPool();
  await resetDatabase(pool);
  await seedCatalog(pool, { logger: silentLogger });
  await syncPrices(pool, { logger: silentLogger });
  app = createApp(pool, { jwtSecret: SECRET, logger: createLogger({ level: 'debug', sinks: [sink], component: 'test.http' }) });
  const { rows } = await pool.query<{ id: string }>("INSERT INTO users (email, password_hash) VALUES ('ana@example.com', 'x') RETURNING id");
  auth = `Bearer ${signToken(rows[0].id, SECRET)}`;
});
afterAll(async () => {
  await pool.end();
});
beforeEach(() => {
  sink.records.length = 0;
});
afterEach(() => {
  expect(sink.records.filter((r) => r.event === 'request_failed' || r.event === 'response_failed')).toEqual([]);
  expect(sink.records.filter((r) => r.event === 'database_input_rejected')).toEqual([]);
});

const get = (path: string) => request(app).get(path).set('Authorization', auth);
async function ok<T>(path: string): Promise<T> {
  const res = await get(path);
  expect([path, res.status]).toEqual([path, 200]);
  return res.body as T;
}
/** The names of the products a search returns, in order. */
const search = async (q: string) => (await ok<Product[]>(`/api/products?q=${encodeURIComponent(q)}`)).map((p) => p.name);
const productId = async (sku: string) => (await pool.query<{ id: string }>('SELECT id FROM products WHERE sku = $1', [sku])).rows[0].id;

describe('GET /api/chains', () => {
  it('the 8 chains as { id, name }, by name', async () => {
    expect(await ok<Chain[]>('/api/chains')).toEqual([
      { id: 'budgetbasket', name: 'Budget Basket' },
      { id: 'citypantry', name: 'City Pantry' },
      { id: 'cornercoop', name: 'Corner Co-op' },
      { id: 'freshmart', name: 'FreshMart' },
      { id: 'greenleaf', name: 'GreenLeaf Market' },
      { id: 'harvest', name: 'Harvest Foods' },
      { id: 'sunrise', name: 'Sunrise Market' },
      { id: 'valugrocer', name: 'ValuGrocer' },
    ]);
  });
});

describe('GET /api/stores: ordered by chain name, then store name', () => {
  it('the 8 stores as Store objects, in chain-name order', async () => {
    const stores = await ok<Store[]>('/api/stores');
    expect(stores.map((s) => [s.chainName, s.name])).toEqual([
      ['Budget Basket', 'Budget Basket Southside'],
      ['City Pantry', 'City Pantry Downtown'],
      ['Corner Co-op', 'Corner Co-op Mill Lane'],
      ['FreshMart', 'FreshMart Beacon Street'],
      ['GreenLeaf Market', 'GreenLeaf Market Old Town'],
      ['Harvest Foods', 'Harvest Foods Lakeside'],
      ['Sunrise Market', 'Sunrise Market Harbor View'],
      ['ValuGrocer', 'ValuGrocer Westgate'],
    ]);
    expect(stores.find((s) => s.chainId === 'sunrise')).toEqual({
      id: expect.any(String), chainId: 'sunrise', chainName: 'Sunrise Market', name: 'Sunrise Market Harbor View',
      address: '640 Harbor View Road', city: 'Port Marlowe', location: { lat: 29.1798, lng: -81.0143 },
    });
  });

  it('by chain NAME, not chain id nor store name, then by store name (the seeded ids and store names sort like the chain names, so stores are added)', async () => {
    // Chain id "aaa-zeta" sorts first and its store "Airport Express" sorts first by store name, but its
    // chain name "Zeta Foods" sorts last. "FreshMart Airport" comes before "FreshMart Beacon Street".
    await pool.query("INSERT INTO chains (id, name, provider) VALUES ('aaa-zeta', 'Zeta Foods', 'standard')");
    await pool.query("INSERT INTO stores (chain_id, name, latitude, longitude) VALUES ('aaa-zeta', 'Airport Express', 29.2, -81.05), ('freshmart', 'FreshMart Airport', 29.1, -81.1)");
    try {
      expect((await ok<Store[]>('/api/stores')).map((s) => s.name)).toEqual([
        'Budget Basket Southside', 'City Pantry Downtown', 'Corner Co-op Mill Lane', 'FreshMart Airport', 'FreshMart Beacon Street',
        'GreenLeaf Market Old Town', 'Harvest Foods Lakeside', 'Sunrise Market Harbor View', 'ValuGrocer Westgate', 'Airport Express',
      ]);
      expect((await ok<Chain[]>('/api/chains')).map((c) => c.id).slice(-1)).toEqual(['aaa-zeta']); // chains by name too
    } finally {
      await pool.query("DELETE FROM stores WHERE name = 'FreshMart Airport'");
      await pool.query("DELETE FROM chains WHERE id = 'aaa-zeta'");
    }
  });

  it('every store, whatever the caller\'s chain preferences (D-192)', async () => {
    const { rows } = await pool.query<{ id: string }>("INSERT INTO users (email, password_hash) VALUES ('ben@example.com', 'x') RETURNING id");
    const ben = `Bearer ${signToken(rows[0].id, SECRET)}`;
    expect((await request(app).put('/api/preferences').set('Authorization', ben).send({ excludedChains: ['sunrise'] })).status).toBe(200);
    expect((await request(app).get('/api/stores').set('Authorization', ben)).body).toHaveLength(8);
    await pool.query("DELETE FROM users WHERE email = 'ben@example.com'");
  });
});

describe('GET /api/products?q=: the name or any alias, ignoring case', () => {
  it('no q, an empty q and a q of spaces: all 40 products, as Product objects, by name', async () => {
    const all = await ok<Product[]>('/api/products');
    expect(all).toHaveLength(40);
    expect(all.map((p) => p.name)).toEqual([...all.map((p) => p.name)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    expect(all.find((p) => p.sku === 'GS-002')).toEqual({
      id: expect.any(String), sku: 'GS-002', name: 'Extra Virgin Olive Oil 1 L', category: 'Pantry', unit: 'bottle',
      aliases: ['olive oil', 'extra virgin olive oil', 'evoo'],
    });
    expect(await ok<Product[]>('/api/products?q=')).toEqual(all);
    expect(await ok<Product[]>('/api/products?q=%20%20%20')).toEqual(all);
  });

  it('by name: "milk" finds Whole Milk; a part of a word is enough ("tortilla": two products)', async () => {
    expect(await search('milk')).toEqual(['Whole Milk 1 gal']);
    expect(await search('tortilla')).toEqual(['Flour Tortillas 10 count', 'Tortilla Chips 13 oz']);
    expect(await search('1.5 qt')).toEqual(['Vanilla Ice Cream 1.5 qt']);
  });

  it('by alias only: "evoo", "nappies", "oj", "loo roll" are in no product name', async () => {
    expect(await search('evoo')).toEqual(['Extra Virgin Olive Oil 1 L']);
    expect(await search('nappies')).toEqual(['Diapers 60 count']);
    expect(await search('oj')).toEqual(['Orange Juice 52 oz']);
    expect(await search('loo roll')).toEqual(['Toilet Paper 12 rolls']);
  });

  it('in another letter case: the same products', async () => {
    for (const q of ['MILK', 'Milk', 'mIlK']) expect([q, await search(q)]).toEqual([q, ['Whole Milk 1 gal']]);
    for (const q of ['EVOO', 'Evoo', 'eVoO']) expect([q, await search(q)]).toEqual([q, ['Extra Virgin Olive Oil 1 L']]);
    expect(await search('NaPpIeS')).toEqual(['Diapers 60 count']);
    expect(await search('WHOLE WHEAT')).toEqual(['Whole Wheat Bread']);
  });

  it('name and alias together, each product once, by name', async () => {
    // "soda": the aliases of Cola and of Sparkling Water ("soda water").
    expect(await search('soda')).toEqual(['Cola 2 L', 'Sparkling Water 12 pack']);
    // "butter": two names (Butter, Peanut Butter) and aliases of both: each product once.
    expect(await search('butter')).toEqual(['Butter 1 lb', 'Peanut Butter 16 oz']);
    // "baby": two names and one alias ("baby diapers").
    expect(await search('BABY')).toEqual(['Baby Spinach 5 oz', 'Baby Wipes 72 count', 'Diapers 60 count']);
  });

  it('q is trimmed; nothing found is an empty list, not an error', async () => {
    expect(await search('  evoo  ')).toEqual(['Extra Virgin Olive Oil 1 L']);
    expect(await search('caviar')).toEqual([]);
  });

  it('LIKE wildcards are literal: "%" and "_" find nothing; quotes and SQL do no harm (D-190)', async () => {
    expect(await search('%')).toEqual([]);
    expect(await search('_')).toEqual([]);
    expect(await search('m%k')).toEqual([]);
    expect(await search("'; DROP TABLE products; --")).toEqual([]);
    expect(await count(pool, 'products')).toBe(40);
  });

  it.each([
    ['101 characters', `q=${'x'.repeat(101)}`, 'q: must be at most 100 characters'],
    ['a NUL byte', 'q=mi%00lk', 'q: must not contain control characters'],
    ['a newline', 'q=milk%0Aeggs', 'q: must not contain control characters'],
    ['the key twice', 'q=milk&q=eggs', 'q: must be text'],
    ['an object', 'q[a]=b', 'q: must be text'],
  ])('q with %s: 400', async (_label, query, error) => {
    const res = await get(`/api/products?${query}`);
    expect([res.status, res.body]).toEqual([400, { error }]);
  });
});

describe('GET /api/products/:id/price-history: every point, oldest first', () => {
  it('Whole Milk: 32 points (4 weekly snapshots x 8 stores), oldest first, then by store (chain-name order)', async () => {
    const id = await productId('GS-001');
    const body = await ok<PriceHistoryResponse>(`/api/products/${id}/price-history`);
    expect(Object.keys(body)).toEqual(['product', 'points']);
    expect(body.product).toEqual((await ok<Product[]>('/api/products?q=Whole%20Milk'))[0]);
    expect(body.points).toHaveLength(32);
    const stores = await ok<Store[]>('/api/stores');
    const expectedOrder = ['2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09'].flatMap((date) => stores.map((s) => `${date} ${s.chainId}`));
    const chainOf = new Map(stores.map((s) => [s.id, s.chainId]));
    expect(body.points.map((p) => `${p.date} ${chainOf.get(p.storeId)}`)).toEqual(expectedOrder);
    expect(body.points.every((p) => p.productId === id)).toBe(true);
  });

  it('each point is exactly its price_history row (price paid, regular price, sale flag, feed date)', async () => {
    const id = await productId('GS-001');
    const { points } = await ok<PriceHistoryResponse>(`/api/products/${id}/price-history`);
    const { rows } = await pool.query(
      'SELECT store_id, product_id, effective_date, price, regular_price, on_sale FROM price_history WHERE product_id = $1', [id],
    );
    const key = (p: { storeId: string; date: string }) => `${p.date}|${p.storeId}`;
    const byKey = new Map(rows.map((r) => [`${r.effective_date}|${r.store_id}`, r]));
    for (const point of points) {
      const row = byKey.get(key(point));
      expect(point).toEqual({ storeId: row.store_id, productId: row.product_id, date: row.effective_date, price: row.price, regularPrice: row.regular_price, onSale: row.on_sale });
    }
    // Sunrise's milk, week by week: the 2026-11-09 sale at 4.01 (regular 4.69).
    const sunrise = (await ok<Store[]>('/api/stores')).find((s) => s.chainId === 'sunrise')!.id;
    expect(points.filter((p) => p.storeId === sunrise).map((p) => [p.date, p.price, p.regularPrice, p.onSale])).toEqual([
      ['2026-10-19', 4.81, 4.81, false], ['2026-10-26', 4.86, 4.86, false], ['2026-11-02', 4.69, 4.69, false], ['2026-11-09', 4.01, 4.69, true],
    ]);
  });

  it('the dates are oldest first whatever order the rows were written in', async () => {
    const id = await productId('GS-001');
    const sunrise = (await ok<Store[]>('/api/stores')).find((s) => s.chainId === 'sunrise')!.id;
    await pool.query("INSERT INTO price_history (store_id, product_id, price, regular_price, effective_date) VALUES ($1, $2, 5.00, 5.00, '2026-10-12')", [sunrise, id]);
    try {
      const { points } = await ok<PriceHistoryResponse>(`/api/products/${id}/price-history`);
      expect([points.length, points[0].date, points[0].price, points.at(-1)?.date]).toEqual([33, '2026-10-12', 5, '2026-11-09']);
    } finally {
      await pool.query("DELETE FROM price_history WHERE effective_date = '2026-10-12'");
    }
  });

  it('a product without any price: 200 with no points', async () => {
    const { rows } = await pool.query<{ id: string }>("INSERT INTO products (sku, name, category, unit, aliases) VALUES ('GS-900', 'Saffron 1 g', 'Pantry', 'jar', '{}') RETURNING id");
    try {
      const body = await ok<PriceHistoryResponse>(`/api/products/${rows[0].id}/price-history`);
      expect([body.product.sku, body.points]).toEqual(['GS-900', []]);
    } finally {
      await pool.query("DELETE FROM products WHERE sku = 'GS-900'");
    }
  });

  it('an id in capitals is the same product', async () => {
    const id = await productId('GS-011');
    expect((await ok<PriceHistoryResponse>(`/api/products/${id.toUpperCase()}/price-history`)).product.sku).toBe('GS-011');
  });

  it.each([
    ['an unknown product', NOBODYS_PRODUCT],
    ['a malformed id', 'not-a-product'],
    ['a SKU instead of an id', 'GS-001'],
  ])('%s: 404 "Product not found"', async (_label, id) => {
    const res = await get(`/api/products/${id}/price-history`);
    expect([res.status, res.body]).toEqual([404, { error: 'Product not found' }]);
  });
});

describe('access and cost', () => {
  const ROUTES = ['/api/chains', '/api/stores', '/api/products', '/api/products/:id/price-history'];

  it('the four routes are declared and need a token (D-117)', async () => {
    expect(listApiRoutes(app).filter((r) => ROUTES.includes(r.path)).map((r) => `${r.method} ${r.path} ${r.access}`)).toEqual(ROUTES.map((p) => `GET ${p} signed-in`));
    const id = await productId('GS-001');
    for (const path of ['/api/chains', '/api/stores', '/api/products?q=milk', `/api/products/${id}/price-history`]) {
      expect([path, (await request(app).get(path)).status]).toEqual([path, 401]);
    }
  });

  it('other methods and unknown paths are the JSON 404 (D-108, D-109)', async () => {
    for (const [method, path] of [['post', '/api/chains'], ['delete', '/api/stores'], ['get', '/api/products/x'], ['get', '/api/chains/freshmart'], ['put', '/api/products']] as const) {
      const res = await request(app)[method](path).set('Authorization', auth);
      expect([method, path, res.status, res.body]).toEqual([method, path, 404, { error: `Not found: ${method.toUpperCase()} ${path}` }]);
    }
  });

  it('SQL statements: 2 for chains, stores and products (the token\'s user, then one query), 3 for a price history', async () => {
    const statements = async (path: string) => {
      const spy = jest.spyOn(pool, 'query');
      try {
        await ok(path);
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };
    const id = await productId('GS-001');
    expect([await statements('/api/chains'), await statements('/api/stores'), await statements('/api/products'), await statements('/api/products?q=milk'), await statements(`/api/products/${id}/price-history`)]).toEqual([2, 2, 2, 2, 3]);
  });
});
