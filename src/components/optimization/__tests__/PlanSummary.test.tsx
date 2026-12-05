/**
 * PlanSummary (TECH_SPEC 7.2.5): the three summary cards of a plan. Each card is checked as the complete
 * list of its texts, in order (title, headline value, then every detail line), so a missing, extra or
 * merged line fails. Most results come from the real optimizer (planData.ts); the expected texts were
 * worked out by hand from its figures.
 */
import { render, screen, within } from '@testing-library/react';
import type { OptimizationResult, ShoppingPlan, Store } from '../../../models';
import PlanSummary from '../PlanSummary';
import {
  DOWNTOWN,
  EASTSIDE,
  FAR_NEAR_BY_ID,
  FRESH,
  MADE_UP_BY_ID,
  PORT_MARLOWE_BY_ID,
  farAndNear,
  golden,
  noCompleteStore,
  plan,
  route,
} from './planData';

function renderSummary(result: OptimizationResult, storeById: Map<string, Store> = PORT_MARLOWE_BY_ID) {
  return render(<PlanSummary result={result} storeById={storeById} />);
}

/** Every text of a card, in document order: each element with text of its own (title, value, lines). */
function cardTexts(title: string): string[] {
  const card = screen.getByRole('group', { name: title });
  return within(card)
    .getAllByText(/./)
    .map((element) => element.textContent ?? '');
}

const SINGLE = 'Cheapest single store';
const BEST = 'Best plan';
const SAVINGS = 'Savings vs single store';
const THREE_STORES = '3 stores: GreenLeaf Market Old Town, City Pantry Downtown, Sunrise Market Harbor View';

/** A result built by hand, for the cases the optimizer cannot produce on purpose. */
function result(single: ShoppingPlan | null, best: ShoppingPlan | null, savingsVsSingleStore: number): OptimizationResult {
  return { cheapestSingleStore: single, bestPlan: best, byStoreCount: best ? [best] : [], savingsVsSingleStore, unpricedKeys: [] };
}

describe('PlanSummary: the region and its three cards', () => {
  it('a region named "Plan summary" with three named cards in this order', () => {
    renderSummary(golden({}));
    const region = screen.getByRole('region', { name: 'Plan summary' });
    const groups = within(region).getAllByRole('group');
    expect(groups).toHaveLength(3);
    expect(groups[0]).toHaveAccessibleName(SINGLE);
    expect(groups[1]).toHaveAccessibleName(BEST);
    expect(groups[2]).toHaveAccessibleName(SAVINGS);
  });

  it('the icons are hidden: the summary has no image', () => {
    const { container } = renderSummary(golden({}));
    expect(screen.queryAllByRole('img')).toHaveLength(0);
    container.querySelectorAll('svg').forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'));
  });
});

describe('PlanSummary: the best plan is three stores (golden basket, demo home, 0.35 per km)', () => {
  beforeEach(() => renderSummary(golden({ rate: 0.35 })));

  it('cheapest single store: FreshMart, items + travel, and its travel time', () => {
    expect(cardTexts(SINGLE)).toEqual([SINGLE, '$136.75', 'FreshMart Beacon Street', 'Items $135.51 + travel $1.24', 'Travel time 5 min']);
  });

  it('best plan: the three stores in route order, items + travel (distance), and its travel time', () => {
    expect(cardTexts(BEST)).toEqual([BEST, '$123.69', THREE_STORES, 'Items $119.36 + travel $4.33 (12.4 km)', 'Travel time 19 min']);
  });

  it('savings: $13.06 is 9.55 % of $136.75; the trip takes 14 minutes more (19 against 5)', () => {
    expect(cardTexts(SAVINGS)).toEqual([
      SAVINGS,
      '$13.06',
      '9.55% less than shopping at one store.',
      '14 min more travel than the cheapest single store.',
    ]);
  });
});

describe('PlanSummary: the best plan is one store (golden basket, demo home, 5.00 per km)', () => {
  beforeEach(() => renderSummary(golden({ rate: 5 })));

  it('the single store and the best plan are the same FreshMart trip', () => {
    expect(cardTexts(SINGLE)).toEqual([SINGLE, '$153.26', 'FreshMart Beacon Street', 'Items $135.51 + travel $17.75', 'Travel time 5 min']);
    // 3.55 km is "3.5 km" (formatKm, D-252).
    expect(cardTexts(BEST)).toEqual([BEST, '$153.26', '1 store: FreshMart Beacon Street', 'Items $135.51 + travel $17.75 (3.5 km)', 'Travel time 5 min']);
  });

  it('no saving, and no time line: the two trips take the same time', () => {
    expect(cardTexts(SAVINGS)).toEqual([SAVINGS, '$0.00', 'Splitting the shop does not beat the cheapest single store.']);
  });
});

