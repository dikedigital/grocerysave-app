/**
 * optimizePurchaseLarge: the exhaustive optimiser's answer, found by branch and bound (README
 * roadmap, milestone 1; TECH_SPEC 5.7; decisions D-287 to D-292).
 *
 * Contract: for every input, the result is deeply equal to optimizePurchase's (bestPlan,
 * cheapestSingleStore, every byStoreCount entry, unpricedKeys, the routes, the rounded costs), and
 * it throws the same errors for the same inputs. "Exact" therefore means "the same as the
 * exhaustive search, which prices travel with planRoute" (D-287): for plans of 9 stops or more the
 * route comes from planRoute's heuristic, exactly as in optimizePurchase.
 *
 * Not re-exported from src/utils/index.ts (that file is fixed); import it from this module.
 *
 * How it stays equal without visiting every subset (D-289):
 *   1. Candidates are the "tight" store sets: sets in which every store buys at least one line.
 *      A subset S of the exhaustive search gives exactly the plan of its used stores U (same lines
 *      at the same stores, same route), U is tight, and every tight set of at most maxStores stores
 *      is itself one of the subsets. So the exhaustive search ranks exactly the plans of the tight
 *      sets (plus, for a single store that sells nothing wanted, a plan with no stores).
 *   2. The search adds stores in input order. A branch keeps the stores I it must visit and the
 *      stores R it may still add. A store that cannot beat I on any line is dropped from R for good
 *      (adding more stores only takes lines away from it), and a branch in which a store of I buys
 *      nothing is dead (no store can give it a line back).
 *   3. For every store count k the branch can still reach, a lower bound (unavailable lines, then
 *      grand total in cents) is compared with the best k-store plan found so far. The branch is cut
 *      only when it loses for EVERY such k, counting the last tie-break (earliest stores).
 *   4. Travel is bounded with a lower bound of the shortest round trip through I (tourBound.ts),
 *      never with a planRoute result, which above 8 stops is a heuristic and may get longer when a
 *      stop is dropped. Bounds go through the same rounding as the costs (distance to 2 decimals,
 *      then cents), with a safety margin.
 *   5. Candidates are ranked with exactly the rule of optimizePurchase (fewest unavailable lines,
 *      lowest grand total in cents, fewest stores, earliest stores), and each plan is routed by
 *      planRoute with its stores in input order, as optimizePurchase does.
 *
 * Pure: no randomness, no clock, no state between calls, no change to the arguments.
 */
import type {
  BasketLine,
  LatLng,
  OptimizationResult,
  OptimizeOptions,
  PlanLine,
  PlanStore,
  PriceTable,
  RoutePlan,
  ShoppingPlan,
  Store,
} from '../models';
import { fromCents, roundTo, toCents } from './money';
import { lineTotalCents, unitPriceAt } from './pricing';
import { haversineKm, planRoute } from './route';
import { boundLoses, compareRanked, largestLiveSize, lexAfter, tieLost } from './pruning';
import { selectStores } from './storeSelection';
import { createTourBounder, shortestRoundTripKm, type DistanceTable } from './tourBound';

/** A priceable line with its line total at each store, in cents (null: that store does not sell it). */
interface PricedLine {
  line: BasketLine;
  unitPrices: (number | undefined)[];
  cents: (number | null)[];
}

/** The trip for one set of stores: null route and zero cost without a home location. */
interface Travel {
  route: RoutePlan | null;
  distanceKm: number;
  costCents: number;
}

/** One candidate plan: a tight set of stores and its ranking figures. */
interface Candidate {
  /** Indexes (into `stores`) of the stores that buy at least one line, ascending. */
  used: number[];
  unavailable: number;
  itemsCents: number;
  travel: Travel;
  cents: number;
}

