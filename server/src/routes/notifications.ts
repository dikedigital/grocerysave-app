/**
 * `GET /api/notifications`, `POST /api/notifications/:id/read`, `POST /api/notifications/read-all`
 * (TECH_SPEC 6.3 **Deals and notifications**; decisions D-216, D-217). Every route needs a token (D-117).
 * A user only ever sees and changes their own notifications.
 */
import type { AppDeps } from '../deps';
import { notFound } from '../httpError';
import { authUser } from '../middleware/auth';
import { pathId } from '../middleware/validate';
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '../services/notifications';
import type { RouteBuilder } from './define';

export const NOTIFICATION_NOT_FOUND = 'Notification not found';

export function notificationRoutes(r: RouteBuilder, { pool }: AppDeps): void {
  r.get('/', async (req, res) => {
    res.json(await listNotifications(pool, authUser(req).id));
  });

  // Declared before '/:id/read' for readability; the paths cannot collide ('read-all' has no '/read' after it).
  r.post('/read-all', async (req, res) => {
    res.json({ updated: await markAllNotificationsRead(pool, authUser(req).id) });
  });

  r.post('/:id/read', async (req, res) => {
    // A malformed id, a missing notification and another user's are the same 404 (D-217).
    const id = pathId(req.params.id, NOTIFICATION_NOT_FOUND);
    const notification = await markNotificationRead(pool, authUser(req).id, id);
    if (!notification) throw notFound(NOTIFICATION_NOT_FOUND);
    res.json(notification);
  });
}
