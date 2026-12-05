import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import ListCard from '../ListCard';
import type { ListItem, ShoppingList } from '../../../models';

/**
 * TECH_SPEC 7.3.3, decisions D-265 (dates in the user's time zone) and D-272 (focus). Found by role,
 * accessible name and text only. React warnings fail the test that caused them.
 */

/**
 * React Router 6 prints two "Future Flag Warning" notices the first time a router renders, because the app
 * (like these tests) does not opt into its v7 behaviour. They are expected and filtered out; any other
 * warning, and any error, fails the test.
 */
const ROUTER_NOTICE = 'React Router Future Flag Warning';
let consoleError: jest.SpyInstance;
let otherWarnings: unknown[][];
let consoleWarn: jest.SpyInstance;
beforeEach(() => {
  consoleError = jest.spyOn(console, 'error');
  otherWarnings = [];
  consoleWarn = jest.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    if (!String(args[0]).includes(ROUTER_NOTICE)) otherWarnings.push(args);
  });
});
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled();
  expect(otherWarnings).toEqual([]);
  consoleError.mockRestore();
  consoleWarn.mockRestore();
});

function items(count: number, completed = 0): ListItem[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `item-${index + 1}`,
    listId: 'list-1',
    name: `Item ${index + 1}`,
    quantity: 1,
    unit: 'each',
    category: 'Other',
    note: null,
    productId: null,
    completed: index < completed,
  }));
}

function makeList(changes: Partial<ShoppingList> = {}): ShoppingList {
  return {
    id: 'list-1',
    name: 'Weekly basics',
    ownerId: 'user-1',
    householdId: null,
    items: items(4, 1),
    createdAt: '2026-03-01T10:00:00',
    updatedAt: '2026-03-09T08:15:00', // no offset: local time, so "Mar 9, 2026" in any zone
    ...changes,
  };
}

/** Shows where the router is, so that a click on a link can be checked. */
function Location() {
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
}

type Props = Partial<React.ComponentProps<typeof ListCard>>;
function renderCard(props: Props = {}) {
  const onDelete = (props.onDelete ?? jest.fn()) as jest.Mock;
  const all = { list: makeList(), canDelete: true, deleting: false, onDelete, ...props };
  const view = render(
    <MemoryRouter initialEntries={['/lists']}>
      <Routes>
        <Route path="*" element={<><ListCard {...all} /><Location /></>} />
      </Routes>
    </MemoryRouter>,
  );
  const rerenderCard = (next: Props) =>
    view.rerender(
      <MemoryRouter initialEntries={['/lists']}>
        <Routes>
          <Route path="*" element={<><ListCard {...all} {...next} /><Location /></>} />
        </Routes>
      </MemoryRouter>,
    );
  return { ...view, onDelete, list: all.list, rerenderCard };
}

const deleteButton = (name = 'Weekly basics') => screen.queryByRole('button', { name: `Delete ${name}` });
const confirmButton = (name = 'Weekly basics') => screen.queryByRole('button', { name: `Confirm deleting ${name}` });
const cancelButton = () => screen.queryByRole('button', { name: 'Cancel' });

describe('ListCard: the name, the date and the sharing badge', () => {
  it('has a level-3 heading with the list name, holding a link to the list', () => {
    renderCard();
    const heading = screen.getByRole('heading', { level: 3, name: 'Weekly basics' });
    expect(heading).toHaveTextContent(/^Weekly basics$/);
    expect(within(heading).getByRole('link', { name: 'Weekly basics' })).toHaveAttribute('href', '/lists/list-1');
  });

  it('is an article named by the list name (D-272)', () => {
    renderCard();
    expect(screen.getByRole('article', { name: 'Weekly basics' })).toBeInTheDocument();
  });

  it('shows "Updated Mar 9, 2026" as one piece of text', () => {
    renderCard();
    expect(screen.getByText('Updated Mar 9, 2026')).toBeInTheDocument();
  });

  it('a shared list with a known household shows "Shared · Smith family" as one piece of text', () => {
    renderCard({ list: makeList({ householdId: 'house-1' }), householdName: 'Smith family' });
    expect(screen.getByText('Shared · Smith family')).toBeInTheDocument();
  });

  it.each<[string | undefined, string]>([
    [undefined, 'missing'],
    ['', 'empty'],
  ])('a shared list whose household name is %p (%s) shows just "Shared"', (householdName) => {
    renderCard({ list: makeList({ householdId: 'house-1' }), householdName });
    expect(screen.getByText('Shared')).toBeInTheDocument();
    expect(screen.queryByText(/·\s*$/)).not.toBeInTheDocument();
    expect(screen.getByRole('article').textContent).not.toMatch(/Shared ·/);
  });

  it('a list that is not shared has no badge and no text containing "Shared", even with a household name', () => {
    renderCard({ list: makeList({ householdId: null }), householdName: 'Smith family' });
    expect(screen.queryByText(/shared/i)).not.toBeInTheDocument();
    expect(screen.getByRole('article').textContent).not.toMatch(/shared/i);
    expect(screen.queryByText(/Smith family/)).not.toBeInTheDocument();
  });
});

