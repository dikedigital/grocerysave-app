/**
 * Lower bounds on the length of a round trip from home through a set of points (decision D-288).
 * Internal to optimizePurchaseLarge (src/utils/optimizerLarge.ts); not re-exported from
 * src/utils/index.ts.
 *
 * Why a bound and not planRoute: the optimisers price travel with planRoute, which is exact up to
 * 8 stops and a heuristic beyond (TECH_SPEC 5.5). A heuristic route can get LONGER when a stop is
 * removed, so the route of the stores a branch must visit is not a bound for the branch's larger
 * sets. What always holds is: planRoute's route through U >= the shortest round trip through U >=
 * the shortest round trip through any I inside U (straight-line distances obey the triangle
 * inequality) >= any lower bound of the shortest round trip through I. The bounds below are lower
 * bounds of the shortest round trip, so they are safe for every set that contains I, whatever
 * planRoute does.
 */

/**
 * Globals read once (D-292): inside Jest's sandbox every read of a global name such as Infinity or
 * Math goes through the sandbox and made the hot loops about 5 times slower than in Node.
 */
const NONE = Infinity;
const { min, max } = Math;

/**
 * Distances between home (point 0) and stores (point i + 1), in a flat square matrix of side
 * `size = stores + 1`: `km[a * size + b]`.
 */
export interface DistanceTable {
  size: number;
  km: Float64Array;
}

/**
 * The 1-tree bound, for a round trip from home (point 0) through the points `set` (indexes of
 * points, 1-based: store i is point i + 1):
 *   - no point: 0; one point: there and back, exactly;
 *   - otherwise: a minimum spanning tree of the set's points (Prim) plus the two shortest edges from
 *     home to the set. A round trip is a path through the set (at least the spanning tree) plus two
 *     edges from home (at least the two shortest).
 * It is also never below twice the distance to the farthest point. O(set size squared).
 */
export function oneTreeBoundKm(table: DistanceTable, set: readonly number[]): number {
  const { size, km } = table;
  const count = set.length;
  if (count === 0) return 0;
  if (count === 1) return 2 * km[set[0]];
  let first = NONE;
  let second = NONE;
  let farthest = 0;
  for (const point of set) {
    const d = km[point];
    if (d < first) {
      second = first;
      first = d;
    } else if (d < second) second = d;
    if (d > farthest) farthest = d;
  }
  // Prim's algorithm on the set's points.
  const inTree = new Array<boolean>(count).fill(false);
  const nearest = new Array<number>(count).fill(NONE);
  nearest[0] = 0;
  let tree = 0;
  for (let step = 0; step < count; step += 1) {
    let pick = -1;
    for (let i = 0; i < count; i += 1) if (!inTree[i] && (pick === -1 || nearest[i] < nearest[pick])) pick = i;
    inTree[pick] = true;
    tree += nearest[pick];
    const row = set[pick] * size;
    for (let i = 0; i < count; i += 1) {
      if (inTree[i]) continue;
      const d = km[row + set[i]];
      if (d < nearest[i]) nearest[i] = d;
    }
  }
  return max(tree + first + second, 2 * farthest);
}

/**
 * The exact shortest round trip from home through `set` (Held-Karp dynamic programming,
 * O(2^k x k^2)). Used by the tests as the reference for the bounds, and by optimizePurchaseLarge as an exact bound for sets of up to 12 stops before it routes them.
 */
export function shortestRoundTripKm(table: DistanceTable, set: readonly number[]): number {
  const { size, km } = table;
  const k = set.length;
  if (k === 0) return 0;
  const full = (1 << k) - 1;
  const best = new Float64Array((1 << k) * k).fill(NONE);
  for (let i = 0; i < k; i += 1) best[(1 << i) * k + i] = km[set[i]];
  for (let mask = 1; mask <= full; mask += 1) {
    for (let last = 0; last < k; last += 1) {
      const here = best[mask * k + last];
      if (!(mask & (1 << last)) || here === NONE) continue;
      for (let next = 0; next < k; next += 1) {
        if (mask & (1 << next)) continue;
        const to = mask | (1 << next);
        const length = here + km[set[last] * size + set[next]];
        if (length < best[to * k + next]) best[to * k + next] = length;
      }
    }
  }
  let shortest = NONE;
  for (let last = 0; last < k; last += 1) shortest = min(shortest, best[full * k + last] + km[set[last] * size]);
  return shortest;
}

