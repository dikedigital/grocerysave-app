/**
 * StoreCountTable (TECH_SPEC 7.2.6): the best plan for 1, 2, ... stores, side by side. Queries by role,
 * accessible name and text only. Real plans come from the golden optimisation (planData.ts).
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ShoppingPlan, Store } from '../../../models';
import StoreCountTable from '../StoreCountTable';
import { planKey } from '../planKey';
import {
  DOWNTOWN,
  EASTSIDE,
  FRESH,
  MADE_UP_BY_ID,
  PORT_MARLOWE_BY_ID,
  WESTEND,
  goldenWithTravel,
  goldenWithoutTravel,
  plan,
  route,
} from './planData';

interface Props {
  plans: ShoppingPlan[];
  bestPlan?: ShoppingPlan | null;
  selectedKey?: string | null;
  storeById?: Map<string, Store>;
  onSelect?: jest.Mock<void, [ShoppingPlan]>;
}

function renderTable({ plans, bestPlan = null, selectedKey = null, storeById = PORT_MARLOWE_BY_ID, onSelect = jest.fn<void, [ShoppingPlan]>() }: Props) {
  const utils = render(
    <StoreCountTable plans={plans} bestPlan={bestPlan} selectedKey={selectedKey} storeById={storeById} onSelect={onSelect} />
  );
  return { ...utils, onSelect };
}

const table = () => screen.getByRole('table', { name: 'Best plan for each number of stores visited' });
/** Body rows: the rows of the table that have a row header. */
const bodyRows = () => within(table()).getAllByRole('row').filter((row) => within(row).queryByRole('rowheader'));
const rowHeader = (index: number) => within(bodyRows()[index]).getByRole('rowheader');
const cells = (index: number) => within(bodyRows()[index]).getAllByRole('cell').map((cell) => cell.textContent);
const buttons = () => within(table()).getAllByRole('button');

const withTravel = goldenWithTravel();
const withoutTravel = goldenWithoutTravel();

describe('StoreCountTable: region, heading, caption and columns', () => {
  it('is a region named "Plans by number of stores" with the heading "By number of stores" (level 2)', () => {
    renderTable({ plans: withTravel.byStoreCount, bestPlan: withTravel.bestPlan });
    const region = screen.getByRole('region', { name: 'Plans by number of stores' });
    expect(within(region).getByRole('heading', { level: 2 })).toHaveTextContent(/^By number of stores$/);
    expect(within(region).getByRole('table', { name: 'Best plan for each number of stores visited' })).toBeInTheDocument();
  });

  it('has seven column headers with exactly these texts, in order', () => {
    renderTable({ plans: withTravel.byStoreCount });
    expect(within(table()).getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Stores visited',
      'Items',
      'Travel distance',
      'Travel time',
      'Travel cost',
      'Grand total',
      'Show details',
    ]);
  });

  it('with no plans: only the header row, no body rows and no buttons', () => {
    renderTable({ plans: [] });
    expect(within(table()).getAllByRole('row')).toHaveLength(1);
    expect(within(table()).getAllByRole('columnheader')).toHaveLength(7);
    expect(within(table()).queryAllByRole('button')).toHaveLength(0);
  });
});

describe('StoreCountTable: the rows of a real optimisation with travel (golden basket, demo home, 0.35 per km)', () => {
  beforeEach(() => renderTable({ plans: withTravel.byStoreCount, bestPlan: withTravel.bestPlan }));

  it('one row per plan, in the order given, each a row header and six cells', () => {
    expect(bodyRows()).toHaveLength(3);
    bodyRows().forEach((row) => expect(within(row).getAllByRole('cell')).toHaveLength(6));
  });

  it('row headers: the count label, "Best" on the best plan only, then the store labels in route order', () => {
    expect(rowHeader(0)).toHaveTextContent(/^1 store FreshMart Beacon Street$/);
    expect(rowHeader(1)).toHaveTextContent(/^2 stores FreshMart Beacon Street, GreenLeaf Market Old Town$/);
    expect(rowHeader(2)).toHaveTextContent(
      /^3 stores Best GreenLeaf Market Old Town, City Pantry Downtown, Sunrise Market Harbor View$/
    );
  });

  it('cells: items, distance, time, travel cost, grand total (and the button)', () => {
    // 3.55 km is "3.5 km": formatKm is toFixed(1) (7.1.1), and 3.55 is 3.5499999... in binary. The route
    // panel on the same page prints the same distance with formatKm, so both say 3.5 (D-252).
    expect(cells(0)).toEqual(['$135.51', '3.5 km', '5 min', '$1.24', '$136.75', 'Show the 1-store plan']);
    expect(cells(1)).toEqual(['$126.20', '7.1 km', '11 min', '$2.49', '$128.69', 'Show the 2-store plan']);
    expect(cells(2)).toEqual(['$119.36', '12.4 km', '19 min', '$4.33', '$123.69', 'Show the 3-store plan']);
  });
});

