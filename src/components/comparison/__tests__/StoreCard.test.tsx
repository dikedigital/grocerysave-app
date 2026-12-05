import { render, screen, within } from '@testing-library/react';
import type { Store, StoreTotal } from '../../../models';
import StoreCard from '../StoreCard';
import { STORE_A, STORE_B, STORE_C, mixedResponse, respond } from './comparisonData';

/**
 * The real totals of the shared comparison (comparisonData.ts):
 * A 12.90 complete, cheapest (+0.42 / +3.37 % vs optimal, 0 vs cheapest);
 * B 7.98 missing eggs (-4.50 / -36.06 %, and 0 vs cheapest: incomplete stores are not compared, D-14);
 * C 14.30 complete (+1.82 / +14.58 %, +1.40 / +10.85 %).
 */
function totalOf(storeId: string): StoreTotal {
  const total = mixedResponse().result.storeTotals.find((t) => t.storeId === storeId);
  if (!total) throw new Error(`no total for ${storeId}`);
  return total;
}

function renderCard(store: Store, total: StoreTotal, missingLabels: string[] = [], isCheapest = false) {
  return render(<StoreCard store={store} total={total} missingLabels={missingLabels} isCheapest={isCheapest} />);
}

const card = (name: string) => screen.getByRole('article', { name });
/** The comparison labels (terms) and values (definitions) of the card, in order. */
const terms = (name: string) => within(card(name)).getAllByRole('term').map((el) => el.textContent);
const values = (name: string) => within(card(name)).getAllByRole('definition').map((el) => el.textContent);

describe('StoreCard: store, chain and total', () => {
  it('is an article named by its level-3 heading: the plain store name, with the chain next to it', () => {
    renderCard(STORE_C, totalOf('s-c'));
    const article = card('Corner Market');
    expect(within(article).getByRole('heading', { level: 3, name: 'Corner Market' })).toBeInTheDocument();
    expect(within(article).getByText('Trader Joes')).toBeInTheDocument();
    // Not the store label of the summary ("Corner Market (Trader Joes)").
    expect(within(article).queryByText('Corner Market (Trader Joes)')).not.toBeInTheDocument();
  });

  it('shows the chain even when the store name already contains it', () => {
    renderCard(STORE_B, totalOf('s-b'), ['Eggs']);
    expect(within(card('FreshMart Downtown')).getByRole('heading', { level: 3, name: 'FreshMart Downtown' })).toBeInTheDocument();
    expect(within(card('FreshMart Downtown')).getByText('FreshMart')).toBeInTheDocument();
  });

  it('shows the total in its own element', () => {
    renderCard(STORE_A, totalOf('s-a'), [], true);
    expect(within(card('Smith, Jones & Co')).getByText('$12.90')).toBeInTheDocument();
  });

  it('formats a large total with a thousands separator', () => {
    renderCard(STORE_C, { ...totalOf('s-c'), total: 1234.5 });
    expect(within(card('Corner Market')).getByText('$1,234.50')).toBeInTheDocument();
  });
});

describe('StoreCard: the Cheapest badge', () => {
  it('is shown when isCheapest, with its icon hidden from assistive technology', () => {
    renderCard(STORE_A, totalOf('s-a'), [], true);
    const badge = within(card('Smith, Jones & Co')).getByText('Cheapest');
    expect(badge).toBeInTheDocument();
    expect(within(card('Smith, Jones & Co')).queryAllByRole('img')).toHaveLength(0);
    card('Smith, Jones & Co')
      .querySelectorAll('svg')
      .forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'));
  });

  it('is absent when not isCheapest', () => {
    renderCard(STORE_C, totalOf('s-c'));
    expect(within(card('Corner Market')).queryByText('Cheapest')).not.toBeInTheDocument();
  });

  it('depends only on isCheapest, not on the total', () => {
    // A's total is 0 above the cheapest, but the prop says no: no badge.
    const { unmount } = renderCard(STORE_A, totalOf('s-a'), [], false);
    expect(screen.queryByText('Cheapest')).not.toBeInTheDocument();
    unmount();
    // C's total is 1.40 above the cheapest, but the prop says yes: the badge.
    renderCard(STORE_C, totalOf('s-c'), [], true);
    expect(screen.getByText('Cheapest')).toBeInTheDocument();
  });
});