/**
 * The 1-tree of `set` under penalised weights d(i, j) + penalty[i] + penalty[j] (home is point 0, with
 * penalty[0]; set points are 1-based as everywhere here), minus 2 x the sum of the penalties of home
 * and the set. Returns that value and how many edges of the 1-tree touch each point (in the order of
 * `set`, home last).
 *
 * Why it is a lower bound of the shortest round trip, for ANY penalties (D-301): a round trip enters
 * and leaves every point once, so under the penalised weights every round trip costs exactly its
 * length + 2 x the sum of the penalties; a round trip is also a 1-tree (a path through the set, which
 * is a spanning tree, plus two edges at home), so the cheapest penalised 1-tree costs at most the
 * shortest round trip's penalised length. Subtracting 2 x the sum of the penalties on both sides
 * gives: penalised 1-tree - 2 x sum <= shortest round trip.
 */
export function penalisedOneTreeKm(table: DistanceTable, set: readonly number[], penalty: readonly number[]): { km: number; degree: number[] } {
  const { size, km } = table;
  const count = set.length;
  const degree = new Array<number>(count + 1).fill(0);
  let penaltySum = penalty[0];
  for (const point of set) penaltySum += penalty[point];
  if (count === 0) return { km: 0, degree };
  const weight = (a: number, b: number) => km[a * size + b] + penalty[a] + penalty[b];
  // Prim on the set's points.
  const inTree = new Array<boolean>(count).fill(false);
  const nearest = new Array<number>(count).fill(NONE);
  const parent = new Array<number>(count).fill(-1);
  nearest[0] = 0;
  let total = 0;
  for (let step = 0; step < count; step += 1) {
    let pick = -1;
    for (let i = 0; i < count; i += 1) if (!inTree[i] && (pick === -1 || nearest[i] < nearest[pick])) pick = i;
    inTree[pick] = true;
    total += nearest[pick];
    if (parent[pick] !== -1) {
      degree[pick] += 1;
      degree[parent[pick]] += 1;
    }
    for (let i = 0; i < count; i += 1) {
      if (inTree[i]) continue;
      const w = weight(set[pick], set[i]);
      if (w < nearest[i]) {
        nearest[i] = w;
        parent[i] = pick;
      }
    }
  }
  // The two cheapest penalised edges at home (one point: the same edge twice, there and back).
  let firstAt = -1;
  let secondAt = -1;
  for (let i = 0; i < count; i += 1) {
    const w = weight(0, set[i]);
    if (firstAt === -1 || w < weight(0, set[firstAt])) {
      secondAt = firstAt;
      firstAt = i;
    } else if (secondAt === -1 || w < weight(0, set[secondAt])) secondAt = i;
  }
  if (secondAt === -1) secondAt = firstAt;
  total += weight(0, set[firstAt]) + weight(0, set[secondAt]);
  degree[firstAt] += 1;
  degree[secondAt] += 1;
  degree[count] = 2;
  return { km: total - 2 * penaltySum, degree };
}

/** One step of the ascent, for the manual check (tests/manual/tour-bound.ts). */
export interface AscentStep {
  iteration: number;
  /** The penalised 1-tree bound with this iteration's penalties. */
  km: number;
  /** The best bound so far. */
  bestKm: number;
  /** Points touched by more or fewer than 2 edges of this 1-tree (0: the 1-tree is a round trip). */
  offDegree: number;
}

/** Options of heldKarpAscent. */
export interface AscentOptions {
  /** Most iterations (default 50, D-304). */
  iterations?: number;
  /**
   * Penalties to start from, indexed by point (home 0, store i at i + 1); default all 0. A branch and
   * bound passes its parent branch's final penalties, so a few iterations suffice (D-305). Not changed.
   */
  startPenalty?: readonly number[];
  /** The first step factor (default 2, Held and Karp's value; D-304). */
  lambda?: number;
  /** Receives one entry per iteration (tests/manual/tour-bound.ts). */
  trace?: AscentStep[];
}