/** Work done by one call, for the tests and the benchmarks (no effect on the result). */
export interface LargeSearchStats {
  /**
   * Which block found the plans (D-294, D-300): `storeSelection` when travel is free (no home, or a
   * travel cost of 0; storeSelection.ts), `withTravel` otherwise, `none` when there was nothing to search
   * (no stores, or no priceable line).
   */
  search: 'none' | 'storeSelection' | 'withTravel';
  /** storeSelection: stores that sell something, grouped by identical prices (0 for withTravel). */
  storeClasses: number;
  /** storeSelection: class sets whose earliest tight choice of stores was searched (0 for withTravel). */
  realisations: number;
  /** Branches opened by the search. */
  nodes: number;
  /** Tight sets (storeSelection: class sets) whose plan was costed (items exactly, travel by a bound or a route). */
  candidates: number;
  /** planRoute calls (each set of stores is routed at most once per call). */
  routes: number;
  /** Exact shortest round trips computed as bounds (Held-Karp), to avoid a planRoute call. */
  exactBounds: number;
  /** Branches cut because they lose for every store count they can reach. */
  cuts: number;
  /** Branches dropped because a store they must visit buys nothing. */
  deadEnds: number;
  /** Subsets the exhaustive optimiser visits for the same input: sum of C(n, k) for k = 1..maxStores. */
  exhaustiveSubsets: number;
}

/**
 * Globals read once (D-292): inside Jest's sandbox every read of a global name such as Infinity or
 * Math goes through the sandbox and made the hot loops about 5 times slower than in Node.
 */
const NONE = Infinity;
const { min, max, ceil } = Math;

const NO_TRAVEL: Travel = { route: null, distanceKm: 0, costCents: 0 };

/** Safety margin for float differences between a bound and planRoute's own sum of legs (km). */
const BOUND_MARGIN_KM = 1e-7;

/**
 * Up to this many stops, a set that the 1-tree bound cannot rule out gets the exact shortest round
 * trip (Held-Karp, 2^k x k^2 steps: about 16,000 for 8 stops, 2.6 million for 12) as its bound before
 * it is routed: far cheaper than planRoute's own exact search (8! = 40,320 orders), and still a lower
 * bound of planRoute's route, exact or heuristic.
 */
const EXACT_BOUND_MAX_STOPS = 12;

/**
 * The Held-Karp bound of a branch, the standard way (D-305, the method chosen for D-303):
 * each branch starts its ascent from its parent branch's penalties and runs a few iterations, so the
 * bound improves down the search at a small cost per branch. Measured (the fastest of 3 runs): 24
 * stores with a home x3 (README) 327 -> 388 ms, 16 stores with every branch priced differently at 2
 * per km x4 1,895 -> 362 ms, 20 such stores at 1 per km x2 990 -> 492 ms. Any penalties give a valid
 * bound (D-301), so these two numbers only change the speed, never the answer.
 */
const WARM_ITERATIONS = 5;
const WARM_LAMBDA = 0.5;

/** The ranking of TECH_SPEC 5.4, as in optimizePurchase (D-47), shared with store selection (pruning.ts, D-306). */
const compareCandidates = compareRanked;

/** planRoute's own check of a point (D-30): a point without finite coordinates cannot be routed. */
function isFinitePoint(point: LatLng | null | undefined): boolean {
  return !!point && Number.isFinite(point.lat) && Number.isFinite(point.lng);
}

function binomialSum(n: number, upTo: number): number {
  let total = 0;
  let choose = 1;
  for (let k = 1; k <= upTo; k += 1) {
    choose = (choose * (n - k + 1)) / k;
    total += choose;
  }
  return Math.round(total);
}

/**
 * Finds the cheapest way to buy a basket, visiting at most options.maxStores stores: the same
 * result as optimizePurchase (see the module comment), without visiting every subset of stores.
 */
export function optimizePurchaseLarge(lines: BasketLine[], stores: Store[], prices: PriceTable, options: OptimizeOptions): OptimizationResult {
  return optimizePurchaseLargeWithStats(lines, stores, prices, options).result;
}

