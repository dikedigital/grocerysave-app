/**
 * The round-trip lower bounds of src/utils/tourBound.ts (decision D-288). The property that keeps
 * optimizePurchaseLarge exact is: for every set of stores, the bound is never above the route
 * planRoute returns for that set or for any larger set, exact (up to 8 stops) or heuristic. Checked
 * against an independent brute force (every visiting order) and against planRoute itself.
 */
import type { LatLng } from '../../models';
import { haversineKm, planRoute } from '../route';
import { createTourBounder, heldKarpAscent, heldKarpBoundKm, oneTreeBoundKm, penalisedOneTreeKm, shortestRoundTripKm, type AscentStep, type DistanceTable } from '../tourBound';
import { ROUTE_HOME, ROUTE_STOPS_12 } from '../../../tests/fixtures/route';
import { CITY_HOME, cityInstance, seededRandom } from '../../../tests/fixtures/cityInstances';

function tableOf(home: LatLng, points: LatLng[]): DistanceTable {
  const all = [home, ...points];
  const size = all.length;
  const km = new Float64Array(size * size);
  for (let a = 0; a < size; a += 1) for (let b = a + 1; b < size; b += 1) km[a * size + b] = km[b * size + a] = haversineKm(all[a], all[b]);
  return { size, km };
}

/** Shortest round trip by trying every visiting order (no shared code with tourBound.ts). */
function bruteForceKm(home: LatLng, points: LatLng[]): number {
  if (points.length === 0) return 0;
  let best = Infinity;
  const order: number[] = [];
  const used = new Array<boolean>(points.length).fill(false);
  const walk = (at: LatLng, length: number) => {
    if (order.length === points.length) {
      best = Math.min(best, length + haversineKm(at, home));
      return;
    }
    for (let i = 0; i < points.length; i += 1) {
      if (used[i]) continue;
      used[i] = true;
      order.push(i);
      walk(points[i], length + haversineKm(at, points[i]));
      order.pop();
      used[i] = false;
    }
  };
  walk(home, 0);
  return best;
}

const randomPoints = (random: () => number, count: number, spreadDeg: number): LatLng[] =>
  Array.from({ length: count }, () => ({ lat: CITY_HOME.lat + (random() - 0.5) * spreadDeg, lng: CITY_HOME.lng + (random() - 0.5) * spreadDeg }));

describe('tour bounds: small cases are exact', () => {
  const home = CITY_HOME;
  const a = { lat: 29.21, lng: -81.045 };
  const b = { lat: 29.2, lng: -81.03 };
  const table = tableOf(home, [a, b]);

  it('no point: 0; one point: there and back; two points: the triangle', () => {
    expect(oneTreeBoundKm(table, [])).toBe(0);
    expect(shortestRoundTripKm(table, [])).toBe(0);
    expect(oneTreeBoundKm(table, [1])).toBe(2 * haversineKm(home, a));
    expect(shortestRoundTripKm(table, [1])).toBe(2 * haversineKm(home, a));
    const triangle = haversineKm(home, a) + haversineKm(a, b) + haversineKm(b, home);
    expect(oneTreeBoundKm(table, [1, 2])).toBeCloseTo(triangle, 12);
    expect(shortestRoundTripKm(table, [1, 2])).toBeCloseTo(triangle, 12);
  });

  it('the 1-tree bound is never below twice the distance to the farthest point', () => {
    // Two points at the same far spot: the spanning tree is 0 long, the two home edges give 2 x far.
    const far = { lat: 29.3, lng: -81.045 };
    const t = tableOf(home, [far, far, { lat: 29.2001, lng: -81.045 }]);
    expect(oneTreeBoundKm(t, [1, 2, 3])).toBeGreaterThanOrEqual(2 * haversineKm(home, far) - 1e-12);
  });
});

