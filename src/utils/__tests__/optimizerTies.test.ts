/**
 * byStoreCount and ties in optimizePurchaseLarge (roadmap milestone 1, step 4; decisions D-306 and
 * D-307): the tie cases built on purpose (tests/fixtures/tieCases.ts) and the shared cutting rules
 * (src/utils/pruning.ts): per store count, `>` not `>=`. MANUAL_TESTING M64.
 *
 * For every case: (1) equal to the exhaustive optimiser, also with the stores listed in reverse;
 * (2) the answer worked out by hand; (3) the block that ran; (4) the WITNESS really ties: the plan of
 * exactly its stores has the same unavailable lines and the same total as the winner, so only a
 * tie-break decides; (5) reversing the store list changes the winner when "earliest stores" decides,
 * and does not when "fewest stores" does.
 */
import type { OptimizationResult, ShoppingPlan } from '../../models';
import { optimizePurchase } from '../optimizer';
import { optimizePurchaseLarge, optimizePurchaseLargeWithStats } from '../optimizerLarge';
import { boundLoses, compareBound, compareRanked, largestLiveSize, tieLost, type Ranked } from '../pruning';
import { compareOnInstance } from '../../../tests/fixtures/optimizerHarness';
import { reversed, tieCases, type TieCase } from '../../../tests/fixtures/tieCases';

const CASES = tieCases();
const planOf = (result: OptimizationResult, which: 'best' | number): ShoppingPlan | undefined =>
  which === 'best' ? result.bestPlan ?? undefined : result.byStoreCount.find((plan) => plan.storeIds.length === which);
const sorted = (ids: readonly string[]) => [...ids].sort();

describe('the tie cases, built on purpose', () => {
  it('the catalogue covers both blocks and both tie-breaks', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(15);
    expect(new Set(CASES.map((c) => c.block))).toStrictEqual(new Set(['storeSelection', 'withTravel']));
    expect(new Set(CASES.map((c) => c.witness.decidedBy))).toStrictEqual(new Set(['fewest stores', 'earliest stores']));
    expect(CASES.some((c) => typeof c.witness.tiesWith === 'number')).toBe(true); // ties inside byStoreCount
  });

  describe.each(CASES.map((c) => [`${c.id}: ${c.title}`, c] as [string, TieCase]))('%s', (_title, tie) => {
    const { instance } = tie;
    const result = optimizePurchaseLarge(instance.lines, instance.stores, instance.prices, instance.options);

    it('equals the exhaustive optimiser, as listed and with the stores reversed', () => {
      expect(compareOnInstance(optimizePurchase, optimizePurchaseLarge, instance).differences).toStrictEqual([]);
      expect(compareOnInstance(optimizePurchase, optimizePurchaseLarge, reversed(instance)).differences).toStrictEqual([]);
    });

    it('gives the answer worked out by hand, from the expected block', () => {
      if (tie.expect.best) expect(result.bestPlan!.storeIds).toStrictEqual(tie.expect.best);
      if (tie.expect.single) expect(result.cheapestSingleStore!.storeIds).toStrictEqual(tie.expect.single);
      for (const [count, ids] of Object.entries(tie.expect.byCount ?? {})) expect(planOf(result, Number(count))!.storeIds).toStrictEqual(ids);
      expect(optimizePurchaseLargeWithStats(instance.lines, instance.stores, instance.prices, instance.options).stats.search).toBe(tie.block);
    });

    it(`the witness really ties (${tie.witness.decidedBy} decides)`, () => {
      const winner = planOf(result, tie.witness.tiesWith)!;
      const witnessStores = instance.stores.filter((s) => tie.witness.storeIds.includes(s.id));
      const alone = optimizePurchase(instance.lines, witnessStores, instance.prices, { ...instance.options, maxStores: witnessStores.length });
      const witness = alone.byStoreCount.find((plan) => plan.storeIds.length === witnessStores.length)!;
      expect(sorted(witness.storeIds)).toStrictEqual(sorted(tie.witness.storeIds)); // a plan of exactly these stores
      // Lines only the left-out stores sell become "unpriced" in the smaller list: for the comparison they are
      // lines the witness cannot buy, as in the full list.
      const missed = witness.unavailableKeys.length + alone.unpricedKeys.filter((key) => !result.unpricedKeys.includes(key)).length;
      expect([missed, witness.grandTotal]).toStrictEqual([winner.unavailableKeys.length, winner.grandTotal]);
      if (tie.witness.decidedBy === 'fewest stores') expect(witness.storeIds.length).toBeGreaterThan(winner.storeIds.length);
      else expect(witness.storeIds.length).toBe(winner.storeIds.length);
    });

    it(tie.reverseChangesWinner ? 'listing the stores in reverse changes the winner' : 'listing the stores in reverse keeps the winner', () => {
      const flipped = reversed(instance);
      const other = optimizePurchaseLarge(flipped.lines, flipped.stores, flipped.prices, flipped.options);
      const before = sorted(planOf(result, tie.witness.tiesWith)!.storeIds);
      const after = sorted(planOf(other, tie.witness.tiesWith)!.storeIds);
      if (tie.reverseChangesWinner) expect(after).not.toStrictEqual(before);
      else expect(after).toStrictEqual(before);
    });

    if (tie.lineAt) {
      it('each line is bought where the tie rule says, as listed and reversed', () => {
        const at = (plan: ShoppingPlan) => Object.fromEntries(plan.stores.flatMap((s) => s.lines.map((l) => [l.key, s.storeId])));
        expect(at(planOf(result, tie.lineAt!.plan)!)).toStrictEqual(tie.lineAt!.lines);
        const flipped = reversed(instance);
        expect(at(planOf(optimizePurchaseLarge(flipped.lines, flipped.stores, flipped.prices, flipped.options), tie.lineAt!.plan)!)).toStrictEqual(tie.lineAt!.reversed);
      });
    }
  });
});

