/**
 * Households (TECH_SPEC 6.3 **Households**; decisions D-194 to D-201). Every answer is the `Household`
 * with its members (`HouseholdMember`: user id, email, display name, role).
 *
 * Who may do what is decided by the caller's access to the household (`HouseholdAccess`): `owner`,
 * `member`, or none (an outsider sees a 404, as for lists: D-125). The rules are pure functions
 * (`assertCanAddMembers`, `assertCanRemove`, `assertCanDelete`), tested on their own; the routes apply
 * them inside one transaction that holds the household row lock, so two changes to one household are
 * applied one after the other.
 */
import type { Household, HouseholdMember } from '../../../src/models';
import type { Queryable } from '../db/pool';
import { forbidden, notFound } from '../httpError';
import { BUMP_UPDATED_AT } from './lists';

export const HOUSEHOLD_NOT_FOUND = 'Household not found';
export const MEMBER_NOT_FOUND = 'Member not found';
export const NO_USER_WITH_EMAIL = 'No user with this email';

export type HouseholdAccess = 'owner' | 'member';

/** True when `userId` is a member (owner included) of the household. */
export async function isHouseholdMember(db: Queryable, userId: string, householdId: string): Promise<boolean> {
  const { rowCount } = await db.query('SELECT 1 FROM household_members WHERE household_id = $1 AND user_id = $2', [householdId, userId]);
  return (rowCount ?? 0) > 0;
}

/**
 * The caller's access to a household, or null when it does not exist or they do not belong to it (the
 * same answer: 404). The owner is `households.owner_id`; a member has a `household_members` row.
 * `forUpdate` locks the household row until the transaction ends.
 */
export async function householdAccess(db: Queryable, userId: string, householdId: string, options: { forUpdate?: boolean } = {}): Promise<HouseholdAccess | null> {
  const { rows } = await db.query<{ access: HouseholdAccess }>(
    `SELECT CASE WHEN h.owner_id = $2 THEN 'owner' ELSE 'member' END AS access
       FROM households h
      WHERE h.id = $1
        AND (h.owner_id = $2 OR EXISTS (SELECT 1 FROM household_members m WHERE m.household_id = h.id AND m.user_id = $2))
      ${options.forUpdate ? 'FOR UPDATE OF h' : ''}`,
    [householdId, userId],
  );
  return rows[0]?.access ?? null;
}

interface HouseholdRow {
  id: string;
  name: string;
  owner_id: string;
}

interface MemberRow {
  household_id: string;
  user_id: string;
  email: string;
  display_name: string;
  role: 'owner' | 'member';
}

/**
 * The households with their members, in the order given, in **one** query for all members. Members:
 * the owner first, then by the date they joined, then by email (D-196).
 */
async function withMembers(db: Queryable, households: HouseholdRow[]): Promise<Household[]> {
  if (households.length === 0) return [];
  const { rows } = await db.query<MemberRow>(
    `SELECT m.household_id, m.user_id, u.email, u.display_name, m.role
       FROM household_members m JOIN users u ON u.id = m.user_id
      WHERE m.household_id = ANY($1::uuid[])
      ORDER BY m.household_id, (m.role = 'owner') DESC, m.joined_at, u.email, m.user_id`,
    [households.map((h) => h.id)],
  );
  const members = new Map<string, HouseholdMember[]>(households.map((h) => [h.id, []]));
  for (const row of rows) {
    members.get(row.household_id)?.push({ userId: row.user_id, email: row.email, displayName: row.display_name, role: row.role });
  }
  return households.map((h) => ({ id: h.id, name: h.name, ownerId: h.owner_id, members: members.get(h.id) ?? [] }));
}

/** The households the user belongs to, oldest first (D-196). Two queries. */
export async function listHouseholds(db: Queryable, userId: string): Promise<Household[]> {
  const { rows } = await db.query<HouseholdRow>(
    `SELECT h.id, h.name, h.owner_id FROM households h
      WHERE h.owner_id = $1 OR EXISTS (SELECT 1 FROM household_members m WHERE m.household_id = h.id AND m.user_id = $1)
      ORDER BY h.created_at, h.id`,
    [userId],
  );
  return withMembers(db, rows);
}

