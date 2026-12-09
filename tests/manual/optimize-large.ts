/**
 * Manual checks of optimizePurchaseLarge against the exhaustive optimizePurchase, with the equality
 * harness (tests/fixtures/optimizerHarness.ts) and the seeded city generator
 * (tests/fixtures/cityInstances.ts). MANUAL_TESTING M61.
 *
 *   npx tsx tests/manual/optimize-large.ts --self [corpus]     the exhaustive optimiser on BOTH sides (proves the harness)
 *   npx tsx tests/manual/optimize-large.ts [corpus]            optimizePurchaseLarge against the exhaustive optimiser
 *   npx tsx tests/manual/optimize-large.ts --wrong             each deliberately wrong optimiser: where the harness catches it
 *   npx tsx tests/manual/optimize-large.ts --city <seed> <stores> <lines> [--no-home] [--rate r] [--max k]
 *                                          [--walking] [--variation v] [--stockout p] [--check]
 *                                                             one city: the plans of the large optimiser (and, with
 *                                                             --check, the comparison with the exhaustive one)
 *
 * Corpora: small (118: 90 cities of 1-10 stores, 6 with plans of 9+ stores, 22 edge and error cases;
 * the default), mid (40 cities of 9-12 stores), heuristic (10 cities whose plans visit 9+ stores),
 * sixteen (8 cities of 13-16 stores), edge (the 22 edge and error cases), all (small + mid + heuristic
 * + sixteen); without a home (step 2, M62): nohome (400 cities of 2-12 stores with few chains, ties
 * and stock-outs), nohome-large (15 cities of 13-16 stores and up to 150 lines), nohome-all (both,
 * plus every corpus above with the home removed). Add --no-times to leave out the timings and the work counts, so the output is the same on
 * every machine and can be compared with the .expected.md files.
 *
 * Exit code 1 when an instance differs (or, with --wrong, when a wrong optimiser is not caught).
 */
import { optimizePurchase } from '../../src/utils/optimizer';
import { optimizePurchaseLarge, optimizePurchaseLargeWithStats } from '../../src/utils/optimizerLarge';
import type { ShoppingPlan } from '../../src/models';
import { cityCorpus, cityInstance, edgeInstances, heuristicRouteCorpus, noHomeCorpus, stressCorpus, type OptimizerInstance } from '../fixtures/cityInstances';
import { compareOnInstance, runOptimizer, type Optimizer } from '../fixtures/optimizerHarness';
import { WRONG_OPTIMIZERS } from '../fixtures/wrongOptimizers';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const value = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const times = !flag('--no-times');

function corpus(name: string): OptimizerInstance[] {
  const small = () => [...cityCorpus({ firstSeed: 1, count: 90, minStores: 1, maxStores: 10 }), ...heuristicRouteCorpus({ firstSeed: 1, count: 6, maxStores: 10 }), ...edgeInstances()];
  const mid = () => cityCorpus({ firstSeed: 1000, count: 40, minStores: 9, maxStores: 12 });
  const heuristic = () => heuristicRouteCorpus({ firstSeed: 100, count: 10, maxStores: 11 });
  const sixteen = () => [
    cityInstance({ seed: 1, stores: 16, lines: 30 }),
    cityInstance({ seed: 2, stores: 16, lines: 30 }),
    cityInstance({ seed: 3, stores: 16, lines: 30, home: null }),
    cityInstance({ seed: 4, stores: 16, lines: 30, travelCostPerKm: 0 }),
    cityInstance({ seed: 5, stores: 14, lines: 30, branchVariation: 0.1, branchStockout: 0.03 }),
    cityInstance({ seed: 6, stores: 13, lines: 25, branchVariation: 0.3, travelMode: 'walking', travelCostPerKm: 0.1 }),
    cityInstance({ seed: 7, stores: 15, lines: 40, maxStores: 5 }),
    cityInstance({ seed: 8, stores: 16, lines: 60, travelCostPerKm: 0.1 }),
  ];
  const nohome = () => noHomeCorpus({ firstSeed: 1, count: 400, minStores: 2, maxStores: 12 });
  const nohomeLarge = () => noHomeCorpus({ firstSeed: 5000, count: 15, minStores: 13, maxStores: 16, maxLines: 150 });
  const withoutHome = (instances: OptimizerInstance[]) => instances.map((i) => ({ ...i, label: `${i.label} [no home]`, options: { ...i.options, home: null } }));
  switch (name) {
    case 'nohome': return nohome();
    case 'nohome-large': return nohomeLarge();
    case 'nohome-all':
      return [
        ...nohome(),
        ...nohomeLarge(),
        ...withoutHome([...small(), ...mid(), ...heuristic(), ...sixteen(), ...stressCorpus({ firstSeed: 1, count: 150, kind: 'ties' }), ...stressCorpus({ firstSeed: 1, count: 150, kind: 'sparse' })]),
      ];
    case 'small': return small();
    case 'mid': return mid();
    case 'heuristic': return heuristic();
    case 'sixteen': return sixteen();
    case 'edge': return edgeInstances();
    case 'all': return [...small(), ...mid(), ...heuristic(), ...sixteen()];
    default: throw new Error(`unknown corpus "${name}" (small, mid, heuristic, sixteen, edge, all, nohome, nohome-large, nohome-all)`);
  }
}