/** optimizePurchaseLarge, with the work it did (LargeSearchStats). */
export function optimizePurchaseLargeWithStats(
  lines: BasketLine[],
  stores: Store[],
  prices: PriceTable,
  options: OptimizeOptions
): { result: OptimizationResult; stats: LargeSearchStats } {
  // ---- The rules and errors of optimizePurchase (D-48, D-55), in the same order. ----
  if (typeof options.maxStores !== 'number' || Number.isNaN(options.maxStores)) {
    throw new RangeError(`optimizePurchaseLarge: maxStores must be a number (got ${String(options.maxStores)})`);
  }
  const home = options.home ?? null;
  const rate = options.travelCostPerKm;
  if (home !== null && (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0)) {
    throw new RangeError(`optimizePurchaseLarge: travelCostPerKm must be a finite number >= 0 (got ${String(rate)})`);
  }

  // Priceable lines (a productId and at least one of `stores` sells it) and the rest, in basket order.
  const priced: PricedLine[] = [];
  const unpricedKeys: string[] = [];
  for (const line of lines) {
    const unitPrices = stores.map((store) => unitPriceAt(prices, line.productId, store.id));
    if (unitPrices.every((price) => price === undefined)) {
      unpricedKeys.push(line.key);
      continue;
    }
    const cents = unitPrices.map((price) => (price === undefined ? null : lineTotalCents(price, line.quantity)));
    priced.push({ line, unitPrices, cents });
  }

  const n = stores.length;
  const stats: LargeSearchStats = { search: 'none', storeClasses: 0, realisations: 0, nodes: 0, candidates: 0, routes: 0, exactBounds: 0, cuts: 0, deadEnds: 0, exhaustiveSubsets: 0 };
  if (n === 0) {
    return { result: { cheapestSingleStore: null, bestPlan: null, byStoreCount: [], savingsVsSingleStore: 0, unpricedKeys }, stats };
  }
  const maxStores = min(n, max(1, Math.floor(options.maxStores)));
  stats.exhaustiveSubsets = binomialSum(n, maxStores);
  const P = priced.length;

  // cost[l * n + s]: line l at store s in cents, NONE when s does not sell it.
  const cost = new Float64Array(P * n);
  priced.forEach(({ cents }, l) => cents.forEach((c, s) => (cost[l * n + s] = c === null ? NONE : c)));

  // ---- Travel, exactly as optimizePurchase computes it (D-54), cached per set of stores. ----
  const routeCache = new Map<string, Travel>();
  const travelFor = (used: number[]): Travel => {
    if (home === null) return NO_TRAVEL;
    const key = used.join(',');
    let travel = routeCache.get(key);
    if (!travel) {
      stats.routes += 1;
      const route = planRoute(home, used.map((index) => stores[index]), { mode: options.travelMode, roundTrip: true });
      travel = { route, distanceKm: route.totalDistanceKm, costCents: toCents(route.totalDistanceKm * rate) };
      routeCache.set(key, travel);
    }
    return travel;
  };
  /** Travel cost is known without a route when there is no home or the rate is 0. */
  const travelIsFree = home === null || rate === 0;

  /** The stores of `subset` (ascending) that buy a line: each line at the cheapest, ties to the earlier. */
  const usedOf = (subset: readonly number[]): number[] => {
    const used = new Set<number>();
    for (let l = 0; l < P; l += 1) {
      let best = -1;
      for (const s of subset) if (cost[l * n + s] !== NONE && (best === -1 || cost[l * n + s] < cost[l * n + best])) best = s;
      if (best !== -1) used.add(best);
    }
    return [...used].sort((a, b) => a - b);
  };

  /** The exact candidate of a tight set (its route planned now unless travel is free). */
  const costSet = (used: number[], withRoute: boolean): Candidate => {
    let unavailable = 0;
    let itemsCents = 0;
    for (let l = 0; l < P; l += 1) {
      let best = NONE;
      for (const s of used) if (cost[l * n + s] < best) best = cost[l * n + s];
      if (best === NONE) unavailable += 1;
      else itemsCents += best;
    }
    const travel = withRoute || !travelIsFree ? travelFor(used) : NO_TRAVEL;
    return { used, unavailable, itemsCents, travel, cents: itemsCents + travel.costCents };
  };

  // ---- The errors optimizePurchase throws while routing (D-290): same planRoute calls, same order. ----
  if (home !== null) {
    travelFor(usedOf([0])); // its first route: an unknown mode or a bad home throws here
    throwLikeTheExhaustiveSearch(stores, maxStores, usedOf, travelFor, cost, P);
  }

  // ---- Single stores (cheapestSingleStore), exactly as the exhaustive search ranks them. ----
  let bestSingle: Candidate | null = null;
  for (let s = 0; s < n; s += 1) {
    const candidate = costSet(usedOf([s]), false);
    if (!bestSingle || compareCandidates(candidate, bestSingle) < 0) bestSingle = candidate;
  }

  const bestByCount = new Map<number, Candidate>();
  let best: Candidate;
  if (P === 0) {
    // Every subset buys nothing: all candidates are the plan with no stores; the first one is kept.
    best = bestSingle!;
  } else if (travelIsFree) {
    // Travel is free (no home, or a travel cost of 0): store selection only (storeSelection.ts, D-294).
    // With a home the plans still need their routes: only the final plans are routed, by `finish` below (D-300).
    const selection = selectStores(cost, n, P, maxStores);
    for (const [count, set] of selection.bestByCount) {
      bestByCount.set(count, { used: set.used, unavailable: set.unavailable, itemsCents: set.cents, travel: NO_TRAVEL, cents: set.cents });
    }
    Object.assign(stats, {
      search: 'storeSelection',
      storeClasses: selection.stats.storeClasses,
      realisations: selection.stats.realisations,
      nodes: selection.stats.nodes,
      candidates: selection.stats.classSets,
      cuts: selection.stats.cuts,
      deadEnds: selection.stats.deadEnds,
    });
    best = bestByCount.get([...bestByCount.keys()].sort((a, b) => a - b)[0])!;
    for (const candidate of bestByCount.values()) if (compareCandidates(candidate, best) < 0) best = candidate;
  } else {
    const distances = distanceTable(home, stores);
    stats.search = 'withTravel';
    search({ n, P, maxStores, cost, distances, rate, travelIsFree, costSet, travelFor, bestByCount, stats });
    best = bestByCount.get([...bestByCount.keys()].sort((a, b) => a - b)[0])!;
    for (const candidate of bestByCount.values()) if (compareCandidates(candidate, best) < 0) best = candidate;
  }

  const finish = (candidate: Candidate) => toShoppingPlan(candidate.travel.route || home === null ? candidate : { ...candidate, travel: travelFor(candidate.used) }, priced, stores, n, cost);
  const result: OptimizationResult = {
    cheapestSingleStore: finish(bestSingle!),
    bestPlan: finish(best),
    byStoreCount: [...bestByCount.keys()].sort((a, b) => a - b).map((count) => finish(bestByCount.get(count)!)),
    savingsVsSingleStore: fromCents(bestSingle!.cents - best.cents),
    unpricedKeys,
  };
  return { result, stats };
}