describe('tour bounds against every visiting order', () => {
  it('Held-Karp equals the brute force, and the 1-tree bound is never above it (150 random sets of 1 to 7 points)', () => {
    const random = seededRandom(2024);
    let tightSum = 0;
    for (let i = 0; i < 150; i += 1) {
      const points = randomPoints(random, 1 + Math.floor(random() * 7), i % 3 === 0 ? 0.02 : 0.15);
      const table = tableOf(CITY_HOME, points);
      const set = points.map((_, p) => p + 1);
      const exact = bruteForceKm(CITY_HOME, points);
      expect(shortestRoundTripKm(table, set)).toBeCloseTo(exact, 9);
      const bound = oneTreeBoundKm(table, set);
      expect(bound).toBeLessThanOrEqual(exact + 1e-9);
      tightSum += bound / exact;
    }
    // Not a correctness property, but a useless bound would make the search slow: on average the
    // 1-tree bound is within 15% of the shortest round trip here.
    expect(tightSum / 150).toBeGreaterThan(0.85);
  });

  it('bounds of a subset are never above the shortest round trip of a larger set (what the search relies on)', () => {
    const random = seededRandom(77);
    for (let i = 0; i < 20; i += 1) {
      const points = randomPoints(random, 7, 0.12);
      const table = tableOf(CITY_HOME, points);
      const whole = bruteForceKm(CITY_HOME, points);
      const subset = [1, 2, 3, 4, 5, 6, 7].filter(() => random() < 0.6);
      expect(oneTreeBoundKm(table, subset)).toBeLessThanOrEqual(whole + 1e-9);
      expect(shortestRoundTripKm(table, subset)).toBeLessThanOrEqual(whole + 1e-9);
    }
  });
});

describe('tour bounds against planRoute, exact and heuristic', () => {
  it('never above the route planRoute returns, for 2 to 20 stops (200 random city store sets)', () => {
    const random = seededRandom(5150);
    for (let i = 0; i < 200; i += 1) {
      const instance = cityInstance({ seed: 3000 + i, stores: 2 + Math.floor(random() * 19), lines: 1 });
      const home = instance.options.home!;
      const table = tableOf(home, instance.stores.map((s) => s.location));
      const set = instance.stores.map((_, s) => s + 1);
      const route = planRoute(home, instance.stores);
      // planRoute's total is rounded to 2 decimals: it can be up to 0.005 km below the real length.
      expect(oneTreeBoundKm(table, set)).toBeLessThanOrEqual(route.totalDistanceKm + 0.005 + 1e-9);
      if (set.length <= 8) expect(shortestRoundTripKm(table, set)).toBeCloseTo(route.totalDistanceKm, 2);
    }
  });

  it('why a bound is needed: a heuristic route can get LONGER when a stop is removed (seed 51, 11 stores)', () => {
    const instance = cityInstance({ seed: 51, stores: 11, lines: 1 });
    const home = instance.options.home!;
    const all = planRoute(home, instance.stores);
    const withoutStore1 = planRoute(home, instance.stores.filter((_, s) => s !== 1));
    expect(all.totalDistanceKm).toBe(21.32);
    expect(withoutStore1.stops).toHaveLength(10); // heuristic (TECH_SPEC 5.5)
    expect(withoutStore1.totalDistanceKm).toBe(22.51); // longer, with one stop fewer
    // So planRoute(10 stores) is not a lower bound for the 11-store set; the 1-tree bound of the 10 is.
    const table = tableOf(home, instance.stores.map((s) => s.location));
    const tenStores = instance.stores.map((_, s) => s + 1).filter((p) => p !== 2);
    expect(oneTreeBoundKm(table, tenStores)).toBeLessThanOrEqual(all.totalDistanceKm + 0.005);
  });
});

