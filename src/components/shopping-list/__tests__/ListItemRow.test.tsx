import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ListItemRow from '../ListItemRow';
import { ITEM_UNITS } from '../../../config/constants';
import { ApiError } from '../../../services/api';
import { MAX_QUANTITY as SERVER_MAX_QUANTITY } from '../../../../server/src/routes/items';
import type { ListItem } from '../../../models';

/**
 * TECH_SPEC 7.3.5, decisions D-260, D-261, D-277, D-278. Found by role, accessible name, label and text,
 * driven with user-event. React warnings (act, keys) fail the test that caused them.
 */

const QUANTITY_ERROR = 'Quantity must be a number greater than zero.';
/** Not in 7.3.5: the product owner's limit, the server's largest quantity (D-279). */
const QUANTITY_TOO_HIGH = 'Quantity must be 9,999,999.999 or less.';

let consoleError: jest.SpyInstance;
beforeEach(() => {
  consoleError = jest.spyOn(console, 'error');
});
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
});

function makeItem(changes: Partial<ListItem> = {}): ListItem {
  return {
    id: 'item-42',
    listId: 'list-1',
    name: 'Milk',
    quantity: 2.5,
    unit: 'l',
    category: 'Dairy',
    note: 'semi-skimmed',
    productId: 'product-7',
    completed: false,
    ...changes,
  };
}

