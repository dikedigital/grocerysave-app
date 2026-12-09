/**
 * Tie cases built on purpose (roadmap milestone 1, step 4; decision D-307). Each case is made by hand
 * so that plans tie exactly (same unavailable lines, same total in cents) and only a tie-break of
 * TECH_SPEC 5.4 decides: fewest stores, then the earliest stores; or, inside a plan, a line at the
 * same price at two stores goes to the earlier one. Used by src/utils/__tests__/optimizerTies.test.ts
 * and `npx tsx tests/manual/optimize-ties.ts` (MANUAL_TESTING M64).
 *
 * Each case says what the answer must be, names a WITNESS (the competing plan that costs exactly the
 * same and loses only on the tie-break), and says whether listing the stores in reverse must change
 * the winner (it must whenever "earliest stores" decides; it must not when "fewest stores" does).
 * The figures in the comments were worked out by hand; the tests check them against the exhaustive
 * optimiser.
 */
import type { BasketLine, LatLng, OptimizeOptions, PriceTable, Store } from '../../src/models';
import type { OptimizerInstance } from './cityInstances';

export interface TieCase {
  id: string;
  title: string;
  /** The block of optimizePurchaseLarge that must run (D-294, D-300). */
  block: 'storeSelection' | 'withTravel';
  instance: OptimizerInstance;
  /** Expected store ids (in the order the plan lists them). Only the keys given are checked. */
  expect: { best?: string[]; single?: string[]; byCount?: Record<number, string[]> };
  /** The competing plan: its stores, the size whose winner it ties with, and what decides. */
  witness: { storeIds: string[]; tiesWith: 'best' | number; decidedBy: 'fewest stores' | 'earliest stores' };
  /** With the stores listed in reverse, does the winner of `witness.tiesWith` change? */
  reverseChangesWinner: boolean;
  /** Where a line's store is checked: line key -> store id (and the same with the stores reversed). */
  lineAt?: { plan: 'best' | number; lines: Record<string, string>; reversed: Record<string, string> };
}

/** Earth radius 6371 km (TECH_SPEC 5.5): degrees of longitude on the equator for `km`. */
const degreesFor = (km: number) => (km * 180) / (6371 * Math.PI);
const HOME: LatLng = { lat: 0, lng: 0 };

function store(id: string, name: string, location: LatLng = { lat: 0.01, lng: 0.01 }, chainId = id): Store {
  return { id, chainId, chainName: chainId.toUpperCase(), name, address: '', city: '', location };
}
const line = (key: string, quantity = 1): BasketLine => ({ key, label: key, quantity, productId: key });
const noHome = (maxStores: number): OptimizeOptions => ({ maxStores, travelCostPerKm: 0, travelMode: 'driving', home: null });
const withHome = (maxStores: number, travelCostPerKm: number): OptimizeOptions => ({ maxStores, travelCostPerKm, travelMode: 'driving', home: HOME });
const make = (label: string, lines: BasketLine[], stores: Store[], prices: PriceTable, options: OptimizeOptions): OptimizerInstance => ({ label, lines, stores, prices, options });

/** Every store at the same spot: every plan's trip is the same, so travel ties exactly too. */
const together = (stores: Store[]) => stores.map((s) => ({ ...s, location: { lat: 0.01, lng: 0.01 } }));

// ---- T1: fewest stores. {s0} 10.00 against {s1, s2} 10.00 (s1 only sells a, s2 only b, each at s0's price;
// {s0, s1} and {s0, s2} are not plans of 2 stores: s0 wins every tie, the other store buys nothing).
const t1 = (): [BasketLine[], Store[], PriceTable] => [
  [line('a'), line('b')],
  [store('s0', 'Store 0'), store('s1', 'Store 1'), store('s2', 'Store 2')],
  { a: { s0: 5, s1: 5 }, b: { s0: 5, s2: 5 } },
];