/** Distances between home (point 0) and the stores (point s + 1), with planRoute's own argument order. */
function distanceTable(home: LatLng, stores: Store[]): DistanceTable {
  const size = stores.length + 1;
  const km = new Float64Array(size * size);
  const points: LatLng[] = [home, ...stores.map((store) => store.location)];
  for (let a = 0; a < size; a += 1) {
    for (let b = a + 1; b < size; b += 1) {
      // A store without finite coordinates is never in a plan (D-290); 0 keeps every bound valid.
      const d = isFinitePoint(points[a]) && isFinitePoint(points[b]) ? haversineKm(points[a], points[b]) : 0;
      km[a * size + b] = km[b * size + a] = d;
    }
  }
  return { size, km };
}

/**
 * optimizePurchase routes every subset it visits, so a store without finite coordinates makes it
 * throw as soon as a visited subset USES that store (a store that buys nothing is never routed).
 * This finds the first such subset in the exhaustive search's own order (depth first, stores
 * ascending, at most maxStores) and routes its used stores, which throws the identical error. It
 * skips every part of the search where no such store can be used any more. Decision D-290.
 */
function throwLikeTheExhaustiveSearch(
  stores: Store[],
  maxStores: number,
  usedOf: (subset: readonly number[]) => number[],
  travelFor: (used: number[]) => Travel,
  cost: Float64Array,
  P: number
): void {
  const n = stores.length;
  const bad = stores.map((store, s) => (isFinitePoint(store?.location) ? -1 : s)).filter((s) => s !== -1);
  if (bad.length === 0) return;
  const subset: number[] = [];
  const winner = (l: number) => {
    let best = -1;
    for (const s of subset) if (cost[l * n + s] !== NONE && (best === -1 || cost[l * n + s] < cost[l * n + best])) best = s;
    return best;
  };
  /** Can bad store b still be used by some extension of `subset` whose next store is >= next? */
  const stillPossible = (b: number, next: number, used: number[]) => {
    if (subset.includes(b)) return used.includes(b);
    if (b < next || subset.length >= maxStores) return false;
    for (let l = 0; l < P; l += 1) {
      const c = cost[l * n + b];
      if (c === NONE) continue;
      const w = winner(l);
      if (w === -1 || c < cost[l * n + w]) return true; // b comes after every store of the subset: a tie is lost
    }
    return false;
  };
  const visit = (next: number): void => {
    let used: number[] = [];
    if (subset.length > 0) {
      used = usedOf(subset);
      if (bad.some((b) => used.includes(b))) travelFor(used); // throws, as optimizePurchase does here
    }
    if (!bad.some((b) => stillPossible(b, next, used))) return;
    if (subset.length === maxStores) return;
    for (let s = next; s < n; s += 1) {
      subset.push(s);
      visit(s + 1);
      subset.pop();
    }
  };
  visit(0);
}

