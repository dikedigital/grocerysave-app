/**
 * The README's timing targets for optimizePurchaseLarge (milestone 1), on the seeded city generator
 * (tests/fixtures/cityInstances.ts), with the work counts that show it does not fall back to visiting
 * every subset. MANUAL_TESTING M61.5.
 *
 *   npx tsx tests/manual/optimize-large-timing.ts                 about 10 seconds
 *   npx tsx tests/manual/optimize-large-timing.ts --exhaustive    also times optimizePurchase on the 20-store
 *                                                                 instance and checks the answers are equal
 *                                                                 (about 10 more seconds)
 *   npx tsx tests/manual/optimize-large-timing.ts --exhaustive24  the same for the six 24-store instances
 *                                                                 (each takes optimizePurchase 1 to 3 minutes)
 *
 * Targets: three 24-store, 30-line instances (stores within 9 km of home, 0.5 per km, maxStores 24) in
 * under 4 s in total, or under 1.5 s in total without a home; a 20-store instance in under 1.5 s. Step 2
 * (store selection without a home, D-298) adds: three 40-store, 150-line cities without a home in under
 * 1.5 s in total; and, for information only, 24-store cities whose branches all price differently (no
 * identical stores: the hardest case for store selection). Each instance is solved once to warm up,
 * then timed as the median of 3 runs. Exit code 1 when a target is missed or an answer differs.
 */
import { optimizePurchase } from '../../src/utils/optimizer';
import { optimizePurchaseLarge, optimizePurchaseLargeWithStats } from '../../src/utils/optimizerLarge';
import { cityInstance, type OptimizerInstance } from '../fixtures/cityInstances';
import { compareOnInstance, runOptimizer } from '../fixtures/optimizerHarness';

const args = process.argv.slice(2);

function median(instance: OptimizerInstance): number {
  optimizePurchaseLarge(instance.lines, instance.stores, instance.prices, instance.options);
  const runs = [0, 1, 2].map(() => runOptimizer(optimizePurchaseLarge, instance).ms).sort((a, b) => a - b);
  return runs[1];
}

let failed = false;
function group(title: string, instances: OptimizerInstance[], targetMs: number | null, checkExhaustive: boolean) {
  console.log(`\n## ${title} (${targetMs === null ? 'no target' : `target: under ${targetMs / 1000} s in total`})\n`);
  console.log('| Instance | Best plan | Counts | Median ms | Sets costed | Routes | Exact bounds | Exhaustive subsets | Exhaustive ms | Equal |');
  console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---|');
  let total = 0;
  for (const instance of instances) {
    const ms = median(instance);
    total += ms;
    const { result, stats } = optimizePurchaseLargeWithStats(instance.lines, instance.stores, instance.prices, instance.options);
    let exhaustive = '';
    let equal = '';
    if (checkExhaustive) {
      const c = compareOnInstance(optimizePurchase, optimizePurchaseLarge, instance);
      exhaustive = c.reference.ms.toFixed(0);
      equal = c.equal ? 'yes' : '**NO**';
      if (!c.equal) failed = true;
    }
    const best = result.bestPlan!;
    console.log(
      `| ${instance.label} | ${best.storeIds.length} stores, ${best.grandTotal.toFixed(2)} | ${result.byStoreCount.length} | ${ms.toFixed(0)} | ${stats.candidates}${stats.search === 'storeSelection' ? ` (${stats.storeClasses} classes)` : ''} | ${stats.routes} | ${stats.exactBounds} | ${stats.exhaustiveSubsets} | ${exhaustive} | ${equal} |`
    );
  }
  if (targetMs === null) {
    console.log(`\nTotal ${total.toFixed(0)} ms`);
    return;
  }
  const ok = total < targetMs;
  if (!ok) failed = true;
  console.log(`\nTotal ${total.toFixed(0)} ms: ${ok ? 'under' : '**OVER**'} the ${targetMs / 1000} s target`);
}

console.log(`Node ${process.version}; optimizePurchaseLarge on the seeded city generator`);
group('24 stores x 30 lines, home, 0.5 per km, maxStores 24', [1, 2, 3].map((seed) => cityInstance({ seed, stores: 24, lines: 30 })), 4000, args.includes('--exhaustive24'));
group('24 stores x 30 lines, no home, maxStores 24', [1, 2, 3].map((seed) => cityInstance({ seed, stores: 24, lines: 30, home: null })), 1500, args.includes('--exhaustive24'));
group('20 stores x 30 lines, home, 0.5 per km, maxStores 20 (no fallback to exhaustive search)', [cityInstance({ seed: 1, stores: 20, lines: 30 })], 1500, args.includes('--exhaustive') || args.includes('--exhaustive24'));
group('No home, 40 stores x 150 lines, maxStores 40 (step 2, store selection)', [1, 2, 3].map((seed) => cityInstance({ seed, stores: 40, lines: 150, home: null })), 1500, false);
group('For information: no home, 24 stores x 30 lines, every branch priced differently', [1, 2, 3].map((seed) => cityInstance({ seed, stores: 24, lines: 30, home: null, branchVariation: 1 })), null, false);
console.log(failed ? '\nTIMING: a target was missed or an answer differs' : '\nTIMING: all targets met');
process.exit(failed ? 1 : 0);
