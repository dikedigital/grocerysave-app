import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { render, screen, within } from '@testing-library/react';
import DealsList from '../DealsList';
import type { DealView } from '../../../models';

/**
 * TECH_SPEC 7.3.6, decision D-259. Everything is found by role, accessible name and text.
 * React warnings (a duplicate key, for example) fail the test that caused them.
 */

const CAPTION = 'Current deals, sorted by price drop';
const COLUMNS = ['Product', 'Store', 'Was', 'Now', 'Drop', 'Since'];

let consoleError: jest.SpyInstance;
beforeEach(() => {
  consoleError = jest.spyOn(console, 'error');
});
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
});

let counter = 0;
/** A deal; every field can be overridden. Ids are unique unless given. */
function deal(changes: Partial<DealView> = {}): DealView {
  counter += 1;
  return {
    storeId: `store-${counter}`,
    productId: `product-${counter}`,
    date: '2026-11-09',
    oldPrice: 5,
    newPrice: 4,
    dropPct: 20,
    onSale: false,
    productName: `Product ${counter}`,
    storeName: `Store ${counter}`,
    ...changes,
  };
}

const table = () => screen.getByRole('table', { name: CAPTION });
/** The body rows (every row but the header row). */
const bodyRows = () => within(table()).getAllByRole('row').slice(1);
/** The product names in the order shown. */
const shownProducts = () => within(table()).queryAllByRole('rowheader').map((header) => header.textContent?.replace('ON SALE', '').trim());
/** The accessible names of a row's cells, left to right (the row header is not a cell). */
const cellNames = (row: HTMLElement) => within(row).getAllByRole('cell').map((cell) => cell.textContent);