describe('ListCard: counts and progress', () => {
  it.each([
    [4, 1, '4 items · 1 done', '25%'],
    [1, 0, '1 item · 0 done', '0%'],
    [1, 1, '1 item · 1 done', '100%'],
    [3, 2, '3 items · 2 done', '67%'],
    [3, 1, '3 items · 1 done', '33%'],
    [8, 1, '8 items · 1 done', '13%'], // 12.5 rounds up
    [2, 0, '2 items · 0 done', '0%'],
    [5, 5, '5 items · 5 done', '100%'],
  ])('%p items, %p done: "%s" and "%s"', (total, done, countLine, percent) => {
    renderCard({ list: makeList({ items: items(total, done) }) });
    expect(screen.getByText(countLine)).toBeInTheDocument();
    expect(screen.getByText(percent)).toBeInTheDocument();
  });

  it('an empty list: "0 items · 0 done" and 0%', () => {
    renderCard({ list: makeList({ items: [] }) });
    expect(screen.getByText('0 items · 0 done')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Weekly basics progress' })).toHaveAttribute('aria-valuenow', '0');
  });

  it('counts the items marked completed, wherever they are in the list', () => {
    const list = makeList({ items: items(4).map((item, index) => ({ ...item, completed: index === 3 || index === 1 })) });
    renderCard({ list });
    expect(screen.getByText('4 items · 2 done')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

  it('has a progress bar named "<list name> progress", from 0 to 100, at the percentage', () => {
    renderCard({ list: makeList({ items: items(3, 2) }) });
    const bar = screen.getByRole('progressbar', { name: 'Weekly basics progress' });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '67');
  });
});

describe('ListCard: the item preview', () => {
  it('shows the names of the first three items, each as its own text', () => {
    renderCard({ list: makeList({ items: items(3) }) });
    for (const name of ['Item 1', 'Item 2', 'Item 3']) expect(screen.getByText(name)).toBeInTheDocument();
  });

  it('with three items or fewer there is no "+n more"', () => {
    renderCard({ list: makeList({ items: items(3) }) });
    expect(screen.queryByText(/more/)).not.toBeInTheDocument();
  });

  it('with seven items: the first three names and "+4 more"', () => {
    renderCard({ list: makeList({ items: items(7) }) });
    for (const name of ['Item 1', 'Item 2', 'Item 3']) expect(screen.getByText(name)).toBeInTheDocument();
    for (const name of ['Item 4', 'Item 5', 'Item 6', 'Item 7']) expect(screen.queryByText(name)).not.toBeInTheDocument();
    expect(screen.getByText('+4 more')).toBeInTheDocument();
  });

  it('with four items: "+1 more"', () => {
    renderCard({ list: makeList({ items: items(4) }) });
    expect(screen.getByText('+1 more')).toBeInTheDocument();
  });

  it('with one item: its name only', () => {
    renderCard({ list: makeList({ items: items(1) }) });
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.queryByText('No items yet')).not.toBeInTheDocument();
  });

  it('an empty list shows "No items yet" instead', () => {
    renderCard({ list: makeList({ items: [] }) });
    expect(screen.getByText('No items yet')).toBeInTheDocument();
    expect(screen.queryByText(/more/)).not.toBeInTheDocument();
  });

  it('previews the first items in list order, completed ones included', () => {
    const list = makeList({
      items: [
        { ...items(1)[0], id: 'a', name: 'Zucchini', completed: true },
        { ...items(1)[0], id: 'b', name: 'Apples' },
        { ...items(1)[0], id: 'c', name: 'Milk' },
        { ...items(1)[0], id: 'd', name: 'Bread' },
      ],
    });
    renderCard({ list });
    const shown = ['Zucchini', 'Apples', 'Milk'].map((name) => screen.getByText(name));
    expect(shown[0].compareDocumentPosition(shown[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(shown[1].compareDocumentPosition(shown[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText('Bread')).not.toBeInTheDocument();
  });
});

describe('ListCard: the links', () => {
  it.each([
    ['Open', '/lists/list-1'],
    ['Compare', '/compare?list=list-1'],
    ['Plan', '/plan?list=list-1'],
  ])('"%s" goes to %s', (name, href) => {
    renderCard();
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
  });

  it('uses the id of the list it shows', () => {
    renderCard({ list: makeList({ id: 'f3a9c2d1-0000-4000-8000-000000000001' }) });
    expect(screen.getByRole('link', { name: 'Plan' })).toHaveAttribute('href', '/plan?list=f3a9c2d1-0000-4000-8000-000000000001');
  });

  it('following "Compare" navigates to the comparison of this list', async () => {
    renderCard();
    await userEvent.click(screen.getByRole('link', { name: 'Compare' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/compare?list=list-1');
  });
});

describe('ListCard: deleting (two steps)', () => {
  it('without canDelete there is no delete control of any kind', () => {
    renderCard({ canDelete: false });
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByText(/delete/i)).not.toBeInTheDocument();
    expect(screen.getByRole('article').textContent).not.toMatch(/delete|cancel|confirm/i);
  });

  it('without canDelete, even while "deleting", there is still nothing', () => {
    renderCard({ canDelete: false, deleting: true });
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('with canDelete there is a button "Delete <list name>", and no confirmation yet', () => {
    renderCard();
    expect(deleteButton()).toBeInTheDocument();
    expect(confirmButton()).not.toBeInTheDocument();
    expect(cancelButton()).not.toBeInTheDocument();
  });

  it('the first click on Delete does NOT call onDelete: it asks for confirmation', async () => {
    const { onDelete } = renderCard();
    await userEvent.click(deleteButton()!);
    expect(onDelete).not.toHaveBeenCalled();
    expect(deleteButton()).not.toBeInTheDocument();
    expect(confirmButton()).toBeInTheDocument();
    expect(cancelButton()).toBeInTheDocument();
  });

  it('the confirm button is named "Confirm deleting <list name>" and shows "Delete"', async () => {
    renderCard();
    await userEvent.click(deleteButton()!);
    expect(confirmButton()).toHaveTextContent(/^Delete$/);
  });

  it('the second click, on "Confirm deleting", calls onDelete exactly once with the list received', async () => {
    const { onDelete, list } = renderCard();
    await userEvent.click(deleteButton()!);
    await userEvent.click(confirmButton()!);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete.mock.calls[0]).toHaveLength(1);
    expect(onDelete.mock.calls[0][0]).toBe(list);
  });

  it('Cancel leaves the confirmation without calling onDelete: "Delete" is back, Cancel is gone', async () => {
    const { onDelete } = renderCard();
    await userEvent.click(deleteButton()!);
    await userEvent.click(cancelButton()!);
    expect(onDelete).not.toHaveBeenCalled();
    expect(deleteButton()).toBeInTheDocument();
    expect(confirmButton()).not.toBeInTheDocument();
    expect(cancelButton()).not.toBeInTheDocument();
  });

  it('after a Cancel, deleting still takes two clicks', async () => {
    const { onDelete } = renderCard();
    await userEvent.click(deleteButton()!);
    await userEvent.click(cancelButton()!);
    await userEvent.click(deleteButton()!);
    expect(onDelete).not.toHaveBeenCalled();
    await userEvent.click(confirmButton()!);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('while deleting, the confirm button is disabled and busy, and Cancel is disabled', async () => {
    const { rerenderCard } = renderCard();
    await userEvent.click(deleteButton()!);
    rerenderCard({ deleting: true });
    expect(confirmButton()).toBeDisabled();
    expect(confirmButton()).toHaveAttribute('aria-busy', 'true');
    expect(cancelButton()).toBeDisabled();
  });

  it('when the deletion starts (deleting false -> true) the card stays in confirmation mode', async () => {
    const { rerenderCard } = renderCard();
    await userEvent.click(deleteButton()!);
    rerenderCard({ deleting: true });
    expect(confirmButton()).toBeInTheDocument();
    expect(deleteButton()).not.toBeInTheDocument();
  });

  it('a click on the busy confirm button does not call onDelete again', async () => {
    const { onDelete, rerenderCard } = renderCard();
    await userEvent.click(deleteButton()!);
    await userEvent.click(confirmButton()!);
    rerenderCard({ deleting: true });
    await userEvent.click(confirmButton()!);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('if the deletion fails (deleting true -> false) the question stays, with both buttons usable again', async () => {
    const { onDelete, rerenderCard } = renderCard();
    await userEvent.click(deleteButton()!);
    await userEvent.click(confirmButton()!);
    rerenderCard({ deleting: true });
    rerenderCard({ deleting: false });
    expect(confirmButton()).toBeEnabled();
    expect(confirmButton()).not.toHaveAttribute('aria-busy');
    expect(cancelButton()).toBeEnabled();
    await userEvent.click(confirmButton()!);
    expect(onDelete).toHaveBeenCalledTimes(2);
  });

  it('before confirming, the Delete button is neither disabled nor busy', () => {
    renderCard();
    expect(deleteButton()).toBeEnabled();
    expect(deleteButton()).not.toHaveAttribute('aria-busy');
  });

  it('each card keeps its own confirmation', async () => {
    render(
      <MemoryRouter>
        <ListCard list={makeList()} canDelete deleting={false} onDelete={jest.fn()} />
        <ListCard list={makeList({ id: 'list-2', name: 'Party supplies' })} canDelete deleting={false} onDelete={jest.fn()} />
      </MemoryRouter>,
    );
    await userEvent.click(deleteButton('Party supplies')!);
    expect(confirmButton('Party supplies')).toBeInTheDocument();
    expect(deleteButton('Weekly basics')).toBeInTheDocument();
    expect(confirmButton('Weekly basics')).not.toBeInTheDocument();
  });
});

describe('ListCard: deleting with the keyboard (D-272)', () => {
  it('Enter on Delete asks, and moves the focus to Cancel', async () => {
    renderCard();
    deleteButton()!.focus();
    await userEvent.keyboard('{Enter}');
    expect(cancelButton()).toHaveFocus();
  });

  it('pressing Enter twice does not delete (the second Enter hits Cancel)', async () => {
    const { onDelete } = renderCard();
    deleteButton()!.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{Enter}');
    expect(onDelete).not.toHaveBeenCalled();
    expect(deleteButton()).toHaveFocus();
  });

  it('Tab from Cancel reaches the confirm button, and Enter there deletes', async () => {
    const { onDelete, list } = renderCard();
    deleteButton()!.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.tab();
    expect(confirmButton()).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(list);
  });

  it('nothing takes the focus when the card first appears', () => {
    renderCard();
    expect(document.body).toHaveFocus();
  });
});

/**
 * D-265: the update time comes from the server's clock (a UTC instant) and is shown on the user's own
 * day. The card is rendered to HTML (react-dom/server) in child processes with `TZ` set, because Jest
 * cannot change its own time zone (D-231).
 */
describe('ListCard: the update date in other time zones (child processes)', () => {
  const ROOT = path.resolve(__dirname, '../../../..');
  const TSX = path.join(ROOT, 'node_modules', '.bin', 'tsx');
  const COMPONENT = path.join(ROOT, 'src/components/shopping-list/ListCard.tsx');

  function updatedIn(timeZone: string) {
    const script = `
      import { createElement } from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import { MemoryRouter } from 'react-router-dom';
      import ListCard from ${JSON.stringify(COMPONENT)};
      const list = { id: 'l', name: 'L', ownerId: 'u', householdId: null, items: [], createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-03T21:01:07.186Z' };
      const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ListCard, { list, canDelete: false, deleting: false, onDelete() {} })));
      console.log(JSON.stringify({ offset: new Date(2026, 11, 3).getTimezoneOffset(), updated: (html.match(/Updated [^<]*/) || [''])[0] }));`;
    const result = spawnSync(TSX, ['-e', script], { cwd: ROOT, env: { ...process.env, TZ: timeZone }, encoding: 'utf8', timeout: 60000 });
    if (result.status !== 0) throw new Error(`tsx failed in ${timeZone}: ${result.stderr}`);
    return JSON.parse(result.stdout) as { offset: number; updated: string };
  }

  it.each([
    ['America/Los_Angeles', 480, 'Updated Dec 3, 2026'], // 21:01 UTC is 13:01 there
    ['Asia/Kolkata', -330, 'Updated Dec 4, 2026'], // and 02:31 the next day here
  ])(
    'in %s the server time 2026-12-03T21:01:07.186Z is shown on the local day',
    (timeZone, offset, expected) => {
      const out = updatedIn(timeZone);
      expect(out.offset).toBe(offset);
      expect(out.updated).toBe(expected);
    },
    60000,
  );
});