/**
 * The Held-Karp lower bound (D-301): penalties raised by subgradient ascent, Held and Karp's method.
 * Each iteration computes the penalised 1-tree; a point touched by more than 2 of its edges gets a
 * higher penalty (so the tree uses it less), a point touched by only 1 a lower one. The step is
 * lambda x (upper - bound) / (sum of squared degree excesses), with `upper` the length of a
 * nearest-neighbour round trip (any round trip will do) and lambda starting at 2, halved after 5
 * iterations without a better bound. It stops after `iterations`, or at once when the 1-tree is a
 * round trip (then the bound IS the shortest round trip). The result is the best bound met, never
 * below the plain 1-tree or twice the farthest point, with the penalties that gave the last iteration
 * (to start a child branch from, D-305).
 *
 * Validity does not depend on the starting penalties, the step rule, the number of iterations or
 * convergence: every iteration's value is a lower bound on its own (penalisedOneTreeKm).
 * Deterministic: the same input always gives the same iterations and the same number.
 */
export function heldKarpAscent(table: DistanceTable, set: readonly number[], options: AscentOptions = {}): { km: number; penalty: number[] } {
  const { size, km } = table;
  const penalty = options.startPenalty ? options.startPenalty.slice() : new Array<number>(size).fill(0);
  const count = set.length;
  const plain = oneTreeBoundKm(table, set);
  if (count <= 2) return { km: plain, penalty }; // exact for 0, 1 and 2 points
  const iterations = options.iterations ?? 50;
  // An upper bound: a nearest-neighbour round trip.
  const left = [...set];
  let at = 0;
  let upper = 0;
  while (left.length > 0) {
    let pick = 0;
    for (let i = 1; i < left.length; i += 1) if (km[at * size + left[i]] < km[at * size + left[pick]]) pick = i;
    upper += km[at * size + left[pick]];
    at = left[pick];
    left.splice(pick, 1);
  }
  upper += km[at];

  let best = -NONE;
  let lambda = options.lambda ?? 2;
  let sinceBetter = 0;
  for (let iteration = 1; iteration <= iterations; iteration += 1) {
    const { km: bound, degree } = penalisedOneTreeKm(table, set, penalty);
    let squares = 0;
    let off = 0;
    for (let i = 0; i < count; i += 1) {
      const excess = degree[i] - 2;
      squares += excess * excess;
      if (excess !== 0) off += 1;
    }
    if (bound > best + 1e-12) {
      best = bound;
      sinceBetter = 0;
    } else if (++sinceBetter >= 5) {
      lambda /= 2;
      sinceBetter = 0;
    }
    options.trace?.push({ iteration, km: bound, bestKm: best, offDegree: off });
    if (off === 0 || squares === 0) break; // the 1-tree is a round trip: the bound is exact
    const step = (lambda * max(upper - bound, 0)) / squares;
    if (step === 0) break;
    for (let i = 0; i < count; i += 1) penalty[set[i]] += step * (degree[i] - 2);
  }
  return { km: max(best, plain), penalty };
}

/** The Held-Karp lower bound from no penalties (heldKarpAscent's bound). */
export function heldKarpBoundKm(table: DistanceTable, set: readonly number[], iterations = 50, trace?: AscentStep[]): number {
  return heldKarpAscent(table, set, { iterations, trace }).km;
}

/**
 * The Held-Karp ascent with reusable buffers, for a branch and bound that bounds thousands of sets
 * (D-305). Same numbers as heldKarpAscent (tested), without allocating arrays per iteration. Create
 * one per search: it holds no state between calls other than its scratch buffers, and the penalties
 * it returns are fresh arrays.
 */
