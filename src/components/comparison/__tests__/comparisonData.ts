/**
 * Comparison answers for the comparison view tests, built with the real `compareBasket`, so the
 * helpers and components are tested on the shapes the API returns. Not a test file (no `.test.`).
 */
import type { BasketLine, ComparisonResponse, PriceTable, ShoppingList, Store } from '../../../models';
import { compareBasket } from '../../../utils/comparison';

export function makeStore(id: string, name: string, chainName: string): Store {
  return {
    id,
    chainId: chainName.toLowerCase().replace(/[^a-z]+/g, ''),
    chainName,
    name,
    address: `${id} Main St`,
    city: 'Springfield',
    location: { lat: 40, lng: -74 },
  };
}

export function makeList(name = 'Weekly shop'): ShoppingList {
  return {
    id: 'list-1',
    name,
    ownerId: 'user-1',
    householdId: null,
    items: [],
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-02T10:00:00.000Z',
  };
}

/** A comparison answer, as GET /api/lists/:id/comparison returns it. */
export function respond(lines: BasketLine[], stores: Store[], prices: PriceTable, listName?: string): ComparisonResponse {
  return { list: makeList(listName), stores, result: compareBasket(lines, stores, prices) };
}

/** A store whose name holds a comma (quoted in CSV), one whose name contains its chain, one plain. */
export const STORE_A = makeStore('s-a', 'Smith, Jones & Co', 'Harbor Foods');
export const STORE_B = makeStore('s-b', 'FreshMart Downtown', 'FreshMart');
export const STORE_C = makeStore('s-c', 'Corner Market', 'Trader Joes');

/**
 * `Milk "organic"` x2 at 3.20 / 2.99 / 3.75 (line totals 6.40, 5.98, 7.50); eggs not sold at B;
 * bread at 2.00 everywhere; "Pasta sauce" x1.5 matched no product.
 *
 * Totals: A 6.40 + 4.50 + 2.00 = 12.90; B 5.98 + 2.00 = 7.98 (missing eggs); C 7.50 + 4.80 + 2.00 = 14.30.
 * Optimal 5.98 + 4.50 + 2.00 = 12.48; high 7.50 + 4.80 + 2.00 = 14.30. Cheapest complete store: A.
 * No unrounded figure falls on half a cent (the spec leaves those unspecified).
 */
export const MIXED_LINES: BasketLine[] = [
  { key: 'k-milk', label: 'Milk "organic"', quantity: 2, productId: 'p-milk' },
  { key: 'k-eggs', label: 'Eggs', quantity: 1, productId: 'p-eggs' },
  { key: 'k-bread', label: 'Bread', quantity: 1, productId: 'p-bread' },
  { key: 'k-sauce', label: 'Pasta sauce', quantity: 1.5, productId: null },
];
export const MIXED_PRICES: PriceTable = {
  'p-milk': { 's-a': 3.2, 's-b': 2.99, 's-c': 3.75 },
  'p-eggs': { 's-a': 4.5, 's-c': 4.8 },
  'p-bread': { 's-a': 2.0, 's-b': 2.0, 's-c': 2.0 },
};

export function mixedResponse(): ComparisonResponse {
  return respond(MIXED_LINES, [STORE_A, STORE_B, STORE_C], MIXED_PRICES);
}
