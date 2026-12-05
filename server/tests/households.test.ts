/**
 * Households through HTTP against TEST_DATABASE_URL (TECH_SPEC 6.3 **Households**; decisions D-194 to
 * D-201), with four users:
 *   - Olivia, the OWNER of "The Smiths";
 *   - Mark, a MEMBER of it;
 *   - Otto, an OUTSIDER (he owns a household of his own, "Otto's flat");
 *   - Nina, who belongs to nothing and can be added.
 *
 * Asked: the creator becomes owner and member; only the owner adds members (member 403, outsider
 * 404); an unknown email is 404; email matching ignores case; adding an existing member is a no-op
 * that returns 200; the permissions of every route with an owner, a member and an outsider.
 *
 * After every test: nothing was answered 500 and Postgres refused no input.
 */
import { createHash } from 'node:crypto';
import type { Pool } from 'pg';
import request from 'supertest';
import type { Household, ShoppingList } from '../../src/models';
import { createApp, listApiRoutes } from '../src/app';
import { DEMO_EMAIL, DEMO_HOUSEHOLD_NAME, PARTNER_EMAIL, seedCatalog, seedDemo } from '../src/db/seed';
import { createLogger, memorySink, silentLogger } from '../src/logger';
import { signToken } from '../src/services/tokens';
import { count, resetDatabase, testPool } from './helpers/db';
import { testSecret } from '../../tests/fixtures/credentials';

jest.setTimeout(60000);

const SECRET = testSecret();
const NOBODY = '3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69';

let pool: Pool;
let app: ReturnType<typeof createApp>;
const sink = memorySink();

interface TestUser {
  id: string;
  auth: string;
  email: string;
  name: string;
}
let olivia: TestUser; // owner
let mark: TestUser; // member
let otto: TestUser; // outsider
let nina: TestUser; // can be added
let smiths: Household;
let ottosFlat: Household;

beforeAll(async () => {
  pool = testPool();
  await resetDatabase(pool);
  await seedCatalog(pool, { logger: silentLogger });
  app = createApp(pool, { jwtSecret: SECRET, logger: createLogger({ level: 'debug', sinks: [sink], component: 'test.http' }) });
});
afterAll(async () => {
  await pool.end();
});

async function makeUser(name: string): Promise<TestUser> {
  const email = `${name.toLowerCase()}@example.com`;
  const { rows } = await pool.query<{ id: string }>("INSERT INTO users (email, password_hash, display_name) VALUES ($1, 'x', $2) RETURNING id", [email, name]);
  return { id: rows[0].id, auth: `Bearer ${signToken(rows[0].id, SECRET)}`, email, name };
}

type App = ReturnType<typeof createApp>;
const api = {
  list: (u: TestUser, a: App = app) => request(a).get('/api/households').set('Authorization', u.auth),
  create: (u: TestUser, body: unknown) => request(app).post('/api/households').set('Authorization', u.auth).send(body as object),
  add: (u: TestUser, householdId: string, body: unknown) => request(app).post(`/api/households/${householdId}/members`).set('Authorization', u.auth).send(body as object),
  remove: (u: TestUser, householdId: string, userId: string) => request(app).delete(`/api/households/${householdId}/members/${userId}`).set('Authorization', u.auth),
  destroy: (u: TestUser, householdId: string) => request(app).delete(`/api/households/${householdId}`).set('Authorization', u.auth),
};

/** Every household, membership and list (with updated_at), hashed: a refused request must not move it. */
async function database(): Promise<string> {
  const households = await pool.query('SELECT * FROM households ORDER BY id');
  const members = await pool.query('SELECT * FROM household_members ORDER BY household_id, user_id');
  const lists = await pool.query('SELECT * FROM shopping_lists ORDER BY id');
  return createHash('sha256').update(JSON.stringify([households.rows, members.rows, lists.rows])).digest('hex');
}

const memberIds = (h: Household) => h.members.map((m) => m.userId);

