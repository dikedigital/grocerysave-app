/**
 * The deliberate-bug check for optimizePurchaseLarge (src/utils/optimizerLarge.ts) and its round-trip
 * bounds (src/utils/tourBound.ts), decisions D-287 to D-292: each bug below is a plausible mistake of a
 * branch and bound, and must make src/utils/__tests__/optimizerLarge.test.ts, tourBound.test.ts or
 * storeSelection.test.ts fail. Step 2 added the store-selection block (src/utils/storeSelection.ts).
 * Step 4 added the shared rules (src/utils/pruning.ts) and the group `ties`: bugs of ties and of
 * byStoreCount that the tie cases built on purpose (optimizerTies.test.ts) must catch ON THEIR OWN.
 * MANUAL_TESTING M61.6, M62.5, M63.6 and M64.5.
 *
 *   node tests/manual/optimizerLarge-mutations.mjs          # no database; about 20 minutes
 *   node tests/manual/optimizerLarge-mutations.mjs --unit-cmd true    # dry run: checks every pattern parses
 *
 * Run it in the background when a tool has a time limit (MANUAL_TESTING 0.3): a run killed with SIGKILL
 * cannot restore the file it is mutating.
 */
import { runMutations } from './mutation-runner.mjs';

const LARGE = 'src/utils/optimizerLarge.ts';
const BOUND = 'src/utils/tourBound.ts';
const SELECT = 'src/utils/storeSelection.ts';
const PRUNE = 'src/utils/pruning.ts';