// ---- T2: earliest stores, decided at the SECOND position. x only at s0 (1.00); y and z at s1 (1.00, 3.00)
// and s2 (2.00, 2.00): {s0, s1} = 1 + 1 + 3 = 5.00 and {s0, s2} = 1 + 2 + 2 = 5.00; both start with s0.
// With 3 stores allowed the best plan is {s0, s1, s2} = 1 + 1 + 2 = 4.00.
const t2 = (): [BasketLine[], Store[], PriceTable] => [
  [line('x'), line('y'), line('z')],
  [store('s0', 'Store 0'), store('s1', 'Store 1'), store('s2', 'Store 2')],
  { x: { s0: 1 }, y: { s1: 1, s2: 2 }, z: { s1: 3, s2: 2 } },
];

// ---- T5: four 2-store plans at the same cost. The best single store is s2 (4.00) and a greedy start from
// s2 pairs it with s1 (2.00), but {s0, s1} also costs 2.00 and comes first. (Another greedy start, from s0,
// already finds {s0, s1}: T12 is the case where no first guess does.)
//   a: s0 1, s1 4, s2 1, s3 4;  b: s0 4, s1 1, s2 3, s3 1.
//   2-store plans at 2.00: {s0, s1}, {s0, s3}, {s1, s2}, {s2, s3}; no plan of 3 stores (one store always idle).
const t5 = (): [BasketLine[], Store[], PriceTable] => [
  [line('a'), line('b')],
  [store('s0', 'Store 0'), store('s1', 'Store 1'), store('s2', 'Store 2'), store('s3', 'Store 3')],
  { a: { s0: 1, s1: 4, s2: 1, s3: 4 }, b: { s0: 4, s1: 1, s2: 3, s3: 1 } },
];

// ---- T6: a tie in byStoreCount while the best plan is smaller. s0 sells a and b at 5.00 (10.00); s1 only a,
// s2 and s3 only b, each at 5.00. 2-store plans: {s1, s2} and {s1, s3}, both 10.00; the best plan is {s0}.
const t6 = (): [BasketLine[], Store[], PriceTable] => [
  [line('a'), line('b')],
  [store('s0', 'Store 0'), store('s1', 'Store 1'), store('s2', 'Store 2'), store('s3', 'Store 3')],
  { a: { s0: 5, s1: 5 }, b: { s0: 5, s2: 5, s3: 5 } },
];

// ---- T12: NONE of the first guesses is the earliest set. The three best single stores (s2, s3, s4, each
// 4.00) start the greedy guesses: s2 + s1, s3 + s0 and s4 + s0 give {s1, s2} 2.00, {s0, s3} 2.00, {s0, s4}
// 3.00; the best guess is {s0, s3}. {s0, s1} also costs 2.00 and comes first. To find it the search must
// keep the branch of s0 although {s0} alone loses its size (10.00 against 4.00), and then take a set whose
// cost EQUALS the best plan's, because its stores come first.
//   a: s0 1, s1 9, s2 1, s3 3, s4 2;  b: s0 9, s1 1, s2 3, s3 1, s4 2.
const t12 = (): [BasketLine[], Store[], PriceTable] => [
  [line('a'), line('b')],
  [store('s0', 'Store 0'), store('s1', 'Store 1'), store('s2', 'Store 2'), store('s3', 'Store 3'), store('s4', 'Store 4')],
  { a: { s0: 1, s1: 9, s2: 1, s3: 3, s4: 2 }, b: { s0: 9, s1: 1, s2: 3, s3: 1, s4: 2 } },
];

