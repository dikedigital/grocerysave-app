import React, { useId } from 'react';
import { AlertCircle, Trophy } from 'lucide-react';
import type { Store, StoreTotal } from '../../models';
import { formatMoney } from '../../utils/money';
import { formatMoneyDelta, formatPctDelta } from './format';
import { cardClass } from './styles';

interface StoreCardProps {
  store: Store;
  total: StoreTotal;
  /** Labels of the priceable items this store does not sell. */
  missingLabels: string[];
  isCheapest: boolean;
}

/** "+$1.52 (+14.50%)", "-$4.50 (-42.94%)", "$0.00 (0.00%)". */
const delta = (money: number, pct: number) => `${formatMoneyDelta(money)} (${formatPctDelta(pct)})`;

/**
 * One store's basket total, shown as a card on narrow screens (TECH_SPEC 7.1.5). The article is
 * named by its heading (D-240); the comparisons are a description list, each label (`term`)
 * followed by its value (`definition`).
 */
const StoreCard: React.FC<StoreCardProps> = ({ store, total, missingLabels, isCheapest }) => {
  const headingId = useId();
  const missing = missingLabels.length; // the labels given, not missingKeys (TECH_SPEC 7.1.5)

  return (
    <article
      aria-labelledby={headingId}
      className={`${cardClass} p-4 ${isCheapest ? 'border-green-600 ring-1 ring-green-600' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {/* The plain store name, not storeLabel; the chain is shown next to it even when the
              name already contains it. */}
          <h3 id={headingId} className="truncate font-semibold text-gray-900">
            {store.name}
          </h3>
          <p className="text-sm text-gray-600">{store.chainName}</p>
        </div>
        {isCheapest && (
          <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">
            <Trophy className="h-3 w-3" aria-hidden="true" />
            <span>Cheapest</span>
          </span>
        )}
      </div>

      <p className="mt-3 text-2xl font-bold tabular-nums text-gray-900">{formatMoney(total.total)}</p>

      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-gray-600">vs optimal</dt>
          <dd className="font-medium tabular-nums text-gray-900">{delta(total.vsOptimal, total.vsOptimalPct)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-gray-600">vs cheapest store</dt>
          <dd className="font-medium tabular-nums text-gray-900">
            {delta(total.vsCheapestStore, total.vsCheapestStorePct)}
          </dd>
        </div>
      </dl>

      {!total.complete && (
        <p className="mt-3 flex items-start gap-2 rounded-md bg-amber-50 p-2 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
          <span>{`Missing ${missing} ${missing === 1 ? 'item' : 'items'}: ${missingLabels.join(', ')}`}</span>
        </p>
      )}
    </article>
  );
};

export default StoreCard;