describe('PlanSummary: a tiny saving for more minutes (golden basket, demo home, 3.00 per km)', () => {
  it('$0.09 saved (0.06 %) for 4 more minutes: the shopper can weigh one against the other', () => {
    renderSummary(golden({ rate: 3 }));
    expect(cardTexts(BEST)).toEqual([
      BEST,
      '$146.07',
      '2 stores: FreshMart Beacon Street, City Pantry Downtown',
      'Items $128.40 + travel $17.67 (5.9 km)',
      'Travel time 9 min',
    ]);
    expect(cardTexts(SAVINGS)).toEqual([
      SAVINGS,
      '$0.09',
      '0.06% less than shopping at one store.',
      '4 min more travel than the cheapest single store.',
    ]);
  });
});

describe('PlanSummary: no single-store plan at all (no stores)', () => {
  it('None, None and $0.00, with the spec sentences and no time line', () => {
    renderSummary(golden({ stores: [] }), new Map());
    expect(cardTexts(SINGLE)).toEqual([SINGLE, 'None', 'No store has a price for the items on this list.']);
    expect(cardTexts(BEST)).toEqual([BEST, 'None', 'No plan could be made.']);
    expect(cardTexts(SAVINGS)).toEqual([SAVINGS, '$0.00', 'Splitting the shop does not beat the cheapest single store.']);
  });
});

describe('PlanSummary: the saving is zero', () => {
  it('at most one store, no home: the best plan is the single store, $0.00, "does not beat"', () => {
    renderSummary(golden({ maxStores: 1, home: null }));
    expect(cardTexts(SINGLE)).toEqual([SINGLE, '$134.61', 'Sunrise Market Harbor View', 'Items $134.61']);
    expect(cardTexts(BEST)).toEqual([BEST, '$134.61', '1 store: Sunrise Market Harbor View', 'Items $134.61 + travel $0.00']);
    expect(cardTexts(SAVINGS)).toEqual([SAVINGS, '$0.00', 'Splitting the shop does not beat the cheapest single store.']);
  });

  it('a zero saving still shows the time line when the trips differ (the time is not part of the ranking)', () => {
    const single = plan([FRESH.id], { itemsTotal: 20, travelDistanceKm: 2, travelCost: 1, grandTotal: 21, route: route([FRESH.id], 8, 2) });
    const best = plan([FRESH.id, EASTSIDE.id], { itemsTotal: 19, travelDistanceKm: 4, travelCost: 2, grandTotal: 21, route: route([FRESH.id, EASTSIDE.id], 12, 4) });
    renderSummary(result(single, best, 0), MADE_UP_BY_ID);
    expect(cardTexts(SAVINGS)).toEqual([
      SAVINGS,
      '$0.00',
      'Splitting the shop does not beat the cheapest single store.',
      '4 min more travel than the cheapest single store.',
    ]);
  });
});

describe('PlanSummary: no route (no home location)', () => {
  beforeEach(() => renderSummary(golden({ home: null })));

  it('no travel part and no travel time on the single store', () => {
    expect(cardTexts(SINGLE)).toEqual([SINGLE, '$134.61', 'Sunrise Market Harbor View', 'Items $134.61']);
  });

  it('the best plan always shows its travel cost, $0.00, without a distance or a time', () => {
    expect(cardTexts(BEST)).toEqual([BEST, '$119.36', THREE_STORES, 'Items $119.36 + travel $0.00']);
  });

  it('savings $15.25 = 11.33 % of $134.61, and no time line', () => {
    expect(cardTexts(SAVINGS)).toEqual([SAVINGS, '$15.25', '11.33% less than shopping at one store.']);
  });
});

describe('PlanSummary: the best plan saves money and time (a far single store, two near ones)', () => {
  it('driving: 27 min less travel (6 against 33)', () => {
    renderSummary(farAndNear('driving'), FAR_NEAR_BY_ID);
    expect(cardTexts(SINGLE)).toEqual([SINGLE, '$13.78', 'Warehouse (Costco)', 'Items $6.00 + travel $7.78', 'Travel time 33 min']);
    expect(cardTexts(BEST)).toEqual([BEST, '$6.33', '2 stores: Corner Deli, Eastside Foods', 'Items $5.00 + travel $1.33 (3.8 km)', 'Travel time 6 min']);
    expect(cardTexts(SAVINGS)).toEqual([
      SAVINGS,
      '$7.45',
      '54.06% less than shopping at one store.',
      '27 min less travel than the cheapest single store.',
    ]);
  });

  it('walking: hours and minutes (4 h 27 min against 46 min: 3 h 41 min less)', () => {
    renderSummary(farAndNear('walking'), FAR_NEAR_BY_ID);
    expect(cardTexts(SINGLE)[4]).toBe('Travel time 4 h 27 min');
    expect(cardTexts(BEST)[4]).toBe('Travel time 46 min');
    expect(cardTexts(SAVINGS)[3]).toBe('3 h 41 min less travel than the cheapest single store.');
  });
});

