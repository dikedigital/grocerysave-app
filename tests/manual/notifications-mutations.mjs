/**
 * The deliberate-bug check for the notification and sync endpoints and the stale-deal rule (D-215 to
 * D-220): each bug must make server/tests/notifications.test.ts (api) or
 * server/src/services/__tests__/notifications.test.ts (unit) fail.
 *
 *   node tests/manual/notifications-mutations.mjs          # needs Postgres and TEST_DATABASE_URL; about 4 minutes
 *   node tests/manual/notifications-mutations.mjs --only unit
 */
import { runMutations } from './mutation-runner.mjs';

const NOTIFY = 'server/src/services/notifications.ts';
const DEALS = 'server/src/services/deals.ts';
const ROUTE = 'server/src/routes/notifications.ts';
const SYNC = 'server/src/routes/sync.ts';

runMutations(
  [
    // Stale deals (D-215)
    ['unit', 'stale deals never removed', DEALS, '    .filter((deal) => newerSnapshots(inputs.storeDates, deal.storeId, deal.date) < STALE_AFTER_SNAPSHOTS)\n', ''],
    ['unit', 'removed after 2 snapshots', DEALS, 'export const STALE_AFTER_SNAPSHOTS = 3;', 'export const STALE_AFTER_SNAPSHOTS = 2;'],
    ['unit', 'removed after 4 snapshots', DEALS, 'export const STALE_AFTER_SNAPSHOTS = 3;', 'export const STALE_AFTER_SNAPSHOTS = 4;'],
    ['unit', 'every store\'s snapshots counted', DEALS, '  return (storeDates.get(storeId) ?? []).filter((other) => other > date).length;', '  return [...storeDates.values()].flat().filter((other) => other > date).length;'],
    ['api', 'the generation ignores staleness', NOTIFY, '    const storeDates = await loadStoreDates(pool);', '    const storeDates = new Map<string, string[]>();'],
    // Listing
    ['api', 'oldest first', NOTIFY, '      ORDER BY created_at DESC, (old_price - new_price)', '      ORDER BY created_at ASC, (old_price - new_price)'],
    ['api', 'within a run, smallest drop first', NOTIFY, '(old_price - new_price) / NULLIF(old_price, 0) DESC NULLS LAST', '(old_price - new_price) / NULLIF(old_price, 0) ASC NULLS LAST'],
    ['api', 'everyone\'s notifications', NOTIFY, "    `SELECT ${NOTIFICATION_COLUMNS} FROM notifications\n      WHERE user_id = $1\n", "    `SELECT ${NOTIFICATION_COLUMNS} FROM notifications\n      WHERE $1::uuid IS NOT NULL\n"],
    // Marking read
    ['api', 'another user\'s notification can be marked', NOTIFY, '      WHERE id = $1 AND user_id = $2\n', '      WHERE id = $1 AND $2::uuid IS NOT NULL\n'],
    ['api', 'marking again moves readAt', NOTIFY, 'SET read_at = COALESCE(read_at, now())', 'SET read_at = now()'],
    ['api', 'a missing one: 200 with null', ROUTE, '    if (!notification) throw notFound(NOTIFICATION_NOT_FOUND);\n', ''],
    ['api', 'read-all counts every notification, not the unread', NOTIFY, "'UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL'", "'UPDATE notifications SET read_at = COALESCE(read_at, now()) WHERE user_id = $1'"],
    ['api', 'read-all marks everyone\'s', NOTIFY, "'UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL'", "'UPDATE notifications SET read_at = now() WHERE $1::uuid IS NOT NULL AND read_at IS NULL'"],
    // Sync
    ['api', 'status: oldest first', SYNC, 'FROM sync_runs ORDER BY started_at DESC, id DESC LIMIT $1', 'FROM sync_runs ORDER BY started_at ASC, id ASC LIMIT $1'],
    ['api', 'status: 50 runs', SYNC, 'export const SYNC_STATUS_LIMIT = 40;', 'export const SYNC_STATUS_LIMIT = 50;'],
    ['api', 'no notifications after the sync', SYNC, '        const inserted = await generateDealNotifications(pool);', '        const inserted = 0;'],
    ['api', 'a failed generation fails the request', SYNC, "      } catch (error) {\n        // The sync itself completed", "      } catch (error) {\n        throw error;\n        // The sync itself completed"],
    ['api', 'two requests, two syncs', SYNC, '    if (inProgress) return inProgress;\n', ''],
    ['api', 'the sync reads the default data folder, not the app\'s', 'server/src/app.ts', 'sharedSync: options.sharedSync ?? createSharedSync(pool, { dataDir })', 'sharedSync: options.sharedSync ?? createSharedSync(pool)'],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern server/src/services/__tests__/notifications.test.ts',
    api: 'npx jest --selectProjects api --runInBand --testPathPattern server/tests/notifications.test.ts',
  },
);
