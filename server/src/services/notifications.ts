/**
 * Deal notifications (TECH_SPEC 6.3 **Deals and notifications**; decisions D-208 to D-214).
 *
 * `generateDealNotifications(pool)` inserts, for every user who wants deal notifications, one
 * `notifications` row (type `deal`) per deal that user sees on the deals page (services/deals.ts), and
 * returns how many rows it inserted. Safe to run again: the table's unique key (user, type, product,
 * store, feed date) and `ON CONFLICT DO NOTHING` make a drop announced once per user. A user who turns
 * notifications on later (or lowers the threshold, or adds a product to a list) is notified on the
 * next run.
 */
import type { Pool } from 'pg';
import type { DealView, Notification } from '../../../src/models';
import { formatMoney, roundTo } from '../../../src/utils/money';
import type { Queryable } from '../db/pool';
import { logger as rootLogger, type Logger } from '../logger';
import { loadStores } from './catalog';
import { dealsFor, loadPricePoints, loadStoreDates } from './deals';
import { visibleListCondition } from './lists';
import { PREFERENCE_COLUMNS, defaultPreferences, toPreferences, type PreferencesRow } from './preferences';

const notificationsLogger = rootLogger.child('notifications');

/** Rows per INSERT statement: a large run is split, each statement stays small (D-212). */
export const INSERT_BATCH = 1000;

/** `<product name> is <N>% cheaper at <chain name>`, N the drop rounded to a whole number (TECH_SPEC 6.3; D-210). */
export function dealTitle(productName: string, dropPct: number, chainName: string): string {
  return `${productName} is ${roundTo(dropPct, 0)}% cheaper at ${chainName}`;
}

/** The old and new price as `$5.00` and `$3.90`, the store and the feed date (D-210). */
export function dealBody(deal: Pick<DealView, 'oldPrice' | 'newPrice' | 'storeName' | 'date' | 'onSale'>): string {
  return `Was ${formatMoney(deal.oldPrice)}, now ${formatMoney(deal.newPrice)} at ${deal.storeName}${deal.onSale ? ' (on sale)' : ''}, in the prices of ${deal.date}.`;
}

interface NotificationRow {
  userId: string;
  productId: string;
  storeId: string;
  date: string;
  title: string;
  body: string;
  oldPrice: number;
  newPrice: number;
}

/**
 * The users who want deal notifications, with their preferences: `notify_deals` on, or no
 * preferences saved at all (the default is on, TECH_SPEC 6.3; D-209). One query.
 */
async function usersToNotify(db: Queryable): Promise<Array<{ userId: string; preferences: ReturnType<typeof defaultPreferences> }>> {
  const { rows } = await db.query<PreferencesRow & { user_id: string; has_preferences: boolean }>(
    `SELECT u.id AS user_id, p.user_id IS NOT NULL AS has_preferences, ${PREFERENCE_COLUMNS}
       FROM users u LEFT JOIN user_preferences p ON p.user_id = u.id
      WHERE p.user_id IS NULL OR p.notify_deals
      ORDER BY u.id`,
  );
  return rows.map((row) => ({ userId: row.user_id, preferences: row.has_preferences ? toPreferences(row) : defaultPreferences() }));
}

/** For each of the users, the products of the lists they can see. One query for all of them. */
async function productsByUser(db: Queryable, userIds: readonly string[]): Promise<Map<string, string[]>> {
  const byUser = new Map<string, string[]>(userIds.map((id) => [id, []]));
  if (userIds.length === 0) return byUser;
  const { rows } = await db.query<{ user_id: string; product_id: string }>(
    `SELECT DISTINCT u.id AS user_id, li.product_id
       FROM users u
       JOIN shopping_lists l ON ${visibleListCondition('l', 'u.id')}
       JOIN list_items li ON li.list_id = l.id
      WHERE u.id = ANY($1::uuid[]) AND li.product_id IS NOT NULL`,
    [userIds],
  );
  for (const row of rows) byUser.get(row.user_id)?.push(row.product_id);
  return byUser;
}

/**
 * Inserts the deal notifications of every user who wants them and returns how many rows were
 * inserted (0 on a second run with the same prices). A fixed number of queries whatever the number of
 * users (D-212): the users, their products, the product names, the stores, the price points, the
 * stores' feed dates (D-215), then the inserts in batches of INSERT_BATCH rows.
 */
