# Deliberately wrong optimisers: the first instance where the harness catches each (118 instances)

| Wrong optimiser | Caught on | First difference |
|---|---|---|
| ties go to the later store (stores searched in reverse) | edge: store 4 has no finite latitude (no home: never routed) | result.bestPlan.storeIds[0]: expected "store-01", got "store-06" |
| maxStores capped at 8 (as the API does) | seed 6: 10 stores x 31 lines, home, 0/km, driving, max 10 | result.bestPlan.storeIds.length: expected 9, got 8 |
| byStoreCount stops at 8 stores | seed 6: 10 stores x 31 lines, home, 0/km, driving, max 10 | result.byStoreCount.length: expected 9, got 8 |
| byStoreCount without its largest count | edge: store 4 has no finite latitude (no home: never routed) | result.byStoreCount.length: expected 4, got 3 |
| best plan grand total one cent high | edge: store 4 has no finite latitude (no home: never routed) | result.bestPlan.grandTotal: expected 79.34, got 79.35 |
| travel cost from the unrounded distance | seed 4: 9 stores x 40 lines, home, 0.1/km, walking, max 9 | result.byStoreCount[5].travelCost: expected 1.81, got 1.82 |
| route of the best plan visited backwards | edge: walking | result.bestPlan.route.stops[0].storeId: expected "store-04", got "store-06" |
| unpricedKeys left out | edge: store 4 has no finite latitude (no home: never routed) | result.unpricedKeys.length: expected 1, got 0 |
| savings from the items totals (travel forgotten) | edge: walking | result.savingsVsSingleStore: expected 2.1, got 2.45 |
| cheapest single store chosen without travel | seed 59: 10 stores x 3 lines, home, 0.35/km, driving, max 8 | result.cheapestSingleStore.storeIds[0]: expected "store-09", got "store-01" |
| an extra field on every plan | edge: store 4 has no finite latitude (no home: never routed) | result.byStoreCount[0].score: unexpected (got 0) |
| errors swallowed (an empty result instead) | error: store 4 has no finite latitude (home) | expected RangeError: planRoute: store 2 (store-05) needs finite lat and lng, got a result |
| errors reworded | error: store 4 has no finite latitude (home) | error message: expected "planRoute: store 2 (store-05) needs finite lat and lng", got "optimizePurchaseLarge: invalid input (54)" |
| errors of another class | error: store 4 has no finite latitude (home) | error class: expected RangeError, got TypeError |

WRONG OPTIMISERS: 14 of 14 caught
