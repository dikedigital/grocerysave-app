/**
 * The deliberate-bug check for lists shared with households (D-202 to D-207): each bug must make
 * server/tests/sharing.test.ts fail (plus the unit test of the visibility condition, for its text).
 *
 *   node tests/manual/sharing-mutations.mjs               # needs Postgres and TEST_DATABASE_URL; about 4 minutes
 */
import { runMutations } from './mutation-runner.mjs';

const LISTS = 'server/src/services/lists.ts';
const LIST_ROUTES = 'server/src/routes/lists.ts';
const ITEMS = 'server/src/routes/items.ts';
const VISIBLE = 'return `(${list}.owner_id = ${userParam} OR (${list}.household_id IS NOT NULL AND EXISTS (SELECT 1 FROM household_members hm WHERE hm.household_id = ${list}.household_id AND hm.user_id = ${userParam})))`;';

runMutations(
  [
    // Who sees a list
    ['api', 'owner-only visibility again (no sharing)', LISTS, VISIBLE, 'return `${list}.owner_id = ${userParam}`;'],
    ['api', 'a member of ANY household sees every shared list', LISTS, VISIBLE, 'return `(${list}.owner_id = ${userParam} OR (${list}.household_id IS NOT NULL AND EXISTS (SELECT 1 FROM household_members hm WHERE hm.user_id = ${userParam})))`;'],
    ['api', 'anyone sees a shared list', LISTS, VISIBLE, 'return `(${list}.owner_id = ${userParam} OR ${list}.household_id IS NOT NULL)`;'],
    ['api', 'the household\'s owner sees its lists, the members do not', LISTS, VISIBLE, 'return `(${list}.owner_id = ${userParam} OR EXISTS (SELECT 1 FROM households hh WHERE hh.id = ${list}.household_id AND hh.owner_id = ${userParam}))`;'],
    // What a member may do
    ['api', 'a member counted as the owner', LISTS, "  return `CASE WHEN ${list}.owner_id = ${userParam} THEN 'owner' ELSE 'member' END`;", "  return `'owner'`;"],
    ['api', 'the household\'s owner counted as the owner of every shared list', LISTS, "  return `CASE WHEN ${list}.owner_id = ${userParam} THEN 'owner' ELSE 'member' END`;", "  return `CASE WHEN ${list}.owner_id = ${userParam} OR EXISTS (SELECT 1 FROM households hh WHERE hh.id = ${list}.household_id AND hh.owner_id = ${userParam}) THEN 'owner' ELSE 'member' END`;"],
    ['api', 'a member may change the household', LISTS, "    if (access !== 'owner') throw forbidden('Only the owner can change who the list is shared with');\n", ''],
    ['api', 'a member may delete the list', LISTS, "  if (access !== 'owner') throw forbidden('Only the owner can delete this list');", ''],
    ['api', 'a member may not rename', LISTS, "  if (patch.name !== undefined && patch.name !== current.name) changes.name = patch.name;", "  if (patch.name !== undefined && patch.name !== current.name) {\n    if (access !== 'owner') throw forbidden('Only the owner can rename');\n    changes.name = patch.name;\n  }"],
    ['api', 'members may not add items', ITEMS, "      if (!(await findVisibleList(db, user.id, listId, { forUpdate: true }))) throw notFound(LIST_NOT_FOUND);\n      const input = newItemSchema.parse(req.body);", "      if ((await findVisibleList(db, user.id, listId, { forUpdate: true }))?.access !== 'owner') throw notFound(LIST_NOT_FOUND);\n      const input = newItemSchema.parse(req.body);"],
    // Where a list may go
    ['api', 'a list moved to any household (the target not checked)', LIST_ROUTES, '      if (changes.householdId) await assertMember(db, user.id, changes.householdId);\n', ''],
    ['api', 'the target checked before the rights (404 instead of 403 for a member)', LIST_ROUTES, '      const patch = patchListSchema.parse(req.body);\n', '      const patch = patchListSchema.parse(req.body);\n      if (patch.householdId) await assertMember(db, user.id, patch.householdId);\n'],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern server/src/services/__tests__/lists.test.ts',
    api: 'npx jest --selectProjects api --runInBand --testPathPattern server/tests/sharing.test.ts',
  },
);
