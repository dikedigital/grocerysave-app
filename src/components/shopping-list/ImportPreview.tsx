import React from 'react';
import type { ParsedItem } from '../../models';
import { formatQuantity } from './format';

interface ImportPreviewProps {
  /** Parsed lines, or null when the preview could not be computed. */
  items: ParsedItem[] | null;
}

/** At most this many rows are drawn; the summary still counts every item (TECH_SPEC 7.3.4). */
const MAX_ROWS = 100;

const UNAVAILABLE = 'Preview unavailable. You can still upload; the server reads the list itself.';
const NOTHING = 'Nothing to import yet.';

const headerCell = 'sticky top-0 bg-gray-50 px-2 py-1.5 text-left text-xs font-medium uppercase tracking-wide text-gray-500';
const cell = 'px-2 py-1 align-top';

/**
 * Shows how pasted text or an uploaded CSV will be read, before anything is sent to the server
 * (TECH_SPEC 7.3.4). The first line is a polite live region, the same element in every state, so a
 * screen reader hears the count change while the user types (decision D-276); the table is outside it.
 */
const ImportPreview: React.FC<ImportPreviewProps> = ({ items }) => {
  const count = items?.length ?? 0;
  const message = items === null ? UNAVAILABLE : count === 0 ? NOTHING : `${count} ${count === 1 ? 'item' : 'items'} found`;
  const rows = items ? items.slice(0, MAX_ROWS) : [];
  const hidden = count - rows.length;

  return (
    <div className="space-y-2">
      <p role="status" className={`text-sm ${count > 0 ? 'font-medium text-gray-700' : 'text-gray-500'}`}>
        {message}
      </p>
      {rows.length > 0 && (
        // Scrolls inside its own frame (at most about ten rows high); focusable so that a keyboard can
        // scroll it, like the other tables (D-242, D-270). `relative` keeps the sr-only caption inside.
        <div
          role="region"
          aria-label="Import preview"
          tabIndex={0}
          className="relative max-h-64 overflow-auto rounded-md border border-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500"
        >
          <table className="w-full text-sm">
            <caption className="sr-only">Preview of the items that will be added</caption>
            <thead>
              <tr>
                <th scope="col" className={headerCell}>Item</th>
                <th scope="col" className={`${headerCell} !text-right`}>Qty</th>
                <th scope="col" className={headerCell}>Unit</th>
                <th scope="col" className={headerCell}>Note</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item, index) => (
                // Lines can repeat (two "milk" lines), so the position is the key; the rows never move.
                <tr key={index} className="border-t border-gray-100">
                  <td className={`${cell} break-words text-gray-900`}>{item.name}</td>
                  <td className={`${cell} whitespace-nowrap text-right tabular-nums text-gray-700`}>
                    {formatQuantity(item.quantity)}
                  </td>
                  <td className={`${cell} text-gray-700`}>{item.unit}</td>
                  <td className={`${cell} break-words text-gray-500`}>{item.note ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {hidden > 0 && <p className="text-xs text-gray-500">{`...and ${hidden} more not shown.`}</p>}
    </div>
  );
};

export default ImportPreview;
