import React, { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart2, FolderOpen, Route, Trash2, Users } from 'lucide-react';
import type { ShoppingList } from '../../models';
import { linkOutlineClass } from '../comparison/styles';
import Button from '../ui/Button';
import { formatDate } from './format';

interface ListCardProps {
  list: ShoppingList;
  /** Name of the household the list is shared with, when it is known. */
  householdName?: string;
  /** Only the owner can delete a list. */
  canDelete: boolean;
  deleting: boolean;
  onDelete: (list: ShoppingList) => void;
}

/** How many item names the card shows. */
const PREVIEW_SIZE = 3;

/** A smaller version of the outline link button, for the card's three links. */
const cardLink = `${linkOutlineClass} !h-9 !px-3 text-sm`;

/**
 * The summary card of one shopping list on the lists page (TECH_SPEC 7.3.3). Deleting takes two steps:
 * the first click only asks for confirmation; `onDelete` is called by the second ("Confirm deleting").
 */
const ListCard: React.FC<ListCardProps> = ({ list, householdName, canDelete, deleting, onDelete }) => {
  // Kept here, not derived from `deleting`: a deletion starting (deleting false -> true) must not leave it.
  const [confirming, setConfirming] = useState(false);
  const deleteRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const switched = useRef(false);
  const headingId = useId();

  // The button that had focus is replaced, so focus moves with the switch instead of falling back to the
  // page (decision D-272): to Cancel, the safe choice, when asking; back to Delete when the question is
  // dismissed. Nothing moves on the first render.
  useEffect(() => {
    if (!switched.current) return;
    (confirming ? cancelRef : deleteRef).current?.focus();
  }, [confirming]);
  const switchTo = (next: boolean) => {
    switched.current = true;
    setConfirming(next);
  };

  const total = list.items.length;
  const completed = list.items.filter((item) => item.completed).length;
  const progress = total === 0 ? 0 : Math.round((completed / total) * 100);
  const preview = list.items.slice(0, PREVIEW_SIZE);
  const hidden = total - preview.length;

  return (
    <article aria-labelledby={headingId} className="flex h-full flex-col rounded-lg bg-white p-5 shadow-md">
      <div className="flex items-start justify-between gap-3">
        <h3 id={headingId} className="min-w-0 break-words text-lg font-semibold text-gray-900">
          <Link
            to={`/lists/${list.id}`}
            className="rounded hover:text-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500"
          >
            {list.name}
          </Link>
        </h3>
        {list.householdId !== null && (
          <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">
            <Users className="h-3 w-3" aria-hidden="true" />
            {householdName ? `Shared · ${householdName}` : 'Shared'}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-gray-500">{`Updated ${formatDate(list.updatedAt)}`}</p>

      <div className="mt-4">
        <div className="flex items-baseline justify-between text-sm">
          <p className="text-gray-700">{`${total} ${total === 1 ? 'item' : 'items'} · ${completed} done`}</p>
          <p className="font-medium text-gray-900">{`${progress}%`}</p>
        </div>
        <div
          role="progressbar"
          aria-label={`${list.name} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="mt-1 h-2 overflow-hidden rounded-full bg-gray-200"
        >
          <div className="h-full rounded-full bg-green-500" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="mt-4 flex-1 text-sm text-gray-600">
        {total === 0 ? (
          <p className="italic">No items yet</p>
        ) : (
          <>
            <ul className="space-y-0.5">
              {preview.map((item) => (
                <li key={item.id} className={`truncate ${item.completed ? 'text-gray-400 line-through' : ''}`}>
                  {item.name}
                </li>
              ))}
            </ul>
            {hidden > 0 && <p className="mt-1 text-gray-500">{`+${hidden} more`}</p>}
          </>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Link to={`/lists/${list.id}`} className={cardLink}>
          <FolderOpen className="h-4 w-4" aria-hidden="true" />
          Open
        </Link>
        <Link to={`/compare?list=${list.id}`} className={cardLink}>
          <BarChart2 className="h-4 w-4" aria-hidden="true" />
          Compare
        </Link>
        <Link to={`/plan?list=${list.id}`} className={cardLink}>
          <Route className="h-4 w-4" aria-hidden="true" />
          Plan
        </Link>

        {canDelete && (
          <div className="ml-auto flex items-center gap-2">
            {confirming ? (
              <>
                <span className="text-sm text-gray-700">Delete this list?</span>
                <Button
                  ref={cancelRef}
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={deleting}
                  onClick={() => switchTo(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  isLoading={deleting}
                  aria-label={`Confirm deleting ${list.name}`}
                  onClick={() => onDelete(list)}
                >
                  Delete
                </Button>
              </>
            ) : (
              <Button ref={deleteRef} type="button" variant="ghost" size="sm" onClick={() => switchTo(true)}>
                <Trash2 className="mr-1 h-4 w-4" aria-hidden="true" />
                Delete<span className="sr-only">{` ${list.name}`}</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

export default ListCard;
