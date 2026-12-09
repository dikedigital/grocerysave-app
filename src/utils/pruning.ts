/**
 * The ranking and the cutting rules shared by both blocks of optimizePurchaseLarge: the search with
 * travel (optimizerLarge.ts) and store selection (storeSelection.ts). Decision D-306. Internal: not
 * re-exported from src/utils/index.ts.
 *
 * Written once, so that the rule "a branch is cut only when it cannot produce a better plan of ANY
 * store count it can still reach" cannot drift between the two blocks:
 *   1. Ranking (TECH_SPEC 5.4, D-47): fewest unavailable lines, then the lowest total in cents (grand
 *      total; the items total when travel is free), then fewest stores, then the earliest stores
 *      (store positions compared one by one).
 *   2. A lower bound LOSES to the best plan of a size only when it is STRICTLY worse (`>`, never `>=`):
 *      more unavailable lines, or as many and a higher total. An EQUAL bound is a tie: the branch may
 *      still hold a plan with the same figures and earlier stores, which wins the last tie-break.
 *   3. A tie is lost only when every set the branch can produce comes after the best plan's stores
 *      (tieLost).
 *   4. Per store count: byStoreCount needs the best plan of every size, so a branch is cut only when
 *      rules 2 and 3 say "loses" for every size it can reach; a size with no plan yet is always live.
 */

/** The figures a plan is ranked by. `cents` is the grand total (items + travel). */
export interface Ranked {
  unavailable: number;
  cents: number;
  /** Store positions, ascending. */
  used: readonly number[];
}

/** TECH_SPEC 5.4's ranking. Negative when `a` ranks first, 0 for the same figures and stores. */
export function compareRanked(a: Ranked, b: Ranked): number {
  if (a.unavailable !== b.unavailable) return a.unavailable - b.unavailable;
  if (a.cents !== b.cents) return a.cents - b.cents;
  if (a.used.length !== b.used.length) return a.used.length - b.used.length;
  for (let i = 0; i < a.used.length; i += 1) if (a.used[i] !== b.used[i]) return a.used[i] - b.used[i];
  return 0;
}

/** Store positions compared one by one (same length): does `a` come after `b`? */
export function lexAfter(a: readonly number[], b: readonly number[]): boolean {
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

/**
 * A lower bound (unavailable lines, cents) against the best plan of a size: `loses` only when
 * strictly worse, `ties` when equal, `mayWin` when better (rule 2).
 */
export function compareBound(lowUnavailable: number, lowCents: number, best: Ranked): 'loses' | 'ties' | 'mayWin' {
  if (lowUnavailable > best.unavailable) return 'loses';
  if (lowUnavailable < best.unavailable) return 'mayWin';
  if (lowCents > best.cents) return 'loses';
  if (lowCents < best.cents) return 'mayWin';
  return 'ties';
}

/**
 * Does every set of the branch come after `best` in the last tie-break (rule 3)? The branch's sets
 * are `chosenFirsts` (ascending) plus stores from `firstOpen` on, `best` is larger than chosenFirsts.
 * For the store-selection block, `chosenFirsts` are the first stores of the chosen classes and
 * `firstOpen` the first store of the first open class: a set's stores are never earlier than its
 * classes' first stores, position by position (D-297).
 */
export function tieLost(chosenFirsts: readonly number[], firstOpen: number, best: readonly number[]): boolean {
  for (let i = 0; i < chosenFirsts.length; i += 1) if (chosenFirsts[i] !== best[i]) return chosenFirsts[i] > best[i];
  return best[chosenFirsts.length] < firstOpen;
}

/**
 * Does a lower bound lose to the best plan of its size: strictly worse, or equal with the tie lost?
 * `tie` is only asked when the bound is equal (it may be dear to answer).
 */
export function boundLoses(lowUnavailable: number, lowCents: number, best: Ranked, tie: () => boolean): boolean {
  const verdict = compareBound(lowUnavailable, lowCents, best);
  return verdict === 'loses' || (verdict === 'ties' && tie());
}

/**
 * Rule 4: the largest store count from `from` to `to` that may still beat the best plan of its size,
 * or 0 when none can (the branch is cut). The branch's lower bound for plans of k stores is
 * (`lowUnavailable`, `lowCents(k)`): the unavailable lines do not depend on k. `tie(best)` says
 * whether the branch loses a tie against that best plan.
 */
export function largestLiveSize(
  from: number,
  to: number,
  bestOf: (k: number) => Ranked | undefined,
  lowUnavailable: number,
  lowCents: (k: number) => number,
  tie: (best: Ranked) => boolean
): number {
  let live = 0;
  for (let k = from; k <= to; k += 1) {
    const best = bestOf(k);
    if (!best) {
      live = k; // no plan of this size yet
      continue;
    }
    const verdict = compareBound(lowUnavailable, lowCents(k), best);
    if (verdict === 'mayWin' || (verdict === 'ties' && !tie(best))) live = k;
  }
  return live;
}
