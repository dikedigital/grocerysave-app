/**
 * The configuration has no built-in credentials (D-280): DATABASE_URL, JWT_SECRET and DEMO_PASSWORD
 * come from the environment only, and `assertEnv` names whatever is missing, never a value.
 */
import { testSecret } from '../../../tests/fixtures/credentials';
import { assertEnv, missingEnv, SERVER_ENV } from '../config';

/** `config` as a fresh import would read it from `env` alone. */
function configWith(env: NodeJS.ProcessEnv) {
  const saved = process.env;
  process.env = { ...env };
  try {
    let loaded: typeof import('../config') | undefined;
    jest.isolateModules(() => {
      loaded = jest.requireActual<typeof import('../config')>('../config');
    });
    return loaded!.config;
  } finally {
    process.env = saved;
  }
}

describe('config without the environment', () => {
  it('has no database URL, JWT secret or demo password of its own', () => {
    const config = configWith({});
    expect([config.databaseUrl, config.jwtSecret, config.demoPassword]).toEqual(['', '', '']);
  });

  it('takes them from the environment; blank counts as unset', () => {
    const set = configWith({ DATABASE_URL: ' postgres://localhost/db ', JWT_SECRET: 'abc', DEMO_PASSWORD: ' pw-12345 ' });
    expect([set.databaseUrl, set.jwtSecret, set.demoPassword]).toEqual(['postgres://localhost/db', 'abc', 'pw-12345']);
    const blank = configWith({ DATABASE_URL: '  ', JWT_SECRET: ' ', DEMO_PASSWORD: '' });
    expect([blank.databaseUrl, blank.jwtSecret, blank.demoPassword]).toEqual(['', '', '']);
  });
});

describe('missingEnv and assertEnv', () => {
  it('the server needs DATABASE_URL and JWT_SECRET', () => {
    expect(SERVER_ENV).toEqual(['DATABASE_URL', 'JWT_SECRET']);
  });

  it('lists the unset or blank names, in order', () => {
    expect(missingEnv(SERVER_ENV, {})).toEqual(['DATABASE_URL', 'JWT_SECRET']);
    expect(missingEnv(SERVER_ENV, { DATABASE_URL: 'x', JWT_SECRET: '  ' })).toEqual(['JWT_SECRET']);
    expect(missingEnv(SERVER_ENV, { DATABASE_URL: 'x', JWT_SECRET: 'y' })).toEqual([]);
  });

  it('throws one readable message naming each missing variable', () => {
    expect(() => assertEnv(SERVER_ENV, {})).toThrow(
      'DATABASE_URL and JWT_SECRET are not set. Copy .env.example to .env, fill in the values, and export them before starting (README, "Quick start").',
    );
    expect(() => assertEnv(SERVER_ENV, { DATABASE_URL: 'x' })).toThrow(
      'JWT_SECRET is not set. Copy .env.example to .env, fill in the value, and export it before starting (README, "Quick start").',
    );
    expect(() => assertEnv(SERVER_ENV, { DATABASE_URL: 'x', JWT_SECRET: 'y' })).not.toThrow();
  });

  it('never puts a value in the message', () => {
    const secret = testSecret();
    try {
      assertEnv(SERVER_ENV, { DATABASE_URL: `postgres://user:${secret}@host/db`, JWT_SECRET: '' });
      throw new Error('expected a throw');
    } catch (error) {
      expect(String(error)).not.toContain(secret);
      expect(String(error)).toContain('JWT_SECRET is not set');
    }
  });
});
