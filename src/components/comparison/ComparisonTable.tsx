import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ComparisonResponse, ComparisonRow, StoreTotal } from '../../models';
import { formatMoney, formatPct } from '../../utils/money';
import { formatMoneyDelta, formatPctDelta, formatQuantity } from './format';
import { heatColor } from './heatColor';
import type { Heat } from './heatColor';
import { focusRing } from './styles';

interface ComparisonTableProps {
  data: ComparisonResponse;
  /** Key of the row whose price history is open. */
  selectedKey: string | null;
  onSelectRow: (row: ComparisonRow) => void;
}

/** The "no value" mark (U+2014). */
const DASH = '—';
const SUMMARY_HEADERS = ['Average', 'High', 'Low', 'Savings', '%'] as const;

const cellBase = 'whitespace-nowrap border-b border-gray-200 px-3 py-2 text-right tabular-nums';
const summaryCell = `${cellBase} bg-gray-50 text-gray-700`;
// Minimum widths keep labels and store names from being squeezed into narrow columns: the matrix
// scrolls sideways instead (D-242). The Item column is capped so that it cannot fill a phone screen.
const rowHeaderBase =
  'sticky left-0 z-10 min-w-[10rem] max-w-[14rem] border-b border-r border-gray-200 px-3 py-2 text-left align-top font-medium text-gray-900';
const columnHeaderBase =
  'sticky top-0 z-20 border-b border-gray-300 bg-gray-50 px-3 py-2 text-right align-bottom text-sm font-semibold text-gray-700';

/** Screen-reader-only rank text: a space then "(lowest price)" or "(highest price)"; nothing for middle. */
function rankText(heat: Heat): string {
  if (heat.rank === 'lowest') return ' (lowest price)';
  if (heat.rank === 'highest') return ' (highest price)';
  return '';
}

/** Not sold here (or no total): a dash for the eye, "not sold here" for the ear; never coloured. */
const UnavailableCell: React.FC = () => (
  <td className={`${cellBase} bg-gray-100 text-gray-400`}>
    <span aria-hidden="true">{DASH}</span>
    <span className="sr-only">not sold here</span>
  </td>
);

/** A money amount on the heat scale (inline style) with its rank for screen readers. */
const HeatCell: React.FC<{ amount: number; heat: Heat }> = ({ amount, heat }) => {
  const rank = rankText(heat);
  return (
    <td className={cellBase} style={heat.style}>
      {formatMoney(amount)}
      {rank && <span className="sr-only">{rank}</span>}
    </td>
  );
};

/** A summary column cell: plain text, never coloured. */
const SummaryCell: React.FC<{ text: string }> = ({ text }) => <td className={summaryCell}>{text}</td>;

const moneyOrDash = (value: number | null) => (value === null ? DASH : formatMoney(value));

/**
 * The price matrix (TECH_SPEC 7.1.6): items down, stores across, heat-coloured per row, with summary
 * columns on the right and the total and comparison rows in the footer. Scrolls inside its own
 * focusable region, with a sticky first column and header row (D-242).
 */