/** A promise settled by hand, to look at the row while a request is running. */
function deferred() {
  let resolve!: () => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

type Handlers = { onUpdate?: jest.Mock; onRemove?: jest.Mock };
function renderRow(item: ListItem = makeItem(), handlers: Handlers = {}) {
  const onUpdate = handlers.onUpdate ?? jest.fn().mockResolvedValue(undefined);
  const onRemove = handlers.onRemove ?? jest.fn().mockResolvedValue(undefined);
  const user = userEvent.setup();
  const view = render(
    <ul>
      <ListItemRow item={item} onUpdate={onUpdate} onRemove={onRemove} />
    </ul>,
  );
  const rerenderRow = (next: ListItem) =>
    view.rerender(
      <ul>
        <ListItemRow item={next} onUpdate={onUpdate} onRemove={onRemove} />
      </ul>,
    );
  return { ...view, user, onUpdate, onRemove, rerenderRow };
}

const row = () => screen.getByRole('listitem');
const checkbox = () => screen.getByRole('checkbox');
const editButton = (name = 'Milk') => screen.queryByRole('button', { name: `Edit ${name}` });
const deleteButton = (name = 'Milk') => screen.queryByRole('button', { name: `Delete ${name}` });
const quantityField = () => screen.getByLabelText('Quantity') as HTMLInputElement;
const unitSelect = () => screen.getByRole('combobox', { name: 'Unit' }) as HTMLSelectElement;
const noteField = () => screen.getByLabelText('Note') as HTMLInputElement;
const saveButton = () => screen.getByRole('button', { name: 'Save' });
const cancelButton = () => screen.getByRole('button', { name: 'Cancel' });
const alertText = () => screen.queryByRole('alert')?.textContent ?? null;

async function openEditor(user: ReturnType<typeof userEvent.setup>, name = 'Milk') {
  await user.click(editButton(name)!);
}

async function typeQuantity(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.clear(quantityField());
  if (text !== '') await user.type(quantityField(), text);
}

describe('ListItemRow: what it shows', () => {
  it('is a list item with the name and "<quantity> <unit> · <note>" as one piece of text', () => {
    renderRow();
    expect(row()).toBeInTheDocument();
    expect(within(row()).getByText('Milk')).toBeInTheDocument();
    expect(within(row()).getByText('2.5 l · semi-skimmed')).toBeInTheDocument();
  });

  it.each([
    [{ quantity: 2, unit: 'kg', note: null }, '2 kg'],
    [{ quantity: 0.333333, unit: 'kg', note: null }, '0.333 kg'],
    [{ quantity: 2, unit: 'l', note: 'semi-skimmed' }, '2 l · semi-skimmed'],
    [{ quantity: 1234.5678, unit: 'g', note: null }, '1234.568 g'],
  ])('%p shows %p', (changes, text) => {
    renderRow(makeItem(changes));
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it.each<[string | null, string]>([
    [null, 'null'],
    ['', 'empty'],
  ])('without a note (%p, %s) the row contains no "·"', (note) => {
    renderRow(makeItem({ note, quantity: 2, unit: 'kg' }));
    expect(screen.getByText('2 kg')).toBeInTheDocument();
    expect(row().textContent).not.toContain('·');
  });

  it('an item with no catalog match shows "No price data for this item" as one piece of text', () => {
    renderRow(makeItem({ productId: null }));
    expect(screen.getByText('No price data for this item')).toBeInTheDocument();
  });

  it('a matched item does not show it', () => {
    renderRow(makeItem({ productId: 'product-7' }));
    expect(screen.queryByText(/no price data/i)).not.toBeInTheDocument();
  });

  it('an item not done: a checkbox named "Check <name>", aria-checked "false" (D-260)', () => {
    renderRow(makeItem({ completed: false }));
    expect(screen.getByRole('checkbox', { name: 'Check Milk' })).toHaveAttribute('aria-checked', 'false');
  });

  it('an item done: the checkbox is named "Uncheck <name>", aria-checked "true"', () => {
    renderRow(makeItem({ completed: true }));
    expect(screen.getByRole('checkbox', { name: 'Uncheck Milk' })).toHaveAttribute('aria-checked', 'true');
  });

  it('has the buttons "Edit <name>" and "Delete <name>", enabled', () => {
    renderRow();
    expect(editButton()).toBeEnabled();
    expect(deleteButton()).toBeEnabled();
  });

  it('shows no alert and no form at first', () => {
    renderRow();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Quantity')).not.toBeInTheDocument();
  });
});

describe('ListItemRow: the checkbox', () => {
  it('a click calls onUpdate(item.id, { completed: true }) once, and nothing else', async () => {
    const { user, onUpdate, onRemove } = renderRow(makeItem({ completed: false }));
    await user.click(checkbox());
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0]).toStrictEqual(['item-42', { completed: true }]);
    expect(onRemove).not.toHaveBeenCalled();
  });

  it('on a completed item it sends { completed: false }', async () => {
    const { user, onUpdate } = renderRow(makeItem({ completed: true }));
    await user.click(checkbox());
    expect(onUpdate.mock.calls[0]).toStrictEqual(['item-42', { completed: false }]);
  });

  it.each([
    ['Space', ' '],
    ['Enter', '{Enter}'],
  ])('works from the keyboard (%s)', async (_key, keys) => {
    const { user, onUpdate } = renderRow();
    checkbox().focus();
    await user.keyboard(keys);
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate).toHaveBeenCalledWith('item-42', { completed: true });
  });

  it('the row does not flip the box itself: aria-checked follows the item it receives', async () => {
    const pending = deferred();
    const { user, rerenderRow } = renderRow(makeItem({ completed: false }), { onUpdate: jest.fn(() => pending.promise) });
    await user.click(checkbox());
    expect(checkbox()).toHaveAttribute('aria-checked', 'false');
    rerenderRow(makeItem({ completed: true })); // what the store does at once (optimistic update)
    expect(screen.getByRole('checkbox', { name: 'Uncheck Milk' })).toHaveAttribute('aria-checked', 'true');
    await act(async () => pending.resolve());
  });
});

describe('ListItemRow: deleting', () => {
  it('Delete calls onRemove(item.id) at once, with no confirmation step', async () => {
    const { user, onRemove, onUpdate } = renderRow();
    await user.click(deleteButton()!);
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onRemove.mock.calls[0]).toStrictEqual(['item-42']);
    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /confirm/i })).not.toBeInTheDocument();
  });
});

