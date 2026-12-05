import path from 'node:path';

/**
 * Server configuration, read from the environment.
 * Paths resolve from the process working directory: run every command from the repo root.
 *
 * There are no built-in credentials (D-280): `DATABASE_URL` and `JWT_SECRET` must come from the
 * environment. Reading `config` never throws, so tests and tools can import it; the server and the
 * database commands call `assertEnv` first and stop with a clear message when a value is missing.
 */

/** A variable's value, trimmed; '' when unset or blank. */
const env = (name: string): string => process.env[name]?.trim() ?? '';

export const config = {
  port: Number(process.env.PORT ?? 3001),
  /** Required by the server and the database commands; '' when unset. */
  databaseUrl: env('DATABASE_URL'),
  testDatabaseUrl: process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? '',
  /** Required by the server; '' when unset (createApp refuses an empty secret). */
  jwtSecret: process.env.JWT_SECRET?.trim() ? process.env.JWT_SECRET : '',
  /** Password of the seeded demo users; '' when unset (they get an unusable random one, D-281). */
  demoPassword: env('DEMO_PASSWORD'),
  dataDir: path.resolve(process.cwd(), process.env.DATA_DIR ?? 'data'),
  migrationsDir: path.resolve(process.cwd(), 'server/migrations'),
  /** The built web client served by the server (TECH_SPEC 6.2); STATIC_DIR overrides `dist` (D-222). */
  staticDir: path.resolve(process.cwd(), process.env.STATIC_DIR ?? 'dist'),
  priceSyncIntervalMinutes: Number(process.env.PRICE_SYNC_INTERVAL_MINUTES ?? 15),
};

/** What the server process needs before it starts. */
export const SERVER_ENV = ['DATABASE_URL', 'JWT_SECRET'] as const;

/** The names in `names` whose value in `source` is unset or blank, in the given order. */
export function missingEnv(names: readonly string[], source: NodeJS.ProcessEnv = process.env): string[] {
  return names.filter((name) => !source[name]?.trim());
}

/**
 * Throws an Error naming every unset or blank variable of `names`, with what to do about it.
 * The message never contains a value.
 */
export function assertEnv(names: readonly string[], source: NodeJS.ProcessEnv = process.env): void {
  const missing = missingEnv(names, source);
  if (missing.length === 0) return;
  const list = missing.join(' and ');
  throw new Error(
    `${list} ${missing.length === 1 ? 'is' : 'are'} not set. Copy .env.example to .env, fill in ` +
      `${missing.length === 1 ? 'the value' : 'the values'}, and export ${missing.length === 1 ? 'it' : 'them'} ` +
      `before starting (README, "Quick start").`,
  );
}