beforeEach(async () => {
  await pool.query('TRUNCATE users, households CASCADE');
  [olivia, mark, otto, nina] = [await makeUser('Olivia'), await makeUser('Mark'), await makeUser('Otto'), await makeUser('Nina')];
  smiths = (await api.create(olivia, { name: 'The Smiths' })).body;
  smiths = (await api.add(olivia, smiths.id, { email: mark.email })).body;
  ottosFlat = (await api.create(otto, { name: "Otto's flat" })).body;
  sink.records.length = 0;
});
afterEach(() => {
  expect(sink.records.filter((r) => r.event === 'request_failed' || r.event === 'response_failed')).toEqual([]);
  expect(sink.records.filter((r) => r.event === 'database_input_rejected')).toEqual([]);
});

describe('POST /api/households: the creator becomes owner and member', () => {
  it('201 with the household: the creator is ownerId and its only member, with the role owner', async () => {
    const res = await api.create(nina, { name: '  Nina and co  ' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(String), name: 'Nina and co', ownerId: nina.id,
      members: [{ userId: nina.id, email: 'nina@example.com', displayName: 'Nina', role: 'owner' }],
    });
    const { rows } = await pool.query('SELECT user_id, role FROM household_members WHERE household_id = $1', [res.body.id]);
    expect(rows).toEqual([{ user_id: nina.id, role: 'owner' }]);
    expect((await api.list(nina)).body).toEqual([res.body]);
  });

  it('two households may have the same name; a user may own several', async () => {
    expect((await api.create(olivia, { name: 'The Smiths' })).status).toBe(201);
    expect((await api.list(olivia)).body.map((h: Household) => h.name)).toEqual(['The Smiths', 'The Smiths']);
  });

  it.each([
    [{}, 'name: is required'],
    [{ name: '   ' }, 'name: is required'],
    [{ name: 'x'.repeat(81) }, 'name: must be at most 80 characters'],
    [{ name: 7 }, 'name: must be text'],
    [[], 'The request body must be a JSON object'],
  ])('%p -> 400 %s, nothing created', async (body, error) => {
    const before = await count(pool, 'households');
    const res = await api.create(nina, body);
    expect([res.status, res.body]).toEqual([400, { error }]);
    expect(await count(pool, 'households')).toBe(before);
  });
});

describe('GET /api/households: the households the caller belongs to', () => {
  it('owner and member see "The Smiths" with both members, the owner first; the outsider sees only his own', async () => {
    const expected = {
      id: smiths.id, name: 'The Smiths', ownerId: olivia.id,
      members: [
        { userId: olivia.id, email: 'olivia@example.com', displayName: 'Olivia', role: 'owner' },
        { userId: mark.id, email: 'mark@example.com', displayName: 'Mark', role: 'member' },
      ],
    };
    expect((await api.list(olivia)).body).toEqual([expected]);
    expect((await api.list(mark)).body).toEqual([expected]);
    expect((await api.list(otto)).body.map((h: Household) => h.name)).toEqual(["Otto's flat"]);
    expect((await api.list(nina)).body).toEqual([]);
  });

  it('several households, oldest first; members by the date they joined, the owner first', async () => {
    await api.add(otto, ottosFlat.id, { email: mark.email });
    await api.add(olivia, smiths.id, { email: nina.email });
    expect((await api.list(mark)).body.map((h: Household) => h.name)).toEqual(['The Smiths', "Otto's flat"]);
    expect((await api.list(olivia)).body[0].members.map((m: { displayName: string }) => m.displayName)).toEqual(['Olivia', 'Mark', 'Nina']);
  });

  it('the seeded demo household: the demo user owns it and the partner is a member', async () => {
    await pool.query('TRUNCATE users, households CASCADE');
    await seedDemo(pool, { logger: silentLogger });
    const { rows } = await pool.query<{ id: string; email: string }>('SELECT id, email FROM users');
    const partner = rows.find((r) => r.email === PARTNER_EMAIL)!;
    const demo = rows.find((r) => r.email === DEMO_EMAIL)!;
    const res = await request(app).get('/api/households').set('Authorization', `Bearer ${signToken(partner.id, SECRET)}`);
    expect(res.body).toEqual([{
      id: expect.any(String), name: DEMO_HOUSEHOLD_NAME, ownerId: demo.id,
      members: [
        { userId: demo.id, email: DEMO_EMAIL, displayName: 'Demo Shopper', role: 'owner' },
        { userId: partner.id, email: PARTNER_EMAIL, displayName: 'Demo Partner', role: 'member' },
      ],
    }]);
  });
});

