/**
 * Lists shared with households, through HTTP against TEST_DATABASE_URL (TECH_SPEC 6.3 **Lists** and
 * **Households**; decisions D-202 to D-207), with four users:
 *   - Olivia, the OWNER of the household "The Smiths" and of the list "Groceries", shared with it;
 *   - Mark, a MEMBER of "The Smiths";
 *   - Otto, an OUTSIDER, owner of his own household "Otto's flat";
 *   - Nina, who joins later.
 *
 * Asked: members see a shared list, rename it, add, edit and remove items; only the owner deletes it or
 * changes its household, and only to a household they belong to or null; moving to a household the
 * caller is not in is 404; a member changing the household is 403; members leave; the owner removes
 * others but not themselves; a member cannot remove someone else; deleting a household keeps its lists,
 * which become private.
 *
 * After every test: nothing was answered 500 and Postgres refused no input.
 */
import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import request from 'supertest';
import type { Household, ListItem, ShoppingList } from '../../src/models';
import { createApp } from '../src/app';
import { seedCatalog } from '../src/db/seed';
import { syncPrices } from '../src/jobs/syncPrices';
import { createLogger, memorySink, silentLogger } from '../src/logger';
import { signToken } from '../src/services/tokens';
import { resetDatabase, testPool } from './helpers/db';
import { testSecret } from '../../tests/fixtures/credentials';

jest.setTimeout(90000);

const SECRET = testSecret();
const NOBODY = '3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69';

let pool: Pool;
let app: ReturnType<typeof createApp>;
const sink = memorySink();

interface TestUser {
  id: string;
  auth: string;
  email: string;
}
let olivia: TestUser; // household owner, list owner
let mark: TestUser; // member
let otto: TestUser; // outsider
let nina: TestUser; // joins later
let smiths: Household;
let ottosFlat: Household;
let groceries: ShoppingList; // Olivia's, shared with The Smiths
let milk: ListItem; // an item of Groceries

beforeAll(async () => {
  pool = testPool();
  await resetDatabase(pool);
  await seedCatalog(pool, { logger: silentLogger });
  await syncPrices(pool, { logger: silentLogger });
  app = createApp(pool, { jwtSecret: SECRET, logger: createLogger({ level: 'debug', sinks: [sink], component: 'test.http' }) });
});
afterAll(async () => {
  await pool.end();
});

async function makeUser(name: string): Promise<TestUser> {
  const email = `${name.toLowerCase()}@example.com`;
  const { rows } = await pool.query<{ id: string }>("INSERT INTO users (email, password_hash, display_name) VALUES ($1, 'x', $2) RETURNING id", [email, name]);
  return { id: rows[0].id, auth: `Bearer ${signToken(rows[0].id, SECRET)}`, email };
}

const call = (user: TestUser, method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, body?: unknown) => {
  const req = request(app)[method](`/api${path}`).set('Authorization', user.auth);
  return body === undefined ? req : req.send(body as object);
};
const lists = async (user: TestUser) => ((await call(user, 'get', '/lists')).body as ShoppingList[]).map((l) => l.name);

/** Every list (with updated_at), item and membership, hashed: a refused request must not move it. */
async function database(): Promise<string> {
  const rows = await Promise.all([
    pool.query('SELECT * FROM shopping_lists ORDER BY id'),
    pool.query('SELECT * FROM list_items ORDER BY id'),
    pool.query('SELECT * FROM household_members ORDER BY household_id, user_id'),
    pool.query('SELECT * FROM households ORDER BY id'),
  ]);
  return createHash('sha256').update(JSON.stringify(rows.map((r) => r.rows))).digest('hex');
}

beforeEach(async () => {
  await pool.query('TRUNCATE users, households CASCADE');
  [olivia, mark, otto, nina] = [await makeUser('Olivia'), await makeUser('Mark'), await makeUser('Otto'), await makeUser('Nina')];
  smiths = (await call(olivia, 'post', '/households', { name: 'The Smiths' })).body;
  await call(olivia, 'post', `/households/${smiths.id}/members`, { email: mark.email });
  ottosFlat = (await call(otto, 'post', '/households', { name: "Otto's flat" })).body;
  groceries = (await call(olivia, 'post', '/lists', { name: 'Groceries', householdId: smiths.id })).body;
  milk = (await call(olivia, 'post', `/lists/${groceries.id}/items`, { name: 'milk' })).body;
  await call(olivia, 'post', `/lists/${groceries.id}/items`, { name: 'bread' });
  sink.records.length = 0;
});
afterEach(() => {
  expect(sink.records.filter((r) => r.event === 'request_failed' || r.event === 'response_failed')).toEqual([]);
  expect(sink.records.filter((r) => r.event === 'database_input_rejected')).toEqual([]);
});

