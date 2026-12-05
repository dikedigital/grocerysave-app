import React, { useId } from 'react';
import type { PlanStore, Store } from '../../models';
import { formatMoney } from '../../utils/money';
import { formatQuantity } from '../comparison/format';
import { cardClass } from '../comparison/styles';

interface PlanStoreCardProps {
  planStore: PlanStore;
  store: Store | undefined;
  /** 1-based position in the route, when the plan has one. */
  stopNumber: number | null;
}

const numberCell = 'py-1.5 pl-3 text-right tabular-nums';

/**
 * What to buy at one store of a plan, with the subtotal (TECH_SPEC 7.2.7). The article is named by its
 * heading, the plain store name (as StoreCard, D-240). The stop number is a small badge with
 * `role="img"` so that its name "Stop 2" is announced (D-250); the same green disc as the route's stop
 * list. Quantities, prices and totals are shown as given, never recomputed.
 */
const PlanStoreCard: React.FC<PlanStoreCardProps> = ({ planStore, store, stopNumber }) => {
  const headingId = useId();
  const heading = store ? store.name : planStore.storeId;

  return (
    <article aria-labelledby={headingId} className={`${cardClass} p-4`}>
      <header className="flex items-start gap-3">
        {stopNumber !== null && (
          <span
            role="img"
            aria-label={`Stop ${stopNumber}`}
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-green-700 text-sm font-bold text-white"
          >
            {stopNumber}
          </span>
        )}
        <div className="min-w-0">
          <h3 id={headingId} className="break-words font-semibold text-gray-900">
            {heading}
          </h3>
          {store && <p className="break-words text-sm text-gray-600">{`${store.chainName} · ${store.address}, ${store.city}`}</p>}
        </div>
      </header>

      <table className="mt-3 w-full text-sm">
        <caption className="sr-only">{`Items to buy at ${heading}`}</caption>
        <thead>
          <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
            <th scope="col" className="py-1.5 text-left font-medium">
              Item
            </th>
            <th scope="col" className="py-1.5 pl-3 text-right font-medium">
              Qty
            </th>
            <th scope="col" className="py-1.5 pl-3 text-right font-medium">
              Unit price
            </th>
            <th scope="col" className="py-1.5 pl-3 text-right font-medium">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {planStore.lines.map((line, index) => (
            <tr key={`${line.key}-${index}`} className="border-b border-gray-100">
              <th scope="row" className="break-words py-1.5 text-left font-normal text-gray-900">
                {line.label}
              </th>
              <td className={`${numberCell} text-gray-700`}>{formatQuantity(line.quantity)}</td>
              <td className={`${numberCell} text-gray-700`}>{formatMoney(line.unitPrice)}</td>
              <td className={`${numberCell} text-gray-900`}>{formatMoney(line.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={3} className="pt-2 text-left font-semibold text-gray-900">
              Subtotal
            </th>
            <td className={`${numberCell} pt-2 font-semibold text-gray-900`}>{formatMoney(planStore.subtotal)}</td>
          </tr>
        </tfoot>
      </table>
    </article>
  );
};

export default PlanStoreCard;