describe('POST /api/households/:id/members: only the owner adds, by email', () => {
  it('the owner adds Nina: 201, the household with Nina as a member; Nina now sees it', async () => {
    const res = await api.add(olivia, smiths.id, { email: nina.email });
    expect(res.status).toBe(201);
    expect(res.body.members.map((m: { displayName: string; role: string }) => `${m.displayName} ${m.role}`)).toEqual(['Olivia owner', 'Mark member', 'Nina member']);
    expect((await api.list(nina)).body.map((h: Household) => h.id)).toEqual([smiths.id]);
  });

  it('the email matches whatever its case and surrounding spaces', async () => {
    const res = await api.add(olivia, smiths.id, { email: '  NINA@Example.COM ' });
    expect([res.status, memberIds(res.body)]).toEqual([201, [olivia.id, mark.id, nina.id]]);
  });

  it('adding an existing member is a no-op that returns 200 with the household (also in another case, also the owner)', async () => {
    for (const email of [mark.email, 'MARK@EXAMPLE.COM', olivia.email]) {
      const before = await database();
      const res = await api.add(olivia, smiths.id, { email });
      expect([email, res.status, res.body]).toEqual([email, 200, smiths]);
      expect(await database()).toBe(before);
    }
  });

  it('an unknown email: 404 "No user with this email"', async () => {
    const res = await api.add(olivia, smiths.id, { email: 'nobody@example.com' });
    expect([res.status, res.body]).toEqual([404, { error: 'No user with this email' }]);
  });

  it.each([
    [{}, 'email: is required'],
    [{ email: 'nina' }, 'email: must be a valid email address'],
    [{ email: 42 }, 'email: must be text'],
  ])('the owner with a bad body %p: 400 %s', async (body, error) => {
    const res = await api.add(olivia, smiths.id, body);
    expect([res.status, res.body]).toEqual([400, { error }]);
  });

  it('two adds of the same user at the same moment: one 201, one 200, one membership', async () => {
    const [a, b] = await Promise.all([api.add(olivia, smiths.id, { email: nina.email }), api.add(olivia, smiths.id, { email: 'Nina@example.com' })]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(await count(pool, 'household_members', `WHERE household_id = '${smiths.id}' AND user_id = '${nina.id}'`)).toBe(1);
  });
});

describe('the permissions: owner, member and outsider on every route (TECH_SPEC 6.3)', () => {
  type Who = 'owner' | 'member' | 'outsider';
  const as = (who: Who) => ({ owner: olivia, member: mark, outsider: otto })[who];

  /** [action, who, request, expected status, expected error (or null: success)]. */
  const MATRIX: Array<[string, Who, () => Promise<request.Response>, number, string | null]> = [
    ['add Nina', 'owner', () => api.add(olivia, smiths.id, { email: nina.email }), 201, null],
    ['add Nina', 'member', () => api.add(mark, smiths.id, { email: nina.email }), 403, 'Only the owner can add members'],
    ['add Nina', 'outsider', () => api.add(otto, smiths.id, { email: nina.email }), 404, 'Household not found'],
    ['remove Mark', 'owner', () => api.remove(olivia, smiths.id, mark.id), 200, null],
    ['remove Mark (himself: leave)', 'member', () => api.remove(mark, smiths.id, mark.id), 200, null],
    ['remove Mark', 'outsider', () => api.remove(otto, smiths.id, mark.id), 404, 'Household not found'],
    ['remove Olivia (the owner)', 'owner', () => api.remove(olivia, smiths.id, olivia.id), 403, 'The owner cannot leave the household; delete it instead'],
    ['remove Olivia (the owner)', 'member', () => api.remove(mark, smiths.id, olivia.id), 403, 'Only the owner can remove other members'],
    ['remove Olivia (the owner)', 'outsider', () => api.remove(otto, smiths.id, olivia.id), 404, 'Household not found'],
    ['remove Otto (not a member)', 'owner', () => api.remove(olivia, smiths.id, otto.id), 404, 'Member not found'],
    ['remove Otto (not a member)', 'member', () => api.remove(mark, smiths.id, otto.id), 404, 'Member not found'],
    ['remove Otto (himself, not a member)', 'outsider', () => api.remove(otto, smiths.id, otto.id), 404, 'Household not found'],
    ['delete the household', 'owner', () => api.destroy(olivia, smiths.id), 204, null],
    ['delete the household', 'member', () => api.destroy(mark, smiths.id), 403, 'Only the owner can delete this household'],
    ['delete the household', 'outsider', () => api.destroy(otto, smiths.id), 404, 'Household not found'],
    ['see it in GET /households', 'owner', () => api.list(olivia), 200, null],
    ['see it in GET /households', 'member', () => api.list(mark), 200, null],
  ];

  it.each(MATRIX)('%s, as the %s: %p', async (_action, _who, send, status, error) => {
    const before = await database();
    const res = await send();
    expect(res.status).toBe(status);
    if (error !== null) {
      expect(res.body).toEqual({ error });
      expect(await database()).toBe(before); // a refusal changes nothing
    }
  });

  it('the outsider does not see it in GET /households, and cannot tell it from a household that does not exist', async () => {
    expect((await api.list(otto)).body.map((h: Household) => h.id)).not.toContain(smiths.id);
    for (const send of [
      (id: string) => api.add(otto, id, { email: nina.email }),
      (id: string) => api.remove(otto, id, mark.id),
      (id: string) => api.destroy(otto, id),
    ]) {
      const real = await send(smiths.id);
      const missing = await send(NOBODY);
      expect([real.status, real.body]).toEqual([missing.status, missing.body]);
      expect(real.status).toBe(404);
    }
  });

  it('order of checks (D-194): a bad body is 404 for the outsider, 400 for the member, then 403 with a valid body', async () => {
    expect((await api.add(otto, smiths.id, { email: 'nope' })).status).toBe(404);
    expect((await api.add(mark, smiths.id, { email: 'nope' })).status).toBe(400);
    expect((await api.add(mark, smiths.id, { email: 'nobody@example.com' })).status).toBe(403); // not 404: rights before the target
  });

  it.each(['owner', 'member', 'outsider'] as const)('a malformed or unknown household id is 404 "Household not found" for the %s', async (who) => {
    const user = as(who);
    for (const id of ['not-a-uuid', NOBODY]) {
      for (const res of [await api.add(user, id, { email: nina.email }), await api.remove(user, id, mark.id), await api.destroy(user, id)]) {
        expect([id, res.status, res.body]).toEqual([id, 404, { error: 'Household not found' }]);
      }
    }
  });

  it('a malformed or unknown user id to remove is 404 "Member not found"', async () => {
    for (const userId of ['not-a-uuid', NOBODY]) {
      const res = await api.remove(olivia, smiths.id, userId);
      expect([userId, res.status, res.body]).toEqual([userId, 404, { error: 'Member not found' }]);
    }
  });
});

describe('after a removal, a departure and a deletion', () => {
  it('the owner removes Mark: the household without him; Mark no longer sees it', async () => {
    const res = await api.remove(olivia, smiths.id, mark.id);
    expect([res.status, memberIds(res.body)]).toEqual([200, [olivia.id]]);
    expect((await api.list(mark)).body).toEqual([]);
  });

  it('Mark leaves: 200 with the household after his departure (the client drops it); a second time is 404', async () => {
    const res = await api.remove(mark, smiths.id, mark.id);
    expect([res.status, res.body.id, memberIds(res.body)]).toEqual([200, smiths.id, [olivia.id]]);
    expect((await api.remove(mark, smiths.id, mark.id)).status).toBe(404); // no longer a member: the household is not his
  });

  it('a member\'s own lists leave the household with him; the others\' stay (D-198)', async () => {
    const share = async (user: TestUser, name: string) =>
      (await request(app).post('/api/lists').set('Authorization', user.auth).send({ name, householdId: smiths.id })).body as ShoppingList;
    const marks = await share(mark, "Mark's list");
    const olivias = await share(olivia, "Olivia's list");
    await api.remove(olivia, smiths.id, mark.id);
    const { rows } = await pool.query('SELECT name, household_id, updated_at FROM shopping_lists ORDER BY name');
    expect(rows.map((r) => [r.name, r.household_id])).toEqual([["Mark's list", null], ["Olivia's list", smiths.id]]);
    expect(rows[0].updated_at.toISOString() > marks.updatedAt).toBe(true); // moved, so polling clients see it
    expect(rows[1].updated_at.toISOString()).toBe(olivias.updatedAt);
  });

  it('the owner deletes it: 204; the members see no household; its lists are kept, private to their owners, updated_at moved', async () => {
    const list = (await request(app).post('/api/lists').set('Authorization', olivia.auth).send({ name: 'Groceries', householdId: smiths.id })).body as ShoppingList;
    await new Promise((resolve) => setTimeout(resolve, 5));
    const res = await api.destroy(olivia, smiths.id);
    expect([res.status, res.text]).toEqual([204, '']);
    expect((await api.list(olivia)).body).toEqual([]);
    expect((await api.list(mark)).body).toEqual([]);
    expect(await count(pool, 'household_members', `WHERE household_id = '${smiths.id}'`)).toBe(0);
    const after = (await request(app).get(`/api/lists/${list.id}`).set('Authorization', olivia.auth)).body as ShoppingList;
    expect([after.name, after.householdId, after.updatedAt > list.updatedAt]).toEqual(['Groceries', null, true]);
    expect((await api.list(otto)).body.map((h: Household) => h.name)).toEqual(["Otto's flat"]); // other households untouched
  });
});

describe('access, log and cost', () => {
  it('the five routes are declared and need a token (D-117)', async () => {
    const routes = listApiRoutes(app).filter((r) => r.path.startsWith('/api/households')).map((r) => `${r.method} ${r.path} ${r.access}`);
    expect(routes.sort()).toEqual([
      'DELETE /api/households/:id signed-in',
      'DELETE /api/households/:id/members/:userId signed-in',
      'GET /api/households signed-in',
      'POST /api/households signed-in',
      'POST /api/households/:id/members signed-in',
    ]);
    expect((await request(app).get('/api/households')).status).toBe(401);
    expect((await request(app).delete(`/api/households/${smiths.id}`)).status).toBe(401);
  });

  it('other methods and paths are the JSON 404 (D-108, D-109)', async () => {
    for (const [method, path] of [['get', `/api/households/${smiths.id}`], ['patch', `/api/households/${smiths.id}`], ['get', `/api/households/${smiths.id}/members`]] as const) {
      const res = await request(app)[method](path).set('Authorization', olivia.auth);
      expect([method, res.status, res.body]).toEqual([method, 404, { error: `Not found: ${method.toUpperCase()} ${path}` }]);
    }
  });

  it('the log: created, added, removed (left or not), deleted, with ids only, never an email or a name', async () => {
    const created = (await api.create(nina, { name: 'Secret Name' })).body as Household;
    await api.add(nina, created.id, { email: mark.email });
    await api.remove(mark, created.id, mark.id);
    await api.destroy(nina, created.id);
    const events = sink.records.filter((r) => String(r.event).startsWith('household_'));
    expect(events.map((r) => [r.event, r.householdId, r.left])).toEqual([
      ['household_created', created.id, undefined],
      ['household_member_added', created.id, undefined],
      ['household_member_removed', created.id, true],
      ['household_deleted', created.id, undefined],
    ]);
    const everything = JSON.stringify(sink.records);
    for (const secret of ['Secret Name', 'mark@example.com', 'nina@example.com']) expect(everything).not.toContain(secret);
  });

  it('GET /households: 3 SQL statements whatever the number of households (the user, the households, all members)', async () => {
    const statements = async () => {
      const spy = jest.spyOn(pool, 'query');
      try {
        await api.list(mark);
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };
    const one = await statements();
    for (let i = 0; i < 5; i += 1) {
      const h = (await api.create(otto, { name: `h${i}` })).body as Household;
      await api.add(otto, h.id, { email: mark.email });
    }
    expect([one, await statements()]).toEqual([3, 3]);
  });
});