describe('StoreCountTable: a plan with no travel', () => {
  it('without a home: distance and time are an em dash, travel cost $0.00 (real optimisation)', () => {
    renderTable({ plans: withoutTravel.byStoreCount, bestPlan: withoutTravel.bestPlan });
    expect(cells(0)).toEqual(['$134.61', '—', '—', '$0.00', '$134.61', 'Show the 1-store plan']);
    expect(cells(1)).toEqual(['$124.70', '—', '—', '$0.00', '$124.70', 'Show the 2-store plan']);
    expect(cells(2)).toEqual(['$119.36', '—', '—', '$0.00', '$119.36', 'Show the 3-store plan']);
    expect(cells(0)[1]).toBe('\u2014'); // the em dash, U+2014, as the entire text of the cell
  });

  it('a route of 0 km (home at the store): no distance and no time, although there is a route', () => {
    const atTheStore = plan([FRESH.id], { itemsTotal: 12, grandTotal: 12, route: route([FRESH.id], 0, 0) });
    renderTable({ plans: [atTheStore], storeById: MADE_UP_BY_ID });
    expect(cells(0)).toEqual(['$12.00', '—', '—', '$0.00', '$12.00', 'Show the 1-store plan']);
  });

  it('a distance without a route: the distance is shown, the time is a dash', () => {
    const noRoute = plan([FRESH.id], { itemsTotal: 12, travelDistanceKm: 3.2, travelCost: 1.12, grandTotal: 13.12 });
    renderTable({ plans: [noRoute], storeById: MADE_UP_BY_ID });
    expect(cells(0)).toEqual(['$12.00', '3.2 km', '—', '$1.12', '$13.12', 'Show the 1-store plan']);
  });

  it('the distance is written as formatKm writes it (toFixed(1), D-252): 3.55 is "3.5 km", 3.65 is "3.6 km"', () => {
    renderTable({
      plans: [plan([FRESH.id], { travelDistanceKm: 3.55 }), plan([FRESH.id, EASTSIDE.id], { travelDistanceKm: 3.65 })],
      storeById: MADE_UP_BY_ID,
    });
    expect(cells(0)[1]).toBe('3.5 km');
    expect(cells(1)[1]).toBe('3.6 km'); // 3.65 is 3.6499999... in binary too
  });

  it('a long trip: thousands in money, one decimal in km, hours in time', () => {
    const long = plan([FRESH.id, EASTSIDE.id], {
      itemsTotal: 1200,
      travelDistanceKm: 12.34,
      travelCost: 34.5,
      grandTotal: 1234.5,
      route: route([FRESH.id, EASTSIDE.id], 65, 12.34),
    });
    renderTable({ plans: [long], storeById: MADE_UP_BY_ID });
    expect(cells(0)).toEqual(['$1,200.00', '12.3 km', '1 h 5 min', '$34.50', '$1,234.50', 'Show the 2-store plan']);
  });
});

describe('StoreCountTable: store labels', () => {
  it('the chain is added when the name lacks it; an unknown id shows as the id; the order of storeIds is kept', () => {
    renderTable({
      plans: [plan([EASTSIDE.id, DOWNTOWN.id]), plan([WESTEND.id, 's-ghost', FRESH.id])],
      storeById: MADE_UP_BY_ID,
    });
    expect(rowHeader(0)).toHaveTextContent(/^2 stores Eastside Foods, Downtown \(Costco\)$/);
    expect(rowHeader(1)).toHaveTextContent(/^3 stores COSTCO Westend, s-ghost, Fresh Mart Maple$/);
  });
});

