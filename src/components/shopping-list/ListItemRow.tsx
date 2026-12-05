import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, Check, Pencil, Trash2 } from 'lucide-react';
import type { ItemPatch } from '../../services/api';
import type { ListItem } from '../../models';
import { ITEM_UNITS } from '../../config/constants';
import { errorMessage } from '../../config/errors';
import { selectClass } from '../comparison/styles';
import Button from '../ui/Button';
import Input from '../ui/Input';
import { formatQuantity } from './format';

interface ListItemRowProps {
  item: ListItem;
  /** Each handler rejects when the API refuses; the row shows the message. */
  onUpdate: (itemId: string, patch: ItemPatch) => Promise<void>;
  onRemove: (itemId: string) => Promise<void>;
}

type Action = 'toggle' | 'remove' | 'save';

/** Shown when a request fails without a message of its own (TECH_SPEC 7.3.5). */
const FALLBACK: Record<Action, string> = {
  toggle: 'Could not update the item.',
  remove: 'Could not delete the item.',
  save: 'Could not save the changes.',
};
const QUANTITY_ERROR = 'Quantity must be a number greater than zero.';
/**
 * The server's largest quantity (`MAX_QUANTITY`, server/src/routes/items.ts: `numeric(10,3)`). Not in 7.3.5:
 * added by the product owner (D-279) so that the form does not send a quantity the server refuses. A test
 * checks it against the server's constant.
 */
const MAX_QUANTITY = 9_999_999.999;
const QUANTITY_TOO_HIGH = 'Quantity must be 9,999,999.999 or less.';
/** The server's limit (`MAX_NOTE_LENGTH`), as in the add form. */
const NOTE_MAX_LENGTH = 200;

interface Draft {
  quantity: string;
  unit: string;
  note: string;
}

/** Where the focus goes after the next render (decision D-278). */
type FocusTarget = 'quantity' | 'edit' | HTMLElement;

const iconButton =
  'rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 disabled:pointer-events-none disabled:opacity-50';

/**
 * One item of an open list (TECH_SPEC 7.3.5): a completed toggle, inline editing and removal. The row
 * never changes `item`; the parent re-renders it. Each action is one request; while it runs the row is
 * busy (its controls disabled), and a failure is shown in the row's alert.
 */