export async function generateDealNotifications(pool: Pool, options: { logger?: Logger } = {}): Promise<number> {
  const log = options.logger ?? notificationsLogger;
  const startedAt = Date.now();
  const users = await usersToNotify(pool);
  const products = await productsByUser(pool, users.map((u) => u.userId));
  const allProducts = [...new Set([...products.values()].flat())];

  let rows: NotificationRow[] = [];
  if (allProducts.length > 0) {
    const { rows: named } = await pool.query<{ id: string; name: string }>('SELECT id, name FROM products WHERE id = ANY($1::uuid[])', [allProducts]);
    const productNames = new Map(named.map((p) => [p.id, p.name]));
    const stores = await loadStores(pool);
    const chainNames = new Map(stores.map((s) => [s.id, s.chainName]));
    const points = await loadPricePoints(pool, allProducts);
    const storeDates = await loadStoreDates(pool);
    rows = users.flatMap(({ userId, preferences }) =>
      dealsFor({ productIds: products.get(userId) ?? [], stores, points, productNames, preferences, storeDates }).map((deal) => ({
        userId,
        productId: deal.productId,
        storeId: deal.storeId,
        date: deal.date,
        title: dealTitle(deal.productName, deal.dropPct, chainNames.get(deal.storeId) ?? ''),
        body: dealBody(deal),
        oldPrice: deal.oldPrice,
        newPrice: deal.newPrice,
      })),
    );
  }

  let inserted = 0;
  for (let start = 0; start < rows.length; start += INSERT_BATCH) {
    const batch = rows.slice(start, start + INSERT_BATCH);
    const { rowCount } = await pool.query(
      `INSERT INTO notifications (user_id, type, product_id, store_id, effective_date, title, body, old_price, new_price)
       SELECT u, 'deal', p, s, d, t, b, o, n
         FROM unnest($1::uuid[], $2::uuid[], $3::uuid[], $4::date[], $5::text[], $6::text[], $7::numeric[], $8::numeric[]) AS x(u, p, s, d, t, b, o, n)
       ON CONFLICT (user_id, type, product_id, store_id, effective_date) DO NOTHING`,
      [
        batch.map((r) => r.userId),
        batch.map((r) => r.productId),
        batch.map((r) => r.storeId),
        batch.map((r) => r.date),
        batch.map((r) => r.title),
        batch.map((r) => r.body),
        batch.map((r) => r.oldPrice),
        batch.map((r) => r.newPrice),
      ],
    );
    inserted += rowCount ?? 0;
  }

  log.info('deal_notifications_generated', `deal notifications: ${inserted} new of ${rows.length} deal(s) for ${users.length} user(s)`, {
    users: users.length,
    deals: rows.length,
    inserted,
    alreadyNotified: rows.length - inserted,
    durationMs: Date.now() - startedAt,
  });
  return inserted;
}

// ---------- Reading them (GET /notifications, POST /notifications/:id/read, POST /notifications/read-all) ----------

interface NotificationDbRow {
  id: string;
  type: string;
  title: string;
  body: string;
  product_id: string | null;
  store_id: string | null;
  old_price: number | null;
  new_price: number | null;
  created_at: Date;
  read_at: Date | null;
}

const NOTIFICATION_COLUMNS = 'id, type, title, body, product_id, store_id, old_price, new_price, created_at, read_at';

/** A row as the shared `Notification` model (camelCase, numbers, ISO timestamps). */
export function toNotification(row: NotificationDbRow): Notification {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    productId: row.product_id,
    storeId: row.store_id,
    oldPrice: row.old_price === null ? null : Number(row.old_price),
    newPrice: row.new_price === null ? null : Number(row.new_price),
    createdAt: row.created_at.toISOString(),
    readAt: row.read_at === null ? null : row.read_at.toISOString(),
  };
}

/**
 * The user's notifications, newest first (TECH_SPEC 6.3). Those of one generation run share
 * `created_at`: among them the biggest drop comes first, as on the deals page, then title and id
 * (D-216). One query, no paging.
 */
export async function listNotifications(db: Queryable, userId: string): Promise<Notification[]> {
  const { rows } = await db.query<NotificationDbRow>(
    `SELECT ${NOTIFICATION_COLUMNS} FROM notifications
      WHERE user_id = $1
      ORDER BY created_at DESC, (old_price - new_price) / NULLIF(old_price, 0) DESC NULLS LAST, title, id`,
    [userId],
  );
  return rows.map(toNotification);
}

/**
 * Marks one of the user's notifications read and returns it, or null when it does not exist or is
 * someone else's (the caller answers 404 for both, D-217). Marking it again keeps the first `readAt`.
 */
export async function markNotificationRead(db: Queryable, userId: string, id: string): Promise<Notification | null> {
  const { rows } = await db.query<NotificationDbRow>(
    `UPDATE notifications SET read_at = COALESCE(read_at, now())
      WHERE id = $1 AND user_id = $2
      RETURNING ${NOTIFICATION_COLUMNS}`,
    [id, userId],
  );
  return rows[0] ? toNotification(rows[0]) : null;
}

/** Marks every unread notification of the user read; returns how many were unread (TECH_SPEC 6.3). */
export async function markAllNotificationsRead(db: Queryable, userId: string): Promise<number> {
  const { rowCount } = await db.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [userId]);
  return rowCount ?? 0;
}