const ComparisonTable: React.FC<ComparisonTableProps> = (props) => {
  const { data, selectedKey, onSelectRow } = props;
  const { storeIds, rows, storeTotals, summary } = data.result;
  const storeById = new Map(data.stores.map((store) => [store.id, store]));
  const totalById = new Map(storeTotals.map((total) => [total.storeId, total]));
  const labelByKey = new Map(rows.map((row) => [row.key, row.label]));

  // The Total cost row is coloured among the complete stores only: an incomplete store looks cheap
  // because it sells fewer items.
  const completeTotals = storeTotals.filter((total) => total.complete).map((total) => total.total);
  const totalLow = Math.min(...completeTotals);
  const totalHigh = Math.max(...completeTotals);

  const priceCell = (row: ComparisonRow, storeId: string) => {
    const lineTotal = row.lineTotals[storeId];
    if (lineTotal === null || lineTotal === undefined || row.low === null || row.high === null) {
      return <UnavailableCell key={storeId} />;
    }
    return <HeatCell key={storeId} amount={lineTotal} heat={heatColor(lineTotal, row.low, row.high)} />;
  };

  const totalCell = (storeId: string) => {
    const total = totalById.get(storeId);
    if (!total) return <UnavailableCell key={storeId} />;
    if (total.complete) {
      return <HeatCell key={storeId} amount={total.total} heat={heatColor(total.total, totalLow, totalHigh)} />;
    }
    // Incomplete: never coloured, no rank; what it misses instead ("missing 1" + hidden ": Eggs").
    const labels = total.missingKeys.map((key) => labelByKey.get(key) ?? key).join(', ');
    return (
      <td key={storeId} className={`${cellBase} bg-amber-50 text-gray-900`}>
        {formatMoney(total.total)}{' '}
        <span className="block text-xs font-normal text-amber-800">
          missing {total.missingKeys.length}
          <span className="sr-only">: {labels}</span>
        </span>
      </td>
    );
  };

  const deltaCell = (storeId: string, pick: (total: StoreTotal) => [number, number]) => {
    const total = totalById.get(storeId);
    if (!total) {
      return (
        <td key={storeId} className={`${cellBase} text-gray-400`}>
          {DASH}
        </td>
      );
    }
    const [money, pct] = pick(total);
    return (
      <td key={storeId} className={`${cellBase} font-normal text-gray-700`}>
        <span className="block">{formatMoneyDelta(money)}</span>{' '}
        <span className="block text-xs text-gray-500">{formatPctDelta(pct)}</span>
      </td>
    );
  };

  return (
    <div
      role="region"
      aria-label="Price matrix"
      tabIndex={0}
      // relative: the visually hidden texts (sr-only, position absolute) stay inside this scrolling frame;
      // without it they widened the whole page on a phone (client iteration 2, D-253).
      className={`relative max-h-[75vh] overflow-auto rounded-lg border border-gray-200 bg-white shadow-sm ${focusRing}`}
    >
      <table className="min-w-full border-separate border-spacing-0 text-sm">
        <caption className="sr-only">
          Line totals per store for each list item, with the lowest price of each row highlighted.
        </caption>
        <thead>
          <tr>
            <th scope="col" className={`${columnHeaderBase} left-0 z-30 border-r text-left`}>
              Item
            </th>
            {storeIds.map((storeId) => {
              const store = storeById.get(storeId);
              return (
                <th key={storeId} scope="col" className={`${columnHeaderBase} min-w-[8rem]`}>
                  <span className="block text-gray-900">{store ? store.name : storeId}</span>
                  {store && (
                    <>
                      {' '}
                      <span className="block text-xs font-normal text-gray-500">{store.chainName}</span>
                    </>
                  )}
                  {storeId === summary.cheapestStoreId && (
                    <>
                      {' '}
                      <span className="mt-1 inline-block rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">
                        Cheapest
                      </span>
                    </>
                  )}
                </th>
              );
            })}
            {SUMMARY_HEADERS.map((header) => (
              <th key={header} scope="col" className={columnHeaderBase}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const selected = row.key === selectedKey;
            const priced = row.average !== null;
            return (
              <tr key={row.key}>
                {/* The selected row is marked by more than colour: a thick bar on the left and the
                    button's chevron pointing down (D-245); aria-expanded says it to screen readers. */}
                <th
                  scope="row"
                  className={`${rowHeaderBase} ${selected ? 'border-l-4 border-l-green-700 bg-green-50' : 'bg-white'}`}
                >
                  {row.productId !== null ? (
                    <button
                      type="button"
                      aria-label={`Price history for ${row.label}`}
                      aria-expanded={selected}
                      onClick={() => onSelectRow(row)}
                      className={`inline-flex items-start gap-1 rounded text-left font-medium text-green-800 hover:text-green-950 ${focusRing}`}
                    >
                      {selected ? (
                        <ChevronDown className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
                      )}
                      <span className="underline decoration-dotted underline-offset-2">{row.label}</span>
                    </button>
                  ) : (
                    <span>{row.label}</span>
                  )}
                  {row.quantity !== 1 && (
                    <span className="ml-1 whitespace-nowrap text-xs font-normal text-gray-500">
                      ×{formatQuantity(row.quantity)}
                    </span>
                  )}
                  {row.productId === null && (
                    <>
                      {' '}
                      <span className="block text-xs font-normal italic text-gray-500">no product match</span>
                    </>
                  )}
                </th>
                {storeIds.map((storeId) => priceCell(row, storeId))}
                <SummaryCell text={moneyOrDash(row.average)} />
                <SummaryCell text={moneyOrDash(row.high)} />
                <SummaryCell text={moneyOrDash(row.low)} />
                <SummaryCell text={priced ? formatMoney(row.savings) : DASH} />
                <SummaryCell text={priced ? formatPct(row.savingsPct) : DASH} />
              </tr>
            );
          })}
        </tbody>
        <tfoot className="font-semibold">
          <tr>
            <th scope="row" className={`${rowHeaderBase} bg-gray-50`}>
              Total cost
            </th>
            {storeIds.map((storeId) => totalCell(storeId))}
            <SummaryCell text={formatMoney(summary.averageTotal)} />
            <SummaryCell text={formatMoney(summary.highTotal)} />
            <SummaryCell text={formatMoney(summary.optimalTotal)} />
            <SummaryCell text={formatMoney(summary.savings)} />
            <SummaryCell text={formatPct(summary.savingsPct)} />
          </tr>
          <tr>
            <th scope="row" className={`${rowHeaderBase} bg-gray-50`}>
              vs optimal
            </th>
            {storeIds.map((storeId) => deltaCell(storeId, (total) => [total.vsOptimal, total.vsOptimalPct]))}
            <td colSpan={SUMMARY_HEADERS.length} className={`${cellBase} bg-gray-50`} />
          </tr>
          <tr>
            <th scope="row" className={`${rowHeaderBase} bg-gray-50`}>
              vs cheapest store
            </th>
            {storeIds.map((storeId) =>
              deltaCell(storeId, (total) => [total.vsCheapestStore, total.vsCheapestStorePct]),
            )}
            <td colSpan={SUMMARY_HEADERS.length} className={`${cellBase} bg-gray-50`} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default ComparisonTable;
