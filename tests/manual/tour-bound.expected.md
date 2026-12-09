# The travelling-salesman lower bound, checked on 12 stores

Home 29.2, -81.05; the 12 stops of ROUTE_STOPS_12 (M9.1). Distances are haversineKm, as in planRoute.

| # | Store | km from home |
|---:|---|---:|
| 1 | City Pantry Downtown | 3.02164 |
| 2 | Budget Basket Southside | 4.42565 |
| 3 | Corner Co-op Mill Lane | 1.91257 |
| 4 | Sunrise Market Harbor View | 4.12979 |
| 5 | Seaside Grocer (fictional) | 5.35160 |
| 6 | Westfield Foods (fictional) | 3.93949 |
| 7 | Northridge Market (fictional) | 6.99052 |
| 8 | Pinecrest Pantry (fictional) | 4.63037 |
| 9 | FreshMart Beacon Street | 2.16628 |
| 10 | ValuGrocer Westgate | 4.32378 |
| 11 | GreenLeaf Market Old Town | 3.84166 |
| 12 | Harvest Foods Lakeside | 5.30727 |

## 1. Twice the farthest store

Any round trip reaches the farthest store and comes back: at least 2 x 6.99052 = **13.98103 km**.

## 2. The 1-tree

A round trip without its two edges at home is a path through the 12 stores, and a path is a spanning tree;
so the round trip is at least the shortest spanning tree of the stores plus the two shortest edges at home.

| Edge | From | To | km |
|---:|---|---|---:|
| 1 | City Pantry Downtown | FreshMart Beacon Street | 1.57943 |
| 2 | FreshMart Beacon Street | GreenLeaf Market Old Town | 1.81663 |
| 3 | City Pantry Downtown | Sunrise Market Harbor View | 2.42111 |
| 4 | Sunrise Market Harbor View | Seaside Grocer (fictional) | 1.51007 |
| 5 | FreshMart Beacon Street | Corner Co-op Mill Lane | 2.69056 |
| 6 | Corner Co-op Mill Lane | Harvest Foods Lakeside | 3.40180 |
| 7 | Harvest Foods Lakeside | Northridge Market (fictional) | 1.96160 |
| 8 | Seaside Grocer (fictional) | Budget Basket Southside | 3.90292 |
| 9 | Budget Basket Southside | Westfield Foods (fictional) | 3.81152 |
| 10 | Westfield Foods (fictional) | ValuGrocer Westgate | 1.31263 |
| 11 | ValuGrocer Westgate | Pinecrest Pantry (fictional) | 0.95587 |
| home | Home | Corner Co-op Mill Lane | 1.91257 |
| home | Home | FreshMart Beacon Street | 2.16628 |

Spanning tree 25.36412 km + home edges 4.07885 km = **29.44297 km** (oneTreeBoundKm: 29.44297).

## 3. The Held-Karp bound: the 1-tree with penalties

Each point gets a penalty p; edge (i, j) weighs d(i, j) + p(i) + p(j). A round trip uses exactly two edges at
every point, so under these weights it costs its length + 2 x (sum of p): the cheapest penalised 1-tree minus
2 x (sum of p) is a lower bound for ANY penalties. The ascent only makes it tighter: a point with 3 or more tree
edges gets a higher penalty, a point with 1 edge a lower one.

| Iteration | Penalised 1-tree (km) | Best so far (km) | Points without exactly 2 edges |
|---:|---:|---:|---:|
| 1 | 29.44297 | 29.44297 | 5 |
| 2 | 21.34126 | 29.44297 | 10 |
| 3 | 25.80432 | 29.44297 | 8 |
| 4 | 20.53273 | 29.44297 | 9 |
| 5 | 22.08216 | 29.44297 | 8 |
| 6 | 22.34251 | 29.44297 | 8 |
| 7 | 28.44280 | 29.44297 | 8 |
| 8 | 30.16436 | 30.16436 | 8 |
| 9 | 32.37427 | 32.37427 | 8 |
| 10 | 33.22797 | 33.22797 | 2 |
| 11 | 26.51656 | 33.22797 | 4 |
| 12 | 31.21938 | 33.22797 | 5 |
| 13 | 30.34831 | 33.22797 | 6 |
| 14 | 32.70656 | 33.22797 | 4 |
| 15 | 28.92689 | 33.22797 | 6 |
| 16 | 32.85410 | 33.22797 | 4 |
| 17 | 33.94496 | 33.94496 | 0 |

Held-Karp bound: **33.94496 km**. At iteration 17 every point has exactly 2 edges: the penalised 1-tree IS a round trip, so this bound is the shortest round trip itself (the ascent proved optimality).

## 4. The exact shortest round trip and planRoute

Exact (dynamic programme over all subsets): **33.94496 km**: Home -> 9 -> 11 -> 1 -> 4 -> 5 -> 2 -> 6 -> 10 -> 8 -> 7 -> 12 -> 3 -> Home.
planRoute (12 stops: nearest neighbour + 2-opt, TECH_SPEC 5.5): **33.94 km** (rounded to 2 decimals): 3 -> 12 -> 7 -> 8 -> 10 -> 6 -> 2 -> 5 -> 4 -> 1 -> 11 -> 9.

| Bound | km | Share of the shortest round trip |
|---|---:|---:|
| twice the farthest store | 13.98103 | 41.19% |
| 1-tree | 29.44297 | 86.74% |
| Held-Karp (50 iterations) | 33.94496 | 100.00% |
| exact shortest round trip | 33.94496 | 100.00% |

- OK: twice the farthest <= 1-tree <= Held-Karp <= exact shortest round trip
- OK: exact <= planRoute (planRoute rounds to 2 decimals: up to 0.005 km below its real length)

## 5. All 4,095 subsets of the 12 stores

| Bound | Mean share of the shortest round trip | Worst | Equal to it |
|---|---:|---:|---:|
| 1-tree | 87.33% | 68.21% | |
| Held-Karp (50 iterations) | 99.98% | 83.26% | 3926 of 4095 |

- OK: no bound above the exact shortest round trip of its subset (0 found)
- OK: no bound above planRoute's route of its subset (0 found)
- planRoute's heuristic (9 to 12 stops, 299 subsets) is longer than the shortest round trip on 47 of them, by at most 2.26389 km: a heuristic route is not the shortest, and a bound must stay below the shortest.

## 6. A bound of the stores a branch must visit, against every larger set

- OK: for all 527345 pairs (I inside U): the bounds of I are never above the shortest round trip of U (0 found)
- OK: the shortest round trip never gets shorter when stores are added (triangle inequality; 0 found)
- planRoute's own route DOES get shorter when stores are added, in 42 of the pairs (heuristic above 8 stops), e.g. stores {1, 2, 4, 5, 6, 7, 10, 11, 12}: 34.44 km; with also {3, 8, 9}: 33.94 km. This is why a route is not a bound (D-287, D-288).

## 7. Any penalties give a lower bound

- OK: 2000 random subsets with random penalties (-20 to +20 km per point, negative ones too): the penalised 1-tree is never above the shortest round trip (0 found)

TOUR BOUND CHECKS: all OK
