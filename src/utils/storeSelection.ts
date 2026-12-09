/**
 * Store selection without travel: the branch and bound that optimizePurchaseLarge uses when there is
 * no home location (README roadmap milestone 1, step 2; TECH_SPEC 5.7; decisions D-294 to D-299).
 * Internal: not re-exported from src/utils/index.ts.
 *
 * The problem. Lines are priced per store in cents (`cost[line * n + store]`, Infinity when the
 * store does not sell the line). A set of stores buys each line at its cheapest store, ties to the
 * earlier store; a set is "tight" when every store of it buys at least one line. For every size k
 * from 1 to maxStores, find the best tight set of exactly k stores, ranked as optimizePurchase ranks
 * plans without travel (TECH_SPEC 5.4, D-47): fewest unavailable lines, then lowest items total,
 * then earliest stores (store positions compared one by one). Without a home these are exactly the
 * byStoreCount plans of the exhaustive search (D-289 (1)).
 *
 * Two levels (D-295). Stores with identical prices for every line (the branches of a chain: the
 * price sync writes a chain's feed to every store of the chain, TECH_SPEC 4.2) form a "store class".
 * What a set costs and which lines it misses depend only on its classes, and a tight set never holds
 * two stores of one class (the later one would lose every line to the earlier). So:
 *   1. a branch and bound over sets of classes finds, per size, the cheapest class sets;
 *   2. for a class set, the earliest tight choice of one store per class is found by a small
 *      depth-first search in store order ("realisation"): which store of a class is chosen only
 *      decides ties with other classes at the same price, and the order of stores.
 * With every store in a class of its own (no identical stores) level 1 is a search over stores.
 *
 * Pure: no randomness, no clock, no state between calls, no change to the arguments.
 */

/**
 * Globals read once: inside Jest's sandbox every read of a global name such as Infinity or Math in
 * a hot loop is slow (D-292).
 */
const NONE = Infinity;
const { min } = Math;

import { boundLoses, compareRanked, largestLiveSize, lexAfter, tieLost, type Ranked } from './pruning';

/** A tight set of stores and its ranking figures (`cents`: the items total; travel is free here). */
export interface SelectedSet extends Ranked {
  /** Store indexes, ascending. */
  used: number[];
}

/** Work done by one call (no effect on the result). */
export interface StoreSelectionStats {
  /** Store classes (stores that sell something, grouped by identical prices). */
  storeClasses: number;
  /** Branches opened by the class search. */
  nodes: number;
  /** Class sets costed. */
  classSets: number;
  /** Class sets for which the earliest tight choice of stores was searched. */
  realisations: number;
  /** Branches cut because they lose for every size they can reach. */
  cuts: number;
  /** Branches dropped because a chosen class can no longer buy anything, or no tight choice exists. */
  deadEnds: number;
}

/** TECH_SPEC 5.4 without travel: the shared ranking (pruning.ts, D-306). */
export const compareSelected = compareRanked;

/** Groups the stores that sell at least one line by identical prices; classes ordered by their first store. */
export function storeClasses(cost: Float64Array, n: number, lines: number): number[][] {
  const byKey = new Map<string, number[]>();
  const classes: number[][] = [];
  for (let s = 0; s < n; s += 1) {
    let sells = false;
    const column: number[] = [];
    for (let l = 0; l < lines; l += 1) {
      const c = cost[l * n + s];
      column.push(c);
      if (c !== NONE) sells = true;
    }
    if (!sells) continue;
    const key = column.join(',');
    const members = byKey.get(key);
    if (members) members.push(s);
    else {
      const created = [s];
      byKey.set(key, created);
      classes.push(created);
    }
  }
  return classes; // stores are visited in order, so each class's members are ascending and classes are ordered by first store
}

/**
 * The best tight set of every size from 1 to maxStores (only sizes some tight set reaches), for a
 * price table in cents. `maxStores` must already be clamped to 1..n (D-48).
 */