interface SearchContext {
  n: number;
  P: number;
  maxStores: number;
  cost: Float64Array;
  distances: DistanceTable | null;
  rate: number;
  travelIsFree: boolean;
  costSet: (used: number[], withRoute: boolean) => Candidate;
  travelFor: (used: number[]) => Travel;
  bestByCount: Map<number, Candidate>;
  stats: LargeSearchStats;
}

/**
 * (travelCentsAtLeast and travelCentsAtLeastExact are exported for their unit tests only; tieLost is in pruning.ts.)
 *
 * A lower bound, in cents, of the travel cost of any plan whose round trip is at least `km` long
 * (D-291): planRoute's distance is rounded to 2 decimals (so it can be 0.005 km below the trip) and
 * the cost is then rounded to cents (so it can be half a cent below distance x rate).
 */
export function travelCentsAtLeast(km: number, rate: number): number {
  if (rate === 0 || km <= 0) return 0;
  const roundedKm = max(0, km - BOUND_MARGIN_KM - 0.005);
  return max(0, ceil(roundedKm * rate * 100 - 0.5 - 1e-6));
}

/** The same, exactly: toCents(roundTo(km, 2) x rate) is monotone in km, so a shorter trip never costs more. */
export function travelCentsAtLeastExact(km: number, rate: number): number {
  if (rate === 0 || km <= 0) return 0;
  return toCents(roundTo(max(0, km - BOUND_MARGIN_KM), 2) * rate);
}

/**
 * The branch and bound (D-289). Fills ctx.bestByCount with the best plan of every store count that
 * some tight set of at most maxStores stores reaches.
 */