describe('every list route on the shared list "Groceries": owner, member, outsider (TECH_SPEC 6.3)', () => {
  type Who = 'owner' | 'member' | 'outsider';
  const user = (who: Who) => ({ owner: olivia, member: mark, outsider: otto })[who];
  const L = () => `/lists/${groceries.id}`;
  type Send = (u: TestUser) => Promise<request.Response>;
  /** [action, request, [owner, member, outsider] statuses, member error or null]. */
  const ROUTES: Array<[string, Send, [number, number, number], string | null]> = [
    ['read the list', (u) => call(u, 'get', L()), [200, 200, 404], null],
    ['rename the list', (u) => call(u, 'patch', L(), { name: 'Weekly shop' }), [200, 200, 404], null],
    ['make it private (householdId null)', (u) => call(u, 'patch', L(), { householdId: null }), [200, 403, 404], 'Only the owner can change who the list is shared with'],
    ['move it to Otto\'s flat', (u) => call(u, 'patch', L(), { householdId: ottosFlat.id }), [404, 403, 404], 'Only the owner can change who the list is shared with'],
    ['resend the same household', (u) => call(u, 'patch', L(), { householdId: smiths.id }), [200, 200, 404], null],
    ['add an item', (u) => call(u, 'post', `${L()}/items`, { name: 'eggs' }), [201, 201, 404], null],
    ['edit an item', (u) => call(u, 'patch', `${L()}/items/${milk.id}`, { quantity: 2, completed: true }), [200, 200, 404], null],
    ['rename an item', (u) => call(u, 'patch', `${L()}/items/${milk.id}`, { name: 'oat milk' }), [200, 200, 404], null],
    ['remove an item', (u) => call(u, 'delete', `${L()}/items/${milk.id}`), [204, 204, 404], null],
    ['bulk-add items', (u) => call(u, 'post', `${L()}/items/bulk`, { items: [{ name: 'rice' }, { name: 'butter' }] }), [201, 201, 404], null],
    ['import text', (u) => call(u, 'post', `${L()}/import`, { format: 'text', content: '2 bananas\ncoffee' }), [201, 201, 404], null],
    ['compare prices', (u) => call(u, 'get', `${L()}/comparison`), [200, 200, 404], null],
    ['plan the purchase', (u) => call(u, 'get', `${L()}/optimization?maxStores=2`), [200, 200, 404], null],
    ['delete the list', (u) => call(u, 'delete', L()), [204, 403, 404], 'Only the owner can delete this list'],
  ];
  const CASES = ROUTES.flatMap(([action, send, statuses, memberError]) =>
    (['owner', 'member', 'outsider'] as const).map((who, i) => [action, who, send, statuses[i], who === 'member' ? memberError : null] as const),
  );

  it.each(CASES)('%s, as the %s', async (_action, who, send, status, memberError) => {
    const before = await database();
    const res = await send(user(who));
    expect(res.status).toBe(status);
    if (status === 404) {
      const expected = who === 'outsider' ? 'List not found' : 'Household not found';
      expect(res.body).toEqual({ error: expected });
    }
    if (status === 403) expect(res.body).toEqual({ error: memberError });
    if (status >= 400) expect(await database()).toBe(before); // a refusal changes nothing
  });

  it('the outsider cannot tell the shared list from one that does not exist', async () => {
    for (const path of ['', '/items', '/comparison']) {
      const method = path === '/items' ? 'post' : 'get';
      const real = await call(otto, method, `/lists/${groceries.id}${path}`, method === 'post' ? { name: 'x' } : undefined);
      const missing = await call(otto, method, `/lists/${NOBODY}${path}`, method === 'post' ? { name: 'x' } : undefined);
      expect([path, real.status, real.body]).toEqual([path, missing.status, missing.body]);
    }
  });
});

