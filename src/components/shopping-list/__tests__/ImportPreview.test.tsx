import { render, screen, within } from '@testing-library/react';
import ImportPreview from '../ImportPreview';
import type { ParsedItem } from '../../../models';

/**
 * TECH_SPEC 7.3.4, decision D-276. Found by role, accessible name and text only. React warnings fail the
 * test that caused them.
 */

const UNAVAILABLE = 'Preview unavailable. You can still upload; the server reads the list itself.';
const NOTHING = 'Nothing to import yet.';
const CAPTION = 'Preview of the items that will be added';

let consoleError: jest.SpyInstance;
beforeEach(() => {
  consoleError = jest.spyOn(console, 'error');
});
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
});

/** `count` items named "Item 1", "Item 2", ... */
const many = (count: number): ParsedItem[] =>
  Array.from({ length: count }, (_, index) => ({ name: `Item ${index + 1}`, quantity: 1, unit: 'each' }));

const table = () => screen.getByRole('table', { name: CAPTION });
/** Every row but the header row. */
const bodyRows = () => within(table()).getAllByRole('row').slice(1);
/** The text of each cell of a row, left to right. */
const cells = (row: HTMLElement) => within(row).getAllByRole('cell').map((cell) => cell.textContent);

describe('ImportPreview: no items', () => {
  it('null (the preview could not be computed): the single text, and no table', () => {
    render(<ImportPreview items={null} />);
    expect(screen.getByText(UNAVAILABLE)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText(/found/)).not.toBeInTheDocument();
  });

  it('an empty array: "Nothing to import yet.", and no table', () => {
    render(<ImportPreview items={[]} />);
    expect(screen.getByText(NOTHING)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText(/found/)).not.toBeInTheDocument();
    expect(screen.queryByText(UNAVAILABLE)).not.toBeInTheDocument();
  });

  it('null and empty are told apart: neither shows the other message', () => {
    render(<ImportPreview items={null} />);
    expect(screen.queryByText(NOTHING)).not.toBeInTheDocument();
  });
});

