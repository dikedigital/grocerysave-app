/**
 * ComparisonTable (TECH_SPEC 7.1.6): what it shows (step 5 of client iteration 1), then how it behaves
 * and its accessibility (step 6): the price history buttons with the mouse and the keyboard, the
 * marked row, and colour never the only signal. Everything is found by role, name and text.
 *
 * The main data (comparisonData.ts) is three stores and four items:
 *   A "Smith, Jones & Co" (Harbor Foods), B "FreshMart Downtown" (FreshMart), C "Corner Market" (Trader Joes);
 *   Milk "organic" x2 at 6.40 / 5.98 / 7.50; Eggs 4.50 / not sold / 4.80; Bread 2.00 everywhere;
 *   Pasta sauce x1.5, no product match.
 *   Totals: A 12.90 (cheapest complete), B 7.98 (misses eggs), C 14.30; optimal 12.48, high 14.30,
 *   average of the complete stores 13.60, savings 1.12 (8.24 %).
 * Pastel colours cannot be checked in jsdom (D-233): only the lowest style and the text colour and
 * weight of the other cells are.
 */
import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComparisonResponse, ComparisonRow } from '../../../models';
import { GOLDEN_LINES, GOLDEN_PRICES, GOLDEN_STORES } from '../../../../tests/fixtures/golden';
import { GOLDEN_EXPECTED } from '../../../../tests/fixtures/spreadsheet';
import { formatMoney } from '../../../utils/money';
import ComparisonTable from '../ComparisonTable';
import { STORE_A, STORE_B, STORE_C, mixedResponse, respond } from './comparisonData';

const CAPTION = 'Line totals per store for each list item, with the lowest price of each row highlighted.';
const LOWEST = { backgroundColor: '#15803d', color: '#ffffff', fontWeight: 700 };
const PASTEL_TEXT = { color: '#111827', fontWeight: 400 };

function renderTable(data: ComparisonResponse = mixedResponse(), selectedKey: string | null = null) {
  return render(<ComparisonTable data={data} selectedKey={selectedKey} onSelectRow={jest.fn()} />);
}

const table = () => screen.getByRole('table', { name: CAPTION });
const allRows = () => within(table()).getAllByRole('row');
const rowHeaderText = (row: HTMLElement) => within(row).getByRole('rowheader').textContent;
/** The body or footer row whose row header starts with `label`. */
function row(label: string): HTMLElement {
  const found = allRows().find((r) => within(r).queryByRole('rowheader')?.textContent?.startsWith(label));
  if (!found) throw new Error(`no row starting with ${label}`);
  return found;
}
const cells = (r: HTMLElement) => within(r).getAllByRole('cell');
const texts = (r: HTMLElement) => cells(r).map((cell) => cell.textContent);

describe('ComparisonTable: the table and its header', () => {
  it('is a table named by its caption: a header row, a row per item, three footer rows', () => {
    renderTable();
    expect(table()).toBeInTheDocument();
    expect(allRows()).toHaveLength(1 + 4 + 3);
  });

  it('column headers: Item, one per store (storeIds order), then Average, High, Low, Savings, %', () => {
    renderTable();
    const headers = within(table()).getAllByRole('columnheader');
    expect(headers).toHaveLength(1 + 3 + 5);
    expect(headers[0]).toHaveAccessibleName('Item');
    expect(headers.slice(4).map((h) => h.textContent)).toEqual(['Average', 'High', 'Low', 'Savings', '%']);
  });

  it('a store header holds the store name and the chain name; the cheapest store also says Cheapest', () => {
    renderTable();
    const [, a, b, c] = within(table()).getAllByRole('columnheader');
    expect(a).toHaveAccessibleName('Smith, Jones & Co Harbor Foods Cheapest');
    expect(b).toHaveAccessibleName('FreshMart Downtown FreshMart');
    expect(c).toHaveAccessibleName('Corner Market Trader Joes');
    expect(within(a).getByText('Smith, Jones & Co')).toBeInTheDocument();
    expect(within(a).getByText('Harbor Foods')).toBeInTheDocument();
    expect(within(a).getByText('Cheapest')).toBeInTheDocument();
  });

  it('a store missing from data.stores is headed by its raw id, with no chain', () => {
    renderTable({ ...mixedResponse(), stores: [STORE_A, STORE_C] });
    expect(within(table()).getAllByRole('columnheader')[2]).toHaveAccessibleName('s-b');
  });

  it('follows result.storeIds for the column order, not data.stores', () => {
    renderTable({ ...mixedResponse(), stores: [STORE_C, STORE_B, STORE_A] });
    const names = within(table()).getAllByRole('columnheader').slice(1, 4).map((h) => within(h).getAllByText(/./)[0].textContent);
    expect(names).toEqual(['Smith, Jones & Co', 'FreshMart Downtown', 'Corner Market']);
  });

  it('no header says Cheapest when cheapestStoreId is null', () => {
    const data = mixedResponse();
    renderTable({ ...data, result: { ...data.result, summary: { ...data.result.summary, cheapestStoreId: null } } });
    expect(within(table()).queryByText('Cheapest')).not.toBeInTheDocument();
  });
});

