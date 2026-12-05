import { Router } from 'express';
import type { AppDeps } from '../deps';
import { requireAuth } from '../middleware/auth';
import { authRoutes } from './auth';
import { catalogRoutes } from './catalog';
import { comparisonRoutes } from './comparison';
import { dealRoutes } from './deals';
import { routeBuilder, type RouteBuilder, type RouteInfo } from './define';
import { healthRoutes } from './health';
import { householdRoutes } from './households';
import { itemRoutes } from './items';
import { listRoutes } from './lists';
import { notificationRoutes } from './notifications';
import { optimizationRoutes } from './optimization';
import { preferenceRoutes } from './preferences';
import { routePlanRoutes } from './routePlans';
import { syncRoutes } from './sync';

/**
 * Every API router, mounted under `/api` by `createApp` (D-104). Each resource declares its routes
 * through a RouteBuilder at its own prefix: signed-in by default, public only when declared so
 * (D-117). requireAuth sits in front of each protected route, never in `router.use`, so an unknown
 * path stays a 404 for everyone (D-108).
 *
 * Every endpoint of TECH_SPEC 6.3 is declared here (API iteration 17); next is the process (index.ts, 6.2).
 */
export function createApiRouter(deps: AppDeps): { router: Router; routes: RouteInfo[] } {
  const router = Router();
  const routes: RouteInfo[] = [];
  const auth = requireAuth(deps);

  const mount = (prefix: string, declare: (r: RouteBuilder, deps: AppDeps) => void) => {
    const sub = Router();
    declare(routeBuilder(sub, prefix, auth, routes), deps);
    router.use(prefix, sub);
  };

  mount('/health', healthRoutes);
  mount('/auth', authRoutes);
  mount('/lists', listRoutes);
  mount('/lists', itemRoutes);
  mount('/lists', comparisonRoutes);
  mount('/lists', optimizationRoutes);
  mount('/preferences', preferenceRoutes);
  mount('/routes', routePlanRoutes);
  mount('/households', householdRoutes);
  mount('/deals', dealRoutes);
  mount('/notifications', notificationRoutes);
  mount('/sync', syncRoutes);
  // /chains, /stores, /products: one router for the catalog, mounted at the API root.
  mount('/', catalogRoutes);

  return { router, routes };
}
