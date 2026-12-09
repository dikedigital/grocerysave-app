# Tie cases built on purpose

| Case | Block | Which plan | Winner | Witness (same figures) | Decided by | Reversed: winner | Equal to exhaustive |
|---|---|---|---|---|---|---|---|
| T1 | storeSelection | best plan | {s0} 0 missing, 10.00 | {s1, s2} 0 missing, 10.00 | fewest stores | {s0} (same) | yes |
| T1h | withTravel | best plan | {s0} 0 missing, 11.58 | {s1, s2} 0 missing, 11.58 | fewest stores | {s0} (same) | yes |
| T2 | storeSelection | 2 stores | {s0, s1} 0 missing, 5.00 | {s0, s2} 0 missing, 5.00 | earliest stores | {s2, s0} (changed) | yes |
| T2h | withTravel | 2 stores | {s0, s1} 0 missing, 6.58 | {s0, s2} 0 missing, 6.58 | earliest stores | {s2, s0} (changed) | yes |
| T3 | storeSelection | best plan | {s0, s1} 0 missing, 4.00 | {s0, s1} 0 missing, 4.00 | earliest stores | {s1, s0} (same) | yes |
| T4 | storeSelection | best plan | {s0} 0 missing, 6.00 | {s2} 0 missing, 6.00 | earliest stores | {s2} (changed) | yes |
| T5 | storeSelection | 2 stores | {s0, s1} 0 missing, 2.00 | {s1, s2} 0 missing, 2.00 | earliest stores | {s3, s2} (changed) | yes |
| T5h | withTravel | 2 stores | {s0, s1} 0 missing, 3.58 | {s1, s2} 0 missing, 3.58 | earliest stores | {s3, s2} (changed) | yes |
| T5z | storeSelection | 2 stores | {s0, s1} 0 missing, 2.00 | {s1, s2} 0 missing, 2.00 | earliest stores | {s3, s2} (changed) | yes |
| T6 | storeSelection | 2 stores | {s1, s2} 0 missing, 10.00 | {s1, s3} 0 missing, 10.00 | earliest stores | {s3, s1} (changed) | yes |
| T6h | withTravel | 2 stores | {s1, s2} 0 missing, 11.58 | {s1, s3} 0 missing, 11.58 | earliest stores | {s3, s1} (changed) | yes |
| T7 | storeSelection | best plan | {s0} 1 missing, 2.00 | {s1} 1 missing, 2.00 | earliest stores | {s1} (changed) | yes |
| T8 | withTravel | 2 stores | {north, east} 0 missing, 4.16 | {north, west} 0 missing, 4.16 | earliest stores | {west, north} (changed) | yes |
| T9 | withTravel | best plan | {far} 0 missing, 16.00 | {near} 0 missing, 16.00 | earliest stores | {near} (changed) | yes |
| T10 | withTravel | best plan | {farther} 0 missing, 3.40 | {nearer} 0 missing, 3.40 | earliest stores | {nearer} (changed) | yes |
| T11 | storeSelection | best plan | {remote} 0 missing, 6.00 | {local} 0 missing, 6.00 | earliest stores | {local} (changed) | yes |
| T12 | storeSelection | 2 stores | {s0, s1} 0 missing, 2.00 | {s0, s3} 0 missing, 2.00 | earliest stores | {s3, s2} (changed) | yes |
| T12h | withTravel | 2 stores | {s0, s1} 0 missing, 3.58 | {s0, s3} 0 missing, 3.58 | earliest stores | {s3, s2} (changed) | yes |
| T12z | storeSelection | 2 stores | {s0, s1} 0 missing, 2.00 | {s0, s3} 0 missing, 2.00 | earliest stores | {s3, s2} (changed) | yes |

What each case builds:

- **T1**: fewest stores: one store at 10.00 beats two stores at 10.00.
- **T1h**: fewest stores, with a home and travel (all stores at one spot: the trips cost the same).
- **T2**: earliest stores, decided at the second position: {s0, s1} before {s0, s2}, both 5.00.
- **T2h**: earliest stores at the second position, with a home (one spot, so travel ties).
- **T3**: a line at the same price at two stores is bought at the earlier one.
- **T4**: the later branch of a chain makes the only 2-store plan.
- **T5**: four 2-store plans at 2.00: {s0, s1} comes first.
- **T5h**: four 2-store plans at the same cost, with a home (one spot): the travel bounds tie too.
- **T5z**: four 2-store plans at the same cost, with a home at a travel cost of 0 (store selection, routes at the end).
- **T6**: a tie in byStoreCount[2] while the best plan has 1 store.
- **T6h**: a tie in byStoreCount[2] while the best plan has 1 store, with a home (one spot).
- **T7**: plans missing the same number of lines, at the same total: the earliest; cheaper but missing more loses.
- **T8**: mirror-image stores: the same prices at the same distance; the earlier wins, alone and with North.
- **T9**: distances that round to the same 2 decimals (4.004 and 4.001 km): the earlier store, not the nearer.
- **T10**: travel costs that round to the same cent (0.402 and 0.401): the earlier store.
- **T11**: a travel cost of 0: a 20 km trip ties with a 1 km trip; the earlier store wins.
- **T12**: no first guess is the earliest set: the search finds {s0, s1} through a losing {s0} and an equal cost.
- **T12h**: no first guess is the earliest set, with a home (one spot): the same through the search with travel.
- **T12z**: no first guess is the earliest set, with a home at a travel cost of 0.

TIE CASES: all as expected