describe('DealsList: the table', () => {
  it('is a table named by its caption, with the six column headers in order', () => {
    render(<DealsList deals={[deal()]} />);
    expect(table()).toBeInTheDocument();
    expect(within(table()).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(COLUMNS);
  });

  it('scrolls inside a focusable region named "Deals table" (D-270)', () => {
    render(<DealsList deals={[deal()]} />);
    const region = screen.getByRole('region', { name: 'Deals table' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toContainElement(table());
  });
});

describe('DealsList: the hint for phones held upright (D-275)', () => {
  // Shown only by a CSS media query (portrait, below 768 px), which jsdom does not apply: the browser check
  // (MANUAL_TESTING M59.2) shows when it is visible. Here: its text, hidden from assistive technology, and
  // placed outside the scrolling frame so that it does not scroll away with the table.
  const HINT = 'Turn your phone sideways, or scroll the table, to see every column.';

  it('is there once, with its exact text', () => {
    render(<DealsList deals={[deal()]} />);
    expect(screen.getAllByText(HINT)).toHaveLength(1);
  });

  it('is hidden from assistive technology', () => {
    render(<DealsList deals={[deal()]} />);
    expect(screen.getByText(HINT)).toHaveAttribute('aria-hidden', 'true');
  });

  it('is outside the scrolling frame and the table', () => {
    render(<DealsList deals={[deal()]} />);
    expect(screen.getByRole('region', { name: 'Deals table' })).not.toContainElement(screen.getByText(HINT));
  });
});

describe('DealsList: no deals', () => {
  it('still shows the table, with its caption and the header row only', () => {
    render(<DealsList deals={[]} />);
    expect(table()).toBeInTheDocument();
    expect(within(table()).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(COLUMNS);
    expect(within(table()).getAllByRole('row')).toHaveLength(1);
    expect(within(table()).queryAllByRole('rowheader')).toHaveLength(0);
    expect(within(table()).queryAllByRole('cell')).toHaveLength(0);
  });
});

describe('DealsList: one deal', () => {
  // A real deal of the demo data (GET /api/deals after `npm run db:reset`), with its unrounded drop.
  const milk = deal({
    productName: 'Whole Milk 1 gal',
    storeName: 'Sunrise Market Harbor View',
    oldPrice: 4.69,
    newPrice: 4.01,
    dropPct: 14.498933901918976,
    onSale: true,
    date: '2026-11-09',
  });

  it('has one body row, whose header is the product name', () => {
    render(<DealsList deals={[milk]} />);
    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByRole('rowheader', { name: 'Whole Milk 1 gal' })).toBeInTheDocument();
  });

  it('shows the store, "Was" and "Now" prices, the drop and the date, in that order', () => {
    render(<DealsList deals={[milk]} />);
    expect(cellNames(bodyRows()[0])).toEqual([
      'Sunrise Market Harbor View',
      'Was $4.69',
      'Now $4.01',
      'Down 14.50%',
      'Nov 9, 2026',
    ]);
  });

  it('each cell is found by its accessible name', () => {
    render(<DealsList deals={[milk]} />);
    for (const name of ['Sunrise Market Harbor View', 'Was $4.69', 'Now $4.01', 'Down 14.50%', 'Nov 9, 2026']) {
      expect(screen.getByRole('cell', { name })).toBeInTheDocument();
    }
  });
});

describe('DealsList: the sale badge', () => {
  it('a deal on sale has "ON SALE" inside its row header; the header is still named by the product alone (D-259)', () => {
    render(<DealsList deals={[deal({ productName: 'Cola', onSale: true })]} />);
    const header = screen.getByRole('rowheader', { name: 'Cola' });
    expect(within(header).getByText('ON SALE')).toBeInTheDocument();
    expect(header).toHaveAccessibleName('Cola');
    expect(header).toHaveAccessibleDescription('ON SALE');
  });

  it('a deal not on sale has no "ON SALE" text anywhere in its row, and no description', () => {
    render(<DealsList deals={[deal({ productName: 'Bananas', onSale: false })]} />);
    const row = bodyRows()[0];
    expect(within(row).queryByText(/on sale/i)).not.toBeInTheDocument();
    expect(row.textContent).not.toMatch(/on sale/i);
    expect(screen.getByRole('rowheader', { name: 'Bananas' })).toHaveAccessibleDescription('');
  });

  it('with one deal on sale and one not, only the first row has the badge', () => {
    render(
      <DealsList
        deals={[
          deal({ productName: 'Cola', onSale: true, dropPct: 30 }),
          deal({ productName: 'Bananas', onSale: false, dropPct: 10 }),
        ]}
      />,
    );
    const [colaRow, bananaRow] = bodyRows();
    expect(within(colaRow).getByRole('rowheader', { name: 'Cola' })).toBeInTheDocument();
    expect(within(colaRow).getByText('ON SALE')).toBeInTheDocument();
    expect(within(bananaRow).getByRole('rowheader', { name: 'Bananas' })).toBeInTheDocument();
    expect(bananaRow.textContent).not.toMatch(/on sale/i);
    expect(screen.getAllByText('ON SALE')).toHaveLength(1);
  });

  it('the badge is not part of any cell (it belongs to the product)', () => {
    render(<DealsList deals={[deal({ onSale: true })]} />);
    for (const cell of within(bodyRows()[0]).getAllByRole('cell')) expect(cell.textContent).not.toMatch(/on sale/i);
  });
});

describe('DealsList: the order of the rows', () => {
  it('several deals given largest drop first are shown in the order given', () => {
    // The demo user's nine deals, in the order GET /api/deals sends them.
    const given = [
      deal({ productName: 'Chicken Breast 2 lb', dropPct: 20.539599651871193, onSale: true }),
      deal({ productName: 'Butter 1 lb', dropPct: 18.580375782881003, onSale: true }),
      deal({ productName: 'Salmon Fillet 1 lb', dropPct: 16.754478398314014, onSale: true }),
      deal({ productName: 'Large Eggs dozen', dropPct: 15.280135823429541, onSale: true }),
      deal({ productName: 'Toilet Paper 12 rolls', dropPct: 15.157292659675882, onSale: true }),
      deal({ productName: 'Whole Milk 1 gal', dropPct: 14.498933901918976, onSale: true }),
      deal({ productName: 'Cheddar Cheese 1 lb', dropPct: 13.993541442411194 }),
      deal({ productName: 'Pasta Sauce 24 oz', dropPct: 13.827655310621243 }),
      deal({ productName: 'Bananas 1 lb', dropPct: 13.81692573402418 }),
    ];
    render(<DealsList deals={given} />);
    expect(bodyRows()).toHaveLength(9);
    expect(shownProducts()).toEqual(given.map((entry) => entry.productName));
    expect(screen.getAllByText('ON SALE')).toHaveLength(6);
  });

  it('deals given in another order are shown largest drop first', () => {
    render(
      <DealsList
        deals={[
          deal({ productName: 'Small', dropPct: 5 }),
          deal({ productName: 'Largest', dropPct: 40 }),
          deal({ productName: 'Middle', dropPct: 12.5 }),
          deal({ productName: 'Large', dropPct: 25 }),
        ]}
      />,
    );
    expect(shownProducts()).toEqual(['Largest', 'Large', 'Middle', 'Small']);
  });

  it('deals with the same drop keep the order given (not alphabetical)', () => {
    render(
      <DealsList
        deals={[
          deal({ productName: 'Zucchini', dropPct: 10 }),
          deal({ productName: 'Top', dropPct: 30 }),
          deal({ productName: 'Apples', dropPct: 10 }),
          deal({ productName: 'Milk', dropPct: 10 }),
        ]}
      />,
    );
    expect(shownProducts()).toEqual(['Top', 'Zucchini', 'Apples', 'Milk']);
  });

  it('compares drops as numbers: 100 before 19.8 before 9.5', () => {
    render(
      <DealsList
        deals={[
          deal({ productName: 'Nine and a half', dropPct: 9.5 }),
          deal({ productName: 'Hundred', dropPct: 100 }),
          deal({ productName: 'Nineteen point eight', dropPct: 19.8 }),
        ]}
      />,
    );
    expect(shownProducts()).toEqual(['Hundred', 'Nineteen point eight', 'Nine and a half']);
  });

  it('sorts by the percentage, not by the money saved', () => {
    render(
      <DealsList
        deals={[
          // $10 off $100 is 10 %; $1 off $2 is 50 %.
          deal({ productName: 'Big saving, small drop', oldPrice: 100, newPrice: 90, dropPct: 10 }),
          deal({ productName: 'Small saving, big drop', oldPrice: 2, newPrice: 1, dropPct: 50 }),
        ]}
      />,
    );
    expect(shownProducts()).toEqual(['Small saving, big drop', 'Big saving, small drop']);
  });

  it('does not reorder or modify the array it receives (a frozen array works)', () => {
    const given = [deal({ productName: 'B', dropPct: 1 }), deal({ productName: 'A', dropPct: 2 })];
    const snapshot = JSON.stringify(given);
    const frozen = Object.freeze(given.map((entry) => Object.freeze({ ...entry })));
    render(<DealsList deals={frozen as DealView[]} />);
    expect(shownProducts()).toEqual(['A', 'B']);
    render(<DealsList deals={given} />);
    expect(JSON.stringify(given)).toBe(snapshot);
  });

  it('shows new deals when it receives a new array', () => {
    const { rerender } = render(<DealsList deals={[deal({ productName: 'Old', dropPct: 5 })]} />);
    rerender(<DealsList deals={[deal({ productName: 'Low', dropPct: 5 }), deal({ productName: 'High', dropPct: 50 })]} />);
    expect(shownProducts()).toEqual(['High', 'Low']);
  });

  it('two identical deals give two rows without a React warning', () => {
    const same = deal({ productName: 'Twice' });
    render(<DealsList deals={[same, { ...same }]} />);
    expect(screen.getAllByRole('rowheader', { name: 'Twice' })).toHaveLength(2);
  });
});

describe('DealsList: the formats', () => {
  it.each([
    [5, 3, 'Was $5.00', 'Now $3.00'],
    [1234.5, 999.99, 'Was $1,234.50', 'Now $999.99'],
    [1.005, 0.5, 'Was $1.01', 'Now $0.50'],
    [12000, 10500.1, 'Was $12,000.00', 'Now $10,500.10'],
  ])('prices %p and %p: %p, %p (US dollars, thousands separator, two decimals)', (oldPrice, newPrice, was, now) => {
    render(<DealsList deals={[deal({ oldPrice, newPrice })]} />);
    expect(screen.getByRole('cell', { name: was })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: now })).toBeInTheDocument();
  });

  it.each([
    [19.8, 'Down 19.80%'],
    [14.498933901918976, 'Down 14.50%'],
    [33.33333, 'Down 33.33%'],
    [2.675, 'Down 2.68%'],
    [100, 'Down 100.00%'],
    [0.004, 'Down 0.00%'],
  ])('drop %p: %p (two decimals, a percent sign)', (dropPct, name) => {
    render(<DealsList deals={[deal({ dropPct })]} />);
    expect(screen.getByRole('cell', { name })).toBeInTheDocument();
  });

  it.each([
    ['2026-01-05', 'Jan 5, 2026'],
    ['2026-11-09', 'Nov 9, 2026'],
    ['2026-12-31', 'Dec 31, 2026'],
    ['2024-02-29', 'Feb 29, 2024'],
  ])('feed date %p: %p', (date, shown) => {
    render(<DealsList deals={[deal({ date })]} />);
    expect(screen.getByRole('cell', { name: shown })).toBeInTheDocument();
  });

  it('the "Was ", "Now " and "Down " prefixes are part of the cell text, not only of a label', () => {
    render(<DealsList deals={[deal({ oldPrice: 5, newPrice: 3, dropPct: 40 })]} />);
    const [, was, now, drop] = within(bodyRows()[0]).getAllByRole('cell');
    expect(was.textContent).toBe('Was $5.00');
    expect(now.textContent).toBe('Now $3.00');
    expect(drop.textContent).toBe('Down 40.00%');
    for (const cell of [was, now, drop]) expect(cell).not.toHaveAttribute('aria-label');
  });
});

/**
 * A feed date is a calendar date: the same day in every time zone. On this machine (UTC) the classic
 * mistake, `new Date('2026-01-05')`, does not show; west of UTC it is Jan 4. Jest cannot change its own
 * time zone (D-231), so the table is rendered to HTML (react-dom/server) in child processes started with
 * `TZ` set; each reports its offset, so a child that ignored `TZ` fails.
 */
describe('DealsList: the date in other time zones (child processes)', () => {
  const ROOT = path.resolve(__dirname, '../../../..');
  const TSX = path.join(ROOT, 'node_modules', '.bin', 'tsx');
  const COMPONENT = path.join(ROOT, 'src/components/comparison/DealsList.tsx');

  function renderIn(timeZone: string) {
    const script = `
      import { createElement } from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import DealsList from ${JSON.stringify(COMPONENT)};
      const deal = (date) => ({ storeId: date, productId: 'p', date, oldPrice: 5, newPrice: 4, dropPct: 20, onSale: false, productName: 'P ' + date, storeName: 'S' });
      const html = renderToStaticMarkup(createElement(DealsList, { deals: ['2026-01-05', '2026-12-31', '2024-02-29'].map(deal) }));
      console.log(JSON.stringify({ offset: new Date(2026, 0, 5).getTimezoneOffset(), dates: [...html.matchAll(/<td[^>]*>([A-Z][a-z]{2} \\d{1,2}, \\d{4})<\\/td>/g)].map((m) => m[1]) }));`;
    const result = spawnSync(TSX, ['-e', script], { cwd: ROOT, env: { ...process.env, TZ: timeZone }, encoding: 'utf8', timeout: 60000 });
    if (result.status !== 0) throw new Error(`tsx failed in ${timeZone}: ${result.stderr}`);
    return JSON.parse(result.stdout) as { offset: number; dates: string[] };
  }

  it.each([
    ['Pacific/Pago_Pago', 660], // UTC-11: new Date('2026-01-05') would be Jan 4 here
    ['Pacific/Kiritimati', -840], // UTC+14
  ])(
    'in %s the dates keep their calendar day',
    (timeZone, offset) => {
      const out = renderIn(timeZone);
      expect(out.offset).toBe(offset);
      expect(out.dates).toEqual(['Jan 5, 2026', 'Dec 31, 2026', 'Feb 29, 2024']);
    },
    60000,
  );
});
