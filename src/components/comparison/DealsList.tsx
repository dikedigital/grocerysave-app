import React, { useId, useMemo } from 'react';
import { Tag, TrendingDown } from 'lucide-react';
import type { DealView } from '../../models';
import { formatMoney, formatPct } from '../../utils/money';
import { formatFeedDate } from './format';
import { cardClass, focusRing } from './styles';

/**
 * The table of current price drops (TECH_SPEC 7.3.6): biggest drop first, equal drops in the order
 * received. The props are never reordered: the rows are sorted from a copy.
 */

const COLUMNS = ['Product', 'Store', 'Was', 'Now', 'Drop', 'Since'] as const;

/** Less side padding below 768 px: 48 px over six columns, so the table fits a small phone held sideways (D-275). */
const cellPadding = 'px-2 py-2 md:px-3';
const cell = `${cellPadding} align-top`;
/** The product column stays in view while the others scroll sideways on a phone (like the price matrix, D-242). */
const stickyColumn = 'sticky left-0 z-10 bg-white';
const numberCell = `${cell} whitespace-nowrap text-right tabular-nums`;

/**
 * One deal. The row header is named by the product name alone (`aria-labelledby`), and the sale badge
 * is its description (`aria-describedby`): 7.3.6 asks for both a header named `productName` and an
 * `ON SALE` text inside it (decision D-259).
 */
const DealRow: React.FC<{ deal: DealView }> = ({ deal }) => {
  const id = useId();
  const nameId = `${id}-name`;
  const saleId = `${id}-sale`;
  return (
    <tr className="border-t border-gray-100">
      <th
        scope="row"
        aria-labelledby={nameId}
        aria-describedby={deal.onSale ? saleId : undefined}
        className={`${cell} ${stickyColumn} min-w-[10rem] text-left font-medium text-gray-900`}
      >
        <span id={nameId}>{deal.productName}</span>
        {deal.onSale && (
          <span className="ml-2 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
            <Tag className="h-3 w-3" aria-hidden="true" />
            <span id={saleId}>ON SALE</span>
          </span>
        )}
      </th>
      <td className={`${cell} min-w-[8rem] text-gray-700`}>{deal.storeName}</td>
      <td className={`${numberCell} text-gray-500`}>
        <span className="sr-only">Was </span>
        <span className="line-through">{formatMoney(deal.oldPrice)}</span>
      </td>
      <td className={`${numberCell} font-semibold text-gray-900`}>
        <span className="sr-only">Now </span>
        {formatMoney(deal.newPrice)}
      </td>
      <td className={`${numberCell} font-semibold text-green-700`}>
        <TrendingDown className="mr-1 inline h-4 w-4 align-text-bottom" aria-hidden="true" />
        <span className="sr-only">Down </span>
        {formatPct(deal.dropPct)}
      </td>
      <td className={`${cell} whitespace-nowrap text-gray-600`}>{formatFeedDate(deal.date)}</td>
    </tr>
  );
};

/** Current price drops, biggest drop first. */
const DealsList: React.FC<{ deals: DealView[] }> = ({ deals }) => {
  // A copy: Array#sort works in place. It is stable, so equal drops keep the order received.
  const sorted = useMemo(() => [...deals].sort((a, b) => b.dropPct - a.dropPct), [deals]);

  return (
    <div>
      {/* Only on a phone held upright, where the six columns do not fit (decision D-275). A visual hint:
          screen readers move through the table cell by cell, so it is hidden from them. */}
      <p aria-hidden="true" className="mb-2 hidden text-xs text-gray-500 portrait:max-md:block">
        Turn your phone sideways, or scroll the table, to see every column.
      </p>
      {/* Scrolls sideways on a narrow screen; focusable so that a keyboard can scroll it (the cells are not
          focusable), like the price matrix (D-242). `relative` keeps the sr-only texts inside the frame (D-251). */}
      <div
        role="region"
        aria-label="Deals table"
        tabIndex={0}
        className={`relative overflow-x-auto ${cardClass} ${focusRing}`}
      >
        <table className="w-full text-sm">
          <caption className="sr-only">Current deals, sorted by price drop</caption>
          <thead>
            <tr className="text-xs uppercase tracking-wide text-gray-500">
              {COLUMNS.map((column, index) => (
                <th
                  key={column}
                  scope="col"
                  className={`${cellPadding} font-medium ${index === 0 ? stickyColumn : ''} ${index < 2 || index === 5 ? 'text-left' : 'text-right'}`}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((deal, index) => (
              // The index keeps keys unique even if the same deal arrives twice (a data error).
              <DealRow key={`${deal.storeId}-${deal.productId}-${deal.date}-${index}`} deal={deal} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DealsList;