export function selectStores(cost: Float64Array, n: number, lines: number, maxStores: number): { bestByCount: Map<number, SelectedSet>; stats: StoreSelectionStats } {
  const P = lines;
  const classes = storeClasses(cost, n, P);
  const m = classes.length;
  const stats: StoreSelectionStats = { storeClasses: m, nodes: 0, classSets: 0, realisations: 0, cuts: 0, deadEnds: 0 };
  const bestByCount = new Map<number, SelectedSet>();
  if (m === 0 || P === 0) return { bestByCount, stats };

  const first = classes.map((members) => members[0]);
  const last = classes.map((members) => members[members.length - 1]);
  // classCost[l * m + q]: line l at (any store of) class q.
  const classCost = new Float64Array(P * m);
  for (let q = 0; q < m; q += 1) for (let l = 0; l < P; l += 1) classCost[l * m + q] = cost[l * n + first[q]];

  const offer = (set: SelectedSet) => {
    const k = set.used.length;
    const current = bestByCount.get(k);
    if (!current || compareSelected(set, current) < 0) bestByCount.set(k, set);
  };

  // ---- Level 1 state: the chosen classes (ascending) and, per line, the lowest price among them. ----
  const chosen: number[] = [];
  const low = new Float64Array(P).fill(NONE);
  let unavailable = P;
  let cents = 0;
  const changes: number[] = []; // undo log: line, previous low

  const include = (r: number): number => {
    const mark = changes.length;
    for (let l = 0; l < P; l += 1) {
      const c = classCost[l * m + r];
      if (c < low[l]) {
        changes.push(l, low[l]);
        if (low[l] === NONE) unavailable -= 1;
        else cents -= low[l];
        low[l] = c;
        cents += c;
      }
    }
    chosen.push(r);
    return mark;
  };
  const undo = (mark: number) => {
    while (changes.length > mark) {
      const previous = changes.pop()!;
      const l = changes.pop()!;
      cents -= low[l];
      if (previous === NONE) unavailable += 1;
      else cents += previous;
      low[l] = previous;
    }
    chosen.pop();
  };
  /**
   * Can class q's store win a tie on line l against the other chosen classes at the same lowest
   * price? Only if it can come before each of their stores: some store of q (at best its first) must
   * be earlier than some store of each of them (at best its last). Never for classes of one store
   * each, where q would have to be listed before an earlier class (D-296).
   */
  const mayWinTie = (q: number, l: number, price: number): boolean => {
    for (const other of chosen) if (other !== q && classCost[l * m + other] === price && first[q] > last[other]) return false;
    return true;
  };
  /** Every chosen class still has a line it may buy: otherwise no store of it can buy anything, now or after more classes are added. */
  const allCanBuy = (): boolean => {
    for (const q of chosen) {
      let buys = false;
      for (let l = 0; l < P && !buys; l += 1) buys = low[l] !== NONE && classCost[l * m + q] === low[l] && mayWinTie(q, l, low[l]);
      if (!buys) return false;
    }
    return true;
  };
  /** Can class r (not chosen) buy some line: cheaper than the chosen classes, or as cheap with a tie its store may win? */
  const canBuySomething = (r: number): boolean => {
    for (let l = 0; l < P; l += 1) {
      const c = classCost[l * m + r];
      if (c !== NONE && (c < low[l] || (c === low[l] && mayWinTie(r, l, c)))) return true;
    }
    return false;
  };

  // ---- Level 2: the earliest tight choice of one store per chosen class, or null. ----
  const storeClass = new Int32Array(n).fill(-1);
  classes.forEach((members, q) => members.forEach((s) => (storeClass[s] = q)));
  const taken = new Uint8Array(P);
  const assigned = new Uint8Array(m);
  const realise = (): number[] | null => {
    stats.realisations += 1;
    const inSet = new Uint8Array(m);
    for (const q of chosen) inSet[q] = 1;
    const candidates: number[] = [];
    for (let s = 0; s < n; s += 1) if (storeClass[s] !== -1 && inSet[storeClass[s]]) candidates.push(s);
    const lastOfClass = new Int32Array(m).fill(-1);
    candidates.forEach((s, i) => (lastOfClass[storeClass[s]] = i));
    const picked: number[] = [];
    const k = chosen.length;
    const walk = (i: number): boolean => {
      if (picked.length === k) return true;
      if (i === candidates.length) return false;
      const s = candidates[i];
      const q = storeClass[s];
      if (!assigned[q]) {
        // Lines s would buy: it is as cheap as the cheapest chosen class, and no earlier chosen store took the line.
        const won: number[] = [];
        for (let l = 0; l < P; l += 1) if (low[l] !== NONE && !taken[l] && cost[l * n + s] === low[l]) won.push(l);
        if (won.length > 0) {
          for (const l of won) taken[l] = 1;
          assigned[q] = 1;
          picked.push(s);
          if (walk(i + 1)) {
            for (const l of won) taken[l] = 0;
            assigned[q] = 0;
            return true;
          }
          picked.pop();
          assigned[q] = 0;
          for (const l of won) taken[l] = 0;
        }
        if (lastOfClass[q] === i) return false; // the class's last store: it cannot be skipped
      }
      return walk(i + 1);
    };
    return walk(0) ? picked : null;
  };

  /** The chosen classes as a candidate: costed, realised when it may win its size. Returns false when no tight choice exists (dead branch). */
  const considerChosen = (): boolean => {
    stats.classSets += 1;
    const k = chosen.length;
    const current = bestByCount.get(k);
    // Strictly worse, or equal with even its earliest conceivable stores after the best set's (pruning.ts, D-306).
    if (current && boundLoses(unavailable, cents, current, () => lexAfter(chosen.map((q) => first[q]), current.used))) return true;
    const used = realise();
    if (!used) return false;
    offer({ used, unavailable, cents });
    return true;
  };

  // Reused by liveUpTo.
  const savings = new Float64Array(m);
  const saved = new Float64Array(m + 1);

  /**
   * Bounds for the chosen classes plus one or more of `open` (all after them). Returns the largest
   * size that may still beat the best set of its size, or 0 when none can (the branch is cut).
   * As D-289 (3): per size, fewest unavailable lines, then the items total: the larger of "each
   * line at its cheapest class" and "the chosen classes' total minus the t largest single-class
   * savings". Classes are distinct, so no saving is counted twice.
   */
  const liveUpTo = (open: readonly number[], cap: number): number => {
    const size = chosen.length;
    const t0 = open.length;
    if (t0 === 0 || size >= cap) return 0;
    let uncoveredLow = 0;
    let base = 0;
    let newLinesCost = 0;
    let winnable = 0;
    savings.fill(0, 0, t0);
    for (let l = 0; l < P; l += 1) {
      let lowOpen = NONE;
      for (const r of open) if (classCost[l * m + r] < lowOpen) lowOpen = classCost[l * m + r];
      const mine = low[l];
      if (mine === NONE) {
        if (lowOpen === NONE) uncoveredLow += 1;
        else {
          base += lowOpen;
          newLinesCost += lowOpen;
          winnable += 1;
        }
      } else {
        base += min(mine, lowOpen);
        if (lowOpen < mine) {
          winnable += 1; // an added class may take it by price
          for (let i = 0; i < t0; i += 1) {
            const c = classCost[l * m + open[i]];
            if (c < mine) savings[i] += mine - c;
          }
        } else if (lowOpen === mine) {
          // ... or by a tie its store wins
          for (const r of open) {
            if (classCost[l * m + r] === mine && mayWinTie(r, l, mine)) {
              winnable += 1;
              break;
            }
          }
        }
      }
    }
    const top = min(cap, size + t0, size + winnable);
    if (top <= size) return 0;
    const ascending = savings.subarray(0, t0).sort(); // in place; the largest are at the end
    saved[0] = 0;
    for (let t = 1; t <= top - size; t += 1) saved[t] = saved[t - 1] + ascending[t0 - t];
    // Per store count (pruning.ts, D-306).
    return largestLiveSize(
      size + 1,
      top,
      (k) => bestByCount.get(k),
      uncoveredLow,
      (k) => {
        const t = k - size;
        return base > cents + newLinesCost - saved[t] ? base : cents + newLinesCost - saved[t];
      },
      (best) => tieLost(chosen.map((q) => first[q]), first[open[0]], best.used)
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
      const mark = include(r);
      if (!allCanBuy() || !considerChosen()) stats.deadEnds += 1;
      else if (chosen.length < live) explore(rest.filter(canBuySomething), live);
      undo(mark);
    }
  };

  warmStart();
  explore(Array.from({ length: m }, (_, q) => q), maxStores);
  return { bestByCount, stats };

  /**
   * Good sets of every size before the search, so that it can cut early (as D-292 (1)): greedy from
   * the three best single classes, adding each time the class that makes the best set (fewest
   * unavailable lines, then cheapest) and still has a tight choice of stores.
   */
  function warmStart(): void {
    const singles = Array.from({ length: m }, (_, q) => q)
      .map((q) => {
        const mark = include(q);
        const figures = { q, unavailable, cents };
        undo(mark);
        return figures;
      })
      .sort((a, b) => a.unavailable - b.unavailable || a.cents - b.cents || a.q - b.q);
    for (const start of singles.slice(0, 3)) {
      const marks: number[] = [];
      const add = (q: number) => marks.push(include(q));
      add(start.q);
      offer({ used: [first[start.q]], unavailable, cents });
      const inSet = new Uint8Array(m);
      inSet[start.q] = 1;
      while (chosen.length < maxStores) {
        const options: { q: number; unavailable: number; cents: number }[] = [];
        for (let q = 0; q < m; q += 1) {
          if (inSet[q]) continue;
          const mark = include(q);
          if (allCanBuy()) options.push({ q, unavailable, cents });
          undo(mark);
        }
        options.sort((a, b) => a.unavailable - b.unavailable || a.cents - b.cents || a.q - b.q);
        let added = false;
        for (const option of options) {
          // include() keeps `chosen` in insertion order; realise() only needs the set.
          add(option.q);
          const used = realise();
          if (used) {
            inSet[option.q] = 1;
            offer({ used, unavailable, cents });
            added = true;
            break;
          }
          undo(marks.pop()!);
        }
        if (!added) break;
      }
      while (marks.length > 0) undo(marks.pop()!);
    }
  }
}
