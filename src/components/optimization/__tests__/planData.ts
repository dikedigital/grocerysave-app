/**
 * Shared test data for the plan view's components (TECH_SPEC 7.2). Two kinds:
 *
 * - Real optimisations: the golden basket (16 items) at the 8 Port Marlowe stores, computed by the real
 *   optimizePurchase, once from the demo user's home at 0.35 per km (plans with travel) and once without a
 *   home (no travel, no routes). At most 3 stores. The figures (checked by hand against
 *   tests/manual/optimize-travel.ts and MANUAL_TESTING M33):
 *     with home:    1 store FreshMart 135.51 + 3.55 km 1.24 = 136.75, 5 min;
 *                   2 stores FreshMart, GreenLeaf 126.20 + 7.12 km 2.49 = 128.69, 11 min;
 *                   3 stores GreenLeaf, City Pantry, Sunrise 119.36 + 12.36 km 4.33 = 123.69, 19 min (best).
 *     without home: 1 Sunrise 134.61; 2 GreenLeaf, Sunrise 124.70; 3 GreenLeaf, City Pantry, Sunrise 119.36 (best).
 * - Made-up stores and plans for what the real data cannot show: a chain name missing from the store name
 *   (a label with " (Costco)"), unknown store ids, quantities other than 1, thousands, an hour of travel.
 */
import type { BasketLine, LatLng, OptimizationResult, PlanLine, PlanStore, PriceTable, RoutePlan, ShoppingPlan, Store, TravelMode } from '../../../models';
import { optimizePurchase } from '../../../utils/optimizer';
import { GOLDEN_LINES, GOLDEN_PRICES, GOLDEN_STORES_PORT_MARLOWE } from '../../../../tests/fixtures/golden';

/** Street addresses of data/stores.csv (the golden fixture leaves them empty). */
const ADDRESSES: Record<string, string> = {
  'store-freshmart': '1200 Beacon Street',
  'store-valugrocer': '455 Westgate Boulevard',
  'store-greenleaf': '18 Magnolia Avenue',
  'store-harvest': '2301 Lakeside Drive',
  'store-citypantry': '77 Main Street',
  'store-budgetbasket': '3900 Orchard Road',
  'store-cornercoop': '5 Mill Lane',
  'store-sunrise': '640 Harbor View Road',
};

/** The 8 Port Marlowe stores as the API sends them (name, chain, address, city, location). */
export const PORT_MARLOWE: Store[] = GOLDEN_STORES_PORT_MARLOWE.map((store) => ({ ...store, address: ADDRESSES[store.id] }));
export const PORT_MARLOWE_BY_ID = new Map(PORT_MARLOWE.map((store) => [store.id, store]));

export const DEMO_HOME = { lat: 29.2, lng: -81.045 };

/** The golden basket from the demo home, 0.35 per km, at most 3 stores (a new object each call). */
export function goldenWithTravel(): OptimizationResult {
  return optimizePurchase(GOLDEN_LINES, PORT_MARLOWE, GOLDEN_PRICES, {
    maxStores: 3,
    travelCostPerKm: 0.35,
    travelMode: 'driving',
    home: DEMO_HOME,
  });
}

/** The golden basket with any options (the other two are shorthands of this one). */
export function golden(options: { rate?: number; maxStores?: number; home?: LatLng | null; stores?: Store[] }): OptimizationResult {
  return optimizePurchase(GOLDEN_LINES, options.stores ?? PORT_MARLOWE, GOLDEN_PRICES, {
    maxStores: options.maxStores ?? 3,
    travelCostPerKm: options.rate ?? 0.35,
    travelMode: 'driving',
    home: options.home === undefined ? DEMO_HOME : options.home,
  });
}

/** The golden basket without a home location: no travel, no routes. */
export function goldenWithoutTravel(): OptimizationResult {
  return optimizePurchase(GOLDEN_LINES, PORT_MARLOWE, GOLDEN_PRICES, {
    maxStores: 3,
    travelCostPerKm: 0.35,
    travelMode: 'driving',
    home: null,
  });
}

// ---------- made-up stores ----------

const store = (id: string, name: string, chainName: string, address: string): Store => ({
  id,
  chainId: chainName.toLowerCase().replace(/\W+/g, '-'),
  chainName,
  name,
  address,
  city: 'Springfield',
  location: { lat: 40, lng: -74 },
});

/** "Fresh Mart · 12 Maple St, Springfield" (the example of 7.2.7); label "Fresh Mart Maple". */
export const FRESH = store('s-fresh', 'Fresh Mart Maple', 'Fresh Mart', '12 Maple St');
/** Label "Downtown (Costco)": the chain is not in the name. */
export const DOWNTOWN = store('s-down', 'Downtown', 'Costco', '1 Warehouse Way');
/** Label "COSTCO Westend": the chain is in the name, in another case. */
export const WESTEND = store('s-west', 'COSTCO Westend', 'Costco', '400 West End Rd');
/** Label "Eastside Foods". */
export const EASTSIDE = store('s-east', 'Eastside Foods', 'Eastside', '9 East St');

