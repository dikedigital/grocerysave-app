import { render, screen, within } from '@testing-library/react';
import type { ComparisonResponse } from '../../../models';
import { GOLDEN_LINES, GOLDEN_PRICES, GOLDEN_STORES } from '../../../../tests/fixtures/golden';
import SummaryCards from '../SummaryCards';
import { STORE_A, STORE_B, STORE_C, makeStore, mixedResponse, respond } from './comparisonData';

const TITLES = ['Cheapest single store', 'Best possible split', 'Potential savings', 'Stores compared'];

function summary() {
  return screen.getByRole('region', { name: 'Summary' });
}

/**
 * The card named `title` shows exactly three texts, each the whole text of its own element, in this
 * order: the title, the value and the detail, and nothing else (no text of another card).
 */
function expectCard(title: string, value: string, detail: string) {
  const card = within(summary()).getByRole('group', { name: title });
  const [t, v, d] = [title, value, detail].map((text) => within(card).getByText(text));
  expect(t.compareDocumentPosition(v) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(v.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(card.textContent).toBe(`${title}${value}${detail}`);
}

/** One item sold by two stores: no item missing anywhere. */
function twoStores(priceA: number, priceB: number, storeB = STORE_B): ComparisonResponse {
  return respond([{ key: 'k', label: 'Milk', quantity: 1, productId: 'p' }], [STORE_A, storeB], {
    p: { 's-a': priceA, [storeB.id]: priceB },
  });
}

describe('SummaryCards: a comparison where a store is cheapest', () => {
  // mixedResponse: A (Smith, Jones & Co, chain Harbor Foods) 12.90 is the cheapest complete store;
  // B 7.98 is lower but misses eggs; C 14.30. Optimal 12.48, average of complete stores 13.60.
  beforeEach(() => {
    render(<SummaryCards data={mixedResponse()} />);
  });

  it('is a region named Summary holding the four cards, in order', () => {
    const cards = within(summary()).getAllByRole('group');
    expect(cards).toHaveLength(4);
    TITLES.forEach((title, i) => expect(within(summary()).getByRole('group', { name: title })).toBe(cards[i]));
  });

  it('Cheapest single store: the cheapest complete store total, and its label with the chain', () => {
    expectCard('Cheapest single store', '$12.90', 'Smith, Jones & Co (Harbor Foods)');
  });

  it('does not pick the lower total of a store that misses an item', () => {
    expect(within(summary()).queryByText('$7.98')).not.toBeInTheDocument();
  });

  it('Best possible split: the optimal total', () => {
    expectCard('Best possible split', '$12.48', 'Every item bought at its lowest price.');
  });

  it('Potential savings: the savings, its percentage and the average store', () => {
    expectCard('Potential savings', '$1.12', '8.24% below the average store ($13.60).');
  });

  it('Stores compared: the number of stores in the comparison', () => {
    expectCard('Stores compared', '3', 'After your store preferences.');
  });

  it('the titles are not headings and every icon is hidden from assistive technology', () => {
    expect(within(summary()).queryAllByRole('heading')).toHaveLength(0);
    expect(within(summary()).queryAllByRole('img')).toHaveLength(0);
    // The lucide icons are <svg> elements without a role: check that each one is aria-hidden.
    const icons = summary().querySelectorAll('svg');
    expect(icons).toHaveLength(4);
    icons.forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'));
  });
});

describe('SummaryCards: a comparison where no store sells every item', () => {
  // A sells only milk (3.00), B only eggs (4.00). No store is complete, so cheapestStoreId is null,
  // and the engine averages the partial totals (TECH_SPEC 5.3): 3.50, below the optimal 7.00, a
  // "saving" of -3.50 (-100 %; D-27). The card shows a dash and says why instead (D-241).
  const noComplete = () =>
    respond(
      [
        { key: 'm', label: 'Milk', quantity: 1, productId: 'p-milk' },
        { key: 'e', label: 'Eggs', quantity: 1, productId: 'p-eggs' },
      ],
      [STORE_A, STORE_B],
      { 'p-milk': { 's-a': 3 }, 'p-eggs': { 's-b': 4 } },
    );

  it('Cheapest single store: None, and why', () => {
    const data = noComplete();
    expect(data.result.summary.cheapestStoreId).toBeNull();
    render(<SummaryCards data={data} />);
    expectCard('Cheapest single store', 'None', 'No single store sells every item on this list.');
  });

  it('Potential savings: a dash and the reason, not the meaningless -$3.50 / -100.00% (D-241)', () => {
    const data = noComplete();
    expect(data.result.summary.savings).toBe(-3.5);
    render(<SummaryCards data={data} />);
    expectCard('Potential savings', '—', 'No store sells every item, so there is no average to compare with.');
    expect(within(summary()).queryByText(/below the average store/)).not.toBeInTheDocument();
    expect(within(summary()).queryByText('-$3.50')).not.toBeInTheDocument();
  });

  it('the dash depends on completeness, not on the sign: a positive "saving" is hidden too', () => {
    // Three incomplete stores whose partial totals average 134.00 against an optimal 102.00: +32.00.
    const lines = ['Milk', 'Eggs', 'Bread'].map((label) => ({ key: label, label, quantity: 1, productId: `p-${label}` }));
    const data = respond(lines, [STORE_A, STORE_B, STORE_C], {
      'p-Milk': { 's-a': 100, 's-c': 100 },
      'p-Eggs': { 's-b': 1, 's-c': 100 },
      'p-Bread': { 's-a': 100, 's-b': 1 },
    });
    expect(data.result.summary.savings).toBe(32);
    render(<SummaryCards data={data} />);
    expectCard('Potential savings', '—', 'No store sells every item, so there is no average to compare with.');
  });

  it('the other cards still show the split and the store count', () => {
    render(<SummaryCards data={noComplete()} />);
    expectCard('Best possible split', '$7.00', 'Every item bought at its lowest price.');
    expectCard('Stores compared', '2', 'After your store preferences.');
  });
});

describe('SummaryCards: the cheapest store card, label and fallbacks', () => {
  it('a cheapest store whose name contains its chain is shown by its name alone', () => {
    // B, "FreshMart Downtown" of chain FreshMart, is cheaper than A.
    render(<SummaryCards data={twoStores(3, 2.5)} />);
    expectCard('Cheapest single store', '$2.50', 'FreshMart Downtown');
  });

  it('the value comes from storeTotals: no total for the cheapest id gives None', () => {
    const data = twoStores(3, 2.5);
    const storeTotals = data.result.storeTotals.filter((total) => total.storeId !== 's-b');
    render(<SummaryCards data={{ ...data, result: { ...data.result, storeTotals } }} />);
    expectCard('Cheapest single store', 'None', 'FreshMart Downtown');
  });

  it('the detail comes from data.stores: a cheapest id missing there gives the explanation', () => {
    const data = twoStores(3, 2.5);
    render(<SummaryCards data={{ ...data, stores: [STORE_A] }} />);
    expectCard('Cheapest single store', '$2.50', 'No single store sells every item on this list.');
  });
});

describe('SummaryCards: counts and amounts', () => {
  it('counts result.storeIds, not data.stores', () => {
    const data = mixedResponse();
    render(<SummaryCards data={{ ...data, stores: [...data.stores, makeStore('s-x', 'Extra', 'Extra')] }} />);
    expectCard('Stores compared', '3', 'After your store preferences.');
  });

  it('no stores at all: None, a zero split, no average (the dash of D-241), 0 stores', () => {
    render(<SummaryCards data={respond([], [], {})} />);
    expectCard('Cheapest single store', 'None', 'No single store sells every item on this list.');
    expectCard('Best possible split', '$0.00', 'Every item bought at its lowest price.');
    expectCard('Potential savings', '—', 'No store sells every item, so there is no average to compare with.');
    expectCard('Stores compared', '0', 'After your store preferences.');
  });

  it('an empty list: every store is complete (nothing to miss), so the savings are shown, $0.00', () => {
    render(<SummaryCards data={respond([], [STORE_A, STORE_B], {})} />);
    expectCard('Potential savings', '$0.00', '0.00% below the average store ($0.00).');
  });

  it('amounts use thousands separators', () => {
    render(<SummaryCards data={twoStores(1500, 1234.5, STORE_C)} />);
    expectCard('Cheapest single store', '$1,234.50', 'Corner Market (Trader Joes)');
    expectCard('Potential savings', '$132.75', '9.71% below the average store ($1,367.25).');
  });

  it('the golden dataset: $134.61 at Sunrise Market, $115.56, $28.53 (19.80 %), 8 stores', () => {
    render(<SummaryCards data={respond(GOLDEN_LINES, GOLDEN_STORES, GOLDEN_PRICES)} />);
    expectCard('Cheapest single store', '$134.61', 'Sunrise Market Downtown');
    expectCard('Best possible split', '$115.56', 'Every item bought at its lowest price.');
    expectCard('Potential savings', '$28.53', '19.80% below the average store ($144.09).');
    expectCard('Stores compared', '8', 'After your store preferences.');
  });
});