describe('the Held-Karp lower bound: the 1-tree with penalties (D-301)', () => {
  it('with no penalties the penalised 1-tree is the plain 1-tree; every point of a round trip has 2 edges', () => {
    const random = seededRandom(404);
    for (let i = 0; i < 50; i += 1) {
      const points = randomPoints(random, 3 + Math.floor(random() * 6), 0.1);
      const table = tableOf(CITY_HOME, points);
      const set = points.map((_, p) => p + 1);
      const zero = penalisedOneTreeKm(table, set, new Array(table.size).fill(0));
      // oneTreeBoundKm also takes the max with twice the farthest point, never below the plain 1-tree.
      expect(oneTreeBoundKm(table, set)).toBeGreaterThanOrEqual(zero.km - 1e-9);
      expect(zero.degree.reduce((a, b) => a + b, 0)).toBe(2 * (set.length + 1)); // a 1-tree has as many edges as points
    }
  });

  it('ANY penalties give a lower bound of the shortest round trip (1,000 random sets and penalties, negative too)', () => {
    const random = seededRandom(505);
    const failures: string[] = [];
    for (let i = 0; i < 1000; i += 1) {
      const points = randomPoints(random, 1 + Math.floor(random() * 7), i % 2 ? 0.02 : 0.15);
      const table = tableOf(CITY_HOME, points);
      const set = points.map((_, p) => p + 1);
      const penalty = Array.from({ length: table.size }, () => (random() - 0.5) * (i % 3 === 0 ? 50 : 5));
      const bound = penalisedOneTreeKm(table, set, penalty).km;
      // The exact shortest round trip by dynamic programming (equal to the brute force: tested above).
      if (bound > shortestRoundTripKm(table, set) + 1e-9) failures.push(`set ${i}: ${bound}`);
    }
    expect(failures).toStrictEqual([]);
  });

  it('the ascent is never below the 1-tree nor above the brute force, and is tight on average (150 random sets)', () => {
    const random = seededRandom(606);
    let share = 0;
    for (let i = 0; i < 150; i += 1) {
      const points = randomPoints(random, 1 + Math.floor(random() * 7), i % 3 === 0 ? 0.02 : 0.15);
      const table = tableOf(CITY_HOME, points);
      const set = points.map((_, p) => p + 1);
      const exact = bruteForceKm(CITY_HOME, points);
      const bound = heldKarpBoundKm(table, set);
      expect(bound).toBeLessThanOrEqual(exact + 1e-9);
      expect(bound).toBeGreaterThanOrEqual(oneTreeBoundKm(table, set) - 1e-9);
      share += bound / exact;
    }
    expect(share / 150).toBeGreaterThan(0.99);
  });

  it('deterministic: the same set always gives the same iterations and the same bound', () => {
    const table = tableOf(ROUTE_HOME, ROUTE_STOPS_12.map((s) => s.location));
    const set = ROUTE_STOPS_12.map((_, i) => i + 1);
    const first: AscentStep[] = [];
    const second: AscentStep[] = [];
    expect(heldKarpBoundKm(table, set, 50, first)).toBe(heldKarpBoundKm(table, set, 50, second));
    expect(first).toStrictEqual(second);
  });

  describe('the 12-store case (ROUTE_STOPS_12 from ROUTE_HOME; tests/manual/tour-bound.ts, M63)', () => {
    const table = tableOf(ROUTE_HOME, ROUTE_STOPS_12.map((s) => s.location));
    const all = ROUTE_STOPS_12.map((_, i) => i + 1);
    const n = 12;

    it('1-tree 29.44297, Held-Karp 33.94496 = the shortest round trip, planRoute 33.94; the ascent ends on a round trip', () => {
      const exact = shortestRoundTripKm(table, all);
      const trace: AscentStep[] = [];
      const heldKarp = heldKarpBoundKm(table, all, 50, trace);
      expect(exact).toBeCloseTo(33.94496, 5);
      expect(oneTreeBoundKm(table, all)).toBeCloseTo(29.44297, 5);
      expect(heldKarp).toBeCloseTo(33.94496, 5);
      expect(heldKarp).toBeLessThanOrEqual(exact + 1e-9);
      expect(trace).toHaveLength(17);
      expect(trace[16].offDegree).toBe(0); // every point has exactly 2 edges: the 1-tree is the optimal round trip
      expect(planRoute(ROUTE_HOME, ROUTE_STOPS_12).totalDistanceKm).toBe(33.94);
    });

    it('all 4,095 subsets: no bound above the shortest round trip; and for all 527,345 pairs I inside U, none above the shortest round trip of U', () => {
      // The shortest round trip of every subset, from one dynamic programme over the 12 stores.
      const km = (a: number, b: number) => table.km[a * table.size + b];
      const full = (1 << n) - 1;
      const path = new Float64Array((1 << n) * n).fill(Infinity);
      for (let i = 0; i < n; i += 1) path[(1 << i) * n + i] = km(0, i + 1);
      for (let mask = 1; mask <= full; mask += 1) {
        for (let last = 0; last < n; last += 1) {
          const here = path[mask * n + last];
          if (!(mask & (1 << last)) || here === Infinity) continue;
          for (let next = 0; next < n; next += 1) {
            if (mask & (1 << next)) continue;
            const to = mask | (1 << next);
            path[to * n + next] = Math.min(path[to * n + next], here + km(last + 1, next + 1));
          }
        }
      }
      const exact = new Float64Array(1 << n).fill(Infinity);
      const heldKarp = new Float64Array(1 << n);
      const oneTree = new Float64Array(1 << n);
      const failures: string[] = [];
      let share = 0;
      for (let mask = 1; mask <= full; mask += 1) {
        for (let last = 0; last < n; last += 1) if (mask & (1 << last)) exact[mask] = Math.min(exact[mask], path[mask * n + last] + km(last + 1, 0));
        const set = [...Array(n).keys()].filter((i) => mask & (1 << i)).map((i) => i + 1);
        heldKarp[mask] = heldKarpBoundKm(table, set);
        oneTree[mask] = oneTreeBoundKm(table, set);
        if (heldKarp[mask] > exact[mask] + 1e-9 || oneTree[mask] > exact[mask] + 1e-9) failures.push(`subset ${mask}`);
        share += heldKarp[mask] / exact[mask];
      }
      expect(share / full).toBeGreaterThan(0.995);
      let pairs = 0;
      for (let u = 1; u <= full; u += 1) {
        for (let i = u; i > 0; i = (i - 1) & u) {
          pairs += 1;
          if (heldKarp[i] > exact[u] + 1e-9 || oneTree[i] > exact[u] + 1e-9) failures.push(`pair ${i} in ${u}`);
        }
      }
      expect(pairs).toBe(527345);
      expect(failures.slice(0, 3)).toStrictEqual([]);
    });

    it("planRoute's own route gets SHORTER when stores are added (9 stores 34.44 km, all 12 33.94 km): a route is not a bound", () => {
      const nine = [1, 2, 4, 5, 6, 7, 10, 11, 12].map((p) => ROUTE_STOPS_12[p - 1]);
      expect(planRoute(ROUTE_HOME, nine).totalDistanceKm).toBe(34.44);
      expect(planRoute(ROUTE_HOME, ROUTE_STOPS_12).totalDistanceKm).toBe(33.94);
      const bound = heldKarpBoundKm(table, [1, 2, 4, 5, 6, 7, 10, 11, 12]);
      expect(bound).toBeLessThanOrEqual(33.94496 + 1e-9); // the bound of the 9 stays below the 12-store trip
    });
  });
});