describe('ListItemRow: busy while a request runs', () => {
  it('while the toggle runs: checkbox, Edit and Delete are disabled; enabled again when it settles', async () => {
    const pending = deferred();
    const { user } = renderRow(makeItem(), { onUpdate: jest.fn(() => pending.promise) });
    await user.click(checkbox());
    expect(checkbox()).toBeDisabled();
    expect(editButton()).toBeDisabled();
    expect(deleteButton()).toBeDisabled();
    await act(async () => pending.resolve());
    expect(checkbox()).toBeEnabled();
    expect(editButton()).toBeEnabled();
    expect(deleteButton()).toBeEnabled();
  });

  it('while a delete runs: the same; if the parent keeps the row, it is usable again', async () => {
    const pending = deferred();
    const { user } = renderRow(makeItem(), { onRemove: jest.fn(() => pending.promise) });
    await user.click(deleteButton()!);
    expect(checkbox()).toBeDisabled();
    expect(editButton()).toBeDisabled();
    expect(deleteButton()).toBeDisabled();
    await act(async () => pending.resolve());
    expect(deleteButton()).toBeEnabled();
  });

  it('a click on a disabled control while busy sends nothing more', async () => {
    const pending = deferred();
    const onUpdate = jest.fn(() => pending.promise);
    const { user, onRemove } = renderRow(makeItem(), { onUpdate });
    await user.click(checkbox());
    await user.click(checkbox());
    await user.click(deleteButton()!);
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onRemove).not.toHaveBeenCalled();
    await act(async () => pending.resolve());
  });

  it('a row that is removed while its delete runs does not warn', async () => {
    const pending = deferred();
    const { user, unmount } = renderRow(makeItem(), { onRemove: jest.fn(() => pending.promise) });
    await user.click(deleteButton()!);
    unmount();
    await act(async () => pending.resolve());
  });
});

