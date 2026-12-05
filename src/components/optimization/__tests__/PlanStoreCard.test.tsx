/**
 * PlanStoreCard (TECH_SPEC 7.2.7): what to buy at one store of a plan. Queries by role, accessible name,
 * label and text only.
 */
import { render, screen, within } from '@testing-library/react';
import type { PlanStore, Store } from '../../../models';
import PlanStoreCard from '../PlanStoreCard';
import { DOWNTOWN, FRESH, PORT_MARLOWE_BY_ID, goldenWithTravel, line, planStore } from './planData';

function renderCard(ps: PlanStore, store: Store | undefined, stopNumber: number | null = null) {
  return render(<PlanStoreCard planStore={ps} store={store} stopNumber={stopNumber} />);
}

/** The texts of each row of the card's table, cell by cell in document order (row header first). */
function rowTexts() {
  return screen.getAllByRole('row').map((row) =>
    (['columnheader', 'rowheader', 'cell'] as const)
      .flatMap((role) => within(row).queryAllByRole(role))
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
      .map((cell) => cell.textContent)
  );
}

const MIXED = planStore(
  'unused',
  [
    line('k1', 'Whole milk', 2, 3.19, 6.38),
    line('k2', 'Bananas', 0.5, 1.5, 0.75),
    line('k3', 'Cheddar', 1.25, 8.8, 11),
    line('k4', 'Paper cups', 1500, 0.02, 30),
    line('k5', 'Flour', 0.333333, 2.5, 0.83),
    line('k6', 'Party tent', 1, 1234.5, 1234.5),
  ],
  1283.46
);

