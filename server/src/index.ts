/**
 * The server process (TECH_SPEC 6.2; decisions D-221 to D-227). `npm start` and `npm run dev` run it.
 *
 * main():
 *   1. the pool on DATABASE_URL; apply pending migrations;
 *   2. seed (catalog, prices, demo data) when the `chains` table is empty;
 *   3. generate deal notifications once (a failure is logged; the next sync retries, D-224);
 *   4. start the price sync scheduler every PRICE_SYNC_INTERVAL_MINUTES, with a callback that generates
 *      deal notifications; the scheduler and `POST /api/sync/run` share one sync at a time (D-221);
 *   5. the app, serving the built client (`dist/`) with its SPA fallback when it holds an index.html;
 *   6. listen on PORT;
 *   7. on SIGINT or SIGTERM: stop accepting connections, stop the scheduler (waiting for a sync in
 *      progress), close the pool, exit 0 (D-225). A second signal, or a shutdown taking longer than
 *      SHUTDOWN_TIMEOUT_MS, exits at once with 1.
 * Before step 1, DATABASE_URL and JWT_SECRET must be set: when either is missing the process prints
 * which one on stderr and exits with 1 (D-280). A failure before listening (database unreachable, port
 * in use) is logged and exits with 1.
 */
import type { Server } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createApp } from './app';
import { assertEnv, config, missingEnv, SERVER_ENV } from './config';
import { migrate } from './db/migrate';
import { closePool, getPool } from './db/pool';
import { seed } from './db/seed';
import { errorMessage } from './errors';
import { createSharedSync } from './jobs/sharedSync';
import { startPriceSyncScheduler } from './jobs/syncPrices';
import { logger as rootLogger } from './logger';
import { generateDealNotifications } from './services/notifications';

const log = rootLogger.child('server');

/** How long a clean shutdown may take before the process exits anyway (D-225). */
export const SHUTDOWN_TIMEOUT_MS = 10_000;

/** The database name of a URL, for the log (never the URL: it may hold a password). */
const databaseName = (url: string) => {
  try {
    return new URL(url).pathname.slice(1) || '(default)';
  } catch {
    return '(unreadable URL)';
  }
};

async function main(): Promise<void> {
  const startedAt = Date.now();
  log.info('server_starting', `starting: database ${databaseName(config.databaseUrl)}, port ${config.port}`, {
    database: databaseName(config.databaseUrl),
    port: config.port,
    dataDir: config.dataDir,
    staticDir: config.staticDir,
    priceSyncIntervalMinutes: config.priceSyncIntervalMinutes,
  });
  const pool = getPool();

  // 1-2. Schema, then data for an empty database.
  const applied = await migrate(pool);
  const { rows } = await pool.query<{ n: number }>('SELECT count(*)::int AS n FROM chains');
  const seeded = rows[0].n === 0;
  if (seeded) await seed(pool);
  log.info('database_ready', `database ready: ${applied.length} migration(s) applied${seeded ? ', empty database seeded' : ', already seeded'}`, { migrationsApplied: applied, seeded });

  // 3. Notifications for the prices already there.
  try {
    await generateDealNotifications(pool);
  } catch (error) {
    log.error('startup_notifications_failed', `deal notifications at start-up failed: ${errorMessage(error)}`, { error: errorMessage(error) });
  }

  // 4. The scheduler, on the process-wide sync (shared with POST /api/sync/run).
  const sharedSync = createSharedSync(pool, { dataDir: config.dataDir });
  const stopScheduler = startPriceSyncScheduler(
    pool,
    config.priceSyncIntervalMinutes,
    async () => {
      await generateDealNotifications(pool);
    },
    { sync: () => sharedSync.run() },
  );

  // 5-6. The app, the client, and the port.
  const servesClient = fs.existsSync(path.join(config.staticDir, 'index.html'));
  const app = createApp(pool, { staticDir: config.staticDir, sharedSync });
  const server = await new Promise<Server>((resolve, reject) => {
    const listening = app.listen(config.port, () => resolve(listening));
    listening.once('error', reject);
  });
  log.info('server_listening', `listening on http://localhost:${config.port}${servesClient ? ' (API and web client)' : ' (API only: no built client in ' + config.staticDir + ', run npm run build)'} after ${Date.now() - startedAt} ms`, {
    port: config.port,
    servesClient,
    durationMs: Date.now() - startedAt,
  });

  // 7. Clean shutdown.
  let stopping = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (stopping) {
      log.warn('shutdown_forced', `${signal} during shutdown: exiting now`, { signal });
      process.exit(1);
    }
    stopping = true;
    log.info('shutdown_started', `${signal} received: closing`, { signal });
    const timer = setTimeout(() => {
      log.error('shutdown_timeout', `shutdown took more than ${SHUTDOWN_TIMEOUT_MS} ms: exiting`, { timeoutMs: SHUTDOWN_TIMEOUT_MS });
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    timer.unref();
    void (async () => {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeIdleConnections();
      });
      await stopScheduler();
      await closePool();
      log.info('shutdown_completed', 'closed: HTTP server, scheduler, database pool', { signal });
      process.exit(0);
    })().catch((error) => {
      log.error('shutdown_failed', `shutdown failed: ${errorMessage(error)}`, { error: errorMessage(error) });
      process.exit(1);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

// No built-in credentials (D-280): stop before touching anything when they are missing. Printed on
// stderr as well as logged, so the message shows even with LOG_CONSOLE=false or LOG_LEVEL=silent.
try {
  assertEnv(SERVER_ENV);
} catch (error) {
  process.stderr.write(`The server cannot start: ${errorMessage(error)}\n`);
  log.error('config_missing', `the server cannot start: ${errorMessage(error)}`, { missing: missingEnv(SERVER_ENV) });
  process.exit(1);
}

main().catch(async (error) => {
  log.error('server_failed', `the server could not start: ${errorMessage(error)}`, { error: errorMessage(error) });
  await closePool().catch(() => undefined);
  process.exit(1);
});