describe('ListItemRow: failures', () => {
  it.each([
    ['toggle', new Error('Network is down'), 'Network is down'],
    ['toggle', undefined, 'Could not update the item.'],
    ['toggle', new Error(''), 'Could not update the item.'],
    ['toggle', new ApiError(409, 'item: was changed by someone else'), 'item: was changed by someone else'],
    ['remove', new Error('Item not found'), 'Item not found'],
    ['remove', undefined, 'Could not delete the item.'],
    ['remove', 'a plain string', 'Could not delete the item.'],
  ])('%s rejected with %p shows the alert %p, and the controls are enabled again', async (action, reason, text) => {
    const failing = jest.fn().mockRejectedValue(reason);
    const { user } = renderRow(makeItem(), action === 'toggle' ? { onUpdate: failing } : { onRemove: failing });
    await user.click(action === 'toggle' ? checkbox() : deleteButton()!);
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(alertText()).toBe(text);
    expect(checkbox()).toBeEnabled();
    expect(editButton()).toBeEnabled();
    expect(deleteButton()).toBeEnabled();
  });

  it('a new request clears the earlier message when it starts', async () => {
    const second = deferred();
    const onUpdate = jest.fn().mockRejectedValueOnce(new Error('First failure')).mockImplementationOnce(() => second.promise);
    const { user } = renderRow(makeItem(), { onUpdate });
    await user.click(checkbox());
    expect(await screen.findByRole('alert')).toHaveTextContent('First failure');
    await user.click(checkbox());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(); // gone while the second runs
    await act(async () => second.resolve());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it("a failing delete's message is replaced by a failing toggle's", async () => {
    const { user } = renderRow(makeItem(), {
      onRemove: jest.fn().mockRejectedValue(undefined),
      onUpdate: jest.fn().mockRejectedValue(undefined),
    });
    await user.click(deleteButton()!);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not delete the item.');
    await user.click(checkbox());
    expect(await screen.findByText('Could not update the item.')).toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });
});

describe('ListItemRow: edit mode', () => {
  it('Edit opens a form filled from the item; Edit, Delete and the quantity line are hidden; name, checkbox and no-price text stay', async () => {
    const { user } = renderRow(makeItem({ productId: null }));
    await openEditor(user);
    expect(quantityField().value).toBe('2.5');
    expect(unitSelect().value).toBe('l');
    expect(noteField().value).toBe('semi-skimmed');
    expect(saveButton()).toHaveAttribute('type', 'submit');
    expect(cancelButton()).toHaveAttribute('type', 'button');
    expect(editButton()).not.toBeInTheDocument();
    expect(deleteButton()).not.toBeInTheDocument();
    expect(screen.queryByText('2.5 l · semi-skimmed')).not.toBeInTheDocument();
    expect(screen.getByText('Milk')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Check Milk' })).toBeInTheDocument();
    expect(screen.getByText('No price data for this item')).toBeInTheDocument();
  });

  it('the quantity is shown with formatQuantity (0.333333 as "0.333") and the note empty when null', async () => {
    const { user } = renderRow(makeItem({ quantity: 0.333333, note: null }));
    await openEditor(user);
    expect(quantityField().value).toBe('0.333');
    expect(noteField().value).toBe('');
  });

  it('the unit menu offers exactly ITEM_UNITS, in order, by their text', async () => {
    const { user } = renderRow(makeItem({ unit: 'kg' }));
    await openEditor(user);
    expect([...unitSelect().options].map((option) => option.textContent)).toEqual([...ITEM_UNITS]);
    expect(unitSelect().value).toBe('kg');
  });

  it('an item whose unit is not one of them ("tub") gets it as one more option, after the others, selected', async () => {
    const { user } = renderRow(makeItem({ unit: 'tub' }));
    await openEditor(user);
    expect([...unitSelect().options].map((option) => option.textContent)).toEqual([...ITEM_UNITS, 'tub']);
    expect(unitSelect().value).toBe('tub');
  });

  it('a refresh that changes the unit while the form is open keeps the chosen unit on offer and selected', async () => {
    const { user, rerenderRow, onUpdate } = renderRow(makeItem({ unit: 'tub' }));
    await openEditor(user);
    rerenderRow(makeItem({ unit: 'kg' })); // someone else changed it meanwhile
    expect([...unitSelect().options].map((option) => option.textContent)).toContain('tub');
    expect(unitSelect().value).toBe('tub');
    await user.click(saveButton());
    expect(onUpdate.mock.calls[0][1].unit).toBe('tub');
  });

  it("a refresh that gives the item a non-standard unit while the form is open offers that unit too (7.3.5's rule)", async () => {
    const { user, rerenderRow } = renderRow(makeItem({ unit: 'kg' }));
    await openEditor(user);
    rerenderRow(makeItem({ unit: 'jar' }));
    expect([...unitSelect().options].map((option) => option.textContent)).toEqual([...ITEM_UNITS, 'jar']);
    expect(unitSelect().value).toBe('kg'); // the user's choice is kept
  });

  it('change the quantity and save: onUpdate(item.id, { quantity, unit, note }) once, with exactly these keys', async () => {
    const { user, onUpdate, onRemove } = renderRow();
    await openEditor(user);
    await typeQuantity(user, '3');
    await user.click(saveButton());
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0]).toStrictEqual(['item-42', { quantity: 3, unit: 'l', note: 'semi-skimmed' }]);
    expect(Object.keys(onUpdate.mock.calls[0][1])).toEqual(['quantity', 'unit', 'note']);
    expect(onRemove).not.toHaveBeenCalled();
  });

  it('when the save resolves the row leaves edit mode: the form is gone and Edit is back', async () => {
    const { user } = renderRow();
    await openEditor(user);
    await typeQuantity(user, '3');
    await user.click(saveButton());
    expect(screen.queryByLabelText('Quantity')).not.toBeInTheDocument();
    expect(editButton()).toBeInTheDocument();
    expect(deleteButton()).toBeInTheDocument();
  });

  it('spec example: quantity 1.5, unit kg, note "organic"', async () => {
    const { user, onUpdate } = renderRow(makeItem({ unit: 'l', note: null }));
    await openEditor(user);
    await typeQuantity(user, '1.5');
    await user.selectOptions(unitSelect(), 'kg');
    await user.type(noteField(), 'organic');
    await user.click(saveButton());
    expect(onUpdate.mock.calls[0]).toStrictEqual(['item-42', { quantity: 1.5, unit: 'kg', note: 'organic' }]);
  });

  it.each([
    ['  fresh  ', 'fresh'],
    ['', null],
    ['    ', null],
  ])('the note %p is sent as %p (trimmed; empty means null)', async (typed, sent) => {
    const { user, onUpdate } = renderRow();
    await openEditor(user);
    await user.clear(noteField());
    if (typed !== '') await user.type(noteField(), typed);
    await user.click(saveButton());
    expect(onUpdate.mock.calls[0][1]).toStrictEqual({ quantity: 2.5, unit: 'l', note: sent });
  });

  it.each([
    [' 2 ', 2],
    ['0.001', 0.001],
    ['1e3', 1000],
  ])('the quantity text %p is read with Number(): %p', async (typed, quantity) => {
    const { user, onUpdate } = renderRow();
    await openEditor(user);
    await typeQuantity(user, typed);
    await user.click(saveButton());
    expect(onUpdate.mock.calls[0][1].quantity).toBe(quantity);
  });

  it('saving unchanged values still sends them (one request, the three keys)', async () => {
    const { user, onUpdate } = renderRow();
    await openEditor(user);
    await user.click(saveButton());
    expect(onUpdate.mock.calls).toStrictEqual([['item-42', { quantity: 2.5, unit: 'l', note: 'semi-skimmed' }]]);
  });
});

describe('ListItemRow: pressing Enter submits the form', () => {
  it.each([
    ['Quantity', () => quantityField()],
    ['Note', () => noteField()],
  ])('Enter in the %s field saves', async (_label, field) => {
    const { user, onUpdate } = renderRow();
    await openEditor(user);
    await typeQuantity(user, '4');
    await user.type(field(), '{Enter}');
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0]).toStrictEqual(['item-42', { quantity: 4, unit: 'l', note: 'semi-skimmed' }]);
    expect(screen.queryByLabelText('Quantity')).not.toBeInTheDocument();
  });

  it('Enter with an invalid quantity shows the message and sends nothing', async () => {
    const { user, onUpdate } = renderRow();
    await openEditor(user);
    await typeQuantity(user, '0');
    await user.keyboard('{Enter}');
    expect(onUpdate).not.toHaveBeenCalled();
    expect(alertText()).toBe(QUANTITY_ERROR);
  });

  it('Enter twice while the save runs sends one request', async () => {
    const pending = deferred();
    const onUpdate = jest.fn(() => pending.promise);
    const { user } = renderRow(makeItem(), { onUpdate });
    await openEditor(user);
    await user.type(noteField(), '{Enter}');
    await user.keyboard('{Enter}');
    await user.click(saveButton());
    expect(onUpdate).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve());
  });
});