/** One household with its members (whoever asks: access is checked by the caller). */
export async function getHousehold(db: Queryable, householdId: string): Promise<Household> {
  const { rows } = await db.query<HouseholdRow>('SELECT id, name, owner_id FROM households WHERE id = $1', [householdId]);
  return (await withMembers(db, rows))[0];
}

/** Creates the household; the creator becomes its owner and its first member (TECH_SPEC 6.3). Run in a transaction. */
export async function createHousehold(db: Queryable, ownerId: string, name: string): Promise<Household> {
  const { rows } = await db.query<HouseholdRow>('INSERT INTO households (name, owner_id) VALUES ($1, $2) RETURNING id, name, owner_id', [name, ownerId]);
  await db.query("INSERT INTO household_members (household_id, user_id, role) VALUES ($1, $2, 'owner')", [rows[0].id, ownerId]);
  return getHousehold(db, rows[0].id);
}

// ---------- The rules (pure) ----------

/** Only the owner adds members: 403 for a member (an outsider never gets here: 404). */
export function assertCanAddMembers(access: HouseholdAccess): void {
  if (access !== 'owner') throw forbidden('Only the owner can add members');
}

/**
 * Removing `targetUserId` (already known to be a member): the owner may remove anyone but themselves;
 * a member may remove only themselves (leave); anything else is 403 (TECH_SPEC 6.3).
 */
export function assertCanRemove(access: HouseholdAccess, callerId: string, targetUserId: string): void {
  if (access === 'owner' && targetUserId === callerId) throw forbidden('The owner cannot leave the household; delete it instead');
  if (access === 'member' && targetUserId !== callerId) throw forbidden('Only the owner can remove other members');
}

/** Only the owner deletes a household: 403 for a member. */
export function assertCanDelete(access: HouseholdAccess): void {
  if (access !== 'owner') throw forbidden('Only the owner can delete this household');
}

// ---------- Changes (inside a transaction holding the household lock) ----------

/** The id of the user with this (already trimmed and lower-cased) email, or null. */
export async function findUserIdByEmail(db: Queryable, email: string): Promise<string | null> {
  const { rows } = await db.query<{ id: string }>('SELECT id FROM users WHERE email = $1', [email]);
  return rows[0]?.id ?? null;
}

/** Adds the user as a member; false when they already were one (nothing changes). */
export async function addMember(db: Queryable, householdId: string, userId: string): Promise<boolean> {
  const { rowCount } = await db.query(
    "INSERT INTO household_members (household_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT (household_id, user_id) DO NOTHING",
    [householdId, userId],
  );
  return (rowCount ?? 0) > 0;
}

/**
 * Removes a member and takes **their own** lists out of the household (private again, `updated_at`
 * moved so polling clients see it): a list may only be shared with a household its owner belongs to
 * (D-130, D-198). Returns how many lists were taken out; 404 when the user is not a member.
 */
export async function removeMember(db: Queryable, householdId: string, userId: string): Promise<number> {
  const { rowCount } = await db.query('DELETE FROM household_members WHERE household_id = $1 AND user_id = $2', [householdId, userId]);
  if ((rowCount ?? 0) === 0) throw notFound(MEMBER_NOT_FOUND);
  const lists = await db.query(
    `UPDATE shopping_lists SET household_id = NULL, updated_at = ${BUMP_UPDATED_AT} WHERE household_id = $1 AND owner_id = $2`,
    [householdId, userId],
  );
  return lists.rowCount ?? 0;
}

/**
 * Deletes the household. Its lists are kept and become private to their owners (TECH_SPEC 6.3), with
 * `updated_at` moved (the foreign key's ON DELETE SET NULL alone would not tell polling clients).
 * Members go with the household (ON DELETE CASCADE). Returns how many lists were made private.
 */
export async function deleteHousehold(db: Queryable, householdId: string): Promise<number> {
  const lists = await db.query(`UPDATE shopping_lists SET household_id = NULL, updated_at = ${BUMP_UPDATED_AT} WHERE household_id = $1`, [householdId]);
  await db.query('DELETE FROM households WHERE id = $1', [householdId]);
  return lists.rowCount ?? 0;
}
