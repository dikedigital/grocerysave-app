/**
 * Households (TECH_SPEC 6.3 **Households**; decisions D-194 to D-201): `GET /api/households`,
 * `POST /api/households`, `POST /api/households/:id/members`, `DELETE /api/households/:id/members/:userId`,
 * `DELETE /api/households/:id`. Every route needs a token (D-117).
 *
 * On `/:id` routes the checks run in this order, as for lists (D-129): the id is a uuid and the
 * caller belongs to the household (else 404 `Household not found`: the same for "does not exist" and
 * "not yours"), then the body (400), then the caller's rights (403), then the target (404: no user
 * with that email, or not a member).
 */
import type { Request } from 'express';
import { z } from 'zod';
import type { AppDeps } from '../deps';
import { withTransaction } from '../db/tx';
import { notFound } from '../httpError';
import { authUser } from '../middleware/auth';
import { OBJECT_BODY, isUuid, pathId, trimmedName } from '../middleware/validate';
import {
  HOUSEHOLD_NOT_FOUND,
  MEMBER_NOT_FOUND,
  NO_USER_WITH_EMAIL,
  addMember,
  assertCanAddMembers,
  assertCanDelete,
  assertCanRemove,
  createHousehold,
  deleteHousehold,
  findUserIdByEmail,
  getHousehold,
  householdAccess,
  listHouseholds,
  removeMember,
} from '../services/households';
import { emailField } from './auth';
import type { RouteBuilder } from './define';

/** The client's limit (HouseholdSection). */
export const MAX_HOUSEHOLD_NAME_LENGTH = 80;

export const createHouseholdSchema = z.object({ name: trimmedName(MAX_HOUSEHOLD_NAME_LENGTH) }, OBJECT_BODY);
/** The email is trimmed, lower-cased and checked as at registration (D-118, D-119, D-195). */
export const addMemberSchema = z.object({ email: emailField }, OBJECT_BODY);

export function householdRoutes(r: RouteBuilder, { pool, logger }: AppDeps): void {
  const log = logger.child('households');
  const householdId = (req: Request) => pathId(req.params.id, HOUSEHOLD_NOT_FOUND);

  r.get('/', async (req, res) => {
    res.json(await listHouseholds(pool, authUser(req).id));
  });

  r.post('/', async (req, res) => {
    const user = authUser(req);
    const { name } = createHouseholdSchema.parse(req.body);
    const household = await withTransaction(pool, (db) => createHousehold(db, user.id, name));
    log.info('household_created', `user ${user.id} created household ${household.id}`, { userId: user.id, householdId: household.id });
    res.status(201).json(household);
  });

  r.post('/:id/members', async (req, res) => {
    const user = authUser(req);
    const id = householdId(req);
    const { household, added } = await withTransaction(pool, async (db) => {
      const access = await householdAccess(db, user.id, id, { forUpdate: true });
      if (!access) throw notFound(HOUSEHOLD_NOT_FOUND);
      const { email } = addMemberSchema.parse(req.body);
      assertCanAddMembers(access);
      const memberId = await findUserIdByEmail(db, email);
      if (!memberId) throw notFound(NO_USER_WITH_EMAIL);
      const wasAdded = await addMember(db, id, memberId);
      if (wasAdded) log.info('household_member_added', `user ${user.id} added user ${memberId} to household ${id}`, { userId: user.id, householdId: id, memberId });
      return { household: await getHousehold(db, id), added: wasAdded };
    });
    // 201 when a membership was created; 200 when the user already was a member (a no-op, TECH_SPEC 6.3; D-197).
    res.status(added ? 201 : 200).json(household);
  });

  r.delete('/:id/members/:userId', async (req, res) => {
    const user = authUser(req);
    const id = householdId(req);
    const household = await withTransaction(pool, async (db) => {
      const access = await householdAccess(db, user.id, id, { forUpdate: true });
      if (!access) throw notFound(HOUSEHOLD_NOT_FOUND);
      const target = req.params.userId;
      // A malformed user id cannot be a member: 404, before any query (D-199).
      if (!isUuid(target)) throw notFound(MEMBER_NOT_FOUND);
      const targetId = target.toLowerCase();
      // Not a member is 404 before the rights are looked at (TECH_SPEC 6.3: "a user who is not a member is 404").
      const current = await getHousehold(db, id);
      if (!current.members.some((m) => m.userId === targetId)) throw notFound(MEMBER_NOT_FOUND);
      assertCanRemove(access, user.id, targetId);
      const listsMadePrivate = await removeMember(db, id, targetId);
      log.info('household_member_removed', `user ${user.id} removed user ${targetId} from household ${id}`, {
        userId: user.id, householdId: id, memberId: targetId, left: targetId === user.id, listsMadePrivate,
      });
      return getHousehold(db, id);
    });
    // The household after the removal, also for a member who just left it (TECH_SPEC 6.3; D-199).
    res.json(household);
  });

  r.delete('/:id', async (req, res) => {
    const user = authUser(req);
    const id = householdId(req);
    await withTransaction(pool, async (db) => {
      const access = await householdAccess(db, user.id, id, { forUpdate: true });
      if (!access) throw notFound(HOUSEHOLD_NOT_FOUND);
      assertCanDelete(access);
      const listsMadePrivate = await deleteHousehold(db, id);
      log.info('household_deleted', `user ${user.id} deleted household ${id}`, { userId: user.id, householdId: id, listsMadePrivate });
    });
    res.status(204).end();
  });
}
