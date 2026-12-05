import type { ShoppingPlan } from '../../models';

/**
 * Identifies a plan by the set of stores it visits, whatever the route order (TECH_SPEC 7.2.3): the
 * plan's `storeIds` sorted by plain string comparison (UTF-16 code units: `s10` before `s2`, `B` before
 * `a`) and joined with `|`. Sorts a copy: the plan's own array keeps its route order.
 */
export function planKey(plan: ShoppingPlan): string {
  return [...plan.storeIds].sort().join('|');
}