export const MADE_UP_STORES = [FRESH, DOWNTOWN, WESTEND, EASTSIDE];
export const MADE_UP_BY_ID = new Map(MADE_UP_STORES.map((s) => [s.id, s]));

export function line(key: string, label: string, quantity: number, unitPrice: number, lineTotal: number): PlanLine {
  return { key, label, quantity, unitPrice, lineTotal };
}

export function planStore(storeId: string, lines: PlanLine[], subtotal: number): PlanStore {
  return { storeId, lines, subtotal };
}

/** A route through `storeIds` taking `minutes`; only the fields the components read matter. */
export function route(storeIds: string[], minutes: number, km: number): RoutePlan {
  return {
    mode: 'driving',
    origin: { lat: 40, lng: -74 },
    stops: storeIds.map((storeId) => ({ storeId, name: storeId, location: { lat: 40, lng: -74 }, legDistanceKm: 0, legDurationMin: 0 })),
    roundTrip: true,
    returnDistanceKm: 0,
    totalDistanceKm: km,
    totalDurationMin: minutes,
  };
}

/** A plan visiting `storeIds`; money and travel as given (nothing is derived, on purpose). */
export function plan(storeIds: string[], fields: Partial<ShoppingPlan> = {}): ShoppingPlan {
  return {
    storeIds,
    stores: storeIds.map((storeId) => planStore(storeId, [], 0)),
    itemsTotal: 0,
    travelDistanceKm: 0,
    travelCost: 0,
    grandTotal: 0,
    unavailableKeys: [],
    route: null,
    ...fields,
  };
}

// ---------- made-up optimisations (run through the real optimizer) ----------

const at = (id: string, name: string, chainName: string, lat: number, lng: number): Store => ({
  id,
  chainId: chainName.toLowerCase().replace(/\W+/g, '-'),
  chainName,
  name,
  address: '1 Main St',
  city: 'Springfield',
  location: { lat, lng },
});

/** About 11 km east of a home at (0, 0); sells milk and eggs at 3.00 each. Label "Warehouse (Costco)". */
export const FAR = at('s-far', 'Warehouse', 'Costco', 0, 0.1);
/** About 1.1 km east; sells only milk, 2.50. */
export const NEAR_1 = at('s-n1', 'Corner Deli', 'Corner Deli', 0, 0.01);
/** About 1.1 km north; sells only eggs, 2.50. */
export const NEAR_2 = at('s-n2', 'Eastside Foods', 'Eastside', 0.01, 0);
export const FAR_NEAR_BY_ID = new Map([FAR, NEAR_1, NEAR_2].map((s) => [s.id, s]));

const MILK_EGGS: BasketLine[] = [
  { key: 'milk', label: 'Milk', quantity: 1, productId: 'p-milk' },
  { key: 'eggs', label: 'Eggs', quantity: 1, productId: 'p-eggs' },
];

/**
 * The only complete store is far away; two near stores together sell both items for less. From (0, 0) at
 * 0.35 per km: single Warehouse 6.00 + 22.24 km 7.78 = 13.78 (33 min driving, 267 walking); best Corner
 * Deli > Eastside Foods 5.00 + 3.8 km 1.33 = 6.33 (6 min driving, 46 walking); saving 7.45. The best plan
 * saves money and time.
 */
export function farAndNear(mode: TravelMode): OptimizationResult {
  const prices: PriceTable = { 'p-milk': { 's-far': 3, 's-n1': 2.5 }, 'p-eggs': { 's-far': 3, 's-n2': 2.5 } };
  return optimizePurchase(MILK_EGGS, [FAR, NEAR_1, NEAR_2], prices, {
    maxStores: 3,
    travelCostPerKm: 0.35,
    travelMode: mode,
    home: { lat: 0, lng: 0 },
  });
}

/**
 * No store sells both items (D-27): Corner Deli has only milk (3.00), Eastside Foods only eggs (4.00); no
 * home. The cheapest single store is Corner Deli at 3.00 (eggs unavailable); the best plan buys both, 7.00;
 * savingsVsSingleStore is 3.00 - 7.00 = -4.00.
 */
export function noCompleteStore(): OptimizationResult {
  const prices: PriceTable = { 'p-milk': { 's-n1': 3 }, 'p-eggs': { 's-n2': 4 } };
  return optimizePurchase(MILK_EGGS, [NEAR_1, NEAR_2], prices, { maxStores: 3, travelCostPerKm: 0, travelMode: 'driving', home: null });
}
