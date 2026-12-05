/**
 * The deliberate-bug check for the server process and the client serving (D-221 to D-227): each bug must
 * make server/tests/server.test.ts (api: the real process) or server/src/jobs/__tests__/sharedSync.test.ts
 * (unit) fail.
 *
 *   node tests/manual/server-mutations.mjs                # needs Postgres and TEST_DATABASE_URL; about 12 minutes
 */
import { runMutations } from './mutation-runner.mjs';

const INDEX = 'server/src/index.ts';
const CLIENT = 'server/src/middleware/client.ts';
const SHARED = 'server/src/jobs/sharedSync.ts';

runMutations(
  [
    // The guard
    ['unit', 'no guard: every caller starts a sync', SHARED, '      if (!inProgress) {', '      if (true) {'],
    ['unit', 'the guard never released', SHARED, '        inProgress = syncPrices(pool, options).finally(() => {\n          inProgress = null;\n        });', '        inProgress = syncPrices(pool, options);'],
    // Start-up
    ['api', 'no seed of an empty database', INDEX, '  if (seeded) await seed(pool);', '  if (false) await seed(pool);'],
    ['api', 'a seed at every start', INDEX, "  const seeded = rows[0].n === 0;", "  const seeded = rows[0].n >= 0;"],
    ['api', 'no notifications at start-up', INDEX, '    await generateDealNotifications(pool);\n  } catch (error) {\n    log.error(\'startup_notifications_failed\'', "    void 0;\n  } catch (error) {\n    log.error('startup_notifications_failed'"],
    ['api', 'the scheduler without its callback', INDEX, '    async () => {\n      await generateDealNotifications(pool);\n    },', '    undefined,'],
    ['api', 'the scheduler never started', INDEX, '    config.priceSyncIntervalMinutes,', '    0,'],
    // The client
    ['api', 'no client served', INDEX, '  const app = createApp(pool, { staticDir: config.staticDir, sharedSync });', '  const app = createApp(pool, { sharedSync });'],
    ['api', 'index.html for a missing asset too', CLIENT, "    if ((req.method !== 'GET' && req.method !== 'HEAD') || path.extname(req.path) !== '') {", "    if (req.method !== 'GET' && req.method !== 'HEAD') {"],
    ['api', 'the fallback for every method', CLIENT, "    if ((req.method !== 'GET' && req.method !== 'HEAD') || path.extname(req.path) !== '') {", "    if (path.extname(req.path) !== '') {"],
    ['api', 'index.html cached', CLIENT, "    res.setHeader('Cache-Control', 'no-cache');\n", ''],
    ['api', 'assets not cached', CLIENT, "        if (file.startsWith(path.join(staticDir, 'assets') + path.sep)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');", '        void file;'],
    // Shutdown and failures
    ['api', 'no SIGTERM handler', INDEX, "  process.on('SIGTERM', shutdown);\n", ''],
    ['api', 'a clean shutdown exits 1', INDEX, "      log.info('shutdown_completed', 'closed: HTTP server, scheduler, database pool', { signal });\n      process.exit(0);", "      log.info('shutdown_completed', 'closed: HTTP server, scheduler, database pool', { signal });\n      process.exit(1);"],
    ['api', 'a failed start exits 0', INDEX, "  await closePool().catch(() => undefined);\n  process.exit(1);", "  await closePool().catch(() => undefined);\n  process.exit(0);"],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern server/src/jobs/__tests__/sharedSync.test.ts',
    api: 'npx jest --selectProjects api --runInBand --testPathPattern server/tests/server.test.ts',
  },
);