describe('PlanSummary: no store sells every item (D-27, decided: D-255)', () => {
  it('a dash and the reason instead of a negative saving ("-$4.00 / does not beat"): the single store misses eggs', () => {
    renderSummary(noCompleteStore(), FAR_NEAR_BY_ID);
    expect(cardTexts(SINGLE)).toEqual([SINGLE, '$3.00', 'Corner Deli', 'Items $3.00']);
    expect(cardTexts(BEST)).toEqual([BEST, '$7.00', '2 stores: Corner Deli, Eastside Foods', 'Items $7.00 + travel $0.00']);
    expect(cardTexts(SAVINGS)).toEqual([
      SAVINGS,
      '—',
      'No single store sells every item, so there is no single-store price to compare with.',
    ]);
  });

  it('decided by completeness, not by the sign: a positive "saving" against an incomplete single store is hidden too', () => {
    const single = plan([FRESH.id], { itemsTotal: 30, grandTotal: 30, unavailableKeys: ['eggs'] });
    const best = plan([FRESH.id, EASTSIDE.id], { itemsTotal: 25, grandTotal: 25 });
    renderSummary(result(single, best, 5), MADE_UP_BY_ID);
    expect(cardTexts(SAVINGS)).toEqual([
      SAVINGS,
      '—',
      'No single store sells every item, so there is no single-store price to compare with.',
    ]);
  });

  it('the time line is still shown: the minutes are a fact whatever the money', () => {
    const single = plan([FRESH.id], { itemsTotal: 3, travelDistanceKm: 2, travelCost: 1, grandTotal: 4, unavailableKeys: ['eggs'], route: route([FRESH.id], 5, 2) });
    const best = plan([FRESH.id, EASTSIDE.id], { itemsTotal: 7, travelDistanceKm: 4, travelCost: 2, grandTotal: 9, route: route([FRESH.id, EASTSIDE.id], 12, 4) });
    renderSummary(result(single, best, -5), MADE_UP_BY_ID);
    expect(cardTexts(SAVINGS)).toEqual([
      SAVINGS,
      '—',
      'No single store sells every item, so there is no single-store price to compare with.',
      '7 min more travel than the cheapest single store.',
    ]);
  });

  it('a complete single store keeps the money, even with unpriced items on the list (no store sells them)', () => {
    const single = plan([FRESH.id], { itemsTotal: 10, grandTotal: 10 });
    const best = plan([FRESH.id, EASTSIDE.id], { itemsTotal: 8, grandTotal: 8 });
    renderSummary({ ...result(single, best, 2), unpricedKeys: ['caviar'] }, MADE_UP_BY_ID);
    expect(cardTexts(SAVINGS)).toEqual([SAVINGS, '$2.00', '20.00% less than shopping at one store.']);
  });
});

