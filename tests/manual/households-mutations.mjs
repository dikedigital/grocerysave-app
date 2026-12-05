/**
 * The deliberate-bug check for the household endpoints (D-194 to D-201): each bug must make
 * server/tests/households.test.ts (api) or server/src/services/__tests__/households.test.ts (unit) fail.
 *
 *   node tests/manual/households-mutations.mjs            # needs Postgres and TEST_DATABASE_URL; about 3 minutes
 *   node tests/manual/households-mutations.mjs --only unit
 */
import { runMutations } from './mutation-runner.mjs';

const SERVICE = 'server/src/services/households.ts';
const ROUTE = 'server/src/routes/households.ts';

runMutations(
  [
    // The rules
    ['unit', 'a member may add members', SERVICE, "  if (access !== 'owner') throw forbidden('Only the owner can add members');", ''],
    ['unit', 'the owner may leave', SERVICE, "  if (access === 'owner' && targetUserId === callerId) throw forbidden", "  if (false) throw forbidden"],
    ['unit', 'a member may remove others', SERVICE, "  if (access === 'member' && targetUserId !== callerId) throw forbidden", '  if (false) throw forbidden'],
    ['unit', 'a member may not leave', SERVICE, "  if (access === 'member' && targetUserId !== callerId) throw forbidden", "  if (access === 'member') throw forbidden"],
    ['unit', 'a member may delete', SERVICE, "  if (access !== 'owner') throw forbidden('Only the owner can delete this household');", ''],
    ['unit', 'the email not lower-cased', 'server/src/routes/auth.ts', '/** The same email rule, for other bodies that name a user by email (households, D-195). */\nexport const emailField = email;', "/** The same email rule, for other bodies that name a user by email (households, D-195). */\nexport const emailField = text().transform((v) => v.trim());"],
    ['unit', 'no name limit', ROUTE, 'export const MAX_HOUSEHOLD_NAME_LENGTH = 80;', 'export const MAX_HOUSEHOLD_NAME_LENGTH = 8000;'],
    // Access
    ['api', 'an outsider treated as a member (403 instead of 404)', SERVICE, "        AND (h.owner_id = $2 OR EXISTS (SELECT 1 FROM household_members m WHERE m.household_id = h.id AND m.user_id = $2))\n      ${options.forUpdate", "\n      ${options.forUpdate"],
    ['api', 'GET lists every household', SERVICE, "      WHERE h.owner_id = $1 OR EXISTS (SELECT 1 FROM household_members m WHERE m.household_id = h.id AND m.user_id = $1)\n      ORDER BY h.created_at, h.id`", "      WHERE $1::uuid IS NOT NULL\n      ORDER BY h.created_at, h.id`"],
    ['api', 'rights checked before the body (403 for a bad body)', ROUTE, "      const { email } = addMemberSchema.parse(req.body);\n      assertCanAddMembers(access);", "      assertCanAddMembers(access);\n      const { email } = addMemberSchema.parse(req.body);"],
    ['api', 'the target looked up before the rights (404 instead of 403)', ROUTE, "      assertCanAddMembers(access);\n      const memberId = await findUserIdByEmail(db, email);\n      if (!memberId) throw notFound(NO_USER_WITH_EMAIL);", "      const memberId = await findUserIdByEmail(db, email);\n      if (!memberId) throw notFound(NO_USER_WITH_EMAIL);\n      assertCanAddMembers(access);"],
    ['api', 'not a member: 403 instead of 404', ROUTE, '      if (!current.members.some((m) => m.userId === targetId)) throw notFound(MEMBER_NOT_FOUND);\n      assertCanRemove(access, user.id, targetId);', '      assertCanRemove(access, user.id, targetId);\n      if (!current.members.some((m) => m.userId === targetId)) throw notFound(MEMBER_NOT_FOUND);'],
    // Creating and adding
    ['api', 'the creator not made a member', SERVICE, "  await db.query(\"INSERT INTO household_members (household_id, user_id, role) VALUES ($1, $2, 'owner')\", [rows[0].id, ownerId]);\n", ''],
    ['api', 'the creator made a plain member', SERVICE, "VALUES ($1, $2, 'owner')\", [rows[0].id, ownerId]);", "VALUES ($1, $2, 'member')\", [rows[0].id, ownerId]);"],
    ['api', 'an existing member answered 201', ROUTE, '    res.status(added ? 201 : 200).json(household);', '    res.status(201).json(household);'],
    ['api', 'a new member answered 200', ROUTE, '    res.status(added ? 201 : 200).json(household);', '    res.status(200).json(household);'],
    ['api', 'an unknown email: 200 doing nothing', ROUTE, '      if (!memberId) throw notFound(NO_USER_WITH_EMAIL);', "      if (!memberId) return { household: await getHousehold(db, id), added: false };"],
    ['api', 'email compared case-sensitively in SQL', SERVICE, "'SELECT id FROM users WHERE email = $1'", "'SELECT id FROM users WHERE email = upper($1)'"],
    ['api', 'no ON CONFLICT: adding an existing member fails instead of a no-op', SERVICE, "    \"INSERT INTO household_members (household_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT (household_id, user_id) DO NOTHING\",", "    \"INSERT INTO household_members (household_id, user_id, role) VALUES ($1, $2, 'member')\","],
    ['api', 'members not ordered (owner first)', SERVICE, "      ORDER BY m.household_id, (m.role = 'owner') DESC, m.joined_at, u.email, m.user_id`,", "      ORDER BY m.household_id, u.email DESC`,"],
    // Removing and deleting
    ['api', 'the removed member\'s lists stay in the household', SERVICE, '  const lists = await db.query(\n    `UPDATE shopping_lists SET household_id = NULL, updated_at = ${BUMP_UPDATED_AT} WHERE household_id = $1 AND owner_id = $2`,', '  const lists = await db.query(\n    `SELECT 1 WHERE $1::uuid IS NOT NULL AND $2::uuid IS NOT NULL`,'],
    ['api', 'every member\'s lists leave with one member', SERVICE, 'WHERE household_id = $1 AND owner_id = $2`,\n    [householdId, userId],', 'WHERE household_id = $1 AND $2::uuid IS NOT NULL`,\n    [householdId, userId],'],
    ['api', 'lists of a deleted household not bumped', SERVICE, "  const lists = await db.query(`UPDATE shopping_lists SET household_id = NULL, updated_at = ${BUMP_UPDATED_AT} WHERE household_id = $1`, [householdId]);", "  const lists = await db.query('SELECT 1 WHERE $1::uuid IS NOT NULL', [householdId]);"],
    ['api', 'the household not deleted (only its lists)', SERVICE, "  await db.query('DELETE FROM households WHERE id = $1', [householdId]);\n", ''],
    ['api', 'the log carries the household name', ROUTE, "{ userId: user.id, householdId: household.id });", "{ userId: user.id, householdId: household.id, name });"],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern server/src/services/__tests__/households.test.ts',
    api: 'npx jest --selectProjects api --runInBand --testPathPattern server/tests/households.test.ts',
  },
);