describe('StoreCountTable: the best plan', () => {
  it('"Best" is the entire text of its own element, inside the row header, on exactly one row', () => {
    renderTable({ plans: withTravel.byStoreCount, bestPlan: withTravel.bestPlan });
    const marks = within(table()).getAllByText('Best');
    expect(marks).toHaveLength(1);
    expect(rowHeader(2)).toContainElement(marks[0]);
    expect(marks[0].textContent).toBe('Best');
  });

  it('is found by the set of stores, not the object or the order: a re-routed copy of the best plan still marks its row', () => {
    const best = withTravel.bestPlan as ShoppingPlan;
    const rerouted = { ...best, storeIds: [...best.storeIds].reverse(), grandTotal: 999 };
    renderTable({ plans: withTravel.byStoreCount, bestPlan: rerouted });
    expect(within(rowHeader(2)).getByText('Best')).toBeInTheDocument();
    expect(within(table()).getAllByText('Best')).toHaveLength(1);
  });

  it('no row is marked when bestPlan is null', () => {
    renderTable({ plans: withTravel.byStoreCount, bestPlan: null });
    expect(within(table()).queryByText('Best')).not.toBeInTheDocument();
  });

  it('no row is marked when the best plan is not among the rows', () => {
    renderTable({ plans: withTravel.byStoreCount, bestPlan: plan(['store-harvest', 'store-cornercoop']) });
    expect(within(table()).queryByText('Best')).not.toBeInTheDocument();
  });

  it('at most one row, even if two rows visit the same stores', () => {
    const a = plan([FRESH.id, EASTSIDE.id]);
    const b = plan([EASTSIDE.id, FRESH.id]);
    renderTable({ plans: [a, b], bestPlan: a, storeById: MADE_UP_BY_ID });
    expect(within(table()).getAllByText('Best')).toHaveLength(1);
  });

  it('the best row is not selected because it is best: the marker and the selection are independent', () => {
    renderTable({
      plans: withTravel.byStoreCount,
      bestPlan: withTravel.bestPlan,
      selectedKey: planKey(withTravel.byStoreCount[0]),
    });
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    expect(within(rowHeader(2)).getByText('Best')).toBeInTheDocument();
  });
});

