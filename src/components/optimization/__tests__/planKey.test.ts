/**
 * planKey (TECH_SPEC 7.2.3): a plan is identified by the set of stores it visits, whatever the route
 * order. The routes and plans below come from the real planRoute and optimizePurchase on the Port
 * Marlowe stores (tests/fixtures), so the orders are ones the app really produces.
 */
import type { RoutePlan, ShoppingPlan } from '../../../models';
import { optimizePurchase } from '../../../utils/optimizer';
import { planRoute } from '../../../utils/route';
import { GOLDEN_LINES, GOLDEN_PRICES, GOLDEN_STORES_PORT_MARLOWE } from '../../../../tests/fixtures/golden';
import { PORT_MARLOWE_STORES } from '../../../../tests/fixtures/route';
import { planKey } from '../planKey';

/** A plan visiting `storeIds` in that order; the other fields are filler unless given. */
function plan(storeIds: string[], extra: Partial<ShoppingPlan> = {}): ShoppingPlan {
  return {
    storeIds,
    stores: storeIds.map((storeId) => ({ storeId, lines: [], subtotal: 0 })),
    itemsTotal: 0,
    travelDistanceKm: 0,
    travelCost: 0,
    grandTotal: 0,
    unavailableKeys: [],
    route: null,
    ...extra,
  };
}

/** The plan a route belongs to: its stores in visiting order (what the optimiser does, 5.4). */
const planOf = (route: RoutePlan): ShoppingPlan => plan(route.stops.map((stop) => stop.storeId), { route });

const store = (id: string) => {
  const found = PORT_MARLOWE_STORES.find((candidate) => candidate.id === id);
  if (!found) throw new Error(`no fixture store ${id}`);
  return found;
};
const THREE = [store('store-valugrocer'), store('store-citypantry'), store('store-budgetbasket')];
const DEMO_HOME = { lat: 29.2, lng: -81.045 };

describe("planKey: the spec's examples", () => {
  it.each([
    [['c', 'a', 'b'], 'a|b|c'],
    [['store-7'], 'store-7'],
    [[], ''],
    [['s10', 's2', 's1'], 's1|s10|s2'], // plain string order, not numeric
    [['b', 'B', 'a', 'A'], 'A|B|a|b'], // UTF-16 code units: capitals first, not locale order
  ])('%j -> %p', (storeIds, key) => {
    expect(planKey(plan(storeIds))).toBe(key);
  });

  it('not locale-aware: "é" sorts after "z" (U+00E9 > U+007A), "Z" before "a"', () => {
    expect(planKey(plan(['é', 'z', 'e', 'Z']))).toBe('Z|e|z|é');
  });
});

describe('planKey: the same for the same stores in a different order', () => {
  it('three real routes over the same three stores, in three different orders, have one key', () => {
    const roundTrip = planRoute(DEMO_HOME, THREE); // ValuGrocer > Budget Basket > City Pantry
    const oneWay = planRoute(DEMO_HOME, THREE, { roundTrip: false }); // City Pantry > Budget Basket > ValuGrocer
    const fromSouthWest = planRoute({ lat: 29.15, lng: -81.1 }, THREE); // ValuGrocer > City Pantry > Budget Basket
    const orders = [roundTrip, oneWay, fromSouthWest].map((route) => route.stops.map((stop) => stop.storeId).join(' > '));
    // The routes really do differ (otherwise this test would prove nothing).
    expect(orders).toEqual([
      'store-valugrocer > store-budgetbasket > store-citypantry',
      'store-citypantry > store-budgetbasket > store-valugrocer',
      'store-valugrocer > store-citypantry > store-budgetbasket',
    ]);
    const keys = [roundTrip, oneWay, fromSouthWest].map((route) => planKey(planOf(route)));
    expect(keys).toEqual([
      'store-budgetbasket|store-citypantry|store-valugrocer',
      'store-budgetbasket|store-citypantry|store-valugrocer',
      'store-budgetbasket|store-citypantry|store-valugrocer',
    ]);
  });

  it('all 24 orders of four stores give the same key', () => {
    const ids = ['store-freshmart', 'store-sunrise', 'store-harvest', 'store-cornercoop'];
    const permutations = (rest: string[]): string[][] =>
      rest.length <= 1 ? [rest] : rest.flatMap((id, i) => permutations([...rest.slice(0, i), ...rest.slice(i + 1)]).map((tail) => [id, ...tail]));
    const all = permutations(ids);
    expect(all).toHaveLength(24);
    expect(new Set(all.map((order) => planKey(plan(order))))).toEqual(
      new Set(['store-cornercoop|store-freshmart|store-harvest|store-sunrise'])
    );
  });

  it('depends only on storeIds: totals, the route, and the order of plan.stores do not change it', () => {
    const a = plan(['store-b', 'store-a']);
    const b = plan(['store-a', 'store-b'], {
      stores: [...a.stores].reverse(),
      itemsTotal: 12.5,
      travelDistanceKm: 3.2,
      travelCost: 1.12,
      grandTotal: 13.62,
      unavailableKeys: ['line-x'],
      route: planRoute(DEMO_HOME, THREE),
    });
    expect(planKey(a)).toBe(planKey(b));
  });
});