function search(ctx: SearchContext): void {
  const { n, P, maxStores, cost, distances, rate, travelIsFree, costSet, bestByCount, stats } = ctx;

  // The stores of the branch (I, ascending) and, per line, the store of I that buys it.
  const chosen: number[] = [];
  const winner = new Int32Array(P).fill(-1);
  const winnerCost = new Float64Array(P).fill(NONE);
  const wins = new Int32Array(n);
  let unavailable = P;
  let itemsCents = 0;
  const changes: number[] = []; // undo log: line, previous winner
  const tourBound: number[] = [0]; // lower bound of the round trip through `chosen`, per depth
  const penaltyStack: number[][] = [new Array<number>(n + 1).fill(0)]; // Held-Karp penalties, per depth (D-305)
  const bounder = distances ? createTourBounder(distances) : null;
  const points: number[] = []; // `chosen` as table points (store s is point s + 1)
  // Reused by liveUpTo: savings per open store, a flag per open store, stores nearest home first.
  const savings = new Float64Array(n);
  const isOpen = new Uint8Array(n);
  const byHomeDistance = Array.from({ length: n }, (_, s) => s).sort((a, b) => (distances ? distances.km[a + 1] - distances.km[b + 1] : 0) || a - b);
  const nearestOpenKm = new Float64Array(n);
  const saved = new Float64Array(n + 1);

  const offer = (candidate: Candidate) => {
    const k = candidate.used.length;
    const current = bestByCount.get(k);
    if (!current || compareCandidates(candidate, current) < 0) bestByCount.set(k, candidate);
  };

  /** Adds store r to the branch. Returns the undo mark, and whether a store of the branch now buys nothing. */
  const include = (r: number): { mark: number; dead: boolean } => {
    const mark = changes.length;
    for (let l = 0; l < P; l += 1) {
      const c = cost[l * n + r];
      if (c === NONE) continue;
      const w = winner[l];
      if (w === -1 || c < winnerCost[l] || (c === winnerCost[l] && r < w)) {
        changes.push(l, w);
        if (w === -1) unavailable -= 1;
        else {
          wins[w] -= 1;
          itemsCents -= winnerCost[l];
        }
        winner[l] = r;
        winnerCost[l] = c;
        wins[r] += 1;
        itemsCents += c;
      }
    }
    chosen.push(r);
    let dead = wins[r] === 0;
    for (const s of chosen) if (wins[s] === 0) dead = true;
    if (!distances) tourBound.push(0);
    else {
      points.length = 0;
      for (const s of chosen) points.push(s + 1);
      const ascent = bounder!(points, { iterations: WARM_ITERATIONS, startPenalty: penaltyStack[penaltyStack.length - 1], lambda: WARM_LAMBDA });
      tourBound.push(ascent.km);
      penaltyStack.push(ascent.penalty);
    }
    return { mark, dead };
  };
  const undo = (mark: number) => {
    while (changes.length > mark) {
      const w = changes.pop()!;
      const l = changes.pop()!;
      const r = winner[l];
      wins[r] -= 1;
      itemsCents -= winnerCost[l];
      winner[l] = w;
      if (w === -1) {
        winnerCost[l] = NONE;
        unavailable += 1;
      } else {
        winnerCost[l] = cost[l * n + w];
        wins[w] += 1;
        itemsCents += winnerCost[l];
      }
    }
    chosen.pop();
    tourBound.pop();
    if (distances) penaltyStack.pop();
  };
  /** Can store r (after every store of the branch) buy some line from the branch? */
  const canBuySomething = (r: number): boolean => {
    for (let l = 0; l < P; l += 1) {
      const c = cost[l * n + r];
      if (c !== NONE && c < winnerCost[l]) return true;
    }
    return false;
  };

  /** The branch's own set, if it can still beat the best plan of its size: costed, and offered. */
  const considerChosen = () => {
    const k = chosen.length;
    const current = bestByCount.get(k);
    stats.candidates += 1;
    if (current && !travelIsFree) {
      // Decide on a bound of the travel first; route only when the set may win.
      // Strictly worse, or equal and after the best plan's stores (pruning.ts, D-306); from the cheapest bound to the dearest.
      const loses = (low: number) => boundLoses(unavailable, low, current, () => lexAfter(chosen, current.used));
      if (unavailable >= current.unavailable) {
        const km = tourBound[tourBound.length - 1];
        if (loses(itemsCents + travelCentsAtLeast(km, rate))) return;
        if (loses(itemsCents + travelCentsAtLeastExact(km, rate))) return;
        if (distances && chosen.length > 2 && chosen.length <= EXACT_BOUND_MAX_STOPS) {
          stats.exactBounds += 1;
          const shortest = shortestRoundTripKm(distances, chosen.map((s) => s + 1));
          if (loses(itemsCents + travelCentsAtLeastExact(shortest, rate))) return;
        }
      }
    }
    offer(costSet(chosen.slice(), false));
  };

  /**
   * Bounds for the branch's larger sets (the chosen stores plus 1 or more of `open`, all after
   * them). Returns the largest store count that may still beat the best plan of its size, or 0 when
   * no count can (the branch is cut).
   */
  const liveUpTo = (open: readonly number[], cap: number): number => {
    const size = chosen.length;
    const t0 = open.length;
    if (t0 === 0 || size >= cap) return 0;
    // Per line: the cheapest of the open stores; lines open stores can take; savings per open store.
    let uncoveredLow = 0; // lines nobody in the branch or open sells
    let base = 0; // cheapest possible items total for any set of the branch
    let newLinesCost = 0; // lines the chosen stores do not sell, at the open stores' lowest price
    let winnable = 0;
    savings.fill(0, 0, t0);
    for (let l = 0; l < P; l += 1) {
      let low = NONE;
      for (const r of open) if (cost[l * n + r] < low) low = cost[l * n + r];
      const mine = winnerCost[l];
      if (mine === NONE) {
        if (low === NONE) uncoveredLow += 1;
        else {
          base += low;
          newLinesCost += low;
          winnable += 1;
        }
      } else {
        base += min(mine, low);
        if (low < mine) {
          winnable += 1;
          for (let i = 0; i < t0; i += 1) {
            const c = cost[l * n + open[i]];
            if (c < mine) savings[i] += mine - c;
          }
        }
      }
    }
    const top = min(cap, size + t0, size + winnable);
    if (top <= size) return 0;
    const ascendingSavings = savings.subarray(0, t0).sort(); // in place; read from the end (largest first)
    if (distances) {
      for (const r of open) isOpen[r] = 1;
      let found = 0;
      for (let i = 0; i < n && found < top - size; i += 1) if (isOpen[byHomeDistance[i]]) nearestOpenKm[found++] = distances.km[byHomeDistance[i] + 1];
      for (const r of open) isOpen[r] = 0;
    }
    const chosenTour = tourBound[tourBound.length - 1];
    // saved[t]: the t largest single-store savings together (D-289 (3)).
    saved[0] = 0;
    for (let t = 1; t <= top - size; t += 1) saved[t] = saved[t - 1] + ascendingSavings[t0 - t];
    // Per store count (pruning.ts, D-306): a size with no plan yet is live; a size is cut only when its
    // bound is strictly worse than its best plan, or equal with the tie lost.
    return largestLiveSize(
      size + 1,
      top,
      (k) => bestByCount.get(k),
      uncoveredLow,
      (k) => {
        const t = k - size;
        const itemsLow = max(base, itemsCents + newLinesCost - saved[t]);
        const km = distances ? max(chosenTour, 2 * nearestOpenKm[t - 1]) : 0;
        return itemsLow + (travelIsFree ? 0 : travelCentsAtLeast(km, rate));
      },
      (best) => tieLost(chosen, open[0], best.used)
    );
  };

  const explore = (open: number[], cap: number): void => {
    stats.nodes += 1;
    let rest = open;
    while (rest.length > 0) {
      const live = liveUpTo(rest, cap);
      if (live === 0) {
        stats.cuts += 1;
        return;
      }
      const r = rest[0];
      rest = rest.slice(1);
      const { mark, dead } = include(r);
      if (dead) stats.deadEnds += 1;
      else {
        considerChosen();
        if (chosen.length < live) explore(rest.filter(canBuySomething), live);
      }
      undo(mark);
    }
  };

  warmStart(ctx);
  const sellers: number[] = [];
  for (let s = 0; s < n; s += 1) if (canBuySomething(s)) sellers.push(s);
  explore(sellers, maxStores);
}