const money = (n: number) => n.toFixed(2);
const summary = (plan: ShoppingPlan | null) => (plan ? `${plan.storeIds.length} store(s) ${money(plan.grandTotal)}` : 'none');

function compareCorpus(candidateName: string, candidate: Optimizer, name: string): number {
  const instances = corpus(name);
  console.log(`# ${candidateName} against the exhaustive optimizePurchase, corpus "${name}" (${instances.length} instances)\n`);
  console.log(times ? '| # | Instance | Reference answer | Equal | Exhaustive ms | Candidate ms |' : '| # | Instance | Reference answer | Equal |');
  console.log(times ? '|---:|---|---|---|---:|---:|' : '|---:|---|---|---|');
  let differ = 0;
  let refMs = 0;
  let candMs = 0;
  instances.forEach((instance, index) => {
    const c = compareOnInstance(optimizePurchase, candidate, instance);
    refMs += c.reference.ms;
    candMs += c.candidate.ms;
    const answer = c.reference.kind === 'error' ? `throws ${c.reference.name}` : `best ${summary(c.reference.result.bestPlan)}, ${c.reference.result.byStoreCount.length} count(s)`;
    const row = `| ${index + 1} | ${instance.label} | ${answer} | ${c.equal ? 'yes' : '**NO**'} |`;
    console.log(times ? `${row} ${c.reference.ms.toFixed(0)} | ${c.candidate.ms.toFixed(0)} |` : row);
    if (!c.equal) {
      differ += 1;
      for (const line of c.differences.slice(0, 5)) console.log(`|   | ${line.replace(/\|/g, '\\|')} | | | ${times ? '| |' : ''}`);
    }
  });
  console.log(`\nEQUALITY: ${instances.length - differ} of ${instances.length} instances equal${differ ? `, ${differ} DIFFERENT` : ''}`);
  if (times) console.log(`time: exhaustive ${refMs.toFixed(0)} ms, ${candidateName} ${candMs.toFixed(0)} ms`);
  return differ === 0 ? 0 : 1;
}

function wrong(): number {
  const instances = [...corpus('small')].reverse(); // edge and error cases first
  console.log(`# Deliberately wrong optimisers: the first instance where the harness catches each (${instances.length} instances)\n`);
  console.log('| Wrong optimiser | Caught on | First difference |');
  console.log('|---|---|---|');
  let missed = 0;
  for (const [name, optimizer] of Object.entries(WRONG_OPTIMIZERS)) {
    let caught: ReturnType<typeof compareOnInstance> | undefined;
    for (const instance of instances) {
      const c = compareOnInstance(optimizePurchase, optimizer, instance);
      if (!c.equal) {
        caught = c;
        break;
      }
    }
    if (!caught) missed += 1;
    console.log(`| ${name} | ${caught ? caught.label : '**NOT CAUGHT**'} | ${caught ? caught.differences[0].replace(/\|/g, '\\|') : ''} |`);
  }
  console.log(`\nWRONG OPTIMISERS: ${Object.keys(WRONG_OPTIMIZERS).length - missed} of ${Object.keys(WRONG_OPTIMIZERS).length} caught`);
  return missed === 0 ? 0 : 1;
}