describe('planKey: different when the stores differ', () => {
  const base = planKey(plan(['store-valugrocer', 'store-citypantry', 'store-budgetbasket']));

  it.each([
    ['one store fewer', ['store-valugrocer', 'store-citypantry']],
    ['one store more', ['store-valugrocer', 'store-citypantry', 'store-budgetbasket', 'store-sunrise']],
    ['one store replaced', ['store-valugrocer', 'store-citypantry', 'store-sunrise']],
    ['three other stores', ['store-freshmart', 'store-harvest', 'store-greenleaf']],
    ['a single store of the three', ['store-citypantry']],
    ['no store', []],
  ])('%s', (_case, storeIds) => {
    expect(planKey(plan(storeIds))).not.toBe(base);
  });

  it('ids that differ only by case or by a prefix are different stores', () => {
    expect(planKey(plan(['a']))).not.toBe(planKey(plan(['A'])));
    expect(planKey(plan(['s1']))).not.toBe(planKey(plan(['s1', 's10'])));
    expect(planKey(plan(['s1', 's0']))).not.toBe(planKey(plan(['s10'])));
  });

  it('depends on storeIds, not on plan.stores: the same stores array with other storeIds gives another key', () => {
    const a = plan(['store-a', 'store-b']);
    const b = { ...a, storeIds: ['store-a', 'store-c'] };
    expect(planKey(b)).not.toBe(planKey(a));
    expect(planKey(b)).toBe('store-a|store-c');
  });
});

describe("planKey: the plan's own array is left alone", () => {
  it('storeIds keeps its route order after the call, and the plan is otherwise unchanged', () => {
    const route = planRoute(DEMO_HOME, THREE);
    const subject = planOf(route);
    const before = JSON.parse(JSON.stringify(subject));
    const idsArray = subject.storeIds;
    planKey(subject);
    expect(subject.storeIds).toBe(idsArray);
    expect(subject.storeIds).toEqual(['store-valugrocer', 'store-budgetbasket', 'store-citypantry']);
    expect(subject).toEqual(before);
  });

  it('a frozen storeIds array (a sort in place would throw) works', () => {
    const subject = plan(Object.freeze(['c', 'a', 'b']) as unknown as string[]);
    expect(planKey(subject)).toBe('a|b|c');
  });
});

describe('planKey: on a real optimisation (what the plan page relies on)', () => {
  // The golden basket at the Port Marlowe stores, from the demo user's home, 0.35 per km, at most 3 stores.
  const result = optimizePurchase(GOLDEN_LINES, GOLDEN_STORES_PORT_MARLOWE, GOLDEN_PRICES, {
    maxStores: 3,
    travelCostPerKm: 0.35,
    travelMode: 'driving',
    home: DEMO_HOME,
  });

  it('the best plan for 1, 2 and 3 stores have three different keys', () => {
    const keys = result.byStoreCount.map(planKey);
    expect(keys).toEqual(['store-freshmart', 'store-freshmart|store-greenleaf', 'store-citypantry|store-greenleaf|store-sunrise']);
    expect(new Set(keys).size).toBe(3);
  });

  it('the best plan matches exactly one row by key (the "Best" row of the table), here the 3-store plan', () => {
    const best = result.bestPlan;
    expect(best).not.toBeNull();
    const matching = result.byStoreCount.filter((candidate) => planKey(candidate) === planKey(best as ShoppingPlan));
    expect(matching).toHaveLength(1);
    expect(matching[0].storeIds).toHaveLength(3);
  });

  it('the same plan re-routed (another visiting order of its stores) is still found by key', () => {
    const best = result.bestPlan as ShoppingPlan;
    const reversed = { ...best, storeIds: [...best.storeIds].reverse() };
    expect(reversed.storeIds).not.toEqual(best.storeIds);
    expect(result.byStoreCount.find((candidate) => planKey(candidate) === planKey(reversed))).toBe(result.byStoreCount[2]);
  });
});