describe('ComparisonTable: a row per item', () => {
  it('one row per item, in order, each starting with a row header', () => {
    renderTable();
    expect(allRows().slice(1, 5).map(rowHeaderText)).toEqual([
      'Milk "organic"×2',
      'Eggs',
      'Bread',
      'Pasta sauce×1.5 no product match',
    ]);
  });

  it('the quantity follows the label as ×n only when it is not 1', () => {
    const lines = [
      { key: '1', label: 'One', quantity: 1, productId: 'p' },
      { key: '2', label: 'Half', quantity: 0.5, productId: 'p' },
      { key: '3', label: 'Many', quantity: 1234.5, productId: 'p' },
      { key: '4', label: 'Third', quantity: 0.333, productId: 'p' },
    ];
    renderTable(respond(lines, [STORE_A], { p: { 's-a': 1 } }));
    expect(['One', 'Half', 'Many', 'Third'].map((label) => rowHeaderText(row(label)))).toEqual([
      'One',
      'Half×0.5',
      'Many×1,234.5',
      'Third×0.33',
    ]);
  });

  it('a matched item: its label inside a button named "Price history for <label>", not expanded', () => {
    renderTable();
    const button = within(row('Milk')).getByRole('button', { name: 'Price history for Milk "organic"' });
    expect(button).toHaveTextContent('Milk "organic"');
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('the row of selectedKey shows its button expanded, and no other', () => {
    renderTable(mixedResponse(), 'k-eggs');
    const expanded = within(table())
      .getAllByRole('button')
      .map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-expanded')]);
    expect(expanded).toEqual([
      ['Price history for Milk "organic"', 'false'],
      ['Price history for Eggs', 'true'],
      ['Price history for Bread', 'false'],
    ]);
  });

  it('an unmatched item: plain text, no button, followed by "no product match"', () => {
    renderTable();
    const sauce = row('Pasta sauce');
    expect(within(sauce).queryByRole('button')).not.toBeInTheDocument();
    expect(within(sauce).getByText('Pasta sauce')).toBeInTheDocument();
    expect(within(sauce).getByText('no product match')).toBeInTheDocument();
  });

  it('the price history buttons are the only controls in the table', () => {
    renderTable();
    expect(within(table()).getAllByRole('button')).toHaveLength(3);
    for (const role of ['link', 'checkbox', 'textbox', 'combobox']) expect(within(table()).queryAllByRole(role)).toHaveLength(0);
  });
});

describe('ComparisonTable: the price cells', () => {
  it('a price in every cell a store sells, with the rank for screen readers', () => {
    renderTable();
    expect(texts(row('Milk')).slice(0, 3)).toEqual(['$6.40', '$5.98 (lowest price)', '$7.50 (highest price)']);
    expect(texts(row('Eggs')).slice(0, 3)).toEqual(['$4.50 (lowest price)', '—not sold here', '$4.80 (highest price)']);
    expect(within(row('Milk')).getByRole('cell', { name: '$5.98 (lowest price)' })).toBe(cells(row('Milk'))[1]);
  });

  it('the dash for a store that does not sell the item: hidden from screen readers, named "not sold here"', () => {
    renderTable();
    const gap = cells(row('Eggs'))[1];
    expect(gap).toHaveAccessibleName('not sold here');
    expect(within(gap).getByText('—')).toHaveAttribute('aria-hidden', 'true');
    expect(gap.textContent).not.toMatch(/\$/);
    expect(gap.getAttribute('style')).toBeNull();
  });

  it('heat colours: the lowest deep green, white and bold; the others dark text of normal weight', () => {
    renderTable();
    const [a, b, c] = cells(row('Milk'));
    expect(b).toHaveStyle(LOWEST);
    expect(a).toHaveStyle(PASTEL_TEXT);
    expect(c).toHaveStyle(PASTEL_TEXT);
  });

  it('equal prices are all the lowest; so is the only price of a row', () => {
    const lines = [
      { key: 'b', label: 'Bread', quantity: 1, productId: 'p-bread' },
      { key: 'x', label: 'Exotic', quantity: 1, productId: 'p-x' },
    ];
    renderTable(respond(lines, [STORE_A, STORE_B, STORE_C], { 'p-bread': { 's-a': 2, 's-b': 2, 's-c': 2 }, 'p-x': { 's-b': 9 } }));
    expect(texts(row('Bread')).slice(0, 3)).toEqual(Array(3).fill('$2.00 (lowest price)'));
    cells(row('Bread')).slice(0, 3).forEach((cell) => expect(cell).toHaveStyle(LOWEST));
    expect(texts(row('Exotic')).slice(0, 3)).toEqual(['—not sold here', '$9.00 (lowest price)', '—not sold here']);
  });

  it('an unmatched item is unavailable at every store', () => {
    renderTable();
    expect(within(row('Pasta sauce')).getAllByRole('cell', { name: 'not sold here' })).toHaveLength(3);
  });

  it('a line total absent from lineTotals is shown like null', () => {
    const data = mixedResponse();
    const [milk, ...others] = data.result.rows;
    const lineTotals = { ...milk.lineTotals };
    delete lineTotals['s-c'];
    renderTable({ ...data, result: { ...data.result, rows: [{ ...milk, lineTotals }, ...others] } });
    expect(cells(row('Milk'))[2]).toHaveAccessibleName('not sold here');
  });
});

describe('ComparisonTable: the Average, High, Low, Savings and % columns', () => {
  it('money for average, high, low and savings; a percentage for %; never coloured', () => {
    renderTable();
    expect(texts(row('Milk')).slice(3)).toEqual(['$6.63', '$7.50', '$5.98', '$0.65', '9.76%']);
    expect(texts(row('Eggs')).slice(3)).toEqual(['$4.65', '$4.80', '$4.50', '$0.15', '3.23%']);
    expect(texts(row('Bread')).slice(3)).toEqual(['$2.00', '$2.00', '$2.00', '$0.00', '0.00%']);
    cells(row('Milk')).slice(3).forEach((cell) => {
      expect(cell.getAttribute('style')).toBeNull();
      expect(cell.textContent).not.toMatch(/lowest|highest/);
    });
  });

  it('an item priced nowhere (unmatched, or matched but not sold) shows a dash in all five', () => {
    const lines = [
      { key: 'u', label: 'Unmatched', quantity: 1, productId: null },
      { key: 'g', label: 'Gone', quantity: 1, productId: 'p-gone' },
    ];
    renderTable(respond(lines, [STORE_A, STORE_B], {}));
    expect(texts(row('Unmatched'))).toEqual(['—not sold here', '—not sold here', '—', '—', '—', '—', '—']);
    expect(texts(row('Gone'))).toEqual(['—not sold here', '—not sold here', '—', '—', '—', '—', '—']);
    expect(within(row('Gone')).getByRole('button', { name: 'Price history for Gone' })).toBeInTheDocument();
  });

  it('negative savings and thousands separators', () => {
    const data = mixedResponse();
    const [milk, ...others] = data.result.rows;
    const odd: ComparisonRow = { ...milk, average: 1234.5, savings: -1.25, savingsPct: -0.1 };
    renderTable({ ...data, result: { ...data.result, rows: [odd, ...others] } });
    expect(texts(row('Milk')).slice(3)).toEqual(['$1,234.50', '$7.50', '$5.98', '-$1.25', '-0.10%']);
  });
});

describe('ComparisonTable: the footer rows', () => {
  it('three rows after the items: Total cost, vs optimal, vs cheapest store', () => {
    renderTable();
    expect(allRows().slice(-3).map(rowHeaderText)).toEqual(['Total cost', 'vs optimal', 'vs cheapest store']);
  });

  it('Total cost: each store total, coloured among the complete stores, with the summary on the right', () => {
    renderTable();
    const [a, b, c, ...summaryCells] = cells(row('Total cost'));
    expect(a.textContent).toBe('$12.90 (lowest price)');
    expect(a).toHaveStyle(LOWEST);
    expect(c.textContent).toBe('$14.30 (highest price)');
    expect(c).toHaveStyle(PASTEL_TEXT);
    // Average of the complete stores, sum of the highs, optimal (under "Low"), savings, savings %.
    expect(summaryCells.map((cell) => cell.textContent)).toEqual(['$13.60', '$14.30', '$12.48', '$1.12', '8.24%']);
    summaryCells.forEach((cell) => expect(cell.getAttribute('style')).toBeNull());
    expect(b.textContent).toContain('$7.98');
  });

  it('missing items: an incomplete store says how many and, for screen readers, which; never coloured', () => {
    renderTable();
    const b = cells(row('Total cost'))[1];
    // B's 7.98 is the lowest total of all, but it sells fewer items: no colour, no rank.
    expect(b.textContent).toBe('$7.98 missing 1: Eggs');
    expect(within(b).getByText('missing 1', { exact: false })).toBeInTheDocument();
    expect(b.getAttribute('style')).toBeNull();
    expect(b.textContent).not.toMatch(/lowest|highest/);
    expect(cells(row('Total cost'))[0].textContent).not.toContain('missing');
  });

  it('several missing items are listed in missingKeys order; a key with no row is shown as the key', () => {
    const data = mixedResponse();
    const storeTotals = data.result.storeTotals.map((t) => (t.storeId === 's-b' ? { ...t, missingKeys: ['k-eggs', 'ghost', 'k-bread'] } : t));
    renderTable({ ...data, result: { ...data.result, storeTotals } });
    expect(cells(row('Total cost'))[1].textContent).toBe('$7.98 missing 3: Eggs, ghost, Bread');
  });

  it('vs optimal: money and percentage deltas, each in its own element, not coloured; an empty last cell', () => {
    renderTable();
    const [a, b, c, last] = cells(row('vs optimal'));
    expect(cells(row('vs optimal'))).toHaveLength(3 + 1);
    expect([a, b, c].map((cell) => [within(cell).getAllByText(/./).map((el) => el.textContent)])).toEqual([
      [['+$0.42', '+3.37%']],
      [['-$4.50', '-36.06%']],
      [['+$1.82', '+14.58%']],
    ]);
    [a, b, c].forEach((cell) => expect(cell.getAttribute('style')).toBeNull());
    expect(last).toHaveAttribute('colspan', '5');
    expect(last).toBeEmptyDOMElement();
  });

  it('vs cheapest store: the same form; zero for the cheapest store and for the incomplete one (D-14)', () => {
    renderTable();
    const [a, b, c, last] = cells(row('vs cheapest store'));
    expect([a, b, c].map((cell) => within(cell).getAllByText(/./).map((el) => el.textContent))).toEqual([
      ['$0.00', '0.00%'],
      ['$0.00', '0.00%'],
      ['+$1.40', '+10.85%'],
    ]);
    expect(last).toHaveAttribute('colspan', '5');
    expect(last).toBeEmptyDOMElement();
  });

  it('a store with no StoreTotal: the unavailable cell in Total cost, a lone dash in the comparison rows', () => {
    const data = mixedResponse();
    const storeTotals = data.result.storeTotals.filter((t) => t.storeId !== 's-c');
    renderTable({ ...data, result: { ...data.result, storeTotals } });
    expect(cells(row('Total cost'))[2]).toHaveAccessibleName('not sold here');
    expect(cells(row('vs optimal'))[2].textContent).toBe('—');
    expect(cells(row('vs cheapest store'))[2].textContent).toBe('—');
  });

  it('a single complete store is the lowest; with no complete store no total is coloured', () => {
    const lines = [
      { key: 'm', label: 'Milk', quantity: 1, productId: 'p' },
      { key: 'e', label: 'Eggs', quantity: 1, productId: 'q' },
    ];
    const { unmount } = renderTable(respond(lines, [STORE_A, STORE_B], { p: { 's-a': 3, 's-b': 2 }, q: { 's-a': 4 } }));
    expect(cells(row('Total cost'))[0].textContent).toBe('$7.00 (lowest price)');
    expect(cells(row('Total cost'))[0]).toHaveStyle(LOWEST);
    unmount();

    renderTable(respond(lines, [STORE_A, STORE_B], { p: { 's-a': 3 }, q: { 's-b': 4 } }));
    const totals = cells(row('Total cost')).slice(0, 2);
    expect(totals.map((cell) => cell.textContent)).toEqual(['$3.00 missing 1: Eggs', '$4.00 missing 1: Milk']);
    totals.forEach((cell) => expect(cell.getAttribute('style')).toBeNull());
  });
});

describe('ComparisonTable: no complete store (D-244)', () => {
  it('the footer still shows the figures of the stores that exist: average, high, optimal, savings, %', () => {
    // A sells only milk (3.00), B only eggs (4.00): no store is complete. The summary card shows a
    // dash there (D-241); the matrix keeps the data (D-244, the product owner's decision).
    const lines = [
      { key: 'm', label: 'Milk', quantity: 1, productId: 'p' },
      { key: 'e', label: 'Eggs', quantity: 1, productId: 'q' },
    ];
    renderTable(respond(lines, [STORE_A, STORE_B], { p: { 's-a': 3 }, q: { 's-b': 4 } }));
    expect(texts(row('Total cost')).slice(2)).toEqual(['$3.50', '$7.00', '$7.00', '-$3.50', '-100.00%']);
    expect(texts(row('vs optimal')).slice(0, 2)).toEqual(['-$4.00 -57.14%', '-$3.00 -42.86%']);
    expect(cells(row('Total cost')).filter((cell) => cell.textContent === '—')).toHaveLength(0);
  });
});

describe('ComparisonTable: empty data', () => {
  it('no items: the header row and the three footer rows, still rendered', () => {
    renderTable(respond([], [STORE_A, STORE_B], {}));
    expect(allRows().map(rowHeaderTextOrHeader)).toEqual(['(header)', 'Total cost', 'vs optimal', 'vs cheapest store']);
    expect(within(table()).getAllByRole('columnheader')).toHaveLength(1 + 2 + 5);
  });

  it('no stores: no store columns', () => {
    renderTable(respond([{ key: 'k', label: 'Milk', quantity: 1, productId: 'p' }], [], {}));
    expect(within(table()).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Item', 'Average', 'High', 'Low', 'Savings', '%']);
    expect(texts(row('Milk'))).toEqual(['—', '—', '—', '—', '—']);
  });
});

describe('ComparisonTable: the golden dataset (TECH_SPEC 9)', () => {
  it('16 item rows; every store total; Sunrise Market cheapest and lowest; the spreadsheet summary', () => {
    renderTable(respond(GOLDEN_LINES, GOLDEN_STORES, GOLDEN_PRICES));
    expect(allRows()).toHaveLength(1 + 16 + 3);
    const headers = within(table()).getAllByRole('columnheader');
    const cheapest = headers.filter((h) => h.textContent?.includes('Cheapest'));
    expect(cheapest).toHaveLength(1);
    expect(cheapest[0]).toHaveTextContent('Sunrise Market Downtown');
    const totals = cells(row('Total cost'));
    expect(totals.slice(0, 8).map((cell) => cell.textContent?.replace(/ \((lowest|highest) price\)$/, ''))).toEqual(
      GOLDEN_EXPECTED.storeTotals.map((total) => formatMoney(total)),
    );
    expect(totals[7].textContent).toBe('$134.61 (lowest price)');
    expect(totals[3].textContent).toBe('$154.51 (highest price)');
    expect(totals.slice(8).map((cell) => cell.textContent)).toEqual(['$144.09', '$182.79', '$115.56', '$28.53', '19.80%']);
  });
});

describe('ComparisonTable: the scroll container', () => {
  it('the table scrolls inside a focusable region named "Price matrix" (D-242)', () => {
    renderTable();
    const region = screen.getByRole('region', { name: 'Price matrix' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(within(region).getByRole('table', { name: CAPTION })).toBeInTheDocument();
  });
});

/** The row header's text, or "(header)" for the column header row. */
function rowHeaderTextOrHeader(r: HTMLElement): string {
  return within(r).queryByRole('rowheader')?.textContent ?? '(header)';
}

/**
 * The table with the page's selection logic (src/pages/ComparisonPage.tsx): clicking a row selects
 * it, clicking the selected row again clears the selection. `calls` records every onSelectRow call.
 */
function SelectingTable({ data, calls }: { data: ComparisonResponse; calls: ComparisonRow[] }) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  return (
    <ComparisonTable
      data={data}
      selectedKey={selectedKey}
      onSelectRow={(picked) => {
        calls.push(picked);
        setSelectedKey(picked.key === selectedKey ? null : picked.key);
      }}
    />
  );
}

const historyButton = (label: string) => screen.getByRole('button', { name: `Price history for ${label}` });
/** aria-expanded of every price history button, in row order. */
const expandedStates = () => within(table()).getAllByRole('button').map((b) => b.getAttribute('aria-expanded'));

describe('ComparisonTable: opening a price history with the mouse', () => {
  it('clicking an item calls onSelectRow once, with that entry of data.result.rows', async () => {
    const data = mixedResponse();
    const onSelectRow = jest.fn();
    render(<ComparisonTable data={data} selectedKey={null} onSelectRow={onSelectRow} />);
    await userEvent.click(historyButton('Eggs'));
    expect(onSelectRow).toHaveBeenCalledTimes(1);
    expect(onSelectRow.mock.calls[0][0]).toBe(data.result.rows[1]); // the same object, not a copy
    await userEvent.click(historyButton('Milk "organic"'));
    expect(onSelectRow).toHaveBeenCalledTimes(2);
    expect(onSelectRow.mock.calls[1][0]).toBe(data.result.rows[0]);
  });

  it('clicking the label text inside the button is the same click', async () => {
    const data = mixedResponse();
    const onSelectRow = jest.fn();
    render(<ComparisonTable data={data} selectedKey={null} onSelectRow={onSelectRow} />);
    await userEvent.click(within(historyButton('Bread')).getByText('Bread'));
    expect(onSelectRow).toHaveBeenCalledTimes(1);
    expect(onSelectRow.mock.calls[0][0]).toBe(data.result.rows[2]);
  });

  it('clicking anything else (a price, a quantity, an unmatched label, a total) selects nothing', async () => {
    const onSelectRow = jest.fn();
    render(<ComparisonTable data={mixedResponse()} selectedKey={null} onSelectRow={onSelectRow} />);
    await userEvent.click(cells(row('Milk'))[1]);
    await userEvent.click(within(row('Milk')).getByText('×2'));
    await userEvent.click(within(row('Pasta sauce')).getByText('Pasta sauce'));
    await userEvent.click(cells(row('Total cost'))[0]);
    expect(onSelectRow).not.toHaveBeenCalled();
  });

  it('the selected row is marked (aria-expanded) and the mark moves and clears with the selection', async () => {
    const calls: ComparisonRow[] = [];
    render(<SelectingTable data={mixedResponse()} calls={calls} />);
    expect(expandedStates()).toEqual(['false', 'false', 'false']);
    await userEvent.click(historyButton('Eggs'));
    expect(expandedStates()).toEqual(['false', 'true', 'false']);
    await userEvent.click(historyButton('Milk "organic"'));
    expect(expandedStates()).toEqual(['true', 'false', 'false']);
    // The selected row again: onSelectRow is still called; the page's logic clears the selection.
    await userEvent.click(historyButton('Milk "organic"'));
    expect(expandedStates()).toEqual(['false', 'false', 'false']);
    expect(calls.map((c) => c.key)).toEqual(['k-eggs', 'k-milk', 'k-milk']);
  });

  it('aria-expanded follows selectedKey when the parent changes it (the table keeps no selection)', () => {
    const data = mixedResponse();
    const { rerender } = render(<ComparisonTable data={data} selectedKey={null} onSelectRow={jest.fn()} />);
    expect(expandedStates()).toEqual(['false', 'false', 'false']);
    rerender(<ComparisonTable data={data} selectedKey="k-bread" onSelectRow={jest.fn()} />);
    expect(expandedStates()).toEqual(['false', 'false', 'true']);
    rerender(<ComparisonTable data={data} selectedKey="k-sauce" onSelectRow={jest.fn()} />); // unmatched: no button
    expect(expandedStates()).toEqual(['false', 'false', 'false']);
    rerender(<ComparisonTable data={data} selectedKey={null} onSelectRow={jest.fn()} />);
    expect(expandedStates()).toEqual(['false', 'false', 'false']);
  });
});

describe('ComparisonTable: opening a price history with the keyboard', () => {
  it('Tab reaches the matrix, then each matched item in order; the unmatched item is skipped', async () => {
    const user = userEvent.setup();
    render(<ComparisonTable data={mixedResponse()} selectedKey={null} onSelectRow={jest.fn()} />);
    await user.tab();
    expect(screen.getByRole('region', { name: 'Price matrix' })).toHaveFocus(); // to scroll it (D-242)
    await user.tab();
    expect(historyButton('Milk "organic"')).toHaveFocus();
    await user.tab();
    expect(historyButton('Eggs')).toHaveFocus();
    await user.tab();
    expect(historyButton('Bread')).toHaveFocus();
    await user.tab(); // Pasta sauce has no button: focus leaves the table
    expect(document.body).toHaveFocus();
  });

  it('Enter on a focused item calls onSelectRow once with its row', async () => {
    const user = userEvent.setup();
    const data = mixedResponse();
    const onSelectRow = jest.fn();
    render(<ComparisonTable data={data} selectedKey={null} onSelectRow={onSelectRow} />);
    await user.tab();
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onSelectRow).toHaveBeenCalledTimes(1);
    expect(onSelectRow.mock.calls[0][0]).toBe(data.result.rows[0]);
  });

  it('Space on a focused item calls onSelectRow once with its row', async () => {
    const user = userEvent.setup();
    const data = mixedResponse();
    const onSelectRow = jest.fn();
    render(<ComparisonTable data={data} selectedKey={null} onSelectRow={onSelectRow} />);
    await user.tab();
    await user.tab();
    await user.tab(); // Eggs
    await user.keyboard(' ');
    expect(onSelectRow).toHaveBeenCalledTimes(1);
    expect(onSelectRow.mock.calls[0][0]).toBe(data.result.rows[1]);
  });

  it('with the page logic: Enter marks the row, Space on another moves the mark, Enter again clears it; focus stays', async () => {
    const user = userEvent.setup();
    const calls: ComparisonRow[] = [];
    render(<SelectingTable data={mixedResponse()} calls={calls} />);
    await user.tab();
    await user.tab(); // Milk
    await user.keyboard('{Enter}');
    expect(expandedStates()).toEqual(['true', 'false', 'false']);
    expect(historyButton('Milk "organic"')).toHaveFocus();
    await user.tab(); // Eggs
    await user.keyboard(' ');
    expect(expandedStates()).toEqual(['false', 'true', 'false']);
    await user.keyboard('{Enter}');
    expect(expandedStates()).toEqual(['false', 'false', 'false']);
    expect(historyButton('Eggs')).toHaveFocus();
    expect(calls.map((c) => c.key)).toEqual(['k-milk', 'k-eggs', 'k-eggs']);
  });

  it('other keys do nothing', async () => {
    const user = userEvent.setup();
    const onSelectRow = jest.fn();
    render(<ComparisonTable data={mixedResponse()} selectedKey={null} onSelectRow={onSelectRow} />);
    await user.tab();
    await user.tab();
    await user.keyboard('a{ArrowDown}{Escape}');
    expect(onSelectRow).not.toHaveBeenCalled();
  });
});

describe('ComparisonTable: accessibility, colour is never the only signal', () => {
  const GREEN = 'rgb(21, 128, 61)'; // #15803d as jsdom reports it

  /** Renders `data` and returns every store cell of the item rows and of the Total cost row. */
  function heatCells(data: ComparisonResponse): HTMLElement[] {
    renderTable(data);
    return allRows()
      .slice(1) // the column header row has no row header
      .filter((r) => !['vs optimal', 'vs cheapest store'].includes(rowHeaderText(r) ?? ''))
      .flatMap((r) => cells(r).slice(0, data.result.storeIds.length));
  }

  it.each([
    ['the mixed data', mixedResponse],
    ['the golden dataset', () => respond(GOLDEN_LINES, GOLDEN_STORES, GOLDEN_PRICES)],
  ])('in %s, every green cell says "(lowest price)" and is bold, and every "(lowest price)" cell is green', (_name, make) => {
    const data = make();
    const list = heatCells(data);
    const green = list.filter((cell) => cell.style.backgroundColor === GREEN);
    const saysLowest = list.filter((cell) => cell.textContent?.endsWith(' (lowest price)'));
    expect(green.length).toBeGreaterThan(0);
    expect(saysLowest).toEqual(green);
    green.forEach((cell) => {
      expect(cell).toHaveAccessibleName(expect.stringMatching(/^\$[\d,]+\.\d\d \(lowest price\)$/));
      expect(cell).toHaveStyle({ fontWeight: 700, color: '#ffffff' });
    });
  });

  it('the highest price of a row says "(highest price)"; a price in between says nothing and is not bold', () => {
    renderTable();
    const [middle, lowest, highest] = cells(row('Milk'));
    expect(lowest).toHaveAccessibleName('$5.98 (lowest price)');
    expect(lowest).toHaveStyle({ fontWeight: 700 });
    expect(highest).toHaveAccessibleName('$7.50 (highest price)');
    expect(highest).toHaveStyle({ fontWeight: 400 });
    expect(middle).toHaveAccessibleName('$6.40');
    expect(middle).toHaveStyle({ fontWeight: 400 });
  });

  it('the Total cost row follows the same rule for the complete stores', () => {
    renderTable();
    const [a, , c] = cells(row('Total cost'));
    expect(a).toHaveAccessibleName('$12.90 (lowest price)');
    expect(a).toHaveStyle({ fontWeight: 700 });
    expect(c).toHaveAccessibleName('$14.30 (highest price)');
  });

  it('a store that does not sell the item is said in words, not only by the grey cell', () => {
    renderTable();
    expect(cells(row('Eggs'))[1]).toHaveAccessibleName('not sold here');
  });

  it('an unmatched row has no button: its label is plain text and it is not in the tab order', async () => {
    const user = userEvent.setup();
    renderTable();
    const sauce = row('Pasta sauce');
    expect(within(sauce).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pasta sauce/ })).not.toBeInTheDocument();
    expect(within(sauce).getByRole('rowheader')).toHaveTextContent('Pasta sauce×1.5 no product match');
    for (let i = 0; i < 5; i += 1) await user.tab();
    expect(sauce.contains(document.activeElement)).toBe(false);
  });

  it('each button\'s name contains its visible label (label in name), whatever the selection', () => {
    const data = mixedResponse();
    const { rerender } = render(<ComparisonTable data={data} selectedKey={null} onSelectRow={jest.fn()} />);
    const names = () => within(table()).getAllByRole('button').map((b) => [b.getAttribute('aria-label'), b.textContent]);
    expect(names()).toEqual([
      ['Price history for Milk "organic"', 'Milk "organic"'],
      ['Price history for Eggs', 'Eggs'],
      ['Price history for Bread', 'Bread'],
    ]);
    rerender(<ComparisonTable data={data} selectedKey="k-eggs" onSelectRow={jest.fn()} />);
    // The state is aria-expanded, not a change of name.
    expect(historyButton('Eggs')).toHaveAttribute('aria-expanded', 'true');
  });

  it('the chevron that marks the open row is decorative (hidden), so the state is not told twice', () => {
    renderTable(mixedResponse(), 'k-eggs');
    within(table())
      .getAllByRole('button')
      .forEach((button) => button.querySelectorAll('svg').forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true')));
  });
});
