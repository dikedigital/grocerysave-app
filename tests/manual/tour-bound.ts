/**
 * The travelling-salesman lower bounds of src/utils/tourBound.ts, computed step by step on the 12-store
 * case of the route fixtures (ROUTE_STOPS_12 from ROUTE_HOME: the 8 stores of data/stores.csv and 4
 * fictional ones, M9.1) and checked against the exact shortest round trip. MANUAL_TESTING M63,
 * decision D-301.
 *
 *   npx tsx tests/manual/tour-bound.ts                 about 10 seconds (planRoute on all 4,095 subsets)
 *   npx tsx tests/manual/tour-bound.ts | diff tests/manual/tour-bound.expected.md -
 *
 * Everything here is deterministic (no timings), so the output can be compared with the expected file.
 * Exit code 1 if any check fails.
 */
import { haversineKm, planRoute } from '../../src/utils/route';
import { heldKarpBoundKm, oneTreeBoundKm, penalisedOneTreeKm, type AscentStep, type DistanceTable } from '../../src/utils/tourBound';
import { seededRandom } from '../fixtures/cityInstances';
import { ROUTE_HOME, ROUTE_STOPS_12 } from '../fixtures/route';

const stores = ROUTE_STOPS_12;
const n = stores.length;
const points = [ROUTE_HOME, ...stores.map((s) => s.location)];
const size = points.length;
const km = new Float64Array(size * size);
for (let a = 0; a < size; a += 1) for (let b = a + 1; b < size; b += 1) km[a * size + b] = km[b * size + a] = haversineKm(points[a], points[b]);
const table: DistanceTable = { size, km };
const d = (a: number, b: number) => km[a * size + b];
const name = (point: number) => (point === 0 ? 'Home' : stores[point - 1].name);
const f = (x: number) => x.toFixed(5);
let failures = 0;
const check = (ok: boolean, text: string) => {
  if (!ok) failures += 1;
  console.log(`- ${ok ? 'OK' : '**FAILED**'}: ${text}`);
};

// ---- The exact shortest round trip of EVERY subset, from one dynamic programme over the 12 stores. ----
// best[mask * n + last]: shortest path from home through the stores of `mask`, ending at `last`.
const full = (1 << n) - 1;
const best = new Float64Array((1 << n) * n).fill(Infinity);
const parent = new Int32Array((1 << n) * n).fill(-1);
for (let i = 0; i < n; i += 1) best[(1 << i) * n + i] = d(0, i + 1);
for (let mask = 1; mask <= full; mask += 1) {
  for (let last = 0; last < n; last += 1) {
    const here = best[mask * n + last];
    if (!(mask & (1 << last)) || here === Infinity) continue;
    for (let next = 0; next < n; next += 1) {
      if (mask & (1 << next)) continue;
      const to = mask | (1 << next);
      const length = here + d(last + 1, next + 1);
      if (length < best[to * n + next]) {
        best[to * n + next] = length;
        parent[to * n + next] = last;
      }
    }
  }
}
const exact = new Float64Array(1 << n);
const exactLast = new Int32Array(1 << n).fill(-1);
for (let mask = 1; mask <= full; mask += 1) {
  exact[mask] = Infinity;
  for (let last = 0; last < n; last += 1) {
    if (!(mask & (1 << last))) continue;
    const length = best[mask * n + last] + d(last + 1, 0);
    if (length < exact[mask]) {
      exact[mask] = length;
      exactLast[mask] = last;
    }
  }
}
const setOf = (mask: number) => [...Array(n).keys()].filter((i) => mask & (1 << i)).map((i) => i + 1);

console.log('# The travelling-salesman lower bound, checked on 12 stores\n');
console.log(`Home ${ROUTE_HOME.lat}, ${ROUTE_HOME.lng}; the 12 stops of ROUTE_STOPS_12 (M9.1). Distances are haversineKm, as in planRoute.\n`);
console.log('| # | Store | km from home |');
console.log('|---:|---|---:|');
stores.forEach((s, i) => console.log(`| ${i + 1} | ${s.name} | ${f(d(0, i + 1))} |`));

// ---- 1. Twice the farthest store. ----
const all = setOf(full);
const farthest = Math.max(...all.map((p) => d(0, p)));
console.log(`\n## 1. Twice the farthest store\n\nAny round trip reaches the farthest store and comes back: at least 2 x ${f(farthest)} = **${f(2 * farthest)} km**.`);

