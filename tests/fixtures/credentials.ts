/**
 * Test credentials, made fresh on every call, so the repository holds no secret or password
 * (D-282). Every test that signs tokens or registers a user takes its values from here.
 */
import { randomBytes } from 'node:crypto';

/** A random JWT signing secret (64 hex characters). */
export function testSecret(): string {
  return randomBytes(32).toString('hex');
}

/**
 * A random password that registration accepts: 27 characters, plain ASCII (well under bcrypt's 72
 * bytes), with an upper-case and a lower-case letter, so `toLowerCase()` always changes it.
 */
export function testPassword(): string {
  return `Pw-${randomBytes(12).toString('hex')}`;
}