runMutations(
  [
    // Cutting branches: ties and store counts (D-289)
    ['unit', 'the added stores assumed to be the farthest from home, not the nearest', LARGE, '2 * nearestOpenKm[t - 1]', '2 * nearestOpenKm[top - size - 1]'],
    ['unit', 'a line only the open stores sell counted as unavailable', LARGE, 'if (low === NONE) uncoveredLow += 1;', 'if (low === NONE || low > 0) uncoveredLow += 1;'],
    // Travel bounds (D-288, D-291)
    ['unit', 'no slack for the distance rounded to 2 decimals', LARGE, 'const roundedKm = max(0, km - BOUND_MARGIN_KM - 0.005);', 'const roundedKm = max(0, km + 0.005);'],
    ['unit', 'no slack for the cost rounded to cents', LARGE, 'return max(0, ceil(roundedKm * rate * 100 - 0.5 - 1e-6));', 'return max(0, ceil(roundedKm * rate * 100 + 0.5));'],
    ['unit', 'the 1-tree bound adds the second-shortest home edge twice', BOUND, 'return max(tree + first + second, 2 * farthest);', 'return max(tree + second + second, 2 * farthest);'],
    ['unit', 'the exact round trip forgets the way home', BOUND, 'best[full * k + last] + km[set[last] * size]', 'best[full * k + last]'],
    ['unit', 'exact round-trip bounds switched off (many more routes planned)', LARGE, 'const EXACT_BOUND_MAX_STOPS = 12;', 'const EXACT_BOUND_MAX_STOPS = 0;'],
    // Candidates (D-289)
    ['unit', 'a set in which a store buys nothing is still costed as a plan of all its stores', LARGE, 'for (const s of chosen) if (wins[s] === 0) dead = true;', ''],
    ['unit', 'a single store that sells nothing wanted costed as a one-store plan', LARGE, 'const candidate = costSet(usedOf([s]), false);', 'const candidate = costSet([s], false);'],
    // The rules of optimizePurchase (D-286, D-290)
    ['unit', 'stores routed in another order than optimizePurchase routes them', LARGE, 'used.map((index) => stores[index])', '[...used].reverse().map((index) => stores[index])'],
    ['unit', 'maxStores rounded instead of rounded down', LARGE, 'max(1, Math.floor(options.maxStores))', 'max(1, Math.round(options.maxStores))'],
    ['unit', 'a store without coordinates: the exhaustive search not followed (no error, or another one)', LARGE, '    throwLikeTheExhaustiveSearch(stores, maxStores, usedOf, travelFor, cost, P);', ''],
    // Store selection without a home (step 2, D-294 to D-299)
    ['unit', 'no home: stores grouped by the price of the first line only', SELECT, "const key = column.join(',');", 'const key = String(column[0]);'],
    ['unit', 'no home: only the first branch of a chain is ever tried', SELECT, 'if (storeClass[s] !== -1 && inSet[storeClass[s]]) candidates.push(s);', 'if (storeClass[s] !== -1 && inSet[storeClass[s]] && first[storeClass[s]] === s) candidates.push(s);'],
    ['unit', 'no home: a tie is never won by a class added later', SELECT, 'if (c !== NONE && (c < low[l] || (c === low[l] && mayWinTie(r, l, c)))) return true;', 'if (c !== NONE && c < low[l]) return true;'],
    ['unit', 'no home: a tie judged by first stores only (a later branch can never come first)', SELECT, 'first[q] > last[other]', 'first[q] > first[other]'],
    ['unit', 'no home: a line that only a tie can take not counted (fewer sizes searched)', SELECT, "          for (const r of open) {\n            if (classCost[l * m + r] === mine && mayWinTie(r, l, mine)) {\n              winnable += 1;", "          for (const r of open) {\n            if (classCost[l * m + r] === mine && mayWinTie(r, l, mine) && r < 0) {\n              winnable += 1;"],
    ['unit', 'no home: the earliest choice of stores not required (any tight choice accepted)', SELECT, '      return walk(i + 1);\n    };', '      return walk(i + 1);\n    };\n    candidates.reverse();'],
    // The Held-Karp lower bound (step 3, D-301) and the home at a travel cost of 0 (D-300)
    ['unit', 'Held-Karp: the penalties not taken off again', BOUND, 'return { km: total - 2 * penaltySum, degree };', 'return { km: total, degree };'],
    ['unit', "Held-Karp: home's penalty not taken off", BOUND, 'let penaltySum = penalty[0];', 'let penaltySum = 0;'],
    ['unit', 'Held-Karp: only one end of an edge penalised', BOUND, 'const weight = (a: number, b: number) => km[a * size + b] + penalty[a] + penalty[b];', 'const weight = (a: number, b: number) => km[a * size + b] + penalty[a];'],
    ['unit', 'Held-Karp: penalties moved the wrong way', BOUND, 'penalty[set[i]] += step * (degree[i] - 2);', 'penalty[set[i]] -= step * (degree[i] - 2);'],
    ['unit', 'a home at a travel cost of 0 searched with travel (every set routed)', LARGE, '} else if (travelIsFree) {', '} else if (home === null) {'],
    ['unit', 'a home at a travel cost of 0: the final plans not routed', LARGE, 'const finish = (candidate: Candidate) => toShoppingPlan(candidate.travel.route || home === null ? candidate', 'const finish = (candidate: Candidate) => toShoppingPlan(candidate.travel.route || home !== undefined ? candidate'],
    // Rewritten in step 4 for the shared rules (pruning.ts) and the warm-started bound (D-305, D-306)
    ['unit', 'only the largest saving counted, whatever the number of stores added', LARGE, 'saved[t] = saved[t - 1] + ascendingSavings[t0 - t];', 'saved[t] = ascendingSavings[t0 - 1];'],
    ['unit', 'no home: only the largest saving counted', SELECT, 'saved[t] = saved[t - 1] + ascending[t0 - t];', 'saved[t] = ascending[t0 - 1];'],
    ['unit', "the chosen stores' planRoute distance used as the bound (not valid above 8 stops)", LARGE, 'tourBound.push(ascent.km);', 'tourBound.push(ctx.travelFor(chosen.slice()).distanceKm);'],
    ['unit', 'warm-started bound: the penalised weight forgets one end of the edge', BOUND, 'const w = km[row + to] + pFrom + penalty[to];', 'const w = km[row + to] + pFrom;'],
    ['unit', 'warm-started bound: the penalties not taken off again', BOUND, '    return total - 2 * penaltySum;\n  };', '    return total;\n  };'],
    // Ties and byStoreCount (step 4): each must be caught by the tie cases ALONE (optimizerTies.test.ts)
    ['ties', 'an equal total counted as a loss (>= instead of >)', PRUNE, "if (lowCents > best.cents) return 'loses';", "if (lowCents >= best.cents) return 'loses';"],
    ['ties', 'as many unavailable lines counted as a loss (>= instead of >)', PRUNE, "if (lowUnavailable > best.unavailable) return 'loses';", "if (lowUnavailable >= best.unavailable) return 'loses';"],
    ['ties', 'every tie counted as lost', PRUNE, 'return best[chosenFirsts.length] < firstOpen;', 'return true;'],
    ['ties', 'a branch cut at the first store count that loses (not only when every count loses)', PRUNE, "    if (verdict === 'mayWin' || (verdict === 'ties' && !tie(best))) live = k;", "    if (verdict === 'mayWin' || (verdict === 'ties' && !tie(best))) live = k;\n    else return live;"],
    ['ties', 'a store count with no plan yet treated as lost', PRUNE, '      live = k; // no plan of this size yet', '      // no plan of this size yet'],
    ['ties', 'fewest stores ignored in the ranking', PRUNE, '  if (a.used.length !== b.used.length) return a.used.length - b.used.length;\n', ''],
    ['ties', 'earliest stores reversed in the ranking', PRUNE, 'if (a.used[i] !== b.used[i]) return a.used[i] - b.used[i];', 'if (a.used[i] !== b.used[i]) return b.used[i] - a.used[i];'],
    ['ties', 'with travel: a set costing the same as the best plan skipped', LARGE, 'const loses = (low: number) => boundLoses(unavailable, low, current, () => lexAfter(chosen, current.used));', 'const loses = (low: number) => boundLoses(unavailable, low, current, () => true);'],
    ['ties', 'store selection: a set costing the same as the best plan skipped', SELECT, 'if (current && boundLoses(unavailable, cents, current, () => lexAfter(chosen.map((q) => first[q]), current.used))) return true;', 'if (current && boundLoses(unavailable, cents, current, () => true)) return true;'],
    ['ties', 'store selection: a set that merely loses its size treated as a dead end', SELECT, 'if (current && boundLoses(unavailable, cents, current, () => lexAfter(chosen.map((q) => first[q]), current.used))) return true;', 'if (current && boundLoses(unavailable, cents, current, () => lexAfter(chosen.map((q) => first[q]), current.used))) return false;'],
    ['ties', 'a line at the same price goes to the later store', LARGE, 'for (const s of candidate.used) if (cost[l * n + s] !== NONE && (best === -1 || cost[l * n + s] < cost[l * n + best])) best = s;', 'for (const s of candidate.used) if (cost[l * n + s] !== NONE && (best === -1 || cost[l * n + s] <= cost[l * n + best])) best = s;'],
  ],
  {
    ties: 'npx jest --selectProjects unit --testPathPattern src/utils/__tests__/optimizerTies.test.ts',
    unit: 'npx jest --selectProjects unit --testPathPattern "src/utils/__tests__/(optimizerLarge|tourBound|storeSelection|optimizerTies).test.ts"',
  },
);
