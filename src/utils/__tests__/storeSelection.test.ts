/**
 * The store-selection block (src/utils/storeSelection.ts; decisions D-294 to D-299), tested on its own:
 * price tables in cents against an independent brute force over every subset of stores. The
 * brute force shares no code with the module: for each subset it buys every line at the cheapest
 * store (ties to the earlier store), keeps the subset's used stores, and ranks as TECH_SPEC 5.4 does
 * without travel. MANUAL_TESTING M62.
 */
import { compareSelected, selectStores, storeClasses, type SelectedSet } from '../storeSelection';
import { tieLost } from '../pruning';
import { seededRandom } from '../../../tests/fixtures/cityInstances';

const NONE = Infinity;

/** cost[l * n + s] from rows of prices per line (null: not sold). */
function table(rows: (number | null)[][]): { cost: Float64Array; n: number; lines: number } {
  const lines = rows.length;
  const n = rows[0]?.length ?? 0;
  const cost = new Float64Array(lines * n);
  rows.forEach((row, l) => row.forEach((c, s) => (cost[l * n + s] = c === null ? NONE : c)));
  return { cost, n, lines };
}

/** TECH_SPEC 5.4 without travel, for two sets of the same size: fewer unavailable, then cheaper, then earliest stores. */
function ranksBefore(a: SelectedSet, b: SelectedSet): boolean {
  if (a.unavailable !== b.unavailable) return a.unavailable < b.unavailable;
  if (a.cents !== b.cents) return a.cents < b.cents;
  const i = a.used.findIndex((store, position) => store !== b.used[position]);
  return i !== -1 && a.used[i] < b.used[i];
}

/** The best tight set of each size, by trying every subset of at most maxStores stores. */
function bruteForce(cost: Float64Array, n: number, lines: number, maxStores: number): Map<number, SelectedSet> {
  const best = new Map<number, SelectedSet>();
  for (let mask = 1; mask < 1 << n; mask += 1) {
    const subset = [...Array(n).keys()].filter((s) => mask & (1 << s));
    if (subset.length > maxStores) continue;
    const used = new Set<number>();
    let unavailable = 0;
    let cents = 0;
    for (let l = 0; l < lines; l += 1) {
      let winner = -1;
      for (const s of subset) if (cost[l * n + s] !== NONE && (winner === -1 || cost[l * n + s] < cost[l * n + winner])) winner = s;
      if (winner === -1) unavailable += 1;
      else {
        used.add(winner);
        cents += cost[l * n + winner];
      }
    }
    if (used.size === 0) continue;
    const candidate = { used: [...used].sort((a, b) => a - b), unavailable, cents };
    const k = candidate.used.length;
    const current = best.get(k);
    if (!current || ranksBefore(candidate, current)) best.set(k, candidate);
  }
  return best;
}

const asObject = (map: Map<number, SelectedSet>) => Object.fromEntries([...map.entries()].sort((a, b) => a[0] - b[0]));

describe('storeClasses: stores grouped by identical prices', () => {
  it('identical columns share a class, a store that sells nothing is in none, classes ordered by their first store', () => {
    const { cost, n, lines } = table([
      [300, 200, 300, null, 200, 300],
      [500, 500, 500, null, 500, 501],
    ]);
    expect(storeClasses(cost, n, lines)).toStrictEqual([[0, 2], [1, 4], [5]]);
  });

  it('"not sold" is a price like any other: a store missing one line is another class', () => {
    const { cost, n, lines } = table([
      [100, 100],
      [200, null],
    ]);
    expect(storeClasses(cost, n, lines)).toStrictEqual([[0], [1]]);
  });
});