// ---- 2. The 1-tree, edge by edge (an independent Prim, compared with oneTreeBoundKm). ----
console.log('\n## 2. The 1-tree\n');
console.log('A round trip without its two edges at home is a path through the 12 stores, and a path is a spanning tree;');
console.log('so the round trip is at least the shortest spanning tree of the stores plus the two shortest edges at home.\n');
console.log('| Edge | From | To | km |');
console.log('|---:|---|---|---:|');
const inTree = new Set<number>([1]);
let treeKm = 0;
let edgeNo = 0;
while (inTree.size < n) {
  let from = -1;
  let to = -1;
  for (const a of inTree) for (const b of all) if (!inTree.has(b) && (from === -1 || d(a, b) < d(from, to))) [from, to] = [a, b];
  inTree.add(to);
  treeKm += d(from, to);
  console.log(`| ${++edgeNo} | ${name(from)} | ${name(to)} | ${f(d(from, to))} |`);
}
const homeEdges = [...all].sort((a, b) => d(0, a) - d(0, b)).slice(0, 2);
console.log(`| home | Home | ${name(homeEdges[0])} | ${f(d(0, homeEdges[0]))} |`);
console.log(`| home | Home | ${name(homeEdges[1])} | ${f(d(0, homeEdges[1]))} |`);
const oneTree = treeKm + d(0, homeEdges[0]) + d(0, homeEdges[1]);
console.log(`\nSpanning tree ${f(treeKm)} km + home edges ${f(d(0, homeEdges[0]) + d(0, homeEdges[1]))} km = **${f(oneTree)} km** (oneTreeBoundKm: ${f(oneTreeBoundKm(table, all))}).`);

// ---- 3. Held-Karp: penalties by subgradient ascent. ----
console.log('\n## 3. The Held-Karp bound: the 1-tree with penalties\n');
console.log('Each point gets a penalty p; edge (i, j) weighs d(i, j) + p(i) + p(j). A round trip uses exactly two edges at');
console.log('every point, so under these weights it costs its length + 2 x (sum of p): the cheapest penalised 1-tree minus');
console.log('2 x (sum of p) is a lower bound for ANY penalties. The ascent only makes it tighter: a point with 3 or more tree');
console.log('edges gets a higher penalty, a point with 1 edge a lower one.\n');
const trace: AscentStep[] = [];
const heldKarp = heldKarpBoundKm(table, all, 50, trace);
console.log('| Iteration | Penalised 1-tree (km) | Best so far (km) | Points without exactly 2 edges |');
console.log('|---:|---:|---:|---:|');
for (const step of trace) console.log(`| ${step.iteration} | ${f(step.km)} | ${f(step.bestKm)} | ${step.offDegree} |`);
const last = trace[trace.length - 1];
console.log(`\nHeld-Karp bound: **${f(heldKarp)} km**. ${last.offDegree === 0 ? `At iteration ${last.iteration} every point has exactly 2 edges: the penalised 1-tree IS a round trip, so this bound is the shortest round trip itself (the ascent proved optimality).` : 'The ascent stopped before the 1-tree became a round trip.'}`);

// ---- 4. The exact shortest round trip, and planRoute. ----
const order: number[] = [];
for (let mask = full, at = exactLast[full]; at !== -1; ) {
  order.unshift(at + 1);
  const previous = parent[mask * n + at];
  mask &= ~(1 << at);
  at = previous;
}
const plan = planRoute(ROUTE_HOME, stores);
console.log('\n## 4. The exact shortest round trip and planRoute\n');
console.log(`Exact (dynamic programme over all subsets): **${f(exact[full])} km**: Home -> ${order.map((p) => `${p}`).join(' -> ')} -> Home.`);
console.log(`planRoute (12 stops: nearest neighbour + 2-opt, TECH_SPEC 5.5): **${plan.totalDistanceKm} km** (rounded to 2 decimals): ${plan.stops.map((s) => stores.findIndex((x) => x.id === s.storeId) + 1).join(' -> ')}.\n`);
console.log('| Bound | km | Share of the shortest round trip |');
console.log('|---|---:|---:|');
for (const [label, value] of [['twice the farthest store', 2 * farthest], ['1-tree', oneTree], ['Held-Karp (50 iterations)', heldKarp], ['exact shortest round trip', exact[full]]] as [string, number][]) {
  console.log(`| ${label} | ${f(value)} | ${((value / exact[full]) * 100).toFixed(2)}% |`);
}
console.log('');
check(2 * farthest <= oneTree + 1e-9 && oneTree <= heldKarp + 1e-9 && heldKarp <= exact[full] + 1e-9, 'twice the farthest <= 1-tree <= Held-Karp <= exact shortest round trip');
check(exact[full] <= plan.totalDistanceKm + 0.005, 'exact <= planRoute (planRoute rounds to 2 decimals: up to 0.005 km below its real length)');