describe('StoreCountTable: the selected plan and the buttons', () => {
  it('nothing selected (selectedKey null): every button "Show the {n}-store plan", aria-pressed false', () => {
    renderTable({ plans: withTravel.byStoreCount, bestPlan: withTravel.bestPlan, selectedKey: null });
    expect(buttons().map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([
      ['Show the 1-store plan', 'false'],
      ['Show the 2-store plan', 'false'],
      ['Show the 3-store plan', 'false'],
    ]);
    expect(screen.getByRole('button', { name: 'Show the 2-store plan' })).toBeInTheDocument();
  });

  it('the selected row: "Showing the {n}-store plan", aria-pressed true; the others "Show ...", false', () => {
    renderTable({
      plans: withTravel.byStoreCount,
      bestPlan: withTravel.bestPlan,
      selectedKey: planKey(withTravel.byStoreCount[1]),
    });
    expect(screen.getByRole('button', { name: 'Showing the 2-store plan' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Show the 1-store plan' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Show the 3-store plan' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { pressed: true })).toHaveAccessibleName('Showing the 2-store plan');
  });

  it('the selection is found by key: a key built from another order of the same stores selects the row', () => {
    const three = withTravel.byStoreCount[2];
    renderTable({ plans: withTravel.byStoreCount, selectedKey: planKey({ ...three, storeIds: [...three.storeIds].reverse() }) });
    expect(screen.getByRole('button', { pressed: true })).toHaveAccessibleName('Showing the 3-store plan');
  });

  it('a key that matches no row: nothing selected', () => {
    renderTable({ plans: withTravel.byStoreCount, selectedKey: 'store-harvest' });
    expect(screen.queryByRole('button', { pressed: true })).not.toBeInTheDocument();
  });

  it('the visible text starts with Show or Showing; the rest of the name is there for screen readers', () => {
    renderTable({ plans: withTravel.byStoreCount, selectedKey: planKey(withTravel.byStoreCount[0]) });
    const [first, second] = buttons();
    expect(first.textContent).toMatch(/^Showing/);
    expect(second.textContent).toMatch(/^Show(?!ing)/);
    expect(within(first).getByText('the 1-store plan', { exact: false })).toBeInTheDocument();
  });

  it('every row has exactly one button, of type "button", and there is no other control', () => {
    renderTable({ plans: withTravel.byStoreCount });
    bodyRows().forEach((row) => {
      const inRow = within(row).getAllByRole('button');
      expect(inRow).toHaveLength(1);
      expect(inRow[0]).toHaveAttribute('type', 'button');
    });
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });

  it('no pluralisation in the button name: a 1-store plan is "Show the 1-store plan"', () => {
    renderTable({ plans: [plan([FRESH.id])], storeById: MADE_UP_BY_ID });
    expect(screen.getByRole('button', { name: 'Show the 1-store plan' })).toBeInTheDocument();
  });

  it('icons are hidden from assistive technology: the table has no image', () => {
    const { container } = renderTable({ plans: withTravel.byStoreCount, bestPlan: withTravel.bestPlan });
    expect(screen.queryAllByRole('img')).toHaveLength(0);
    container.querySelectorAll('svg').forEach((icon) => expect(icon).toHaveAttribute('aria-hidden', 'true'));
  });
});

describe('StoreCountTable: selecting with the mouse and the keyboard', () => {
  it("a click calls onSelect once with that row's plan object (the same reference as in plans)", async () => {
    const { onSelect } = renderTable({ plans: withTravel.byStoreCount, bestPlan: withTravel.bestPlan });
    await userEvent.click(screen.getByRole('button', { name: 'Show the 2-store plan' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toBe(withTravel.byStoreCount[1]);
  });

  it('a click on the visible word or on the hidden part of the button is the same click', async () => {
    const { onSelect } = renderTable({ plans: withTravel.byStoreCount });
    await userEvent.click(within(buttons()[2]).getByText('the 3-store plan', { exact: false }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toBe(withTravel.byStoreCount[2]);
  });

  it('clicking the already selected row calls onSelect too', async () => {
    const { onSelect } = renderTable({ plans: withTravel.byStoreCount, selectedKey: planKey(withTravel.byStoreCount[0]) });
    await userEvent.click(screen.getByRole('button', { name: 'Showing the 1-store plan' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toBe(withTravel.byStoreCount[0]);
  });

  it('clicking elsewhere in a row (row header, cells) calls nothing', async () => {
    const { onSelect } = renderTable({ plans: withTravel.byStoreCount, bestPlan: withTravel.bestPlan });
    await userEvent.click(rowHeader(1));
    await userEvent.click(within(bodyRows()[1]).getAllByRole('cell')[4]);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('Tab reaches the buttons in row order; Enter and Space each select once', async () => {
    const user = userEvent.setup();
    const { onSelect } = renderTable({ plans: withTravel.byStoreCount, bestPlan: withTravel.bestPlan });
    await user.tab();
    expect(screen.getByRole('button', { name: 'Show the 1-store plan' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Show the 2-store plan' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toBe(withTravel.byStoreCount[1]);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Show the 3-store plan' })).toHaveFocus();
    await user.keyboard(' ');
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(onSelect.mock.calls[1][0]).toBe(withTravel.byStoreCount[2]);
    await user.tab(); // past the last button: focus leaves the table
    expect(document.body).toHaveFocus();
  });

  it('the table keeps no selection: after a click the pressed button follows selectedKey only', async () => {
    const plans = withTravel.byStoreCount;
    const onSelect = jest.fn();
    const { rerender } = render(
      <StoreCountTable plans={plans} bestPlan={null} selectedKey={planKey(plans[0])} storeById={PORT_MARLOWE_BY_ID} onSelect={onSelect} />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Show the 3-store plan' }));
    expect(onSelect).toHaveBeenCalledWith(plans[2]);
    // The parent has not changed selectedKey yet: row 1 stays pressed.
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    // The parent selects the 3-store plan: now row 3 is pressed, and its name says Showing.
    rerender(
      <StoreCountTable plans={plans} bestPlan={null} selectedKey={planKey(plans[2])} storeById={PORT_MARLOWE_BY_ID} onSelect={onSelect} />
    );
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
    expect(screen.getByRole('button', { name: 'Showing the 3-store plan' })).toBeInTheDocument();
  });
});