const ListItemRow: React.FC<ListItemRowProps> = ({ item, onUpdate, onRemove }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>({ quantity: '', unit: '', note: '' });
  const [pending, setPending] = useState<Action | null>(null);
  const [error, setError] = useState<{ text: string; quantity: boolean } | null>(null);
  // While busy every control is disabled, so a second request cannot start (no separate guard needed).
  const busy = pending !== null;

  const id = useId();
  const errorId = `${id}-error`;
  const rowRef = useRef<HTMLLIElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const quantityRef = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<FocusTarget | null>(null);

  // Applies a focus move requested by a handler, once the render it caused is on screen.
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    if (target === 'quantity') {
      quantityRef.current?.focus();
      quantityRef.current?.select();
    } else if (target === 'edit') {
      editRef.current?.focus();
    } else if (target.isConnected && (document.activeElement === null || document.activeElement === document.body)) {
      // A browser drops the focus from a control that becomes disabled (Chromium does); give it back, unless
      // the user has moved on meanwhile.
      target.focus();
    }
  });

  /** Runs one request: busy from the call until it settles, a message if it fails. */
  const run = async (action: Action, request: () => Promise<void>, onSuccess?: () => void) => {
    const focused = document.activeElement;
    const before = focused instanceof HTMLElement && rowRef.current?.contains(focused) ? focused : null;
    setPending(action);
    setError(null); // a new request clears an earlier message
    try {
      await request();
      onSuccess?.();
    } catch (caught) {
      setError({ text: errorMessage(caught, FALLBACK[action]), quantity: false });
    } finally {
      setPending(null);
      if (!pendingFocus.current && before) pendingFocus.current = before;
    }
  };

  const toggle = () => void run('toggle', () => onUpdate(item.id, { completed: !item.completed }));
  const remove = () => void run('remove', () => onRemove(item.id));

  const openEditor = () => {
    // Reset from the current item every time (edits typed before a Cancel are not kept).
    setDraft({ quantity: formatQuantity(item.quantity), unit: item.unit, note: item.note ?? '' });
    setEditing(true);
    pendingFocus.current = 'quantity';
  };

  const closeEditor = () => {
    setEditing(false);
    setError(null); // decision D-261
    pendingFocus.current = 'edit';
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const quantity = Number(draft.quantity);
    // The spec's rule first (so Infinity gets its message); then the limit, compared before any rounding,
    // like the server (9999999.9991 is too high).
    const problem = !Number.isFinite(quantity) || quantity <= 0 ? QUANTITY_ERROR : quantity > MAX_QUANTITY ? QUANTITY_TOO_HIGH : null;
    if (problem) {
      setError({ text: problem, quantity: true });
      pendingFocus.current = 'quantity';
      return;
    }
    const note = draft.note.trim();
    const patch: ItemPatch = { quantity, unit: draft.unit, note: note === '' ? null : note };
    void run('save', () => onUpdate(item.id, patch), () => {
      setEditing(false);
      pendingFocus.current = 'edit';
    });
  };

  // ITEM_UNITS in order, then the item's own unit if it is not one of them (and the draft's, should a
  // refresh change the item's unit while the form is open, so that the select always shows its value).
  const units: string[] = [...ITEM_UNITS];
  for (const extra of [item.unit, draft.unit]) if (extra && !units.includes(extra)) units.push(extra);

  const details = `${formatQuantity(item.quantity)} ${item.unit}${item.note ? ` · ${item.note}` : ''}`;

  return (
    <li ref={rowRef} className="rounded-lg bg-white p-3 shadow-sm">
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={item.completed}
          aria-label={`${item.completed ? 'Uncheck' : 'Check'} ${item.name}`}
          disabled={busy}
          onClick={toggle}
          className={`mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded border-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-1 disabled:opacity-50 ${
            item.completed ? 'border-green-600 bg-green-600 text-white' : 'border-gray-300 bg-white hover:border-green-500'
          }`}
        >
          {item.completed && <Check className="h-4 w-4" aria-hidden="true" />}
        </button>

        <div className="min-w-0 flex-1">
          <p className={`break-words font-medium ${item.completed ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
            {item.name}
          </p>
          {!editing && <p className="break-words text-sm text-gray-600">{details}</p>}
          {item.productId === null && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
              No price data for this item
            </p>
          )}

          {editing && (
            <form onSubmit={save} noValidate className="mt-2 space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[6rem_8rem_1fr]">
                <Input
                  ref={quantityRef}
                  label="Quantity"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={draft.quantity}
                  onChange={(event) => setDraft((current) => ({ ...current, quantity: event.target.value }))}
                  disabled={busy}
                  aria-invalid={error?.quantity ? true : undefined}
                  aria-describedby={error?.quantity ? errorId : undefined}
                />
                <div className="space-y-1">
                  <label htmlFor={`${id}-unit`} className="block text-sm font-medium text-gray-700">
                    Unit
                  </label>
                  <select
                    id={`${id}-unit`}
                    value={draft.unit}
                    onChange={(event) => setDraft((current) => ({ ...current, unit: event.target.value }))}
                    disabled={busy}
                    className={selectClass}
                  >
                    {units.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <Input
                    label="Note"
                    type="text"
                    autoComplete="off"
                    maxLength={NOTE_MAX_LENGTH}
                    value={draft.note}
                    onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
                    disabled={busy}
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="submit" size="sm" isLoading={pending === 'save'} disabled={busy}>
                  Save
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={closeEditor} disabled={busy}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>

        {!editing && (
          <div className="flex flex-shrink-0 gap-1">
            <button
              ref={editRef}
              type="button"
              aria-label={`Edit ${item.name}`}
              title={`Edit ${item.name}`}
              disabled={busy}
              onClick={openEditor}
              className={iconButton}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`Delete ${item.name}`}
              title={`Delete ${item.name}`}
              disabled={busy}
              onClick={remove}
              className={`${iconButton} hover:!bg-red-50 hover:!text-red-600`}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {error && (
        <p id={errorId} role="alert" className="mt-2 text-sm text-red-600">
          {error.text}
        </p>
      )}
    </li>
  );
};

export default ListItemRow;