describe('PlanStoreCard: heading, address and stop number', () => {
  it("is an article named by its level-3 heading, the plain store name (not the store label's chain suffix)", () => {
    renderCard(planStore(DOWNTOWN.id, [], 0), DOWNTOWN);
    const article = screen.getByRole('article', { name: 'Downtown' });
    expect(within(article).getByRole('heading', { level: 3 })).toHaveTextContent(/^Downtown$/);
    expect(screen.queryByText('Downtown (Costco)')).not.toBeInTheDocument();
  });

  it('shows "{chain} · {address}, {city}" as the entire text of one element, with a middle dot (U+00B7)', () => {
    renderCard(planStore(FRESH.id, [], 0), FRESH);
    const address = screen.getByText('Fresh Mart · 12 Maple St, Springfield');
    expect(address.textContent).toBe('Fresh Mart \u00b7 12 Maple St, Springfield');
  });

  it('an unknown store: the heading is the store id, and there is no address line or city', () => {
    const { container } = renderCard(planStore('s-ghost', [line('k1', 'Milk', 1, 3, 3)], 3), undefined);
    expect(screen.getByRole('article', { name: 's-ghost' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(/^s-ghost$/);
    expect(container.textContent).not.toContain('·');
    expect(container.textContent).not.toContain('Springfield');
  });

  it('the stop number: an element labelled "Stop 2" whose text is "2"', () => {
    renderCard(planStore(FRESH.id, [], 0), FRESH, 2);
    const stop = screen.getByLabelText('Stop 2');
    expect(stop).toHaveTextContent(/^2$/);
    // Announced with its name (D-250), and the only image of the card.
    expect(screen.getByRole('img', { name: 'Stop 2' })).toBe(stop);
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });

  it('the stop number is not part of the heading or of the article name', () => {
    renderCard(planStore(FRESH.id, [], 0), FRESH, 7);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(/^Fresh Mart Maple$/);
    expect(screen.getByRole('article', { name: 'Fresh Mart Maple' })).toBeInTheDocument();
  });

  it('no stop number: no element with an aria-label starting "Stop ", and no image', () => {
    const { container } = renderCard(planStore(FRESH.id, [], 0), FRESH, null);
    expect(container.querySelectorAll('[aria-label^="Stop "]')).toHaveLength(0);
    expect(screen.queryAllByRole('img')).toHaveLength(0);
  });
});

describe('PlanStoreCard: the table', () => {
  it('is named by its caption, "Items to buy at {store name}"', () => {
    renderCard(planStore(DOWNTOWN.id, [], 0), DOWNTOWN);
    expect(screen.getByRole('table', { name: 'Items to buy at Downtown' })).toBeInTheDocument();
  });

  it('with an unknown store the caption uses the store id', () => {
    renderCard(planStore('s-ghost', [], 0), undefined);
    expect(screen.getByRole('table', { name: 'Items to buy at s-ghost' })).toBeInTheDocument();
  });

  it('has the column headers Item, Qty, Unit price, Total, in this order', () => {
    renderCard(MIXED, FRESH);
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Item', 'Qty', 'Unit price', 'Total']);
  });

  it('one row per line, in the given order: the label as row header, then quantity, unit price and line total', () => {
    renderCard(MIXED, FRESH);
    expect(rowTexts()).toEqual([
      ['Item', 'Qty', 'Unit price', 'Total'],
      ['Whole milk', '2', '$3.19', '$6.38'],
      ['Bananas', '0.5', '$1.50', '$0.75'],
      ['Cheddar', '1.25', '$8.80', '$11.00'],
      ['Paper cups', '1,500', '$0.02', '$30.00'], // thousands separator in quantities
      ['Flour', '0.33', '$2.50', '$0.83'], // at most two decimals
      ['Party tent', '1', '$1,234.50', '$1,234.50'], // thousands separator in money
      ['Subtotal', '$1,283.46'],
    ]);
    expect(screen.getAllByRole('rowheader').map((h) => h.textContent)).toEqual([
      'Whole milk',
      'Bananas',
      'Cheddar',
      'Paper cups',
      'Flour',
      'Party tent',
      'Subtotal',
    ]);
  });

  it('shows the values as given: nothing is recomputed from quantity and price', () => {
    // 3 x $2.00 would be $6.00; the line says $5.99. The lines sum to $5.99; the subtotal says $100.00.
    renderCard(planStore(FRESH.id, [line('k1', 'Odd line', 3, 2, 5.99)], 100), FRESH);
    expect(rowTexts()).toEqual([
      ['Item', 'Qty', 'Unit price', 'Total'],
      ['Odd line', '3', '$2.00', '$5.99'],
      ['Subtotal', '$100.00'],
    ]);
  });

  it('the subtotal row is the last row: a row header "Subtotal" and exactly one data cell', () => {
    renderCard(MIXED, FRESH);
    const rows = screen.getAllByRole('row');
    const last = rows[rows.length - 1];
    expect(within(last).getByRole('rowheader')).toHaveTextContent(/^Subtotal$/);
    expect(within(last).getAllByRole('cell').map((c) => c.textContent)).toEqual(['$1,283.46']);
  });

  it('with no lines: just the header row and the subtotal row', () => {
    renderCard(planStore(FRESH.id, [], 0), FRESH);
    expect(rowTexts()).toEqual([['Item', 'Qty', 'Unit price', 'Total'], ['Subtotal', '$0.00']]);
  });
});

describe('PlanStoreCard: a store of a real plan (golden basket, demo home, at most 3 stores)', () => {
  const best = goldenWithTravel().bestPlan;
  if (!best) throw new Error('the golden optimisation has no best plan');
  const greenleaf = best.stores.find((s) => s.storeId === 'store-greenleaf');
  if (!greenleaf) throw new Error('GreenLeaf is not in the best plan');

  it('GreenLeaf Market Old Town, stop 1 of the route: address, five items and the subtotal $45.19', () => {
    expect(best.storeIds.indexOf('store-greenleaf')).toBe(0); // first in route order
    renderCard(greenleaf, PORT_MARLOWE_BY_ID.get('store-greenleaf'), 1);
    const article = screen.getByRole('article', { name: 'GreenLeaf Market Old Town' });
    expect(within(article).getByText('GreenLeaf Market · 18 Magnolia Avenue, Port Marlowe')).toBeInTheDocument();
    expect(within(article).getByRole('img', { name: 'Stop 1' })).toHaveTextContent(/^1$/);
    expect(within(article).getByRole('table', { name: 'Items to buy at GreenLeaf Market Old Town' })).toBeInTheDocument();
    expect(rowTexts()).toEqual([
      ['Item', 'Qty', 'Unit price', 'Total'],
      ['Ground Beef 2 lb', '1', '$12.00', '$12.00'],
      ['Cheddar Cheese 1 lb', '1', '$8.80', '$8.80'],
      ['Butter 1 lb', '1', '$3.90', '$3.90'],
      ['Orange Juice 52 oz', '1', '$5.50', '$5.50'],
      ['Diapers 60 count', '1', '$14.99', '$14.99'],
      ['Subtotal', '$45.19'],
    ]);
  });
});