describe('ListItemRow: Cancel', () => {
  it('leaves edit mode without calling onUpdate', async () => {
    const { user, onUpdate, onRemove } = renderRow();
    await openEditor(user);
    await typeQuantity(user, '9');
    await user.click(cancelButton());
    expect(onUpdate).not.toHaveBeenCalled();
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Quantity')).not.toBeInTheDocument();
    expect(screen.getByText('2.5 l · semi-skimmed')).toBeInTheDocument();
  });

  it('restores the old values: edits typed before a Cancel are not kept when the form opens again', async () => {
    const { user } = renderRow();
    await openEditor(user);
    await typeQuantity(user, '9');
    await user.selectOptions(unitSelect(), 'kg');
    await user.clear(noteField());
    await user.type(noteField(), 'changed');
    await user.click(cancelButton());
    await openEditor(user);
    expect(quantityField().value).toBe('2.5');
    expect(unitSelect().value).toBe('l');
    expect(noteField().value).toBe('semi-skimmed');
  });

  it('the form opens with the item as it is now (it changed since the last time)', async () => {
    const { user, rerenderRow } = renderRow();
    await openEditor(user);
    await user.click(cancelButton());
    rerenderRow(makeItem({ quantity: 6, unit: 'kg', note: null })); // another household member edited it
    await openEditor(user);
    expect(quantityField().value).toBe('6');
    expect(unitSelect().value).toBe('kg');
    expect(noteField().value).toBe('');
  });

  it('typed edits live in the row: a refresh of the item while the form is open does not overwrite them', async () => {
    const { user, rerenderRow } = renderRow();
    await openEditor(user);
    await typeQuantity(user, '7');
    rerenderRow(makeItem({ quantity: 6 }));
    expect(quantityField().value).toBe('7');
  });

  it('clears an error message (D-261)', async () => {
    const { user } = renderRow();
    await openEditor(user);
    await typeQuantity(user, '0');
    await user.click(saveButton());
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await user.click(cancelButton());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('ListItemRow: an invalid quantity', () => {
  it.each([
    ['0', 'zero'],
    ['', 'blank'],
    ['abc', 'text'],
    ['   ', 'only spaces'],
    ['-1', 'negative'],
    ['1,5', 'a decimal comma'],
    ['Infinity', 'not finite'],
    ['2 kg', 'a number and a unit'],
  ])('%p (%s): the message, no call, still in edit mode', async (typed) => {
    const { user, onUpdate } = renderRow();
    await openEditor(user);
    await typeQuantity(user, typed);
    await user.click(saveButton());
    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(QUANTITY_ERROR);
    expect(alertText()).toBe(QUANTITY_ERROR);
    expect(quantityField()).toBeInTheDocument();
    expect(quantityField().value).toBe(typed);
  });

  it('marks the Quantity field invalid and points it at the message, then focuses it (D-278)', async () => {
    const { user } = renderRow();
    await openEditor(user);
    await typeQuantity(user, 'abc');
    await user.click(saveButton());
    expect(quantityField()).toHaveAttribute('aria-invalid', 'true');
    expect(quantityField()).toHaveAccessibleDescription(QUANTITY_ERROR);
    expect(quantityField()).toHaveFocus();
  });

  it('after fixing it, the save goes through and the message is gone', async () => {
    const { user, onUpdate } = renderRow();
    await openEditor(user);
    await typeQuantity(user, '0');
    await user.click(saveButton());
    await typeQuantity(user, '2');
    await user.click(saveButton());
    expect(onUpdate.mock.calls).toStrictEqual([['item-42', { quantity: 2, unit: 'l', note: 'semi-skimmed' }]]);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('ListItemRow: the largest quantity (D-279)', () => {
  it.each(['9999999.999', '9999999', ' 9999999.999 '])('%p is accepted and sent', async (typed) => {
    const { user, onUpdate } = renderRow();
    await openEditor(user);
    await typeQuantity(user, typed);
    await user.click(saveButton());
    expect(onUpdate.mock.calls[0][1].quantity).toBe(Number(typed));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['9999999.9991', 'above by less than a thousandth (compared before rounding, like the server)'],
    ['10000000', 'ten million'],
    ['1e9', 'a billion'],
  ])('%p (%s): its own message, no call, still editing, the field marked invalid', async (typed) => {
    const { user, onUpdate } = renderRow();
    await openEditor(user);
    await typeQuantity(user, typed);
    await user.click(saveButton());
    expect(onUpdate).not.toHaveBeenCalled();
    expect(alertText()).toBe(QUANTITY_TOO_HIGH);
    expect(quantityField()).toHaveAttribute('aria-invalid', 'true');
    expect(quantityField()).toHaveAccessibleDescription(QUANTITY_TOO_HIGH);
    expect(quantityField()).toHaveFocus();
  });

  it("agrees with the server's limit: its maximum is sent, a thousandth more is refused", async () => {
    const { user, onUpdate } = renderRow();
    await openEditor(user);
    await typeQuantity(user, String(SERVER_MAX_QUANTITY + 0.001));
    await user.click(saveButton());
    expect(alertText()).toBe(QUANTITY_TOO_HIGH);
    await typeQuantity(user, String(SERVER_MAX_QUANTITY));
    await user.click(saveButton());
    expect(onUpdate.mock.calls).toStrictEqual([['item-42', { quantity: SERVER_MAX_QUANTITY, unit: 'l', note: 'semi-skimmed' }]]);
  });

  it('Infinity keeps the spec message (not finite), not the limit message', async () => {
    const { user } = renderRow();
    await openEditor(user);
    await typeQuantity(user, 'Infinity');
    await user.click(saveButton());
    expect(alertText()).toBe(QUANTITY_ERROR);
  });
});

describe('ListItemRow: while a save is pending', () => {
  async function startSave() {
    const pending = deferred();
    const onUpdate = jest.fn(() => pending.promise);
    const view = renderRow(makeItem(), { onUpdate });
    await openEditor(view.user);
    await typeQuantity(view.user, '3');
    await view.user.click(saveButton());
    return { ...view, pending, onUpdate };
  }

  it('Quantity, Unit, Note, Save and Cancel are disabled, and Save is busy', async () => {
    const { pending } = await startSave();
    expect(quantityField()).toBeDisabled();
    expect(unitSelect()).toBeDisabled();
    expect(noteField()).toBeDisabled();
    expect(saveButton()).toBeDisabled();
    expect(saveButton()).toHaveAttribute('aria-busy', 'true');
    expect(cancelButton()).toBeDisabled();
    expect(checkbox()).toBeDisabled();
    await act(async () => pending.resolve());
  });

  it('the row stays in edit mode until the save settles', async () => {
    const { pending } = await startSave();
    expect(quantityField()).toBeInTheDocument();
    expect(editButton()).not.toBeInTheDocument();
    await act(async () => pending.resolve());
    expect(screen.queryByLabelText('Quantity')).not.toBeInTheDocument();
  });

  it('if it fails: still in edit mode, the form enabled again, the message shown, the typed value kept', async () => {
    const { pending } = await startSave();
    await act(async () => pending.reject(new Error('quantity: must be greater than 0 (at least 0.001)')));
    expect(alertText()).toBe('quantity: must be greater than 0 (at least 0.001)');
    expect(quantityField()).toBeEnabled();
    expect(quantityField().value).toBe('3');
    expect(unitSelect()).toBeEnabled();
    expect(noteField()).toBeEnabled();
    expect(saveButton()).toBeEnabled();
    expect(saveButton()).not.toHaveAttribute('aria-busy');
    expect(cancelButton()).toBeEnabled();
  });

  it('if it fails without a message: "Could not save the changes."', async () => {
    const { pending } = await startSave();
    await act(async () => pending.reject(undefined));
    expect(alertText()).toBe('Could not save the changes.');
  });

  it('a toggle while the form is open disables the form too, without marking Save as busy (D-277)', async () => {
    const pending = deferred();
    const { user } = renderRow(makeItem(), { onUpdate: jest.fn(() => pending.promise) });
    await openEditor(user);
    await user.click(checkbox());
    expect(quantityField()).toBeDisabled();
    expect(saveButton()).toBeDisabled();
    expect(saveButton()).not.toHaveAttribute('aria-busy');
    expect(cancelButton()).toBeDisabled();
    await act(async () => pending.resolve());
    expect(quantityField()).toBeEnabled();
    expect(quantityField()).toBeInTheDocument(); // a toggle does not close the form
  });
});

describe('ListItemRow: focus (D-278)', () => {
  it('Edit moves the focus to Quantity, with its text selected', async () => {
    const { user } = renderRow();
    await openEditor(user);
    expect(quantityField()).toHaveFocus();
    expect(quantityField().selectionStart).toBe(0);
    expect(quantityField().selectionEnd).toBe('2.5'.length);
  });

  it('Cancel puts the focus back on Edit', async () => {
    const { user } = renderRow();
    await openEditor(user);
    await user.click(cancelButton());
    expect(editButton()).toHaveFocus();
  });

  it('a successful save puts the focus back on Edit', async () => {
    const { user } = renderRow();
    await openEditor(user);
    await user.type(quantityField(), '{Enter}');
    expect(editButton()).toHaveFocus();
  });

  it('a control that lost the focus while disabled gets it back when the request ends', async () => {
    const pending = deferred();
    const { user } = renderRow(makeItem(), { onUpdate: jest.fn(() => pending.promise) });
    await user.click(checkbox());
    expect(checkbox()).toHaveFocus();
    // Chromium drops the focus from a focused control that becomes disabled (checked, D-278). jsdom ignores
    // blur() on a disabled element, so the loss is reproduced by focusing a stand-in and removing it.
    act(() => {
      const standIn = document.createElement('button');
      document.body.appendChild(standIn);
      standIn.focus();
      standIn.remove();
    });
    expect(document.body).toHaveFocus();
    await act(async () => pending.resolve());
    expect(checkbox()).toHaveFocus();
  });

  it('...but not if the user has moved on to something else meanwhile', async () => {
    const pending = deferred();
    const { user } = renderRow(makeItem(), { onUpdate: jest.fn(() => pending.promise) });
    const elsewhere = document.createElement('button');
    document.body.appendChild(elsewhere);
    await user.click(checkbox());
    act(() => elsewhere.focus());
    await act(async () => pending.resolve());
    expect(elsewhere).toHaveFocus();
    elsewhere.remove();
  });

  it('nothing takes the focus when the row first appears', () => {
    renderRow();
    expect(document.body).toHaveFocus();
  });
});