describe('PlanSummary: the rules one at a time (results built by hand)', () => {
  it("the spec's percentages: $5.00 against $40.00 is 12.50 %, $1.00 against $30.00 is 3.33 %", () => {
    const { unmount } = renderSummary(result(plan([FRESH.id], { grandTotal: 40 }), plan([FRESH.id, EASTSIDE.id], { grandTotal: 35 }), 5), MADE_UP_BY_ID);
    expect(cardTexts(SAVINGS)[2]).toBe('12.50% less than shopping at one store.');
    unmount();
    renderSummary(result(plan([FRESH.id], { grandTotal: 30 }), plan([FRESH.id, EASTSIDE.id], { grandTotal: 29 }), 1), MADE_UP_BY_ID);
    expect(cardTexts(SAVINGS)[2]).toBe('3.33% less than shopping at one store.');
  });

  it('a saving with no single store, or one of $0.00: the percentage is 0.00%', () => {
    const { unmount } = renderSummary(result(null, plan([FRESH.id], { grandTotal: 5 }), 2), MADE_UP_BY_ID);
    expect(cardTexts(SAVINGS)).toEqual([SAVINGS, '$2.00', '0.00% less than shopping at one store.']);
    unmount();
    renderSummary(result(plan([FRESH.id], { grandTotal: 0 }), plan([FRESH.id], { grandTotal: 0 }), 2), MADE_UP_BY_ID);
    expect(cardTexts(SAVINGS)[2]).toBe('0.00% less than shopping at one store.');
  });

  it('store labels: the chain suffix when the name lacks it; an unknown id shows as the id; route order kept', () => {
    renderSummary(
      result(plan(['s-ghost'], { itemsTotal: 12, grandTotal: 12 }), plan([EASTSIDE.id, DOWNTOWN.id], { itemsTotal: 12, grandTotal: 12 }), 0),
      MADE_UP_BY_ID
    );
    expect(cardTexts(SINGLE)[2]).toBe('s-ghost');
    expect(cardTexts(BEST)[2]).toBe('2 stores: Eastside Foods, Downtown (Costco)');
  });

  it("the spec's example lines: Items $38.00 + travel $2.00; Items $1,200.00 + travel $34.50 (12.3 km); Travel time 1 h 5 min", () => {
    const single = plan([FRESH.id], { itemsTotal: 38, travelDistanceKm: 5, travelCost: 2, grandTotal: 40, route: route([FRESH.id], 18, 5) });
    const best = plan([EASTSIDE.id, DOWNTOWN.id], {
      itemsTotal: 1200,
      travelDistanceKm: 12.3,
      travelCost: 34.5,
      grandTotal: 1234.5,
      route: route([EASTSIDE.id, DOWNTOWN.id], 65, 12.3),
    });
    renderSummary(result(single, best, 0), MADE_UP_BY_ID);
    expect(cardTexts(SINGLE)).toEqual([SINGLE, '$40.00', 'Fresh Mart Maple', 'Items $38.00 + travel $2.00', 'Travel time 18 min']);
    expect(cardTexts(BEST)).toEqual([BEST, '$1,234.50', '2 stores: Eastside Foods, Downtown (Costco)', 'Items $1,200.00 + travel $34.50 (12.3 km)', 'Travel time 1 h 5 min']);
    expect(cardTexts(SAVINGS)[3]).toBe('47 min more travel than the cheapest single store.');
  });

  it('the single store shows its travel cost when above 0, even without a distance; the best plan shows no "(0.0 km)"', () => {
    const single = plan([FRESH.id], { itemsTotal: 20, travelCost: 2, grandTotal: 22 });
    const best = plan([FRESH.id], { itemsTotal: 12, travelCost: 1, grandTotal: 13 });
    renderSummary(result(single, best, 0), MADE_UP_BY_ID);
    expect(cardTexts(SINGLE)[3]).toBe('Items $20.00 + travel $2.00');
    expect(cardTexts(BEST)[3]).toBe('Items $12.00 + travel $1.00');
  });

  it('no "Travel time" line for a route of 0 km, nor for a distance without a route', () => {
    const zeroKm = plan([FRESH.id], { itemsTotal: 10, grandTotal: 10, route: route([FRESH.id], 0, 0) });
    const noRoute = plan([FRESH.id, EASTSIDE.id], { itemsTotal: 9, travelDistanceKm: 3, travelCost: 1, grandTotal: 10 });
    renderSummary(result(zeroKm, noRoute, 0), MADE_UP_BY_ID);
    expect(cardTexts(SINGLE)).toEqual([SINGLE, '$10.00', 'Fresh Mart Maple', 'Items $10.00']);
    expect(cardTexts(BEST)).toEqual([BEST, '$10.00', '2 stores: Fresh Mart Maple, Eastside Foods', 'Items $9.00 + travel $1.00 (3.0 km)']);
  });

  it('the same for the best plan: no "Travel time" line for a route of 0 km', () => {
    const single = plan([FRESH.id], { itemsTotal: 9, travelDistanceKm: 3, travelCost: 1, grandTotal: 10 });
    const zeroKm = plan([EASTSIDE.id], { itemsTotal: 9, grandTotal: 9, route: route([EASTSIDE.id], 0, 0) });
    renderSummary(result(single, zeroKm, 1), MADE_UP_BY_ID);
    expect(cardTexts(BEST)).toEqual([BEST, '$9.00', '1 store: Eastside Foods', 'Items $9.00 + travel $0.00']);
  });

  it('the time line needs both routes: with one of them missing it is absent', () => {
    const single = plan([FRESH.id], { grandTotal: 10, travelDistanceKm: 2, route: route([FRESH.id], 8, 2) });
    const best = plan([FRESH.id, EASTSIDE.id], { grandTotal: 9, travelDistanceKm: 3 });
    renderSummary(result(single, best, 1), MADE_UP_BY_ID);
    expect(cardTexts(SAVINGS)).toEqual([SAVINGS, '$1.00', '10.00% less than shopping at one store.']);
  });

  it('the time line compares the routes even when the best plan has no distance (a 0 km route of 0 min)', () => {
    const single = plan([FRESH.id], { grandTotal: 10, travelDistanceKm: 2, route: route([FRESH.id], 8, 2) });
    const best = plan([EASTSIDE.id], { grandTotal: 9, route: route([EASTSIDE.id], 0, 0) });
    renderSummary(result(single, best, 1), MADE_UP_BY_ID);
    expect(cardTexts(SAVINGS)[3]).toBe('8 min less travel than the cheapest single store.');
  });
});