function city(): number {
  const [seed, stores, lines] = args.slice(args.indexOf('--city') + 1, args.indexOf('--city') + 4).map(Number);
  const instance = cityInstance({
    seed,
    stores,
    lines,
    home: flag('--no-home') ? null : undefined,
    travelCostPerKm: value('--rate') !== undefined ? Number(value('--rate')) : undefined,
    maxStores: value('--max') !== undefined ? Number(value('--max')) : undefined,
    travelMode: flag('--walking') ? 'walking' : undefined,
    branchVariation: value('--variation') !== undefined ? Number(value('--variation')) : undefined,
    branchStockout: value('--stockout') !== undefined ? Number(value('--stockout')) : undefined,
  });
  console.log(`# ${instance.label}\n`);
  const started = performance.now();
  const { result, stats } = optimizePurchaseLargeWithStats(instance.lines, instance.stores, instance.prices, instance.options);
  const ms = performance.now() - started;
  const name = (id: string) => instance.stores.find((s) => s.id === id)?.name ?? id;
  const describePlan = (plan: ShoppingPlan) =>
    `${plan.storeIds.map(name).join(' -> ')} | items ${money(plan.itemsTotal)} + travel ${money(plan.travelCost)} (${plan.travelDistanceKm} km${plan.route ? `, ${plan.route.totalDurationMin} min` : ''}) = ${money(plan.grandTotal)}${plan.unavailableKeys.length ? ` | ${plan.unavailableKeys.length} unavailable` : ''}`;
  console.log(`best plan: ${result.bestPlan ? describePlan(result.bestPlan) : 'none'}`);
  console.log(`cheapest single store: ${result.cheapestSingleStore ? describePlan(result.cheapestSingleStore) : 'none'}`);
  console.log(`savings vs single store: ${money(result.savingsVsSingleStore)}`);
  console.log(`unpriced lines: ${result.unpricedKeys.length ? result.unpricedKeys.join(', ') : 'none'}\n`);
  console.log('| Stores | Plan |');
  console.log('|---:|---|');
  for (const plan of result.byStoreCount) console.log(`| ${plan.storeIds.length} | ${describePlan(plan)} |`);
  if (times) {
    const work =
      stats.search === 'storeSelection'
        ? `${stats.storeClasses} store classes, ${stats.candidates} class sets costed, ${stats.realisations} choices of stores searched${instance.options.home ? `, ${stats.routes} routes planned (the final plans)` : ''}`
        : `${stats.candidates} store sets costed, ${stats.routes} routes planned, ${stats.exactBounds} exact round-trip bounds`;
    console.log(`\nsearch: ${stats.search}; time ${ms.toFixed(0)} ms; ${work}, ${stats.nodes} branches (${stats.cuts} cut, ${stats.deadEnds} dead ends); the exhaustive search visits ${stats.exhaustiveSubsets} subsets`);
  }
  if (!flag('--check')) return 0;
  const reference = runOptimizer(optimizePurchase, instance);
  const c = compareOnInstance(optimizePurchase, optimizePurchaseLarge, instance, reference);
  console.log(`\nexhaustive optimizePurchase${times ? ` (${reference.ms.toFixed(0)} ms)` : ''}: ${c.equal ? 'EQUAL on every field' : `DIFFERENT:\n  ${c.differences.join('\n  ')}`}`);
  return c.equal ? 0 : 1;
}

const corpusName = args.find((a, i) => !a.startsWith('--') && !['--rate', '--max', '--variation', '--stockout'].includes(args[i - 1] ?? '')) ?? 'small';
let code: number;
if (flag('--wrong')) code = wrong();
else if (flag('--city')) code = city();
else if (flag('--self')) code = compareCorpus('optimizePurchase (exhaustive)', optimizePurchase, corpusName);
else code = compareCorpus('optimizePurchaseLarge', optimizePurchaseLarge, corpusName);
process.exit(code);
