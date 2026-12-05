import React from 'react';
import { Trophy } from 'lucide-react';
import type { ShoppingPlan, Store } from '../../models';
import { formatMoney } from '../../utils/money';
import { formatDuration, formatKm } from '../comparison/format';
import { cardClass, focusRing } from '../comparison/styles';
import { countLabel, planStoreLabel } from './labels';
import { planKey } from './planKey';

interface StoreCountTableProps {
  plans: ShoppingPlan[];
  bestPlan: ShoppingPlan | null;
  /** planKey of the plan shown in detail. */
  selectedKey: string | null;
  storeById: Map<string, Store>;
  onSelect: (plan: ShoppingPlan) => void;
}

const DASH = '—';

const COLUMNS = ['Stores visited', 'Items', 'Travel distance', 'Travel time', 'Travel cost', 'Grand total'] as const;

const numberCell = 'whitespace-nowrap px-3 py-2.5 text-right tabular-nums';

/**
 * The best plan for each number of stores, side by side; pick a row to see it in detail (TECH_SPEC
 * 7.2.6). Best and selected rows are compared by planKey (the set of stores), not by object or order.
 * The table keeps no selection of its own: what is pressed follows `selectedKey` only, and a click on
 * the selected row still calls `onSelect`. The selected row is marked by more than colour: a bar on
 * the left, a filled button and the word "Showing" (D-251).
 */
const StoreCountTable: React.FC<StoreCountTableProps> = ({ plans, bestPlan, selectedKey, storeById, onSelect }) => {
  const bestKey = bestPlan ? planKey(bestPlan) : null;
  // At most one row is marked Best: the first with the best plan's key.
  const bestIndex = bestKey === null ? -1 : plans.findIndex((plan) => planKey(plan) === bestKey);

  return (
    <section aria-label="Plans by number of stores" className={`${cardClass} p-4 sm:p-6`}>
      <h2 className="text-lg font-semibold text-gray-900">By number of stores</h2>
      <p className="mt-1 text-sm text-gray-600">
        The cheapest plan for each number of stores. Each extra store can save on items but adds travel; pick a row to see
        that plan below.
      </p>

      {/* relative: the visually hidden texts (sr-only, position absolute) must stay inside this scrolling
          frame; without it they stretch the page sideways on a phone (found in Chromium, D-251). */}
      <div className="relative mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Best plan for each number of stores visited</caption>
          <thead>
            <tr className="border-b border-gray-200 text-xs uppercase tracking-wide text-gray-500">
              {COLUMNS.map((column, index) => (
                <th
                  key={column}
                  scope="col"
                  className={`px-3 py-2 font-medium ${index === 0 ? 'text-left' : 'whitespace-nowrap text-right'}`}
                >
                  {column}
                </th>
              ))}
              <th scope="col" className="px-3 py-2">
                <span className="sr-only">Show details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {plans.map((plan, index) => {
              const key = planKey(plan);
              const count = plan.storeIds.length;
              const best = index === bestIndex;
              const selected = selectedKey !== null && key === selectedKey;
              const travelled = plan.travelDistanceKm > 0;
              const labels = plan.storeIds.map((storeId) => planStoreLabel(storeId, storeById)).join(', ');
              return (
                <tr key={`${key}-${index}`} className={`border-b border-gray-100 ${selected ? 'bg-green-50' : ''}`}>
                  <th
                    scope="row"
                    className={`min-w-[11rem] border-l-4 px-3 py-2.5 text-left align-top font-normal ${
                      selected ? 'border-l-green-700' : 'border-l-transparent'
                    }`}
                  >
                    <span className="whitespace-nowrap font-semibold text-gray-900">{countLabel(count)}</span>{' '}
                    {best && (
                      <>
                        <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 align-middle text-xs font-semibold text-green-800">
                          <Trophy className="h-3 w-3" aria-hidden="true" />
                          <span>Best</span>
                        </span>{' '}
                      </>
                    )}
                    <span className="mt-0.5 block text-xs text-gray-600">{labels}</span>
                  </th>
                  <td className={`${numberCell} text-gray-900`}>{formatMoney(plan.itemsTotal)}</td>
                  <td className={`${numberCell} text-gray-700`}>{travelled ? formatKm(plan.travelDistanceKm) : DASH}</td>
                  <td className={`${numberCell} text-gray-700`}>
                    {plan.route !== null && travelled ? formatDuration(plan.route.totalDurationMin) : DASH}
                  </td>
                  <td className={`${numberCell} text-gray-700`}>{formatMoney(plan.travelCost)}</td>
                  <td className={`${numberCell} font-semibold text-gray-900`}>{formatMoney(plan.grandTotal)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onSelect(plan)}
                      className={`rounded-md border px-3 py-1 text-sm font-medium ${focusRing} ${
                        selected
                          ? 'border-green-700 bg-green-700 text-white'
                          : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {selected ? 'Showing' : 'Show'}
                      <span className="sr-only">{` the ${count}-store plan`}</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default StoreCountTable;
