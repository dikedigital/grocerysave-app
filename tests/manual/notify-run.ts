/**
 * Runs generateDealNotifications (server/src/services/notifications.ts) against DATABASE_URL, as the
 * server will after each price sync, and prints what it returned and the notifications each user now
 * has (MANUAL_TESTING M38). Run it twice: the second run must insert 0.
 *
 *   DATABASE_URL=postgres://... npx tsx tests/manual/notify-run.ts [--summary]
 *
 * `--summary` prints only the count and one line per user (how many notifications they have).
 *
 * Writes execution logs like the server (stderr and logs/app/; LOG_CONSOLE=false quiets stderr).
 */
import { closePool, getPool } from '../../server/src/db/pool';
import { generateDealNotifications } from '../../server/src/services/notifications';

async function main() {
  const pool = getPool();
  const inserted = await generateDealNotifications(pool);
  console.log(`generateDealNotifications(pool) returned ${inserted}`);
  const { rows } = await pool.query<{ email: string; n: string }>(
    `SELECT u.email, count(n.id) AS n FROM users u LEFT JOIN notifications n ON n.user_id = u.id GROUP BY u.email ORDER BY u.email`,
  );
  const summaryOnly = process.argv.includes('--summary');
  for (const row of rows) {
    console.log(`${summaryOnly ? '' : '\n'}${row.email}: ${row.n} notification(s)`);
    if (summaryOnly) continue;
    const { rows: notes } = await pool.query<{ title: string; body: string; read_at: Date | null; effective_date: string }>(
      `SELECT n.title, n.body, n.read_at, n.effective_date FROM notifications n JOIN users u ON u.id = n.user_id
        WHERE u.email = $1 ORDER BY (n.old_price - n.new_price) / n.old_price DESC, n.title`,
      [row.email],
    );
    for (const note of notes) console.log(`  ${note.title}\n      ${note.body}${note.read_at ? ' (read)' : ''}`);
  }
  await closePool();
}

main().catch(async (error) => {
  console.error(error);
  await closePool();
  process.exit(1);
});