describe('the shared cutting rules (pruning.ts, D-306)', () => {
  const best: Ranked = { unavailable: 1, cents: 1000, used: [0, 4] };

  it('`>` not `>=`: an equal bound is a tie, never a loss; only strictly worse loses', () => {
    expect(compareBound(1, 1000, best)).toBe('ties');
    expect(compareBound(1, 1001, best)).toBe('loses');
    expect(compareBound(2, 0, best)).toBe('loses'); // more unavailable lines lose, whatever the price
    expect(compareBound(1, 999, best)).toBe('mayWin');
    expect(compareBound(0, 99999, best)).toBe('mayWin'); // fewer unavailable lines may win, whatever the price
  });

  it('an equal bound loses only when the tie is lost, and the tie is only asked about when the bound is equal', () => {
    let asked = 0;
    const tie = (answer: boolean) => () => {
      asked += 1;
      return answer;
    };
    expect(boundLoses(1, 1000, best, tie(false))).toBe(false);
    expect(boundLoses(1, 1000, best, tie(true))).toBe(true);
    expect(asked).toBe(2);
    expect(boundLoses(1, 1001, best, tie(false))).toBe(true);
    expect(boundLoses(1, 999, best, tie(true))).toBe(false);
    expect(asked).toBe(2);
  });

  it('per store count: a branch is cut only when EVERY size it can reach loses; a size without a plan is live', () => {
    const bests = new Map<number, Ranked>([
      [2, { unavailable: 0, cents: 500, used: [0, 1] }],
      [3, { unavailable: 0, cents: 400, used: [0, 1, 2] }],
    ]);
    const bound = (byK: Record<number, number>) => (k: number) => byK[k];
    // Size 2 loses (600 > 500), size 3 may win (390 < 400): live up to 3.
    expect(largestLiveSize(2, 3, (k) => bests.get(k), 0, bound({ 2: 600, 3: 390 }), () => true)).toBe(3);
    // Both lose: cut.
    expect(largestLiveSize(2, 3, (k) => bests.get(k), 0, bound({ 2: 600, 3: 401 }), () => true)).toBe(0);
    // Size 3 ties and the tie is not lost: live.
    expect(largestLiveSize(2, 3, (k) => bests.get(k), 0, bound({ 2: 600, 3: 400 }), () => false)).toBe(3);
    // Size 4 has no plan yet: live, whatever sizes 2 and 3 say.
    expect(largestLiveSize(2, 4, (k) => bests.get(k), 0, bound({ 2: 600, 3: 401, 4: 10 ** 9 }), () => true)).toBe(4);
    // Size 2 may win but size 3 loses: live up to 2 only (the children need not search 3).
    expect(largestLiveSize(2, 3, (k) => bests.get(k), 0, bound({ 2: 499, 3: 401 }), () => true)).toBe(2);
  });

  it('the ranking: fewer unavailable, then cheaper, then fewer stores, then earlier stores', () => {
    const r = (unavailable: number, cents: number, used: number[]): Ranked => ({ unavailable, cents, used });
    expect(compareRanked(r(0, 900, [5]), r(1, 100, [0]))).toBeLessThan(0);
    expect(compareRanked(r(0, 100, [5]), r(0, 101, [0]))).toBeLessThan(0);
    expect(compareRanked(r(0, 100, [5]), r(0, 100, [0, 1]))).toBeLessThan(0);
    expect(compareRanked(r(0, 100, [0, 1, 7]), r(0, 100, [0, 2, 3]))).toBeLessThan(0); // decided at the second store
    expect(compareRanked(r(0, 100, [0, 2]), r(0, 100, [0, 2]))).toBe(0);
  });

  it('tieLost on the T5 case: the branch holding {s0, s1} does NOT lose its tie with the first guess {s1, s2}', () => {
    // Branch with s0 chosen and s1 the first open store: its set {0, 1} comes before {1, 2}.
    expect(tieLost([0], 1, [1, 2])).toBe(false);
    // Branch that left s0 out and chose s2 (first open store 3): {2, 3} comes after {1, 2}... but {1, 2} itself
    // is in the branch with s1 chosen, so: chosen [1], first open 2: {1, 2} is not after itself.
    expect(tieLost([1], 2, [1, 2])).toBe(false);
    expect(tieLost([2], 3, [1, 2])).toBe(true);
  });
});