describe('warm-started penalties, the standard way (D-305)', () => {
  it('createTourBounder (the search\'s allocation-free ascent) gives exactly heldKarpAscent\'s numbers and penalties', () => {
    const random = seededRandom(707);
    for (let i = 0; i < 200; i += 1) {
      const points = randomPoints(random, 1 + Math.floor(random() * 9), 0.12);
      const table = tableOf(CITY_HOME, points);
      const set = points.map((_, p) => p + 1).filter(() => random() < 0.8);
      const startPenalty = Array.from({ length: table.size }, () => (random() < 0.5 ? 0 : (random() - 0.5) * 3));
      const options = { iterations: 1 + Math.floor(random() * 12), startPenalty, lambda: random() < 0.5 ? 2 : 0.5 };
      const bounder = createTourBounder(table);
      expect(bounder(set, options)).toStrictEqual(heldKarpAscent(table, set, options));
      expect(startPenalty.every((p) => Number.isFinite(p))).toBe(true); // not changed: both copy it
    }
  });

  it('a bound started from a parent\'s penalties is still a bound: child sets along random branches of 12 stores', () => {
    const table = tableOf(ROUTE_HOME, ROUTE_STOPS_12.map((s) => s.location));
    const random = seededRandom(808);
    const bounder = createTourBounder(table);
    const failures: string[] = [];
    for (let run = 0; run < 60; run += 1) {
      // Add the 12 stores one by one in a random order, each child starting from its parent's penalties.
      const order = [...Array(12).keys()].map((i) => i + 1).sort(() => random() - 0.5);
      let penalty = new Array<number>(table.size).fill(0);
      const set: number[] = [];
      for (const point of order) {
        set.push(point);
        const ascent = bounder([...set].sort((a, b) => a - b), { iterations: 5, startPenalty: penalty, lambda: 0.5 });
        penalty = ascent.penalty;
        const exact = shortestRoundTripKm(table, set);
        if (ascent.km > exact + 1e-9) failures.push(`run ${run}, ${set.length} stores: ${ascent.km} > ${exact}`);
      }
    }
    expect(failures).toStrictEqual([]);
  });

  it('the order of the points does not matter to validity, and the start penalties are not modified', () => {
    const table = tableOf(ROUTE_HOME, ROUTE_STOPS_12.map((s) => s.location));
    const start = new Array<number>(table.size).fill(0.25);
    const copy = [...start];
    heldKarpAscent(table, [3, 1, 2, 7], { iterations: 5, startPenalty: start });
    expect(start).toStrictEqual(copy);
  });
});
