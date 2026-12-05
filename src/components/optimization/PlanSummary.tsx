import React, { useId } from 'react';
import { PiggyBank, Route, Store as StoreIcon } from 'lucide-react';
import type { OptimizationResult, Store } from '../../models';
import { formatMoney, formatPct } from '../../utils/money';
import { formatDuration, formatKm } from '../comparison/format';
import { cardClass } from '../comparison/styles';
import { countLabel, planStoreLabel } from './labels';

interface PlanSummaryProps {
  result: OptimizationResult;
  storeById: Map<string, Store>;
}

interface CardProps {
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  iconClass: string;
  title: string;
  value: string;
  /** Each line is the entire text of its own element. */
  lines: string[];
}

/**
 * One card: title, headline value and detail lines, each the entire text of its own element. The card
 * is a group named by its title (as the comparison page's summary cards, D-239); the icon is decorative.
 */
const Card: React.FC<CardProps> = ({ icon: Icon, iconClass, title, value, lines }) => {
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
      {lines.map((line, index) => (
        <p key={index} className="mt-1 text-sm text-gray-600">
          {line}
        </p>
      ))}
    </div>
  );
};

/**
 * Cheapest single store, best plan, and what splitting the shop saves (TECH_SPEC 7.2.5). Besides the
 * money, each plan's travel time, and how many minutes more or less the best plan's trip takes than the
 * single store's, so that the shopper can weigh minutes against money.
 */
const PlanSummary: React.FC<PlanSummaryProps> = ({ result, storeById }) => {
  const single = result.cheapestSingleStore;
  const best = result.bestPlan;
  const savings = result.savingsVsSingleStore;

  // 1. Cheapest single store
  const singleLines: string[] = [];
  if (single) {
    singleLines.push(planStoreLabel(single.storeIds[0], storeById));
    singleLines.push(
      `Items ${formatMoney(single.itemsTotal)}${single.travelCost > 0 ? ` + travel ${formatMoney(single.travelCost)}` : ''}`
    );
    if (single.route !== null && single.travelDistanceKm > 0) {
      singleLines.push(`Travel time ${formatDuration(single.route.totalDurationMin)}`);
    }
  } else {
    singleLines.push('No store has a price for the items on this list.');
  }

  // 2. Best plan
  const bestLines: string[] = [];
  if (best) {
    const labels = best.storeIds.map((storeId) => planStoreLabel(storeId, storeById)).join(', ');
    bestLines.push(`${countLabel(best.storeIds.length)}: ${labels}`);
    bestLines.push(
      `Items ${formatMoney(best.itemsTotal)} + travel ${formatMoney(best.travelCost)}${
        best.travelDistanceKm > 0 ? ` (${formatKm(best.travelDistanceKm)})` : ''
      }`
    );
    if (best.route !== null && best.travelDistanceKm > 0) {
      bestLines.push(`Travel time ${formatDuration(best.route.totalDurationMin)}`);
    }
  } else {
    bestLines.push('No plan could be made.');
  }

  // 3. Savings vs single store, then the price of the saving in time (shown with or without a saving).
  // When the cheapest single store does not sell every item (D-27, D-255), its total is for a smaller
  // basket: a "saving" against it means nothing (it is negative when the split buys more). Decided by
  // completeness, not by the sign, as the comparison page does (D-241).
  const singleIncomplete = single !== null && single.unavailableKeys.length > 0;
  const savingsLines: string[] = [];
  if (singleIncomplete) {
    savingsLines.push('No single store sells every item, so there is no single-store price to compare with.');
  } else if (savings > 0) {
    const pct = single && single.grandTotal > 0 ? (savings / single.grandTotal) * 100 : 0;
    savingsLines.push(`${formatPct(pct)} less than shopping at one store.`);
  } else {
    savingsLines.push('Splitting the shop does not beat the cheapest single store.');
  }
  if (single?.route && best?.route && single.route.totalDurationMin !== best.route.totalDurationMin) {
    const difference = best.route.totalDurationMin - single.route.totalDurationMin;
    const d = formatDuration(Math.abs(difference));
    savingsLines.push(`${d} ${difference > 0 ? 'more' : 'less'} travel than the cheapest single store.`);
  }

  return (
    <section aria-label="Plan summary" className="grid gap-4 md:grid-cols-3">
      <Card
        icon={StoreIcon}
        iconClass="text-gray-500"
        title="Cheapest single store"
        value={single ? formatMoney(single.grandTotal) : 'None'}
        lines={singleLines}
      />
      <Card
        icon={Route}
        iconClass="text-green-600"
        title="Best plan"
        value={best ? formatMoney(best.grandTotal) : 'None'}
        lines={bestLines}
      />
      <Card
        icon={PiggyBank}
        iconClass="text-amber-600"
        title="Savings vs single store"
        value={singleIncomplete ? '—' : formatMoney(savings)}
        lines={savingsLines}
      />
    </section>
  );
};

export default PlanSummary;