export function createTourBounder(table: DistanceTable): (set: readonly number[], options: AscentOptions) => { km: number; penalty: number[] } {
  const { size, km } = table;
  const inTree = new Uint8Array(size);
  const nearest = new Float64Array(size);
  const parent = new Int32Array(size);
  const degree = new Int32Array(size + 1);
  const visited = new Uint8Array(size);

  /** The penalised 1-tree (as penalisedOneTreeKm), its degrees left in `degree`. */
  const oneTree = (set: readonly number[], penalty: readonly number[]): number => {
    const count = set.length;
    let penaltySum = penalty[0];
    for (let i = 0; i < count; i += 1) {
      penaltySum += penalty[set[i]];
      inTree[i] = 0;
      nearest[i] = NONE;
      parent[i] = -1;
      degree[i] = 0;
    }
    degree[count] = 2;
    nearest[0] = 0;
    let total = 0;
    for (let step = 0; step < count; step += 1) {
      let pick = -1;
      for (let i = 0; i < count; i += 1) if (!inTree[i] && (pick === -1 || nearest[i] < nearest[pick])) pick = i;
      inTree[pick] = 1;
      total += nearest[pick];
      if (parent[pick] !== -1) {
        degree[pick] += 1;
        degree[parent[pick]] += 1;
      }
      const from = set[pick];
      const row = from * size;
      const pFrom = penalty[from];
      for (let i = 0; i < count; i += 1) {
        if (inTree[i]) continue;
        const to = set[i];
        const w = km[row + to] + pFrom + penalty[to];
        if (w < nearest[i]) {
          nearest[i] = w;
          parent[i] = pick;
        }
      }
    }
    let firstAt = -1;
    let secondAt = -1;
    let firstW = NONE;
    let secondW = NONE;
    for (let i = 0; i < count; i += 1) {
      const w = km[set[i]] + penalty[0] + penalty[set[i]];
      if (firstAt === -1 || w < firstW) {
        secondAt = firstAt;
        secondW = firstW;
        firstAt = i;
        firstW = w;
      } else if (secondAt === -1 || w < secondW) {
        secondAt = i;
        secondW = w;
      }
    }
    if (secondAt === -1) {
      secondAt = firstAt;
      secondW = firstW;
    }
    total += firstW + secondW;
    degree[firstAt] += 1;
    degree[secondAt] += 1;
    return total - 2 * penaltySum;
  };

  return (set, options) => {
    const penalty = options.startPenalty ? options.startPenalty.slice() : new Array<number>(size).fill(0);
    const count = set.length;
    const plain = oneTreeBoundKm(table, set);
    if (count <= 2) return { km: plain, penalty };
    const iterations = options.iterations ?? 50;
    // An upper bound: a nearest-neighbour round trip.
    for (let i = 0; i < count; i += 1) visited[i] = 0;
    let at = 0;
    let upper = 0;
    for (let step = 0; step < count; step += 1) {
      let pick = -1;
      for (let i = 0; i < count; i += 1) if (!visited[i] && (pick === -1 || km[at * size + set[i]] < km[at * size + set[pick]])) pick = i;
      visited[pick] = 1;
      upper += km[at * size + set[pick]];
      at = set[pick];
    }
    upper += km[at];
    let best = -NONE;
    let lambda = options.lambda ?? 2;
    let sinceBetter = 0;
    for (let iteration = 1; iteration <= iterations; iteration += 1) {
      const bound = oneTree(set, penalty);
      let squares = 0;
      let off = 0;
      for (let i = 0; i < count; i += 1) {
        const excess = degree[i] - 2;
        squares += excess * excess;
        if (excess !== 0) off += 1;
      }
      if (bound > best + 1e-12) {
        best = bound;
        sinceBetter = 0;
      } else if (++sinceBetter >= 5) {
        lambda /= 2;
        sinceBetter = 0;
      }
      options.trace?.push({ iteration, km: bound, bestKm: best, offDegree: off });
      if (off === 0 || squares === 0) break;
      const step = (lambda * max(upper - bound, 0)) / squares;
      if (step === 0) break;
      for (let i = 0; i < count; i += 1) penalty[set[i]] += step * (degree[i] - 2);
    }
    return { km: max(best, plain), penalty };
  };
}