describe('ImportPreview: a few items', () => {
  const three: ParsedItem[] = [
    { name: 'Milk', quantity: 2, unit: 'l' },
    { name: 'Bread', quantity: 1, unit: 'each', note: 'whole wheat' },
    { name: 'Apples', quantity: 1.5, unit: 'kg' },
  ];

  it('says how many were found', () => {
    render(<ImportPreview items={three} />);
    expect(screen.getByText('3 items found')).toBeInTheDocument();
  });

  it('one item: "1 item found" (singular)', () => {
    render(<ImportPreview items={[three[0]]} />);
    expect(screen.getByText('1 item found')).toBeInTheDocument();
  });

  it('shows a table named by its caption, with the headers Item, Qty, Unit, Note', () => {
    render(<ImportPreview items={three} />);
    expect(within(table()).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Item', 'Qty', 'Unit', 'Note']);
  });

  it('has one header row and one row per item, in input order (not sorted)', () => {
    render(<ImportPreview items={three} />);
    expect(within(table()).getAllByRole('row')).toHaveLength(4);
    expect(bodyRows().map((row) => cells(row)[0])).toEqual(['Milk', 'Bread', 'Apples']);
  });

  it('each row has exactly four cells: name, quantity, unit, note (the name is a cell, not a row header)', () => {
    render(<ImportPreview items={three} />);
    expect(bodyRows().map(cells)).toEqual([
      ['Milk', '2', 'l', ''],
      ['Bread', '1', 'each', 'whole wheat'],
      ['Apples', '1.5', 'kg', ''],
    ]);
    expect(within(table()).queryAllByRole('rowheader')).toHaveLength(0);
  });

  it('shows no "more not shown" text', () => {
    render(<ImportPreview items={three} />);
    expect(screen.queryByText(/more not shown/)).not.toBeInTheDocument();
  });

  it('does not modify the array it receives (a frozen array works)', () => {
    const frozen = Object.freeze(three.map((item) => Object.freeze({ ...item })));
    render(<ImportPreview items={frozen as ParsedItem[]} />);
    expect(bodyRows()).toHaveLength(3);
  });

  it('two identical lines give two rows, without a React warning', () => {
    render(<ImportPreview items={[three[0], { ...three[0] }]} />);
    expect(bodyRows().map((row) => cells(row)[0])).toEqual(['Milk', 'Milk']);
  });

  it('shows the new items when it receives new ones', () => {
    const { rerender } = render(<ImportPreview items={three} />);
    rerender(<ImportPreview items={[{ name: 'Rice', quantity: 5, unit: 'kg' }]} />);
    expect(screen.getByText('1 item found')).toBeInTheDocument();
    expect(bodyRows().map(cells)).toEqual([['Rice', '5', 'kg', '']]);
  });
});

describe('ImportPreview: notes', () => {
  it('spec example: "Flour", 0.333333 kg, note "plain" gives the cells Flour, 0.333, kg, plain', () => {
    render(<ImportPreview items={[{ name: 'Flour', quantity: 0.333333, unit: 'kg', note: 'plain' }]} />);
    expect(cells(bodyRows()[0])).toEqual(['Flour', '0.333', 'kg', 'plain']);
  });

  it('spec example: no note gives an empty fourth cell ("Chicken breast", 1.5 lb)', () => {
    render(<ImportPreview items={[{ name: 'Chicken breast', quantity: 1.5, unit: 'lb' }]} />);
    const row = bodyRows()[0];
    expect(cells(row)).toEqual(['Chicken breast', '1.5', 'lb', '']);
    expect(within(row).getAllByRole('cell')[3]).toBeEmptyDOMElement();
  });

  it('a note with spaces and punctuation is shown as given', () => {
    render(<ImportPreview items={[{ name: 'Cheese', quantity: 1, unit: 'each', note: 'aged 12 months, not grated' }]} />);
    expect(screen.getByRole('cell', { name: 'aged 12 months, not grated' })).toBeInTheDocument();
  });

  it('only the item with a note has text in the Note column', () => {
    render(
      <ImportPreview
        items={[
          { name: 'Milk', quantity: 1, unit: 'gal' },
          { name: 'Eggs', quantity: 12, unit: 'each', note: 'free range' },
          { name: 'Butter', quantity: 1, unit: 'lb' },
        ]}
      />,
    );
    expect(bodyRows().map((row) => cells(row)[3])).toEqual(['', 'free range', '']);
  });
});

describe('ImportPreview: fractional quantities (three decimals at most, no trailing zeros)', () => {
  it.each([
    [0.333333, '0.333'],
    [1.5, '1.5'],
    [0.25, '0.25'],
    [2.0004, '2'],
    [1.2346, '1.235'],
    [1 / 3, '0.333'],
    [2 / 3, '0.667'],
    [0.1 + 0.2, '0.3'],
    [1234.5678, '1234.568'], // no thousands separator (not the comparison view's formatQuantity)
    [2, '2'],
  ])('%p is shown as %p', (quantity, shown) => {
    render(<ImportPreview items={[{ name: 'Thing', quantity, unit: 'kg' }]} />);
    expect(cells(bodyRows()[0])[1]).toBe(shown);
  });
});

describe('ImportPreview: at most 100 rows', () => {
  it('exactly 100 items: 100 rows, the last one included, and no "more not shown" text', () => {
    render(<ImportPreview items={many(100)} />);
    expect(screen.getByText('100 items found')).toBeInTheDocument();
    expect(within(table()).getAllByRole('row')).toHaveLength(101);
    expect(screen.getByRole('cell', { name: 'Item 100' })).toBeInTheDocument();
    expect(screen.queryByText(/more not shown/)).not.toBeInTheDocument();
  });

  it('101 items: 100 rows, the 101st left out, and "...and 1 more not shown."', () => {
    render(<ImportPreview items={many(101)} />);
    expect(screen.getByText('101 items found')).toBeInTheDocument();
    expect(within(table()).getAllByRole('row')).toHaveLength(101);
    expect(screen.getByRole('cell', { name: 'Item 100' })).toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'Item 101' })).not.toBeInTheDocument();
    expect(screen.getByText('...and 1 more not shown.')).toBeInTheDocument();
  });

  it('130 items (spec example): "130 items found", 100 rows, "...and 30 more not shown."', () => {
    render(<ImportPreview items={many(130)} />);
    expect(screen.getByText('130 items found')).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(100);
    expect(screen.getByText('...and 30 more not shown.')).toBeInTheDocument();
  });

  it('the rows shown are the first 100, in order', () => {
    render(<ImportPreview items={many(150)} />);
    const names = bodyRows().map((row) => cells(row)[0]);
    expect(names[0]).toBe('Item 1');
    expect(names[99]).toBe('Item 100');
    expect(new Set(names).size).toBe(100);
  });

  it('the overflow note uses three plain dots, not an ellipsis character', () => {
    render(<ImportPreview items={many(102)} />);
    const note = screen.getByText(/more not shown/);
    expect(note.textContent).toBe('...and 2 more not shown.');
    expect(note.textContent).not.toContain('\u2026');
  });

  it('99 items: no overflow note', () => {
    render(<ImportPreview items={many(99)} />);
    expect(bodyRows()).toHaveLength(99);
    expect(screen.queryByText(/more not shown/)).not.toBeInTheDocument();
  });
});

describe('ImportPreview: for screen readers and the keyboard (D-276)', () => {
  it('the count is announced: the summary is a status (polite live region)', () => {
    render(<ImportPreview items={many(4)} />);
    expect(screen.getByRole('status')).toHaveTextContent(/^4 items found$/);
  });

  it('the two messages are in the same status', () => {
    const { rerender } = render(<ImportPreview items={null} />);
    expect(screen.getByRole('status')).toHaveTextContent(UNAVAILABLE);
    rerender(<ImportPreview items={[]} />);
    expect(screen.getByRole('status')).toHaveTextContent(NOTHING);
  });

  it('the status is the same element in every state, so that each change is announced', () => {
    const { rerender } = render(<ImportPreview items={[]} />);
    const status = screen.getByRole('status');
    rerender(<ImportPreview items={many(3)} />);
    expect(screen.getByRole('status')).toBe(status);
    rerender(<ImportPreview items={null} />);
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent(UNAVAILABLE);
  });

  it('the table is not inside the live region (it is never read out as a whole)', () => {
    render(<ImportPreview items={many(3)} />);
    expect(screen.getByRole('status')).not.toContainElement(table());
  });

  it('the table scrolls inside a focusable region named "Import preview"', () => {
    render(<ImportPreview items={many(3)} />);
    const region = screen.getByRole('region', { name: 'Import preview' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toContainElement(table());
  });

  it('no region when there is nothing to show', () => {
    render(<ImportPreview items={[]} />);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});