describe('selectStores against a brute force over every subset', () => {
  it('3,000 random price tables: 1 to 9 stores, 1 to 8 lines, twins, ties, gaps, maxStores 1 to 9', () => {
    const random = seededRandom(2718);
    const problems: string[] = [];
    for (let run = 0; run < 3000; run += 1) {
      const n = 1 + Math.floor(random() * 9);
      const lines = 1 + Math.floor(random() * 8);
      // A few "chains" of identical stores, and small prices so that different stores tie often.
      const chains = 1 + Math.floor(random() * n);
      const chainOf = Array.from({ length: n }, () => Math.floor(random() * chains));
      const chainPrices = Array.from({ length: chains }, () => Array.from({ length: lines }, () => (random() < 0.2 ? null : 100 * (1 + Math.floor(random() * 3)))));
      const rows = Array.from({ length: lines }, (_, l) =>
        Array.from({ length: n }, (_, s) => (random() < 0.1 ? (random() < 0.5 ? null : 100 * (1 + Math.floor(random() * 3))) : chainPrices[chainOf[s]][l]))
      );
      const { cost } = table(rows);
      const maxStores = 1 + Math.floor(random() * n);
      const expected = asObject(bruteForce(cost, n, lines, maxStores));
      const got = asObject(selectStores(cost, n, lines, maxStores).bestByCount);
      if (JSON.stringify(expected) !== JSON.stringify(got)) problems.push(`run ${run}: ${JSON.stringify(rows)} max ${maxStores}`);
    }
    expect(problems.slice(0, 3)).toStrictEqual([]);
  });

  it('the later branch of a chain can be the only way to a plan of its size (why identical stores are not simply dropped)', () => {
    // Stores 0 and 2 are identical (one chain); store 1 ties them on line a and sells no b.
    // {0, 1}: store 0 wins both lines (a by the tie), 1 buys nothing; {0, 2}: 2 buys nothing.
    // {1, 2}: 1 wins a (earlier than 2), 2 wins b. It is the only 2-store plan.
    const { cost, n, lines } = table([
      [100, 100, 100],
      [500, null, 500],
    ]);
    const result = selectStores(cost, n, lines, 3);
    expect(asObject(result.bestByCount)).toStrictEqual({
      1: { used: [0], unavailable: 0, cents: 600 },
      2: { used: [1, 2], unavailable: 0, cents: 600 },
    });
    expect(asObject(result.bestByCount)).toStrictEqual(asObject(bruteForce(cost, n, lines, 3)));
    expect(result.stats.storeClasses).toBe(2);
  });

  it('identical branches: the earliest branch is chosen, and only one branch of a chain is ever in a plan', () => {
    // Chain A at stores 0, 2, 4; chain B at 1, 3. A is cheaper for line x, B for line y.
    const { cost, n, lines } = table([
      [100, 200, 100, 200, 100],
      [300, 250, 300, 250, 300],
    ]);
    const result = selectStores(cost, n, lines, 5);
    expect(asObject(result.bestByCount)).toStrictEqual({
      1: { used: [0], unavailable: 0, cents: 400 },
      2: { used: [0, 1], unavailable: 0, cents: 350 },
    });
    expect(result.stats.storeClasses).toBe(2);
  });

  it('no stores that sell anything, or no lines: nothing to choose', () => {
    expect(selectStores(new Float64Array(0), 3, 0, 3).bestByCount.size).toBe(0);
    const { cost, n, lines } = table([[null, null]]);
    expect(selectStores(cost, n, lines, 2).bestByCount.size).toBe(0);
  });

  it('maxStores limits the sizes searched', () => {
    const { cost, n, lines } = table([
      [100, 200, 300],
      [300, 100, 200],
      [200, 300, 100],
    ]);
    expect([...selectStores(cost, n, lines, 1).bestByCount.keys()]).toStrictEqual([1]);
    expect([...selectStores(cost, n, lines, 3).bestByCount.keys()].sort()).toStrictEqual([1, 2, 3]);
  });

  it('compareSelected is the ranking of TECH_SPEC 5.4 without travel', () => {
    const set = (used: number[], unavailable: number, cents: number) => ({ used, unavailable, cents });
    expect(compareSelected(set([5], 0, 900), set([0], 1, 100))).toBeLessThan(0); // fewer unavailable first
    expect(compareSelected(set([5], 0, 100), set([0], 0, 101))).toBeLessThan(0); // then cheaper
    expect(compareSelected(set([5], 0, 100), set([0, 1], 0, 100))).toBeLessThan(0); // then fewer stores
    expect(compareSelected(set([0, 4], 0, 100), set([1, 2], 0, 100))).toBeLessThan(0); // then earliest stores
    expect(compareSelected(set([1, 2], 0, 100), set([1, 2], 0, 100))).toBe(0);
  });
});

describe('tieLost at class level: the tie rule of the store-selection block (D-297, pruning.ts)', () => {
  it('only true when every choice of stores for every class set of the branch comes after the best set (brute force)', () => {
    const random = seededRandom(31);
    let trueAnswers = 0;
    for (let run = 0; run < 2000; run += 1) {
      // Random classes over stores 0..n-1; classes ordered by first store.
      const n = 3 + Math.floor(random() * 6);
      const labels = Array.from({ length: n }, () => Math.floor(random() * n));
      const byLabel = new Map<number, number[]>();
      labels.forEach((label, s) => byLabel.set(label, [...(byLabel.get(label) ?? []), s]));
      const classes = [...byLabel.values()].sort((a, b) => a[0] - b[0]);
      const m = classes.length;
      if (m < 2) continue;
      const firstOpenClass = 1 + Math.floor(random() * (m - 1));
      const chosen = Array.from({ length: firstOpenClass }, (_, q) => q).filter(() => random() < 0.5);
      const k = chosen.length + 1 + Math.floor(random() * (m - firstOpenClass));
      const best = [...Array(n).keys()].filter(() => random() < k / n).slice(0, k);
      if (best.length !== k) continue;
      // Every class set of the branch and every choice of one store per class.
      const sets: number[][] = [];
      const pickClasses = (from: number, taken: number[]) => {
        if (taken.length === k - chosen.length) {
          const all = [...chosen, ...taken];
          const choose = (i: number, stores: number[]) => {
            if (i === all.length) sets.push([...stores].sort((a, b) => a - b));
            else for (const s of classes[all[i]]) choose(i + 1, [...stores, s]);
          };
          choose(0, []);
        } else for (let q = from; q < m; q += 1) pickClasses(q + 1, [...taken, q]);
      };
      pickClasses(firstOpenClass, []);
      const after = (a: number[], b: number[]) => {
        const i = a.findIndex((v, j) => v !== b[j]);
        return i !== -1 && a[i] > b[i];
      };
      if (tieLost(chosen.map((q) => classes[q][0]), classes[firstOpenClass][0], best)) {
        trueAnswers += 1;
        expect(sets.every((set) => after(set, best))).toBe(true);
      }
    }
    expect(trueAnswers).toBeGreaterThan(200);
  });
});