export function tieCases(): TieCase[] {
  const cases: TieCase[] = [];
  const [l1, s1, p1] = t1();
  cases.push({
    id: 'T1',
    title: 'fewest stores: one store at 10.00 beats two stores at 10.00',
    block: 'storeSelection',
    instance: make('T1 fewest stores (no home)', l1, s1, p1, noHome(3)),
    expect: { best: ['s0'], single: ['s0'], byCount: { 1: ['s0'], 2: ['s1', 's2'] } },
    witness: { storeIds: ['s1', 's2'], tiesWith: 'best', decidedBy: 'fewest stores' },
    reverseChangesWinner: false,
  });
  cases.push({
    id: 'T1h',
    title: 'fewest stores, with a home and travel (all stores at one spot: the trips cost the same)',
    block: 'withTravel',
    instance: make('T1h fewest stores (home, 0.5/km)', l1, together(s1), p1, withHome(3, 0.5)),
    expect: { best: ['s0'], byCount: { 1: ['s0'], 2: ['s1', 's2'] } },
    witness: { storeIds: ['s1', 's2'], tiesWith: 'best', decidedBy: 'fewest stores' },
    reverseChangesWinner: false,
  });

  const [l2, s2, p2] = t2();
  cases.push({
    id: 'T2',
    title: 'earliest stores, decided at the second position: {s0, s1} before {s0, s2}, both 5.00',
    block: 'storeSelection',
    instance: make('T2 earliest at position 2 (no home)', l2, s2, p2, noHome(3)),
    expect: { best: ['s0', 's1', 's2'], byCount: { 2: ['s0', 's1'], 3: ['s0', 's1', 's2'] } },
    witness: { storeIds: ['s0', 's2'], tiesWith: 2, decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });
  cases.push({
    id: 'T2h',
    title: 'earliest stores at the second position, with a home (one spot, so travel ties)',
    block: 'withTravel',
    instance: make('T2h earliest at position 2 (home, 0.5/km)', l2, together(s2), p2, withHome(3, 0.5)),
    expect: { byCount: { 2: ['s0', 's1'] } },
    witness: { storeIds: ['s0', 's2'], tiesWith: 2, decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });

  // ---- T3: inside a plan, a line at the same price at two stores goes to the earlier store. p costs 2.00 at
  // s0 and s1; q only at s1, r only at s0. In {s0, s1}: p at s0.
  cases.push({
    id: 'T3',
    title: 'a line at the same price at two stores is bought at the earlier one',
    block: 'storeSelection',
    instance: make('T3 line tie (no home)', [line('p'), line('q'), line('r')], [store('s0', 'Store 0'), store('s1', 'Store 1')], { p: { s0: 2, s1: 2 }, q: { s1: 1 }, r: { s0: 1 } }, noHome(2)),
    expect: { best: ['s0', 's1'] },
    witness: { storeIds: ['s0', 's1'], tiesWith: 'best', decidedBy: 'earliest stores' },
    reverseChangesWinner: false,
    lineAt: { plan: 'best', lines: { p: 's0', q: 's1', r: 's0' }, reversed: { p: 's1', q: 's1', r: 's0' } },
  });

  // ---- T4: the later branch of a chain is the only plan of 2 stores (D-295). s0 and s2 are one chain (milk
  // 1.00, coffee 5.00); s1 ties them on milk and sells no coffee. {s0, s1}: s1 idle; {s0, s2}: s2 idle;
  // {s1, s2}: s1 milk (earlier than s2), s2 coffee: 6.00. Reversed, s2 comes before s1 and wins the milk tie:
  // {s1, s2} is then no plan of 2 stores at all, and {s0, s1} (listed s1, s0) is.
  const s4 = [store('s0', 'Store 0', undefined, 'a'), store('s1', 'Store 1', undefined, 'b'), store('s2', 'Store 2', undefined, 'a')];
  cases.push({
    id: 'T4',
    title: 'the later branch of a chain makes the only 2-store plan',
    block: 'storeSelection',
    instance: make('T4 later branch (no home)', [line('milk'), line('coffee')], s4, { milk: { s0: 1, s1: 1, s2: 1 }, coffee: { s0: 5, s2: 5 } }, noHome(3)),
    expect: { best: ['s0'], byCount: { 1: ['s0'], 2: ['s1', 's2'] } },
    // s2, the other branch of s0's chain, costs exactly the same alone: the earlier branch wins.
    witness: { storeIds: ['s2'], tiesWith: 'best', decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });

  const [l5, s5, p5] = t5();
  cases.push({
    id: 'T5',
    title: 'four 2-store plans at 2.00: {s0, s1} comes first',
    block: 'storeSelection',
    instance: make('T5 later guess (no home)', l5, s5, p5, noHome(4)),
    expect: { best: ['s0', 's1'], single: ['s2'], byCount: { 1: ['s2'], 2: ['s0', 's1'] } },
    witness: { storeIds: ['s1', 's2'], tiesWith: 2, decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });
  cases.push({
    id: 'T5h',
    title: 'four 2-store plans at the same cost, with a home (one spot): the travel bounds tie too',
    block: 'withTravel',
    instance: make('T5h later guess (home, 0.5/km)', l5, together(s5), p5, withHome(4, 0.5)),
    expect: { best: ['s0', 's1'], single: ['s2'], byCount: { 2: ['s0', 's1'] } },
    witness: { storeIds: ['s1', 's2'], tiesWith: 2, decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });
  cases.push({
    id: 'T5z',
    title: 'four 2-store plans at the same cost, with a home at a travel cost of 0 (store selection, routes at the end)',
    block: 'storeSelection',
    instance: make('T5z later guess (home, 0/km)', l5, s5, p5, withHome(4, 0)),
    expect: { best: ['s0', 's1'], byCount: { 2: ['s0', 's1'] } },
    witness: { storeIds: ['s1', 's2'], tiesWith: 2, decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });

  const [l6, s6, p6] = t6();
  cases.push({
    id: 'T6',
    title: 'a tie in byStoreCount[2] while the best plan has 1 store',
    block: 'storeSelection',
    instance: make('T6 tie per store count (no home)', l6, s6, p6, noHome(4)),
    expect: { best: ['s0'], byCount: { 1: ['s0'], 2: ['s1', 's2'] } },
    witness: { storeIds: ['s1', 's3'], tiesWith: 2, decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });
  cases.push({
    id: 'T6h',
    title: 'a tie in byStoreCount[2] while the best plan has 1 store, with a home (one spot)',
    block: 'withTravel',
    instance: make('T6h tie per store count (home, 0.5/km)', l6, together(s6), p6, withHome(4, 0.5)),
    expect: { best: ['s0'], byCount: { 2: ['s1', 's2'] } },
    witness: { storeIds: ['s1', 's3'], tiesWith: 2, decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });

  // ---- T7: unavailable lines tie. maxStores 1: s0 (a, b; no c) and s1 (a, c; no b) both miss one line at
  // 2.00; s2 sells a only at 0.50 (cheaper, but misses two lines). s0 wins (earliest).
  cases.push({
    id: 'T7',
    title: 'plans missing the same number of lines, at the same total: the earliest; cheaper but missing more loses',
    block: 'storeSelection',
    instance: make('T7 unavailable tie (no home)', [line('a'), line('b'), line('c')], [store('s0', 'Store 0'), store('s1', 'Store 1'), store('s2', 'Store 2')], { a: { s0: 1, s1: 1, s2: 0.5 }, b: { s0: 1 }, c: { s1: 1 } }, noHome(1)),
    expect: { best: ['s0'], single: ['s0'] },
    witness: { storeIds: ['s1'], tiesWith: 'best', decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });

  // ---- T8: mirror-image stores. East (0, +2.22 km) and West (0, -2.22 km), the same prices: the same items
  // and the same trip (4.45 km round trip). East, listed first, wins; and with North (cheaper milk, 1.11 km
  // away) the 2-store plans {North, East} and {North, West} tie as well.
  const east = store('east', 'East', { lat: 0, lng: 0.02 });
  const west = store('west', 'West', { lat: 0, lng: -0.02 });
  const north = store('north', 'North', { lat: 0.01, lng: 0 });
  cases.push({
    id: 'T8',
    title: 'mirror-image stores: the same prices at the same distance; the earlier wins, alone and with North',
    block: 'withTravel',
    instance: make('T8 mirror image (home, 0.2/km)', [line('milk'), line('bread')], [north, east, west], { milk: { north: 1, east: 2, west: 2 }, bread: { east: 2, west: 2 } }, withHome(3, 0.2)),
    expect: { single: ['east'], byCount: { 2: ['north', 'east'] } },
    witness: { storeIds: ['north', 'west'], tiesWith: 2, decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });

  // ---- T9: a tie made by ROUNDING THE DISTANCE. Far is 2.002 km east of home (4.004 km there and back),
  // Near 2.0005 km west (4.001 km): both are charged 4.00 km, so the same travel cost at any rate. Far is
  // really farther, but listed first: it wins. (A solver ranking unrounded distances would pick Near.)
  const far = store('far', 'Far', { lat: 0, lng: degreesFor(2.002) });
  const near = store('near', 'Near', { lat: 0, lng: -degreesFor(2.0005) });
  cases.push({
    id: 'T9',
    title: 'distances that round to the same 2 decimals (4.004 and 4.001 km): the earlier store, not the nearer',
    block: 'withTravel',
    instance: make('T9 rounded distance tie (home, 3/km)', [line('tea')], [far, near], { tea: { far: 4, near: 4 } }, withHome(1, 3)),
    expect: { best: ['far'], single: ['far'] },
    witness: { storeIds: ['near'], tiesWith: 'best', decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });

  // ---- T10: a tie made by ROUNDING THE COST. 4.02 km and 4.01 km there and back, at 0.10 per km: 0.402 and
  // 0.401, both charged 0.40. The first listed (the farther) wins.
  const farther = store('farther', 'Farther', { lat: 0, lng: degreesFor(2.01) });
  const nearer = store('nearer', 'Nearer', { lat: 0, lng: -degreesFor(2.005) });
  cases.push({
    id: 'T10',
    title: 'travel costs that round to the same cent (0.402 and 0.401): the earlier store',
    block: 'withTravel',
    instance: make('T10 rounded cost tie (home, 0.1/km)', [line('jam')], [farther, nearer], { jam: { farther: 3, nearer: 3 } }, withHome(1, 0.1)),
    expect: { best: ['farther'] },
    witness: { storeIds: ['nearer'], tiesWith: 'best', decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });

  // ---- T11: at a travel cost of 0 the trip does not count. Remote (20 km away) and Local (1 km), the same
  // prices: Remote, listed first, wins at 0 per km; at 0.01 per km Local wins on price.
  const remote = store('remote', 'Remote', { lat: 0, lng: degreesFor(10) });
  const local = store('local', 'Local', { lat: 0, lng: -degreesFor(0.5) });
  cases.push({
    id: 'T11',
    title: 'a travel cost of 0: a 20 km trip ties with a 1 km trip; the earlier store wins',
    block: 'storeSelection',
    instance: make('T11 free travel (home, 0/km)', [line('oil')], [remote, local], { oil: { remote: 6, local: 6 } }, withHome(1, 0)),
    expect: { best: ['remote'] },
    witness: { storeIds: ['local'], tiesWith: 'best', decidedBy: 'earliest stores' },
    reverseChangesWinner: true,
  });
  const [l12, s12, p12] = t12();
  for (const [id, block, title, options, stores] of [
    ['T12', 'storeSelection', 'no first guess is the earliest set: the search finds {s0, s1} through a losing {s0} and an equal cost', noHome(5), s12],
    ['T12h', 'withTravel', 'no first guess is the earliest set, with a home (one spot): the same through the search with travel', withHome(5, 0.5), together(s12)],
    ['T12z', 'storeSelection', 'no first guess is the earliest set, with a home at a travel cost of 0', withHome(5, 0), s12],
  ] as [string, TieCase['block'], string, OptimizeOptions, Store[]][]) {
    cases.push({
      id,
      title,
      block,
      instance: make(`${id} no guess is the earliest`, l12, stores, p12, options),
      expect: { best: ['s0', 's1'], single: ['s2'], byCount: { 1: ['s2'], 2: ['s0', 's1'] } },
      witness: { storeIds: ['s0', 's3'], tiesWith: 2, decidedBy: 'earliest stores' },
      reverseChangesWinner: true,
    });
  }
  return cases;
}

/** The same case with its stores listed in reverse order (the tie-break "earliest stores" flips). */
export function reversed(instance: OptimizerInstance): OptimizerInstance {
  return { ...instance, label: `${instance.label} [stores reversed]`, stores: [...instance.stores].reverse() };
}