describe('what each one sees', () => {
  it('GET /lists: the owner and the member see the shared list; the outsider does not; private lists stay private', async () => {
    await call(olivia, 'post', '/lists', { name: "Olivia's private" });
    await call(mark, 'post', '/lists', { name: "Mark's private" });
    expect(await lists(olivia)).toEqual(["Olivia's private", 'Groceries']);
    expect(await lists(mark)).toEqual(["Mark's private", 'Groceries']);
    expect(await lists(otto)).toEqual([]);
  });

  it('the member sees exactly what the owner sees, items included', async () => {
    const asOwner = (await call(olivia, 'get', `/lists/${groceries.id}`)).body;
    expect((await call(mark, 'get', `/lists/${groceries.id}`)).body).toEqual(asOwner);
    expect(asOwner.items.map((i: ListItem) => i.name)).toEqual(['milk', 'bread']);
  });

  it('a member\'s change reaches the owner: the item, and the list moved to the top with a later updated_at (polling)', async () => {
    const other = (await call(olivia, 'post', '/lists', { name: 'Other' })).body as ShoppingList;
    expect(await lists(olivia)).toEqual(['Other', 'Groceries']);
    await call(mark, 'post', `/lists/${groceries.id}/items`, { name: 'eggs' });
    const seen = (await call(olivia, 'get', `/lists/${groceries.id}`)).body as ShoppingList;
    expect(seen.items.map((i) => i.name)).toEqual(['milk', 'bread', 'eggs']);
    expect(seen.updatedAt > other.updatedAt).toBe(true);
    expect(await lists(olivia)).toEqual(['Groceries', 'Other']);
  });

  it('a member\'s comparison uses the member\'s own chain preferences (D-174)', async () => {
    await call(mark, 'put', '/preferences', { includedChains: ['sunrise'] });
    const ofMark = (await call(mark, 'get', `/lists/${groceries.id}/comparison`)).body;
    const ofOlivia = (await call(olivia, 'get', `/lists/${groceries.id}/comparison`)).body;
    expect([ofMark.stores.length, ofOlivia.stores.length]).toEqual([1, 8]);
  });

  it('the household\'s owner who is not the list\'s owner is a member of that list: she may edit, not delete or move (D-203)', async () => {
    const marks = (await call(mark, 'post', '/lists', { name: "Mark's shared", householdId: smiths.id })).body as ShoppingList;
    expect(await lists(olivia)).toContain("Mark's shared");
    expect((await call(olivia, 'patch', `/lists/${marks.id}`, { name: 'Renamed by Olivia' })).status).toBe(200);
    expect((await call(olivia, 'post', `/lists/${marks.id}/items`, { name: 'tea' })).status).toBe(201);
    expect((await call(olivia, 'patch', `/lists/${marks.id}`, { householdId: null })).body).toEqual({ error: 'Only the owner can change who the list is shared with' });
    expect((await call(olivia, 'delete', `/lists/${marks.id}`)).body).toEqual({ error: 'Only the owner can delete this list' });
  });

  it('GET /lists still takes 3 SQL statements with shared lists (D-126)', async () => {
    for (let i = 0; i < 4; i += 1) await call(mark, 'post', '/lists', { name: `m${i}`, householdId: smiths.id });
    const spy = jest.spyOn(pool, 'query');
    try {
      expect((await call(olivia, 'get', '/lists')).body).toHaveLength(5);
      expect(spy.mock.calls.length).toBe(3);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('changing a list\'s household: the owner only, and only to a household they belong to or null', () => {
  it('the owner makes the list private: the member loses it at once', async () => {
    const res = await call(olivia, 'patch', `/lists/${groceries.id}`, { householdId: null });
    expect([res.status, res.body.householdId]).toEqual([200, null]);
    expect(await lists(mark)).toEqual([]);
    expect((await call(mark, 'get', `/lists/${groceries.id}`)).status).toBe(404);
  });

  it('the member shares a private list of his with the household: the owner sees it', async () => {
    const own = (await call(mark, 'post', '/lists', { name: "Mark's list" })).body as ShoppingList;
    expect(await lists(olivia)).toEqual(['Groceries']);
    expect((await call(mark, 'patch', `/lists/${own.id}`, { householdId: smiths.id })).status).toBe(200);
    expect(await lists(olivia)).toEqual(["Mark's list", 'Groceries']);
  });

  it('a household the caller is not in, or that does not exist: 404 "Household not found", nothing changes', async () => {
    for (const householdId of [ottosFlat.id, NOBODY]) {
      const before = await database();
      const res = await call(olivia, 'patch', `/lists/${groceries.id}`, { householdId });
      expect([res.status, res.body]).toEqual([404, { error: 'Household not found' }]);
      expect(await database()).toBe(before);
    }
    // Creating a list in someone else's household is the same 404.
    expect((await call(otto, 'post', '/lists', { name: 'sneaky', householdId: smiths.id })).body).toEqual({ error: 'Household not found' });
  });

  it('the owner moves it from one of her households to another: the old members lose it, the new ones get it', async () => {
    const second = (await call(olivia, 'post', '/households', { name: 'Book club' })).body as Household;
    await call(olivia, 'post', `/households/${second.id}/members`, { email: nina.email });
    expect((await call(olivia, 'patch', `/lists/${groceries.id}`, { householdId: second.id })).status).toBe(200);
    expect([await lists(mark), await lists(nina)]).toEqual([[], ['Groceries']]);
  });

  it('a member changing the household is 403, whatever the target; resending the current one is fine', async () => {
    for (const householdId of [null, ottosFlat.id, NOBODY]) {
      expect((await call(mark, 'patch', `/lists/${groceries.id}`, { householdId })).status).toBe(403);
    }
    expect((await call(mark, 'patch', `/lists/${groceries.id}`, { householdId: smiths.id, name: 'Groceries 2' })).body.name).toBe('Groceries 2');
  });
});

describe('membership changes, seen from the lists', () => {
  it('a new member sees the household\'s lists at once', async () => {
    expect(await lists(nina)).toEqual([]);
    await call(olivia, 'post', `/households/${smiths.id}/members`, { email: nina.email });
    expect(await lists(nina)).toEqual(['Groceries']);
  });

  it('the member leaves: he loses the shared list; his own shared lists leave with him (D-198)', async () => {
    await call(mark, 'post', '/lists', { name: "Mark's shared", householdId: smiths.id });
    expect(await lists(olivia)).toEqual(["Mark's shared", 'Groceries']);
    const res = await call(mark, 'delete', `/households/${smiths.id}/members/${mark.id}`);
    expect(res.status).toBe(200);
    expect(await lists(mark)).toEqual(["Mark's shared"]); // his, private now
    expect(await lists(olivia)).toEqual(['Groceries']);
    expect((await call(mark, 'get', `/lists/${groceries.id}`)).status).toBe(404);
  });

  it('the owner removes the member: same effect; his items stay on her list', async () => {
    await call(mark, 'post', `/lists/${groceries.id}/items`, { name: 'added by Mark' });
    expect((await call(olivia, 'delete', `/households/${smiths.id}/members/${mark.id}`)).status).toBe(200);
    expect(await lists(mark)).toEqual([]);
    expect(((await call(olivia, 'get', `/lists/${groceries.id}`)).body as ShoppingList).items.map((i) => i.name)).toContain('added by Mark');
  });

  it('the owner cannot remove herself; a member cannot remove someone else; nothing changes', async () => {
    await call(olivia, 'post', `/households/${smiths.id}/members`, { email: nina.email });
    const before = await database();
    expect((await call(olivia, 'delete', `/households/${smiths.id}/members/${olivia.id}`)).body).toEqual({ error: 'The owner cannot leave the household; delete it instead' });
    expect((await call(mark, 'delete', `/households/${smiths.id}/members/${nina.id}`)).body).toEqual({ error: 'Only the owner can remove other members' });
    expect((await call(mark, 'delete', `/households/${smiths.id}/members/${olivia.id}`)).body).toEqual({ error: 'Only the owner can remove other members' });
    expect(await database()).toBe(before);
    expect([await lists(mark), await lists(nina)]).toEqual([['Groceries'], ['Groceries']]);
  });

  it('deleting the household keeps its lists, private to their owners; members lose them', async () => {
    const marks = (await call(mark, 'post', '/lists', { name: "Mark's shared", householdId: smiths.id })).body as ShoppingList;
    expect((await call(olivia, 'delete', `/households/${smiths.id}`)).status).toBe(204);
    const oliviasNow = (await call(olivia, 'get', `/lists/${groceries.id}`)).body as ShoppingList;
    expect([oliviasNow.householdId, oliviasNow.items.map((i) => i.name)]).toEqual([null, ['milk', 'bread']]);
    expect(await lists(olivia)).toEqual(['Groceries']);
    expect(await lists(mark)).toEqual(["Mark's shared"]);
    expect(((await call(mark, 'get', `/lists/${marks.id}`)).body as ShoppingList).householdId).toBeNull();
    expect((await call(mark, 'get', `/lists/${groceries.id}`)).status).toBe(404);
  });

  it('a member deleting the household, or the outsider: 403 and 404, the lists stay shared', async () => {
    expect((await call(mark, 'delete', `/households/${smiths.id}`)).status).toBe(403);
    expect((await call(otto, 'delete', `/households/${smiths.id}`)).status).toBe(404);
    expect(await lists(mark)).toEqual(['Groceries']);
  });
});