// ---- 5. Every subset of the 12 stores. ----
console.log('\n## 5. All 4,095 subsets of the 12 stores\n');
const oneTreeOf = new Float64Array(1 << n);
const heldKarpOf = new Float64Array(1 << n);
const routeOf = new Float64Array(1 << n);
let oneTreeSum = 0;
let heldKarpSum = 0;
let oneTreeWorst = 1;
let heldKarpWorst = 1;
let heldKarpExact = 0;
let aboveExact = 0;
let aboveRoute = 0;
let heuristicGapMax = 0;
let heuristicAboveExact = 0;
for (let mask = 1; mask <= full; mask += 1) {
  const set = setOf(mask);
  oneTreeOf[mask] = oneTreeBoundKm(table, set);
  heldKarpOf[mask] = heldKarpBoundKm(table, set);
  routeOf[mask] = planRoute(ROUTE_HOME, set.map((p) => stores[p - 1])).totalDistanceKm;
  const e = exact[mask];
  if (oneTreeOf[mask] > e + 1e-9 || heldKarpOf[mask] > e + 1e-9) aboveExact += 1;
  if (heldKarpOf[mask] > routeOf[mask] + 0.005 + 1e-9) aboveRoute += 1;
  oneTreeSum += oneTreeOf[mask] / e;
  heldKarpSum += heldKarpOf[mask] / e;
  oneTreeWorst = Math.min(oneTreeWorst, oneTreeOf[mask] / e);
  heldKarpWorst = Math.min(heldKarpWorst, heldKarpOf[mask] / e);
  if (heldKarpOf[mask] >= e - 1e-9) heldKarpExact += 1;
  if (set.length >= 9 && routeOf[mask] > e + 0.005 + 1e-9) {
    heuristicAboveExact += 1;
    heuristicGapMax = Math.max(heuristicGapMax, routeOf[mask] - e);
  }
}
console.log('| Bound | Mean share of the shortest round trip | Worst | Equal to it |');
console.log('|---|---:|---:|---:|');
console.log(`| 1-tree | ${((oneTreeSum / full) * 100).toFixed(2)}% | ${(oneTreeWorst * 100).toFixed(2)}% | |`);
console.log(`| Held-Karp (50 iterations) | ${((heldKarpSum / full) * 100).toFixed(2)}% | ${(heldKarpWorst * 100).toFixed(2)}% | ${heldKarpExact} of 4095 |`);
console.log('');
check(aboveExact === 0, `no bound above the exact shortest round trip of its subset (${aboveExact} found)`);
check(aboveRoute === 0, `no bound above planRoute's route of its subset (${aboveRoute} found)`);
console.log(`- planRoute's heuristic (9 to 12 stops, 299 subsets) is longer than the shortest round trip on ${heuristicAboveExact} of them, by at most ${f(heuristicGapMax)} km: a heuristic route is not the shortest, and a bound must stay below the shortest.`);

// ---- 6. Larger sets: what the search relies on. ----
console.log('\n## 6. A bound of the stores a branch must visit, against every larger set\n');
let pairs = 0;
let boundViolations = 0;
let exactNotMonotone = 0;
let routeNotMonotone = 0;
let routeExample = '';
for (let u = 1; u <= full; u += 1) {
  for (let i = u; i > 0; i = (i - 1) & u) {
    pairs += 1;
    if (heldKarpOf[i] > exact[u] + 1e-9 || oneTreeOf[i] > exact[u] + 1e-9) boundViolations += 1;
    if (exact[i] > exact[u] + 1e-9) exactNotMonotone += 1;
    if (routeOf[i] > routeOf[u] + 1e-9) {
      routeNotMonotone += 1;
      if (!routeExample || setOf(u).length > 11) routeExample = `stores {${setOf(i).join(', ')}}: ${routeOf[i]} km; with also {${setOf(u & ~i).join(', ')}}: ${routeOf[u]} km`;
    }
  }
}
check(boundViolations === 0, `for all ${pairs} pairs (I inside U): the bounds of I are never above the shortest round trip of U (${boundViolations} found)`);
check(exactNotMonotone === 0, `the shortest round trip never gets shorter when stores are added (triangle inequality; ${exactNotMonotone} found)`);
console.log(`- planRoute's own route DOES get shorter when stores are added, in ${routeNotMonotone} of the pairs (heuristic above 8 stops), e.g. ${routeExample}. This is why a route is not a bound (D-287, D-288).`);

// ---- 7. Any penalties give a valid bound. ----
console.log('\n## 7. Any penalties give a lower bound\n');
const random = seededRandom(12);
let penaltyViolations = 0;
let tries = 0;
for (let run = 0; run < 2000; run += 1) {
  const mask = 1 + Math.floor(random() * full);
  const set = setOf(mask);
  const penalty = Array.from({ length: size }, () => (random() - 0.5) * (run % 2 ? 40 : 4));
  tries += 1;
  if (penalisedOneTreeKm(table, set, penalty).km > exact[mask] + 1e-9) penaltyViolations += 1;
}
check(penaltyViolations === 0, `${tries} random subsets with random penalties (-20 to +20 km per point, negative ones too): the penalised 1-tree is never above the shortest round trip (${penaltyViolations} found)`);

console.log(`\nTOUR BOUND CHECKS: ${failures === 0 ? 'all OK' : `${failures} FAILED`}`);
process.exit(failures === 0 ? 0 : 1);
