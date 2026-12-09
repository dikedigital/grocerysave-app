/**
 * The tie cases built on purpose (tests/fixtures/tieCases.ts), one table row per case: which block ran,
 * the winner, the witness that costs exactly the same, what decided, the winner with the stores listed in
 * reverse, and whether optimizePurchaseLarge equals the exhaustive optimiser (as listed and reversed).
 * MANUAL_TESTING M64, decision D-307.
 *
 *   npx tsx tests/manual/optimize-ties.ts | diff tests/manual/optimize-ties.expected.md -
 *
 * Deterministic. Exit code 1 when a case is not as expected.
 */
import type { OptimizationResult, ShoppingPlan } from '../../src/models';
import { optimizePurchase } from '../../src/utils/optimizer';
import { optimizePurchaseLarge, optimizePurchaseLargeWithStats } from '../../src/utils/optimizerLarge';
import { compareOnInstance } from '../fixtures/optimizerHarness';
import { reversed, tieCases } from '../fixtures/tieCases';

const planOf = (result: OptimizationResult, which: 'best' | number): ShoppingPlan | undefined =>
  which === 'best' ? result.bestPlan ?? undefined : result.byStoreCount.find((plan) => plan.storeIds.length === which);
const ids = (plan: ShoppingPlan | undefined) => (plan ? `{${plan.storeIds.join(', ')}}` : 'none');
const figures = (plan: ShoppingPlan) => `${plan.unavailableKeys.length} missing, ${plan.grandTotal.toFixed(2)}`;

let failures = 0;
console.log('# Tie cases built on purpose\n');
console.log('| Case | Block | Which plan | Winner | Witness (same figures) | Decided by | Reversed: winner | Equal to exhaustive |');
console.log('|---|---|---|---|---|---|---|---|');
for (const tie of tieCases()) {
  const { instance } = tie;
  const { result, stats } = optimizePurchaseLargeWithStats(instance.lines, instance.stores, instance.prices, instance.options);
  const which = tie.witness.tiesWith;
  const winner = planOf(result, which)!;
  const witnessStores = instance.stores.filter((s) => tie.witness.storeIds.includes(s.id));
  const alone = optimizePurchase(instance.lines, witnessStores, instance.prices, { ...instance.options, maxStores: witnessStores.length });
  const witness = alone.byStoreCount.find((plan) => plan.storeIds.length === witnessStores.length)!;
  const missed = witness.unavailableKeys.length + alone.unpricedKeys.filter((key) => !result.unpricedKeys.includes(key)).length;
  const flipped = reversed(instance);
  const other = planOf(optimizePurchaseLarge(flipped.lines, flipped.stores, flipped.prices, flipped.options), which);
  const equal = compareOnInstance(optimizePurchase, optimizePurchaseLarge, instance).equal && compareOnInstance(optimizePurchase, optimizePurchaseLarge, flipped).equal;
  const sameFigures = missed === winner.unavailableKeys.length && witness.grandTotal === winner.grandTotal;
  const changed = [...(other?.storeIds ?? [])].sort().join() !== [...winner.storeIds].sort().join();
  const expectedWinner = which === 'best' ? tie.expect.best : tie.expect.byCount?.[which];
  const ok = equal && sameFigures && changed === tie.reverseChangesWinner && stats.search === tie.block && (!expectedWinner || expectedWinner.join() === winner.storeIds.join());
  if (!ok) failures += 1;
  console.log(
    `| ${tie.id} | ${stats.search} | ${which === 'best' ? 'best plan' : `${which} stores`} | ${ids(winner)} ${figures(winner)} | {${tie.witness.storeIds.join(', ')}} ${missed} missing, ${witness.grandTotal.toFixed(2)} | ${tie.witness.decidedBy} | ${ids(other)}${changed ? ' (changed)' : ' (same)'} | ${equal ? 'yes' : '**NO**'}${ok ? '' : ' **CHECK FAILED**'} |`
  );
}
console.log('\nWhat each case builds:\n');
for (const tie of tieCases()) console.log(`- **${tie.id}**: ${tie.title}.`);
console.log(`\nTIE CASES: ${failures === 0 ? 'all as expected' : `${failures} NOT as expected`}`);
process.exit(failures === 0 ? 0 : 1);