describe('StoreCard: the deltas', () => {
  it('vs optimal, then vs cheapest store, each label followed by its value', () => {
    renderCard(STORE_C, totalOf('s-c'));
    expect(terms('Corner Market')).toEqual(['vs optimal', 'vs cheapest store']);
    expect(values('Corner Market')).toEqual(['+$1.82 (+14.58%)', '+$1.40 (+10.85%)']);
  });

  it('a negative delta against the optimum, and a zero one against the cheapest store', () => {
    renderCard(STORE_B, totalOf('s-b'), ['Eggs']);
    expect(values('FreshMart Downtown')).toEqual(['-$4.50 (-36.06%)', '$0.00 (0.00%)']);
  });

  it('the cheapest store: zero against itself', () => {
    renderCard(STORE_A, totalOf('s-a'), [], true);
    expect(values('Smith, Jones & Co')).toEqual(['+$0.42 (+3.37%)', '$0.00 (0.00%)']);
  });

  it.each([
    [{ vsOptimal: 1.52, vsOptimalPct: 14.5, vsCheapestStore: -4.5, vsCheapestStorePct: -42.94 }, ['+$1.52 (+14.50%)', '-$4.50 (-42.94%)']],
    [{ vsOptimal: 0, vsOptimalPct: 0, vsCheapestStore: 1234.5, vsCheapestStorePct: 1234.5 }, ['$0.00 (0.00%)', '+$1,234.50 (+1234.50%)']],
  ])('the spec examples: %j -> %j', (deltas, expected) => {
    renderCard(STORE_C, { ...totalOf('s-c'), ...deltas });
    expect(values('Corner Market')).toEqual(expected);
  });
});

describe('StoreCard: the missing-items note', () => {
  it('one missing item: "Missing 1 item: <label>"', () => {
    renderCard(STORE_B, totalOf('s-b'), ['Eggs']);
    expect(within(card('FreshMart Downtown')).getByText('Missing 1 item: Eggs')).toBeInTheDocument();
  });

  it('several missing items: "Missing <n> items: <labels>", in the order given', () => {
    // B sells only tea: it misses milk, eggs and bread.
    const lines = ['Milk', 'Eggs', 'Bread', 'Tea'].map((label) => ({ key: label, label, quantity: 1, productId: `p-${label}` }));
    const prices = { 'p-Milk': { 's-a': 3 }, 'p-Eggs': { 's-a': 4 }, 'p-Bread': { 's-a': 2 }, 'p-Tea': { 's-a': 5, 's-b': 4 } };
    const total = respond(lines, [STORE_A, STORE_B], prices).result.storeTotals[1];
    expect(total.missingKeys).toEqual(['Milk', 'Eggs', 'Bread']);
    renderCard(STORE_B, total, ['Milk', 'Eggs', 'Bread']);
    expect(within(card('FreshMart Downtown')).getByText('Missing 3 items: Milk, Eggs, Bread')).toBeInTheDocument();
  });

  it('counts the labels it is given, not missingKeys', () => {
    renderCard(STORE_B, { ...totalOf('s-b'), missingKeys: ['k1', 'k2', 'k3'] }, ['Milk', 'Eggs']);
    expect(screen.getByText('Missing 2 items: Milk, Eggs')).toBeInTheDocument();
  });

  it('the note is one piece of text, with its icon hidden', () => {
    renderCard(STORE_B, totalOf('s-b'), ['Eggs']);
    const note = screen.getByText('Missing 1 item: Eggs');
    expect(note.textContent).toBe('Missing 1 item: Eggs');
    card('FreshMart Downtown')
      .querySelectorAll('svg')
      .forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'));
  });

  it('a complete store has no note, even when labels are passed', () => {
    renderCard(STORE_C, totalOf('s-c'), ['Eggs']);
    expect(within(card('Corner Market')).queryByText(/missing/i)).not.toBeInTheDocument();
  });
});
