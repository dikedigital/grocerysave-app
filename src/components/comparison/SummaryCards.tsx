import React, { useId } from 'react';
import { PiggyBank, Split, Store as StoreIcon, Trophy } from 'lucide-react';
import type { ComparisonResponse } from '../../models';
import { formatMoney, formatPct } from '../../utils/money';
import { storeLabel } from './format';
import { cardClass } from './styles';

interface SummaryCardProps {
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  iconClass: string;
  title: string;
  value: string;
  detail: string;
}

/**
 * One card: the title, the value and the detail line, each the whole text of its own element
 * (TECH_SPEC 7.1.4). The card is a group named by its title, so assistive technology (and tests)
 * can tell the four apart (D-239). The title is not a heading; the icon is decorative.
 */
const SummaryCard: React.FC<SummaryCardProps> = ({ icon: Icon, iconClass, title, value, detail }) => {
  const titleId = useId();
  return (
    <div role="group" aria-labelledby={titleId} className={`${cardClass} p-4`}>
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 flex-shrink-0 ${iconClass}`} aria-hidden="true" />
        <p id={titleId} className="text-sm font-medium text-gray-600">
          {title}
        </p>
      </div>
      <p className="mt-2 text-2xl font-bold tabular-nums text-gray-900">{value}</p>
      <p className="mt-1 text-sm text-gray-600">{detail}</p>
    </div>
  );
};

/** Cheapest store, best split, potential savings and store count of a comparison. */
const SummaryCards: React.FC<{ data: ComparisonResponse }> = ({ data }) => {
  const { summary, storeTotals, storeIds } = data.result;
  const cheapestId = summary.cheapestStoreId;
  // The value and the detail have separate fallbacks: the total comes from storeTotals, the
  // label from data.stores (TECH_SPEC 7.1.4).
  const cheapestTotal = cheapestId === null ? undefined : storeTotals.find((total) => total.storeId === cheapestId);
  const cheapestStore = cheapestId === null ? undefined : data.stores.find((store) => store.id === cheapestId);
  // With no complete store the average is taken over partial baskets, which can be cheaper than the
  // optimal split (TECH_SPEC 5.3, D-27), so a "saving" against it means nothing: show a dash and say
  // why (D-241, the product owner's decision). No stores at all is the same case.
  const hasCompleteStore = storeTotals.some((total) => total.complete);

  return (
    <div role="region" aria-label="Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <SummaryCard
        icon={Trophy}
        iconClass="text-green-600"
        title="Cheapest single store"
        value={cheapestTotal ? formatMoney(cheapestTotal.total) : 'None'}
        detail={cheapestStore ? storeLabel(cheapestStore) : 'No single store sells every item on this list.'}
      />
      <SummaryCard
        icon={Split}
        iconClass="text-blue-600"
        title="Best possible split"
        value={formatMoney(summary.optimalTotal)}
        detail="Every item bought at its lowest price."
      />
      <SummaryCard
        icon={PiggyBank}
        iconClass="text-amber-600"
        title="Potential savings"
        value={hasCompleteStore ? formatMoney(summary.savings) : '—'}
        detail={
          hasCompleteStore
            ? `${formatPct(summary.savingsPct)} below the average store (${formatMoney(summary.averageTotal)}).`
            : 'No store sells every item, so there is no average to compare with.'
        }
      />
      <SummaryCard
        icon={StoreIcon}
        iconClass="text-gray-500"
        title="Stores compared"
        // The stores of the comparison, after the preferences; not data.stores.
        value={String(storeIds.length)}
        detail="After your store preferences."
      />
    </div>
  );
};

export default SummaryCards;