/**
 * Good plans for every store count before the search starts, so that it can cut branches early
 * (D-292). Greedy: from the best single store, repeatedly add the store that makes the cheapest plan
 * (items plus an estimate of the extra travel), keeping every store of the set busy. Each set on the
 * way is costed exactly and offered as the best plan of its size. Any plan will do here: the search
 * only keeps a plan when it is really better.
 */
function warmStart(ctx: SearchContext): void {
  const { n, P, maxStores, cost, distances, rate, travelIsFree, costSet, bestByCount } = ctx;
  const offer = (candidate: Candidate) => {
    const k = candidate.used.length;
    const current = bestByCount.get(k);
    if (!current || compareCandidates(candidate, current) < 0) bestByCount.set(k, candidate);
  };
  const starts: Candidate[] = [];
  for (let s = 0; s < n; s += 1) {
    // Only stores that sell something wanted: a store that sells nothing is never routed (D-290).
    let sells = false;
    for (let l = 0; l < P && !sells; l += 1) sells = cost[l * n + s] !== NONE;
    if (sells) starts.push(costSet([s], false));
  }
  starts.sort(compareCandidates);
  for (const start of starts.slice(0, 3)) {
    let set = start.used.slice();
    offer(start);
    while (set.length < maxStores) {
      let pick = -1;
      let pickScore = NONE;
      let pickUnavailable = NONE;
      const tour = distances ? tourOrder(distances, set) : [];
      for (let r = 0; r < n; r += 1) {
        if (set.includes(r)) continue;
        const next = [...set, r].sort((a, b) => a - b);
        // Every store of the new set must buy something.
        const busy = new Set<number>();
        let unavailable = 0;
        let items = 0;
        for (let l = 0; l < P; l += 1) {
          let best = -1;
          for (const s of next) if (cost[l * n + s] !== NONE && (best === -1 || cost[l * n + s] < cost[l * n + best])) best = s;
          if (best === -1) unavailable += 1;
          else {
            busy.add(best);
            items += cost[l * n + best];
          }
        }
        if (busy.size !== next.length) continue;
        const extraKm = distances && !travelIsFree ? insertionKm(distances, tour, r) : 0;
        const score = items + extraKm * rate * 100;
        if (unavailable < pickUnavailable || (unavailable === pickUnavailable && score < pickScore)) {
          pick = r;
          pickScore = score;
          pickUnavailable = unavailable;
        }
      }
      if (pick === -1) break;
      set = [...set, pick].sort((a, b) => a - b);
      offer(costSet(set, false));
    }
  }
}

