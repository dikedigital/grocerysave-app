/**
 * Household rules without a database (TECH_SPEC 6.3 **Households**; D-194 to D-201): who may add,
 * remove and delete, and the body rules with the exact messages the API sends. The HTTP and Postgres
 * side, with an owner, a member and an outsider, is in server/tests/households.test.ts.
 */
import type { ZodError } from 'zod';
import { HttpError } from '../../httpError';
import { formatZodError } from '../../middleware/errorHandler';
import { addMemberSchema, createHouseholdSchema } from '../../routes/households';
import { assertCanAddMembers, assertCanDelete, assertCanRemove } from '../households';

const refusal = (thrower: () => void) => {
  try {
    thrower();
    return null;
  } catch (error) {
    return error instanceof HttpError ? [error.status, error.message] : String(error);
  }
};

describe('the rules (TECH_SPEC 6.3)', () => {
  it('only the owner adds members: a member gets 403', () => {
    expect(refusal(() => assertCanAddMembers('owner'))).toBeNull();
    expect(refusal(() => assertCanAddMembers('member'))).toEqual([403, 'Only the owner can add members']);
  });

  it.each([
    ['owner', 'owner-id', 'member-id', null],
    ['owner', 'owner-id', 'owner-id', [403, 'The owner cannot leave the household; delete it instead']],
    ['member', 'member-id', 'member-id', null],
    ['member', 'member-id', 'owner-id', [403, 'Only the owner can remove other members']],
    ['member', 'member-id', 'other-member-id', [403, 'Only the owner can remove other members']],
  ] as const)('removing: %s %s removes %s -> %p', (access, caller, target, expected) => {
    expect(refusal(() => assertCanRemove(access, caller, target))).toEqual(expected);
  });

  it('only the owner deletes: a member gets 403', () => {
    expect(refusal(() => assertCanDelete('owner'))).toBeNull();
    expect(refusal(() => assertCanDelete('member'))).toEqual([403, 'Only the owner can delete this household']);
  });
});

describe('the bodies', () => {
  const message = (schema: { safeParse: (v: unknown) => { success: boolean; error?: unknown } }, body: unknown) => {
    const result = schema.safeParse(body);
    return result.success ? null : formatZodError(result.error as ZodError);
  };

  it('a household name: trimmed, 1 to 80 characters, one line', () => {
    expect(createHouseholdSchema.parse({ name: '  The Smiths  ' })).toEqual({ name: 'The Smiths' });
    expect(createHouseholdSchema.parse({ name: 'x'.repeat(80) }).name).toHaveLength(80);
    expect(message(createHouseholdSchema, {})).toBe('name: is required');
    expect(message(createHouseholdSchema, { name: '   ' })).toBe('name: is required');
    expect(message(createHouseholdSchema, { name: 'x'.repeat(81) })).toBe('name: must be at most 80 characters');
    expect(message(createHouseholdSchema, { name: 'a\nb' })).toBe('name: must not contain control characters');
    expect(message(createHouseholdSchema, { name: 42 })).toBe('name: must be text');
    expect(message(createHouseholdSchema, [])).toBe('The request body must be a JSON object');
  });

  it('a member email: trimmed and lower-cased, checked as at registration (D-195)', () => {
    expect(addMemberSchema.parse({ email: '  Nina.Ray@Example.COM ' })).toEqual({ email: 'nina.ray@example.com' });
    expect(message(addMemberSchema, {})).toBe('email: is required');
    expect(message(addMemberSchema, { email: '' })).toBe('email: is required');
    expect(message(addMemberSchema, { email: 'nina' })).toBe('email: must be a valid email address');
    expect(message(addMemberSchema, { email: 'nina@exa\u0000mple.com' })).toBe('email: must be a valid email address');
    expect(message(addMemberSchema, { email: ['nina@example.com'] })).toBe('email: must be text');
    expect(message(addMemberSchema, 'nina@example.com')).toBe('The request body must be a JSON object');
  });
});