/** A cheap visiting order of a set (nearest neighbour from home), for insertion estimates only. */
function tourOrder(table: DistanceTable, set: readonly number[]): number[] {
  const left = set.map((s) => s + 1);
  const order: number[] = [];
  let at = 0;
  while (left.length > 0) {
    let pick = 0;
    for (let i = 1; i < left.length; i += 1) if (table.km[at * table.size + left[i]] < table.km[at * table.size + left[pick]]) pick = i;
    at = left[pick];
    order.push(at);
    left.splice(pick, 1);
  }
  return order;
}

/** The cheapest detour that adds store r to a round trip home -> order -> home (km). */
function insertionKm(table: DistanceTable, order: readonly number[], r: number): number {
  const { size, km } = table;
  const p = r + 1;
  const points = [0, ...order, 0];
  let bestExtra = NONE;
  for (let i = 0; i + 1 < points.length; i += 1) {
    const extra = km[points[i] * size + p] + km[p * size + points[i + 1]] - km[points[i] * size + points[i + 1]];
    if (extra < bestExtra) bestExtra = extra;
  }
  return bestExtra;
}

/**
 * The ShoppingPlan of a candidate, built exactly as optimizePurchase builds it (D-49): each line at
 * the cheapest store of the set (ties to the earlier store), stores in route order when there is a
 * route, else in input order; lines in basket order.
 */
function toShoppingPlan(candidate: Candidate, priced: PricedLine[], stores: Store[], n: number, cost: Float64Array): ShoppingPlan {
  const buyAt = priced.map((_, l) => {
    let best = -1;
    for (const s of candidate.used) if (cost[l * n + s] !== NONE && (best === -1 || cost[l * n + s] < cost[l * n + best])) best = s;
    return best;
  });
  const { route } = candidate.travel;
  const visitOrder = route
    ? route.stops.map((stop) => candidate.used.find((index) => stores[index].id === stop.storeId)!)
    : candidate.used;
  const planStores: PlanStore[] = visitOrder.map((index) => {
    const planLines: PlanLine[] = [];
    let subtotalCents = 0;
    priced.forEach(({ line, unitPrices, cents }, lineIndex) => {
      if (buyAt[lineIndex] !== index) return;
      subtotalCents += cents[index] as number;
      planLines.push({
        key: line.key,
        label: line.label,
        quantity: line.quantity,
        unitPrice: unitPrices[index] as number,
        lineTotal: fromCents(cents[index] as number),
      });
    });
    return { storeId: stores[index].id, lines: planLines, subtotal: fromCents(subtotalCents) };
  });
  return {
    storeIds: planStores.map((store) => store.storeId),
    stores: planStores,
    itemsTotal: fromCents(candidate.itemsCents),
    travelDistanceKm: candidate.travel.distanceKm,
    travelCost: fromCents(candidate.travel.costCents),
    grandTotal: fromCents(candidate.cents),
    unavailableKeys: priced.filter((_, i) => buyAt[i] === -1).map(({ line }) => line.key),
    route,
  };
}
