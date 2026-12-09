# Manual testing guide

How to check by hand what has been implemented so far. The guide grows with each stage; each
section says what it covers and what is not testable yet.

| Stage | Module | Status | Section |
|---|---|---|---|
| 1 | `src/utils/money.ts` | done | [M1](#m1-money-srcutilsmoneyts) |
| 1 | `src/utils/parseList.ts`: `normalizeUnit`, `parseQuantity`, `parseListLine` | done | [M2](#m2-line-parsing-srcutilsparselistts) |
| 1 | `src/utils/parseList.ts`: `parseListText` (pasted text, merging) | done | [M3](#m3-pasted-text-parselisttext) |
| 1 | `src/utils/parseList.ts`: `parseListCsv` (uploaded CSV) | done | [M4](#m4-csv-upload-parselistcsv) |
| 1 | `src/utils/matching.ts`: `normalizeName`, `matchProduct` | done | [M5](#m5-product-matching-srcutilsmatchingts) |
| 1 | `src/utils/comparison.ts`: `compareBasket`, happy path (every store sells every item) | done | [M6](#m6-price-comparison-comparebasket-happy-path) |
| 1 | `src/utils/comparison.ts`: `compareBasket` edge cases, `filterStores` | done | [M7](#m7-price-comparison-edge-cases-and-filterstores) |
| 1 | `server/src/services/catalogMatch.ts`: API match threshold 0.51 | done | [M5.3](#m53-the-api-threshold-051) |
| 2 | `src/utils/route.ts`: `haversineKm`, exact `planRoute` (up to 8 stops) | done | [M8](#m8-routing-srcutilsroutets-haversinekm-and-exact-planroute) |
| 2 | `src/utils/route.ts`: `planRoute` beyond 8 stops (nearest neighbour + 2-opt), modes, ties | done | [M9](#m9-routing-beyond-8-stops-nearest-neighbour--2-opt) |
| 3 | `src/utils/deals.ts`: `detectDeals` | done | [M10](#m10-deals-srcutilsdealsts-detectdeals) |
| 4 | `src/utils/optimizer.ts`: `optimizePurchase`, free travel (no home) | done | [M11](#m11-purchase-optimisation-srcutilsoptimizerts-free-travel) |
| 4 | `src/utils/optimizer.ts`: with a home location (travel cost, routes), ranking | done | [M12](#m12-purchase-optimisation-with-travel-and-the-ranking) |
| 4 | `src/utils/optimizer.ts`: timing, caller edge cases, brute-force cross-check | done | [M13](#m13-optimizer-timing-edge-cases-and-brute-force-cross-check) |
| Data layer, iteration 1 | `data/` feed files and catalog: inspection, no code yet | done | [M14](#m14-price-feed-files-data-layer-iteration-1-inspection) |
| Data layer, iteration 2 | `server/src/providers/types.ts`; `standard.ts` (`standardProvider`) | done | [M15](#m15-the-standard-feed-adapter-standardprovider) |
| Data layer, iteration 3 | `server/src/providers/cents.ts` (`centsProvider`) | done | [M16](#m16-the-cents-feed-adapter-centsprovider) |
| Data layer, iteration 4 | `server/src/providers/flyer.ts` (`flyerProvider`), `index.ts` (`getProvider`) | done | [M17](#m17-the-flyer-feed-adapter-and-getprovider) |
| Data layer, iteration 5 | execution logs: `server/src/logger.ts`; logging in the adapters and `getProvider` | done | [M18](#m18-execution-logs-for-feed-ingestion) |
| Data layer, iteration 6 | `fetchChainFeed`, `FeedSnapshot`, `MOCK_API_DIR` in `server/src/providers/index.ts` (TECH_SPEC 4.1 complete) | done | [M19](#m19-the-mocked-supermarket-api-fetchchainfeed) |
| Data layer, iteration 7 | `syncPrices` (4.2), `seedCatalog` (4.3), local Postgres; success logging confirmed | done | [M20](#m20-price-sync-syncprices-and-catalog-seed-seedcatalog) |
| Data layer, iteration 8 | failure isolation in one sync; `startPriceSyncScheduler` (4.2 complete); `errorMessage` | done | [M21](#m21-failure-isolation-and-the-scheduler) |
| Data layer, iteration 9 | `seedDemo`, `seed`, CLI: `npm run db:migrate`, `db:seed`, `db:reset`, `sync-prices` (TECH_SPEC 4 complete) | done | [M22](#m22-demo-data-seed-and-the-database-cli) |
| API, iteration 1 | HTTP API skeleton: `createApp` (`server/src/app.ts`), `GET /api/health`, JSON 404 for unknown `/api` paths, JSON 400 for malformed bodies, central error handler; `server/src` structure (D-104) | done; verified in API iteration 2 (all tests passed on the first run, M23 steps reproduced) | [M23](#m23-http-api-skeleton-api-iteration-1) |
| API, iteration 2 | Authentication: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `requireAuth` on every route except health, register and login | done | [M24](#m24-authentication-api-iteration-2) |
| API, iteration 3 | Lists: `GET /api/lists`, `POST /api/lists`, `GET`/`PATCH`/`DELETE /api/lists/:id` (own lists only; visibility ready for sharing); `JWT_SECRET` warning | done | [M25](#m25-lists-api-iteration-3) |
| API, iteration 4 | List items: `POST /api/lists/:id/items`, `PATCH`/`DELETE /api/lists/:id/items/:itemId` (catalog matching, order, list bump) | done | [M26](#m26-list-items-api-iteration-4) |
| API, iteration 5 | Bulk add and import (`POST /api/lists/:id/items/bulk`, `POST /api/lists/:id/import`); a rename resets unit and quantity (D-136); the add form's `auto` unit (D-142) | done | [M27](#m27-bulk-add-and-import-api-iteration-5) |
| API, iteration 6 | Security pass: cross-user evidence on every list route, stored passwords, auth answers, SQL injection (statement log + static audit); fixes D-150 to D-153. Also D-147: imports without a unit get the product's unit | done | [M28](#m28-security-pass-api-iteration-6) |
| API, iteration 7 | Extremes: thousands of lines, multi-line CSV notes, quantities 0 / -2 / huge, blank and invisible names, very long names, bodies of the wrong shape; query count of `GET /api/lists`; fixes D-154 to D-157 | done | [M29](#m29-extremes-api-iteration-7) |
| API, iteration 8 | Check of the stage: typecheck, lint, unit and API suites; what TECH_SPEC 6 still lacks | done | [M30](#m30-where-the-api-stands-api-iteration-8) |
| API, iteration 9 | Preferences: `GET /api/preferences`, `PUT /api/preferences` (defaults, partial merge in one statement, every validation rule); SQL audit fix D-166 | done; verified in API iteration 10 (all tests passed on the first run, M31.3 reproduced) | [M31](#m31-preferences-api-iteration-9) |
| API, iteration 10 | Price comparison: `GET /api/lists/:id/comparison[?allStores=true]` (golden spreadsheet, latest snapshot, empty list); iteration-9 verification | done | [M32](#m32-price-comparison-api-iteration-10) |
| API, iteration 11 | Purchase plan: `GET /api/lists/:id/optimization[?maxStores=&travelCostPerKm=]` (golden 134.61 / 115.56, saved preferences versus query overrides, clamps); the unit rule D-169 / D-175 (one package, flagged) in comparison and plan | done | [M33](#m33-purchase-plan-and-the-unit-rule-api-iteration-11) |
| API, iteration 12 | Routes: `POST /api/routes/optimize` (store ids, origin from the saved home, mode from the saved travel mode, round trip by default; every refusal a 400) | done | [M34](#m34-routes-api-iteration-12) |
| API, iteration 13 | Catalog: `GET /api/chains`, `GET /api/stores`, `GET /api/products?q=`, `GET /api/products/:id/price-history`; the settings page checked in a browser | done | [M35](#m35-the-catalog-api-iteration-13) |
| API, iteration 14 | Households: `GET`/`POST /api/households`, `POST /api/households/:id/members`, `DELETE /api/households/:id/members/:userId`, `DELETE /api/households/:id`; permissions with an owner, a member and an outsider | done | [M36](#m36-households-api-iteration-14) |
| API, iteration 15 | Lists shared with households: members see, rename and edit a shared list; only its owner deletes or moves it; membership changes; every route with an owner, a member and an outsider | done | [M37](#m37-lists-shared-with-households-api-iteration-15) |
| API, iteration 16 | Deals: `GET /api/deals`; `generateDealNotifications(pool)` (one notification per deal for every user who wants them; safe to run again) | done | [M38](#m38-deals-and-deal-notifications-api-iteration-16) |
| API, iteration 17 | Notifications (`GET`, read one, read all), sync (`GET /api/sync/status`, `POST /api/sync/run`), stale deals removed after 3 newer snapshots (D-46); every client endpoint now exists | done | [M39](#m39-notifications-sync-and-stale-deals-api-iteration-17) |
| API, iteration 18 | The server process `server/src/index.ts` (migrate, seed, notifications, scheduler, built client with SPA fallback, shutdown); `npm run build` + `npm start` on a fresh empty database, with curl | done | [M40](#m40-the-server-process-and-npm-start-api-iteration-18) |
| API, iteration 19 | Final verification: `npm test` twice from an empty test database, typecheck, lint | done | [M41](#m41-final-verification-api-iteration-19) |
| Client, iteration 1, step 1 | `src/components/comparison/format.ts` (TECH_SPEC 7.1.1): the display formats of the comparison, plan, deals and settings pages | done | [M42](#m42-comparison-view-display-formats-formatts-client-iteration-1-step-1) |
| Client, iteration 1, step 2 | `src/components/comparison/heatColor.ts` (7.1.2): `heatColor`, `heatLegendSteps` | done | [M43](#m43-heat-colours-heatcolorts-client-iteration-1-step-2) |
| Client, iteration 1, step 3 | `src/components/comparison/exportCsv.ts` (7.1.3): `buildComparisonCsv`, `csvFilename`, `downloadCsv` | done | [M44](#m44-csv-export-exportcsvts-client-iteration-1-step-3) |
| Client, iteration 1, step 4 | `src/components/comparison/SummaryCards.tsx` (7.1.4) and `StoreCard.tsx` (7.1.5); the CSV export rounded like the screen (D-234) | done | [M45](#m45-summary-cards-and-store-card-client-iteration-1-step-4) |
| Client, iteration 1, step 5 | `src/components/comparison/ComparisonTable.tsx` (7.1.6), what it shows; the savings card's dash when no store is complete (D-241) | done | [M46](#m46-the-price-matrix-comparisontabletsx-what-it-shows-client-iteration-1-step-5) |
| Client, iteration 1, step 6 | `ComparisonTable.tsx`: the price history buttons (mouse and keyboard), the marked row, colour never the only signal (TECH_SPEC 7.1 complete except `DealsList`) | done | [M47](#m47-the-price-matrix-behaviour-and-accessibility-client-iteration-1-step-6) |
| Client, iteration 1, end | D-244 (the matrix footer keeps its data); final run of the iteration; the real page | done | [M48](#m48-end-of-client-iteration-1-final-run-and-the-real-page) |
| Client, iteration 2 | TECH_SPEC 7.2, the plan and route view: `mapProjection.ts`, `planKey.ts`, `PlanStoreCard`, `StoreCountTable`, `PlanSummary`, `RouteMap`; the license; map labels under stress | done | [M49](#m49-the-map-projection-createprojection-client-iteration-2-step-1) to [M54](#m54-the-license-and-the-map-under-stress-client-iteration-2-step-6) |
| Client, iteration 3 | TECH_SPEC 7.3: `shopping-list/format.ts`, `tripValidation.ts`, `DealsList`, `ListCard`, `ImportPreview`, `ListItemRow`; the travel cost and quantity limits | done | [M55](#m55-list-display-helpers-shopping-listformatts-client-iteration-3-step-1) to [M60](#m60-the-item-row-shopping-listlistitemrowtsx-client-iteration-3-step-6) |
| Roadmap milestone 1, step 1 | `optimizePurchaseLarge` (branch and bound, `src/utils/optimizerLarge.ts`, `tourBound.ts`); the seeded city generator; the equality harness, proven with the exhaustive optimiser on both sides; the README timing targets for 20 and 24 stores | done | [M61](#m61-optimizepurchaselarge-the-seeded-city-generator-and-the-equality-harness-roadmap-milestone-1) |
| Roadmap milestone 1, step 2 | Store selection without a home: `selectStores` (`src/utils/storeSelection.ts`), store classes (identical branches), the earliest tight choice of stores; equality on no-home instances (891 by hand, 20 and 24 stores); the stats name the block | done | [M62](#m62-store-selection-without-a-home-roadmap-milestone-1-step-2) |
| Roadmap milestone 1, step 3 | The travelling-salesman lower bound: `heldKarpBoundKm` (1-tree with penalties by subgradient ascent) and why it is valid, checked on the 12-store case (all 4,095 subsets, 527,345 pairs); a home at a travel cost of 0 runs store selection and routes only the final plans | done | [M63](#m63-the-travelling-salesman-lower-bound-checked-on-12-stores-roadmap-milestone-1-step-3) |
| Roadmap milestone 1, step 4 | `byStoreCount` and ties: the shared cutting rules (`pruning.ts`: per store count, `>` not `>=`), 19 tie cases built on purpose, the Held-Karp bound warm-started from the parent branch; the milestone's open points, risks and next steps | done | [M64](#m64-bystorecount-and-ties-the-bound-the-standard-way-roadmap-milestone-1-step-4) |

**UI: nothing is testable in the browser yet** (checked at stage 3). Every page that uses the logic
built so far (`/lists/:id` with the bulk add form, `/compare`, `/plan`, `/deals`) is behind login,
login needs the API (`POST /api/auth/login`), and the Express app (`server/src/app.ts`, `index.ts`)
does not exist yet. Several components those pages render are still stubs (`DealsList`, `RouteMap`,
...). Without the API only the home page and empty login/register forms render. The first UI checks
will be possible once the API has auth and lists. (Still true after API iteration 2: login
works through the API, but there is no server process serving the built client yet, and the pages
after login need the list endpoints.)

Run every command from the repository root. Design choices referred to as `D-nn` are explained in
[`docs/DECISIONS.md`](DECISIONS.md).

## 0. Setup

### 0.1 Dependencies

There is no internet access, so `node_modules` comes from the provided archive
(`node_modules-linux-x64.tar.zip`, or the arm64 one on an ARM machine). When it was unpacked here,
the archive had turned the symlinks in `node_modules/.bin` into small text files holding the link
target, and had dropped the executable bits. The symptom is `sh: 1: jest: Permission denied`, or
`npm run typecheck` silently using a global `tsc` instead of the project's 5.6.3. If you unpack it
again, repair it with:

```bash
find node_modules -type d -name .bin | while read -r dir; do
  for f in "$dir"/*; do
    [ -L "$f" ] && continue
    target=$(head -c 300 "$f")
    ( cd "$dir" && [ -e "$target" ] && rm "$(basename "$f")" && ln -s "$target" "$(basename "$f")" \
      && chmod +x "$(readlink -f "$(basename "$f")")" )
  done
done
find node_modules -type f -path '*/bin/esbuild' -exec chmod +x {} \;
```

This was needed again at the start of stage 2 and of data-layer iteration 2 (the unpacked tree had the
same problem both times; before the repair, `npx tsc --version` printed a global `Version 5.9.3`).
And again at the start of client iteration 2 (`node_modules-linux-x64.zip`): `jest` and `eslint` gave
`Permission denied`, `tsc` was the global 5.9.3; after the repair the three versions above, and
`bash vm-selftest.sh` ended with `ALL OK`.

Check: `npx tsc --version` prints `Version 5.6.3`, `npx jest --version` prints `29.7.0`, and
`npx eslint --version` prints `v9.12.0`.

**`jest: Permission denied` can also mean that `node_modules` is missing altogether** (API iteration 1:
no `node_modules` had been uploaded yet). `PATH` on this machine contains `/root/.local/bin`, which
this user cannot read, so `sh` reports the failed lookup as `Permission denied` instead of
`not found`. Check `ls node_modules | head -1` before repairing `.bin` links.

### 0.2 Saving test logs

`tests/run-logged.sh <label> <command...>` runs a command, shows its output and saves it to
`logs/tests/<UTC timestamp>-<label>.log`, with a header (command, commit, number of uncommitted
paths, Node version) and a footer (exit code). The command's exit code is preserved. `logs/` is
git-ignored.

The archive also dropped the script's executable bit (`tests/run-logged.sh: Permission denied`),
so call it through `bash`, as every command in this guide does:

```bash
bash tests/run-logged.sh unit npm run test:unit
```

### 0.3 Tools for manual checks

| Tool | Use |
|---|---|
| `npx tsx tests/manual/try.ts "<expr>" ...` | Evaluates each expression with every export of `src/utils` in scope and prints the result as JSON (`-0`, `NaN` and `Infinity` are shown as such). Since client iteration 1 the pure helpers of the comparison view are in scope too (`src/components/comparison/format.ts` and `heatColor.ts`), and since client iteration 2 the helpers of the plan view (`src/components/optimization/mapProjection.ts` and `planKey.ts`); a name exported twice stops it with an error instead of shadowing. Since client iteration 3 the list helpers (`src/components/shopping-list/format.ts`) are under the name `lists` (`lists.formatQuantity(0.333333)`), because their `formatQuantity` is not the comparison view's (D-264). Run it with no arguments to list the functions in scope. Functions not implemented yet print `!! not implemented`. |
| `npx tsx tests/manual/heat-preview.ts [file.html]` | Writes `logs/manual/heat-preview.html` (or the given file): `heatColor` and `heatLegendSteps` as coloured table cells, each with its value, rank and CSS, and what to expect above each row. Open it in any browser. jsdom cannot show these colours (D-233), so this is how to see them (M43.3). |
| `node tests/manual/comparison-view-mutations.mjs [--only unit\|web]` | The deliberate-bug check of the comparison view (client iteration 1): plants each bug in `format.ts`, `heatColor.ts`, `exportCsv.ts`, `SummaryCards.tsx`, `StoreCard.tsx` or `ComparisonTable.tsx`, runs the matching tests (unit for the helpers; web for the download and the components), restores the file, prints `caught` or `SURVIVED`. About 20 minutes; no database. `--unit-cmd true --web-cmd true` is a dry run that only checks every pattern and mutant. Uses `mutation-runner.mjs`. |
| `node tests/manual/optimization-view-mutations.mjs [--only unit\|web]` | The deliberate-bug check of the plan and route view (client iteration 2): plants each bug in the modules of `src/components/optimization/`, runs the matching tests (unit for the helpers, web for the components), restores the file, prints `caught` or `SURVIVED`. Grows with each step (M49.4 onwards); about 1 minute for step 1, 4 to 6 minutes after step 2. **Run it in the background** (`nohup ... &`) when a tool has a time limit: a run killed with SIGKILL cannot restore the file it is mutating (check `git diff` and the tests afterwards). `--unit-cmd true --web-cmd true` is a dry run. Uses `mutation-runner.mjs`; no database. |
| `node tests/manual/lists-view-mutations.mjs [--only unit\|web]` | The deliberate-bug check of the lists, deals and settings pieces (client iteration 3, TECH_SPEC 7.3): plants each bug in `src/components/shopping-list/format.ts`, `src/components/settings/tripValidation.ts`, `src/components/comparison/DealsList.tsx`, `src/components/shopping-list/ListCard.tsx`, `src/components/shopping-list/ImportPreview.tsx`, `src/components/shopping-list/ListItemRow.tsx` (and, as the iteration goes on, the other 7.3 modules), runs the matching tests, restores the file, prints `caught` or `SURVIVED`. 236 bugs at the end of the iteration (38 for `format.ts`, `--only unit`, M55.5; 39 for `settings/tripValidation.ts`, `--only settings`, M56.5 and M57.5; 36 for `comparison/DealsList.tsx`, `--only deals`, M57.4 and M59.3; 63 for `shopping-list/ListCard.tsx` and `ImportPreview.tsx`, `--only web`, M58.4 and M59.3; 60 for `shopping-list/ListItemRow.tsx`, `--only row`, M60.4 and M60.6), about 70 minutes in all (the `web` group alone about 30, `row` about 15). Run it in the background when a tool has a time limit. `--unit-cmd true --web-cmd true` is a dry run. Uses `mutation-runner.mjs`; no database. |
| `npx tsx tests/manual/plan-preview.ts` | After `npm run build`: writes `logs/manual/plan-preview.html`, the plan view's finished components (six route maps, the summary cards, the "By number of stores" table, whose buttons work on the page, and the per-store cards) rendered with the app's built Tailwind CSS on the test data of `src/components/optimization/__tests__/planData.ts` (real optimisations of the golden basket, made-up stores), with what to expect for each scenario. For the look, which jsdom cannot show (M51.4). Grows with client iteration 2. |
| `npx tsx tests/manual/map-stress.ts` | After `npm run build`: writes `logs/manual/map-stress.html`, ten route maps for the hard cases (long and wide names at the left, centre and right; two stops at exactly the same coordinates; home and every stop at one point; eight stores in one building, as stops and as other stores; the town and a store 300 km away, three ways; 300 km east-west; a store listed twice). Measured by `logs/tests/ui/map-stress-check.cjs` in Chromium (M54). |
| `npx tsx tests/manual/export-csv.ts --sample` / `curl ... /comparison \| npx tsx tests/manual/export-csv.ts -` | What "Export CSV" produces for the test data or for a real comparison answer: the file name, every record with CR and LF shown as `␍` `␊`, the field count of each record after an RFC 4180 round trip, and the file itself (BOM + text) in `logs/manual/` (M44.2, M44.3). |
| `npx tsx tests/manual/csv-download-page.ts` | Writes `logs/manual/csv-download.html`: a page whose button runs the real `downloadCsv` (bundled with esbuild) on the test data, with what to check in the downloaded file. For the browser side that jsdom cannot show (M44.4). |
| `npx tsx tests/manual/comparison-preview.ts` | After `npm run build`: writes `logs/manual/comparison-preview.html`, the finished comparison components (summary cards, price matrix with its legend, store cards) rendered with the app's built Tailwind CSS on the test data, with what to expect for each scenario, plus the golden basket. For the look, which jsdom cannot show (M45.4, M46.4). |
| `npx tsx tests/manual/parse-line.ts "<line>" ...` | Prints a markdown table of what each line parses to. Reads stdin when no line is given; `--json` prints raw objects instead. |
| `npx tsx tests/manual/match.ts "<typed name>" ...` | For each typed name: its `normalizeName` form, the product `matchProduct` picks, and every other product sharing a word with it, with scores. Defaults to the test catalog `tests/fixtures/catalog.ts`; `--catalog data/products.csv` uses the seeded one, and `--threshold n` changes the threshold. |
| `npx tsx tests/manual/compare-golden.ts` | Runs `compareBasket` on the golden basket (16 products at 8 chains, from `tests/fixtures/spreadsheet.ts`), prints the matrix laid out like the reference spreadsheet, and checks every number of `GOLDEN_EXPECTED`. Exits 1 on a mismatch. |
| `npx tsx tests/manual/compare-edge.ts [scenario]` | Runs `compareBasket` on the edge-case scenarios of `tests/fixtures/comparisonScenarios.ts` and prints rows, store totals and summary as returned (unrounded). |
| `npx tsx tests/manual/route-fixture.ts [--one-way] [--walking] [--all8]` | Runs `planRoute` on the 5-stop fixture of `tests/fixtures/route.ts` (or all 8 stores with `--all8`), prints the route leg by leg, then ranks every possible visiting order by brute force and marks the planner's choice and the input order. Exits 1 if the planner's route is not the shortest. |
| `npx tsx tests/manual/route-heuristic.ts [--one-way]` | Runs `planRoute` on the 12-stop fixture (8 real + 4 fictional stores), prints the route with driving and walking minutes side by side, checks that it is a valid permutation, no longer than plain nearest neighbour, has no helpful 2-opt reversal left, and compares it with the true optimum (Held-Karp); then prints the empty-input case. Exits 1 if a check fails. |
| `npx tsx tests/manual/route-checklist.ts` | Prints OK/FAIL with evidence for each `planRoute` acceptance point (return leg, one way 0, durations, tie rule, permutation, empty input, rounding), for the exact search and the heuristic. Exits 1 if a check fails. |
| `npx tsx tests/manual/deals-cases.ts [scenario]` | Runs `detectDeals` on the scenarios of `tests/fixtures/dealScenarios.ts` (threshold exactly met, just missed, single snapshot, three snapshots, same date, mixed sort) and prints the input points, the deals found and whether they equal the hand-worked result. Exits 1 on a mismatch. |
| `npx tsx tests/manual/optimize-golden.ts [maxStores...]` | Runs `optimizePurchase` on the golden basket with free travel; prints the best plan for each `maxStores` (default 1, 2, 3, 8): stores, what each buys, items and grand total; the best plan for each exact store count; and checks the acceptance numbers 134.61 / 115.56. Exits 1 on a mismatch. |
| `npx tsx tests/manual/optimize-travel.ts [--home lat,lng] [--rate r] [--max n] [--walking]` | Golden basket at the real store locations with travel (default home 29.2,-81.05, 0.35 per km, maxStores 3): the best plan per number of stores with items, distance, travel cost and grand total, the winner and why, and the free-travel winners costed with travel. |
| `npx tsx tests/manual/optimize-ranking.ts` | Small scenarios listing every candidate plan in ranking order, with the reason each one ranks below the one above; checks `bestPlan` and `cheapestSingleStore`. Exits 1 on a mismatch. |
| `npx tsx tests/manual/optimize-timing.ts` | Times `optimizePurchase` for 8 stores, 16 lines, maxStores 8 and a home (golden basket, and a worst case where all 255 subsets need their own route): first call, then min / median / max of 50 calls. Exits 1 over 2 s. |
| `npx tsx tests/manual/optimize-edges.ts` | Runs the caller edge cases (no stores, no lines, unpriced items, maxStores below 1 or above the store count) without and with a home, prints each result. Exits 1 if any throws. |
| `npx tsx tests/manual/optimize-bruteforce.ts` | `optimizePurchase` next to an independent brute force on a small instance (5 stores, 8 items) for maxStores -2..9, without and with a home; says whether every field agrees. Exits 1 on a disagreement. |
| `npx tsx tests/manual/optimize-large.ts [--self] [corpus] [--no-times]` | The equality harness (M61, M62): `optimizePurchaseLarge` against the exhaustive `optimizePurchase` on a corpus of seeded city instances (`small`, the default: 118; `mid`, `heuristic`, `sixteen`, `edge`, `all`; without a home: `nohome` (400), `nohome-large` (15), `nohome-all` (891)), one table row per instance with the reference answer and `yes`/`**NO**`, then `EQUALITY: n of n instances equal`. `--self` puts the exhaustive optimiser on both sides (proves the harness). `--wrong` runs the 14 deliberately wrong optimisers and shows where each is caught. `--city <seed> <stores> <lines> [--no-home] [--rate r] [--max k] [--walking] [--variation v] [--stockout p] [--check]` shows one city's plans, the block that ran (`search: storeSelection` or `withTravel`) and its work counts, and with `--check` compares with the exhaustive optimiser. `--no-times` leaves out timings and work counts so the output can be diffed. Exit 1 on a difference. |
| `npx tsx tests/manual/optimize-large-timing.ts [--exhaustive \| --exhaustive24]` | The README timing targets (M61.5): three 24-store instances with and without a home, one 20-store instance; since step 2 (M62.4) also three 40-store, 150-line cities without a home, and, without a target, 24-store cities where every branch prices differently; the median of 3 runs after a warm-up, the work counts, and with `--exhaustive` (20 stores, about 10 s more) or `--exhaustive24` (also the six 24-store ones, 1 to 3 minutes each) the exhaustive optimiser's time and the equality check. Exit 1 when a target is missed or an answer differs. |
| `node tests/manual/optimizerLarge-mutations.mjs [--only unit\|ties]` | The deliberate-bug check of `optimizePurchaseLarge`, its bounds, the store-selection block and the shared rules (M61.6, M62.5, M63.6, M64.5): 40 bugs; the 29 of group `unit` must make one of the five milestone suites fail, the 11 of group `ties` must make `optimizerTies.test.ts` fail on its own. About 50 minutes (the `ties` group alone about 1 minute), no database; run it in the background. |
| `npx tsx tests/manual/optimize-ties.ts` | The tie cases built on purpose (M64.2): per case the block that ran, the winner, the witness with the same figures, what decided, the winner with the stores reversed, and the comparison with the exhaustive optimiser. Deterministic: diff it with `tests/manual/optimize-ties.expected.md`. Exit 1 if a case is not as built. |
| `npx tsx tests/manual/tour-bound.ts` | The travelling-salesman lower bounds on the 12-store case (M63): the 1-tree edge by edge, the Held-Karp ascent iteration by iteration, the exact shortest round trip and planRoute; then every subset, every pair of a subset inside a larger one, and random penalties. Deterministic: diff it with `tests/manual/tour-bound.expected.md`. Exit 1 if a check fails. |
| `npx tsx tests/manual/feed.ts [--summary \| --raw [--sku <code>]...] [--provider <id>] <file.csv\|->...` | Runs a price feed adapter on feed files and prints the rows it returns (sku, price, regularPrice, onSale), the number skipped and **which lines** were skipped. The provider comes from the chain folder (`data/mock-api/<chain>/`) or `--provider`; `-` reads stdin. `--summary` prints one line per file. `--raw` prints **each raw line next to what the adapter returns** for it (or `skipped`); `--sku` (repeatable) keeps only those SKUs. The adapter comes from `getProvider`, so an unknown `--provider` prints its `Unknown price provider ...` error and exits 1. Each file is parsed with the process logger, so the run writes real execution logs (stderr and `logs/app/`; `LOG_CONSOLE=false` quiets stderr). The skipped lines (with their reasons) and the `--raw` view come from the records the adapter logged. |
| `npx tsx tests/manual/fetch-feed.ts [--data-dir <dir>] [--provider <id>] (--all \| <chain>...)` | Calls `fetchChainFeed` (the mocked supermarket API) for chains and prints, per snapshot, the date, rows, rows on sale, rows skipped and how many of the 16 golden SKUs it contains. The provider comes from `data/stores.csv` unless `--provider` is given. A rejected chain id prints the error and exits 1. Writes execution logs like the server. |
| `npx tsx tests/manual/sync-run.ts [--reset] [--syncs <n>] [--data-dir <dir>]` | Against `TEST_DATABASE_URL`: migrates, runs `seedCatalog`, runs `syncPrices` (n times), then prints what `syncPrices` returned, the `sync_runs` table, the row counts and `price_history` per chain. `--reset` empties the database first and is refused unless its name contains `test` (D-90). Writes execution logs. Exits 1 if a chain's run is `error`. |
| `npx tsx tests/manual/scheduler-run.ts [--minutes <n>] [--seconds <n>] [--fail-callback]` | Against `TEST_DATABASE_URL` (catalog already seeded): starts `startPriceSyncScheduler` with the interval, prints one line per completed sync from the after-sync callback, stops after the given seconds (waiting for a sync in progress), then prints how many `sync_runs` were added and whether any overlap. The scheduler's records (ticks, skips, failures) go to stderr and `logs/app/`. |
| `npx tsx tests/manual/golden-db.ts [--test]` | Reads `current_prices` (from `DATABASE_URL`, or `TEST_DATABASE_URL` with `--test`) for GS-001..GS-016 at the 8 chains and compares every cell of the 16 x 8 matrix, and the store totals, with `tests/fixtures/spreadsheet.ts`. Prints the matrix with a mark per cell (`*` = on sale); exits 1 on any difference. |
| `npx tsx tests/manual/api-skeleton.ts [--port <n>] [--db-down]` | Serves `createApp(pool)` on `127.0.0.1` (port `PORT`, default 3001) against `DATABASE_URL`, for trying the API with `curl` until `server/src/index.ts` exists. It does not migrate or seed (run `npm run db:reset` first for the demo users). It prints every route and whether it needs a token, then a start line; wait for that line, since the first start takes a few seconds. Tokens are signed with `JWT_SECRET`. `--db-down` points the pool at a port where nothing listens, so you can see the 500 path. Logs at debug (one `request_completed` line per request) on stderr and in `logs/app/`; `LOG_CONSOLE=false` silences stderr, `LOG_DIR=` (empty) the file. Without `JWT_SECRET` it logs the `jwt_secret_default` warning at start (D-122). Ctrl+C stops it. |
| `npx tsx tests/manual/auth-token.ts decode <token>` / `make <kind> <userId>` | `decode` prints a login token's header and payload, issue and expiry times, lifetime, and what the server's check says with `JWT_SECRET`. `make` prints a token of one kind for a user id: `valid`, `expired`, `other-secret`, `alg-none`, `hs512`, `no-exp`, `bad-sub`, `tampered`. Use the same `JWT_SECRET` as the server. |
| `curl -s -w ' %{http_code}' ... \| node tests/manual/summarize.mjs` | Prints one readable line for an API answer (with the status `curl` appends): an item (`milk \| 1 gal \| Dairy \| product yes \| note null \| completed false  201`), a list (name, items, shared, `updatedAt`), an array of lists, an error, or `(no body)  204`. |
| `npx tsx tests/manual/parse-list.ts <file>...` | Parses whole files: `.txt` with `parseListText`, `.csv`/`.tsv` with `parseListCsv`; one table per file. `--text` or `--csv` reads stdin instead (for example `pbpaste \| npx tsx tests/manual/parse-list.ts --text`). |
| `curl -s -w ' %{http_code}' ... /comparison \| node tests/manual/comparison-view.mjs` | Prints a `GET /api/lists/:id/comparison` answer laid out like the reference spreadsheet: one row per item (line totals per store, then average, high, low, savings, %), the total cost row, missing items, vs optimal and vs cheapest ($ and %), the cheapest store, the unrounded average and the unpriced items. An error body is printed as it is (M32). |
| `curl -s -w ' %{http_code}' ... /optimization \| node tests/manual/plan-view.mjs` | Prints a `GET /api/lists/:id/optimization` answer in a few lines: the stores considered, the options used, the best plan (stores in visiting order, items + travel = grand total, km and minutes), what each store buys with the unit flag of D-175, the cheapest single store, the savings, the best plan for each number of stores, and the unpriced items (M33). |
| `curl -s -w ' %{http_code}' -X POST ... /routes/optimize \| node tests/manual/route-view.mjs` | Prints a `POST /api/routes/optimize` answer (a `RoutePlan`) in three lines: status, mode, round trip or one way, origin; the stops by store name with each leg's km and minutes, and the way back; the total distance and time (M34). |
| `curl -s -w ' %{http_code}' ... \| node tests/manual/answer-line.mjs <who> <METHOD> <path> [body]` | One line per request for walkthroughs: who, method, path and body (as given), the status, and the answer summarised by its shape (an error, lists, a list with its item count and whether it is shared, an item, an import, a comparison or plan, a household with its members). An empty body (204) prints `(no body)` (M37). |
| `DATABASE_URL=... npx tsx tests/manual/notify-run.ts [--summary]` | Runs `generateDealNotifications` against `DATABASE_URL` (nothing in the API calls it yet, D-214), prints the number it returned, then each user's notifications (title and body, biggest drop first). With `--summary`, only the number per user. Run it twice: the second run prints `returned 0` (M38). |
| `curl -s ... /comparison \| npx tsx tests/manual/golden-check.ts` | Checks a comparison of "Weekly basics" against the reference spreadsheet (`tests/fixtures/spreadsheet.ts`), figure by figure: each store's total, vs optimal and vs cheapest ($ and %), the average, high, optimal, savings and %, the cheapest store, and all 128 cells. One line per figure, `OK` or `MISMATCH`, then `ALL FIGURES MATCH the spreadsheet`; exit 1 on a mismatch (M40). |
| `node tests/manual/<area>-mutations.mjs [--only unit\|api]` | The deliberate-bug checks of the preferences and comparison rounds: each plants one bug at a time in the code, runs the tests that must notice it, restores the file, and prints `caught` or `SURVIVED`. A mutant that does not parse, or whose pattern is no longer in the code, fails the run. `comparison-mutations.mjs`, `optimization-mutations.mjs`, `routePlans-mutations.mjs`, `catalog-mutations.mjs`, `households-mutations.mjs`, `sharing-mutations.mjs`, `deals-mutations.mjs`, `notifications-mutations.mjs`, `server-mutations.mjs` and (since iteration 18) `preferences-mutations.mjs` use the shared `tests/manual/mutation-runner.mjs`; Since iteration 18 the runner awaits the tests in their own process group, and Ctrl+C or SIGTERM kills them and restores the file. They rewrite source files while they run: **do not start the API server or other tests on the test database meanwhile**. |

### 0.4 Execution logs

Since data-layer iteration 5 the server code writes execution logs (D-76). Two kinds of log are kept
and they are different things:

| | Test logs | Execution logs |
|---|---|---|
| Written by | `tests/run-logged.sh` | the application (`server/src/logger.ts`) |
| Where | `logs/tests/<timestamp>-<label>.log` | `logs/app/grocerysave-<UTC date>.log` and stderr |
| Content | a command's full output | one JSON record per event: `time`, `level`, `component`, `event`, `message`, context |
| Settings | | `LOG_LEVEL`, `LOG_DIR`, `LOG_CONSOLE` (`.env.example`) |

Reading the execution log without extra tools:

```bash
grep '"level":"warn"\|"level":"error"' logs/app/grocerysave-*.log          # problems only
grep '"event":"row_skipped"' logs/app/grocerysave-*.log                       # skipped feed lines
```

Tests never write execution logs (D-79): under Jest the logger is silent unless `LOG_LEVEL` is set.

What `info` shows (D-85): one record for every unit of work that **succeeds** (`feed_parsed` per
file, `feed_fetched` per chain, `sync_chain_ok` per chain, `sync_finished` per run,
`catalog_seeded`), each with counts and `durationMs`, besides every warning and error. `debug` adds
per-row detail (`row_parsed`) and `provider_resolved`.

```bash
grep '"level":"info"' logs/app/grocerysave-*.log | grep -o '"event":"[a-z_]*"' | sort | uniq -c   # successes by kind
```

### 0.5 Local Postgres (data layer, iteration 7)

The API tests (`npm run test:api`), `tests/manual/sync-run.ts` and, later, the server need Postgres
13+. This machine had the PostgreSQL 16 binaries but no server, so a private cluster was created
(D-92). It lives outside the repository, in `~/.local/gs-postgres`, listens on localhost only and
uses trust authentication, so its URLs carry no password:

```bash
export PGDATA=$HOME/.local/gs-postgres
# once: create the cluster and the two databases
initdb -D "$PGDATA" -U postgres --auth=trust -E UTF8 --locale=C.UTF-8
pg_ctl -D "$PGDATA" -l $HOME/.local/gs-postgres.log -o "-c listen_addresses=localhost -c port=5432 -c unix_socket_directories=/tmp" start
psql -h localhost -U postgres -c 'CREATE DATABASE grocerysave' -c 'CREATE DATABASE grocerysave_test'
# every session
export DATABASE_URL=postgres://postgres@localhost:5432/grocerysave
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
export JWT_SECRET=$(openssl rand -hex 32)          # required by the server (no built-in secret)
export DEMO_PASSWORD=$(openssl rand -hex 8)        # the demo users' password; echo "$DEMO_PASSWORD" to see it
# after a reboot: the start line above; to stop: pg_ctl -D "$PGDATA" stop
```

API iteration 1: this machine was a fresh one, so the cluster was created again with exactly these
commands (PostgreSQL 16.15). The same at the start of client iteration 2, followed by `npm run db:reset`
(`8 chains, 8 stores, 40 products, 1136 price rows, 8 sync runs, 2 users, 1 household(s), 2 lists (22
items)`).

Check: `DATABASE_URL=... TEST_DATABASE_URL=... bash vm-selftest.sh` ends with `ALL OK`. `npm run
test:api` **wipes** `TEST_DATABASE_URL`; the test helpers refuse a database whose name does not
contain `test` (D-90).

## 1. Automated checks (run these first)

```bash
bash tests/run-logged.sh typecheck npm run typecheck
bash tests/run-logged.sh lint      npm run lint
bash tests/run-logged.sh unit      npm run test:unit
```

Expected as of M21 (data layer, iteration 8): typecheck and lint exit 0 with no output;
`test:unit` passes **19 suites, 1207 tests** (`money.test.ts` 59, `parseList.test.ts` 259,
`matching.test.ts` 102, `comparison.test.ts` 110, `route.test.ts` 68, `deals.test.ts` 47,
`optimizer.test.ts` 116,
`server/src/services/__tests__/catalogMatch.test.ts` 15,
`server/src/providers/__tests__/standard.test.ts` 119, `cents.test.ts` 72, `flyer.test.ts` 67,
`index.test.ts` 39, `parse.test.ts` 7, `logging.test.ts` 25, `fetchChainFeed.test.ts` 44,
`server/src/__tests__/logger.test.ts` 14, `server/src/__tests__/errors.test.ts` 15,
`server/src/jobs/__tests__/planPriceRows.test.ts` 7, `server/src/jobs/__tests__/scheduler.test.ts` 22).

With Postgres running (0.5):

```bash
bash tests/run-logged.sh api npm run test:api
```

Expected: **5 suites, 60 tests** (`server/tests/syncPrices.test.ts` 17, `seedCatalog.test.ts` 10,
`scheduler.test.ts` 4, `seed.test.ts` 18, `cli.test.ts` 11), in about 30 s. It empties
`TEST_DATABASE_URL` first.

**After API iteration 1** (verified in API iteration 2): `test:unit` **21 suites, 1267 tests** (adds
`server/src/middleware/__tests__/errorHandler.test.ts` 48 and `asyncHandler.test.ts` 12);
`test:api` **7 suites, 124 tests** (adds `server/tests/app.test.ts` 37 and `errorHandling.test.ts` 27).

**After API iteration 2**: `test:unit` **24 suites, 1318 tests** (adds
`server/src/services/__tests__/passwords.test.ts` 17, `tokens.test.ts` 17,
`server/src/routes/__tests__/define.test.ts` 17); `test:api` **8 suites, 205 tests** (adds
`server/tests/auth.test.ts` 81), in about 40 s. See M24.1.

**After API iteration 3**: `test:unit` **25 suites, 1324 tests** (adds
`server/src/services/__tests__/lists.test.ts` 6); `test:api` **9 suites, 256 tests** (adds
`server/tests/lists.test.ts` 50; `app.test.ts` is now 38), in about 60 s. See M25.1.

**After API iteration 4**: `test:unit` **26 suites, 1336 tests** (adds
`server/src/services/__tests__/items.test.ts` 12); `test:api` **10 suites, 333 tests** (adds
`server/tests/items.test.ts` 75; `lists.test.ts` is now 52), in about 75 s. See M26.1.

**After API iteration 5**: `test:unit` **26 suites, 1337 tests** (`items.test.ts` now 13);
`test:web` **1 suite, 5 tests** (the first web test:
`src/components/shopping-list/__tests__/AddItemForm.test.tsx`); `test:api` **11 suites, 389 tests**
(adds `server/tests/import.test.ts` 55; `items.test.ts` is now 76), in about 90 s. See M27.1.

**After API iteration 6**: `test:unit` **28 suites, 1367 tests** (adds
`src/utils/__tests__/parseListDetailed.test.ts` 28 and `server/src/__tests__/sqlAudit.test.ts` 1;
`server/src/services/__tests__/items.test.ts` is now 14); `test:web` **1 suite, 5 tests**;
`test:api` **12 suites, 402 tests** (adds `server/tests/security.test.ts` 1; `app.test.ts` is now 48,
`auth.test.ts` 82, `import.test.ts` 56). See M28.5.

**After API iteration 7** (current): `test:unit` **30 suites, 1399 tests** (adds
`src/utils/__tests__/parseListSigns.test.ts` 11 and `server/src/middleware/__tests__/validate.test.ts`
21); `test:web` **1 suite, 5 tests**; `test:api` **13 suites, 479 tests** (adds
`server/tests/extremes.test.ts` 77), in about 90 s. See M29.1.

**After API iteration 9** (predicted, not run yet: no `node_modules`, D-167): `test:unit` **31 suites,
1498 tests** (adds `server/src/routes/__tests__/preferences.test.ts` 99); `test:web` **1 suite, 5
tests**; `test:api` **14 suites, 612 tests** (adds `server/tests/preferences.test.ts` 133;
`auth.test.ts` keeps 82 tests, but its route walk now also covers `GET` and `PUT /api/preferences`).
See M31.1. **Verified in API iteration 10**: exactly these counts, on the first run.

**After API iteration 10**: `test:unit` **32 suites, 1511 tests** (adds
`server/src/services/__tests__/comparison.test.ts` 13); `test:web` **1 suite, 5 tests**; `test:api`
**15 suites, 647 tests** (adds `server/tests/comparison.test.ts` 35), in about 70 s. See M32.1.

**After API iteration 11**: `test:unit` **34 suites, 1565 tests** (adds
`server/src/services/__tests__/basket.test.ts` 8 and `optimization.test.ts` 49; the unit
`comparison.test.ts` is now 10); `test:web` **1 suite, 5 tests**; `test:api` **16 suites, 695 tests**
(adds `server/tests/optimization.test.ts` 47; `comparison.test.ts` is now 36), in about 75 s. See M33.1.

**After API iteration 12**: `test:unit` **35 suites, 1612 tests** (adds
`server/src/routes/__tests__/routePlans.test.ts` 47); `test:web` **1 suite, 5 tests**; `test:api`
**17 suites, 739 tests** (adds `server/tests/routePlans.test.ts` 44), in about 80 s. See M34.1.

**After API iteration 13**: `test:unit` **36 suites, 1631 tests** (adds
`server/src/routes/__tests__/catalog.test.ts` 19); `test:web` **1 suite, 5 tests**; `test:api`
**18 suites, 766 tests** (adds `server/tests/catalog.test.ts` 27), in about 80 s. See M35.1.

**After API iteration 14**: `test:unit` **37 suites, 1640 tests** (adds
`server/src/services/__tests__/households.test.ts` 9); `test:web` **1 suite, 5 tests**; `test:api`
**19 suites, 815 tests** (adds `server/tests/households.test.ts` 49), in about 80 to 250 s (this
machine's speed varies). See M36.1.

**After API iteration 15**: `test:unit` **37 suites, 1640 tests** (the visibility unit test now
checks the household branch); `test:web` **1 suite, 5 tests**; `test:api` **20 suites, 875 tests**
(adds `server/tests/sharing.test.ts` 60). See M37.1.

**After API iteration 16**: `test:unit` **38 suites, 1651 tests** (adds
`server/src/services/__tests__/notifications.test.ts` 11); `test:web` **1 suite, 5 tests**; `test:api`
**21 suites, 893 tests** (adds `server/tests/deals.test.ts` 18). See M38.1.

**After API iteration 17**: `test:unit` **38 suites, 1659 tests** (`notifications.test.ts` is now
19); `test:web` **1 suite, 5 tests**; `test:api` **22 suites, 910 tests** (adds
`server/tests/notifications.test.ts` 17). See M39.1.

**After API iteration 18** (final; unchanged in iteration 19): `test:unit` **39 suites, 1663 tests** (adds
`server/src/jobs/__tests__/sharedSync.test.ts` 4); `test:web` **1 suite, 5 tests**; `test:api` **23
suites, 921 tests** (adds `server/tests/server.test.ts` 11, which starts the real server process). See
M40.1. (`route.test.ts` has a timing test that failed once under load, 2348 ms for a 2 s budget; see
DECISIONS, end of iteration 18.)

**After client iteration 1, step 1** (`format.ts`): `test:unit` **40 suites, 1734 tests** (adds
`src/components/comparison/__tests__/format.test.ts` 71); `test:web` **1 suite, 5 tests**;
`test:api` not rerun (client-only change, nothing under `server/` touched): still **23 suites, 921
tests** as of M41. See M42.1.

**After client iteration 1, step 2**: `test:unit` **41 suites, 1767 tests** (adds
`src/components/comparison/__tests__/heatColor.test.ts` 33); `test:web` **1 suite, 5 tests**;
`test:api` not rerun (as above). Typecheck and lint exit 0. See M43.1.

**After client iteration 1, step 3**: `test:unit` **42 suites, 1811 tests** (adds
`src/components/comparison/__tests__/exportCsv.test.ts` 44); `test:web` **2 suites, 14 tests** (adds
`src/components/comparison/__tests__/downloadCsv.test.tsx` 9); `test:api` not rerun (as above).
Typecheck and lint exit 0; the test files type-check too (M44.1, D-238). See M44.1.

**After client iteration 1, step 4**: `test:unit` **42 suites, 1813 tests** (`exportCsv.test.ts`
is now 46: two tests for D-234); `test:web` **4 suites, 47 tests** (adds
`src/components/comparison/__tests__/SummaryCards.test.tsx` 16 and `StoreCard.test.tsx` 17); `test:api`
not rerun (client-only change). Typecheck, lint and the test-file type check (M44.1) exit 0. See M45.1.

**After client iteration 1, step 5**: `test:unit` **42 suites, 1813 tests** (unchanged);
`test:web` **5 suites, 83 tests** (adds `src/components/comparison/__tests__/ComparisonTable.test.tsx`
33; `SummaryCards.test.tsx` is now 19, three tests for D-241); `test:api` not rerun (client-only
change). Typecheck, lint and the test-file type check (M44.1) exit 0. See M46.1.

**After client iteration 1, step 6**: `test:unit` **42 suites, 1813 tests** (unchanged);
`test:web` **5 suites, 101 tests** (`ComparisonTable.test.tsx` is now 51: 18 new for the mouse, the
keyboard and accessibility); `test:api` not rerun (client-only change). Typecheck, lint and the
test-file type check (M44.1) exit 0. See M47.1.

**End of client iteration 1**: `test:unit` **42 suites, 1813 tests**; `test:web` **5 suites, 102
tests** (`ComparisonTable.test.tsx` is now 52: one for D-244); `test:api` not rerun in this iteration
(client-only; still **23 suites, 921 tests** as of M41). Typecheck, lint, build and the test-file type
check exit 0. See M48.

**Start of client iteration 2** (fresh machine: 0.1 repair, 0.5 cluster, `npm run db:reset`, empty test
database): `npm test` **70 suites, 2836 tests** (unit 42 / 1813, web 5 / 102, API 23 / 921), 230 s, no
warnings (`logs/tests/20261203T030104Z-baseline-test.log`). This is the full run the end of client
iteration 1 had not done.

**After client iteration 2, step 1** (`createProjection`): `test:unit` **43 suites, 1857 tests**
(adds `src/components/optimization/__tests__/mapProjection.test.ts` 44); `test:web` unchanged (5 suites,
102 tests); `test:api` not rerun (client-only change). Typecheck, lint and the test-file type check
(M44.1, with `src/components/optimization/__tests__/*.ts`) exit 0. The first `test:unit` run of this step
failed only on the known timing test (`route.test.ts`, "500 stops", 2160 ms for 2000, with the machine
loaded); alone it took 898 ms and the whole project then passed. See M49.1.

**After client iteration 2, step 2** (`scaleBarKm`, `formatScale`, `planKey`): `test:unit` **44 suites,
1948 tests** (`mapProjection.test.ts` is now 113; adds `src/components/optimization/__tests__/planKey.test.ts`
22); `test:web` **5 suites, 102 tests** (unchanged); `test:api` not rerun (client-only change). Typecheck,
lint and the test-file type check exit 0. The timing test of `route.test.ts` failed again in the parallel
`test:unit` (2223 ms for 2000), with nothing else running: on this machine it fails in about two parallel
runs out of three. In band (`npx jest --selectProjects unit --runInBand`, how `npm test` runs) everything
passed (`logs/tests/20261203T125630Z-unit-after-step2-inband.log`). See M50.1.

**After client iteration 2, step 3** (`PlanStoreCard`, `StoreCountTable`): `test:unit` **45 suites,
1960 tests** (adds `src/components/optimization/__tests__/labels.test.ts` 12); `test:web` **7 suites, 148
tests** (adds `PlanStoreCard.test.tsx` 14 and `StoreCountTable.test.tsx` 32); `test:api` not rerun
(client-only change). Typecheck, lint and the test-file type check (M44.1's command, now also with
`src/components/optimization/__tests__/*.tsx`) exit 0. See M51.1.

**After client iteration 2, step 4** (`PlanSummary`, and the layout fixes of D-253): `test:unit` **45
suites, 1960 tests** (unchanged); `test:web` **8 suites, 174 tests** (adds `PlanSummary.test.tsx` 26); `test:api`
not rerun (client-only change). Typecheck, lint, build and the test-file type check exit 0. See M52.1.

**After client iteration 2, step 5** (`RouteMap`, D-255; the plan view complete): `test:unit` **45 suites,
1975 tests** (`labels.test.ts` is now 27: `mapLabel`); `test:web` **9 suites, 225 tests** (adds
`RouteMap.test.tsx` 48; `PlanSummary.test.tsx` is now 29); `test:api` not rerun (client-only change). Typecheck,
lint, build and the test-file type check exit 0. See M53.1.

**After client iteration 2, step 6** (the license; map labels, D-257, current): `test:unit` **45 suites, 1983 tests**
(`labels.test.ts` is now 35: `labelWidth`); `test:web` **9 suites, 236 tests** (`RouteMap.test.tsx` is now 59);
`test:api` not rerun (client-only change). Typecheck, lint, build and the test-file type check exit 0. See M54.1.

**Start of client iteration 3 and step 1** (`shopping-list/format.ts`; fresh machine: 0.1 repair, 0.5 cluster,
`npm run db:reset`, empty test database): `npm test` **78 suites, 3219 tests**, 454 s, no warnings
(`logs/tests/20261203T210815Z-full-test.log`). That is the end of client iteration 2 (unit 45 / 1983, web 9 / 236,
API 23 / 921: 77 suites, 3140 tests) plus `src/components/shopping-list/__tests__/format.test.ts` (unit, 79).
The run started after the new test file existed, so it is the iteration-2 baseline and step 1 together; nothing
else had changed (`git status`: `format.ts`, its test, `try.ts`, the new mutation script, the docs). An earlier
start of the same run was killed by a tool restart halfway, with every suite passing until then. Typecheck,
lint, build and the test-file type check (M55.1) exit 0. See M55.1.

**After client iteration 3, step 2** (`settings/tripValidation.ts`): `test:unit` **47 suites, 2160 tests** (adds
`src/components/settings/__tests__/tripValidation.test.ts` 98; `format.test.ts` still 79, with one more value
checked in its child processes, D-265); `test:web` **9 suites, 236 tests** (unchanged); `test:api` not rerun
(client-only change). Typecheck, lint, build and the test-file type check (M56.1) exit 0. See M56.1.

**After client iteration 3, step 3** (`comparison/DealsList.tsx`; the travel cost limit, D-268): `test:unit` **47 suites,
2170 tests** (`tripValidation.test.ts` is now 108: ten for the limit); `test:web` **10 suites, 271 tests** (adds
`src/components/comparison/__tests__/DealsList.test.tsx` 35); `test:api` not rerun (client-only change). Typecheck,
lint, build and the test-file type check (M57.1) exit 0. See M57.1.

**After client iteration 3, step 4** (`shopping-list/ListCard.tsx`): `test:unit` **47 suites, 2170 tests** (unchanged);
`test:web` **11 suites, 321 tests** (adds `src/components/shopping-list/__tests__/ListCard.test.tsx` 50); `test:api` not
rerun (client-only change). Typecheck, lint, build and the test-file type check (M58.1) exit 0. See M58.1.

**After client iteration 3, step 5** (`shopping-list/ImportPreview.tsx`; the deals table on a phone, D-275): `test:unit`
**47 suites, 2170 tests** (unchanged); `test:web` **12 suites, 362 tests** (adds
`src/components/shopping-list/__tests__/ImportPreview.test.tsx` 38; `DealsList.test.tsx` is now 38: three for the
phone hint); `test:api` not rerun (client-only change). Typecheck, lint, build and the test-file type check (M59.1)
exit 0. See M59.1.

**After client iteration 3, step 6** (`shopping-list/ListItemRow.tsx`; the six 7.3 stubs built): `test:unit` **47 suites,
2170 tests** (unchanged); `test:web` **13 suites, 440 tests** (adds
`src/components/shopping-list/__tests__/ListItemRow.test.tsx` 78). Typecheck, lint, build and the test-file type check
(M60.1) exit 0. The full `npm test` from an empty test database: see M60.5.

**End of client iteration 3** (after D-279, the row's quantity limit): `npm test` from an empty test database **83 suites,
3539 tests** (unit 47 / 2170, web 13 / 448: `ListItemRow.test.tsx` is now 86; API 23 / 921), no warning line
(`logs/tests/20261204T204531Z-final-test.log`). Typecheck, lint, build and the test-file type check exit 0. The
deliberate-bug check: 236 bugs, all caught (M60.6).

```bash
bash tests/run-logged.sh web npm run test:web
```
The whole run takes about 10-20 s and writes no execution logs (D-79).

## M1. Money (`src/utils/money.ts`)

Spec: TECH_SPEC section 5.1. Money is computed in integer cents; rounding is half away from zero,
with no binary drift.

Run this, then compare each line with the *Expected* column:

```bash
npx tsx tests/manual/try.ts \
  "roundCents(1.005)" "roundCents(2.675)" "roundCents(-1.005)" "roundTo(2.675)" "toCents(-2.675)" \
  "0.1 + 0.2" "sumMoney([0.1, 0.2])" "sumMoney(Array(10).fill(0.1))" \
  "toCents(NaN)" "roundCents(Infinity)" "sumMoney([1.5, NaN, 2.25])" \
  "roundCents(-0.004)" "toCents(-0)" "formatMoney(-0.004)" "formatPct(-0.001)" \
  "formatMoney(1234.5)" "formatMoney(-1)" "formatMoney(-1.005)" "formatMoney(NaN)" "formatMoney(5, 'EUR')" \
  "formatPct(19.801516)" "formatPct(1234.5)" "formatPct(-2.675)" "formatPct(33.333, 1)" "formatPct(2.5, 0)"
```

| # | Expression | Expected | What it proves |
|---|---|---|---|
| 1 | `roundCents(1.005)` | `1.01` | half cent rounds up, although 1.005 is stored as 1.00499999... |
| 2 | `roundCents(2.675)` | `2.68` | same (`(2.675).toFixed(2)` gives 2.67) |
| 3 | `roundCents(-1.005)` | `-1.01` | half away from zero for negatives (not towards +infinity) |
| 4 | `roundTo(2.675)` | `2.68` | the generic rounder defaults to 2 digits |
| 5 | `toCents(-2.675)` | `-268` | integer cents |
| 6 | `0.1 + 0.2` | `0.30000000000000004` | the float problem being avoided |
| 7 | `sumMoney([0.1, 0.2])` | `0.3` | exact sum in cents |
| 8 | `sumMoney(Array(10).fill(0.1))` | `1` | no drift over many additions |
| 9 | `toCents(NaN)` | `0` | non-finite input is 0 |
| 10 | `roundCents(Infinity)` | `0` | same |
| 11 | `sumMoney([1.5, NaN, 2.25])` | `3.75` | a bad value cannot poison a sum |
| 12 | `roundCents(-0.004)` | `0` | never `-0` |
| 13 | `toCents(-0)` | `0` | never `-0` |
| 14 | `formatMoney(-0.004)` | `"$0.00"` | never `"-$0.00"` |
| 15 | `formatPct(-0.001)` | `"0.00%"` | never `"-0.00%"` |
| 16 | `formatMoney(1234.5)` | `"$1,234.50"` | thousands separator, two decimals |
| 17 | `formatMoney(-1)` | `"-$1.00"` | minus before the symbol |
| 18 | `formatMoney(-1.005)` | `"-$1.01"` | formatting uses the same rounding |
| 19 | `formatMoney(NaN)` | `"$0.00"` | |
| 20 | `formatMoney(5, 'EUR')` | `"€5.00"` | currency argument |
| 21 | `formatPct(19.801516)` | `"19.80%"` | two decimals, padded |
| 22 | `formatPct(1234.5)` | `"1234.50%"` | **no** thousands separator in percentages |
| 23 | `formatPct(-2.675)` | `"-2.68%"` | drift-free, half away from zero |
| 24 | `formatPct(33.333, 1)` | `"33.3%"` | digits argument |
| 25 | `formatPct(2.5, 0)` | `"3%"` | |

Try your own values too. Any amount written with three decimals ending in 5 should round away from
zero.

**Decisions to be aware of** (not fixed by the spec):
- `roundTo`, `roundCents` and `fromCents` also map `NaN`/`Infinity` to 0 (the spec says so only for
  `toCents`).
- `fromCents` rounds a fractional cent count: `fromCents(1234.5)` is `12.35`.
- Values are reliable up to 15 significant digits (about $10 trillion at cent precision).

Not testable in the UI yet: the comparison pages that show money need the API.

## M2. Line parsing (`src/utils/parseList.ts`)

Spec: the doc comments in `src/utils/parseList.ts` and TECH_SPEC section 5.2. Covers
`normalizeUnit`, `parseQuantity` and `parseListLine`.

### M2.1 Regression check against the reviewed table

`tests/manual/parse-line-samples.txt` holds 49 sample lines, one per case, including a blank line.
`tests/manual/parse-line-samples.expected.md` is their reviewed output (also below). Regenerate the
table and diff it:

```bash
npx tsx tests/manual/parse-line.ts < tests/manual/parse-line-samples.txt \
  | diff tests/manual/parse-line-samples.expected.md - && echo "M2.1 OK: no differences"
```

Expected: `M2.1 OK: no differences`. A difference means the parser's behaviour changed. If the
change was intended, review the new table and update the `.expected.md` file.

| # | Input | name | quantity | unit | note | Shape |
|---|---|---|---|---|---|---|
| 1 | `milk` | milk | 1 | each | | plain name, defaults |
| 2 | `␠␠Greek␠␠␠Yogurt␠␠` | Greek Yogurt | 1 | each | | trimmed, inner spaces collapsed, casing kept |
| 3 | `2 milk` | milk | 2 | each | | leading quantity |
| 4 | `2x milk` | milk | 2 | each | | leading multiplier |
| 5 | `2 x milk` | milk | 2 | each | | |
| 6 | `2 × milk` | milk | 2 | each | | multiplication sign |
| 7 | `milk x2` | milk | 2 | each | | trailing multiplier |
| 8 | `milk x 2` | milk | 2 | each | | |
| 9 | `milk (2)` | milk | 2 | each | | bracketed quantity |
| 10 | `milk, 2` | milk | 2 | each | | trailing after a comma |
| 11 | `milk - 2` | milk | 2 | each | | trailing after a dash |
| 12 | `2 lbs chicken breast` | chicken breast | 2 | lb | | quantity + unit + name |
| 13 | `2 Lbs. Chicken Breast` | Chicken Breast | 2 | lb | | unit case and trailing dot |
| 14 | `1.5 kg rice` | rice | 1.5 | kg | | decimal point |
| 15 | `1,5 kg rice` | rice | 1.5 | kg | | decimal comma |
| 16 | `500g flour` | flour | 500 | g | | unit written against the number |
| 17 | `1/2 lb butter` | butter | 0.5 | lb | | fraction |
| 18 | `1 1/2 lb butter` | butter | 1.5 | lb | | mixed number |
| 19 | `1/3 kg cheese` | cheese | 0.333 | kg | | 3-decimal rounding |
| 20 | `- eggs` | eggs | 1 | each | | bullet |
| 21 | `* eggs` | eggs | 1 | each | | bullet |
| 22 | `1. eggs` | eggs | 1 | each | | numbered bullet (not a quantity) |
| 23 | `[ ] eggs` | eggs | 1 | each | | checkbox |
| 24 | `[x] eggs` | eggs | 1 | each | | ticked checkbox |
| 25 | `- [ ] 12 eggs` | eggs | 12 | each | | bullet + checkbox + quantity |
| 26 | `bread (whole wheat, sliced)` | bread | 1 | each | whole wheat, sliced | note in brackets |
| 27 | `2 lbs chicken breast (boneless)` | chicken breast | 2 | lb | boneless | quantity + unit + note |
| 28 | `milk (organic) x2` | milk | 2 | each | organic | note before a trailing quantity |
| 29 | `rice, 1,5 kg` | rice | 1.5 | kg | | trailing amount with unit and decimal comma |
| 30 | `salt, pepper, 2` | salt, pepper | 2 | each | | only the last comma separates |
| 31 | `2 cans of tomatoes` | tomatoes | 2 | can | | "of" after a unit dropped |
| 32 | `2 dozen eggs` | eggs | 2 | dozen | | |
| 33 | `3 bunch bananas` | bananas | 3 | bunch | | |
| 34 | `2 lb` | lb | 2 | each | | spec 5.2: a unit needs a name after it |
| 35 | `500g` | 500g | 1 | each | | glued form, no name after: kept as the name |
| 36 | *(empty line)* | *null* | | | | blank line |
| 37 | `# weekly shop` | *null* | | | | comment |
| 38 | `7up` | 7up | 1 | each | | digits glued to a non-unit stay in the name |
| 39 | `0 milk` | 0 milk | 1 | each | | a non-positive number stays in the name |
| 40 | `T-2 batteries` | T-2 batteries | 1 | each | | dash without spaces is not a separator |
| 41 | `milk (1.5 l)` | milk | 1.5 | l | | bracketed quantity with a unit |
| 42 | `– Butter` | Butter | 1 | each | | en dash bullet (Word/Notes autocorrect of `- `); fixed in M3 |
| 43 | `— Apples x3` | Apples | 3 | each | | em dash bullet + trailing quantity |
| 44 | `● Bananas` | Bananas | 1 | each | | symbol bullet |
| 45 | `✓ Rice` | Rice | 1 | each | | tick as a checkbox |
| 46 | `Milk` + zero-width space | Milk | 1 | each | | invisible characters removed; fixed in M3 |
| 47 | `1,000 g sugar` | sugar | 1000 | g | | thousands separator (D-15) |
| 48 | `0,500 kg flour` | flour | 0.5 | kg | | a leading 0 is a decimal comma (D-15) |
| 49 | `1,5000 g sugar` | sugar | 1.5 | g | | not 3 digits after the comma: decimal (D-15) |

### M2.2 Exploratory checks

Try your own lines:

```bash
npx tsx tests/manual/parse-line.ts "3 Kilos of potatoes" "eggs x 12 (free range)" "1. [x] 2 pk soda"
npx tsx tests/manual/try.ts "normalizeUnit('Litres')" "normalizeUnit('cup')" "parseQuantity('1 1/2')" "parseQuantity('0')"
```

Expected: `potatoes 3 kg`; `eggs 12 each`, note `free range`; `soda 2 pack`; then `"l"`, `null`,
`1.5`, `null`.

Things worth probing, with the current behaviour:

| Input | Result | Why |
|---|---|---|
| `2 milk (2)` | milk, 2, note `2` | a leading quantity wins; the bracket becomes the note |
| `2 milk x3` | `milk x3`, 2 | same: only one quantity per line |
| `milk (2 cups)` | milk, 1, note `2 cups` | `cup` is not a unit, so the bracket is a note |
| `2 cups flour` | `cups flour`, 2, each | unknown units stay in the name |
| `milk, 2 cups` | `milk, 2 cups`, 1 | a trailing amount must be fully understood, or it stays in the name |
| `1,000 g sugar` | sugar, 1000, g | a comma followed by exactly 3 digits separates thousands (D-15) |
| `1,5 kg rice` / `1,50 kg rice` | rice, 1.5, kg | any other comma is a decimal comma |
| `0,500 kg flour` | flour, 0.5, kg | a leading 0 never starts a thousands number: decimal comma (D-15) |
| `½ lb butter` | `½ lb butter`, 1 | Unicode fraction characters are not supported |
| `size #2 nails` | `size #2 nails` | only a `#` at the start makes a comment |
| `1.eggs` | `1.eggs` | a numbered bullet needs a space after the dot |

Units accepted by `normalizeUnit` (case-insensitive, trailing dot ignored):

| Unit | Spellings |
|---|---|
| each | each, ea, pc, pcs, piece, pieces, unit, units |
| lb | lb, lbs, pound, pounds |
| oz | oz, ozs, ounce, ounces |
| kg | kg, kgs, kilo, kilos, kilogram(s), kilogramme(s) |
| g | g, gr, grs, gram(s), gramme(s) |
| l | l, lt, ltr, ltrs, liter(s), litre(s) |
| ml | ml, mls, milliliter(s), millilitre(s) |
| gal | gal, gals, gallon(s) |
| pack | pack(s), pk, pkt(s), pkg(s), packet(s), package(s) |
| dozen | dozen(s), doz, dz |
| can | can(s), tin(s) |
| bottle | bottle(s), btl(s) |
| box | box, boxes |
| bag | bag(s) |
| bunch | bunch, bunches |

Not testable in the UI yet: see M3.

## M3. Pasted text (`parseListText`)

Spec: TECH_SPEC section 5.2 (merging) and the doc comment of `parseListText`. Each line goes through
`parseListLine`. Lines with the same name (ignoring case) **and** the same unit are merged: the
first spelling and position are kept, quantities are added (3 decimals), and differing notes are
joined with `; `.

### M3.1 The merge example

```bash
printf 'Milk\nmilk\n2 milk (organic)\n' | npx tsx tests/manual/parse-list.ts --text
```

Expected: **1 item**, `Milk | 4 | each | organic`. The first spelling is kept, the quantity is
1 + 1 + 2, and the only note is carried over.

### M3.2 / M4.1 Regression check against the reviewed sample files

`tests/manual/samples/` holds one pasted list per `.txt` file and one spreadsheet export per
`.csv`/`.tsv` file. `tests/manual/parse-list-samples.expected.md` is their reviewed output.

```bash
npx tsx tests/manual/parse-list.ts tests/manual/samples/* \
  | diff tests/manual/parse-list-samples.expected.md - && echo "M3.2/M4.1 OK: no differences"
```

Expected: `M3.2/M4.1 OK: no differences`.

| File | What it exercises | Expected highlights |
|---|---|---|
| `01-merge-requested.txt` | the M3.1 example | 1 item: Milk, 4, each, organic |
| `02-notes-app.txt` | bullets from notes apps, case-insensitive merges, notes, units | 10 items. **Milk 4** (☐ Milk + MILK x2 + Milk with an invisible character), note `cold`. **eggs 14** (☑ 12 eggs + 1 + 1); note `free range` appears once, although the two lines differ in case. **rice 3 kg** (`1 kg rice` + `Rice, 2 kg`) and, separately, **rice 500 g**: the unit differs. **sugar 0.999 kg** (see below). |
| `03-client-template.csv` | the file behind *Download template* | 4 items, as in the template |
| `04-header-variants.csv` | header `Aisle,Qty.,Product,Price,Notes`: reordered, extra columns, `Qty.` | Milk 2 (note `cold, please`); Bread 1 (empty qty); Chicken 2 **lb** (unit taken from `2 lb`); Sugar 2 **each** (`cups` is unknown) |
| `05-semicolon-no-header.csv` | `;` separator, no header, decimal comma, an unquoted comma in a name | `Rice, basmati 1.5 kg`, `Milk 1 l semi-skimmed`, `Eggs 12` |
| `06-quoted-and-invalid.csv` | quoted commas, `""` escapes, a newline inside a note, invalid values, rows without a name | 3 items: `Cheese, cheddar 1 lb "aged "extra" sharp"`; Bread 1 each `line one line two` (`abc` becomes 1, `loaf` becomes each); Yogurt 1 each (`0` becomes 1, `Tubs` becomes each) |
| `07-excel-export.csv` | BOM, CRLF, Excel's `sep=;` line, an empty `;;` row, a trailing blank line | Flour 1.5 kg (`1 1/2`, `Kilos`), Butter 0.5 lb |
| `08-copied-from-sheet.tsv` | tab-separated | Milk 2 l, Rice 1.5 kg |

### M3.3 Exploratory checks (text)

```bash
printf 'eggs\nMILK\nEggs\nmilk\nBread\n' | npx tsx tests/manual/parse-list.ts --text
printf 'milk (organic)\nmilk\nmilk (2%%)\nmilk (Organic)\n' | npx tsx tests/manual/parse-list.ts --text
printf '0.1 kg salt\n0.2 kg salt\n' | npx tsx tests/manual/parse-list.ts --text
printf 'milk\r\neggs\rbread\n' | npx tsx tests/manual/parse-list.ts --text
```

Expected:
1. `eggs 2`, `MILK 2`, `Bread 1`, in that order (first spelling, first position).
2. One item: `milk 4`, note `organic; 2%`.
3. `salt 0.3 kg`, not `0.30000000000000004`.
4. Three items; all three line endings work.

**Decisions to be aware of:**
- Each line is rounded to 3 decimals before merging, so `1/3 kg` three times gives **0.999 kg**,
  not 1. This follows from spec 5.2 (fractions are rounded per line).
- Notes are compared ignoring case when deciding whether a note is new (`organic` and `Organic`
  are kept once, with the first spelling).
- The same name with a different unit is a different item (`1 kg rice` and `500 g rice`).

**Bugs found and fixed in the line parser while testing M3** (now rows 42-46 of the M2 table):
- Editor bullets were kept in the name: `– `, `— ` (Word and Apple Notes autocorrect `- ` into
  these), `●`, `○`, `■`, `➤`, `✓`, `✔`.
- Invisible characters from copied web text (zero-width space, word joiner, soft hyphen) stopped
  `Milk` and `milk` from merging, although they look identical.

Not testable in the UI yet: the *Bulk add* form calls these parsers for its preview, but the preview
component (`ImportPreview`) and `formatQuantity` are still stubs, and the list page needs the API.

## M4. CSV upload (`parseListCsv`)

Spec: the doc comment of `parseListCsv` and TECH_SPEC section 5.2.

Rules:
- **Header**: the first non-empty row is a header when at least one cell is a known column name:
  `name|item|product`, `quantity|qty|amount`, `unit`, `note|notes`. Names ignore case and surrounding
  spaces, plus a trailing `:` or `.` (`Qty.`). Columns can be in any order, and unknown columns are
  ignored. When a field appears twice, the left-most column wins. A header without a name column
  (`Description,Qty`) uses its first unknown column as the name.
- **No header**: columns by position: name, quantity, unit, note.
- **Separator**: `,`, `;` or a tab, detected on the first line with content. Separators inside
  quotes and commas between two digits (decimal commas) are not counted. Excel's `sep=;` first
  line is honoured.
- **Cells**: whitespace and newlines collapse to one space. A missing, invalid or non-positive
  quantity becomes 1. When the unit column is empty, the quantity cell may carry the unit (`2 lb`,
  `500g`). Unknown units become `each`. Rows without a name, and entirely empty rows, are skipped.
- CSV rows are **not** merged, and name cells are taken literally (no bullet or quantity parsing).

### M4.1 Regression check

Covered by the sample-file diff in M3.2 (files `03`-`08`).

### M4.2 Exploratory checks

Write your own CSV in a spreadsheet, export it, and run
`npx tsx tests/manual/parse-list.ts your-file.csv`. Or try these:

```bash
printf 'Product;Amount\nRice;1,5\n' | npx tsx tests/manual/parse-list.ts --csv
printf 'Milk;1,5\n' | npx tsx tests/manual/parse-list.ts --csv
printf '\n\nname;qty\nMilk;2\n' | npx tsx tests/manual/parse-list.ts --csv
printf 'name,qty,unit\nMilk,2 lb,l\n' | npx tsx tests/manual/parse-list.ts --csv
printf 'Milk,1\nmilk,2\n' | npx tsx tests/manual/parse-list.ts --csv
```

Expected:
1. `Rice 1.5 each`.
2. `Milk 1.5 each`. The generic CSV reader would split `1,5` here: it counts one `;` and one `,`,
   and the tie goes to the comma.
3. `Milk 2 each`: leading blank lines don't hide the `;` separator.
4. `Milk 2 l`: the unit column wins over a unit in the quantity cell.
5. Two items: CSV rows are not merged.

**Why `parseListCsv` detects the separator itself:** `csv.ts` (fixed, not to be changed) guesses
from the raw first line, so headerless semicolon files with decimal commas, quoted commas in the
first line, Excel's `sep=` line and tab-separated files were misread. `parseListCsv` passes an
explicit delimiter to `parseCsv` instead.

Not testable in the UI yet: see M3.

## M5. Product matching (`src/utils/matching.ts`)

Spec: TECH_SPEC section 5.2 (last paragraph) and the doc comments in `matching.ts`.

How it works:
1. **`normalizeName`** folds accents (`café` to `cafe`, `Crème Fraîche` to `creme fraiche`, `ß` to
   `ss`) and lower-cases. Apostrophes join (`Jack's` to `jacks`); every other punctuation mark
   separates words (`whole-wheat` to `whole wheat`), except a decimal point between digits
   (`1.5 qt`). Whitespace is collapsed and **plural** words are made singular: `eggs` to `egg`,
   `tomatoes` to `tomato`, `berries` to `berry`, `peaches` to `peach`, `loaves` to `loaf`, `cookies`
   to `cookie`. Singular words are never changed (`olive`, `cookie`, `swiss`, `hummus`, `gas`).
2. **Score** of a product: **1** if the normalised typed name equals its normalised name or any
   alias. Otherwise it is the best **Jaccard** overlap against the name and each alias separately:
   words in common / distinct words in both. `olive` vs `olive oil` is 1/2 = 0.5; `cherry tomato
   salad` vs `cherry tomatoes` is 2/3.
3. **Threshold** (default **0.5**, inclusive): a product matches when its score is >= the
   threshold. A name sharing no word with a product never matches it, even with threshold 0.
4. **Ties**: higher score, then the **shorter product name** (the product's `name`, not the alias
   that matched), then the **lower sku** (plain character order: `SKU-10` comes before `SKU-2`).

### M5.1 Regression check

```bash
tests/manual/match-samples.sh | diff tests/manual/match-samples.expected.md - && echo "M5.1 OK: no differences"
```

Expected: `M5.1 OK: no differences`. The reviewed tables (`tests/manual/match-samples.expected.md`)
cover the requested examples against the test catalog, and typical names against the seeded
catalog:

| Typed | Match (test catalog) | Score | Why |
|---|---|---|---|
| `Eggs` | Large Eggs dozen | 1 | plural + case: `egg` is an alias |
| `dozen large eggs` | Large Eggs dozen | 1 | same words as the name in another order (Jaccard 3/3) |
| `EXTRA virgin olive oil` | Extra Virgin Olive Oil 1 L | 1 | exact alias, case ignored |
| `olive` / `olives` | **Green Olives** | 0.5 | **tie** with Extra Virgin Olive Oil (0.5); the shorter name wins |
| `café` / `CAFE` | Ground Coffee 12 oz | 1 | the alias `café` and the typed name both normalise to `cafe` |
| `tomatoes` | Roma Tomatoes 1 lb | 1 | exact alias beats Cherry Tomatoes and Tomato Sauce (0.5 each) |
| `dish soap`, `bread` | *none* | | no word in common with any product |
| `oat milk` | Whole Milk 1 gal | 0.5 | **false positive**: see below |
| `chicken thighs` | Chicken Breast 2 lb | 0.5 | **false positive**: see below |

### M5.2 Exploratory checks

```bash
npx tsx tests/manual/match.ts "Strawberries" "peaches" "Jalapeño" "whole-wheat"
npx tsx tests/manual/match.ts --catalog data/products.csv "your own words here"
npx tsx tests/manual/try.ts "normalizeName('Crème Brûlée')" "normalizeName('Loaves of bread')" "normalizeName('Ben & Jerry’s')"
```

Expected for the `try.ts` line: `"creme brulee"`, `"loaf of bread"`, `"ben jerry"`. On the test
catalog, the four names in the first line match nothing; the point is to see their normalised
forms: `strawberry`, `peach`, `jalapeno`, `whole wheat`. `whole-wheat` is listed with Whole Milk
as a candidate at 0.333, which is below the threshold.

**Known consequence of the spec's threshold (0.5, inclusive).** A two-word name whose only shared
word is a one-word alias scores exactly 0.5 and matches. On the seeded catalog, `oat milk` and
`almond milk` match Whole Milk (alias `milk`), `chicken thighs` matches Chicken Breast (alias
`chicken`), and `rice cakes` matches Long Grain Rice (alias `rice`). Such an item is then priced as
that product. The same rule is what lets `olive` find the olive oil and `pasta` find spaghetti.
Not changed, because the spec fixes the default at 0.5. Possible remedies, pending a decision:
(a) more specific aliases or products in the catalog (an `Almond Milk` product would win with 1);
(b) a stricter threshold passed by the server (`0.51` stops these, but also stops `olive` finding
the olive oil); (c) a partial match could require every typed word to be found in the candidate.
Option (c) departs from plain Jaccard. **Decision: (b).** The API uses a threshold of 0.51 (see
M5.3). `matchProduct` keeps the spec default of 0.5, so everything above, which calls it directly,
is unchanged. Option (a) was ruled out because the seeded catalog, `data/products.csv`, must not be
modified.

### M5.3 The API threshold (0.51)

`server/src/services/catalogMatch.ts` exports `CATALOG_MATCH_THRESHOLD = 0.51` and
`matchCatalogItem(name, products)`, which the API will use to link list items to products. The effect
on the seeded catalog:

```bash
for t in 0.5 0.51; do npx tsx tests/manual/match.ts --catalog data/products.csv --threshold $t \
  "oat milk" "almond milk" "chicken thighs" "rice cakes" "olive" "pasta" "chicken" "Milk" "boneless chicken"; done
```

| Typed | at 0.5 (`matchProduct` default) | at 0.51 (API) |
|---|---|---|
| `oat milk`, `almond milk` | Whole Milk (0.5) | *none* |
| `chicken thighs` | Chicken Breast (0.5) | *none* |
| `rice cakes` | Long Grain Rice (0.5) | *none* |
| `olive` | Extra Virgin Olive Oil (0.5) | *none*: the accepted cost |
| `pasta`, `chicken`, `Milk` | Spaghetti, Chicken Breast, Whole Milk (1) | same (exact aliases always match) |
| `boneless chicken` | Chicken Breast (0.667) | same |

Items that no longer match are still added to lists; they show *No price data for this item* and
are listed as unpriced in the comparison.

Not testable in the UI yet: items are matched by the API when they are added (`POST
/lists/:id/items`, imports).

## M6. Price comparison: `compareBasket`, happy path

Spec: TECH_SPEC sections 5.3 and 9, and the field docs of `ComparisonRow`, `StoreTotal` and
`ComparisonSummary` in `src/models/index.ts`. Covers the case where every store sells every item; the edge cases are in M7.

How the numbers are computed (all sums in integer cents):

| Figure | Definition | Rounding |
|---|---|---|
| line total | unit price x quantity | exact cents |
| row Average / High / Low | mean / max / min of the row's line totals | Average unrounded; High and Low exact cents |
| row Savings, % | Average - Low; Savings / Average x 100 | unrounded |
| Total cost (per store) | sum of the store's line totals | exact cents |
| vs optimal, % | store total - optimal total; / optimal total x 100 | dollars exact cents; % unrounded |
| vs cheapest, % | store total - cheapest store total; / cheapest store total x 100 | dollars exact cents; % unrounded |
| Optimal total | sum of the row Lows (best split across stores) | exact cents |
| High total | sum of the row Highs | exact cents |
| Average total | mean of the store totals | unrounded (144.0925, shown as 144.09) |
| Savings, % | Average total - Optimal total; / Average total x 100 | unrounded |
| Cheapest store | lowest store total; a tie goes to the earlier store | |

### M6.1 The golden basket

```bash
npx tsx tests/manual/compare-golden.ts | diff tests/manual/compare-golden.expected.md - && echo "M6.1 OK: no differences"
```

Expected: `M6.1 OK: no differences`. The last line of the output must read
`GOLDEN_EXPECTED: 126 numbers checked, 0 mismatches`. The acceptance numbers of TECH_SPEC section 9
are in the output:

| Figure | Expected |
|---|---|
| Store totals (FreshMart ... Sunrise) | 135.51, 147.27, 141.67, 154.51, 142.02, 150.23, 146.92, 134.61 |
| Optimal total | 115.56 |
| High total | 182.79 |
| Average total | 144.0925 (table: 144.09) |
| Savings | 28.5325 (28.53), 19.80% |
| Cheapest store | `store-sunrise`, chain `sunrise` (134.61) |

Check by eye in the matrix: the bold cell of each row is its lowest price; Low equals that value;
the Low column adds up to 115.56.

### M6.2 Exploratory checks

Build a small basket of your own and check the figures by hand. For example, two stores, 3 milk
and 1 eggs, where each store is cheaper for one item:

```bash
npx tsx tests/manual/try.ts "(() => { const s = [{id:'a',chainId:'a',chainName:'A',name:'A',address:'',city:'',location:{lat:0,lng:0}},{id:'b',chainId:'b',chainName:'B',name:'B',address:'',city:'',location:{lat:0,lng:0}}]; const r = compareBasket([{key:'milk',label:'Milk',quantity:3,productId:'m'},{key:'eggs',label:'Eggs',quantity:1,productId:'e'}], s, {m:{a:4.01,b:3.99},e:{a:2.5,b:2.75}}); return { totals: r.storeTotals.map(t => [t.storeId, t.total, t.vsOptimal, t.vsCheapestStore]), summary: r.summary }; })()"
```

Expected: store `a` total `14.53` (3 x 4.01 = 12.03, plus 2.50) and store `b` total `14.72`
(11.97 + 2.75). Optimal total `14.47` (11.97 + 2.50). `vsOptimal` is `0.06` and `0.25`;
`vsCheapestStore` is `0` and `0.19`. `cheapestStoreId` is `"a"`. `averageTotal` is `14.625`
(unrounded) and `savings` `0.155`.

Not testable in the UI yet: the comparison page needs the API (`GET /lists/:id/comparison`).

## M7. Price comparison: edge cases and `filterStores`

Spec: TECH_SPEC section 5.3 (decisions list) and the doc comments in `comparison.ts`.

### M7.1 Regression check

```bash
npx tsx tests/manual/compare-edge.ts | diff tests/manual/compare-edge.expected.md - && echo "M7.1 OK: no differences"
```

Expected: `M7.1 OK: no differences`. One scenario at a time:
`npx tsx tests/manual/compare-edge.ts storeMissingItem`. What each scenario must show (A, B, C are
stores; every figure can be checked by hand from `tests/fixtures/comparisonScenarios.ts`):

| Scenario | Input | Expected | A naive version would give |
|---|---|---|---|
| `storeMissingItem` | C sells no eggs | C total **3.50**, `complete: false`, `missingKeys: ["eggs"]`. Average total **9.10** (A and B only). Cheapest **A** (9.00). C vs cheapest **0 (0%)**: incomplete stores are not compared (D-14); B vs cheapest 0.20. C vs optimal −4.00. Optimal 7.50 | average 7.23; cheapest C; C vs cheapest −5.50 |
| `unmatchedItem` | one item has no product, another a product nobody sells | both rows all `null`, `savings` 0; `unpricedKeys: ["mystery", "discontinued"]`; A and B still complete; totals 6.00 / 5.00 | stores marked incomplete; NaN row figures |
| `quantities` | milk x 3 at 4.35 / 3.99, rice x 1.5, cheese x 0.333 | milk line totals **13.05** / 11.97 (not 13.049999999999999); rice **2.99** (2.985 rounded half away); cheese 1.07 / 1.00; totals **17.11** / **16.12**; cheapest B | 13.049999999999999; 2.98 |
| `noStores` | lines, no stores | `storeIds: []`, `storeTotals: []`, every figure 0, `cheapestStoreId: null`, every line unpriced | a crash, or NaN |
| `noLines` | stores, empty list | every total 0, every store complete, every percentage **0** (not NaN), `cheapestStoreId: "a"` | NaN percentages |
| `tiedStores` | A and B: same prices | milk `lowStoreIds: ["a","b"]`; A and B total 7.00, cheapest **A** (the earlier store). With the stores in the order C, B, A, the cheapest is **B** | only one store at the low; the later store |
| `unlistedStorePrices` | Z (not in the list) sells milk at 0.01 and is the only seller of caviar | no `z` column; milk low **2.50** (B); caviar **unpriced** | low 0.01; caviar priced |
| `noCompleteStore` | A has only milk, B only eggs | `cheapestStoreId: null`, vs-cheapest fields 0, average **3.50** over all stores, savings **−3.50** (−100%) | |
| `invalidPrice` | A's milk price is `NaN` | A counts as not selling milk (`missingKeys: ["milk"]`), vs cheapest 0 (D-14); cheapest B | A free, and the cheapest |

**Spec behaviours worth knowing:**
- **With no complete store, savings can be negative.** The average is then taken over partial
  totals, which can be below the optimal total (`noCompleteStore`: 3.50 vs 7.00).
- **An incomplete store's "vs cheapest" is 0 (0%)** (D-14). Its "vs optimal" is still computed
  and can be negative (`storeMissingItem`: −4.00); see D-27.
- **With no lines, the first store is the cheapest** (D-24). Every store is then complete with a
  total of 0; the tie goes to the first.
- **Unrounded fields show float noise in the last digits** (`tiedStores`: average
  `2.666666666666667`, savings `0.16666666666666685`). The spec wants them unrounded; displays
  round them.

### M7.2 Exploratory checks (`filterStores`)

```bash
npx tsx tests/manual/try.ts \
  "filterStores([{id:'s1',chainId:'freshmart'},{id:'s2',chainId:'sunrise'},{id:'s3',chainId:'harvest'}], {includedChains: [], excludedChains: []}).map(s => s.id)" \
  "filterStores([{id:'s1',chainId:'freshmart'},{id:'s2',chainId:'sunrise'},{id:'s3',chainId:'harvest'}], {includedChains: ['sunrise','harvest'], excludedChains: []}).map(s => s.id)" \
  "filterStores([{id:'s1',chainId:'freshmart'},{id:'s2',chainId:'sunrise'},{id:'s3',chainId:'harvest'}], {includedChains: [], excludedChains: ['sunrise']}).map(s => s.id)" \
  "filterStores([{id:'s1',chainId:'freshmart'},{id:'s2',chainId:'sunrise'},{id:'s3',chainId:'harvest'}], {includedChains: ['sunrise','harvest'], excludedChains: ['sunrise']}).map(s => s.id)"
```

Expected: `["s1","s2","s3"]` (nothing set: every store), `["s2","s3"]` (included only),
`["s1","s3"]` (excluded dropped), `["s3"]` (**exclude wins** over include). Chain ids are compared
exactly (`Sunrise` is not `sunrise`). The input order is kept.

Not testable in the UI yet: the comparison page and the Settings chain preferences need the API.

## M8. Routing (`src/utils/route.ts`): `haversineKm` and exact `planRoute`

Spec: TECH_SPEC section 5.5 and the `RoutePlan` / `RouteStop` docs in `src/models/index.ts`.
Decisions D-28 to D-33. This section covers routes of **up to 8 stops**, solved exactly by trying
every visiting order; more stops use the heuristic of [M9](#m9-routing-beyond-8-stops-nearest-neighbour--2-opt).

### M8.1 Known distances (`haversineKm`)

```bash
npx tsx tests/manual/try.ts \
  "haversineKm({lat:0,lng:0},{lat:1,lng:0})" "6371*Math.PI/180" \
  "haversineKm({lat:29.2,lng:-81.05},{lat:30.2,lng:-81.05})" "haversineKm({lat:1,lng:2},{lat:1,lng:2})" \
  "haversineKm({lat:60,lng:10},{lat:60,lng:11})" "haversineKm({lat:0,lng:0},{lat:0,lng:180})" \
  "haversineKm({lat:0,lng:179.5},{lat:0,lng:-179.5})" \
  "haversineKm({lat:29.2105,lng:-81.0312},{lat:29.1798,lng:-81.0143})"
```

| # | Expression | Expected | What it proves |
|---|---|---|---|
| 1 | one degree of latitude at the equator | `111.19492664455873` | **about 111.19 km**; equals line 2 exactly |
| 2 | `6371*Math.PI/180` | `111.19492664455873` | the arc of 1 degree on a 6371 km sphere |
| 3 | one degree of latitude in Port Marlowe | `111.19492664455873` | same anywhere along a meridian |
| 4 | the same point | `0` | |
| 5 | one degree of longitude at 60°N | `55.596934071140865` | about half of line 1 (cos 60° = 0.5) |
| 6 | half-way round the equator | `20015.086796020572` | π x 6371, no NaN for antipodal points |
| 7 | 179.5°E to 179.5°W | `111.1949266445647` | 1 degree across the antimeridian, not 359 |
| 8 | FreshMart Beacon Street to Sunrise Market Harbor View | `3.78739679372212` | hand check on a flat map: 0.0307° lat = 3.414 km, 0.0169° lng x cos 29.2° = 1.640 km, √(3.414² + 1.640²) = 3.787 km |

### M8.2 The 5-stop fixture against brute force

```bash
npx tsx tests/manual/route-fixture.ts | diff tests/manual/route-fixture.expected.md - && echo "M8.2 OK: no differences (round trip)"
npx tsx tests/manual/route-fixture.ts --one-way | diff tests/manual/route-fixture-one-way.expected.md - && echo "M8.2 OK: no differences (one way)"
npx tsx tests/manual/route-fixture.ts --all8 | diff tests/manual/route-fixture-all8.expected.md - && echo "M8.2 OK: no differences (8 stores)"
```

Expected: three `M8.2 OK` lines. Then run `npx tsx tests/manual/route-fixture.ts` on its own and
check by eye:

- Home is `29.2, -81.05`; the five stops are passed in a poor order (citypantry, harvest,
  budgetbasket, greenleaf, valugrocer).
- The route is **City Pantry, GreenLeaf, Harvest, ValuGrocer, Budget Basket**, legs
  3.02 + 2.68 + 5.52 + 6.25 + 5.10 km and 4.43 km back home: **27.00 km, 41 min** (27.0046 km at
  40 km/h = 40.5 min).
- The brute-force table lists all 120 orders shortest first: the planner's order is **rank 1**;
  rank 2 is the same route reversed, with the identical length (a tie, resolved to the input
  order: City Pantry is first in the input, D-28). The input order is rank 111, at 39.57 km.
- The last line reads `BRUTE FORCE: shortest 27.004574 km; planRoute agrees (...)`.

Variants: `--one-way` gives the same order at **22.58 km, 34 min** and `returnDistanceKm 0`
(the reverse is now rank 4, not a tie). `--walking` gives the same route and distances at
**324 min**. `--all8` routes the 8 stores of `data/stores.csv`: rank 1 of **40320** orders,
**29.82 km, 45 min**, starting with FreshMart.

The automated version (`src/utils/__tests__/route.test.ts`) also checks all 120 input orders of
the fixture, every store as home, 200 random 1 to 6 stop instances and the 8 stores against an
independent brute force, and that no field of the plan disagrees with a recomputation.

### M8.3 Exploratory checks

**Ties keep the input order** (D-28). Stops on a line north of home, at 1° (A) and 2° (B):

```bash
npx tsx tests/manual/try.ts \
  "planRoute({lat:0,lng:0},[{id:'a',name:'A',location:{lat:1,lng:0}},{id:'b',name:'B',location:{lat:2,lng:0}}]).stops.map(s => s.storeId)" \
  "planRoute({lat:0,lng:0},[{id:'b',name:'B',location:{lat:2,lng:0}},{id:'a',name:'A',location:{lat:1,lng:0}}]).stops.map(s => s.storeId)" \
  "planRoute({lat:0,lng:0},[{id:'b',name:'B',location:{lat:2,lng:0}},{id:'a',name:'A',location:{lat:1,lng:0}}], {roundTrip:false}).stops.map(s => s.storeId)" \
  "planRoute({lat:0,lng:0},[{id:'n',name:'N',location:{lat:1,lng:0}},{id:'s',name:'S',location:{lat:-1,lng:0}}], {roundTrip:false}).stops.map(s => s.storeId)" \
  "planRoute({lat:0,lng:0},[{id:'s',name:'S',location:{lat:-1,lng:0}},{id:'n',name:'N',location:{lat:1,lng:0}}], {roundTrip:false}).stops.map(s => s.storeId)"
```

| # | Case | Expected | Why |
|---|---|---|---|
| 1 | round trip, input A, B | `["a","b"]` | both directions are 4° long: input order kept |
| 2 | round trip, input B, A | `["b","a"]` | same tie, other input order |
| 3 | one way, input B, A | `["a","b"]` | not a tie one way: nearest first (2° vs 3°) |
| 4 | one way from the middle, N then S | `["n","s"]` | 1° + 2° either way: tie, input order |
| 5 | one way from the middle, S then N | `["s","n"]` | |

**Rounding** (D-32). Three stops due east along the equator, 1.004 km apart:

```bash
npx tsx tests/manual/try.ts \
  "planRoute({lat:0,lng:0},[1,2,3].map(k => ({id:'e'+k,name:'E'+k,location:{lat:0,lng:1.004*k*180/(6371*Math.PI)}})), {roundTrip:false})" \
  "planRoute({lat:0,lng:0},[1,2,3].map(k => ({id:'e'+k,name:'E'+k,location:{lat:0,lng:1.004*k*180/(6371*Math.PI)}})))"
```

Expected: every stop has `legDistanceKm` **1** and `legDurationMin` **2** (1.506 min), yet one way
`totalDistanceKm` is **3.01** and `totalDurationMin` **5** (3.012 km = 4.518 min), not 3.00 and 6:
totals come from unrounded legs. As a round trip: `returnDistanceKm` **3.01**, `totalDistanceKm`
**6.02**, `totalDurationMin` **9**.

**Defaults, walking, empty input and errors**:

```bash
npx tsx tests/manual/try.ts \
  "planRoute({lat:0,lng:0},[{id:'n',name:'N',location:{lat:1,lng:0}}],{roundTrip:false,mode:'walking'})" \
  "planRoute({lat:29.2,lng:-81.05},[])" \
  "planRoute({lat:NaN,lng:0},[])" \
  "planRoute({lat:0,lng:0},[],{mode:'flying'})"
```

| # | Case | Expected |
|---|---|---|
| 1 | walking 1° one way | `legDistanceKm` 111.19, `legDurationMin` **1334** (111.19 km at 5 km/h = 1334.3 min), `returnDistanceKm` 0 |
| 2 | no stores, no options | `mode "driving"`, `roundTrip true` (the defaults), `stops []`, every distance and duration `0` |
| 3 | NaN origin | `!! planRoute: the origin needs finite lat and lng` (a RangeError, D-30; not a 0 km route) |
| 4 | unknown mode | `!! planRoute: unknown travel mode "flying"` |

`try.ts` exits 1 when an expression throws; lines 3 and 4 are expected to. (Until the second iteration
of stage 2, 9 stops threw `not implemented`; they now use the heuristic, see M9.)

Not testable in the UI yet: see the end of M9.

## M9. Routing beyond 8 stops: nearest neighbour + 2-opt

Spec: TECH_SPEC section 5.5. Decisions D-28 (tie rule, confirmed), D-35, D-37, D-38 (D-34 and D-36 are
withdrawn). With **9 stops or more** `planRoute` no
longer tries every order: it builds a nearest-neighbour route, then improves it with 2-opt
(reversing runs of stops while that shortens the route). The result is always a valid order of the
input stops and never longer than plain nearest neighbour, but it is **not guaranteed optimal**.
Everything else (round trip / one way, driving / walking speeds, rounding, empty input) works as in
M8.

### M9.1 The 12-stop fixture

The fixture is the 8 real stores plus 4 **fictional** ones (`... (fictional)` in the output, D-37),
listed in a poor order.

```bash
npx tsx tests/manual/route-heuristic.ts | diff tests/manual/route-heuristic.expected.md - && echo "M9.1 OK: no differences (round trip)"
npx tsx tests/manual/route-heuristic.ts --one-way | diff tests/manual/route-heuristic-one-way.expected.md - && echo "M9.1 OK: no differences (one way)"
```

Expected: two `M9.1 OK` lines. Then run `npx tsx tests/manual/route-heuristic.ts` on its own and
check by eye:

- **Valid permutation**: the table has 12 numbered stops, each store once (the check line reads
  `12 stops, 12 distinct, missing [], duplicated []`).
- **At least as good as nearest neighbour**: `33.94496 km vs nearest neighbour 39.00401 km (saves
  5.05905 km)`. The input order would be 75.07 km.
- **2-opt finished**: no reversal of a run of stops still helps (the `7.1e-15 km` shown is float
  noise from reversing the whole round trip, which is equally long; D-29).
- **Against the true optimum** (Held-Karp over all 12! orders): the round trip **is** optimal
  (gap 0.00000 km).
- Total **33.94 km** (33.94496 rounded; leg values may not add up to it exactly, D-32).
- **Tie rule** (D-28, D-38): `no equally short reversal keeps the input sequence better ... found:
  none`, and `input order kept if it is equally short` (here not applicable: the input order is
  75 km).
- Last line: `HEURISTIC CHECKS: 7 OK, 0 failed`.

With `--one-way`: 30.41 km against nearest neighbour's 35.16 km (saves 4.75 km); the true optimum is
30.39 km, so the heuristic is **22 m (0.07%) longer than optimal** here. That is expected of a
heuristic, and the reason the spec only promises exactness up to 8 stops.

### M9.2 Walking versus driving for the same stops

Same command; compare the last two columns of the route table. The order and the distances do not
depend on the mode; only durations do (driving 40 km/h = 1.5 min per km, walking 5 km/h = 12 min
per km):

| | Round trip | One way |
|---|---:|---:|
| Distance | 33.94 km | 30.41 km |
| Driving | **51 min** (33.94496 x 1.5 = 50.92) | **46 min** (45.62) |
| Walking | **407 min** (33.94496 x 12 = 407.34) | **365 min** (364.97) |

The output says `same order and distances: yes`. The ratio of total minutes is 7.98 (7.93 one way)
rather than exactly 8 because each total is rounded to whole minutes. Per leg, the walking minutes
are about 8 times the driving ones, each rounded separately (a 0.96 km leg: 1 min driving, 11 min
walking).

### M9.3 Empty input

The end of the same output prints `planRoute(home, [], ...)` for both modes: `stops: []` and
`returnDistanceKm`, `totalDistanceKm`, `totalDurationMin` all `0`, with `mode` and `roundTrip` as
requested (`roundTrip: false` with `--one-way`). Nothing throws. Defaults with no options at all:
M8.3 (`mode "driving"`, `roundTrip true`).

### M9.4 Ties beyond 8 stops

Ten stops 0.01° apart on a line north of home (`n1` nearest), and a line through home with five
stops on each side:

```bash
npx tsx tests/manual/try.ts \
  "planRoute({lat:0,lng:0}, Array.from({length:10},(_, i) => ({id:'n'+(i+1),name:'N'+(i+1),location:{lat:(i+1)/100,lng:0}}))).stops.map(s => s.storeId).join(' ')" \
  "planRoute({lat:0,lng:0}, Array.from({length:10},(_, i) => ({id:'n'+(i+1),name:'N'+(i+1),location:{lat:(i+1)/100,lng:0}})).reverse()).stops.map(s => s.storeId).join(' ')" \
  "planRoute({lat:0,lng:0}, Array.from({length:10},(_, i) => ({id:'n'+(i+1),name:'N'+(i+1),location:{lat:(i+1)/100,lng:0}})).reverse(), {roundTrip:false}).stops.map(s => s.storeId).join(' ')" \
  "planRoute({lat:0,lng:0}, [1,2,3,4,5].flatMap(k => [{id:'n'+k,name:'N',location:{lat:k/100,lng:0}},{id:'s'+k,name:'S',location:{lat:-k/100,lng:0}}]), {roundTrip:false}).stops.map(s => s.storeId).join(' ')" \
  "planRoute({lat:0,lng:0}, [1,2,3,4,5].flatMap(k => [{id:'s'+k,name:'S',location:{lat:-k/100,lng:0}},{id:'n'+k,name:'N',location:{lat:k/100,lng:0}}]), {roundTrip:false}).stops.map(s => s.storeId).join(' ')" \
  "planRoute({lat:0,lng:0},Array.from({length:9},(_, i) => ({id:'s'+i,name:'S'+i,location:{lat:i/100,lng:0}}))).totalDistanceKm"
```

| # | Case | Expected | Why |
|---|---|---|---|
| 1 | round trip, input n1..n10 | `"n1 n2 ... n10"` | both directions equally long: input order (D-28) |
| 2 | round trip, input n10..n1 | `"n10 n9 ... n1"` | same tie, other input order |
| 3 | one way, input n10..n1 | `"n1 n2 ... n10"` | not a tie one way: nearest first |
| 4 | one way from the middle, input n1, s1, n2, s2, ... | `"n1 n2 n3 n4 n5 s1 s2 s3 s4 s5"` | north side first or south side first: equally short orders; the one that keeps the input sequence (n1 is listed first) wins (D-28) |
| 5 | same, input s1, n1, s2, n2, ... | `"s1 s2 s3 s4 s5 n1 n2 n3 n4 n5"` | |
| 6 | 9 stops (threw `not implemented` in the first iteration of stage 2) | `17.79` | 2 x 0.08° x 111.19 km: out along the line and back |

More tie cases (stores at the same spot, an input that is already a shortest order, the mirror image
of a shortest route) are in the checklist of M9.5.

**Known limit (D-38).** With more than 8 stops the planner cannot see every equally short order. It
keeps the input sequence among the orders it compares, and returns the input order whenever that is
equally short. But on a *shuffled* line with 10 stops (512 equally short out-and-back round trips)
it returns the input-earliest of all 512 in 92 of 200 tries, not always
(`npx tsx tests/manual/route-line-ties.ts` prints `200/200` and `92/200`). Every result is one of the
shortest, and keeps the input sequence at least as well as either straight direction. Up to 8 stops
the rule holds over all orders.

### M9.5 Acceptance checklist

One command prints evidence for each acceptance point, for the exact search (5-stop fixture) and
the heuristic (12-stop fixture). Every figure is recomputed from `haversineKm` and the stated speeds
and compared with what `planRoute` returns:

```bash
npx tsx tests/manual/route-checklist.ts | diff tests/manual/route-checklist.expected.md - && echo "M9.5 OK: no differences"
```

Expected: `M9.5 OK: no differences`; run it without the `diff` to read the tables. The last line is
`CHECKLIST: all checks OK`. What each table shows:

| Table | Acceptance point | Example evidence |
|---|---|---|
| 1-2 | round trip adds the return leg and reports `returnDistanceKm`; one way reports 0 | 12 stops: `legs 31.77868 + return 2.16628 = 33.94496, reported 33.94`; one way `reported 0` |
| 3 | durations from the stated speeds | `33.94496 km = 50.92 min, reported 51` (driving), `407.34 min, reported 407` (walking) |
| 4 | tie rule | lines in both directions, sides of a line, two stores at one spot, an input already shortest, a mirror-image input: each keeps the input sequence |
| 5 | the heuristic output is a permutation of the input | `12 stops, 0 missing, 0 repeated` |
| 6 | no stops yields zero totals | all four mode / trip combinations |
| 7 | rounding of legs versus totals | 10 stops 1.004 km apart: legs `1.00` each (sum 10.00), total **10.04**; legs 2 min each (sum 20), total **15** |

Not testable in the UI yet: the Plan page's route map and `POST /api/routes/optimize` need the API,
and `optimizePurchase` (which orders each plan's stores with `planRoute`) is not implemented yet.

## M10. Deals (`src/utils/deals.ts`): `detectDeals`

Spec: TECH_SPEC section 5.6. Decisions D-39 to D-46. For each store and product, the two most
recent snapshots (feed dates) are compared; a deal is reported when the latest **price paid** is
lower by at least `thresholdPct` percent, **a drop exactly at the threshold counts**. Results sort
by `dropPct` descending, then `productId`, then `storeId`.

### M10.1 The scenarios

```bash
npx tsx tests/manual/deals-cases.ts | diff tests/manual/deals-cases.expected.md - && echo "M10.1 OK: no differences"
```

Expected: `M10.1 OK: no differences`. Then run `npx tsx tests/manual/deals-cases.ts` (or one
scenario, e.g. `npx tsx tests/manual/deals-cases.ts mixedSortOrder`) and check each by eye; every
scenario ends with `OK: equals the expected result` and the last line is
`DEAL SCENARIOS: 8 OK, 0 mismatched`. Threshold 10% throughout.

| Scenario | Input | Expected | A naive version would give |
|---|---|---|---|
| `exactlyAtThreshold` | milk 1.00 -> 0.90; eggs 5.00 -> 4.50 | **two deals, `dropPct` 10** each (eggs first: same drop, `eggs` < `milk`) | no milk deal: `(1.00 - 0.90) / 1.00 x 100` is 9.999999999999998 in floating point (D-40) |
| `justUnderThreshold` | milk 1.00 -> 0.91 (9%); eggs 5.00 -> 4.51 (9.8%, one cent short) | **no deals** | |
| `singleSnapshot` | milk at 0.01, one snapshot only; eggs 4.00 -> 2.00 | only **eggs, 50%** | a deal for milk against nothing / a crash |
| `threeSnapshotsNoDeal` | 10.00 -> 5.00 -> 4.80 | **none**: only 5.00 -> 4.80 (4%) counts | 52% (oldest vs latest) |
| `threeSnapshotsDeal` | 4.00 -> 5.00 -> 4.50, given out of date order | **10%**, old 5.00, new 4.50, dated 2026-11-02, `onSale true` (from the latest point) | none (oldest vs latest is a rise), or the input order used instead of dates |
| `sameDateLastWins` | milk: W2 has 4.00 then 4.80; eggs: W2 has 4.80 then 4.00 | milk **none** (4.80 wins: 4%); eggs **20%** (4.00 wins) | the first point winning: the opposite |
| `sameDateNotTwoSnapshots` | two points, both on W2 (5.00 and 2.00) | **none**: one date is one snapshot | a 60% "drop" within one day |
| `mixedSortOrder` | 9 pairs, shuffled | coffee 50%, rice 25%, then the 20% ties: **bread@z, milk@a, milk@b, milk@c** (product first, then store), then tea 10%; soap (5%, and a rise) left out | ties in input order, or by store first |

### M10.2 Exploratory checks

```bash
npx tsx tests/manual/try.ts \
  "detectDeals([{storeId:'s',productId:'p',date:'2026-10-19',price:2.5,regularPrice:2.5,onSale:false},{storeId:'s',productId:'p',date:'2026-10-26',price:2.5,regularPrice:2.5,onSale:false}], 0)" \
  "detectDeals([{storeId:'s',productId:'p',date:'2026-10-19',price:2.5,regularPrice:2.5,onSale:false},{storeId:'s',productId:'p',date:'2026-10-26',price:2.49,regularPrice:2.49,onSale:false}], 0).length" \
  "detectDeals([{storeId:'s',productId:'p',date:'2026-10-19',price:3,regularPrice:3,onSale:false},{storeId:'s',productId:'p',date:'2026-10-26',price:2,regularPrice:2,onSale:false}], 10)[0].dropPct" \
  "detectDeals([{storeId:'s',productId:'p',date:'2026-10-19',price:5,regularPrice:5,onSale:false},{storeId:'s',productId:'p',date:'2026-10-26',price:4,regularPrice:4,onSale:false},{storeId:'s',productId:'p',date:'2026-11-02',price:NaN,regularPrice:NaN,onSale:false}], 10)" \
  "detectDeals([], -1)"
```

| # | Case | Expected |
|---|---|---|
| 1 | threshold 0, unchanged price | `[]`: a deal needs a real drop (D-41) |
| 2 | threshold 0, one cent less | `1` |
| 3 | 3.00 -> 2.00 | `33.333333333333336`: `dropPct` is unrounded (D-45); screens round it |
| 4 | latest point has price NaN | the deal of the two earlier snapshots (5.00 -> 4.00, 20%, dated 2026-10-26): an unusable point counts as "not listed" (D-42) |
| 5 | threshold -1 | `!! detectDeals: thresholdPct must be a finite number >= 0 (got -1)` (RangeError, D-43; `try.ts` exits 1) |

**Open question (D-46).** A store that stops listing a product keeps its last drop as a deal, dated
on that older snapshot. That is the literal spec; whether `GET /deals` should only show drops from
the latest feed is for the product owner to decide before the API stage.

Not testable in the UI yet: the deals page (`/deals`) needs the API (`GET /api/deals`) and the
`DealsList` component, which is still a stub.

## M11. Purchase optimisation (`src/utils/optimizer.ts`), free travel

Spec: TECH_SPEC sections 5.4 and 9. Decisions D-47 to D-53. This section covers plans **without a
home location** (travel is free); with a home, see M12.

**How it searches** (D-47). It tries every set of 1 to `maxStores` stores (at most 255 sets for 8
stores). Within a set, each item is bought where it is cheapest (a tie goes to the store listed
first), and stores that end up buying nothing are dropped. The best plan is the one with the fewest
items it cannot buy, then the lowest total, then the fewest stores, then the stores listed earliest.
All money is compared in whole cents.

**Why that is exact.** Without travel costs, a plan's cost is just the sum of its items, so for a
given set of stores nothing beats buying each item where it is cheapest within the set. Every
possible plan uses some set of at most `maxStores` stores, and that set is one of those tried, with
a plan at least as good. So the best plan found is the best there is. The unit tests check this
against a brute-force search over every way of assigning items to stores (400 random cases).

### M11.1 The golden basket

```bash
npx tsx tests/manual/optimize-golden.ts | diff tests/manual/optimize-golden.expected.md - && echo "M11.1 OK: no differences"
```

Expected: `M11.1 OK: no differences`, and in the output (run it without `diff`):

| `maxStores` | Best plan: stores | Items total | Grand total |
|---:|---|---:|---:|
| 1 | Sunrise Market | 134.61 | **134.61** (TECH_SPEC 9) |
| 2 | GreenLeaf Market, Sunrise Market | 124.70 | **124.70** |
| 3 | GreenLeaf Market, City Pantry, Sunrise Market | 119.36 | **119.36** |
| 8 | all 8 chains | 115.56 | **115.56** (TECH_SPEC 9; = the comparison's optimal split) |

Grand total equals items total (no travel). The last line is `ACCEPTANCE: 2 OK, 0 mismatched`. Other
values: `npx tsx tests/manual/optimize-golden.ts 4 5 6 7` (117.78, 116.40, 115.88, 115.69).

Check by eye:
- **maxStores 3**: Pasta Sauce costs 4.00 at both City Pantry and Sunrise; it is bought at City Pantry,
  the store listed first (tie rule).
- **maxStores 8**: every item is at its lowest price: compare each line with the bold cell of its row
  in M6.1 (`npx tsx tests/manual/compare-golden.ts`); the eight subtotals add up to 115.56.
- The `byStoreCount` table lists the best plan for exactly 1 to 8 stores; each extra store saves less.
- `savingsVsSingleStore` for maxStores 8 is 19.05 (134.61 - 115.56), the same as Sunrise's "vs
  optimal" in the comparison.

### M11.2 Exploratory checks

```bash
npx tsx tests/manual/try.ts \
  "(() => { const s = ['a','b'].map(id => ({id,chainId:id,chainName:id,name:id,address:'',city:'',location:{lat:0,lng:0}})); const r = optimizePurchase([{key:'milk',label:'milk',quantity:1,productId:'m'},{key:'caviar',label:'caviar',quantity:1,productId:'c'}], s, {m:{a:1,b:5},c:{b:50}}, {maxStores:1,travelCostPerKm:0,travelMode:'driving',home:null}); return [r.bestPlan.storeIds, r.bestPlan.grandTotal, r.bestPlan.unavailableKeys]; })()" \
  "(() => { const s = ['a','b'].map(id => ({id,chainId:id,chainName:id,name:id,address:'',city:'',location:{lat:0,lng:0}})); const r = optimizePurchase([{key:'milk',label:'milk',quantity:1,productId:'m'},{key:'eggs',label:'eggs',quantity:1,productId:'e'}], s, {m:{a:2,b:2},e:{a:3,b:3}}, {maxStores:2,travelCostPerKm:0,travelMode:'driving',home:null}); return [r.bestPlan.storeIds, r.byStoreCount.length]; })()" \
  "(() => { const s = ['a','b'].map(id => ({id,chainId:id,chainName:id,name:id,address:'',city:'',location:{lat:0,lng:0}})); const r = optimizePurchase([{key:'milk',label:'milk',quantity:1,productId:'m'},{key:'caviar',label:'caviar',quantity:1,productId:'c'}], s, {m:{a:1},c:{b:100}}, {maxStores:2,travelCostPerKm:0,travelMode:'driving',home:null}); return [r.cheapestSingleStore.storeIds, r.bestPlan.storeIds, r.savingsVsSingleStore]; })()" \
  "optimizePurchase([], [], {}, {maxStores:3,travelCostPerKm:0,travelMode:'driving',home:null})"
```

| # | Case | Expected |
|---|---|---|
| 1 | maxStores 1: A is cheaper but has no caviar | `[["b"],55,[]]`: a dearer plan that buys everything beats a cheaper one that cannot |
| 2 | A and B cost the same | `[["a"],1]`: one store, the first listed (fewest stores, then earliest) |
| 3 | milk only at A (1.00), caviar only at B (100.00) | `[["a"],["a","b"],-100]`: savings can be negative (D-51) |
| 4 | no stores | every plan `null`, `byStoreCount` `[]`, savings `0` |

Not testable in the UI yet: see the end of M12.

## M12. Purchase optimisation with travel, and the ranking

Spec: TECH_SPEC 5.4. Decisions D-54 to D-57 (and D-47, D-52). With a home location each plan gets a
round trip from home through the stores it visits (ordered by `planRoute`):
`travelDistanceKm` = the route's total rounded to 2 decimals, `travelCost` = that distance x the cost
per km, rounded to cents, and `grandTotal` = items + travel. `storeIds` follow the route.

### M12.1 The golden basket with travel

The golden prices at the **real store locations** of `data/stores.csv` (the seeded app's
stores), home 29.2, -81.05 (near the town centre; an assumption for testing), 0.35 per km:

```bash
npx tsx tests/manual/optimize-travel.ts | diff tests/manual/optimize-travel.expected.md - && echo "M12.1 OK: no differences"
```

Expected: `M12.1 OK: no differences`, and in the output:

| Stores | Route (from home and back) | Items total | Distance | Travel cost | Grand total |
|---:|---|---:|---:|---:|---:|
| 1 | FreshMart | 135.51 | 4.33 km | 1.52 | 137.03 |
| 2 | FreshMart → GreenLeaf Market | 126.20 | 7.82 km | 2.74 | 128.94 |
| 3 | City Pantry → GreenLeaf Market → Corner Co-op | 119.97 | 11.22 km | 3.93 | **123.90** ← best |

Check by eye:
- **Travel cost = distance x 0.35, rounded**: 4.33 x 0.35 = 1.5155 -> 1.52; 11.22 x 0.35 = 3.927 -> 3.93.
- **Grand total = items + travel** in every row.
- **Travel changes the picks.** The table "free-travel winners, with the cost of reaching them" shows
  why: Sunrise alone is 0.90 cheaper on items than FreshMart but 1.37 dearer to reach (137.50 vs
  137.03); the free-travel 3-store plan (GreenLeaf, City Pantry, Sunrise: 119.36) costs 4.58 to reach
  and ends at 123.94, 4 cents more than the winner.
- The route of the winner, leg by leg: 3.02 + 2.68 + 3.60 km and 1.91 km back home. The legs shown add
  up to 11.21, the total is **11.22 km** (17 min): totals come from the unrounded legs (D-32).

Other settings: `--max 8` (the 6-store plan wins at 122.82, one cent below the 4-store plan: see
D-57); `--rate 0` (the free-travel picks come back: Sunrise; GreenLeaf + Sunrise; GreenLeaf, City
Pantry, Sunrise at 119.36); `--rate 2` (still 3 stores, but a closer trio: FreshMart → GreenLeaf →
City Pantry, 9.69 km, 141.36); `--home 29.18,-81.015` (next to Sunrise: Sunrise alone costs 0.05 to
reach, and the best plan is City Pantry → GreenLeaf → Sunrise at 122.95); `--walking` (same plans and
costs, durations about 8 times longer: 135 min for the winner).

### M12.2 The ranking and its tie-breaks

```bash
npx tsx tests/manual/optimize-ranking.ts | diff tests/manual/optimize-ranking.expected.md - && echo "M12.2 OK: no differences"
```

Expected: `M12.2 OK: no differences`; the last line is `RANKING SCENARIOS: 5 OK, 0 mismatched`. Each
scenario lists **every** candidate plan in ranking order, with the reason each ranks below the one
above. The ranking (spec 5.4), in order:

1. **Fewest items missing** (items no store of the plan sells). Decided first, before any price.
2. **Lowest grand total** (items + travel), in whole cents.
3. **Fewest stores.**
4. **Stores listed earliest** in the store list: the plans' store positions compared one by one,
   the first difference decides ({1st, 3rd} beats {2nd, 3rd}).

Within a plan, each item is bought at the plan's cheapest store for it; a tie goes to the store listed
first. Stores that end up buying nothing are dropped from the plan.

| Scenario | What to see |
|---|---|
| 1 | **A plan that cannot buy every item never beats one that can.** `near` costs 2.35 in total but has no coffee; `far` costs 26.00 (12.00 + 14.00 travel) and has everything: `far` is best, although it is 23.65 dearer. |
| 2 | With 2 stores allowed, near → far buys everything for 24.00 and beats far alone. |
| 3 | Four plans at 3.00: `c` alone wins (fewest stores); among the two-store plans, {a, b} beats {a, c} beats {b, c} (stores listed earliest). |
| 4 | {a, c} and {b, c} tie on total and count: {a, c} wins (a is listed before b). The three one-store plans tie at 8.00: `a` is `cheapestSingleStore`. |
| 5 | `far` saves 6.00 on items but the detour costs 7.00: `near` alone wins (102.70 vs 103.70). far and near → far tie at 103.70; far ranks higher (one store). |

### M12.3 What the result contains

| Field | Contains |
|---|---|
| `bestPlan` | The best plan with **at most** `maxStores` stores, by the ranking above. `null` only when there are no stores. |
| `cheapestSingleStore` | The best plan using **one** store, by the same ranking (so travel counts, and a store missing fewer items beats a cheaper one missing more: D-52). `null` only when there are no stores. |
| `byStoreCount` | For each number of stores k from 1 to `maxStores`, the best plan that **really buys from exactly k** stores, in increasing k. A k is missing when no set of k stores has every store buying something (e.g. two stores where one is never cheaper). Plans with no stores are never listed. |
| `savingsVsSingleStore` | `cheapestSingleStore.grandTotal - bestPlan.grandTotal` (can be negative: D-51). |
| `unpricedKeys` | Items with no catalog product, or sold by none of the stores: in no plan at all. |

Each plan (`ShoppingPlan`) has `storeIds` (in route order with a home), `stores` (what each store
buys, with unit price, line total and subtotal), `itemsTotal`, `travelDistanceKm`, `travelCost`,
`grandTotal`, `unavailableKeys` (items the plan cannot buy) and `route` (null without a home).

In the M12.1 example: `bestPlan` is the 3-store plan (123.90), `cheapestSingleStore` is FreshMart
(137.03), `byStoreCount` has the three rows of the table, and `savingsVsSingleStore` is 13.13.

**Travel time (D-57, decided).** Only money is ranked, so a much longer trip can win for a cent (6
stores, 30 min, vs 4 stores, 18 min, at `--max 8`). The product owner decided to keep the ranking
and **show the travel time of every option** so the user chooses. The data is already there (the
`Minutes` column of `optimize-travel.ts` is each option's `route.totalDurationMin`). This departs
from TECH_SPEC 7.2 (a Deviation); the product owner is updating the UI spec, and the plan page will
show it when it is built.

Not testable in the UI yet: the plan page (`/plan`) needs the API
(`GET /api/lists/:id/optimization`), and its components (`PlanSummary`, `StoreCountTable`,
`RouteMap`, ...) are still stubs.

## M13. Optimizer: timing, edge cases and brute-force cross-check

Spec: TECH_SPEC 5.4. Decisions D-48, D-57, D-58.

### M13.1 Timing (budget: 2 seconds)

```bash
npx tsx tests/manual/optimize-timing.ts
```

Expected: a table for the golden basket and for a worst case (every one of the 255 subsets visits
all its stores and needs its own route), 8 stores, 16 lines, maxStores 8, with a home; every row
`Under 2 s: yes`, exit 0. Numbers measured here (D-58): median about **35 ms**; first call of a
process 80-360 ms (JIT warm-up); the slowest single call seen was 1060 ms, once, while the machine
had heavy CPU steal. Your numbers will differ; anything in the tens of milliseconds is normal.

### M13.2 Edge cases a caller hits (nothing throws)

```bash
npx tsx tests/manual/optimize-edges.ts | diff tests/manual/optimize-edges.expected.md - && echo "M13.2 OK: no differences"
```

Expected: `M13.2 OK: no differences`; the last line is `EDGE CASES: 30 ran, 0 threw`. What each case
returns (the same without and with a home; with a home plans also carry a route):

| Case | Returns |
|---|---|
| no stores | `bestPlan` and `cheapestSingleStore` `null`, `byStoreCount` `[]`, savings 0, every item in `unpricedKeys` |
| no lines | plans with no stores and total 0 (not null); with a home a zero-length route; `byStoreCount` `[]` |
| an item nobody sells, sold only by a store not in the list, or whose only price is NaN | listed in `unpricedKeys`, in no plan; the other items are planned as usual |
| an item with no product | the same |
| every item unpriced | plans with no stores and total 0, every item in `unpricedKeys` |
| `maxStores` 0, -3, 0.5, -Infinity | treated as 1: one-store plans only |
| `maxStores` 10, Infinity (more than the 3 stores) | treated as 3 |

The one input that does throw is `maxStores` **NaN** (D-48): it cannot be clamped; the API answers 400
for a non-numeric `maxStores` before calling.

### M13.3 Cross-check against a brute force, for every maxStores

```bash
npx tsx tests/manual/optimize-bruteforce.ts | diff tests/manual/optimize-bruteforce.expected.md - && echo "M13.3 OK: no differences"
```

Expected: `M13.3 OK: no differences`; the last line is `BRUTE FORCE: 16 of 16 cases agree on every
field`. The instance (`tests/fixtures/optimizerSmall.ts`): 5 stores around home (North 1.11 km, East
2.22 km, South 1.67 km, Far 7.86 km, and West, the mirror image of East: same prices and distance,
listed last) and 8 items, including a price tie, a half-cent line (eggs x 1.5 at 1.99), an item only
two stores sell, an item with no product and one sold nowhere. The brute
force tries every assignment of items to stores and every visiting order and shares no code with
the optimizer. Check by eye that the two "best" columns are the same in every row, and:

- **Free travel**: Far alone (21.45) for 1 store; South + Far (21.09) for 2; East + South + Far
  (20.89) for 3 or more. With 4 stores allowed, the 4-store plan also costs 20.89, and the 3-store
  plan wins on fewer stores.
- **With a home**: Far alone (26.96 with travel) for 1 store; from 2 stores on, North + East (26.74)
  wins: close to home beats cheap but far. North + West costs exactly the same; East wins because it
  is listed first (the last tie-break).
- **maxStores -2 and 0** give the same as 1; **5 and 9** the same as 4.

## M14. Price feed files (data layer, iteration 1: inspection)

Spec: TECH_SPEC 4. Decisions D-59 to D-69. **Nothing in the data layer is implemented yet.** These
checks confirm what the feed files contain, because the next iterations (adapters, sync, seed) depend on
it. They need only `bash`, `grep`, `awk` and `diff`, with no `node_modules`. Every expected output
below was produced on this repository.

To save a log of any step, wrap it: `bash tests/run-logged.sh m14-3 bash -c '<command>'`.

### M14.1 Inventory

```bash
for d in data/mock-api/*/; do printf '%-14s %s\n' "$(basename "$d")" "$(ls "$d" | tr '\n' ' ')"; done
```

Expected: 8 folders (`budgetbasket citypantry cornercoop freshmart greenleaf harvest sunrise
valugrocer`). Each holds exactly `2026-10-19.csv 2026-10-26.csv 2026-11-02.csv 2026-11-09.csv`,
four weekly snapshots, all Mondays, and nothing else. Every folder matches one chain in
`data/stores.csv` (8 chains, **one store each**). All 32 files are UTF-8 with no BOM, LF line endings
and a final newline, and they contain no quotes or blank lines (so the CRLF, BOM and quoting rules of
TECH_SPEC 4.1 will need synthetic test inputs).

### M14.2 The three formats

```bash
awk -F, 'NR>1{print $1, $3}' data/stores.csv | while read -r c p; do
  printf '%-13s %-9s %s\n' "$c" "$p" "$(head -1 "data/mock-api/$c/2026-11-09.csv")"; done
```

Expected:

```
freshmart     standard  sku,product_name,price,regular_price,on_sale
valugrocer    standard  sku,product_name,price,regular_price,on_sale
greenleaf     standard  sku,product_name,price,regular_price,on_sale
harvest       cents     item_code;description;price_cents;promo_price_cents
citypantry    cents     item_code;description;price_cents;promo_price_cents
budgetbasket  cents     item_code;description;price_cents;promo_price_cents
cornercoop    flyer     SKU,Name,Unit Price,Sale?,Was
sunrise       flyer     SKU,Name,Unit Price,Sale?,Was
```

What the delivered files actually look like, format by format (one sale row and one regular row
each):

| Format | Sale row | Regular row | Observed conventions |
|---|---|---|---|
| `standard` | `GS-006,Large Eggs dozen,4.99,5.89,true` | `GS-001,Whole Milk 1 gal,3.20,3.20,false` | dollars, always 2 decimals, no `$`; `regular_price` always filled (equal to `price` when not on sale); flags only `true`/`false`; names exactly as in `products.csv` |
| `cents` | `GS-012;SALMON FILLET 1 LB;949;790` (pays 7.90, regular 9.49) | `GS-001;WHOLE MILK 1 GAL;360;` | integer cents; a trailing `;` keeps the empty promo cell (always 4 fields); descriptions are the catalog names in UPPER CASE |
| `flyer` | `GS-003,Chicken Breast 2 lb,$9.13,Y,$11.49` | `GS-001,Whole Milk 1 gal,$3.46,N,` | `$` and 2 decimals; only `Y`/`N`; `Was` is filled on every `Y` row and empty (trailing comma) on every `N` row |

### M14.3 Rows outside the catalog or outside the usual shape

```bash
echo "== rows that do not start with a catalog SKU (GS-001..GS-040)"
grep -nvE '^GS-0(0[1-9]|[1-3][0-9]|40)[,;]' data/mock-api/*/*.csv | grep -vE '\.csv:1:'
echo "== standard rows not shaped sku,name,d.dd,d.dd,true|false"
grep -nvE '^[^,]*,[^,]*,[0-9]+\.[0-9]{2},[0-9]+\.[0-9]{2},(true|false)$' data/mock-api/{freshmart,valugrocer,greenleaf}/*.csv | grep -vE '\.csv:1:'
echo "== cents rows not shaped code;desc;cents;[cents]"
grep -nvE '^[^;]*;[^;]*;[1-9][0-9]*;([1-9][0-9]*)?$' data/mock-api/{harvest,citypantry,budgetbasket}/*.csv | grep -vE '\.csv:1:'
echo "== flyer rows not shaped SKU,Name,\$d.dd,Y,\$d.dd or ...,N,"
grep -nvE '^[^,]*,[^,]*,\$[0-9]+\.[0-9]{2},(Y,\$[0-9]+\.[0-9]{2}|N,)$' data/mock-api/{cornercoop,sunrise}/*.csv | grep -vE '\.csv:1:'
echo "M14.3 done"
```

Expected (exactly these lines under the headings; the `cents` and `flyer` sections are empty), exit 0:

```
== rows that do not start with a catalog SKU (GS-001..GS-040)
data/mock-api/budgetbasket/2026-11-09.csv:38:GS-999;DISCONTINUED ITEM;499;
data/mock-api/valugrocer/2026-11-09.csv:38:,Mystery Item,3.50,3.50,false
data/mock-api/valugrocer/2026-11-09.csv:39:GS-099,Broken Price Item,abc,abc,false
== standard rows not shaped sku,name,d.dd,d.dd,true|false
data/mock-api/valugrocer/2026-11-09.csv:39:GS-099,Broken Price Item,abc,abc,false
== cents rows not shaped code;desc;cents;[cents]
== flyer rows not shaped SKU,Name,$d.dd,Y,$d.dd or ...,N,
M14.3 done
```

All three odd rows are in the **latest** snapshots, the ones `current_prices` will show. The three
older snapshots of every chain are clean. What will happen to each row (D-59, D-66):

| Row | What is wrong | Adapter | Sync |
|---|---|---|---|
| `valugrocer` 2026-11-09 line 38 `,Mystery Item,3.50,...` | empty SKU | skipped (counted) | nothing written |
| `valugrocer` 2026-11-09 line 39 `GS-099,...,abc,abc,false` | price `abc`; the SKU is not in the catalog either | skipped (counted) | nothing written |
| `budgetbasket` 2026-11-09 line 38 `GS-999;DISCONTINUED ITEM;499;` | well-formed, but the SKU is not in the catalog | **returned** (not skipped) | ignored (unknown SKU) |

### M14.4 Sale prices are consistent

```bash
awk -F, 'FNR>1 && $3 ~ /^[0-9.]+$/ { if (($5=="true" && $4+0<=$3+0) || ($5=="false" && $4+0!=$3+0)) print FILENAME":"FNR": "$0 }' data/mock-api/{freshmart,valugrocer,greenleaf}/*.csv
awk -F';' 'FNR>1 && $4!="" && $4+0>=$3+0 { print FILENAME":"FNR": "$0 }' data/mock-api/{harvest,citypantry,budgetbasket}/*.csv
awk -F, 'FNR>1 { p=substr($3,2)+0; w=substr($5,2)+0; if (($4=="Y" && w<=p) || ($4=="N" && $5!="")) print FILENAME":"FNR": "$0 }' data/mock-api/{cornercoop,sunrise}/*.csv
echo "M14.4 done"
```

Expected: only `M14.4 done`. On every sale row the regular price is strictly higher than the price
paid, and on every other row the two are equal (or there is no `Was` / promo). The normalisation
of D-65 is therefore never triggered by the delivered data, and the adapter tests will cover it with
synthetic rows.

### M14.5 The latest snapshot reproduces the golden spreadsheet

Prints the price paid for `GS-001` to `GS-016` at the 8 chains (in `GOLDEN_CHAINS` order) from the
2026-11-09 files, and compares it with `tests/fixtures/spreadsheet.ts`:

```bash
feed_table() {
  for c in freshmart valugrocer greenleaf harvest citypantry budgetbasket cornercoop sunrise; do
    awk -v chain="$c" 'FNR>1 {
        if (index($0, ";")) { split($0, f, ";"); p = (f[4] != "" ? f[4] : f[3]) / 100 }
        else { split($0, f, ","); p = f[3]; sub(/^\$/, "", p) }
        if (f[1] ~ /^GS-0(0[1-9]|1[0-6])$/) printf "%s %s %.2f\n", f[1], chain, p
      }' "data/mock-api/$c/2026-11-09.csv"
  done | sort -s -k1,1 | awk '{ row[$1] = row[$1] " " $3 } END { for (k in row) print k row[k] }' | sort
}
golden_table() {
  sed -n "s/.*sku: '\(GS-0[0-9]*\)'.*prices: \[\(.*\)\] },/\1 \2/p" tests/fixtures/spreadsheet.ts |
    awk '{ out = $1; for (i = 2; i <= NF; i++) { v = $i; sub(/,$/, "", v); out = out sprintf(" %.2f", v) } print out }'
}
feed_table
diff <(feed_table) <(golden_table) && echo "M14.5 OK: 128 prices identical"
```

Expected: a 16-row table starting `GS-001 3.20 2.99 3.21 3.60 3.19 3.12 3.46 4.01`, then
`M14.5 OK: 128 prices identical`. The `cents` prices are the promo when there is one (Harvest
salmon 7.90, not 9.49), so the golden numbers of TECH_SPEC 9 use **the price paid**. All 8 chains
sell all 16 golden SKUs.

### M14.6 Reference numbers for the next iterations (not testable yet)

Worked out by hand from the files. They become checks once the adapters (iteration 2) and the sync
(iteration 3) exist.

Catalog coverage: each chain sells 34 to 37 of the 40 products, with the same SKU set in all four
weeks. The only change is `GS-999`, which appears at Budget Basket on 2026-11-09. Every product is
sold by at least 5 chains.

| Chain | Provider | Rows per snapshot (parsed / skipped) | `rows_ingested` after one sync (4 snapshots x 1 store) |
|---|---|---|---|
| freshmart | standard | 37 / 0 | 148 |
| valugrocer | standard | 36 / 0, and **36 / 2** on 2026-11-09 | 144 |
| greenleaf | standard | 35 / 0 | 140 |
| harvest | cents | 34 / 0 | 136 |
| citypantry | cents | 37 / 0 | 148 |
| budgetbasket | cents | 36 / 0, and **37 / 0** on 2026-11-09 (`GS-999` parsed, not ingested) | 144 |
| cornercoop | flyer | 35 / 0 | 140 |
| sunrise | flyer | 34 / 0 | 136 |
| **Total** | | | **1136** `price_history` rows; **284** `current_prices` rows |

Price drops of 10% or more between 2026-11-02 and 2026-11-09 are what `detectDeals` will report at
the default threshold once prices are synced. There are 9:

| Chain | Product | 11-02 | 11-09 | Drop | On sale |
|---|---|---|---|---|---|
| cornercoop | GS-003 Chicken Breast 2 lb | 11.49 | 9.13 | 20.54% | yes |
| greenleaf | GS-008 Butter 1 lb | 4.79 | 3.90 | 18.58% | yes |
| harvest | GS-012 Salmon Fillet 1 lb | 9.49 | 7.90 | 16.75% | yes |
| freshmart | GS-006 Large Eggs dozen | 5.89 | 4.99 | 15.28% | yes |
| sunrise | GS-010 Toilet Paper 12 rolls | 10.49 | 8.90 | 15.16% | yes |
| sunrise | GS-001 Whole Milk 1 gal | 4.69 | 4.01 | 14.50% | yes |
| budgetbasket | GS-005 Cheddar Cheese 1 lb | 9.29 | 7.99 | 13.99% | no |
| valugrocer | GS-016 Pasta Sauce 24 oz | 4.99 | 4.30 | 13.83% | no |
| citypantry | GS-011 Bananas 1 lb | 5.79 | 4.99 | 13.82% | no |

Note: TECH_SPEC 6.3 gives as an example the notification "Butter 1 lb is 22% cheaper at GreenLeaf
Market", with $5.00 and $3.90. The feeds give 4.79 to 3.90, so the real notification will say
**19%** and **$4.79**. The spec's figures are only an example and should not be used as expected
values.

## M15. The `standard` feed adapter (`standardProvider`)

Spec: TECH_SPEC 4 and 4.1. Decisions D-60 to D-66 and D-70 to D-72. Files:
`server/src/providers/types.ts` (`ProviderPriceRow`, `ProviderParseResult`, `PriceProvider`),
`server/src/providers/standard.ts` (`standardProvider`), `server/src/providers/parse.ts` (shared
rules, internal). Tests: `server/src/providers/__tests__/standard.test.ts`.

Not testable yet: `cents` and `flyer` feeds, `getProvider`, `fetchChainFeed`, and anything in the
database or the UI (no sync yet, so no prices reach `price_history`).

### M15.1 The unit tests, listed by name

```bash
bash tests/run-logged.sh standard-verbose npx jest --selectProjects unit --testPathPattern server/src/providers/__tests__/standard --verbose
```

Expected: `Tests: 119 passed, 119 total` (118 in iteration 2; D-74 split one test into two in iteration 4).
The first group, **"standardProvider: the requested
cases"**, has one test for each case the product owner asked for. Each checks the whole result
(`rows` and `skipped`), not just one field:

| Test | Input (after the header) | Result |
|---|---|---|
| a normal row | `GS-001,Whole Milk 1 gal,3.20,3.20,false` | 1 row: 3.20 / 3.20, not on sale; 0 skipped |
| a sale row | `GS-006,Large Eggs dozen,4.99,5.89,true` | price 4.99 (paid), regularPrice 5.89, on sale |
| an empty regular price | `GS-008,Butter 1 lb,5.99,,false` (and `,true`) | regularPrice = price = 5.99 |
| a blank SKU | `,Mystery Item,3.50,3.50,false` (and a SKU of spaces) | 0 rows, 1 skipped |
| a non-numeric price | `abc`, `n/a`, empty | 0 rows, 1 skipped |
| a zero price | `0`, `0.00` | 0 rows, 1 skipped |
| an unrecognised sale flag | `maybe`, `on sale` | 0 rows, 1 skipped |
| a short row | `GS-001,Whole Milk 1 gal,3.20,3.20` (no `on_sale` cell), `GS-001` | 0 rows, 1 skipped |
| the wrong header | `cost` instead of `price` (2 rows); a `cents` feed | 0 rows, every data row skipped (2; 1) |
| an empty feed | `''` | `{ rows: [], skipped: 0 }` |
| mixed feed | 3 good and 5 bad rows | the 3 good rows in file order, 5 skipped |

The other groups cover amounts, flags, sale normalisation, SKUs, the header, the file shape (CRLF,
BOM, quotes, blank lines), "never throws" (including 300 random feeds) and the delivered files. The
test titles say what each one checks.

The tests were also checked against deliberate bugs: `bash logs/tests/standard-mutations.sh`
(a local script in the git-ignored `logs/`) breaks the adapter in 17 ways, one at a time, and
restores it afterwards. Every one makes at least one test fail (`survivors: 0`); see
`logs/tests/*-standard-mutations.log`.

### M15.2 The delivered `standard` feeds

```bash
npx tsx tests/manual/feed.ts --summary data/mock-api/{freshmart,valugrocer,greenleaf}/*.csv \
  | diff tests/manual/feed-standard-summary.expected.md - && echo "M15.2a OK: no differences"
npx tsx tests/manual/feed.ts data/mock-api/valugrocer/2026-11-09.csv \
  | diff tests/manual/feed-valugrocer-2026-11-09.expected.md - && echo "M15.2b OK: no differences"
```

Expected: both `OK` lines. The summary matches M14.6. FreshMart has 37 rows in every week,
ValuGrocer 36 and GreenLeaf 35, and only `valugrocer/2026-11-09.csv` has skipped rows (2). To see
them:

```bash
npx tsx tests/manual/feed.ts data/mock-api/valugrocer/2026-11-09.csv | tail -4
```

Expected (since iteration 5 each line also shows the reason the adapter logged, M18):

```
Skipped lines (2):
- line 38: `,Mystery Item,3.50,3.50,false`: empty_sku, SKU is empty
- line 39: `GS-099,Broken Price Item,abc,abc,false`: invalid_price, price "abc" is not a positive amount
```

The tool also prints the execution log on stderr while it runs. Add `LOG_CONSOLE=false` in front
of the command to see only its report.

The expected files were not just copied from the tool. Before they were saved, all 432 rows of the
12 files were compared field by field with an independent Python parser from iteration 1
(`logs/tests/*-standard-xcheck-independent.log`): 0 differences. The 2026-11-09 prices of
`GS-001` to `GS-016` are also checked against `tests/fixtures/spreadsheet.ts` by the unit tests.

### M15.3 Exploratory checks (type your own feed)

Pipe any text into the tool with `--provider standard -`. Set `H` first:

```bash
H='sku,product_name,price,regular_price,on_sale'
printf "$H\r\nGS-001,Milk,\$4.01,\$4.69,TRUE\r\n" | npx tsx tests/manual/feed.ts --provider standard -
```

| # | What to pipe in (`printf "..."`) | Expected | Why |
|---|---|---|---|
| 1 | `$H\r\nGS-001,Milk,\$4.01,\$4.69,TRUE\r\n` | 1 row: 4.01 / 4.69, on sale | CRLF, `$` prefix and upper-case flags are accepted (D-60, D-63, D-64) |
| 2 | `$H\nGS-001,Milk,1.999,,false\n` | 0 rows, 1 skipped (line 2) | at most two decimals (D-63) |
| 3 | `$H\nGS-001,Milk,3.00,2.00,true\n` | 1 row: 3.00 / **3.00**, on sale | on sale, regular below price: raised to the price (D-65) |
| 4 | `$H\nGS-001,Milk,3.00,3.50,false\n` | 1 row: 3.00 / **3.00**, not on sale | not on sale: regular = price (D-65) |
| 5 | `$H\nGS-001,Milk,3.20,3.20\n` | 0 rows, 1 skipped | too few fields (D-62) |
| 6 | `PRICE,On_Sale,SKU,Regular_Price\n3.20,no,GS-001,\n` | 1 row: 3.20 / 3.20, not on sale | header matched ignoring case and order; `product_name` optional (D-61) |
| 7 | `item_code;description;price_cents;promo_price_cents\nGS-001;MILK;360;\n` | 0 rows, 1 skipped | a `cents` feed lacks the standard columns: every row skipped |
| 8 | (nothing: `printf ''`) | 0 rows, 0 skipped | empty feed |
| 9 | the whole command: `printf '%s\n' "$H" '"GS-001","Milk, whole",3.20,3.20,false' \| npx tsx tests/manual/feed.ts --provider standard -` | 1 row: 3.20 / 3.20 | quoted fields; the comma inside the name is data (D-60) |
| 10 | `$H\nGS-001,Milk,100000000.00,,false\nGS-002,Oil,99999999.99,,false\n` | 1 row (GS-002), 1 skipped (line 2) | largest amount 99,999,999.99 (D-70) |

Everything skipped is listed under `Skipped lines` with its line number. `parse` never throws: if
you manage to make the tool crash with a stack trace that starts in `server/src/providers`, that is
a bug.

## M16. The `cents` feed adapter (`centsProvider`)

Spec: TECH_SPEC 4 and 4.1. Decisions D-60 to D-66 and D-70 to D-73. File:
`server/src/providers/cents.ts`. Tests: `server/src/providers/__tests__/cents.test.ts`.

Format: `item_code;description;price_cents;promo_price_cents`, separated by semicolons, amounts in
whole cents. **The promo column changes what `price_cents` means:**

| Promo cell | `price` (what you pay) | `regularPrice` | `onSale` |
|---|---|---|---|
| empty | `price_cents` / 100 | same as `price` | no |
| a positive whole number | promo / 100 | `price_cents` / 100 (raised to the price if the promo is not lower, D-65) | yes |
| anything else (`7.90`, `0`, `abc`) | row skipped and counted (D-73) | | |

Not testable yet: `flyer` feeds, `getProvider`, `fetchChainFeed`, the database and the UI.

### M16.1 The unit tests

```bash
bash tests/run-logged.sh cents-verbose npx jest --selectProjects unit --testPathPattern server/src/providers/__tests__/cents --verbose
```

Expected: `Tests: 72 passed, 72 total`. The first group, **"centsProvider: the requested cases"**:

| Test | Input (after the header) | Result |
|---|---|---|
| CRLF line endings | milk and salmon lines ending in `\r\n` | both rows; the `\r` does not end up in the empty promo cell |
| a promo row | `GS-012;SALMON FILLET 1 LB;949;790` | price 7.90, regularPrice 9.49, on sale |
| cents given as `3.99` | `GS-001;WHOLE MILK 1 GAL;3.99;` (and with a promo) | 0 rows, 1 skipped |
| a bad promo | promo `abc`, `7.90`, `0`, `-790`, `n/a` | 0 rows, 1 skipped each (not read as "no promo") |
| a blank item code | `;WHOLE MILK 1 GAL;360;` (and a code of spaces) | 0 rows, 1 skipped |
| a zero price | `0`, `000`, and `0` with a promo | 0 rows, 1 skipped |
| mixed feed | 3 good and 5 bad rows | the 3 good rows in file order, 5 skipped |

The next group shows the column-meaning rule directly: `949;` gives 9.49 not on sale, and `949;790`
gives 7.90 with a regular price of 9.49. It also covers a promo equal to `price_cents` (on sale, no
discount) and a promo above it (the promo is paid, as the product owner decided).

Deliberate-bug check: `bash logs/tests/cents-mutations.sh` breaks `cents.ts` in 11 ways (for
example the two columns swapped, a bad promo read as "no promo", `price_cents` read as dollars, a
comma delimiter) and every one makes tests fail (`survivors: 0`; `logs/tests/*-cents-mutations.log`).

### M16.2 Sale rows in a real file: the raw line next to what the adapter returns

```bash
npx tsx tests/manual/feed.ts --raw --sku GS-012 --sku GS-040 --sku GS-001 data/mock-api/harvest/2026-11-09.csv
```

Expected:

| line | raw text | sku | price | regularPrice | onSale |
|---|---|---|---|---|---|
| 2 | `GS-001;WHOLE MILK 1 GAL;360;` | GS-001 | 3.60 | 3.60 | no |
| 13 | `GS-012;SALMON FILLET 1 LB;949;790` | GS-012 | 7.90 | 9.49 | yes |
| 35 | `GS-040;BABY WIPES 72 COUNT;811;705` | GS-040 | 7.05 | 8.11 | yes |

followed by `Whole file: 34 rows (4 on sale), 0 skipped`. Check by eye that the **last** number of
each sale line is the price and the one before it is the regular price. The salmon's 7.90 is the
Harvest price in the golden spreadsheet (TECH_SPEC 9), which uses the price paid. Try other sale
rows: `GS-030` and `GS-036` at `citypantry`, and `GS-035` and `GS-040` at `budgetbasket`
(2026-11-09).

### M16.3 The delivered `cents` feeds

```bash
npx tsx tests/manual/feed.ts --summary data/mock-api/{harvest,citypantry,budgetbasket}/*.csv \
  | diff tests/manual/feed-cents-summary.expected.md - && echo "M16.3a OK: no differences"
npx tsx tests/manual/feed.ts --raw data/mock-api/harvest/2026-11-09.csv \
  | diff tests/manual/feed-harvest-2026-11-09-raw.expected.md - && echo "M16.3b OK: no differences"
```

Expected: both `OK` lines. Harvest has 34 rows in every week, City Pantry 37, and Budget Basket 36,
then 37 on 2026-11-09: `GS-999` is well-formed, so it is returned (the sync will ignore it because
it is not in the catalog). Nothing is skipped in any `cents` file. Before the expected files were
saved, all 429 rows were compared field by field with the independent Python parser from iteration 1:
0 differences (`logs/tests/*-cents-xcheck-independent.log`).

### M16.4 Exploratory checks (type your own feed)

```bash
H='item_code;description;price_cents;promo_price_cents'
printf "$H\r\nGS-012;SALMON;949;790\r\nGS-001;MILK;360;\r\n" | npx tsx tests/manual/feed.ts --raw --provider cents -
```

| # | What to pipe in (`printf "..."`) | Expected | Why |
|---|---|---|---|
| 1 | `$H\r\nGS-012;SALMON;949;790\r\nGS-001;MILK;360;\r\n` | 7.90 / 9.49 on sale; 3.60 / 3.60 not on sale | CRLF; the promo changes the meaning |
| 2 | `$H\nGS-001;MILK;3.99;\n` | skipped | cents must be whole numbers |
| 3 | `$H\nGS-012;SALMON;949;7.90\n` | skipped | bad promo |
| 4 | `$H\n;MILK;360;\n` | skipped | blank item code |
| 5 | `$H\nGS-001;MILK;0;\n` | skipped | zero price |
| 6 | `$H\nGS-001;MILK;360\n` | skipped | no trailing `;`: too few fields (D-62) |
| 7 | `$H\nGS-012;SALMON;790;949\n` | 9.49 / 9.49 on sale | a promo above the regular price is still what you pay (D-65) |
| 8 | `$H\nGS-012;SALMON;949;949\n` | 9.49 / 9.49 on sale | a promo equal to the regular price: on sale, no discount |
| 9 | `sku,product_name,price,regular_price,on_sale\nGS-001,Milk,3.20,3.20,false\n` | skipped | a `standard` file has none of the `cents` columns |
| 10 | `$H\nGS-001;MILK, WHOLE;360;\n` | 3.60 / 3.60 | a comma is data in this format |

## M17. The `flyer` feed adapter and `getProvider`

Spec: TECH_SPEC 4 and 4.1. Decisions D-60 to D-66, D-68 and D-70 to D-74. Files:
`server/src/providers/flyer.ts` (`flyerProvider`), `server/src/providers/index.ts` (`getProvider`).
Tests: `server/src/providers/__tests__/flyer.test.ts`, `index.test.ts`.

Format: `SKU,Name,Unit Price,Sale?,Was`, comma-separated, prices like `$4.01` (the `$` is
optional). `Unit Price` is what you pay:

| `Sale?` | `Was` | `price` | `regularPrice` | `onSale` |
|---|---|---|---|---|
| `Y` (or `y`, `yes`, `true`, `1`) | `$11.49` | unit price | 11.49 (raised to the price if lower, D-65) | yes |
| `Y` | empty | unit price | **= price** (spec) | yes |
| `N` (or `n`, `no`, `false`, `0`, empty) | empty or a valid amount | unit price | = price (a `Was` is ignored, D-65) | no |
| any | present but invalid (`abc`, `$0.00`, `11,49`) | row skipped and counted | | |
| anything else (`maybe`) | | row skipped and counted | | |

A row without its `Was` cell (`GS-001,Milk,$3.46,N`, no trailing comma) is skipped (D-62, product
owner decision). No delivered file has a sale without a `Was`, or a `Was` on a non-sale row, so
those cases are tested with inline feeds only.

Not testable yet: `fetchChainFeed`, the database and the UI.

### M17.1 The unit tests

```bash
bash tests/run-logged.sh flyer-index-verbose npx jest --selectProjects unit --testPathPattern 'server/src/providers/__tests__/(flyer|index)' --verbose
```

Expected: `Tests: 106 passed, 106 total` (flyer 67, index 39). The requested `flyer` cases, in
**"flyerProvider: the requested cases"**:

| Test | Input (after the header) | Result |
|---|---|---|
| a sale with no "was" price | `GS-003,Chicken Breast 2 lb,$9.13,Y,` (and a `Was` of spaces) | on sale, price 9.13, regularPrice 9.13 |
| a bad "was" | `abc`, `n/a`, `$1.999`, `$0.00`, `$-11.49`, `$ 11.49`, `"$11,49"`, each with `Y` and with `N` | skipped and counted (14 cases) |
| a bad flag | `maybe`, `S`, `sale`, `Y/N`, `?`, `YN`, `2` | skipped and counted |
| a non-numeric price | `abc`, `$abc`, `n/a`, `$`, empty, `FREE`, `$4.01.5` | skipped and counted |
| mixed feed | 3 good rows and 6 bad ones | the 3 good rows in file order, 6 skipped |

`getProvider`, in **"getProvider: unknown ids throw ..."**: each of 25 string ids throws an
`Error` whose message starts with `Unknown price provider` and quotes the id. The ids are near
misses (`Standard`, `' standard'`), every key inherited from `Object.prototype` (`toString`,
`constructor`, `__proto__`, `hasOwnProperty`, ...) and the `Map` methods (`get`, `has`, `size`).
Seven non-string ids also throw that `Error`, never a `TypeError`, including `['standard']` and an
object whose `toString()` returns `'cents'`.

### M17.2 Why a `Map`: the evidence

```bash
npx tsx logs/tests/getprovider-naive-vs-map.ts
```

(A local script in the git-ignored `logs/`.) It runs the same ids through a naive plain-object
registry and through `getProvider`:

| id | plain-object registry | getProvider (Map) |
|---|---|---|
| `"flyer"` | returns adapter "flyer" | returns adapter "flyer" |
| `"toString"` | returns a FUNCTION (toString) | throws Error: Unknown price provider "toString" (known: standard, cents, flyer) |
| `"constructor"` | returns a FUNCTION (Object) | throws Error: Unknown price provider "constructor" ... |
| `"__proto__"` | returns [object Object] | throws Error: Unknown price provider "__proto__" ... |
| `"hasOwnProperty"` | returns a FUNCTION (hasOwnProperty) | throws Error: ... |
| `["standard"]` (array) | returns adapter "standard" | throws Error: Unknown price provider (object) ... |
| `Symbol("x")` | throws TypeError: Cannot convert a Symbol value to a string | throws Error: Unknown price provider (symbol) ... |

and then `naive, then .parse(): TypeError: naiveGetProvider(...).parse is not a function`. With the
naive registry, a chain whose provider is `toString` would get past the lookup and crash later,
inside the sync, with a message that does not name the provider. TECH_SPEC 4.2 requires the failed
run's message to contain the provider id.

From the manual tool (any feed file):

```bash
npx tsx tests/manual/feed.ts --provider toString data/mock-api/sunrise/2026-11-09.csv; echo "exit $?"
```

Expected: `data/mock-api/sunrise/2026-11-09.csv: Unknown price provider "toString" (known: standard,
cents, flyer)`, then `exit 1`. Try `constructor`, `Flyer` and `' flyer'` too: all unknown.

### M17.3 Sale rows in a real file: the raw line next to what the adapter returns

```bash
npx tsx tests/manual/feed.ts --raw --sku GS-001 --sku GS-003 --sku GS-018 data/mock-api/cornercoop/2026-11-09.csv
```

Expected:

| line | raw text | sku | price | regularPrice | onSale |
|---|---|---|---|---|---|
| 2 | `GS-001,Whole Milk 1 gal,$3.46,N,` | GS-001 | 3.46 | 3.46 | no |
| 4 | `GS-003,Chicken Breast 2 lb,$9.13,Y,$11.49` | GS-003 | 9.13 | 11.49 | yes |
| 19 | `GS-018,Roma Tomatoes 1 lb,$2.48,Y,$2.85` | GS-018 | 2.48 | 2.85 | yes |

followed by `Whole file: 35 rows (4 on sale), 0 skipped`. The chicken at 9.13 is Corner Co-op's
price in the golden spreadsheet, and the biggest deal of the week (-20.54%, M14.6).

### M17.4 The delivered `flyer` feeds

```bash
npx tsx tests/manual/feed.ts --summary data/mock-api/{cornercoop,sunrise}/*.csv \
  | diff tests/manual/feed-flyer-summary.expected.md - && echo "M17.4a OK: no differences"
npx tsx tests/manual/feed.ts --raw data/mock-api/cornercoop/2026-11-09.csv \
  | diff tests/manual/feed-cornercoop-2026-11-09-raw.expected.md - && echo "M17.4b OK: no differences"
```

Expected: both `OK` lines. Corner Co-op has 35 rows in every week and Sunrise 34; nothing is
skipped. Before the expected files were saved, all 276 rows were compared field by field with the
independent Python parser from iteration 1: 0 differences (`logs/tests/*-flyer-xcheck-independent.log`).

### M17.5 Exploratory checks (type your own feed)

In `printf "..."`, write `\$` for a literal dollar sign.

```bash
H='SKU,Name,Unit Price,Sale?,Was'
printf "$H\nGS-003,Chicken,\$9.13,Y,\n" | npx tsx tests/manual/feed.ts --raw --provider flyer -
```

| # | What to pipe in | Expected | Why |
|---|---|---|---|
| 1 | `$H\nGS-003,Chicken,\$9.13,Y,\n` | 9.13 / 9.13, on sale | a sale with no `Was` (spec) |
| 2 | `$H\nGS-003,Chicken,\$9.13,Y,abc\n` | skipped | bad `Was` |
| 3 | `$H\nGS-003,Chicken,\$9.13,maybe,\$11.49\n` | skipped | bad flag |
| 4 | `$H\nGS-001,Milk,\$abc,N,\n` | skipped | non-numeric price |
| 5 | `$H\nGS-001,Milk,\$3.46,N,\$4.00\n` | 3.46 / 3.46, not on sale | a `Was` on a non-sale row is ignored (D-65) |
| 6 | `$H\nGS-001,Milk,\$3.46,N\n` | skipped | no `Was` cell: too few fields (D-62) |
| 7 | `$H\nGS-003,Chicken,\$9.13,Y,11,49\n` | skipped | an unquoted decimal comma makes an extra cell (D-74), so this is not read as $11 |
| 8 | `$H\r\nGS-003,Chicken,9.13,y,11.49\r\n` | 9.13 / 11.49, on sale | CRLF, no `$`, lower-case flag |
| 9 | `$H\nGS-003,Chicken,\$9.13,Y,\$8.00\n` | 9.13 / 9.13, on sale | `Was` below the price is raised to it (D-65) |

### M17.6 The deliberate-bug check

```bash
bash logs/tests/flyer-index-mutations.sh
```

(A local script in the git-ignored `logs/`; it restores every file it touches.) It breaks
`flyer.ts`, `getProvider` and the D-74 rule in 19 ways. Examples: a sale with no `Was` skipped, a
bad `Was` ignored, `Was` read as the price paid, a plain-object lookup, case-insensitive or trimmed
ids, a message without the `Unknown price provider` prefix. Expected last line: `unexpected
survivors: 0; expected survivors (allowed by the spec): 1`. The allowed one throws a `RangeError`
instead of a plain `Error`. The spec only asks for "an `Error`", and a `RangeError` is one, so the
tests deliberately do not pin the class.

## M18. Execution logs for feed ingestion

Spec: none (product owner's rule, iteration 5: *"always implement logs"*). Decisions D-74 to D-80. Files:
`server/src/logger.ts` (the logger), `server/src/providers/parse.ts` (what the adapters log, and
line numbers), `server/src/providers/index.ts` (`getProvider` logs unknown ids). Tests:
`server/src/__tests__/logger.test.ts`, `server/src/providers/__tests__/logging.test.ts` and
`parse.test.ts`. Where the logs go and how to read them: section 0.4.

What is logged (D-77), per feed file:

| Event | Level | When | Main fields |
|---|---|---|---|
| `row_skipped` | warn | every malformed row | `source`, `line`, `reason`, `detail`, `raw` |
| `row_adjusted` | warn | a row normalised by D-65 (regular price raised or ignored) | `line`, `sku`, `raw` |
| `header_invalid` | error | the header lacks required columns (every row is lost) | `missing`, `header`, `skipped` |
| `feed_empty` / `input_not_text` | warn | no header line / not text | |
| `feed_parsed` | info | once per file | `rows`, `skipped`, `adjusted`, `onSale`, `durationMs` |
| `row_parsed` | debug | each row read | `line`, `raw`, `sku`, `price`, `regularPrice`, `onSale` |
| `unknown_provider` | error | `getProvider` with an unknown id, before it throws | `id`, `known` |

Reason codes: `too_few_fields`, `extra_cells` (D-74), `empty_sku`, `invalid_price`,
`invalid_regular_price`, `invalid_promo`, `invalid_was`, `invalid_flag`.

### M18.1 The unit tests

```bash
bash tests/run-logged.sh logging-verbose npx jest --selectProjects unit --testPathPattern '(logger|providers/__tests__/(logging|parse))' --verbose
```

Expected: `Tests: 45 passed, 45 total` (logger 14, logging 24, parse 7). Look for:

- **"a skipped row is logged with its line number and reason"**: one test per format covers every
  reason code, checking line, reason and raw text. One test checks a whole record field by field.
  Another checks that the number of `row_skipped` records equals `skipped`.
- **"line numbers follow the file"**: blank lines, CRLF and a quoted name spanning two lines still
  give the line an editor shows.
- **"splitRecords ... on random text"**: on 3,000 random texts, splitting with line numbers never
  changes what `parseCsv` returns (D-75).
- **"the delivered feeds"**: all 32 files at the warn level log exactly the two known ValuGrocer
  rows, nothing else.
- **"tests not silent"**, **"a folder that cannot be written"**, **"a sink that throws"**: logging
  never breaks ingestion and never writes files during tests.

### M18.2 A skipped line in the execution log

Use a throwaway log folder so you see exactly what one run writes:

```bash
rm -rf /tmp/gs-m18 && LOG_DIR=/tmp/gs-m18 LOG_CONSOLE=false npx tsx tests/manual/feed.ts --summary data/mock-api/valugrocer/2026-11-09.csv
ls /tmp/gs-m18; wc -l /tmp/gs-m18/*.log
grep -h '"event":"row_skipped"' /tmp/gs-m18/grocerysave-*.log
```

Expected: the summary line `... 36 rows (1 on sale), 2 skipped`. Then one file,
`grocerysave-<today>.log`, with 3 lines (two `row_skipped` and one `feed_parsed`), and these two
records (your `time` differs):

```
{"time":"...","level":"warn","component":"app.providers.standard","event":"row_skipped","message":"data/mock-api/valugrocer/2026-11-09.csv line 38 skipped: SKU is empty","provider":"standard","source":"data/mock-api/valugrocer/2026-11-09.csv","line":38,"reason":"empty_sku","detail":"SKU is empty","raw":",Mystery Item,3.50,3.50,false"}
{"time":"...","level":"warn","component":"app.providers.standard","event":"row_skipped","message":"data/mock-api/valugrocer/2026-11-09.csv line 39 skipped: price \"abc\" is not a positive amount","provider":"standard","source":"data/mock-api/valugrocer/2026-11-09.csv","line":39,"reason":"invalid_price","detail":"price \"abc\" is not a positive amount","raw":"GS-099,Broken Price Item,abc,abc,false"}
```

Check the line numbers against the file: `sed -n '38,39p' data/mock-api/valugrocer/2026-11-09.csv`.

### M18.3 All 32 delivered files: only the known problems

```bash
LOG_LEVEL=warn LOG_DIR= npx tsx tests/manual/feed.ts --summary data/mock-api/*/*.csv 2>&1 >/dev/null
```

(`2>&1 >/dev/null` keeps the log on stderr and drops the report.) Expected: exactly two `WARN`
lines, for `valugrocer/2026-11-09.csv` lines 38 (`SKU is empty`) and 39 (`price "abc" is not a
positive amount`). Budget Basket's `GS-999` is a valid row, so nothing is logged for it (the sync
will decide what to do with unknown SKUs).

### M18.4 Every reason, from your own feed

```bash
H='SKU,Name,Unit Price,Sale?,Was'
printf "$H\nGS-003,Chicken,\$9.13,Y,11,49\nGS-001,\"Milk\nwhole\",\$3.46,N,\$4.00\n\n,x,\$1,N,\n" \
  | LOG_DIR= npx tsx tests/manual/feed.ts --raw --provider flyer -
```

Expected on stdout: line 2 `**skipped** (extra_cells)`, line 3 (the quoted name spans lines 3-4)
`GS-001 3.46 3.46 no`, and line 6 `**skipped** (empty_sku)`. Line 5 is blank and not a row. On
stderr:

```
... WARN  app.providers.flyer row_skipped: stdin line 2 skipped: 1 non-empty cell(s) beyond the 5 header columns ("49") {...}
... WARN  app.providers.flyer row_adjusted: stdin line 3 (GS-001): regular price 4.00 differs from the price 3.46 on a row not on sale: ignored {...}
... WARN  app.providers.flyer row_skipped: stdin line 6 skipped: SKU is empty {...}
... INFO  app.providers.flyer feed_parsed: stdin: 1 row (0 on sale), 2 skipped, 1 adjusted {...}
```

Try the other reasons by changing the data line: `$abc` (invalid_price), `maybe` as the flag
(invalid_flag), `abc` as `Was` (invalid_was), or drop the trailing comma (too_few_fields).

### M18.5 A whole file lost: the header does not match

```bash
LOG_DIR= npx tsx tests/manual/feed.ts --provider standard --summary data/mock-api/harvest/2026-11-09.csv 2>&1 >/dev/null
```

Expected: one `ERROR ... header_invalid: data/mock-api/harvest/2026-11-09.csv line 1: the header
lacks "sku", "price", "regular_price", "on_sale"; all 34 data rows skipped (lines 2-35)`, then the
`INFO ... feed_parsed: ... 0 rows, 34 skipped` summary. There is one record for the header, not 34
row warnings.

### M18.6 Unknown provider

```bash
LOG_DIR= npx tsx tests/manual/feed.ts --provider toString data/mock-api/sunrise/2026-11-09.csv
```

Expected: `ERROR app.providers unknown_provider: Unknown price provider "toString" (known: standard,
cents, flyer) {"id":"toString","known":["standard","cents","flyer"]}` on stderr, then the tool's own
line with the same message, and exit code 1.

### M18.7 Settings

| Command (prefix to `npx tsx tests/manual/feed.ts --summary data/mock-api/valugrocer/2026-11-09.csv`) | Expected |
|---|---|
| `LOG_LEVEL=debug LOG_DIR=` | stderr: 36 `DEBUG row_parsed`, 2 `WARN row_skipped`, 1 `INFO feed_parsed` |
| `LOG_LEVEL=silent LOG_DIR=/tmp/gs-silent` | only the report; nothing on stderr; `/tmp/gs-silent` is not created |
| `LOG_CONSOLE=false` | only the report on the terminal; the records still go to `logs/app/` |
| `LOG_DIR=/tmp/not-a-dir/logs` (after `touch /tmp/not-a-dir`) | one line `[logger] cannot write log files in /tmp/not-a-dir/logs: ENOTDIR ...; file logging disabled`, then the usual stderr records and the report; exit 0. A broken log folder never stops ingestion |

### M18.8 Tests do not write execution logs

```bash
mv logs/app /tmp/gs-app-logs-kept 2>/dev/null; npm run -s test:unit > /dev/null 2>&1; ls logs; mv /tmp/gs-app-logs-kept logs/app 2>/dev/null
```

Expected: `ls` prints only `tests`, with no `app` folder (D-79). Your execution logs are moved
aside for the test run and put back afterwards.

### M18.9 The deliberate-bug checks

```bash
for s in standard-mutations cents-mutations flyer-index-mutations logging-mutations; do bash tests/run-logged.sh $s bash logs/tests/$s.sh | tail -3; done
```

(Local scripts in the git-ignored `logs/tests/`. They take about 15 minutes in total and restore
every file they touch.) Each script breaks the code in many small ways, one at a time, and checks
that a test fails. `logging-mutations.sh` has 19 logging bugs: skipped rows not logged, a line number
off by one, newlines inside quotes not counted, `header_invalid` demoted to debug, tests no longer
silent, and so on. Expected for each script: `survivors: 0` (for `flyer-index`: `unexpected
survivors: 0; expected survivors (allowed by the spec): 1`) and `patterns not found or no result: 0`.
Since iteration 7, a mutation whose Jest run prints no result line is reported as `NO-RESULT` and also
fails the script (D-81). Since iteration
5, a bug whose search text no longer matches the code is reported as `NOT-APPLIED` and fails the
script; before, it was silently counted as a survivor.

The scripts run Jest with `LOG_DIR=/tmp/gs-mutation-logs` (D-81). One of the logging bugs makes
the tests log like production, and without that setting it would fill `logs/app/` with about 6,000
test records, which happened twice in iteration 5. After running them, `wc -l logs/app/*.log` should be
unchanged.

## M19. The mocked supermarket API: `fetchChainFeed`

Spec: TECH_SPEC 4.1 (now complete). Decisions D-67, D-80, D-82, D-83. File:
`server/src/providers/index.ts` (`fetchChainFeed`, `FeedSnapshot`, `MOCK_API_DIR`). Tests:
`server/src/providers/__tests__/fetchChainFeed.test.ts`. Tool: `tests/manual/fetch-feed.ts`.

`fetchChainFeed({ id, provider }, dataDir = config.dataDir)` reads
`<dataDir>/mock-api/<id>/<YYYY-MM-DD>.csv`, parses each file with the chain's provider and resolves
to `[{ date, rows, skipped }, ...]`, oldest first.

| Situation | Result | Logged |
|---|---|---|
| snapshot files present | one `FeedSnapshot` per file, by date ascending | `feed_parsed` per file, `feed_fetched` per chain (info) |
| other entries (`notes.txt`, `2026-02-30.csv`, a folder, a symlink) | ignored | `file_ignored` (info for other names, warn for look-alikes) |
| no folder for the chain (or no `mock-api`, or no data folder) | `[]` | `feed_folder_missing` (warn) |
| chain id `../x`, `a/b`, `a\b`, `..`, `.`, empty, NUL, not a string | rejects `Invalid chain id "<id>": <reason>` | `chain_id_rejected` (error) |
| unknown provider (checked before reading, D-67) | rejects `Unknown price provider ...` | `unknown_provider` (error) |
| `mock-api/<id>` is a file, or a snapshot cannot be read | rejects, naming the path (D-82) | `feed_read_failed` (error) |

Not testable yet: the sync that stores these snapshots in Postgres (TECH_SPEC 4.2), and therefore
anything in the UI.

### M19.1 The unit tests

```bash
bash tests/run-logged.sh fetch-verbose npx jest --selectProjects unit --testPathPattern fetchChainFeed --verbose
```

Expected: `Tests: 44 passed, 44 total`. In order:

- **A temporary data folder** (created and deleted by each test):
  - sorting by date, with the folder listing deliberately rearranged, because this file system lists
    names alphabetically and would hide a missing sort;
  - each of the three providers, and the wrong provider for a file;
  - 13 file names that must be ignored, plus a folder and a symlink named like snapshots;
  - a leap day (2028-02-29 read, 2026-02-29 ignored) and a year below 100;
  - an empty file;
  - missing folders;
  - a relative data folder;
  - ids with `-`, `_` and `.`.
- **Rejections:** 14 escaping or empty ids, each with its exact reason and nothing read, even though
  a snapshot waits outside `mock-api`. Also: non-string ids, an unknown provider (checked before
  reading, even for a missing folder), a folder that is a file, and an unreadable snapshot (skipped
  when running as root).
- **Logging:** the per-chain summary; the chain and file path on each row record; the missing-folder
  warning; relative paths (`data/mock-api/valugrocer/2026-11-09.csv` lines 38 and 39).
- **The real data folder:** `config.dataDir` is `./data` by default. For each of the 8 chains there
  are four snapshots, 2026-10-19 to 2026-11-09 in that order, and row counts as in M14.6. ValuGrocer
  skips 2 rows in the last week, other chains none. All 16 golden SKUs are in every snapshot, and the
  latest prices equal `tests/fixtures/spreadsheet.ts`.

### M19.2 The real data folder, every chain

```bash
LOG_CONSOLE=false npx tsx tests/manual/fetch-feed.ts --all | diff tests/manual/fetch-feed-all.expected.md - && echo "M19.2 OK: no differences"
```

Expected: `M19.2 OK: no differences`. Open the expected file to read it: 8 chains x 4 snapshots,
every one with `16/16` golden SKUs. The rows and "on sale" columns match the iteration-1 audit (M14.6),
and the only `skipped` value above 0 is ValuGrocer 2026-11-09 (2). This run also adds, per chain, a
`feed_fetched` record to `logs/app/`:

```bash
grep '"event":"feed_fetched"' logs/app/grocerysave-*.log | tail -8 | cut -c1-220
```

### M19.3 Rejections and a missing chain

```bash
LOG_DIR= npx tsx tests/manual/fetch-feed.ts ../x nosuchchain; echo "exit $?"
LOG_DIR= npx tsx tests/manual/fetch-feed.ts --provider toString freshmart; echo "exit $?"
```

Expected:

- For `../x`: stderr `ERROR app.providers chain_id_rejected: Invalid chain id "../x": it contains
  ".."`, and stdout `### "../x" [standard]: rejected: ...`.
- For `nosuchchain`: `WARN app.providers.fetch feed_folder_missing: chain nosuchchain: no feed
  folder at data/mock-api/nosuchchain; no snapshots`, and `0 snapshot(s)`.
- `exit 1` for the first command, because one chain was rejected.
- The second command: `ERROR ... unknown_provider: Unknown price provider "toString" ...`, nothing
  read, `exit 1`.

Try also `a/b`, `..`, `.` and `'a\b'`: each is rejected with its own reason.

### M19.4 A folder with odd files

```bash
rm -rf /tmp/gs-demo && mkdir -p /tmp/gs-demo/mock-api/demo && cd /tmp/gs-demo/mock-api/demo \
  && printf 'item_code;description;price_cents;promo_price_cents\nGS-001;MILK;360;\n' > 2026-11-09.csv \
  && cp 2026-11-09.csv 2026-11-02.csv && cp 2026-11-09.csv 2026-02-30.csv && cp 2026-11-09.csv notes.txt \
  && mkdir 2026-12-01.csv && cd - > /dev/null
LOG_DIR= npx tsx tests/manual/fetch-feed.ts --data-dir /tmp/gs-demo --provider cents demo
```

Expected on stderr (order of the `file_ignored` lines may vary):

- `WARN ... file_ignored: chain demo: /tmp/gs-demo/mock-api/demo/2026-02-30.csv ignored: 2026-02-30 is not a calendar date`
- `WARN ... file_ignored: ... 2026-12-01.csv ignored: it is a folder`
- `INFO ... file_ignored: ... notes.txt ignored: not named <YYYY-MM-DD>.csv`
- `feed_parsed` for `2026-11-02.csv`, then for `2026-11-09.csv`
- `INFO ... feed_fetched: chain demo: 2 snapshot(s) 2026-11-02..2026-11-09, 2 rows, 0 skipped, 3 other entries ignored`

On stdout, a table with 2 snapshots, `1/16` golden SKUs each. Then try the failure cases:

- `chmod 000 /tmp/gs-demo/mock-api/demo/2026-11-09.csv`: the command rejects with `cannot read ...
  EACCES` and an `ERROR feed_read_failed` (unless you are root). Undo it with `chmod 644`.
- `rm -rf /tmp/gs-demo/mock-api/demo && touch /tmp/gs-demo/mock-api/demo`: `cannot read the feed
  folder ... ENOTDIR`.

### M19.5 The deliberate-bug check

```bash
bash tests/run-logged.sh fetch-mutations bash logs/tests/fetch-mutations.sh
```

(A local script in the git-ignored `logs/tests/`, about 3 minutes; it restores the file and sends
Jest's logs to `/tmp/gs-mutation-logs`, D-81.) It breaks `fetchChainFeed` in 23 ways. Expected last
line: `unexpected survivors: 0; expected survivors (defence in depth): 1; patterns not found or no
result: 0`.
The allowed survivor removes the folder guard, which the id checks make unreachable (D-67).

The first run of this script in iteration 6 (`logs/tests/20261115T192030Z-fetch-mutations.log`, exit 3)
found two gaps, both fixed in the tests:

- **"Not sorted by date" survived** because the test's folder was already listed in date order.
  The test now rearranges the listing.
- **"`.` accepted" and "empty id accepted" survived** because the folder guard also rejects them.
  The tests now check the exact reason for each rejected id.

## M20. Price sync (`syncPrices`) and catalog seed (`seedCatalog`)

Spec: TECH_SPEC 4.2 and 4.3. Decisions D-84 to D-92 (and D-66, D-80). Files:
`server/src/jobs/syncPrices.ts`, `server/src/db/seed.ts`. Needs the local Postgres of section 0.5
with `TEST_DATABASE_URL` exported. Tool: `tests/manual/sync-run.ts`.

What `syncPrices(pool, { dataDir? })` does, per chain (ordered by id), each chain independently:

1. inserts a `sync_runs` row with status `running`;
2. reads the feed with `fetchChainFeed`;
3. in one transaction, upserts one `price_history` row per store of the chain, per snapshot and per
   feed row whose SKU is in `products`; unknown SKUs are ignored and logged;
4. marks the run `ok` with `rows_ingested` (rows written), or `error` with the message. A failing
   chain never stops the others.

Not testable yet: the scheduler (`startPriceSyncScheduler`), `seed`/`seedDemo`, the CLI
(`npm run db:reset`, `npm run sync-prices`), the HTTP API (`/api/sync/status`, `/api/sync/run`) and
the UI. So far a sync is run through `tests/manual/sync-run.ts`.

### M20.1 The automated tests

```bash
bash tests/run-logged.sh sync-unit npx jest --selectProjects unit --testPathPattern planPriceRows --verbose
bash tests/run-logged.sh sync-api npx jest --selectProjects api --runInBand --verbose
```

Expected: `Tests: 7 passed` (the pure row planning: stores x snapshots x known SKUs, unknown SKUs,
duplicates, no stores; the `SyncRun` conversion), then `Tests: 26 passed` across two suites:

- **`seedCatalog`**: 8 chains, 8 stores, 40 products; coordinates, category, unit and aliases
  stored; idempotent, with ids unchanged and the log reporting 0 inserted and all updated; changed
  rows updated, new rows inserted and old rows kept; 5 kinds of invalid file rejected, naming the
  row, with nothing written; a database error rolls the whole catalog back.
- **`syncPrices` on the delivered feeds**: 8 ok runs in chain order with the rows written;
  `sync_runs` matches what was returned; 1,136 `price_history` rows and 284 `current_prices`; every
  golden price and store total of TECH_SPEC 9; Harvest's salmon stored as 7.90 paid, 9.49 regular,
  on sale; a second run adds no price rows and one more run per chain; the info-level log of a run.
- **One chain never stops the others**: an unknown provider (the error names it), no feed folder,
  no stores, an unreadable feed, and a database failure in a chain's **second** write batch. That
  one checks the first batch really reached the database (50 rows) and was rolled back (0 rows
  left), and that the run was `running` meanwhile. Plus the whole sync rejecting when `products`
  is gone.
- **Upserts**: a second store of a chain gets every price; a changed price is updated in place; a
  new snapshot adds rows and becomes the current price; a SKU repeated in a snapshot keeps its last
  row.

### M20.2 A full run on an empty database: `sync_runs` and the row counts

```bash
LOG_CONSOLE=false npx tsx tests/manual/sync-run.ts --reset
```

Expected (your timestamps and durations differ):

```
migrate (reset): applied 001_init.sql
seedCatalog: done

### syncPrices #1: what it returned (SyncRun[])
| id | chainId | ... | status | rowsIngested | error |
| 1 | budgetbasket | ... | ok | 144 | null |
| 2 | citypantry   | ... | ok | 148 | null |
| 3 | cornercoop   | ... | ok | 140 | null |
| 4 | freshmart    | ... | ok | 148 | null |
| 5 | greenleaf    | ... | ok | 140 | null |
| 6 | harvest      | ... | ok | 136 | null |
| 7 | sunrise      | ... | ok | 136 | null |
| 8 | valugrocer   | ... | ok | 144 | null |

### Row counts
| chains | stores | products | price_history | current_prices | sync_runs | snapshot_dates |
| 8 | 8 | 40 | 1136 | 284 | 8 | 4 |
```

`price_history` per chain matches the iteration-1 prediction (M14.6) row for row; the "on_sale_rows"
column is the sum of each chain's weekly sale counts (FreshMart 3+1+4+4 = 12).

### M20.3 Running it again changes no prices

```bash
LOG_CONSOLE=false npx tsx tests/manual/sync-run.ts
```

Expected: runs 9 to 16, all `ok`, with the same `rowsIngested` as runs 1 to 8 (rows written include
updates, D-87). The row counts show `price_history` **1136** (unchanged), `current_prices` 284, and
`sync_runs` **16**.

### M20.4 The stored prices are the golden spreadsheet

```bash
psql "$TEST_DATABASE_URL" -c "
SELECT s.chain_id, sum(cp.price) AS basket_total, count(*) AS products, max(cp.effective_date) AS as_of
FROM current_prices cp JOIN stores s ON s.id = cp.store_id JOIN products p ON p.id = cp.product_id
WHERE p.sku BETWEEN 'GS-001' AND 'GS-016' GROUP BY s.chain_id
ORDER BY array_position(ARRAY['freshmart','valugrocer','greenleaf','harvest','citypantry','budgetbasket','cornercoop','sunrise'], s.chain_id);"
```

Expected: `135.51, 147.27, 141.67, 154.51, 142.02, 150.23, 146.92, 134.61` in that order, 16 products
each, as of `2026-11-09`. These are the store totals of TECH_SPEC 9 (`GOLDEN_EXPECTED.storeTotals`),
now computed from the database.

### M20.5 A failing chain does not stop the others

```bash
psql "$TEST_DATABASE_URL" -c "INSERT INTO chains VALUES ('mystery', 'Mystery Mart', 'toString')" \
  -c "INSERT INTO stores (chain_id, name, latitude, longitude) VALUES ('mystery', 'Mystery One', 29.2, -81.0)"
npx tsx tests/manual/sync-run.ts 2>&1 | grep -E 'mystery|sync_finished'; echo "exit ${PIPESTATUS[0]}"
psql "$TEST_DATABASE_URL" -c "DELETE FROM chains WHERE id = 'mystery'"
```

Expected:

- `ERROR ... unknown_provider`, then `ERROR app.sync.mystery sync_chain_failed: chain mystery: sync
  failed, no prices written: Unknown price provider "toString" ...`
- `WARN app.sync sync_finished: price sync finished: 8 ok, 1 failed, ...`
- The returned runs and the `sync_runs` table show `mystery | error | 0 | Unknown price provider
  "toString" (known: standard, cents, flyer)`; the 8 real chains are `ok`; exit 1.

The last line removes the test chain again.

### M20.6 What a run logs

```bash
LOG_LEVEL=info LOG_DIR= npx tsx tests/manual/sync-run.ts 2>&1 >/dev/null | grep -E 'app.sync[a-z.]* (sync_|unknown_|chain_)|catalog_seeded' | cut -c1-170
```

Expected: `catalog_seeded`, `sync_started`, and for each chain `INFO app.sync.<chain> sync_chain_ok:
chain <chain>: <n> price rows written (4 snapshot(s) x 1 store(s))`. Budget Basket also logs
`WARN ... unknown_skus_ignored: ... GS-999`. Then `INFO app.sync sync_finished: price sync finished:
8 ok, 0 failed, 1136 price rows written`. Without `LOG_DIR=` the same records go to
`logs/app/grocerysave-<date>.log`, where everything about one chain in one run can be found with
`grep '"chain":"valugrocer"'`.

### M20.7 The deliberate-bug check

```bash
bash tests/run-logged.sh sync-mutations bash logs/tests/sync-mutations.sh
```

(A local script in the git-ignored `logs/tests/`, about 4 minutes; needs `TEST_DATABASE_URL`; it
restores the file and sends Jest's logs to `/tmp/gs-mutation-logs`.) It breaks `syncPrices` in 18
ways. Examples: no transaction, `DO NOTHING` instead of an update, unknown SKUs not filtered, the
first duplicate winning, only the first store, failures recorded as `ok`, one failure stopping the
rest, a missing `finished_at`, the run not `running` while it works. Expected last line:
`survivors: 0; patterns not found or no result: 0`.

The first run in iteration 7 (`logs/tests/20261115T195946Z-sync-mutations.log`, exit 1) found that
**"no transaction" survived**. The cause was the rollback test itself: its fake pool modified the
real pooled client, so the client went back to the pool modified and was wrapped again on the next
checkout. The failure therefore fired on the first batch, before anything was written. The test now
wraps clients in a `Proxy` and checks that 50 rows did reach the database before the rollback.

## M21. Failure isolation, and the scheduler

Spec: TECH_SPEC 4.2 (now complete). Decisions D-93 to D-97. Files: `server/src/jobs/syncPrices.ts`
(`startPriceSyncScheduler`), `server/src/errors.ts` (`errorMessage`).

`errorMessage` (D-93) was rewritten twice in this iteration, each time because a test failed: once for
values that are not errors (the `vanishing` chain below), once for errors from another realm. The
unit-test run at 20:53 (`logs/tests/20261115T205358Z-unit.log`, 1 failed) shows the second one:
Node's `EACCES` error printed as `non-Error value thrown: Error: EACCES ...`. Needs Postgres (0.5) with
`TEST_DATABASE_URL` exported.

### M21.1 One sync, five kinds of chain: failures stay in their chain

```bash
bash tests/run-logged.sh isolation npx jest --selectProjects api --runInBand --testPathPattern syncPrices -t 'in ONE sync' --verbose
```

Expected: `✓ in ONE sync: unknown provider, a feed that throws, a feed that rejects (twice), no feed
files; the real chains unaffected`, `Tests: 1 passed, 16 skipped`. The test adds five chains, each
with a store, next to the 8 real ones, and makes the feed call fail for three of them. In one
`syncPrices` call it expects:

| Chain | What happens | Run |
|---|---|---|
| the 8 real chains | normal feeds | `ok`, 144/148/140/148/140/136/136/144 rows |
| `mystery` | provider `toString` | `error`: `Unknown price provider "toString" (known: standard, cents, flyer)` |
| `exploding` | the feed throws synchronously | `error`: `feed exploded` |
| `rejecting` | the feed rejects with the string `network down` | `error`: `network down` |
| `vanishing` | the feed rejects with `undefined` | `error`: `non-Error value thrown: undefined` |
| `nofeed` | a valid provider, no feed folder | `ok`, 0 rows |

It also checks that all 13 runs are in `sync_runs` with no run left `running`; that `price_history`
still holds exactly 1,136 rows (only the real chains wrote); and that the log has one
`sync_chain_failed` per failed chain and a `sync_finished` at **warn**: `9 ok`, failed
`[exploding, mystery, rejecting, vanishing]`.

The `vanishing` case is the bug of D-93. With the old handler the whole sync crashed (`TypeError:
Cannot read properties of undefined`) and `vanishing` stayed `running`. That was confirmed by putting
the old line back and re-running this test (1 failed).

By hand, for the unknown provider and the missing folder, see M20.5 (the `mystery` chain). For a
chain with no feed files, add a chain with a valid provider and no `data/mock-api/<id>` folder: its
run is `ok` with 0 rows, and `WARN ... feed_folder_missing` is logged.

### M21.2 The scheduler's unit tests (fake timers)

```bash
bash tests/run-logged.sh scheduler-unit npx jest --selectProjects unit --testPathPattern jobs/__tests__/scheduler --verbose
```

Expected: `Tests: 22 passed`. They run in under a second because time is simulated:

- **Timing:** the first run is one interval after the start, then one per interval; a 60 ms interval;
  intervals of 0, -5, NaN, Infinity and -Infinity start no timer and never sync; a 60-day interval
  is capped.
- **Never two at once:** ticks during a sync are skipped and logged; a slow callback blocks too; at
  most one sync is ever active even when each takes 2.5 intervals.
- **Callback:** it gets the runs after each completed sync, including chains in error, and is
  optional.
- **Errors:** a sync that rejects, throws or rejects with `undefined` is logged, no callback is
  called, and the next tick runs; a failing callback is logged; no unhandled rejection.
- **Stop:** no sync afterwards; stopping twice is harmless; stopping during a sync waits for it and
  its callback.
- **The timer is unref'd.**

### M21.3 The scheduler against the real database (short intervals)

```bash
bash tests/run-logged.sh scheduler-api npx jest --selectProjects api --runInBand --testPathPattern server/tests/scheduler --verbose
```

Expected: `Tests: 4 passed` in about 5 s:

- a 300 ms interval syncs at least twice, 8 `ok` runs each, `price_history` stays 1,136, and nothing
  more happens in the second after `stop()`;
- a 30 ms interval (far shorter than a sync) skips ticks, and no two runs in `sync_runs` overlap in
  time;
- a chain in error doesn't stop the scheduler;
- interval 0 adds no runs.

### M21.4 Watch it yourself

The database must hold the catalog (`npx tsx tests/manual/sync-run.ts --reset` once).

```bash
LOG_DIR= npx tsx tests/manual/scheduler-run.ts --minutes 0.005 --seconds 2
```

Expected on stdout: lines like `sync #1: 8 runs (8 ok), from +316 ms to +934 ms`, then `stopping at
+2000 ms ...`, `stopped at +2xxx ms`, and `syncs completed: N; sync_runs added: 8N; overlapping runs
in the table: 0`. N depends on how long a sync takes on your machine: a tick starts a sync only if
the previous one has finished. In the recorded run (`logs/tests/*-m21-4-doc-steps.log`) syncs took
350-620 ms, so 3 of the 6 ticks ran (the others were skipped). `stop()` arrived during sync #3 and
waited for it (`stopped at +2283 ms`), and `sync_runs added: 24`. What must always hold is
`overlapping runs in the table: 0` and `sync_runs added` = 8 x `syncs completed`. On
stderr: `INFO app.scheduler scheduler_started: price sync scheduler started: every 0.005 minute(s)
(300 ms) ...`, the sync's own records, a `scheduled_sync_completed` and an `after_sync_completed`
per sync, and `scheduler_stopped` at the end.

| Try | Expected |
|---|---|
| `--minutes 0.0005 --seconds 2` (30 ms, shorter than a sync) | fewer syncs than ticks; `WARN ... scheduler_tick_skipped: price sync tick #n skipped: the previous sync is still running` lines; still `overlapping runs in the table: 0` |
| `--minutes 0 --seconds 1` | `INFO ... scheduler_disabled: price sync scheduler disabled: the interval is 0 or negative (0 minutes)`; `syncs completed: 0; sync_runs added: 0` |
| `--minutes abc --seconds 1` | `scheduler_disabled: ... the interval is not a number (NaN minutes)`; nothing runs |
| `--fail-callback` | after each sync `ERROR ... after_sync_failed: after-sync callback of sync #n failed (the scheduler keeps running): simulated failure ...`, and the syncs go on |

### M21.5 The deliberate-bug check

```bash
bash tests/run-logged.sh scheduler-mutations bash logs/tests/scheduler-mutations.sh
```

(A local script in the git-ignored `logs/tests/`, about 7 minutes.) It breaks the scheduler in 14
ways. Examples: no overlap guard, 0 or NaN starting a timer, no `unref`, errors not caught, the
callback not awaited or called after a failed sync, `stop` not clearing the timer or not waiting,
huge intervals not capped, an immediate extra run, log levels changed. Expected last line:
`survivors: 0; patterns not found or no result: 0`.

The first run in iteration 8 (`logs/tests/20261115T203047Z-scheduler-mutations.log`, exit 1) found two
things:

- **A survivor: "a tick after stop can still run"** removed a `stopped` check inside the tick that
  could never matter, because `stop()` clears the interval. The check was removed from the code.
- **The "no unref" bug hung Jest** instead of failing fast: the unref test stopped the scheduler only
  after its assertion, so a failed assertion left a real timer running. The test now stops it in
  `finally`.

## M22. Demo data, seed and the database CLI

Spec: TECH_SPEC 4.3 (with it, all of section 4 is done). Decisions D-98 to D-103. Files:
`server/src/db/seed.ts` (`seedCatalog`, `seedDemo`, `seed`), `server/src/db/cli.ts`. Needs Postgres
(0.5). These steps use the **development** database (`DATABASE_URL`, `grocerysave`); `db:reset`
empties it.

```bash
export DATABASE_URL=postgres://postgres@localhost:5432/grocerysave
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
```

### M22.1 The automated tests

```bash
bash tests/run-logged.sh seed-cli npx jest --selectProjects api --runInBand --testPathPattern 'server/tests/(seed|cli)\.test' --verbose
```

Expected: `Tests: 29 passed` (`seed.test.ts` 18, `cli.test.ts` 11).

- **`seedDemo`:**
  - it refuses to run without the catalog, even when a single product is missing, and writes nothing;
  - the users with bcrypt at cost 10 (checked with `bcrypt.compare`);
  - the preferences row (exact values);
  - the household and its two members;
  - "Weekly basics" item by item;
  - "Party supplies" with "Birthday candles" unmatched;
  - every item name checked against the API's matcher;
  - a second run changes no count, id or hash;
  - edited preferences, a changed password and an edited list are kept;
  - a detached party list is re-attached;
  - deleted lists and a deleted household are recreated;
  - a removed partner is added back;
  - three runs at once still make one household.
- **`seed`:**
  - an empty database gets every table filled;
  - a second seed changes no data count, with `sync_runs` +8 (D-101);
  - a failing chain makes `seed` throw, naming the chain, and the demo data is not seeded;
  - the log order.
- **The CLI**, run as a real process against the test database:
  - each command's exact summary line, with stdout exactly one line;
  - exit codes 0, 1 and 2;
  - an unreachable database gives one error line on stderr;
  - the execution log records `cli_started`, `cli_finished` and `cli_failed`, with no credentials.

### M22.2 `npm run db:reset`

```bash
npm run db:reset 2>/dev/null; echo "exit $?"
```

Expected (the two `>` lines are npm's):

```
reset: schema recreated (001_init.sql) and seeded: 8 chains, 8 stores, 40 products, 1136 price rows, 8 sync runs, 2 users, 1 household(s), 2 lists (22 items)
exit 0
```

Without `2>/dev/null` you also see the execution log: `cli_started`, `catalog_seeded`,
`sync_started`, 8 x `sync_chain_ok`, the `GS-999` and two ValuGrocer warnings, `sync_finished`,
`demo_seeded: demo data ready: created 2 user(s), preferences, household, 2 membership(s), list
"Weekly basics", list "Party supplies"`, `seed_completed`, `cli_finished`.

### M22.3 The demo data, as TECH_SPEC 4.3 lists it

```bash
psql "$DATABASE_URL" -c "SELECT email, display_name, left(password_hash, 7) AS hash FROM users ORDER BY email" \
  -c "SELECT u.email, p.home_latitude, p.home_longitude, p.max_stores, p.travel_mode FROM user_preferences p JOIN users u ON u.id = p.user_id" \
  -c "SELECT h.name, o.email AS owner, m.role, u.email AS member FROM households h JOIN users o ON o.id = h.owner_id JOIN household_members m ON m.household_id = h.id JOIN users u ON u.id = m.user_id ORDER BY m.role DESC" \
  -c "SELECT l.name AS list, i.position, i.name, i.quantity, i.unit, i.category, p.sku, hh.name AS shared_with FROM list_items i JOIN shopping_lists l ON l.id = i.list_id LEFT JOIN products p ON p.id = i.product_id LEFT JOIN households hh ON hh.id = l.household_id ORDER BY l.name DESC, i.position"
```

Expected:

- **Users:** `demo@grocerysave.test | Demo Shopper | $2a$10$` and `partner@grocerysave.test | Demo
  Partner | $2a$10$` (bcrypt, cost 10).
- **Preferences:** one row, for the demo user: 29.2, -81.045, 3, driving.
- **"Demo household":** owner `demo@...` (role `owner`), partner `member`.
- **22 items in two lists:**
  - **"Weekly basics"**, positions 0-15: `Milk` (1, gal, Dairy, GS-001), `Olive oil` (GS-002) ...
    `Pasta sauce` (GS-016), not shared.
  - **"Party supplies"**, shared with "Demo household": Tortilla chips x2, Cola x3, Sparkling water,
    Frozen pizza x2, Vanilla ice cream, and `Birthday candles | 1 | each | Other |` with no SKU.

The password can be checked without the API:

```bash
psql "$DATABASE_URL" -Atc "SELECT password_hash FROM users WHERE email = 'demo@grocerysave.test'" | xargs -I{} node -e "console.log(require('bcryptjs').compareSync(process.env.DEMO_PASSWORD, '{}'))"
```

Expected: `true`.

### M22.4 `npm run sync-prices` twice: prices do not change

Save this as `/tmp/price-state.sh`. It prints the counts and an md5 fingerprint of every price value
(store, product, date, price, regular price, on sale):

```bash
cat > /tmp/price-state.sh <<'EOS'
psql "$DATABASE_URL" -At -F ' | ' -c "
SELECT '$1', (SELECT count(*) FROM price_history), (SELECT count(*) FROM sync_runs),
  (SELECT md5(string_agg(concat_ws(',', s.chain_id, p.sku, ph.effective_date, ph.price, ph.regular_price, ph.on_sale), ';' ORDER BY s.chain_id, p.sku, ph.effective_date))
     FROM price_history ph JOIN stores s ON s.id = ph.store_id JOIN products p ON p.id = ph.product_id),
  (SELECT to_char(max(ingested_at), 'HH24:MI:SS.MS') FROM price_history)"
EOS
bash /tmp/price-state.sh "before sync 1"; npm run -s sync-prices 2>/dev/null; bash /tmp/price-state.sh "after sync 1"
bash /tmp/price-state.sh "before sync 2"; npm run -s sync-prices 2>/dev/null; bash /tmp/price-state.sh "after sync 2"
```

Expected right after M22.2 (columns: moment, `price_history`, `sync_runs`, price fingerprint, last
`ingested_at`):

```
before sync 1 | 1136 | 8 | f49f78d7a840862cd23b75f6e933b21c | ...
sync: 8 chains ok, 0 failed, 1136 price rows written
after sync 1 | 1136 | 16 | f49f78d7a840862cd23b75f6e933b21c | ...
before sync 2 | 1136 | 16 | f49f78d7a840862cd23b75f6e933b21c | ...
sync: 8 chains ok, 0 failed, 1136 price rows written
after sync 2 | 1136 | 24 | f49f78d7a840862cd23b75f6e933b21c | ...
```

- `price_history` stays at 1,136, and the fingerprint is **identical** in all four lines: no price,
  regular price or on-sale flag changed.
- `sync_runs` grows by 8 per sync (one run per chain, TECH_SPEC 4.2).
- Only the last `ingested_at` moves forward: a re-sync records when the feed last confirmed the
  prices (D-87).
- The fingerprint is the same on any machine for the delivered data. If yours differs, a price
  differs.

### M22.5 `current_prices` is the 16 x 8 matrix of `tests/fixtures/spreadsheet.ts`

```bash
npx tsx tests/manual/golden-db.ts; echo "exit $?"
```

Expected: the matrix with `✓` in all 128 cells, the totals row `135.51 ✓ | 147.27 ✓ | 141.67 ✓ |
154.51 ✓ | 142.02 ✓ | 150.23 ✓ | 146.92 ✓ | 134.61 ✓`, `Effective date(s) of these current prices:
2026-11-09`, `128 of 128 cells match; store totals match GOLDEN_EXPECTED.storeTotals`, `exit 0`.
On-sale prices carry a `*` (for example `4.01*` Sunrise milk, `7.90*` Harvest salmon).

To check that the tool really can fail, change one price in the **test** database and run it with
`--test`:

```bash
npx tsx tests/manual/sync-run.ts --reset > /dev/null 2>&1
psql "$TEST_DATABASE_URL" -c "UPDATE price_history SET price = 3.21 WHERE effective_date = '2026-11-09' AND store_id = (SELECT id FROM stores WHERE chain_id = 'freshmart') AND product_id = (SELECT id FROM products WHERE sku = 'GS-001')"
npx tsx tests/manual/golden-db.ts --test | grep -E '✗|cells match'; echo "exit ${PIPESTATUS[0]}"
```

Expected: the GS-001 row shows `✗ 3.21 (want 3.20)`, the FreshMart total `✗ (want 135.51)`, then
`127 of 128 cells match; store totals DO NOT match ...`, `exit 1`.

### M22.6 `db:seed` is safe to run twice; `db:migrate`

```bash
npm run -s db:seed 2>/dev/null; npm run -s db:seed 2>/dev/null; npm run -s db:migrate 2>/dev/null
```

Expected: two `seed: seeded: 8 chains, 8 stores, 40 products, 1136 price rows, N sync runs, 2
users, 1 household(s), 2 lists (22 items)` lines, identical except that N grows by 8 (D-101), then
`migrate: already up to date`. With the execution log visible (drop `2>/dev/null`), the second seed
says `demo data ready: nothing new; kept existing list(s) "Weekly basics", "Party supplies"`.

### M22.7 CLI errors

| Command | Expected |
|---|---|
| `npx tsx server/src/db/cli.ts; echo $?` | `usage: tsx server/src/db/cli.ts <migrate\|seed\|reset\|sync>` on stderr, `2` |
| `npx tsx server/src/db/cli.ts seedz; echo $?` | the same usage line, `2` |
| `DATABASE_URL=postgres://postgres@localhost:5432/nope npm run -s db:migrate 2>&1 \| grep failed; echo ${PIPESTATUS[0]}` | `migrate failed: database "nope" does not exist` and the `cli_failed` log line; `1` |
| with a chain `mystery` / provider `toString` added (M20.5), `npm run -s sync-prices 2>/dev/null; echo $?` | `sync: 8 chains ok, 1 failed (mystery: Unknown price provider "toString" ...), 1136 price rows written`, `1` |

### M22.8 The deliberate-bug check

```bash
bash tests/run-logged.sh seed-cli-mutations bash logs/tests/seed-cli-mutations.sh
```

(A local script in the git-ignored `logs/tests/`, about 15 minutes; needs `TEST_DATABASE_URL`.) It
breaks `seedDemo`, `seed` and the CLI in 21 ways. Examples: no catalog check, an existing password
or preferences overwritten, a new household every run, existing list items wiped, "Party supplies"
not re-attached, wrong positions, units or categories, bcrypt cost 8, no advisory lock, no
transaction, `seed` ignoring a failed chain or skipping the demo, `sync` exiting 0 despite a failure,
`reset` not dropping the schema, two lines on stdout. Expected last line: `survivors: 0; patterns
not found or no result: 0` (`logs/tests/20261115T212022Z-seed-cli-mutations.log`). `seed.ts` bugs
run `seed.test.ts`, and `cli.ts` bugs run `cli.test.ts`.

The lock and the transaction are guarded by a concurrency test (three `seedDemo` calls at once),
and a race-based test can pass by luck. `bash logs/tests/seed-lock-repeat.sh` removes each of them
and runs that test 5 times: 5 of 5 failed for both
(`logs/tests/20261115T212701Z-seed-lock-repeat.log`).

### M22.9 Not verified yet (end of the data layer)

- **Anything through HTTP**: the API (TECH_SPEC 6) is not built. So nobody has yet logged in as
  `demo@grocerysave.test` / `$DEMO_PASSWORD` through `POST /api/auth/login`; only `bcrypt.compare` on the
  stored hash was checked (M22.3). Nobody has seen "Party supplies" as the partner through the
  household rules, compared or optimised "Weekly basics" through the API, or used
  `GET /api/sync/status` / `POST /api/sync/run`. Nothing is testable in the browser yet.
- **The server process** (`server/src/index.ts`): seeding an empty database at start, running the
  scheduler with `PRICE_SYNC_INTERVAL_MINUTES` and the deal-notification callback, and a clean
  shutdown that awaits the scheduler's stop. The scheduler is tested on its own only (M21).
- **Deal notifications** (`generateDealNotifications`) are not built. The 9 expected price drops
  (M14.6) are in the database but not turned into notifications.
- **Two syncs at the same time from different processes** (for example `npm run sync-prices` while a
  server's scheduler runs). The scheduler prevents overlap within one process only. Upserts make
  this safe for the data in principle (same rows, same order), but it is not tested.
- **That the CLI closes the pool**: `closePool()` is called, but the process then exits, so a
  missing call would not be noticed by a test (only that the process ends).
- **PostgreSQL 13**: the spec asks for 13+, but everything ran on 16 only. The SQL used (`unnest`
  with several arrays, `ON CONFLICT`, `gen_random_uuid`, advisory locks) exists in 13.
- **Other machines**: only Linux x64 was used.
- **Large feeds**: the 5,000-row batching was tested with 50-row batches and the delivered data
  only.
- **Log files keep growing**: there is no retention or clean-up yet (D-76).
- **Open questions to the product owner**: D-101 (`seed` idempotence versus `sync_runs`). Several
  decisions are still Proposed and should be confirmed (D-98 to D-103 among them).

## M23. HTTP API skeleton (API, iteration 1)

What exists: `createApp(pool, { logger? })` in `server/src/app.ts`, which builds the Express app without
listening. Also `GET /api/health`, a JSON 404 for every unknown `/api` path, a JSON 400 for malformed
JSON bodies, and one central error handler. The layout of `server/src` for the coming endpoints is
D-104; the behaviour choices are D-105 to D-115.

**Status:** written in API iteration 1 without `node_modules` (D-116); **verified in API iteration 2**.
Every test passed on its first run, and the outputs of M23.4 and M23.5 were reproduced exactly
(logs `logs/tests/20261116T0138*-r1-*.log`, `20261116T0139*-r1-*.log`).

### M23.1 The automated tests (run them first once `node_modules` is in place)

```bash
bash tests/run-logged.sh typecheck npm run typecheck
bash tests/run-logged.sh lint      npm run lint
bash tests/run-logged.sh unit      npm run test:unit
bash tests/run-logged.sh api       npm run test:api      # needs TEST_DATABASE_URL (0.5); wipes it
```

| File | Project | Tests | What it checks |
|---|---|---|---|
| `server/src/middleware/__tests__/errorHandler.test.ts` | unit | 48 | `HttpError` and its helpers; `classifyError` for every row of the D-111 table (including statuses that must not be trusted, Node error codes that look like SQLSTATEs, non-`Error` values); `formatZodError` (nested paths, root issue, the cap of 5) |
| `server/src/middleware/__tests__/asyncHandler.test.ts` | unit | 12 | rejections and synchronous throws reach `next` as an `Error`, including `undefined`, `false`, `''`, `'route'`, `'router'` (D-107) |
| `server/tests/app.test.ts` | api | 37 | `createApp` does not listen; no `X-Powered-By`; health is `{ ok: true }` after `SELECT 1` on the given pool, public, also with a trailing slash and `HEAD`; debug request log without headers; a dead database gives a JSON 500, logged with `ECONNREFUSED`, app keeps serving; 11 unknown paths/methods are JSON 404 with and without a token, query string left out of the message; 8 malformed bodies are 400 on known and unknown paths, body never echoed or logged; 413 over 1 MB, 404 just under; 415 for `charset=latin1`; nothing outside `/api` is parsed or JSON-404'd |
| `server/tests/errorHandling.test.ts` | api | 27 | real Postgres errors (bad uuid, int / numeric overflow, bad date, NUL byte, not-null, check, unique, foreign key) mapped to 400 / 409 / 404 and logged at warn, the unique violation's email not logged; undefined table stays 500; `HttpError` from sync and async handlers; zod errors 400; `Promise.reject(undefined / null / 'route' / 'router' / object)` is 500, never 404; an error after the response started is logged once and handed to Express |

Expected: all pass. Totals are in section 1.

### M23.2 The offline checks that ran this iteration

Without `node_modules`, three things could still be checked. The scripts live in the git-ignored
`logs/tests/api-skeleton-offline/`:

```bash
bash tests/run-logged.sh api-skeleton-offline bash logs/tests/api-skeleton-offline/run.sh
bash tests/run-logged.sh api-skeleton-offline-mutations bash logs/tests/api-skeleton-offline/mutations.sh
```

`run.sh` does three things. (1) It type-checks the 15 new files strictly with the global TypeScript,
standing in `any` for Express, `pg`, zod, supertest and Jest. (2) It **executes** `classifyError`,
`formatZodError`, `HttpError`, `asError` and `asyncHandler` on 54 cases, with only the `ZodError`
class stood in. (3) It confirms on the local Postgres every SQLSTATE the integration test expects.
Expected last line: `ALL OFFLINE CHECKS OK`
(`logs/tests/20261116T003032Z-api-skeleton-offline.log`, the final state of this iteration).

`mutations.sh` plants 9 bugs one at a time and expects `run.sh` to fail on each. Examples: a unique
violation mapped to 400, a `status` trusted without `expose`, rejections passed to `next` raw, a
type error in a route. Expected: nine `caught` lines, `restored: offline checks green`,
`survivors: 0` (`logs/tests/20261116T002853Z-api-skeleton-offline-mutations.log`).

`logs/tests/20261116T002928Z-api-not-runnable.log` records that `npm run test:api` cannot start
here yet (`jest: Permission denied`, which means "not installed", see 0.1).

### M23.3 Start the skeleton

```bash
export DATABASE_URL=postgres://postgres@localhost:5432/grocerysave   # any reachable database
npx tsx tests/manual/api-skeleton.ts
```

Expected: the route table (since API iteration 2, see M24.2), then `API skeleton on
http://127.0.0.1:3001/api (database grocerysave on localhost:5432); Ctrl+C stops it`. The first start
takes a few seconds; wait for that line. Leave it running, and use a second terminal for the next steps with
`B=http://127.0.0.1:3001/api`.

### M23.4 What each request answers

| # | Command | Expected output (body, then status) |
|---|---|---|
| 1 | `curl -s -w ' %{http_code}\n' $B/health` | `{"ok":true} 200` |
| 2 | `curl -s -I $B/health` | `HTTP/1.1 200 OK`, `Content-Type: application/json; charset=utf-8`, and **no** `X-Powered-By` line |
| 3 | `curl -s -w ' %{http_code}\n' -H 'Authorization: Bearer garbage' $B/health` | `{"ok":true} 200` (public) |
| 4 | `curl -s -w ' %{http_code}\n' $B/nope` | `{"error":"Not found: GET /api/nope"} 404` |
| 5 | `curl -s -w ' %{http_code}\n' -H 'Authorization: Bearer garbage' $B/does/not/exist` | `{"error":"Not found: GET /api/does/not/exist"} 404` (404 for everyone, D-108) |
| 6 | `curl -s -w ' %{http_code}\n' -X DELETE $B/health` | `{"error":"Not found: DELETE /api/health"} 404` (D-109) |
| 7 | `curl -s -w ' %{http_code}\n' "$B/nope?q=milk"` | `{"error":"Not found: GET /api/nope"} 404`, without the query string |
| 8 | `curl -s -w ' %{http_code}\n' -H 'Content-Type: application/json' -d '{"email":' $B/auth/login` | `{"error":"Malformed JSON body"} 400` |
| 9 | `curl -s -w ' %{http_code}\n' -H 'Content-Type: application/json' -d "{'password': 'canary-value'}" $B/auth/login` | `{"error":"Malformed JSON body"} 400`, and `canary-value` appears neither in the answer nor in the log (M23.6) |
| 10 | `curl -s -w ' %{http_code}\n' -H 'Content-Type: application/json' -d '"Milk"' $B/nope` | `{"error":"Malformed JSON body"} 400` (top level must be an object or array) |
| 11 | `curl -s -w ' %{http_code}\n' -H 'Content-Type: application/json' -d '{"name":"Milk"}' $B/nope` | `{"error":"Not found: POST /api/nope"} 404` (valid body, unknown route) |
| 12 | `python3 -c 'import json; print(json.dumps({"content": "x" * 1100000}))' > /tmp/big.json; curl -s -w ' %{http_code}\n' -H 'Content-Type: application/json' --data-binary @/tmp/big.json $B/nope` | `{"error":"Request body is too large"} 413` (D-112) |
| 13 | `curl -s -w ' %{http_code}\n' -H 'Content-Type: application/json; charset=latin1' -d '{}' $B/nope` | `{"error":"unsupported charset \"LATIN1\""} 415` (D-112) |
| 14 | `curl -s -w ' %{http_code}\n' http://127.0.0.1:3001/` | Express's HTML `Cannot GET /` and `404`: outside `/api` is the web app's space, served from the process stage on (D-105) |

### M23.5 The database is down

Stop the skeleton (Ctrl+C), then:

```bash
npx tsx tests/manual/api-skeleton.ts --db-down
curl -s -w ' %{http_code}\n' $B/health       # in the second terminal
curl -s -w ' %{http_code}\n' $B/nope
```

Expected: the start line ends with `, unreachable on purpose)`. Health answers
`{"error":"Internal server error"} 500`, with no `ECONNREFUSED`, address or stack in the answer.
The first terminal shows an `ERROR app.http request_failed: GET /api/health failed: connect
ECONNREFUSED 127.0.0.1:1` line, with `"code":"ECONNREFUSED"` and the stack. The server keeps
running, so `/api/nope` is still `404`. (D-113)

### M23.6 What the log shows, and what it never shows

After M23.4 and M23.5:

```bash
L=logs/app/grocerysave-$(date -u +%F).log
grep '"event":"request_completed"' $L | tail -3        # one debug record per request
grep -c 'canary-value' $L                                  # 0: the body of step 9 was never logged
grep -c 'garbage' $L                                  # 0: Authorization headers are never logged
grep '"event":"request_failed"' $L | tail -1          # the 500 of M23.5, with code and stack
```

Expected: `request_completed` records with `method`, `path` (no query string), `status` and
`durationMs`; the two counts are `0`; one `request_failed` record at level `error`. The skeleton
logs at debug; the real server will log at `LOG_LEVEL` (default info), where `request_completed`
does not appear (D-114).

### M23.7 Not verified yet

- ~~Everything through real Express, `pg`, supertest and Jest~~: done in API iteration 2.
- The server process (`index.ts`, static files, SPA fallback, D-105).
- ~~Open: D-104, D-112~~: both confirmed in API iteration 2.

## M24. Authentication (API, iteration 2)

What exists: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, and
`requireAuth` in front of every route except `GET /api/health`, register and login (TECH_SPEC 6.1,
6.3). Choices: D-117 to D-124. Everything below was run in this iteration, and the outputs shown are
the real ones (ids and tokens differ on each run).

### M24.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh typecheck npm run typecheck
bash tests/run-logged.sh lint      npm run lint
bash tests/run-logged.sh unit      npm run test:unit
bash tests/run-logged.sh api       npm run test:api
```

| File | Project | Tests | What it checks |
|---|---|---|---|
| `server/src/services/__tests__/passwords.test.ts` | unit | 17 | 8 characters counted as code points, 72-byte maximum, NFC; bcrypt cost 10; the 72-byte-prefix attack refused; an unknown user still costs one bcrypt comparison |
| `server/src/services/__tests__/tokens.test.ts` | unit | 17 | HS256, payload exactly `sub`/`iat`/`exp`, 7 days (valid a minute before, expired a second after); refused: another secret, `alg: none`, HS512, no expiry, no or non-uuid subject, not yet valid, tampered, garbage |
| `server/src/routes/__tests__/define.test.ts` | unit | 17 | routes need a token by default (the handler never runs without one), public ones do not, every handler goes through `asyncHandler`; `joinPath`, `isUuid` |
| `server/tests/auth.test.ts` | api | 81 | see below |

`auth.test.ts`, against the real database:

- **register**: 201 `{ token, user }`, email trimmed and lower-cased, name trimmed, no hash in the
  answer; the stored hash is bcrypt cost 10; the token is HS256 with the user as subject, valid 7
  days, usable at once; absent / null / blank name gives `''`.
- **register failures**: duplicate email in a different case or with spaces is 409, and the first
  account is untouched; 5 simultaneous sign-ups with one email give one 201 and four 409; 11 bad
  emails, missing / empty / non-text email, 6 bad passwords (short, 7 emoji, over 72 bytes), name
  too long or with a newline, and a non-object body are all 400. Accepted: 8 characters, 8 emoji,
  72 bytes, 8 spaces.
- **login**: 200 with the email in any case; wrong password and unknown email give the same 401 and
  body; the password is compared exactly; the 72-byte prefix trick is refused; NFC/NFD match; a
  bad-format email or short password is 401, not 400; empty input is 400; the seeded demo user logs
  in with `$DEMO_PASSWORD`.
- **me / requireAuth**: `bearer` in any case; missing token is 401 with `WWW-Authenticate: Bearer`;
  12 kinds of bad token are 401 `Invalid token`; an expired token is 401 `Session expired, please
  sign in again`; a deleted user's token is 401; another app's token is refused.
- **logs**: no password, email or token in the log.
- **route table**: only health, register and login are public, and every other route answers 401
  without a token (D-117); unknown paths under `/api/auth` are 404 with or without a token.

Expected: all pass (totals in section 1). Logs of this iteration: `logs/tests/20261116T020008Z-typecheck.log`,
`...020035Z-lint.log`, `...020052Z-unit.log` (24 suites, 1318 tests), `...020115Z-api.log` (8 suites, 205 tests).

**The deliberate-bug check** (about 7 minutes, needs `TEST_DATABASE_URL`):

```bash
bash tests/run-logged.sh auth-mutations bash logs/tests/auth-mutations.sh
```

It plants 20 bugs one at a time and restores each file. Examples: email not lower-cased or not
trimmed, minimum 7, length counted in UTF-16 units, no 72-byte check on login, no NFC, cost 8, no
dummy comparison, any HMAC algorithm accepted, tokens without expiry accepted, 8-day tokens, the
user not looked up (a deleted user keeps access), no `WWW-Authenticate`, `bearer` refused, protected
routes left open, `/me` declared public, a separate message for unknown emails, register answering
200, the email logged. Expected: twenty `caught` lines and `survivors: 0; patterns not found: 0`
(`logs/tests/20261116T015322Z-auth-mutations.log`).

### M24.2 Start the API with the demo users

```bash
export DATABASE_URL=postgres://postgres@localhost:5432/grocerysave
export JWT_SECRET=$(openssl rand -hex 32)          # the token tool below must use the same one
npm run db:reset                               # demo@grocerysave.test / $DEMO_PASSWORD and the partner
npx tsx tests/manual/api-skeleton.ts
```

Expected, once started (a few seconds):

```
  GET    /api/health                  public
  POST   /api/auth/register           public
  POST   /api/auth/login              public
  GET    /api/auth/me                 signed-in
API skeleton on http://127.0.0.1:3001/api (database grocerysave on localhost:5432); Ctrl+C stops it
```

In a second terminal, with the same `JWT_SECRET`:

```bash
export JWT_SECRET=$(openssl rand -hex 32)
B=http://127.0.0.1:3001/api; J='Content-Type: application/json'
c() { curl -s -w ' %{http_code}\n' "$@"; }
PW=$(openssl rand -hex 8); PW2=$(openssl rand -hex 8)   # random passwords for the new test users
```

### M24.3 The happy path

| # | Command | Expected |
|---|---|---|
| 1 | `c -H "$J" -d '{"email":" DEMO@grocerysave.test ","password":"'"$DEMO_PASSWORD"'"}' $B/auth/login` | `{"token":"eyJhbGciOiJIUzI1NiIs...","user":{"id":"...","email":"demo@grocerysave.test","displayName":"Demo Shopper"}} 200` (email trimmed and case-insensitive) |
| 2 | `T=$(curl -s -H "$J" -d '{"email":"demo@grocerysave.test","password":"'"$DEMO_PASSWORD"'"}' $B/auth/login \| node -pe 'JSON.parse(require("fs").readFileSync(0)).token'); echo ${#T}` | the token's length (about 188) |
| 3 | `c -H "Authorization: Bearer $T" $B/auth/me` | `{"user":{"id":"...","email":"demo@grocerysave.test","displayName":"Demo Shopper"}} 200` |
| 4 | `npx tsx tests/manual/auth-token.ts decode "$T"` | `header : {"alg":"HS256","typ":"JWT"}`, `payload: {"iat":...,"exp":...,"sub":"<the demo user's id>"}`, issue and expiry dates 7 days apart, `valid for: 7 days (604800 s)`, `server check with JWT_SECRET: {"ok":true,...}` |
| 5 | `c -H "$J" -d '{"email":"  Ana.Silva@Example.COM ","password":"'"$PW"'","displayName":"  Ana  "}' $B/auth/register` | `{"token":"...","user":{"id":"...","email":"ana.silva@example.com","displayName":"Ana"}} 201` |
| 6 | `c -H "$J" -d '{"email":"ana.silva@example.com","password":"'"$PW"'"}' $B/auth/login` | 200 with the same user |
| 7 | `c -H "Authorization: bearer   $T" $B/auth/me` | 200 (`bearer` in lower case, extra spaces) |

### M24.4 The failures

| # | Command | Expected |
|---|---|---|
| 8 | `c -H "$J" -d '{"email":"ANA.SILVA@example.com","password":"'"$PW2"'"}' $B/auth/register` | `{"error":"An account with this email already exists"} 409` (duplicate in another case) |
| 9 | `c -H "$J" -d '{"email":"ana@example","password":"'"$PW"'"}' $B/auth/register` | `{"error":"email: must be a valid email address"} 400` |
| 10 | `c -H "$J" -d '{"email":"bo@example.com","password":"1234567"}' $B/auth/register` | `{"error":"password: must be at least 8 characters"} 400` |
| 11 | `c -H "$J" -d '{"email":"nope","password":"short"}' $B/auth/register` | `{"error":"email: must be a valid email address; password: must be at least 8 characters"} 400` |
| 12 | `c -H "$J" -d '{"email":"ana.silva@example.com","password":"'"$PW-wrong"'"}' $B/auth/login` then `c -H "$J" -d '{"email":"nobody@example.com","password":"'"$PW"'"}' $B/auth/login` | both `{"error":"Invalid email or password"} 401` (wrong password and unknown email look the same) |
| 13 | `curl -s -i $B/auth/me \| grep -iE '^HTTP\|^www-auth\|^\{'` | `HTTP/1.1 401 Unauthorized`, `WWW-Authenticate: Bearer`, `{"error":"Authentication required"}` (missing token) |
| 14 | `curl -s -i -H 'Authorization: Bearer garbage' $B/auth/me \| grep -iE '^HTTP\|^www-auth\|^\{'` | `HTTP/1.1 401 Unauthorized`, `WWW-Authenticate: Bearer error="invalid_token"`, `{"error":"Invalid token"}` (garbage token) |
| 15 | `c -H "Authorization: Basic $T" $B/auth/me` and `c -H "Authorization: $T" $B/auth/me` | both `{"error":"Invalid token"} 401` |
| 16 | see below | forged tokens |
| 17 | see below | a deleted user's token |
| 18 | `c $B/auth/nope`, `c -X POST $B/auth/me`, `c -H 'Authorization: Bearer garbage' $B/auth/whatever` | `{"error":"Not found: GET /api/auth/nope"} 404`, `{"error":"Not found: POST /api/auth/me"} 404`, `{"error":"Not found: GET /api/auth/whatever"} 404` (unknown paths are 404 for everyone, D-108) |

**16. Forged and expired tokens** for the demo user:

```bash
ID=$(psql "$DATABASE_URL" -Atc "SELECT id FROM users WHERE email = 'demo@grocerysave.test'")
for k in valid expired other-secret alg-none hs512 no-exp bad-sub tampered; do
  printf '%-13s ' $k; c -H "Authorization: Bearer $(npx tsx tests/manual/auth-token.ts make $k $ID)" $B/auth/me | cut -c1-80
done
```

Expected:

```
valid         {"user":{"id":"...","email":"demo@grocerysave.t
expired       {"error":"Session expired, please sign in again"} 401
other-secret  {"error":"Invalid token"} 401
alg-none      {"error":"Invalid token"} 401
hs512         {"error":"Invalid token"} 401
no-exp        {"error":"Invalid token"} 401
bad-sub       {"error":"Invalid token"} 401
tampered      {"error":"Invalid token"} 401
```

**17. A token for a user that was deleted:**

```bash
T2=$(curl -s -H "$J" -d '{"email":"temp@example.com","password":"'"$PW2"'"}' $B/auth/register | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
c -H "Authorization: Bearer $T2" $B/auth/me
psql "$DATABASE_URL" -qc "DELETE FROM users WHERE email = 'temp@example.com'"
c -H "Authorization: Bearer $T2" $B/auth/me
```

Expected: first `{"user":{"id":"...","email":"temp@example.com","displayName":""}} 200`, then
`{"error":"Invalid token"} 401`. The token itself is still valid for days; the deleted account is
what makes it fail.

### M24.5 What the log shows, and never shows

```bash
L=logs/app/grocerysave-$(date -u +%F).log
grep -o '"event":"\(login_failed\|login_succeeded\|user_registered\|registration_refused\|auth_rejected\)"[^}]*' $L | tail -15
grep -cF -e "$PW" -e "$DEMO_PASSWORD" $L          # 0: no password
grep -ci 'ana.silva\|nobody@\|demo@' $L              # 0: no email
grep -c -F "${T:20:40}" $L                          # 0: no token
```

Expected: `user_registered` and `login_succeeded` records with a `userId`; `login_failed` with
`reason` `wrong_password` (plus the `userId`) or `unknown_email` (no id);
`registration_refused` with `email_taken`; `auth_rejected` at debug with `reason` `missing`,
`malformed_header`, `expired`, `invalid` (with a `detail` such as `invalid signature`,
`invalid algorithm`, `no expiry`, `subject is not a user id`) or `user_not_found`. The three
counts are `0`. The skeleton server logs at debug; the real server will log at `LOG_LEVEL`
(default info), where `auth_rejected` does not appear (D-123).

### M24.6 In the browser (Vite dev server)

Nothing serves the built client together with the API yet (the server process is a later stage,
D-105), but the Vite dev server proxies `/api` to port 3001. With M24.2's server running:

```bash
npx vite --port 5173          # a third terminal; then open http://localhost:5173/login
```

| Step | Expected |
|---|---|
| Sign in as `demo@grocerysave.test` with a wrong password | the form shows `Invalid email or password` |
| Sign in with `$DEMO_PASSWORD` | you land on `/lists` and the navbar shows `Demo Shopper` |
| Reload the page | still signed in (the stored token is checked with `GET /api/auth/me`) |
| In the browser console: `localStorage.setItem('grocerysave.token', 'garbage')`, then reload | you are sent to `/login`, and the stored token is gone |
| Register `DEMO@grocerysave.test` (capitals) with any 8-character password | the form shows `An account with this email already exists` |
| Register a new email, no name | signed in, and the navbar shows the email (D-124) |

The lists page itself shows errors after login: `/api/lists`, `/api/households` and
`/api/notifications` answer 404 until the next iterations add them.

This was run with Playwright (headless Chromium) in this iteration:
`PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers bash tests/run-logged.sh ui-auth node logs/tests/ui/ui-auth.cjs`
(`logs/tests/20261116T020742Z-ui-auth.log`: all six steps, plus the API calls the page made).
Start the two servers first, as above, with `JWT_SECRET` set and a freshly reset database.

### M24.7 Not verified yet, and open questions

- **Open** (DECISIONS): D-119, whether internationalised emails (`josé@example.com`) must be accepted;
  D-120, the 72-byte maximum, which is not in the spec; D-122, whether the server should warn or
  refuse to start when `JWT_SECRET` is unset (it then fell back to a built-in development secret; since D-280
  it refuses).
- No rate limiting or lockout on login (D-121), and no token revocation (D-122).
- The timing of a failed login for an unknown email versus a wrong password is evened out with a dummy
  bcrypt comparison, but not measured (a timing test would be flaky).

## M25. Lists (API, iteration 3)

What exists: `GET /api/lists`, `POST /api/lists`, `GET`, `PATCH` and `DELETE /api/lists/:id`
(TECH_SPEC 6.3). Lists come with their items, most recently changed first. **A user sees only their
own lists in this stage**; household sharing comes next, and the visibility condition is written to
grow (D-125). A list someone else owns and a malformed id are both 404 `List not found` on every
route. Choices: D-125 to D-131; also D-122 (the `JWT_SECRET` warning) and D-132/D-133. Everything
below was run in this iteration; the outputs are the real ones (ids and times differ per run).

### M25.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh api  npm run test:api
```

| File | Project | Tests | What it checks |
|---|---|---|---|
| `server/src/services/__tests__/lists.test.ts` | unit | 6 | the owner-only rules with `member` access (which no one can reach through HTTP yet): a member may rename and resend the current household but gets 403 for changing it or deleting; unchanged values are dropped; `pathId`, `trimmedName` |
| `server/tests/lists.test.ts` | api | 50 | see below |
| `server/tests/app.test.ts` | api | +1 | the `jwt_secret_default` warning, once, only for the fallback secret, without the secret in it |

`lists.test.ts`, against the real database, with two users (Ana and Bo):

- **create**: 201 with the full list (trimmed name, caller as owner, `items: []`, ISO times);
  `householdId` null / absent / a household the caller belongs to (owner or member, any case) is
  kept, while any other household is 404 `Household not found`. 8 bad bodies are 400. 100
  characters (and 100 emoji) are accepted; `ownerId`/`id`/`items` in the body are ignored.
- **read**: a new user has `[]`. Newest change first, and creating or renaming moves a list to the
  top; equal times give a stable order (D-127). Each list's items come by position, then creation,
  with every `ListItem` field. **Query count**: 3 for 1 list and for 12 (no query per list). The
  seeded demo user gets both lists (16 and 6 items, `Birthday candles` unmatched); the seeded
  partner gets `[]` in this stage.
- **two users**: Bo never sees Ana's lists. GET, PATCH and DELETE on Ana's list answer exactly like a
  list that does not exist (404 `List not found`), and her list is untouched afterwards. A bad body
  on her list is still 404. A list Ana shares with a household Bo belongs to is still hers alone (D-125).
- **malformed ids**: 9 kinds (`abc`, no dashes, braces, `' OR '1'='1`, ...) are 404 for GET, PATCH
  and DELETE, and Postgres never sees them (no `database_input_rejected` warning); an upper-case
  id finds the list.
- **PATCH**: rename gives 200 with the whole list, and `updatedAt` moves on while `createdAt` stays.
  Five renames from a stored time an hour ahead keep increasing. Two changes inside one
  transaction give two different `updatedAt`s (D-128). A PATCH **waits** for a change in progress
  on the same list and decides on its result (the row lock, D-131). Resending the current values
  changes nothing (same `updatedAt`, no log). Share, move and unshare work; a household the owner
  is not in is 404 and nothing is applied. 9 bad bodies are 400 with the list unchanged.
- **DELETE**: 204 with no body; the list and its items are gone, other lists stay; a second delete is 404.
- **logs**: `list_created`, `list_updated` (`changed: ["name"]`) at info, without the list name.
- **auth.test.ts** (D-117), automatically: the 5 list routes are in the route table and all answer
  401 without a token.

**The deliberate-bug check** (about 14 minutes; run it detached so it cannot be killed half-way):

```bash
setsid nohup bash tests/run-logged.sh lists-mutations bash logs/tests/lists-mutations.sh > /tmp/lists-mutations.out 2>&1 < /dev/null &
tail -f /tmp/lists-mutations.out
```

It plants 24 bugs one at a time. Examples: everyone sees every list, a malformed id sent to Postgres,
the wrong order, items not by position, `updated_at = now()` without the 1 ms step, one items query
per list, household membership unchecked, a member allowed to move or delete, an empty PATCH
accepted, the body checked before visibility, no row lock, DELETE answering 200, the list routes
made public, the list name logged. Expected: 24 `caught` lines and `survivors: 0; patterns not
found: 0` (`logs/tests/20261116T134032Z-lists-mutations.log`). Its first run found 3 gaps in the
tests, since fixed: the item tie-break, the 1 ms step, and the row lock (D-128, D-131). If the
script is interrupted (Ctrl+C, hangup), its trap puts back the file it had mutated (tested).
`auth-mutations.sh` now has the same trap.

### M25.2 Start the API and sign in as the two demo users

```bash
export DATABASE_URL=postgres://postgres@localhost:5432/grocerysave
export JWT_SECRET=$(openssl rand -hex 32)
npm run db:reset
npx tsx tests/manual/api-skeleton.ts
```

The route table now lists `GET /api/lists`, `POST /api/lists`, `GET /api/lists/:id`,
`PATCH /api/lists/:id`, `DELETE /api/lists/:id`, all `signed-in`. In a second terminal:

```bash
B=http://127.0.0.1:3001/api; J='Content-Type: application/json'; c() { curl -s -w ' %{http_code}\n' "$@"; }
tok() { curl -s -H "$J" -d "{\"email\":\"$1\",\"password\":\"$DEMO_PASSWORD\"}" $B/auth/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'; }
TD=$(tok demo@grocerysave.test); TP=$(tok partner@grocerysave.test)
summary() { node -e 'const d=JSON.parse(require("fs").readFileSync(0)); const ls=Array.isArray(d)?d:[d]; for (const l of ls) console.log(`${l.name} | ${l.items.length} items | shared: ${l.householdId?"yes":"no"} | updatedAt ${l.updatedAt}`); if(!ls.length) console.log("[]")'; }
W=$(curl -s -H "Authorization: Bearer $TD" $B/lists | node -pe 'JSON.parse(require("fs").readFileSync(0)).find(l=>l.name==="Weekly basics").id')
P=$(curl -s -H "Authorization: Bearer $TD" $B/lists | node -pe 'JSON.parse(require("fs").readFileSync(0)).find(l=>l.name==="Party supplies").id')
```

### M25.3 Reading

| # | Command | Expected |
|---|---|---|
| 1 | `curl -s -H "Authorization: Bearer $TD" $B/lists \| summary` | `Party supplies \| 6 items \| shared: yes \| ...` and `Weekly basics \| 16 items \| shared: no \| ...` (same `updatedAt`: the seed made both in one transaction; the order between them is fixed by D-127) |
| 2 | `curl -s -H "Authorization: Bearer $TD" $B/lists/$W \| node -pe 'const l=JSON.parse(require("fs").readFileSync(0)); JSON.stringify(l.items[0]) + "\n" + l.items.map(i=>i.name).join(", ")'` | `{"id":"...","listId":"...","name":"Milk","quantity":1,"unit":"gal","category":"Dairy","note":null,"productId":"...","completed":false}`, then `Milk, Olive oil, Chicken breast, Ground beef, Cheddar cheese, Eggs, Coffee, Butter, Laundry detergent, Toilet paper, Bananas, Salmon, Bread, Orange juice, Diapers, Pasta sauce` (position order) |
| 3 | `c -H "Authorization: Bearer $TP" $B/lists` | `[] 200`: the partner is in "Demo household", but sees no shared lists in this stage (D-125) |
| 4 | `c -H "Authorization: Bearer $TP" $B/lists/$W`; the same with `-X PATCH -H "$J" -d '{"name":"Hacked"}'` and with `-X DELETE`; and `c -H "Authorization: Bearer $TP" $B/lists/$P` | four times `{"error":"List not found"} 404` |
| 5 | `c -H "Authorization: Bearer $TD" $B/lists/abc`, `c -H "Authorization: Bearer $TD" "$B/lists/1%20OR%201=1"`, `c -H "Authorization: Bearer $TD" $B/lists/3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69` | three times `{"error":"List not found"} 404`: malformed, injection-like and unknown ids look the same |
| 6 | `c $B/lists` and `c -X POST -H "$J" -d '{"name":"x"}' $B/lists` | `{"error":"Authentication required"} 401` twice |

### M25.4 Writing

| # | Command | Expected |
|---|---|---|
| 7 | `c -H "Authorization: Bearer $TP" -H "$J" -d '{"name":"  Partner groceries  "}' $B/lists` | `{"id":"...","name":"Partner groceries","ownerId":"...","householdId":null,"items":[],"createdAt":"...","updatedAt":"<same as createdAt>"} 201` |
| 8 | `curl -s -X PATCH -H "Authorization: Bearer $TD" -H "$J" -d '{"name":" Weekly shop "}' $B/lists/$W \| summary`, then `curl -s -H "Authorization: Bearer $TD" $B/lists \| summary` | `Weekly shop \| 16 items \| shared: no \| updatedAt <now>`; the list is now first, before Party supplies |
| 9 | the same PATCH again with `'{"name":"Weekly shop"}'` | the same `updatedAt` as in 8: nothing changed, nothing bumped |
| 10 | `for b in '{}' '{"name":""}' '{"name":42}' '{"householdId":"abc"}' '{"ownerId":"3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69"}'; do printf '%-55s ' "$b"; c -X PATCH -H "Authorization: Bearer $TD" -H "$J" -d "$b" $B/lists/$W; done` | `Nothing to change: send name and/or householdId` 400; `name: is required` 400; `name: must be text` 400; `householdId: must be a household id` 400; `Nothing to change: ...` 400 (the owner cannot be changed) |
| 11 | `H=$(psql "$DATABASE_URL" -Atc "SELECT id FROM households WHERE name = 'Demo household'")`, then PATCH `{"householdId":"3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69"}`, `{"householdId":"'$H'"}` and `{"householdId":null}` on `$W` | `{"error":"Household not found"} 404`; then `Weekly shop \| ... \| shared: yes`; then `shared: no`, each with a later `updatedAt` |
| 12 | `NEW=$(curl -s -H "Authorization: Bearer $TD" -H "$J" -d '{"name":"Temporary"}' $B/lists \| node -pe 'JSON.parse(require("fs").readFileSync(0)).id')`; `c -X DELETE -H "Authorization: Bearer $TD" $B/lists/$NEW` twice; `c -H "Authorization: Bearer $TD" $B/lists/$NEW` | ` 204` (no body), then `{"error":"List not found"} 404` twice |

### M25.5 The log

```bash
L=logs/app/grocerysave-$(date -u +%F).log
grep -o '"event":"list_[a-z]*"[^}]*' $L | sed 's/"message":"[^"]*",//' | tail -6
grep -c 'Weekly shop\|Partner groceries\|Temporary' $L     # 0: list names are never logged
```

Expected: `list_created` (`shared: false`), `list_updated` with `changed: ["name"]`, twice
`list_updated` with `changed: ["householdId"]`, `list_created`, `list_deleted`, each with
`userId` and `listId`; then `0`. Step 9 logged nothing (nothing changed). Without `JWT_SECRET`
the server's first record is `WARN app.http jwt_secret_default: JWT_SECRET is not set: ...`.

### M25.6 In the browser: only the empty state

With the API (M25.2) and `npx vite --port 5173` running, a new user's `/lists` shows "No lists yet"
and the "Create list" form creates the list (`POST /api/lists` 201). **Any page that shows a list
then fails with "Something went wrong" / `not implemented`**: `ListCard` and `groupByCategory`
(`src/components/shopping-list/format.ts`) are client stubs (TECH_SPEC 7.3, D-133). That is the
client, not the API. Run with Playwright in this iteration:
`PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers bash tests/run-logged.sh ui-lists node logs/tests/ui/ui-lists.cjs`
(`logs/tests/20261116T140618Z-ui-lists.log`). Rename and delete through the pages will be
possible once those components exist.

### M25.7 Not verified yet

- Sharing: members seeing, renaming and being refused (403) through HTTP. The rules exist and are
  unit-tested with `member` access (D-129), but the visibility condition only grows next stage (D-125).
- The list endpoints through the real pages (D-133).
- Item changes bumping the list's `updated_at` (items are read-only until the item endpoints exist).

## M26. List items (API, iteration 4)

What exists: `POST /api/lists/:id/items`, `PATCH /api/lists/:id/items/:itemId` and
`DELETE /api/lists/:id/items/:itemId` (TECH_SPEC 6.3). Adding matches the name with `matchProduct`
(API threshold 0.51, D-18): a match sets `productId`, the product's category and, by default, its
unit; no match gives `Other` and `each`. Quantity must be greater than 0. A rename matches again,
and other edits never touch the product. Items keep the order they were added in, and every item
change bumps the list's `updated_at`. Choices: D-134 to D-141, with **two questions** (D-136, the
unit on a rename; D-140, the add form always sends `each`). Everything below was run in this iteration;
the outputs are the real ones.

### M26.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh api  npm run test:api
```

| File | Project | Tests | What it checks |
|---|---|---|---|
| `server/src/services/__tests__/items.test.ts` | unit | 12 | a new item's fields (match, product unit by default, explicit unit kept, no match); what a PATCH changes: non-name edits never consult the catalog, unchanged values dropped, the rename rules (another product, same product, no product, explicit unit, quantity untouched) |
| `server/tests/items.test.ts` | api | 75 | see below |
| `server/tests/lists.test.ts` | api | +2 | list names refuse control characters (D-139) |

`items.test.ts`, against the real catalog (`seedCatalog`) and database:

- **matching**: `milk`, `WHOLE MILK`, `gallon of milk`, `eggs`, `Bananas`, `olive oil` and `Salmon
  fillet` get their product, category and unit. `Birthday candles`, `almond milk`, `chicken
  thighs`, `olive` and `xyz` match nothing (`Other`, `each`). An explicit unit and quantity are
  kept, `each` included. Units are canonical (`KG` to `kg`, `lbs` to `lb`, `Doz.` to `dozen`),
  others kept as typed. The note is trimmed, empty or null means none. Quantities are stored to 3
  decimals. `productId`, `category`, `completed`, `listId` in the body are ignored. 18 bad bodies
  are 400 and add nothing; the exact limits (120 / 200 / 20) pass.
- **order**: new items go last, also after deletions and completions and after seeded positions;
  edits never reorder; **10 simultaneous additions** give positions 0 to 9.
- **the list bump**: adding, each kind of edit (completed, quantity, unit, note, name) and removing
  move the list's `updatedAt` and bring it to the top; rapid changes give strictly increasing values;
  a change that changes nothing, and a refused one, do not bump.
- **PATCH**: non-name edits keep the product (even one set by hand); the edit form's
  `{ quantity, unit, note }`; renaming to another product, no product, back to a product; the unit
  on a rename (D-136); 16 bad bodies are 400 with the item unchanged.
- **DELETE**: 204 with no body, the others stay in order, a second delete is 404.
- **not found**: another user's list is 404 `List not found` on all three routes (a bad body too),
  and nothing changes. An item of another list, even your own, is `Item not found`. Malformed list
  and item ids are 404 without reaching Postgres. A malformed item id on someone else's list says
  `List not found`.
- **logs**: `item_added`, `item_updated` (with the changed fields), `item_removed`, without names or notes.

**The deliberate-bug check** (about 9 minutes; run it detached):

```bash
setsid nohup bash tests/run-logged.sh items-mutations bash logs/tests/items-mutations.sh > /tmp/items-mutations.out 2>&1 < /dev/null &
tail -f /tmp/items-mutations.out
```

It plants 27 bugs one at a time. Examples: the explicit unit dropped, the unit never defaulting to
the product's, threshold 0.5 instead of 0.51, position = number of items, no list lock when adding,
each of add/edit/remove not bumping the list, the bump without the 1 ms step, rename not matching
again, every edit matching again, the three unit-on-rename rules, quantity 0 accepted or not rounded,
units not normalised, an item of any list editable, the item checked before the list, adding to
anyone's list, the item name logged. Expected: 27 `caught` lines, `survivors: 0; patterns not
found: 0` (`logs/tests/20261117T002108Z-items-mutations.log`). The missing-lock bug is caught by
the 10-simultaneous-additions test, a concurrency test; removing the lock by hand and running that
test 5 times failed it 5 times out of 5.

### M26.2 Start the API and sign in

As in M25.2 (`npm run db:reset`, `JWT_SECRET`, `npx tsx tests/manual/api-skeleton.ts`); the route
table now also lists `POST /api/lists/:id/items`, `PATCH /api/lists/:id/items/:itemId`,
`DELETE /api/lists/:id/items/:itemId`, all `signed-in`. In a second terminal:

```bash
export JWT_SECRET=$(openssl rand -hex 32)
B=http://127.0.0.1:3001/api; J='Content-Type: application/json'
c() { curl -s -w ' %{http_code}' "$@" | node tests/manual/summarize.mjs; }
tok() { curl -s -H "$J" -d "{\"email\":\"$1\",\"password\":\"$DEMO_PASSWORD\"}" $B/auth/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'; }
TD=$(tok demo@grocerysave.test); TP=$(tok partner@grocerysave.test); A="Authorization: Bearer $TD"
L=$(curl -s -H "$A" -H "$J" -d '{"name":"Items demo"}' $B/lists | node -pe 'JSON.parse(require("fs").readFileSync(0)).id')
```

### M26.3 Adding items

| # | Command | Expected |
|---|---|---|
| 1 | `c -H "$A" -H "$J" -d '{"name":"  milk "}' $B/lists/$L/items` | `milk \| 1 gal \| Dairy \| product yes \| note null \| completed false  201` (matched; unit from the product) |
| 2 | `c -H "$A" -H "$J" -d '{"name":"Birthday candles","quantity":2}' $B/lists/$L/items` | `Birthday candles \| 2 each \| Other \| product none \| ...  201` (no match) |
| 3 | `c -H "$A" -H "$J" -d '{"name":"eggs","unit":"EA","quantity":0.33333,"note":"  free range "}' $B/lists/$L/items` | `eggs \| 0.333 each \| Dairy \| product yes \| note "free range" \| ...  201` (explicit unit kept, written `each`; 3 decimals; note trimmed) |
| 4 | `c -H "$A" -H "$J" -d '{"name":"milk","unit":"l","quantity":2}' $B/lists/$L/items` | `milk \| 2 l \| Dairy \| product yes \| ...  201` |
| 5 | `c -H "$A" -H "$J" -d '{"name":"almond milk"}' $B/lists/$L/items` | `almond milk \| 1 each \| Other \| product none \| ...  201` (not Whole Milk: the 0.51 threshold, D-18) |
| 6 | `for b in '{"name":"x","quantity":0}' '{"name":"x","quantity":-1}' '{"name":"x","quantity":"2"}' '{"name":""}' '{"name":"x","unit":""}'; do printf '%-28s ' "$b"; c -H "$A" -H "$J" -d "$b" $B/lists/$L/items; done` | `quantity: must be greater than 0` (twice), `quantity: must be a number`, `name: is required`, `unit: must not be empty`, each `400` |
| 7 | `c -H "$A" $B/lists/$L` | `Items demo \| 5 items: milk, Birthday candles, eggs, milk, almond milk \| ...  200` (the order they were added) |

### M26.4 Editing

```bash
I=$(curl -s -H "$A" $B/lists/$L | node -pe 'JSON.parse(require("fs").readFileSync(0)).items[0].id')
```

| # | Command | Expected |
|---|---|---|
| 8 | `c -X PATCH -H "$A" -H "$J" -d '{"quantity":1.5,"unit":"kg","note":"organic"}' $B/lists/$L/items/$I` | `milk \| 1.5 kg \| Dairy \| product yes \| note "organic" \| ...  200` (the product stays) |
| 9 | *Changed in iteration 5 (D-136: a rename starts the item afresh).* See M27.4 for the current steps and outputs | |
| 10 | `c -X PATCH -H "$A" -H "$J" -d '{"completed":true}' $B/lists/$L/items/$I`, twice | `... completed true  200` both times; the second changes nothing (not logged, no bump) |
| 11 | PATCH `{}`, `{"quantity":0}`, `{"completed":"yes"}`, `{"productId":"3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69"}` | `Nothing to change: send name, quantity, unit, note and/or completed`; `quantity: must be greater than 0`; `completed: must be true or false`; `Nothing to change: ...` (the product link cannot be set by hand); each `400` |

### M26.5 The list moves to the top

```bash
W=$(curl -s -H "$A" $B/lists | node -pe 'JSON.parse(require("fs").readFileSync(0)).find(l=>l.name==="Weekly basics").id')
WI=$(curl -s -H "$A" $B/lists/$W | node -pe 'JSON.parse(require("fs").readFileSync(0)).items[0].id')
curl -s -H "$A" $B/lists | node -pe 'JSON.parse(require("fs").readFileSync(0)).map(l=>l.name+"  "+l.updatedAt).join("\n")'
c -X PATCH -H "$A" -H "$J" -d '{"completed":true}' $B/lists/$W/items/$WI
curl -s -H "$A" $B/lists | node -pe 'JSON.parse(require("fs").readFileSync(0)).map(l=>l.name+"  "+l.updatedAt).join("\n")'
```

Expected: first `Items demo`, `Party supplies`, `Weekly basics`; then `Milk | 1 gal | Dairy | product
yes | note null | completed true  200`; then **`Weekly basics` first**, with a new `updatedAt`: ticking
one item moved the whole list to the top (D-137).

### M26.6 Removing, and what is not yours

| # | Command | Expected |
|---|---|---|
| 12 | `c -X DELETE -H "$A" $B/lists/$L/items/$I` twice, then `c -H "$A" $B/lists/$L` | `(no body)  204`; `{"error":"Item not found"}  404`; `Items demo \| 4 items: Birthday candles, eggs, milk, almond milk \| ...` |
| 13 | as the partner: `c -H "Authorization: Bearer $TP" -H "$J" -d '{"name":"sneaky"}' $B/lists/$W/items` and `c -X PATCH -H "Authorization: Bearer $TP" -H "$J" -d '{"completed":false}' $B/lists/$W/items/$WI` | `{"error":"List not found"}  404` twice |
| 14 | `c -X PATCH -H "$A" -H "$J" -d '{"completed":false}' $B/lists/$L/items/$WI` (a real item, of the other list) and `.../items/abc` | `{"error":"Item not found"}  404` twice |
| 15 | `c -X DELETE -H "$A" $B/lists/abc/items/$WI` | `{"error":"List not found"}  404` |

### M26.7 The log

```bash
L2=logs/app/grocerysave-$(date -u +%F).log
grep -o '"event":"item_[a-z]*"[^}]*' $L2 | sed 's/"message":"[^"]*",//; s/"userId":"[^"]*",//; s/"listId":"[^"]*",//' | tail -13
grep -c 'Bananas\|balloons\|free range\|organic\|candles' $L2      # 0: no item names or notes
```

Expected: five `item_added` (`matched: true` with a `productId`, or `matched: false`), then
`item_updated` records with the changed fields (since iteration 5 a rename also lists `quantity`
and `unit` whenever they are reset, D-136), `["completed"]` (once: step 10's repeat changed
nothing), and `["completed"]` for the Weekly basics item; then `item_removed`; then `0`.

### M26.8 In the browser: not yet

The item form and rows are on the list detail page, which still fails on the client stubs
(`groupByCategory` in `shopping-list/format.ts`, `ListItemRow`; TECH_SPEC 7.3, D-133). The add form
was read, not run. That is how the question of D-140 came up: it always sends `unit`, starting on
`each`.

### M26.9 Not verified yet, and open questions

- ~~Questions D-136, D-140~~: answered in iteration 5 (M27).
- Members adding and editing items of a shared list (TECH_SPEC 6.3 allows it): the code checks
  visibility only, so it works as soon as sharing makes the list visible (D-125), but that is not
  tested yet.
- Bulk add and import (`/items/bulk`, `/import`) are a later iteration.

## M27. Bulk add and import (API, iteration 5)

What exists: `POST /api/lists/:id/items/bulk` `{ items }` and `POST /api/lists/:id/import`
`{ format: "text" | "csv", content }` (TECH_SPEC 6.3). Both answer 201 `{ items, matched }` and
write all items or none. Content is parsed with the stage-1 parsers (`parseListText`,
`parseListCsv`), the same the client previews with. Also in this iteration, the answers to iteration 4's
questions: **a rename resets unit and quantity** (D-136), and **the add form's unit starts on
`auto`** (D-140 option A, D-142). Choices: D-142 to D-148, with **one question** (D-147: pasted
items without a unit come in as `each`). Everything below was run in this iteration; the outputs are the
real ones.

### M27.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh web  npm run test:web
bash tests/run-logged.sh api  npm run test:api
```

| File | Project | Tests | What it checks |
|---|---|---|---|
| `server/tests/import.test.ts` | api | 55 | see below |
| `src/components/shopping-list/__tests__/AddItemForm.test.tsx` | web | 5 | the unit menu starts on `auto` (then `ITEM_UNITS`); with `auto` no unit is sent; a picked unit is sent (`each` too); after an add the menu goes back to `auto`; after a refused add the choice stays |
| `server/src/services/__tests__/items.test.ts` | unit | 13 | the rename rule: product, category, unit and quantity as for a new item; same product resets too; no match gives `each`, 1; a unit or quantity sent with the rename wins; note and completed survive; a case-only change is a rename |
| `server/tests/items.test.ts` | api | 76 | the rename rule through HTTP, including the product owner's "milk" to "oat milk" example |

`import.test.ts`, against the real catalog and database:

- **text**: one item per line, in order, after the items already there; matched to the catalog
  (`matched` counts them); bullets, notes, `x3`, comments; equal lines merged; the parsed unit kept
  (`each` included, D-147); CRLF and CR.
- **csv**: header, empty quantity gives 1, unknown unit gives `each`, quoted commas, nameless rows
  skipped, no merging. **All 8 stage-1 sample files** give exactly what the parser gives.
- **bulk**: items as given, in order; a missing unit gets the product's unit; units canonical;
  `productId` and the like ignored; **exactly 500 items with one INSERT statement** and positions 0 to 499.
- **the list moves to the top** after an import and after a bulk add.
- **400s**: 16 import cases (no or unknown format, `CSV` in capitals, content missing or not text,
  empty, blank, comments only, empty CSV, header only, nameless rows, 501 lines, 501 rows, a list as
  body) and 9 bulk cases. After each: no items, list not bumped. 600 lines with 500 distinct
  names are accepted.
- **all or nothing**: one bad item among 301 refuses the bulk add. A parsed item breaking a rule
  refuses the import and is named. A database failure **after** the items were written (the list
  bump, made to fail by a trigger) leaves nothing, and so does a failure on one row of the INSERT.
  An import, a bulk add and a single add **wait** for an addition in progress on the same list and go
  after it (the lock). Two simultaneous imports keep their items together.
- **not found**: someone else's, unknown and malformed lists are 404 `List not found` for both
  routes, even with a bad body.
- **logs**: `items_imported` with `source`, `count`, `matched`, never the content.

**The deliberate-bug checks** (about 20 minutes for both; run them detached, one after the other:
they share the test database):

```bash
# from the repository root, with TEST_DATABASE_URL set
cat > /tmp/run-both.sh <<EOS
cd $(pwd)
export TEST_DATABASE_URL=$TEST_DATABASE_URL
bash tests/run-logged.sh items-mutations  bash logs/tests/items-mutations.sh  > /tmp/items-mutations.out 2>&1
bash tests/run-logged.sh import-mutations bash logs/tests/import-mutations.sh > /tmp/import-mutations.out 2>&1
EOS
setsid nohup bash /tmp/run-both.sh > /dev/null 2>&1 < /dev/null &
tail -f /tmp/items-mutations.out        # then /tmp/import-mutations.out
```

`import-mutations.sh` plants 20 bugs. Examples: no transaction, one INSERT per item, no list lock,
every item at the same position, no list bump, limits 501 or none, empty imports and bulk adds
accepted, CSV parsed as text, an unknown format read as text, parsed items not checked, `matched`
counting everything, the body checked before the list, 200 instead of 201, the content logged, and
four bugs in the add form. Expected: 20 `caught`, `survivors: 0; patterns not found: 0`
(`logs/tests/20261117T013013Z-import-mutations.log`). Its first run found the lock untested for
import and bulk; the deterministic lock test was added for it (D-143). `items-mutations.sh` was
updated for the new rename rule and the shared insert: 29 `caught`, `survivors: 0`
(`logs/tests/20261117T012612Z-items-mutations.log`).

### M27.2 Start the API and sign in

As in M26.2 (`npm run db:reset`, `JWT_SECRET`, `npx tsx tests/manual/api-skeleton.ts`; the route
table now also lists `POST /api/lists/:id/items/bulk` and `POST /api/lists/:id/import`). In a second
terminal, from the repository root:

```bash
export JWT_SECRET=$(openssl rand -hex 32)
B=http://127.0.0.1:3001/api; J='Content-Type: application/json'
c() { curl -s -w ' %{http_code}' "$@" | node tests/manual/summarize.mjs; }
tok() { curl -s -H "$J" -d "{\"email\":\"$1\",\"password\":\"$DEMO_PASSWORD\"}" $B/auth/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'; }
TD=$(tok demo@grocerysave.test); TP=$(tok partner@grocerysave.test); A="Authorization: Bearer $TD"
L=$(curl -s -H "$A" -H "$J" -d '{"name":"Import demo"}' $B/lists | node -pe 'JSON.parse(require("fs").readFileSync(0)).id')
# imp <format> <content>: sends an import and prints "matched N of M" and one line per item
imp() { node -e 'const [f,c]=process.argv.slice(1); console.log(JSON.stringify({format:f, content:c}))' "$1" "$2" | curl -s -w ' %{http_code}' -H "$A" -H "$J" -d @- $B/lists/$L/import | node -e 'const t=require("fs").readFileSync(0,"utf8"); const m=/ (\d{3})$/.exec(t); const o=JSON.parse(t.slice(0,m.index)); if (o.error) console.log(JSON.stringify(o)+"  "+m[1]); else { console.log(`matched ${o.matched} of ${o.items.length}  ${m[1]}`); for (const i of o.items) console.log(`  ${i.name} | ${i.quantity} ${i.unit} | ${i.category} | product ${i.productId?"yes":"none"} | note ${JSON.stringify(i.note)}`) }'; }
```

### M27.3 Import and bulk add

**1. Pasted text:** `imp text $'2 milk\n- eggs (free range)\nbananas x3\n\n# a comment\nBirthday candles\n1.5 kg rice\nMilk'`

```
matched 4 of 5  201
  milk | 3 gal | Dairy | product yes | note null          <- "2 milk" and "Milk" merged; no unit written: the product's (D-147, since iteration 6)
  eggs | 1 dozen | Dairy | product yes | note "free range"
  bananas | 3 lb | Produce | product yes | note null
  Birthday candles | 1 each | Other | product none | note null   <- no product: each
  rice | 1.5 kg | Pantry | product yes | note null         <- unit written: kept
```

**2. CSV:** `imp csv $'name,quantity,unit,note\nrice,1.5,kg,\ncoffee,,,dark roast\n"Salt, fine",2,box,\n,3,kg,no name\ncandles,2,tub,pink'`

```
matched 2 of 4  201
  rice | 1.5 kg | Pantry | product yes | note null
  coffee | 1 bag | Beverages | product yes | note "dark roast"      <- empty quantity is 1; empty unit cell: the product's (D-147)
  Salt, fine | 2 box | Other | product none | note null             <- quoted comma; "box" is a unit
  candles | 2 each | Other | product none | note "pink"             <- "tub" is not a unit: each; the nameless row is skipped
```

**3. A sample file:**
`node -e 'console.log(JSON.stringify({format:"csv", content:require("fs").readFileSync("tests/manual/samples/03-client-template.csv","utf8")}))' | curl -s -H "$A" -H "$J" -d @- $B/lists/$L/import | node -pe 'const o=JSON.parse(require("fs").readFileSync(0)); `matched ${o.matched} of ${o.items.length}: ` + o.items.map(i=>i.name).join(", ")'`
gives `matched 4 of 4: Milk, Bananas, Chicken breast, Rice`.

**4. Bulk:** `curl -s -w ' %{http_code}\n' -H "$A" -H "$J" -d '{"items":[{"name":"olive oil","quantity":1,"unit":"bottle"},{"name":"salmon fillet","quantity":2,"unit":"lb","note":"wild"},{"name":"milk"}]}' $B/lists/$L/items/bulk`
gives 201 with `matched` 3: `olive oil 1 bottle`, `salmon fillet 2 lb`, and `milk 1 gal` (no unit sent: the product's, D-144).

**5.** `c -H "$A" $B/lists/$L` lists the 16 items of steps 1 to 4 in the order they came, after
anything added before: `... milk, eggs, bananas, Birthday candles, rice, rice, coffee, Salt, fine,
candles, Milk, Bananas, Chicken breast, Rice, olive oil, salmon fillet, milk`.

**6. Failures** (each `400`, and nothing is added: step 7 still counts the same items):

| Command | Expected |
|---|---|
| `imp xml milk` | `format: must be "text" or "csv"` |
| `imp text $'  \n\n'` and `imp text '# only a comment'` | `content: no items found in the text` |
| `imp csv $'name,quantity\n'` | `content: no items found in the CSV` |
| `imp text "$(node -e 'console.log(Array.from({length:501},(_,i)=>`item ${i}`).join("\n"))')"` | `content: at most 500 items at a time (found 501)` |
| `imp text "$(node -e 'console.log("milk\n" + "y".repeat(130))')"` | `content: item 2 ("yyyy...yyyy..."): name: must be at most 120 characters` (the whole import is refused) |
| `curl ... -d '{"format":"text"}' $B/lists/$L/import`; `-d '{"content":"milk"}'`; `-d '{}'` | `content: is required`; `format: is required`; `format: is required; content: is required` |
| `curl ... -d '{}' $B/lists/$L/items/bulk`; `-d '{"items":[]}'`; `-d '{"items":[{"name":"milk"},{"name":"eggs","quantity":0}]}'` | `items: is required`; `items: must contain at least 1 item`; `items.1.quantity: must be greater than 0` (milk is not added either) |
| 501 bulk items: `node -e 'console.log(JSON.stringify({items: Array.from({length:501},(_,i)=>({name:`x${i}`}))}))' \| curl -s -w ' %{http_code}\n' -H "$A" -H "$J" -d @- $B/lists/$L/items/bulk` | `items: must contain at most 500 items` |

**7.** `curl -s -H "$A" $B/lists/$L | node -pe 'JSON.parse(require("fs").readFileSync(0)).items.length'`: the same count as before step 6.

**8. Someone else's list:** `W` = the demo user's "Weekly basics" id (as in M26.5); as the partner,
`curl -s -w ' %{http_code}\n' -H "Authorization: Bearer $TP" -H "$J" -d '{"format":"text","content":"milk"}' $B/lists/$W/import`
and the same to `/items/bulk` with `{"items":[{"name":"milk"}]}`: `{"error":"List not found"} 404` twice.

### M27.4 The iteration-4 answers: rename and the add form

| # | Command | Expected |
|---|---|---|
| 1 | `I=$(curl -s -H "$A" -H "$J" -d '{"name":"milk","quantity":2,"unit":"l","note":"semi"}' $B/lists/$L/items \| node -pe 'JSON.parse(require("fs").readFileSync(0)).id')` | (an item "milk, 2 l") |
| 2 | `c -X PATCH -H "$A" -H "$J" -d '{"name":"Bananas"}' $B/lists/$L/items/$I` | `Bananas \| 1 lb \| Produce \| product yes \| note "semi" \| completed false  200`: unit and quantity reset, note kept |
| 3 | `c -X PATCH -H "$A" -H "$J" -d '{"quantity":6,"unit":"bunch"}' $B/lists/$L/items/$I` | `Bananas \| 6 bunch \| ...  200`: the user sets them again |
| 4 | `c -X PATCH -H "$A" -H "$J" -d '{"name":"oat milk"}' $B/lists/$L/items/$I` | `oat milk \| 1 each \| Other \| product none \| ...  200`: the product owner's example |
| 5 | `c -X PATCH -H "$A" -H "$J" -d '{"name":"whole milk","quantity":3,"unit":"l"}' $B/lists/$L/items/$I` | `whole milk \| 3 l \| Dairy \| product yes \| ...  200`: values sent with the rename win |
| 6 | `c -X DELETE -H "$A" $B/lists/$L/items/$I` | `(no body)  204` |
| 7 | what the add form sends with `auto`: `c -H "$A" -H "$J" -d '{"name":"milk","quantity":1}' $B/lists/$L/items` | `milk \| 1 gal \| Dairy \| product yes \| ...  201` (the product's unit, D-142) |

The form itself is covered by the web test (M27.1). The page that holds it (the list detail page)
still fails on the client stubs (D-133), so it was not tried in a browser.

### M27.5 The log

```bash
grep -o '"event":"items_imported"[^}]*' logs/app/grocerysave-$(date -u +%F).log | sed 's/"message":"[^"]*",//; s/"userId":"[^"]*",//; s/"listId":"[^"]*",//'
grep -c 'free range\|dark roast\|Salt, fine\|salmon' logs/app/grocerysave-$(date -u +%F).log   # 0
```

Expected: `"source":"text","count":5,"matched":4`, `"source":"csv","count":4,"matched":2`,
`"source":"csv","count":4,"matched":4`, `"source":"bulk","count":3,"matched":3`, then `0`. The refused
imports of step 6 logged nothing at info.

### M27.6 Not verified yet, and open questions

- ~~Question D-147~~: answered in iteration 6, option A (pasted or uploaded items without a unit get the product's unit).
- The bulk form in the browser (the detail page fails on client stubs, D-133).
- Content near the 1 MB body limit: a file of that size is far over 500 items anyway, but it gets
  413 (`Request body is too large`) before it is parsed, not the 500-item message.

## M28. Security pass (API, iteration 6)

What was asked: with two users, prove that user B cannot read, rename, add items to, edit items of,
delete items of, import into, compare or delete user A's list, on every route, showing the status
each gets; show what `password_hash` stores and what register, login and `/me` answer; check that
user input never reaches SQL as text; fix what is not right. Decisions: D-149 to D-153 (and the
residual risks listed after them). Also in this iteration: D-147, option A (imports without a unit get
the product's unit), so M27.3 steps 1 and 2 now show `gal`, `dozen`, `lb` and `bag`.

Everything below was run in this iteration. The three evidence tools print Markdown; their complete
output of this iteration is in `logs/tests/` (names below).

### M28.1 The evidence report: two users, every route

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
LOG_LEVEL=silent bash tests/run-logged.sh security-check npx tsx tests/manual/security-check.ts
```

(It empties the test database.) Expected last line: `All checks passed.`, exit 0: 120 checks, 0 failed (`logs/tests/20261117T021244Z-security-check.log` holds the complete report). The report has six parts.

**1. What register, login and /me answer**: the full answers (status, `content-type`,
`cache-control`, `x-content-type-options`, body). Register gives `{"token": "...", "user": {"id":
"...", "email": "alice@example.com", "displayName": "Alice"}}`: the email trimmed and lower-cased,
no other field. Then the decoded token (`{"alg":"HS256","typ":"JWT"}` and `{"iat":...,"exp":...,
"sub":"<Alice's id>"}`), and 8 checks, all PASS. Among them: the bodies have exactly the keys
`token` / `user` and `id` / `email` / `displayName`, and no answer contains the password, a bcrypt
hash or the word "password".

**2. What the users table stores**: the columns of `users`, then (real values from a run of this iteration; every run makes new salts, so your hashes differ):

| email | display_name | password_hash | length |
|---|---|---|---|
| alice@example.com | Alice | `$2a$10$muGgwUkU2hBnyzwzAVsau.U5xH0xrSu7JRQwDDvgf8osD3vhK773.` | 60 |
| bob@example.com | Bob | `$2a$10$RGDT6yE3IK7lU2BrmMr0YOouHdNCzJn2/aVvlj3UAfFY4cI2UCkoO` | 60 |

Both users have the same random password, and the hashes differ (each has its own salt).
`$2a$` is bcrypt, `10` the cost, then 22 characters of salt and 31 of hash. The checks confirm
that `bcrypt.compare(password, hash)` is true, that no hash contains the password, and that
`password_hash` is the only column about the password.

**3. Bob against every route of Alice's list** (real output):

| # | Bob tries to | Request | Bob gets | Bob's answer | Alice's list unchanged | Alice on her own list |
|---|---|---|---|---|---|---|
| 1 | read the list | `GET /api/lists/:id` | 404 | `{"error":"List not found"}` | yes | 200 |
| 2 | rename the list | `PATCH /api/lists/:id` | 404 | `{"error":"List not found"}` | yes | 200 |
| 3 | move the list to his household | `PATCH /api/lists/:id` | 404 | `{"error":"List not found"}` | yes | 200 |
| 4 | rename, with a bad body | `PATCH /api/lists/:id` | 404 | `{"error":"List not found"}` | yes | 400 |
| 5 | add an item | `POST /api/lists/:id/items` | 404 | `{"error":"List not found"}` | yes | 201 |
| 6 | edit an item | `PATCH /api/lists/:id/items/:itemId` | 404 | `{"error":"List not found"}` | yes | 200 |
| 7 | delete an item | `DELETE /api/lists/:id/items/:itemId` | 404 | `{"error":"List not found"}` | yes | 204 |
| 8 | bulk-add items | `POST /api/lists/:id/items/bulk` | 404 | `{"error":"List not found"}` | yes | 201 |
| 9 | import text | `POST /api/lists/:id/import` | 404 | `{"error":"List not found"}` | yes | 201 |
| 10 | import CSV | `POST /api/lists/:id/import` | 404 | `{"error":"List not found"}` | yes | 201 |
| 11 | compare prices | `GET /api/lists/:id/comparison` | 404 | `{"error":"Not found: GET /api/lists/..."}` | yes | 404: **route not built yet** |
| 12 | optimise the purchase | `GET /api/lists/:id/optimization` | 404 | `{"error":"Not found: GET /api/lists/..."}` | yes | 404: **route not built yet** |
| 13 | delete the list | `DELETE /api/lists/:id` | 404 | `{"error":"List not found"}` | yes | 204 |

"Unchanged" means the SHA-256 of Alice's list row and of every column of every item is the same
before and after Bob's request. The last column is Alice doing the same on a fresh list of her own,
so each route is shown to work. Rows 11 and 12 prove nothing yet: comparison does not exist, so
everyone gets the unknown-path 404 (D-149). The report also checks that every `/api/lists/:id`
route in the app's route table has a row, that Bob's `GET /api/lists` does not contain Alice's list,
that Bob on Alice's list gets **byte-for-byte** the answer for a list id that does not exist, and that
Alice's id in capitals is 404 too.

**4. Indirect attempts**: Bob editing or deleting Alice's item through **his own** list id (404
`Item not found`); creating a list in Alice's household, or moving his own list into it (404
`Household not found`); sending `ownerId: <Alice>` (the list is his), `listId: <Alice's list>` in
bulk items (they land in his list), or a `productId` of his choice (ignored).

**5. No token, `Bearer garbage`, and Alice's id in a token signed with another secret**, on each of the
11 signed-in routes: 401 everywhere. `OPTIONS` on a list route without a token: 404 (D-151).

**6. SQL-looking input**: six payloads (`INJ1'); DROP TABLE users; --`, `INJ2' OR '1'='1`,
`INJ3"; SELECT pg_sleep(3); --`, `INJ4 \'; DELETE FROM shopping_lists; --`,
`INJ5' UNION SELECT password_hash FROM users --`, `INJ6 $1 $$ %s {0} ${x} E'\x41'`) through 11 inputs
each. Every one is stored and returned exactly as sent, or refused where a text cannot be valid: a
path id gives 404, `householdId` 400, and login 401. No request took longer than about 300 ms
(`pg_sleep(3)` never ran). The tables still exist, Postgres refused no input during the run, and
no request answered 500.

### M28.2 Postgres's own log: input arrives as parameters, never as SQL

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh sql-injection-evidence bash tests/manual/sql-injection-evidence.sh   # [postgres log file]
```

It turns on `log_statement = 'all'` for the **test database only**, runs the report of M28.1 with a
marker unique to the run (`INJ<time>X`) in every payload, resets the setting (also on Ctrl+C), and
sorts the logged entries that contain the marker. The log file defaults to `~/.local/gs-postgres.log`
(MANUAL_TESTING 0.5). Expected (this iteration's final run, `logs/tests/20261117T021219Z-sql-injection-evidence.log`; the first run, `...015201Z...`, gave the same counts):

```
Postgres log entries written during the run: 1239; statements executed: 732.
Entries containing the marker "INJ1794881539X": 48
  - as a bind-parameter value (DETAIL: parameters: ...):   48
  - anywhere else (SQL text, an error, a statement echo): 0

  SQL:    INSERT INTO shopping_lists AS l (owner_id, name, household_id) VALUES ($1, $2, $3) RETURNING ...
  values: $1 = '...', $2 = 'INJ1794881539X1''); DROP TABLE users; --', $3 = NULL
  ...
OK: every value carrying the marker reached Postgres as a bind parameter, never as SQL text.
```

Check afterwards that the setting is gone:
`psql "$TEST_DATABASE_URL" -Atc "SHOW log_statement"` gives `none` in a new session.

**That the check can fail**: with a query changed to paste the list name into its SQL
(`VALUES ($1, '${name}', $2)`), the same log shows the payload in a `STATEMENT` entry
(`... VALUES ($1, 'INJ6 $1 $$ %s {0} ${x} E'\x41'', $2) ...`) and `sql-log-check.ts` prints `FAILED`.

### M28.3 The static audit of every SQL statement

```bash
bash tests/run-logged.sh sql-audit npx tsx tests/manual/sql-audit.ts
```

It lists all 58 `.query()` calls in `server/src` (tests excluded) and what is interpolated into their
SQL text. Expected: `Statements whose SQL text is provably fixed: 54 of 58`, then 4 interpolations,
each `reviewed:` with its reason (the two `SET` lists built from fixed column names, the migration
files, seed's `upsert` with fixed SQL from its callers), and `OK: no user input can reach the SQL
text of any statement.` (`logs/tests/20261117T015301Z-sql-audit.log`). The unit test
`server/src/__tests__/sqlAudit.test.ts` runs it in `npm run test:unit`. With the planted
`'${name}'`, the audit prints `FAILED: 1 interpolation(s) not reviewed` and exits 1.

### M28.4 What was fixed, before and after

| # | Finding | Before (real) | After |
|---|---|---|---|
| F1 (D-150) | API answers without cache and sniffing directives | `curl -s -D - -o /dev/null -H 'Content-Type: application/json' -d '{"email":"demo@grocerysave.test","password":"'"$DEMO_PASSWORD"'"}' $B/auth/login`: `Content-Type`, `Content-Length`, `ETag`, `Date`, ... and no `Cache-Control` | `cache-control: no-store` and `x-content-type-options: nosniff` on every `/api` answer (report part 1) |
| F2 (D-151) | `OPTIONS` answered 200 without a token | `curl -s -i -X OPTIONS $B/lists/3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69`: `HTTP/1.1 200 OK`, `Allow: GET,HEAD,PATCH,DELETE`, `Content-Type: text/html`, body `GET,HEAD,PATCH,DELETE` | `404 {"error":"Not found: OPTIONS /api/lists/3f0c6a9e-..."}`, with or without a token |
| F3 (D-152) | A NUL byte in the login email reached Postgres | `curl ... -d '{"email":"demo\u0000@grocerysave.test","password":"x"}' $B/auth/login`: `{"error":"Invalid input"} 400`, and `WARN app.http database_input_rejected: ... (22021)` | `{"error":"Invalid email or password"} 401`, no query, no warning |
| H1 (D-153) | `updateItem` relied on zod to keep unknown keys out of its `SET` list | (safe only by that) | an unknown key throws before any SQL is sent (unit test) |

To see F1 and F2 yourself, start the server (M24.2) and run the two `curl`s of the Before column.
`curl -s -D - ...` now shows `Cache-Control: no-store`, and the `OPTIONS` call shows the 404.

### M28.5 Automated tests and the deliberate-bug checks

| File | Project | Tests | What it checks |
|---|---|---|---|
| `server/tests/security.test.ts` | api | 1 | walks the route table: for every `/api/lists/:id...` route, Bob with a valid body gets 404 `List not found`, byte-identical to a list that does not exist, and Alice's list fingerprint does not change; Alice gets through on the same routes |
| `server/src/__tests__/sqlAudit.test.ts` | unit | 1 | the static audit passes |
| `server/tests/app.test.ts` | api | +10 | the two headers on 200, 400, 401 and 404 answers; OPTIONS is 404 on 5 paths with and without a token; nothing changes outside `/api` |
| `server/tests/auth.test.ts` | api | +1 | a NUL or newline in the login email: 401, no credentials query, no warning |
| `server/src/services/__tests__/items.test.ts` | unit | +1 | `updateItem` refuses a key without a column |
| `src/utils/__tests__/parseListDetailed.test.ts` | unit | 28 | D-147: `unitWritten` for 17 line shapes, merging, CSV cells; the plain parsers equal the detailed ones without the flag on all 8 sample files |
| `server/tests/import.test.ts` | api | 56 | D-147 through HTTP (the sample files now compare units with "written: kept; else the product's") |

`security-mutations.sh` plants 7 bugs (each header removed, OPTIONS left to Express, the NUL email
queried, the `updateItem` guard removed, a list name pasted into SQL, every list visible): 7
`caught` (`logs/tests/20261117T015451Z-security-mutations.log`). `import-mutations.sh` gained 4
D-147 bugs.

### M28.6 Not covered, and residual risks

See the list after D-153: no rate limiting on login, 409 on register reveals accounts, tokens cannot
be revoked and live in `localStorage`, no `npm audit` (offline). Comparison and optimisation are not
built, so "B cannot compare A's list" is only guarded in advance (the route-table test and the
report's coverage check fail until those routes refuse other users).

## M29. Extremes (API, iteration 7)

What was asked: a paste of several thousand lines, a CSV with a quoted multi-line note, quantities 0
and -2, a name of white space only, a very long name, a JSON body of the wrong shape, with clear 400s,
no crashes and no partial writes; and the number of SQL statements `GET /api/lists` sends for a user
with 20 lists of 10 items. Decisions: D-154 to D-158 (D-158 is a **question**). Everything below was
run in this iteration; the outputs are the real ones.

### M29.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh api npm run test:api
bash tests/run-logged.sh unit npm run test:unit
```

`server/tests/extremes.test.ts` (77 tests). After **every** test it checks that the server still
answers `/api/health`, that nothing was answered 500, and that Postgres refused no input. Every
refusal is checked against a SHA-256 of **all** users, lists (with `updated_at`) and items taken
before the request: a refused request must leave it exactly as it was.

| Group | Cases |
|---|---|
| thousands of lines | 5000 different items: 400 `content: at most 500 items at a time (found 5000)`, under 5 s. 5000 lines merging into 10 items: 201, quantities 500. 3000 lines in six shapes coming down to exactly 500 items: 201. A paste over 1 MB: 413. 499 good lines and one 130-character name: 400 naming item 500, none of the 499 written. One 900 KB line of `a, a, a, ...`: 400 in seconds, not a hang |
| parsing outside the lock | while another connection holds the list, a refused import answers 400 at once (D-157) |
| multi-line CSV notes | LF and CRLF inside quotes: one item, note on one line; doubled quotes; a quoted name over two lines; a multi-line note over 200 characters: 400 naming the item; a quote never closed: the rest of the file is the last cell (the fixed CSV reader's rule), no crash |
| quantities | 0, -2, -0, 0.0004, `1e400`, `-1e400`, 1e308, 10000000, 9999999.9995, `"2"`, `null`, `true`, `[2]`: each 400 with its message for a single add, an edit and a bulk add (as `items.3.quantity: ...`). In a paste, `0 milk` and `-2 milk` are names with quantity 1; in a CSV, 0, -2 and `abc` become 1 (D-158) |
| blank names | 11 blank or invisible names (spaces, tab, newlines, NBSP, ideographic and em spaces, BOM, zero-width space, soft hyphen, word joiner + ZWJ...): 400 `name: is required` for list create and rename, item add and rename, bulk. Blank unit 400, blank note means no note. A pasted line with only a ZWJ: 400 naming it. An emoji family (joined by ZWJ) in a real name is kept |
| long names | list name, list rename, item name, item rename, bulk item name: the limit in emoji passes; one more, and 500,000 characters, are 400 `... must be at most N characters`; over 1 MB is 413 |
| wrong shapes | on all 8 write routes: `[]`, `[{"name":"milk"}]` give `The request body must be a JSON object`; `"milk"`, `42`, `null`, `true`, truncated JSON, unquoted keys give `Malformed JSON body`. 18 field-level shapes (arrays, objects, strings where numbers go, wrong keys...). 200,000 levels of nesting: 400. `__proto__` / `constructor.prototype` keys: no pollution. JSON as `text/plain`: 400 `name: is required`. A repeated key: the last wins |
| query count | see M29.4 |

Also `src/utils/__tests__/parseListSigns.test.ts` (11, D-156) and
`server/src/middleware/__tests__/validate.test.ts` (21, `isBlank`).

**The deliberate-bug check** (about 6 minutes):
`bash tests/run-logged.sh extremes-mutations bash logs/tests/extremes-mutations.sh` plants 9 bugs.
Examples: the size not checked before rounding, invisible names accepted, invisible units accepted,
`-2` read as a bullet again, parsing back inside the transaction, the import limit 5000, the body
limit 10 MB, one items query per list. Expected: 9 `caught`, `survivors: 0`. An earlier run had a
survivor, a check after rounding that could never fire (the check before rounding already refuses
anything above the maximum), so that dead check was removed.

### M29.2 By hand

Start the API as in M24.2, then in a second terminal:

```bash
export JWT_SECRET=$(openssl rand -hex 32)
B=http://127.0.0.1:3001/api; J='Content-Type: application/json'
TD=$(curl -s -H "$J" -d '{"email":"demo@grocerysave.test","password":"'"$DEMO_PASSWORD"'"}' $B/auth/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'); A="Authorization: Bearer $TD"
L=$(curl -s -H "$A" -H "$J" -d '{"name":"Extremes"}' $B/lists | node -pe 'JSON.parse(require("fs").readFileSync(0)).id')
count() { curl -s -H "$A" $B/lists/$L | node -pe 'JSON.parse(require("fs").readFileSync(0)).items.length'; }
c() { curl -s -w ' %{http_code}\n' "$@" | cut -c1-160; }
# imp <text|csv> < content: imports stdin and prints "N item(s): name | quantity unit | note ..." or the error
imp() { node -e 'console.log(JSON.stringify({format: process.argv[1], content: require("fs").readFileSync(0, "utf8")}))' "$1" | curl -s -w ' %{http_code}' -H "$A" -H "$J" -d @- $B/lists/$L/import | node -e 'const t=require("fs").readFileSync(0,"utf8"); const m=/ (\d{3})$/.exec(t); const o=JSON.parse(t.slice(0,m.index)); console.log(o.error ? `${JSON.stringify(o)}  ${m[1]}` : `${o.items.length} item(s): ${o.items.map(i=>`${i.name} | ${i.quantity} ${i.unit}${i.note ? ` | note "${i.note}"` : ""}`).join("; ")}  ${m[1]}`)'; }
```

| # | Command | Expected (real output) |
|---|---|---|
| 1 | `seq 1 5000 \| sed 's/^/item number /' \| imp text`, then `count` | `{"error":"content: at most 500 items at a time (found 5000)"}  400`; `0` |
| 2 | `for i in $(seq 1 500); do printf -- '- bananas\n2 milk\nmilk\n'; done \| imp text` (1500 lines) | `2 item(s): bananas \| 500 lb; milk \| 1500 gal  201` (merged; units from the catalog, D-147) |
| 3 | `printf 'name,quantity,unit,note\r\nMilk,2,l,"first line\nsecond line\r\nthird line"\r\n' \| imp csv` | `1 item(s): Milk \| 2 l \| note "first line second line third line"  201` |
| 4 | `c -H "$A" -H "$J" -d '{"name":"milk","quantity":0}' $B/lists/$L/items`; the same with `-2`; `c ... -d '{"items":[{"name":"a"},{"name":"milk","quantity":-2}]}' $B/lists/$L/items/bulk`; `c ... -d '{"name":"milk","quantity":1e400}' ...` | `quantity: must be greater than 0` (twice), `items.1.quantity: must be greater than 0` (and `a` is not added either), `quantity: must be at most 9999999.999`; each `400` |
| 5 | `printf '0 milk\n-2 milk\n- 2 bread\n' \| imp text` and `printf 'name,quantity\nmilk,0\neggs,-2\n' \| imp csv` | `3 item(s): 0 milk \| 1 each; -2 milk \| 1 each; bread \| 2 loaf  201` and `2 item(s): milk \| 1 gal; eggs \| 1 dozen  201`: the parser rules, not 400s (D-156, question D-158) |
| 6 | `c -H "$A" -H "$J" -d '{"name":"   "}' $B/lists`; `c ... -d '{"name":"\u200b\u200b"}' $B/lists/$L/items`; `c ... -d '{"name":"\t\n"}' $B/lists/$L/items` | `{"error":"name: is required"} 400` three times (the zero-width spaces too, D-155) |
| 7 | a list name of 101 `x`, an item name of 121 `y`: `c -H "$A" -H "$J" -d "{\"name\":\"$(printf 'x%.0s' $(seq 1 101))\"}" $B/lists` and the same with 121 to `.../items`; 1.1 MB: `node -e 'console.log(JSON.stringify({name:"z".repeat(1100000)}))' \| c -H "$A" -H "$J" -d @- $B/lists` | `name: must be at most 100 characters` 400; `name: must be at most 120 characters` 400; `Request body is too large` 413 |
| 8 | `c ... -d '[]' $B/lists`; `-d '"milk"' .../items`; `-d '{"items":"milk"}' .../items/bulk`; `-d '{"name":{"first":"milk"}}' $B/lists`; `-d '{"format":"text","content":["milk"]}' .../import` | `The request body must be a JSON object`; `Malformed JSON body`; `items: must be a list of items`; `name: must be text`; `content: must be text`; each `400` |
| 9 | `count` after all of the above | the items of steps 2, 3 and 5 only: nothing from a refused request |

No request was answered 500. Check with the server log (M24.5):
`grep -c '"level":"error"' logs/app/grocerysave-$(date -u +%F).log` and
`grep -c database_input_rejected logs/app/grocerysave-$(date -u +%F).log` both give `0`.

### M29.3 How long parsing takes (the worst cases found)

Measured with the parsers alone (best of 5 runs, warm; `npx tsx` scripts in this iteration), for content
near the 1 MB body limit:

| Content | Size | Time |
|---|---|---|
| 5000 ordinary lines (`3 kg item 17 (note 17)`) | 130 KB | 61 ms (cold) |
| 40,000 ordinary lines | 927 KB | 279 ms (cold) |
| one line of `a, a, a, ...` | 1000 KB | 135 ms (1.06 s cold) |
| one line of `1 1 1 ...` | 1000 KB | 112 ms (1.16 s cold) |
| one line of `a (a (a ( ...` | 1000 KB | 315 ms (1.15 s cold) |
| CSV: one quoted note with 150,000 newlines | 732 KB | 68 ms |
| CSV: 100,000 rows with doubled quotes | 781 KB | 304 ms |
| CSV: a quote never closed | 879 KB | 132 ms |

Time grows about linearly up to 512 KB (x2 per doubling); nothing explodes. The body limit caps it.
Since D-157 this parsing runs before any database connection or lock is taken.

### M29.4 The SQL statements of `GET /api/lists`

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh query-count npx tsx tests/manual/query-count.ts     # [postgres log file]
```

It empties the test database; creates users with 20 lists of 10 items, 1 list and 100 lists; turns
on `log_statement = 'all'` for the test database only; calls `GET /api/lists` over HTTP for each;
counts the statements the app sent (every `pg` `Client.query` call) and those Postgres logged as
executed between two marker statements; and resets the setting. Expected
(`logs/tests/20261117T022237Z-query-count.log`):

```
## 20 list(s) of 10 items: GET /api/lists -> 200, 20 lists, 200 items
Statements sent by the app (pg Client.query calls): 3
Statements Postgres logged as executed for the request: 3
  1. SELECT id, email, display_name FROM users WHERE id = $1
  2. SELECT l.id, l.name, l.owner_id, l.household_id, l.created_at, l.updated_at FROM shopping_lists l WHERE l.owner_id = $1 ORDER BY l.updated_at DESC, l....
  3. SELECT id, list_id, name, quantity, unit, category, note, product_id, completed FROM list_items WHERE list_id = ANY($1::uuid[]) ORDER BY list_id, posi...
```

(Since API iteration 15 the second statement reads `WHERE (l.owner_id = $1 OR (l.household_id IS NOT NULL
AND EXISTS (SELECT 1 FROM household_members hm ...)))`: lists shared with the caller's households are
included, D-202. Still one statement.)

then the same 3 for 1 list (10 items) and 100 lists (1000 items). **The number is 3**: the token's
user, the lists, all their items in one query. With the classic mistake planted (one items query
per list), the same tool shows 22 and 102. `extremes.test.ts` checks 3 (and 2 for a user without
lists) in the test suite.

### M29.5 Open question, and what is not covered

- ~~Question D-158~~: answered in iteration 8: keep the number in the name (the stage-1 parser rules
  stay; no 400 for quantities 0 and -2 in a paste or CSV).
- Names that draw nothing but are not white space or format characters to Unicode (U+3164 Hangul
  filler, U+2800 braille blank) are accepted (D-155).
- A CSV quote that is never closed takes the rest of the file into its cell: the rule of the fixed
  CSV reader (`src/utils/csv.ts`), not a 400.

## M30. Where the API stands (API, iteration 8)

### M30.1 The four checks

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh typecheck npm run typecheck
bash tests/run-logged.sh lint      npm run lint
bash tests/run-logged.sh unit      npm run test:unit
bash tests/run-logged.sh api       npm run test:api
```

Results of this iteration: typecheck exit 0, no output (`logs/tests/20261117T024511Z-typecheck.log`);
lint exit 0, no output (`...024533Z-lint.log`); unit **30 suites, 1399 tests passed** in 18 s
(`...024551Z-unit.log`); API **13 suites, 479 tests passed** in 103 s (`...024613Z-api.log`).

### M30.2 What TECH_SPEC 6 still lacks

Endpoint inventory: `src/services/api.ts` calls 33 endpoints; the server has 13 of them plus health.
To list them, compare the client's calls with the server's route table (`listApiRoutes`); the
check done in this iteration is in DECISIONS ("Gaps at the end of API iteration 8").

- **Built**: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `GET|POST /lists`,
  `GET|PATCH|DELETE /lists/:id`, `POST /lists/:id/items`, `PATCH|DELETE /lists/:id/items/:itemId`,
  `POST /lists/:id/items/bulk`, `POST /lists/:id/import`, and `GET /health`.
- **Missing (20)**: `GET /chains`, `GET /stores`, `GET /products`, `GET /products/:id/price-history`,
  `GET /lists/:id/comparison`, `GET /lists/:id/optimization`, `POST /routes/optimize`,
  `GET|PUT /preferences`, `GET|POST /households`, `POST /households/:id/members`,
  `DELETE /households/:id/members/:userId`, `DELETE /households/:id`, `GET /deals`,
  `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all`,
  `GET /sync/status`, `POST /sync/run`; and the service `generateDealNotifications`.
- **Missing (TECH_SPEC 6.2)**: `server/src/index.ts` and `createApp`'s `staticDir`. `npm start` and
  `npm run dev` fail today: `Error [ERR_MODULE_NOT_FOUND]: Cannot find module
  '/workspace/server/src/index.ts'`.
- **In the built endpoints, not yet as the spec says**: household visibility (a member sees and
  edits a shared list; a member gets 403 for deleting or moving it). It was deferred on purpose
  (iteration 3); the code is ready and unit-tested, but no member can reach a shared list yet (D-125).

## M31. Preferences (API, iteration 9)

What exists: `GET /api/preferences` and `PUT /api/preferences` (TECH_SPEC 6.3). A user who never
saved preferences gets the defaults; a PUT sends any subset of the eight fields, which are checked,
merged into what is stored (one SQL statement) and answered as the full object. Choices: D-159 to
D-167, with **one question** (D-163: the settings page re-sends ids of chains that no longer exist).

**Status of the evidence.** This machine still has no `node_modules`, so Jest, supertest, Express and
`pg` could not run this iteration (D-167). What ran is in M31.2, with its logs. The API tests (M31.1)
and the `curl` steps (M31.3) are ready; their expected results were computed with the route's own
code, not observed over HTTP. Run M31.1 first next iteration.

**Update, API iteration 10: verified.** With `node_modules` in place: typecheck and lint clean; unit 31
suites / 1498 tests and API 14 suites / 612 tests, on the first run; the deliberate-bug check 31
caught, 0 survivors (`logs/tests/20261117T132620Z-preferences-mutations.log`). M31.3 and M31.4 were run
exactly as written and gave exactly the expected output
(`logs/tests/20261117T133954Z-m31-preferences-by-hand.log`). M31.5's last command was wrong and is
corrected below.

### M31.1 The automated tests (run them first once `node_modules` is in place)

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh typecheck npm run typecheck
bash tests/run-logged.sh lint      npm run lint
bash tests/run-logged.sh unit      npm run test:unit
bash tests/run-logged.sh api       npm run test:api
bash tests/run-logged.sh preferences-mutations node tests/manual/preferences-mutations.mjs   # about 4 minutes
```

Expected: typecheck and lint exit 0 with no output; `test:unit` 31 suites, 1498 tests; `test:api` 14
suites, 612 tests; the mutation run `31 caught; survivors: 0; patterns not found or broken: 0`.

| File | Project | Tests | What it checks |
|---|---|---|---|
| `server/src/routes/__tests__/preferences.test.ts` | unit | 99 | the defaults are the spec object, with a fresh copy each time; the row mapping (a home only with both coordinates; `-0` is 0); the upsert parameters (defaults with the patch applied, only the fields sent are named, `home: null` counts as sent); **every rule**: 22 accepted bodies (the limits included) and 61 refused ones, each with the exact message the API sends; rounding (0.125 to 0.13, 12.345 to 12.35); unknown keys dropped; the unknown-chain message; the chain lookup: one query, exact case, a NUL id never sent |
| `server/tests/preferences.test.ts` | api | 133 | see below |

`preferences.test.ts` (api), against the real catalog's 8 chains. After every test it checks that
nothing was answered 500 and that Postgres refused no input:

- **GET**: the defaults for a user without a row (and no row written); a row holding only `user_id`
  reads as the defaults; a stored row (numbers as numbers); the seeded demo user (home 29.2 /
  -81.045) and partner (defaults); each user reads their own.
- **access**: both routes are in the route table as signed-in; 401 without a token or with a bad one,
  nothing written; `PATCH`, `POST`, `DELETE` and sub-paths are the JSON 404 with and without a token.
- **merge**: a first partial save; eight saves in a row, each keeping the others; a full object,
  column by column; `home: null` clears both columns, and a save without `home` keeps it; the demo
  user's seeded home cleared and replaced; `{}` and a typo-only body change nothing (no row,
  `updated_at` unchanged); unknown keys cannot reach another user; the limits of every rule; `3.0`
  and `-0`; rounding; chain lists (order, duplicates, `[]`, all 8 chains in both lists); a stored id
  that no longer exists does not block other changes, but re-sending it is refused (D-163); **8
  simultaneous saves of 8 different fields all survive**; one user's save never touches another's row.
- **every rule is a 400 that writes nothing**: 54 cases (7 for `maxStores`, 6 travel cost, 5
  threshold, 11 home, 3 travel mode, 3 notify, 13 chain lists, 3 combined, 3 body shapes), each run
  for a user without a row (none created) and a user with one (unchanged, `updated_at` included).
- **log**: `preferences_updated` with the user and the field names, never the coordinates or chain
  ids; `{}` and refused saves log nothing.

**The deliberate-bug check** (`tests/manual/preferences-mutations.mjs`) plants 31 bugs one at a time
and restores the files after each. 23 must be caught by the unit tests: limits moved, checks done
after rounding, `home: null` refused, a coordinate optional, a third travel mode, `notifyDeals`
coerced, no de-duplication, no list limit, unknown keys rejected, a half home read as a location,
every field treated as sent, `null` home stored as 0, 0, a NUL id sent to Postgres, chain ids compared
ignoring case. 8 must be caught by the API tests: every column overwritten, home cleared by every
save, chain existence not checked, GET writing a row, a read-merge-write in JavaScript that loses
simultaneous saves, `{}` writing a row, values in the log, the user id taken from the body. A mutant
that does not parse is reported as `BROKEN MUTANT`, not counted as caught. `--only unit` runs the
first group without a database.

### M31.2 The checks that ran this iteration (no `node_modules`)

A copy of the repository in `/tmp/gs-harness` with zod 3.23.8 (found on this machine inside
another tool), typed stand-ins for the missing packages, and a stand-in for the Jest API. Nothing
was installed in the repository. Logs in `logs/tests/`:

| Check | Result | Log |
|---|---|---|
| the unit test file, 99 tests | all pass | `20261117T131248Z-preferences-unit-shim.log` |
| deliberate bugs for the unit tests (`--only unit`) | 23 caught, 0 survivors | `20261117T131131Z-preferences-mutations-unit-shim.log` |
| the exact upsert statement in `psql`, PostgreSQL 16.15, real schema (below) | as expected | `20261117T131239Z-preferences-sql-check.log` |
| SQL audit (`tests/manual/sql-audit.ts`), after the fix D-166 | `OK`, 57 of 61 statements provably fixed | `20261117T131249Z-sql-audit.log` |
| the audit against 3 planted SQL bugs | 3 caught | `20261117T131310Z-sql-audit-plants.log` |
| `tsc`, server settings, stand-ins for express / pg / jsonwebtoken / bcryptjs / supertest / Jest | no error in this iteration's files | `20261117T131256Z-typecheck-standins.log` |

You can run the SQL check yourself. It needs only `psql`, `npx tsx` and a test database, and it
**empties the users table** of that database:

```bash
TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test bash tests/manual/preferences-sql-check.sh
```

Expected (lines from this iteration's log; the times differ):

```
## 1. first save of user A, {maxStores: 5}: a row with 5 and the defaults
 included_chains | excluded_chains | max_stores | travel_cost_per_km | travel_mode | home_latitude | home_longitude | notify_deals | deal_threshold_pct 
-----------------+-----------------+------------+--------------------+-------------+---------------+----------------+--------------+--------------------
 {}              | {}              |          5 |               0.00 | driving     |               |                | t            |              10.00
## 2. {travelMode: "walking"}: the parameters carry the default maxStores 3, but maxStores was not sent, so it stays 5
 {}              | {}              |          5 |               0.00 | walking     |               |                | t            |              10.00
## 4. {home: null}: both coordinates cleared, everything else kept
 {freshmart,harvest} | {}              |          5 |               0.00 | walking     |               |                | t            |              10.00
## 7. a row with only user_id (user C) holds the schema defaults = TECH_SPEC 6.3: {} {} 3 0 driving null null t 10
 {}              | {}              |          3 |               0.00 | driving     |               |                | t            |              10.00
## 8. values the API refuses, sent straight to Postgres
   maxStores 9 (CHECK), travel cost 1e8 (numeric(10,2)), threshold 1000 (numeric(5,2)): refused by the schema
ERROR:  new row for relation "user_preferences" violates check constraint "user_preferences_max_stores_check"
ERROR:  numeric field overflow
ERROR:  numeric field overflow
   threshold 100.5 and latitude 95: ACCEPTED by the schema (no such limits there); only the API stops them
## 9. two saves at once for user B (no row yet): A {maxStores: 7} holds its insert open 2 s; B {travelMode: walking} starts 0.5 s later
   A saved maxStores 7, not committed: 13:12:41.01
   B starts: 13:12:41.514
   A commits: 13:12:43.018
   B finished: 13:12:43.02
   final row (expected 7 and walking: neither save lost):
   max_stores 7, travel_mode walking
```

Step 9 is the point of D-162: B waits for A, then keeps both changes.

### M31.3 By hand, with `curl`

Start the API as in M24.2 (`npm run db:reset`, `JWT_SECRET`, `npx tsx tests/manual/api-skeleton.ts`).
The route table it prints now ends with:

```
  GET    /api/preferences             signed-in
  PUT    /api/preferences             signed-in
```

In a second terminal:

```bash
export JWT_SECRET=$(openssl rand -hex 32)
B=http://127.0.0.1:3001/api; J='Content-Type: application/json'
tok() { curl -s -H "$J" -d "{\"email\":\"$1\",\"password\":\"$DEMO_PASSWORD\"}" $B/auth/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'; }
TD=$(tok demo@grocerysave.test); TP=$(tok partner@grocerysave.test)
g() { curl -s -w ' %{http_code}\n' -H "Authorization: Bearer $1" $B/preferences; }                       # g <token>
p() { curl -s -w ' %{http_code}\n' -X PUT -H "Authorization: Bearer $1" -H "$J" -d "$2" $B/preferences; }   # p <token> '<json>'
```

**Reading, and who may** (the partner has no row; the demo user has the seeded home):

| # | Command | Expected |
|---|---|---|
| 1 | `g $TP` | `{"includedChains":[],"excludedChains":[],"maxStores":3,"travelCostPerKm":0,"travelMode":"driving","home":null,"notifyDeals":true,"dealThresholdPct":10} 200` |
| 2 | `g $TD` | the same with `"home":{"lat":29.2,"lng":-81.045}` |
| 3 | `curl -s -w ' %{http_code}\n' $B/preferences`, then the same with `-X PUT -H "$J" -d '{"maxStores":5}'` | `{"error":"Authentication required"} 401` twice |
| 4 | `curl -s -w ' %{http_code}\n' -X PATCH -H "Authorization: Bearer $TD" $B/preferences` | `{"error":"Not found: PATCH /api/preferences"} 404` (only GET and PUT exist) |
| 5 | `curl -s -w ' %{http_code}\n' $B/chains` | `{"error":"Not found: GET /api/chains"} 404`: not built yet, so a 404 for everyone (D-108) |

**Merging** (the partner, one step after the other; each answer is the full object):

| # | Command | Expected |
|---|---|---|
| 6 | `p $TP '{"maxStores":5}'` | `{"includedChains":[],"excludedChains":[],"maxStores":5,"travelCostPerKm":0,"travelMode":"driving","home":null,"notifyDeals":true,"dealThresholdPct":10} 200` |
| 7 | `p $TP '{"travelMode":"walking"}'` | `..."maxStores":5,"travelCostPerKm":0,"travelMode":"walking","home":null,...` 200 (5 kept) |
| 8 | `p $TP '{"home":{"lat":29.21,"lng":-81.03}}'` | `..."travelMode":"walking","home":{"lat":29.21,"lng":-81.03},...` 200 |
| 9 | `p $TP '{"home":null}'` | `..."maxStores":5,...,"travelMode":"walking","home":null,...` 200 (cleared; the rest kept) |
| 10 | `p $TP '{"includedChains":["freshmart","valugrocer","freshmart"],"excludedChains":["sunrise"]}'` | `{"includedChains":["freshmart","valugrocer"],"excludedChains":["sunrise"],"maxStores":5,...}` 200 (duplicate dropped) |
| 11 | `p $TP '{"travelCostPerKm":0.125,"dealThresholdPct":12.345,"notifyDeals":false}'` | `{"includedChains":["freshmart","valugrocer"],"excludedChains":["sunrise"],"maxStores":5,"travelCostPerKm":0.13,"travelMode":"walking","home":null,"notifyDeals":false,"dealThresholdPct":12.35} 200` (rounded as stored, D-160) |
| 12 | `p $TP '{}'` | the same object, 200: nothing to change, nothing written (D-159) |
| 13 | `g $TD` | as in step 2: the partner's saves did not touch the demo user |

**Every rule** (the partner; each is a 400 and changes nothing):

| # | Command | Expected |
|---|---|---|
| 14 | `p $TP '{"maxStores":0}'`, then `9`, then `2.5` | `{"error":"maxStores: must be a whole number from 1 to 8"} 400` three times |
| 15 | `p $TP '{"maxStores":"3"}'` | `{"error":"maxStores: must be a number"} 400` |
| 16 | `p $TP '{"travelCostPerKm":-0.01}'` | `{"error":"travelCostPerKm: must be 0 or more"} 400` |
| 17 | `p $TP '{"travelCostPerKm":1e400}'` | `{"error":"travelCostPerKm: must be at most 99999999.99"} 400` |
| 18 | `p $TP '{"dealThresholdPct":100.01}'`, then `-1` | `{"error":"dealThresholdPct: must be from 0 to 100"} 400` twice |
| 19 | `p $TP '{"home":{"lat":91,"lng":0}}'` | `{"error":"home.lat: must be from -90 to 90"} 400` |
| 20 | `p $TP '{"home":{"lat":0,"lng":-181}}'` | `{"error":"home.lng: must be from -180 to 180"} 400` |
| 21 | `p $TP '{"home":{"lat":29.2}}'` | `{"error":"home.lng: is required"} 400` |
| 22 | `p $TP '{"home":"29.2,-81.03"}'` | `{"error":"home: must be { lat, lng } or null"} 400` |
| 23 | `p $TP '{"travelMode":"cycling"}'` | `{"error":"travelMode: must be \"driving\" or \"walking\""} 400` |
| 24 | `p $TP '{"notifyDeals":"true"}'` | `{"error":"notifyDeals: must be true or false"} 400` |
| 25 | `p $TP '{"includedChains":["nope"]}'`, then `["FreshMart"]` | `{"error":"includedChains: unknown chain id \"nope\""} 400`, then the same with `\"FreshMart\"` (ids are exact) |
| 26 | `p $TP '{"excludedChains":"sunrise"}'` | `{"error":"excludedChains: must be a list of chain ids"} 400` |
| 27 | `p $TP '{"maxStores":6,"excludedChains":["harvest","nope"]}'` | `{"error":"excludedChains: unknown chain id \"nope\""} 400`, and `maxStores` stays 5 |
| 28 | `p $TP '{"maxStores":0,"travelMode":"bike","home":{"lat":95,"lng":0}}'` | `{"error":"maxStores: must be a whole number from 1 to 8; travelMode: must be \"driving\" or \"walking\"; home.lat: must be from -90 to 90"} 400` (all problems at once) |
| 29 | `g $TP` | exactly the answer of step 11: none of steps 14 to 28 wrote anything |

No request was answered 500: `grep -c '"level":"error"' logs/app/grocerysave-$(date -u +%F).log`
and `grep -c database_input_rejected logs/app/grocerysave-$(date -u +%F).log` both give `0`.

### M31.4 What the database holds

```bash
psql "$DATABASE_URL" -c "SELECT u.email, p.max_stores, p.travel_cost_per_km, p.travel_mode, p.home_latitude, p.home_longitude,
  p.included_chains, p.excluded_chains, p.notify_deals, p.deal_threshold_pct FROM user_preferences p JOIN users u ON u.id = p.user_id ORDER BY u.email"
```

Expected after M31.3: two rows. `demo@grocerysave.test`: 3, 0.00, driving, 29.2, -81.045, `{}`,
`{}`, t, 10.00 (the seed's row, untouched). `partner@grocerysave.test`: 5, 0.13, walking, empty,
empty, `{freshmart,valugrocer}`, `{sunrise}`, f, 12.35. The partner's row was created by step 6; before
that, steps 1 and 3 wrote nothing.

### M31.5 The log

```bash
L=logs/app/grocerysave-$(date -u +%F).log
grep '"event":"preferences_updated"' $L | grep -o '"changed":\[[^]]*\]'
grep '"component":"app.http' $L | grep -c '29.21\|81.03\|valugrocer'   # 0: no coordinates, no chain ids
```

Expected: six `preferences_updated` lines, one for each of steps 6 to 11, with `changed`
`["maxStores"]`, `["travelMode"]`, `["home"]`, `["home"]`, `["includedChains","excludedChains"]` and
`["travelCostPerKm","notifyDeals","dealThresholdPct"]` (field names in the model's order, not the
order sent). None for step 12 (`{}`) or for the refusals. The count is `0` (D-165). It looks only at the
HTTP layer's records (`app.http...`): the same file also holds the seed's sync records from
`db:reset`, which name the chains (`valugrocer`). The first version of this step grepped the whole file
and counted those 8 lines (found when the step was first run, API iteration 10).

### M31.6 In the browser: not yet

The settings page (`/settings`) loads `/api/preferences` and `/api/chains` together and shows
`Could not load your preferences: ...` when either fails. `GET /api/chains` is not built, so the
store, trip and notification sections cannot be tried in the browser until it is (see the end of
the iteration-9 section in DECISIONS). Everything the sections send goes through `PUT /api/preferences`,
which is covered above.

**Update, API iteration 13**: `GET /api/chains` exists now, and both calls answer 200, but the page still
does not render. It stops in the error boundary on a client stub, `validateTrip` (TECH_SPEC 7.3.2),
which the trip section calls (M35.6).

### M31.7 Not verified yet, and open questions

- ~~Not run (D-167)~~: all run in API iteration 10, all as expected (see the update at the top of M31).
- ~~Question D-163~~: answered in iteration 10: keep the spec rule.
- **To confirm**: D-159 (`{}` is a 200 that changes nothing, not a 400 as for lists) and D-160
  (extra decimals are rounded, not refused).
- Excluding every chain is accepted (D-161). Comparisons then have no stores; the client already
  warns about it.


## M32. Price comparison (API, iteration 10)

What exists: `GET /api/lists/:id/comparison[?allStores=true]` (TECH_SPEC 6.3). One basket line per
item; the stores are all stores, filtered by the **caller's** chain preferences unless
`allStores=true`; the prices are the latest snapshot (`current_prices`); the result is `compareBasket`.
Choices: D-168 to D-174. The question of this iteration, D-169 (an item in another unit than its
product, such as "500 ml milk", was priced as 500 gallons), was answered in iteration 11: **price one
package and flag the row** (D-175, M33). Everything below was run in iterations 10 and 11; the outputs
are the real ones, from iteration 11.

### M32.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh api  npm run test:api
bash tests/run-logged.sh comparison-mutations node tests/manual/comparison-mutations.mjs   # about 4 minutes
```

Results of this iteration: typecheck and lint clean; unit **32 suites, 1511 tests**; web 1 suite, 5 tests;
API **15 suites, 647 tests** (`logs/tests/20261117T134742Z-unit.log`, `...134807Z-web.log`,
`...134817Z-api.log`); planted bugs **18 caught, 0 survivors**
(`...134302Z-comparison-mutations.log`).

`server/tests/comparison.test.ts` (35 tests in iteration 10; 36 since iteration 11, when the unit test became "one package, flagged" and a test that every row carries `unitMismatch` was added) runs against the real catalog and all four weekly feeds.
After every test it checks that nothing was answered 500 and that Postgres refused no input. The
three proofs you asked for:

| Proof | Tests |
|---|---|
| **the golden list reproduces the spreadsheet** | a list of the 16 products built through the API, and the seeded "Weekly basics" (short names like "Milk"): every store's total, vs optimal and vs cheapest ($ and %), the average (144.0925 unrounded, 144.09), high 182.79, optimal 115.56, savings 28.53 / 19.80 %, cheapest Sunrise 134.61, every row's average / high / low / savings / %, and **all 128 cells** |
| **the latest snapshot, not an older one** | (1) all 128 prices equal the 2026-11-09 rows of `price_history`; 4 snapshots are stored, and each older one would change **every** store's total. (2) **Week by week**: with only the feeds up to 2026-11-02 synced, the totals are that week's (Sunrise 137.56, FreshMart 138.11, ...); after the 2026-11-09 feed is synced, the spreadsheet. (3) A row dated later wins at once (FreshMart milk 2.50 on 2026-11-16 gives 134.81); a row with an older date written afterwards does not (Sunrise milk stays 4.01, not 0.01). (4) A product missing from a store's latest feed keeps its last known price (D-170). (5) A store with no price at all for an item is incomplete: a null cell, left out of the average and the cheapest |
| **an empty list gives zeros** | 200 with no rows, every store total 0 and complete, every summary figure 0, the first store (Budget Basket) as cheapest (D-24); also with every chain excluded (no stores: no columns, `cheapestStoreId` null), a list of unmatched items, and a list emptied by deleting its item |

Also: stores ordered by chain **name** then store name, not by id. The seeded ids sort like the names,
so the test adds a chain `aaa-zeta` named "Zeta Foods" and a second FreshMart store. Also tested:
included / excluded chains (every figure recomputed over those stores), a chain both included and
excluded, `allStores=true` / `false`, every chain excluded, another user's preferences not used;
quantities (2 x 3.20 = 6.40; 1.5 x 1.09 = 1.64); the unit not converted (D-169); completed,
repeated and unmatched items; the 404s (someone else's list, a missing one, a malformed id; an
upper-case id works); `allStores` values `1`, `yes`, `TRUE`, `True`, empty, and given twice: 400 on
your own list, 404 on someone else's; other query keys ignored; nothing written; **6 SQL statements**
for 1, 16 or 120 items (5 with `allStores=true` or no products).

`server/src/services/__tests__/comparison.test.ts` (13, unit): basket lines, product ids, the
`allStores` rule.

**The deliberate-bug check** (`tests/manual/comparison-mutations.mjs`, which uses the shared
`tests/manual/mutation-runner.mjs`) plants 18 bugs: the oldest snapshot, the last row written instead
of the latest date, the regular price instead of the price paid, one price query per product, a price
query without products, preferences ignored, `allStores` ignored, `allStores=false` read as true, any
`allStores` value accepted, stores by chain id, latitude and longitude swapped, quantity always 1,
completed items dropped, unmatched items dropped, the product id as the line key, an empty list
refused, the query checked before the list, and no visibility check. **The first run had one
survivor**, stores ordered by chain id: for the 8 seeded chains, id order and name order happen to be
the same. The "Zeta Foods" test was added for it, and the second run caught all 18.

**Security**: `security.test.ts` (route-table walk) now includes the comparison. The manual report
`LOG_LEVEL=silent bash tests/run-logged.sh security-check npx tsx tests/manual/security-check.ts`
shows Bob getting `404 {"error":"List not found"}` on Alice's comparison and Alice getting 200 on
her own: `All checks passed.` (`logs/tests/20261117T134641Z-security-check.log`).

### M32.2 Start the API and the helpers

As in M24.2 (`npm run db:reset`, `export JWT_SECRET=$(openssl rand -hex 32)`,
`npx tsx tests/manual/api-skeleton.ts`; its route table now lists `GET /api/lists/:id/comparison`).
Start from a freshly reset database: step 8 adds a price. In a second terminal, from the repository
root, with `DATABASE_URL` set:

```bash
export JWT_SECRET=$(openssl rand -hex 32)
B=http://127.0.0.1:3001/api; J='Content-Type: application/json'
tok() { curl -s -H "$J" -d "{\"email\":\"$1\",\"password\":\"$DEMO_PASSWORD\"}" $B/auth/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'; }
TD=$(tok demo@grocerysave.test); TP=$(tok partner@grocerysave.test)
listid() { curl -s -H "Authorization: Bearer $TD" $B/lists | node -pe "JSON.parse(require('fs').readFileSync(0)).find((l) => l.name === '$1').id"; }
W=$(listid 'Weekly basics'); P=$(listid 'Party supplies')
# cmp <token> <list id> [query]: the answer laid out like the spreadsheet (tests/manual/comparison-view.mjs)
cmp() { curl -s -w ' %{http_code}' -H "Authorization: Bearer $1" "$B/lists/$2/comparison$3" | node tests/manual/comparison-view.mjs; }
raw() { curl -s -w ' %{http_code}\n' -H "Authorization: Bearer $1" "$B/lists/$2/comparison$3" | cut -c1-150; }
newlist() { curl -s -H "Authorization: Bearer $TD" -H "$J" -d "{\"name\":\"$1\"}" $B/lists | node -pe 'JSON.parse(require("fs").readFileSync(0)).id'; }
```

The whole sequence is saved as `logs/tests/m32-steps.sh`, and its runs as
`logs/tests/20261117T135155Z-m32-comparison-by-hand.log` (iteration 10) and
`...141900Z-m32-comparison-by-hand.log` (iteration 11: steps 1 to 6 and 8 identical, step 7 after D-175).

### M32.3 The golden list: `cmp $TD $W`

Compare it with `npx tsx tests/manual/compare-golden.ts`, which prints the spreadsheet from
`tests/fixtures/spreadsheet.ts` (in spreadsheet order, FreshMart first; here the columns are in
chain-name order, D-168). Every number is the same:

```
List "Weekly basics": 16 item(s); 8 store(s)  200

Item (qty)              budgetbasket  citypantry  cornercoop   freshmart   greenleaf     harvest     sunrise  valugrocer   Average      High       Low   Savings         %
Milk (1)                        3.12        3.19        3.46        3.20        3.21        3.60        4.01        2.99      3.35      4.01      2.99      0.36     10.68
Olive oil (1)                  14.20       14.90       18.90       17.25       16.00       18.13       15.20       16.14     16.34     18.90     14.20      2.14     13.10
Chicken breast (1)             13.90       14.03        9.13       12.33       14.03       13.90       10.00       13.70     12.63     14.03      9.13      3.50     27.70
Ground beef (1)                17.90       15.03       13.90       14.03       12.00       12.33       13.00       13.90     14.01     17.90     12.00      2.01     14.35
Cheddar cheese (1)              7.99       11.13       14.32        9.13        8.80       10.20       12.00       10.90     10.56     14.32      7.99      2.57     24.33
Eggs (1)                        6.20        4.50        6.00        4.99        5.99        9.13        4.30        5.00      5.76      9.13      4.30      1.46     25.40
Coffee (1)                     10.00        7.99        9.13        8.17       12.33        8.50       11.00        9.13      9.53     12.33      7.99      1.54     16.17
Butter (1)                      5.00        4.35        6.12        5.99        3.90        7.00        5.50        4.99      5.36      7.00      3.90      1.46     27.19
Laundry detergent (1)          13.90        9.99       10.00       10.00       11.90       14.03        9.00       11.03     11.23     14.03      9.00      2.23     19.87
Toilet paper (1)               11.20        6.89       10.90        9.12       10.50       10.50        8.90       13.00     10.13     13.00      6.89      3.24     31.96
Bananas (1)                     3.10        4.99        3.18        1.09        2.20        2.90        1.50        2.07      2.63      4.99      1.09      1.54     58.54
Salmon (1)                     10.00       11.03        7.99        8.12        9.13        7.90        8.50       10.50      9.15     11.03      7.90      1.25     13.63
Bread (1)                       4.12        4.00        5.00        3.79        5.99        5.50        3.90        4.99      4.66      5.99      3.79      0.87     18.69
Orange juice (1)                6.90        7.00        5.90        6.20        5.50        5.99        6.80        9.13      6.68      9.13      5.50      1.18     17.63
Diapers (1)                    18.20       19.00       16.99       17.90       14.99       21.00       17.00       15.50     17.57     21.00     14.99      2.58     14.70
Pasta sauce (1)                 4.50        4.00        6.00        4.20        5.20        3.90        4.00        4.30      4.51      6.00      3.90      0.61     13.57

Total cost                    150.23      142.02      146.92      135.51      141.67      154.51      134.61      147.27    144.09    182.79    115.56     28.53     19.80
Missing items                      0           0           0           0           0           0           0           0
vs optimal ($)                 34.67       26.46       31.36       19.95       26.11       38.95       19.05       31.71
vs optimal (%)                 30.00       22.90       27.14       17.26       22.59       33.71       16.48       27.44
vs cheapest store ($)          15.62        7.41       12.31        0.90        7.06       19.90        0.00       12.66
vs cheapest store (%)          11.60        5.50        9.14        0.67        5.24       14.78        0.00        9.40

cheapest store: sunrise (134.61)
average store total (unrounded): 144.0925
unpriced items: none
```

### M32.4 The latest snapshot

**Step 2.** The price history of Sunrise's milk (four weekly snapshots):

```bash
psql "$DATABASE_URL" -XAc "SELECT ph.effective_date, ph.price, ph.regular_price, ph.on_sale FROM price_history ph JOIN stores s ON s.id = ph.store_id JOIN products p ON p.id = ph.product_id WHERE s.chain_id = 'sunrise' AND p.sku = 'GS-001' ORDER BY 1"
```

```
effective_date|price|regular_price|on_sale
2026-10-19|4.81|4.81|f
2026-10-26|4.86|4.86|f
2026-11-02|4.69|4.69|f
2026-11-09|4.01|4.69|t
(4 rows)
```

Step 1 showed 4.01: the 2026-11-09 sale price, neither an older week nor the regular 4.69 (D-170).

**Step 8 (run it last: it changes prices). A new week arrives for FreshMart.** `data/` must not be
changed, so the feeds are copied, a 2026-11-16 FreshMart feed with milk on sale at 2.50 is added to
the copy, and the copy is synced:

```bash
rm -rf /tmp/gs-data && cp -r data /tmp/gs-data
sed 's/^GS-001,Whole Milk 1 gal,3.20,3.20,false/GS-001,Whole Milk 1 gal,2.50,3.20,true/' data/mock-api/freshmart/2026-11-09.csv > /tmp/gs-data/mock-api/freshmart/2026-11-16.csv
grep '^GS-001' /tmp/gs-data/mock-api/freshmart/2026-11-16.csv
DATA_DIR=/tmp/gs-data LOG_CONSOLE=false npm run -s sync-prices
cmp $TD $W | grep -E 'Whole Milk|^Item|Total cost|cheapest store:'
```

```
GS-001,Whole Milk 1 gal,2.50,3.20,true
sync: 8 chains ok, 0 failed, 1173 price rows written
Item (qty)              budgetbasket  citypantry  cornercoop   freshmart   greenleaf     harvest     sunrise  valugrocer   Average      High       Low   Savings         %
Total cost                    150.23      142.02      146.92      134.81      141.67      154.51      134.61      147.27    144.00    182.79    115.07     28.93     20.09
cheapest store: sunrise (134.61)
```

FreshMart's total drops by 0.70 (135.51 to 134.81) and the optimal split by 0.49 (the cheapest milk
was 2.99), on the next request, with no restart. Sunrise, at 134.61, is still the cheapest.
`npm run db:reset` puts the data back.

### M32.5 The other steps

| # | Command | Expected (real output, abridged) |
|---|---|---|
| 3 | `E=$(newlist 'Empty'); cmp $TD $E` | `List "Empty": 0 item(s); 8 store(s)  200`, no item rows, `Total cost` 0.00 in every column and in Average / High / Low / Savings / %, every other row 0; `cheapest store: budgetbasket (0.00)` (the first store, D-24); `average store total (unrounded): 0` |
| 4 | `curl -s -o /dev/null -w 'PUT %{http_code}\n' -X PUT -H "Authorization: Bearer $TD" -H "$J" -d '{"includedChains":["freshmart","sunrise"]}' $B/preferences`, then `cmp $TD $W`, then `cmp $TD $W '?allStores=true'`, then the PUT again with `[]` | `2 store(s)`, columns `freshmart sunrise`, `Total cost 135.51 134.61`, average 135.06, low 126.60, `cheapest store: sunrise (134.61)`; with `allStores=true`, 8 stores and the spreadsheet totals again |
| 5 | `cmp $TD $P` (Party supplies) | `Birthday candles (1)` with `—` in every store and 0.00 savings; `unpriced items: Birthday candles`; `Missing items 1 0 0 1 1 2 2 1`; `cheapest store: citypantry (35.63)`. Sunrise's 16.88 and Harvest's 19.91 look cheaper, but 2 items are missing there, so they are neither cheapest nor in the average (D-14) |
| 6 | `raw $TD $W '?allStores=1'`, `raw $TD $W '?allStores=TRUE'` | `{"error":"allStores: must be \"true\" or \"false\""} 400` twice |
| 6 | `raw $TP $W`, `raw $TP $W '?allStores=1'` (the partner, on the demo user's list) | `{"error":"List not found"} 404` twice: a 404 even with a bad query (D-173) |
| 6 | `raw $TD 3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69`, `raw $TD not-a-list` | `{"error":"List not found"} 404` twice |
| 6 | `curl -s -w ' %{http_code}\n' $B/lists/$W/comparison` | `{"error":"Authentication required"} 401` |
| 7 | `U=$(newlist 'Units')`, then import `500 ml milk` and `2 l milk`: `curl -s -o /dev/null -w 'import %{http_code}\n' -H "Authorization: Bearer $TD" -H "$J" -d '{"format":"text","content":"500 ml milk\n2 l milk"}' $B/lists/$U/import`, then `cmp $TD $U \| grep -E '^Item\|milk\|Total cost\|one package'` | `import 201`; two rows `milk (1)`, each 3.20 at FreshMart (one gallon each), total 6.40 at FreshMart; `priced as one package (D-169, D-175): milk (asked 500 ml; priced as 1 gal), milk (asked 2 l; priced as 1 gal)`. In iteration 10, before the decision, the first row was **1600.00** (500 gallons) |
| 9 | `L=logs/app/grocerysave-$(date -u +%F).log; grep -c '"level":"error"' $L; grep -c database_input_rejected $L` | `0` and `0` |

The request log (debug, D-114) has one `request_completed` record per comparison. In one run: 7 with
status 200, 2 with 400, 1 with 401 and 4 with 404:
`grep '"component":"app.http"' $L | grep '"path":"/api/lists/[^"]*/comparison"' | grep -o '"status":[0-9]*' | sort | uniq -c`
(the file is per day, so earlier runs add to the counts).

### M32.6 In the browser: not yet

The comparison page (`ComparisonPage`) calls this endpoint, but `ListPicker`, `SummaryCards`,
`ComparisonTable` and the other 7.1 components are client work not done yet, and `GET /api/chains` is
still missing (M31.6). So the page cannot show a comparison yet. The endpoint is covered above.

### M32.7 Open questions

- ~~D-169~~: answered in iteration 11: one package, flagged (D-175).
- **D-170**: a product dropped from a store's latest feed keeps its last price (the view's rule). It
  never happens in today's data. Related to D-46 (stale deals), still open.
- D-168 (store order by chain name), D-171 (`allStores` strict), D-174 (the caller's preferences) are
  proposed, to confirm.


## M33. Purchase plan, and the unit rule (API, iteration 11)

What exists: `GET /api/lists/:id/optimization[?maxStores=&travelCostPerKm=]` (TECH_SPEC 6.3). The
options come from the caller's saved preferences (`maxStores`, `travelCostPerKm`, `travelMode`,
`home`); `maxStores` and `travelCostPerKm` in the query override them for that request. `maxStores` is
clamped to 1..8, a negative travel cost becomes 0, and a non-numeric value is a 400. The stores are
filtered by the caller's chain preferences, and the result is `optimizePurchase`. Also in this iteration,
the decision on D-169: **an item in another unit than its product is priced as one package and the row
is flagged** (D-175), in the comparison and in every plan. Choices: D-175 to D-181. Everything below
was run in this iteration; the outputs are the real ones.

### M33.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh api  npm run test:api
bash tests/run-logged.sh optimization-mutations node tests/manual/optimization-mutations.mjs   # about 2 minutes
bash tests/run-logged.sh comparison-mutations   node tests/manual/comparison-mutations.mjs     # about 3 minutes
bash tests/run-logged.sh preferences-mutations  node tests/manual/preferences-mutations.mjs    # about 2 minutes
```

Results of this iteration: typecheck and lint clean; unit **34 suites, 1565 tests**; web 1 suite, 5 tests;
API **16 suites, 695 tests** (`logs/tests/20261117T141538Z-typecheck.log`, `...141548Z-lint.log`,
`...141556Z-unit.log`, `...141609Z-web.log`, `...141612Z-api.log`). Planted bugs: optimisation **19
caught, 0 survivors** (`...141439Z-optimization-mutations.log`); comparison and basket **24 caught**
(`...140923Z-comparison-mutations.log`); preferences, after its limits moved (D-181), **31 caught**
(`...141223Z-preferences-mutations.log`). Security report: `All checks passed.`, with Bob getting
`404 List not found` on Alice's optimisation (`...141818Z-security-check.log`).

`server/tests/optimization.test.ts` (47 tests), against the real catalog, feeds and store locations:

| What you asked | Tests |
|---|---|
| **golden list, `maxStores=1`: 134.61** | Sunrise, all 16 lines at the spreadsheet's Sunrise prices, no travel, `cheapestSingleStore` the same plan, `byStoreCount` one plan, savings 0; `options` `{ maxStores: 1, travelCostPerKm: 0, travelMode: 'driving', home: null }` |
| **golden list, `maxStores=8`, free travel: 115.56** | 8 stores, each product at the chain with its row low, `cheapestSingleStore` 134.61, `savingsVsSingleStore` 19.05, `byStoreCount` 134.61 / 124.70 / 119.36 / 117.78 / 116.40 / ... / 115.56. For the seeded demo user, who has a home: still 115.56, with a route of 29.68 km and no travel cost |
| **saved preferences versus a query override** | the demo user saves 1 store at 0.35/km. No query: FreshMart, 135.51 + 1.24 travel (3.55 km) = **136.75**, which beats Sunrise (134.61 + 2.61). `?maxStores=8&travelCostPerKm=0`: **115.56**. `?travelCostPerKm=0`: still one store, Sunrise **134.61**. `?maxStores=8`: the saved 0.35/km still costs the travel, and 4 stores win at **122.75**. Afterwards the saved preferences are unchanged and a plain request is 136.75 again |
| clamps | `maxStores` `0`, `-5`, `.5` give 1; `2.7` gives 2; `9`, `100`, `1e400` give 8 (the `byStoreCount` length follows). Travel cost `-3`, `-0.01`, `-0`, `-1e400` give 0 (115.56 from a home). `0.125` gives 0.13, and then Sunrise wins (134.61 + 0.97) |
| non-numeric is 400 | 15 cases: `abc`, empty, `3abc`, `0x10`, `Infinity`, `NaN`, `1,5`, ` 3`, the key twice, `cheap`, `0.5km`, a cost over 99,999,999.99 or `1e400`, both wrong at once: 400 with the message on your own list, 404 on someone else's |
| stores filtered | only FreshMart and Sunrise: 126.60 over 2 stores, `options.maxStores` still 8 (D-178); Sunrise excluded: FreshMart 135.51; every chain excluded: null plans, all unpriced |
| also | the defaults for a user who never saved preferences (3 stores: 119.36); walking routes; home cleared means no travel; another user's preferences not used; empty list; unit flag on plan lines; unmatched item; 404s; nothing written; 6 statements (5 for an empty list); under 2 s for 8 stores, `maxStores` 8, a home and a travel cost |

Unit: `optimization.test.ts` (49: options, clamps, query rules, flags), `basket.test.ts` (8: lines and
the unit rule), `comparison.test.ts` (10). In `comparison.test.ts` (api) the iteration-10 test "the unit is
not converted" became "one package, flagged", with 500 ml, 2 l and 2 gal of milk.

**The planted bugs.** Optimisation: query ignored (either value), saved preferences replaced by
defaults, home dropped, travel mode fixed, each clamp removed or changed, a negative cost kept, no
rounding to cents, any text read with `Number()`, hexadecimal accepted, no cost limit, the first of a
repeated key used, flags missing, stores not filtered, 400 before 404, overrides saved. **The first
run had one survivor**, "saved preferences replaced by the defaults": the unit test's saved
`maxStores` was 3, the default. The fixture now uses 5, and the second run caught all 19. Basket:
units not compared, a mismatch not priced as one package, units compared as typed, the flag without
the product unit or not on the rows, wrong product units, plus the iteration-10 bugs rewritten for the new
code.

### M33.2 Start the API and the helpers

As in M32.2 (`npm run db:reset` first; `npx tsx tests/manual/api-skeleton.ts`, whose route table
now lists `GET /api/lists/:id/optimization`). In a second terminal:

```bash
export JWT_SECRET=$(openssl rand -hex 32)
B=http://127.0.0.1:3001/api; J='Content-Type: application/json'
tok() { curl -s -H "$J" -d "{\"email\":\"$1\",\"password\":\"$DEMO_PASSWORD\"}" $B/auth/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'; }
TD=$(tok demo@grocerysave.test); TP=$(tok partner@grocerysave.test)
W=$(curl -s -H "Authorization: Bearer $TD" $B/lists | node -pe "JSON.parse(require('fs').readFileSync(0)).find((l) => l.name === 'Weekly basics').id")
# opt <token> <list id> [query]: the answer summarised (tests/manual/plan-view.mjs)
opt() { curl -s -w ' %{http_code}' -H "Authorization: Bearer $1" "$B/lists/$2/optimization$3" | node tests/manual/plan-view.mjs; }
prefs() { curl -s -o /dev/null -w "PUT /preferences $2 -> %{http_code}\n" -X PUT -H "Authorization: Bearer $1" -H "$J" -d "$2" $B/preferences; }
```

The whole sequence is `logs/tests/m33-steps.sh`; its run is
`logs/tests/20261117T141835Z-m33-optimization-by-hand.log`. The demo user has a home (29.2, -81.045),
so the plans have routes.

### M33.3 The golden list: `opt $TD $W '?maxStores=1&travelCostPerKm=0'` and `'?maxStores=8&travelCostPerKm=0'`

```
### 1. the golden list, maxStores=1 (the demo user has a home; free travel)
List "Weekly basics": 16 item(s)  200
stores (8): budgetbasket, citypantry, cornercoop, freshmart, greenleaf, harvest, sunrise, valugrocer
options: maxStores 1, travelCostPerKm 0, driving, home 29.2, -81.045
best plan: sunrise | items 134.61 + travel 0.00 (7.46 km, 11 min driving) = 134.61
  sunrise 134.61: Milk 1 x 4.01; Olive oil 1 x 15.20; Chicken breast 1 x 10.00; Ground beef 1 x 13.00; Cheddar cheese 1 x 12.00; Eggs 1 x 4.30; Coffee 1 x 11.00; Butter 1 x 5.50; Laundry detergent 1 x 9.00; Toilet paper 1 x 8.90; Bananas 1 x 1.50; Salmon 1 x 8.50; Bread 1 x 3.90; Orange juice 1 x 6.80; Diapers 1 x 17.00; Pasta sauce 1 x 4.00
cheapest single store: sunrise | items 134.61 + travel 0.00 (7.46 km, 11 min driving) = 134.61
savings vs single store: 0.00
by store count: 1: 134.61
unpriced: none

### 2. the golden list, maxStores=8, free travel
List "Weekly basics": 16 item(s)  200
stores (8): budgetbasket, citypantry, cornercoop, freshmart, greenleaf, harvest, sunrise, valugrocer
options: maxStores 8, travelCostPerKm 0, driving, home 29.2, -81.045
best plan: cornercoop -> harvest -> valugrocer -> budgetbasket -> sunrise -> citypantry -> greenleaf -> freshmart | items 115.56 + travel 0.00 (29.68 km, 45 min driving) = 115.56
  cornercoop 9.13: Chicken breast 1 x 9.13
  harvest 11.80: Salmon 1 x 7.90; Pasta sauce 1 x 3.90
  valugrocer 2.99: Milk 1 x 2.99
  budgetbasket 22.19: Olive oil 1 x 14.20; Cheddar cheese 1 x 7.99
  sunrise 13.30: Eggs 1 x 4.30; Laundry detergent 1 x 9.00
  citypantry 14.88: Coffee 1 x 7.99; Toilet paper 1 x 6.89
  greenleaf 36.39: Ground beef 1 x 12.00; Butter 1 x 3.90; Orange juice 1 x 5.50; Diapers 1 x 14.99
  freshmart 4.88: Bananas 1 x 1.09; Bread 1 x 3.79
cheapest single store: sunrise | items 134.61 + travel 0.00 (7.46 km, 11 min driving) = 134.61
savings vs single store: 19.05
by store count: 1: 134.61 | 2: 124.70 | 3: 119.36 | 4: 117.78 | 5: 116.40 | 6: 115.88 | 7: 115.69 | 8: 115.56
unpriced: none
```

### M33.4 Saved preferences, and a query that overrides them

```bash
prefs $TD '{"maxStores":1,"travelCostPerKm":0.35}'
opt $TD $W                                # saved values
opt $TD $W '?maxStores=8&travelCostPerKm=0'
opt $TD $W '?travelCostPerKm=0'
opt $TD $W '?maxStores=8'
curl -s -H "Authorization: Bearer $TD" $B/preferences; echo
prefs $TD '{"maxStores":3,"travelCostPerKm":0}'   # back to the seeded values
```

Saved values (`options` shows what was used):

```
### 3. saved preferences: 1 store, 0.35 per km (home 29.2, -81.045)
PUT /preferences {"maxStores":1,"travelCostPerKm":0.35} -> 200
List "Weekly basics": 16 item(s)  200
stores (8): budgetbasket, citypantry, cornercoop, freshmart, greenleaf, harvest, sunrise, valugrocer
options: maxStores 1, travelCostPerKm 0.35, driving, home 29.2, -81.045
best plan: freshmart | items 135.51 + travel 1.24 (3.55 km, 5 min driving) = 136.75
  freshmart 135.51: Milk 1 x 3.20; Olive oil 1 x 17.25; Chicken breast 1 x 12.33; Ground beef 1 x 14.03; Cheddar cheese 1 x 9.13; Eggs 1 x 4.99; Coffee 1 x 8.17; Butter 1 x 5.99; Laundry detergent 1 x 10.00; Toilet paper 1 x 9.12; Bananas 1 x 1.09; Salmon 1 x 8.12; Bread 1 x 3.79; Orange juice 1 x 6.20; Diapers 1 x 17.90; Pasta sauce 1 x 4.20
cheapest single store: freshmart | items 135.51 + travel 1.24 (3.55 km, 5 min driving) = 136.75
savings vs single store: 0.00
by store count: 1: 136.75
unpriced: none
```

| Request | `options` | Best plan |
|---|---|---|
| no query (saved: 1 store, 0.35/km) | `maxStores 1, travelCostPerKm 0.35` | FreshMart, items 135.51 + travel 1.24 (3.55 km) = **136.75**. Sunrise would be 134.61 + 2.61 = 137.22 |
| `?maxStores=8&travelCostPerKm=0` | `maxStores 8, travelCostPerKm 0` | all 8 stores, **115.56** (as M33.3) |
| `?travelCostPerKm=0` | `maxStores 1, travelCostPerKm 0` | Sunrise **134.61** |
| `?maxStores=8` | `maxStores 8, travelCostPerKm 0.35` | 4 stores, **122.75** (below) |
| `GET /preferences` afterwards | | `"maxStores":1,"travelCostPerKm":0.35`: the overrides were not saved |

```
### 6. override only maxStores (0.35 per km stays)
List "Weekly basics": 16 item(s)  200
stores (8): budgetbasket, citypantry, cornercoop, freshmart, greenleaf, harvest, sunrise, valugrocer
options: maxStores 8, travelCostPerKm 0.35, driving, home 29.2, -81.045
best plan: citypantry -> freshmart -> greenleaf -> cornercoop | items 118.65 + travel 4.10 (11.7 km, 18 min driving) = 122.75
  citypantry 51.46: Milk 1 x 3.19; Olive oil 1 x 14.90; Eggs 1 x 4.50; Coffee 1 x 7.99; Laundry detergent 1 x 9.99; Toilet paper 1 x 6.89; Pasta sauce 1 x 4.00
  freshmart 4.88: Bananas 1 x 1.09; Bread 1 x 3.79
  greenleaf 45.19: Ground beef 1 x 12.00; Cheddar cheese 1 x 8.80; Butter 1 x 3.90; Orange juice 1 x 5.50; Diapers 1 x 14.99
  cornercoop 17.12: Chicken breast 1 x 9.13; Salmon 1 x 7.99
cheapest single store: freshmart | items 135.51 + travel 1.24 (3.55 km, 5 min driving) = 136.75
savings vs single store: 14.00
by store count: 1: 136.75 | 2: 128.69 | 3: 123.69 | 4: 122.75 | 5: 122.82 | 6: 122.92 | 7: 124.35 | 8: 125.95
unpriced: none
```

With travel costed, more stores stop paying off after 4. The 8-store plan buys the same items as in
M33.3 for 115.56, plus 10.39 of travel (29.68 km), 125.95 in all.

### M33.5 Clamps, errors and the store filter

| # | Command | Expected (real output) |
|---|---|---|
| 8 | `opt $TD $W '?maxStores=0'` | `options: maxStores 1 ...`, `best plan: sunrise ... = 134.61` |
| 8 | `opt $TD $W '?maxStores=99'` | `maxStores 8`, 8 stores, 115.56 |
| 8 | `opt $TD $W '?maxStores=2.7'` | `maxStores 2`, `greenleaf -> sunrise`, 124.70 (12.36 km) |
| 8 | `opt $TD $W '?maxStores=8&travelCostPerKm=-3'` | `travelCostPerKm 0`, 115.56 |
| 9 | `curl -s -w ' %{http_code}\n' -H "Authorization: Bearer $TD" "$B/lists/$W/optimization?maxStores=abc"`; the same with `maxStores=`, `travelCostPerKm=cheap`, `maxStores=2&maxStores=3` | `{"error":"maxStores: must be a number"} 400` (`travelCostPerKm: must be a number` for the third) |
| 9 | ... `?travelCostPerKm=1e400` | `{"error":"travelCostPerKm: must be at most 99999999.99"} 400` |
| 9 | the same with `$TP` (the partner, on the demo user's list) and `?maxStores=abc` | `{"error":"List not found"} 404` |
| 9 | without a token | `{"error":"Authentication required"} 401` |
| 10 | `prefs $TD '{"includedChains":["freshmart","sunrise"]}'`, then `opt $TD $W '?maxStores=8&travelCostPerKm=0'`, then `prefs $TD '{"includedChains":[]}'` | `stores (2): freshmart, sunrise`, `options: maxStores 8 ...`, `best plan: freshmart -> sunrise ... = 126.60`, `by store count: 1: 134.61 \| 2: 126.60` |

### M33.6 The unit rule in both answers

```bash
U=$(curl -s -H "Authorization: Bearer $TD" -H "$J" -d '{"name":"Units"}' $B/lists | node -pe 'JSON.parse(require("fs").readFileSync(0)).id')
curl -s -o /dev/null -w 'import %{http_code}\n' -H "Authorization: Bearer $TD" -H "$J" -d '{"format":"text","content":"500 ml milk\n2 l milk\n2 bananas"}' $B/lists/$U/import
opt $TD $U '?maxStores=1&travelCostPerKm=0' | sed -n '/^best plan/,/^cheapest/p'
curl -s -H "Authorization: Bearer $TD" "$B/lists/$U/comparison" | node -e 'const b=JSON.parse(require("fs").readFileSync(0,"utf8")); const fm=b.stores.find(s=>s.chainId==="freshmart").id; for (const r of b.result.rows) console.log(`${r.label} | quantity priced ${r.quantity} | FreshMart ${r.lineTotals[fm]} | unitMismatch ${JSON.stringify(r.unitMismatch)}`)'
```

```
### 11. the unit rule (D-169): '500 ml milk', '2 l milk', '2 bananas'
import 201
best plan: freshmart | items 8.58 + travel 0.00 (3.55 km, 5 min driving) = 8.58
  freshmart 8.58: milk 1 x 3.20 [asked 500 ml; priced as 1 gal]; milk 1 x 3.20 [asked 2 l; priced as 1 gal]; bananas 2 x 1.09
cheapest single store: freshmart | items 8.58 + travel 0.00 (3.55 km, 5 min driving) = 8.58
-- the comparison rows of the same list:
milk | quantity priced 1 | FreshMart 3.2 | unitMismatch {"quantity":500,"unit":"ml","productUnit":"gal"}
milk | quantity priced 1 | FreshMart 3.2 | unitMismatch {"quantity":2,"unit":"l","productUnit":"gal"}
bananas | quantity priced 2 | FreshMart 2.18 | unitMismatch null
```

"500 ml milk" and "2 l milk" stay two items (different units do not merge, D-05), and each is priced
as one gallon with its flag; "2 bananas" is in the product's unit (lb), so 2 x 1.09 with no flag. In
iteration 10 the first line was $1,600. **The flag is in the JSON only**: no client component shows it
yet (D-175).

### M33.7 Time, and the log

Five requests for 8 stores, `maxStores` 8, the home and 0.35/km: **0.028 to 0.052 s** each, over
HTTP (step 12 of the log), against a budget of 2 s (TECH_SPEC 5.4). The log had no `error` record and
no `database_input_rejected` (step 13).

### M33.8 In the browser: not yet, and open points

- The plan page (`PlanPage`) calls this endpoint, but `PlanSummary`, `StoreCountTable`,
  `PlanStoreCard`, `RouteMap` and the other 7.2 components are client work not done yet. The unit
  flag of D-175 has no place in their specification.
- To confirm (DECISIONS): D-175 (how units are compared; the extra `unitMismatch` field), D-176
  (travel mode and home are never overridden), D-177 (what "numeric" means; 400 for a rate above the
  saved maximum), D-178 (`options.maxStores` is the clamped request, not the stores available), D-179
  (no `allStores` on this route), D-180 (no cap on the search when there are many more stores).


## M34. Routes (API, iteration 12)

What exists: `POST /api/routes/optimize` `{ storeIds, origin?, mode?, roundTrip? }` (TECH_SPEC 6.3
**Routes**). It orders the stores into the shortest trip with `planRoute` and answers the `RoutePlan`.
The origin defaults to the saved home (400 when there is neither), the mode to the saved travel mode,
and `roundTrip` to `true`. An empty list, malformed input, an unknown store id and an invalid origin
are each a 400. Choices: D-182 to D-188. Everything below was run in this iteration; the outputs are the
real ones.

### M34.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh api  npm run test:api
bash tests/run-logged.sh routePlans-mutations node tests/manual/routePlans-mutations.mjs   # about 2 minutes
```

Results of this iteration: typecheck and lint clean; unit **35 suites, 1612 tests**; web 1 suite, 5 tests;
API **17 suites, 739 tests** (`logs/tests/20261117T164239Z-typecheck.log`, `...164252Z-lint.log`,
`...164301Z-unit.log`, `...164316Z-web.log`, `...164321Z-api.log`). Planted bugs: routes **18 caught,
0 survivors** (`...164150Z-routePlans-mutations.log`); preferences **31 caught**, after its rules moved
(D-188; `...163653Z-preferences-mutations.log`); comparison **24 caught** (`...163938Z-comparison-mutations.log`).

`server/tests/routePlans.test.ts` (44 tests), with the real stores. The distances were worked out with
`planRoute` on `data/stores.csv` and confirmed by M34.3:

| What you asked | Tests |
|---|---|
| the origin defaults to the saved home | FreshMart from the demo home (29.2, -81.045): 1.78 km there, 1.78 back, 3.55 km, 5 min; all 8 stores: 29.68 km, 45 min, in visiting order. An origin sent is used instead (from Harvest Foods, 3 stores: 18.54 km); `origin: null` means the saved home |
| 400 when neither exists | a user with no preferences, with preferences but no home, and one who cleared the home: 400 `origin: give an origin, or save a home location in your preferences`, for an absent and for a `null` origin. With an origin sent, such a user gets a route |
| the mode defaults to the saved travel mode | saved walking: 43 min for the same 3.55 km; `mode: "driving"` sent wins (5 min); driving for a user who never saved preferences |
| `roundTrip` defaults to true | return leg 2.16 km for all 8 stores; `false`: no return, 25.82 km, 39 min, and the trip ends elsewhere |
| **an empty list** | `storeIds: must contain at least 1 store` |
| **malformed input** | no `storeIds`, not a list, an id that is not a uuid, a number, a store listed twice, 101 ids, an unknown mode, a mode in capitals, `roundTrip` as text, a list as body, broken JSON |
| **an unknown store id** | one, one in capitals, two (both named) |
| **an invalid origin** | latitude above 90, longitude below -180, a coordinate missing, text coordinates, `1e400`, an origin that is text or a list |
| also | all refusals at once; an unknown store reported before a missing origin; ids in capitals; stores of an excluded chain still routable (D-185); equally short routes keep the order sent (two stores at the same spot, asked both ways round, D-28); the exact `RoutePlan` fields; 200, nothing written; a token needed; other methods 404; 3 SQL statements with the defaults, 2 with origin and mode sent |

`server/src/routes/__tests__/routePlans.test.ts` (47, unit): 9 accepted bodies and 28 refused ones with
their exact messages; the service's defaults against a fake database, including that the
preferences are read only when needed.

**The planted bugs** (18): an empty list accepted; no limit; duplicates accepted; ids not checked as
uuids; ids not lower-cased; the origin not range-checked; `origin: null` refused; any mode accepted;
`roundTrip` coerced from text; the saved home not used; the saved mode not used; `roundTrip` false by
default; a guess at 0, 0 instead of the 400; unknown stores not refused; the preferences always read;
the route public; 201 instead of 200; the stores passed in another order. **The first run had two
survivors.** "Ids not lower-cased": the unit test's ids were all digits, so upper-casing them changed
nothing. "Stores passed in another order": the real stores have no equally short routes, so the order
never showed. The ids now have hex letters, and a test with two stores at the same spot was added; the
second run caught all 18.

### M34.2 Start the API and the helpers

As in M32.2 (`npm run db:reset` first; `npx tsx tests/manual/api-skeleton.ts`, whose route table now
lists `POST /api/routes/optimize`). `GET /api/stores` is not built yet, so the store ids come from the
database. In a second terminal, with `DATABASE_URL` set:

```bash
export JWT_SECRET=$(openssl rand -hex 32)
B=http://127.0.0.1:3001/api; J='Content-Type: application/json'
tok() { curl -s -H "$J" -d "{\"email\":\"$1\",\"password\":\"$DEMO_PASSWORD\"}" $B/auth/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'; }
TD=$(tok demo@grocerysave.test); TP=$(tok partner@grocerysave.test)
sid() { psql "$DATABASE_URL" -XAtc "SELECT id FROM stores WHERE chain_id = '$1'"; }
FM=$(sid freshmart); SR=$(sid sunrise); HV=$(sid harvest)
ALL=$(psql "$DATABASE_URL" -XAtc "SELECT string_agg('\"' || id || '\"', ',') FROM stores")
# rt <token> '<json body>': the route summarised (tests/manual/route-view.mjs); raw: the answer as sent
rt() { curl -s -w ' %{http_code}' -X POST -H "Authorization: Bearer $1" -H "$J" -d "$2" $B/routes/optimize | node tests/manual/route-view.mjs; }
raw() { curl -s -w ' %{http_code}\n' -X POST -H "Authorization: Bearer $1" -H "$J" -d "$2" $B/routes/optimize; }
```

The whole sequence is `logs/tests/m34-steps.sh`; its run is
`logs/tests/20261117T164510Z-m34-routes-by-hand.log`. The demo user has a home and drives; the partner
has no preferences.

### M34.3 Routes, and the defaults

| # | Command |
|---|---|
| 1 | `rt $TD "{\"storeIds\":[\"$FM\"]}"` |
| 2 | `rt $TD "{\"storeIds\":[$ALL]}"` |
| 3 | `rt $TD "{\"storeIds\":[$ALL],\"roundTrip\":false}"` |
| 4 | `rt $TD "{\"storeIds\":[$ALL],\"mode\":\"walking\"}"` |
| 5 | `rt $TD "{\"storeIds\":[\"$FM\",\"$SR\",\"$HV\"],\"origin\":{\"lat\":29.2418,\"lng\":-81.0764}}"` |
| 6 | `raw $TP "{\"storeIds\":[\"$FM\"]}"`, then `rt $TP "{\"storeIds\":[\"$FM\"],\"origin\":{\"lat\":29.2,\"lng\":-81.045}}"` |
| 7 | `curl -s -o /dev/null -w 'PUT travelMode walking -> %{http_code}\n' -X PUT -H "Authorization: Bearer $TD" -H "$J" -d '{"travelMode":"walking"}' $B/preferences`; `rt $TD "{\"storeIds\":[\"$FM\"]}"`; `rt $TD "{\"storeIds\":[\"$FM\"],\"mode\":\"driving\"}"`; the PUT again with `driving` |

Expected (real output):

```
### 1. one store, defaults (the demo user's home and travel mode, round trip)
200 driving, round trip from 29.2, -81.045
  FreshMart Beacon Street (1.78 km, 3 min) -> back to the start (1.78 km)
  total 3.55 km, 5 min

### 2. all 8 stores
200 driving, round trip from 29.2, -81.045
  FreshMart Beacon Street (1.78 km, 3 min) -> GreenLeaf Market Old Town (1.82 km, 3 min) -> City Pantry Downtown (2.68 km, 4 min) -> Sunrise Market Harbor View (2.42 km, 4 min) -> Budget Basket Southside (4.07 km, 6 min) -> ValuGrocer Westgate (5.1 km, 8 min) -> Harvest Foods Lakeside (6.25 km, 9 min) -> Corner Co-op Mill Lane (3.4 km, 5 min) -> back to the start (2.16 km)
  total 29.68 km, 45 min

### 3. all 8, one way
200 driving, one way from 29.2, -81.045
  FreshMart Beacon Street (1.78 km, 3 min) -> GreenLeaf Market Old Town (1.82 km, 3 min) -> City Pantry Downtown (2.68 km, 4 min) -> Sunrise Market Harbor View (2.42 km, 4 min) -> Budget Basket Southside (4.07 km, 6 min) -> ValuGrocer Westgate (5.1 km, 8 min) -> Corner Co-op Mill Lane (4.55 km, 7 min) -> Harvest Foods Lakeside (3.4 km, 5 min)
  total 25.82 km, 39 min

### 4. all 8, walking
200 walking, round trip from 29.2, -81.045
  FreshMart Beacon Street (1.78 km, 21 min) -> GreenLeaf Market Old Town (1.82 km, 22 min) -> City Pantry Downtown (2.68 km, 32 min) -> Sunrise Market Harbor View (2.42 km, 29 min) -> Budget Basket Southside (4.07 km, 49 min) -> ValuGrocer Westgate (5.1 km, 61 min) -> Harvest Foods Lakeside (6.25 km, 75 min) -> Corner Co-op Mill Lane (3.4 km, 41 min) -> back to the start (2.16 km)
  total 29.68 km, 356 min

### 5. an origin given (standing at Harvest Foods)
200 driving, round trip from 29.2418, -81.0764
  FreshMart Beacon Street (5.6 km, 8 min) -> Sunrise Market Harbor View (3.79 km, 6 min) -> Harvest Foods Lakeside (9.16 km, 14 min) -> back to the start (0 km)
  total 18.54 km, 28 min

### 6. the partner has no home: without an origin, then with one
{"error":"origin: give an origin, or save a home location in your preferences"} 400
200 driving, round trip from 29.2, -81.045
  FreshMart Beacon Street (1.78 km, 3 min) -> back to the start (1.78 km)
  total 3.55 km, 5 min

### 7. the saved travel mode is the default
PUT travelMode walking -> 200
200 walking, round trip from 29.2, -81.045
  FreshMart Beacon Street (1.78 km, 21 min) -> back to the start (1.78 km)
  total 3.55 km, 43 min
200 driving, round trip from 29.2, -81.045
  FreshMart Beacon Street (1.78 km, 3 min) -> back to the start (1.78 km)
  total 3.55 km, 5 min
PUT travelMode driving -> 200
```

Step 5 starts at Harvest Foods and visits it last, so the way back is 0 km. Step 6 is the 400 when
there is no origin and no saved home.

### M34.4 Each refusal

```bash
raw $TD '{"storeIds":[]}'      # and so on: the bodies below, with $FM in place of <FreshMart>
```

```
### 8. each refusal
-- {"storeIds":[]}
{"error":"storeIds: must contain at least 1 store"} 400
-- {}
{"error":"storeIds: is required"} 400
-- {"storeIds":["freshmart"]}
{"error":"storeIds.0: must be a store id"} 400
-- {"storeIds":["<FreshMart>","<FreshMart>"]}
{"error":"storeIds.1: is listed more than once"} 400
-- {"storeIds":["3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69"]}
{"error":"storeIds: unknown store id \"3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69\""} 400
-- {"storeIds":["<FreshMart>"],"origin":{"lat":91,"lng":0}}
{"error":"origin.lat: must be from -90 to 90"} 400
-- {"storeIds":["<FreshMart>"],"origin":{"lat":29.2}}
{"error":"origin.lng: is required"} 400
-- {"storeIds":["<FreshMart>"],"origin":"home"}
{"error":"origin: must be { lat, lng }"} 400
-- {"storeIds":["<FreshMart>"],"mode":"cycling"}
{"error":"mode: must be \"driving\" or \"walking\""} 400
-- {"storeIds":["<FreshMart>"],"roundTrip":"yes"}
{"error":"roundTrip: must be true or false"} 400
-- []
{"error":"The request body must be a JSON object"} 400
-- {"storeIds":[
{"error":"Malformed JSON body"} 400
```

Also: without a token, `{"error":"Authentication required"} 401`; `GET /api/routes/optimize`,
`{"error":"Not found: GET /api/routes/optimize"} 404`. The log has no `error` record and no
`database_input_rejected` (step 10).

### M34.5 In the browser: not yet, and open points

- The route panel of the plan page (`RoutePanel`, which calls this endpoint when the travel mode is
  switched) depends on the 7.2 components that are not written yet.
- To confirm (DECISIONS): D-182 (a store listed twice is a 400; at most 100), D-183 (`origin: null`
  means the saved home), D-184 (an unknown store is reported before a missing origin), D-185 (no
  chain filter on routes), D-186 (200, not 201).


## M35. The catalog (API, iteration 13)

What exists: `GET /api/chains`, `GET /api/stores` (by chain name, then store name),
`GET /api/products?q=` (name or any alias contains `q`, ignoring case; every product when `q` is empty)
and `GET /api/products/:id/price-history` (every point, oldest first; 404 for an unknown product)
(TECH_SPEC 6.3 **Catalog**). Choices: D-189 to D-193. Everything below was run in this iteration; the
outputs are the real ones.

### M35.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh api  npm run test:api
bash tests/run-logged.sh catalog-mutations node tests/manual/catalog-mutations.mjs   # about 2 minutes
```

Results of this iteration: typecheck and lint clean; unit **36 suites, 1631 tests**; web 1 suite, 5 tests;
API **18 suites, 766 tests** (`logs/tests/20261117T193535Z-typecheck.log`, `...193550Z-lint.log`,
`...193559Z-unit.log`, `...193616Z-web.log`, `...193621Z-api.log`). Planted bugs: **22 caught, 0
survivors** (`...193321Z-catalog-mutations.log`). The planted-bug lists of the comparison,
optimisation, routes and preferences still find all their patterns in the code (they share
`catalog.ts`).

`server/tests/catalog.test.ts` (27 tests), with the real catalog and feeds:

| What you asked | Tests |
|---|---|
| chains | the 8 as `{ id, name }`, by name (no `provider`) |
| stores ordered by chain name, then store name | the 8 stores in chain-name order, as `Store` objects. The seeded store names and ids both sort like the chain names, so the test adds a chain "Zeta Foods" (id `aaa-zeta`) with a store "Airport Express", and a second FreshMart store "FreshMart Airport". Expected: FreshMart Airport before FreshMart Beacon Street, and Airport Express **last**. Every store also for a user who excluded a chain |
| all products when `q` is empty | no `q`, `q=` and `q` of spaces: the same 40 products, by name, as `Product` objects |
| **a search by alias** | `evoo`, `nappies`, `oj`, `loo roll`, none of which is in a product name |
| **a search in another letter case** | `MILK`, `Milk`, `mIlK`; `EVOO`, `Evoo`, `eVoO`; `NaPpIeS`; `WHOLE WHEAT` |
| name and alias together | `soda` (two aliases), `butter` (two names and their aliases, each product once), `BABY` (two names and an alias) |
| also | part of a word (`tortilla`), `1.5 qt`, trimmed, nothing found = `[]`, `%` / `_` / `m%k` find nothing, an SQL-looking `q` is harmless, and 5 refusals (101 characters, NUL, newline, the key twice, an object) |
| price history, oldest first | Whole Milk: 32 points in date order, then in `GET /stores` order; each point equal to its `price_history` row; Sunrise's four weeks (the 2026-11-09 sale at 4.01, regular 4.69); an older date written last still comes first; a product without prices: `[]` |
| **404 for an unknown product** | an unknown id, a malformed id, a SKU: 404 `Product not found`; an id in capitals works |
| access and cost | the four routes need a token; other methods and paths 404; 2 SQL statements each, 3 for a price history |

Unit (`server/src/routes/__tests__/catalog.test.ts`, 19): `escapeLike`, and the `q` rules with their
messages.

**The planted bugs** (22): chains by id, chains with the provider; stores by chain id, stores by store
name only; the search case-sensitive, aliases not searched, names not searched, whole words only,
wildcards not escaped, a product listed twice, results by SKU, an empty `q` finding nothing, `q` not
trimmed, no length limit, control characters accepted, `%` not escaped; history newest first, by store
id within a date, only the latest snapshot, the regular price as the price, an unknown product as 200,
a malformed id sent to Postgres. **The first run had two survivors.** (1) "Stores by store name
only": the added store was "Zeta Central", which sorts last by store name too; it is now
"Airport Express". (2) "An empty q finds nothing" was written as skipping the empty-`q` branch, which
changes nothing: the pattern is then `%%`, which matches every product. An equivalent mutant proves
nothing, so it now returns an empty list. The second run caught all 22.

### M35.2 By hand

Start the API as in M24.2 (`npm run db:reset`; `npx tsx tests/manual/api-skeleton.ts`, whose route
table now lists the four catalog routes). In a second terminal:

```bash
export JWT_SECRET=$(openssl rand -hex 32)
B=http://127.0.0.1:3001/api; J='Content-Type: application/json'
TD=$(curl -s -H "$J" -d '{"email":"demo@grocerysave.test","password":"'"$DEMO_PASSWORD"'"}' $B/auth/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token'); A="Authorization: Bearer $TD"
# names <query string>: the product names a search returns, with the status
names() { curl -s -w ' %{http_code}' -H "$A" "$B/products$1" | node -e 'const t=require("fs").readFileSync(0,"utf8"); const m=/ (\d{3})$/.exec(t); const b=JSON.parse(t.slice(0,m.index)); console.log(Array.isArray(b) ? `${b.length}: ${b.map(p=>p.name).join(" | ")}  ${m[1]}` : `${JSON.stringify(b)}  ${m[1]}`)'; }
```

The whole sequence, with the commands of each step, is `logs/tests/m35-steps.sh`; its run is
`logs/tests/20261117T193912Z-m35-catalog-by-hand.log`.

**Steps 1 and 2**: `curl -s -w ' %{http_code}\n' -H "$A" $B/chains`, and the stores as
`chain name | store name | location`:

```
### 1. chains
[{"id":"budgetbasket","name":"Budget Basket"},{"id":"citypantry","name":"City Pantry"},{"id":"cornercoop","name":"Corner Co-op"},{"id":"freshmart","name":"FreshMart"},{"id":"greenleaf","name":"GreenLeaf Market"},{"id":"harvest","name":"Harvest Foods"},{"id":"sunrise","name":"Sunrise Market"},{"id":"valugrocer","name":"ValuGrocer"}] 200

### 2. stores: chain name | store name
Budget Basket | Budget Basket Southside | 29.1602, -81.0497
City Pantry | City Pantry Downtown | 29.2012, -81.0189
Corner Co-op | Corner Co-op Mill Lane | 29.2156, -81.0583
FreshMart | FreshMart Beacon Street | 29.2105, -81.0312
GreenLeaf Market | GreenLeaf Market Old Town | 29.2251, -81.0228
Harvest Foods | Harvest Foods Lakeside | 29.2418, -81.0764
Sunrise Market | Sunrise Market Harbor View | 29.1798, -81.0143
ValuGrocer | ValuGrocer Westgate | 29.1873, -81.0921
```

**Step 3**: `names ''`, `names '?q='`, `names '?q=%20%20'` give the same line: `40: Baby Spinach 5 oz |
Baby Wipes 72 count | Bacon 12 oz | ... | Whole Wheat Bread | Yellow Onions 3 lb  200`.

**Steps 4 to 6**: `names "?q=<text>"` for each text:

```
### 4. by name, by alias, in another case
q=milk             1: Whole Milk 1 gal  200
q=MILK             1: Whole Milk 1 gal  200
q=mIlK             1: Whole Milk 1 gal  200
q=evoo             1: Extra Virgin Olive Oil 1 L  200
q=EVOO             1: Extra Virgin Olive Oil 1 L  200
q=nappies          1: Diapers 60 count  200
q=NaPpIeS          1: Diapers 60 count  200
q=oj               1: Orange Juice 52 oz  200
q=loo%20roll       1: Toilet Paper 12 rolls  200
q=soda             2: Cola 2 L | Sparkling Water 12 pack  200
q=butter           2: Butter 1 lb | Peanut Butter 16 oz  200
q=BABY             3: Baby Spinach 5 oz | Baby Wipes 72 count | Diapers 60 count  200
q=tortilla         2: Flour Tortillas 10 count | Tortilla Chips 13 oz  200
q=%20%20evoo%20%20 1: Extra Virgin Olive Oil 1 L  200
q=caviar           0:   200

### 5. wildcards are literal
q=%25              0:   200
q=_                0:   200
q=m%25k            0:   200

### 6. refused
{"error":"q: must be at most 100 characters"}  400
{"error":"q: must not contain control characters"}  400
{"error":"q: must be text"}  400
```

(Step 5's `%25` is `%` in a URL; step 6 sends 101 `x`, `mi%00lk` and `q=milk&q=eggs`.)

**Step 7**: the price history of Whole Milk (its id looked up with `q=Whole Milk`, see the steps file), laid
out by date and store; `*` marks a sale price, shown as `price/regular`:

```
### 7. price history of Whole Milk
200 product GS-001 Whole Milk 1 gal; 32 points
date         budgetbasket   citypantry   cornercoop    freshmart    greenleaf      harvest      sunrise   valugrocer
2026-10-19           3.24         3.33         3.37         3.16         3.16         3.60         4.81         3.04
2026-10-26           3.19         3.13         3.42         3.14         3.36         3.50         4.86         2.91
2026-11-02           3.14         3.23   *3.31/3.49         3.23         3.34         3.67         4.69         2.90
2026-11-09           3.12         3.19         3.46         3.20         3.21         3.60   *4.01/4.69         2.99
first points as sent: 2026-10-19 budgetbasket 3.24; 2026-10-19 citypantry 3.33; 2026-10-19 cornercoop 3.37
```

**Steps 8 and 9**:

```
### 8. not found
{"error":"Product not found"} 404
{"error":"Product not found"} 404
id in capitals: GS-001, 32 points  200

### 9. no token
{"error":"Authentication required"} 401
{"error":"Authentication required"} 401
{"error":"Authentication required"} 401
{"error":"Authentication required"} 401
```

(Step 8: an unknown id, the SKU `GS-001` in place of an id, and Whole Milk's id in capitals.) The log
has no `error` record and no `database_input_rejected` (step 10).

### M35.3 The settings page in a browser

`GET /api/chains` was what the settings page waited for (M31.6). Checked with headless Chromium
(Playwright, Vite dev server on :5173 and the API skeleton on :3001, after `npm run db:reset`):

```bash
npx vite --port 5173 &          # with the API skeleton already running
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers bash tests/run-logged.sh ui-settings node logs/tests/ui/ui-settings.cjs
```

Result (`logs/tests/20261117T193502Z-ui-settings.log`, screenshot `logs/tests/ui/settings.png`):
`GET /api/preferences 200` and `GET /api/chains 200`, but the page shows only "Something went wrong"
with `not implemented (1 arguments)`. That is the client stub `validateTrip`
(`src/components/settings/tripValidation.ts`, TECH_SPEC 7.3.2), called by the trip section. The
404s on the same page (`/households`, `/notifications`, `/sync/status`) are endpoints not built yet.
**The settings page needs `tripValidation.ts` (client work) before it can be used.**

### M35.4 Open points

- To confirm (DECISIONS): D-189 (chains by name, no provider), D-190 ("match" is "contains"; results
  by name; `%` and `_` literal; 100 characters), D-191 (points of every store, then by store in
  `/stores` order; no paging), D-192 (every store, whatever the preferences).


## M36. Households (API, iteration 14)

What exists: `GET /api/households` (those the caller belongs to), `POST /api/households` `{ name }`
(the creator becomes owner and member), `POST /api/households/:id/members` `{ email }` (owner only),
`DELETE /api/households/:id/members/:userId` (the owner removes others, a member removes only
themselves) and `DELETE /api/households/:id` (owner only; the lists are kept, private). TECH_SPEC 6.3
**Households**. Choices: D-194 to D-201. Everything below was run in this iteration; the outputs are the
real ones. List sharing followed in iteration 15 (M37).

### M36.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh api  npm run test:api
bash tests/run-logged.sh households-mutations node tests/manual/households-mutations.mjs   # about 3 minutes
```

Results of this iteration: typecheck and lint clean; unit **37 suites, 1640 tests**; web 1 suite, 5 tests;
API **19 suites, 815 tests** (`logs/tests/20261117T195319Z-typecheck.log`, `...195352Z-lint.log`,
`...195413Z-unit.log`, `...195444Z-web.log`, `...195826Z-api.log`). Planted bugs: **25 caught, 0
survivors** on the first run (`...194930Z-households-mutations.log`).

`server/tests/households.test.ts` (49 tests) with four users: **Olivia, the owner** of "The Smiths";
**Mark, a member**; **Otto, an outsider** (with a household of his own); Nina, who can be added.

**The permission matrix** (each row is a test; a refusal must leave every household, membership and
list exactly as it was, checked with a hash of the tables):

| Action | Owner (Olivia) | Member (Mark) | Outsider (Otto) |
|---|---|---|---|
| see it in `GET /households` | yes | yes | no (only his own) |
| add Nina | **201** | **403** `Only the owner can add members` | **404** `Household not found` |
| remove Mark | 200 | 200 (he leaves) | 404 `Household not found` |
| remove Olivia, the owner | 403 `The owner cannot leave the household; delete it instead` | 403 `Only the owner can remove other members` | 404 `Household not found` |
| remove Otto (not a member) | 404 `Member not found` | 404 `Member not found` | 404 `Household not found` |
| delete the household | **204** | **403** `Only the owner can delete this household` | **404** `Household not found` |

Also: for the outsider, each of the three `/:id` routes answers exactly what a household that does
not exist answers. A malformed or unknown household id is 404 for all three users, and a malformed or
unknown user id to remove is 404 `Member not found`. The order of checks (D-194): a bad body is 404
for the outsider and 400 for the member; with a valid body the member gets 403, even for an unknown
email.

| Also asked | Tests |
|---|---|
| the creator becomes owner and member | 201, `ownerId` = the creator, the only member, role `owner` (also in the database); name trimmed; 5 refusals (no name, blank, 81 characters, not text, not an object); same names allowed |
| an unknown email is 404 | `nobody@example.com`: 404 `No user with this email`; an invalid address: 400 |
| email matching ignores case | `  NINA@Example.COM `: Nina added (201) |
| an existing member is a no-op with 200 | Mark again, `MARK@EXAMPLE.COM`, the owner herself: 200, the same household, nothing written; two adds of Nina at once: one 201, one 200, one membership |

And: the seeded demo household (demo owner, partner member); members ordered owner first, then by
joining date; households oldest first; after a removal or a departure the household no longer lists
the user, and a second departure is 404; **the removed member's own lists leave the household, the
others' stay** (D-198); deleting keeps the lists, private, with `updated_at` moved, and leaves other
households alone; the five routes need a token; other methods 404; the log records ids only (never a
name or an email); `GET /households` takes 3 SQL statements for 1 household or 6.

Unit (`server/src/services/__tests__/households.test.ts`, 9): the rules as pure functions, and the two
bodies with their messages.

**The planted bugs** (25): a member adding, deleting, or removing others; the owner leaving; a member
unable to leave; the email not lower-cased; no name limit; an outsider treated as a member; `GET`
listing every household; rights before the body; the target before the rights; 403 instead of 404
for a non-member; the creator not a member, or a plain member; 201 for an existing member; 200 for a
new one; an unknown email accepted; the email compared case-sensitively; no `ON CONFLICT`; members
unordered; the removed member's lists kept, or everyone's lists removed; a deleted household's lists
not bumped; the household not deleted; the name in the log.

### M36.2 By hand: an owner, a member and an outsider

Start the API as in M24.2, after `npm run db:reset`. The seeded **demo user owns "Demo household"**
and the **partner is a member**. The script registers **Otto** (the outsider) and **Nina**. In a
second terminal, with `DATABASE_URL` set, run the whole sequence:

```bash
bash logs/tests/m36-steps.sh
```

It defines helpers (`get`, `add`, `rm_`, `del`, each printing `name | members (role)  status` or the
error), then runs the steps below (`logs/tests/20261117T200303Z-m36-households-by-hand.log`). Expected,
real output:

```
### 1. who sees what (owner = demo, member = partner, outsider = Otto)
OWNER    Demo household | members: Demo Shopper (owner), Demo Partner (member)  200
MEMBER   Demo household | members: Demo Shopper (owner), Demo Partner (member)  200
OUT      []  200

### 2. Otto creates his own household
Otto's flat | members: Otto (owner)  201

### 3. adding Nina: owner (case ignored), again (no-op), unknown email, invalid email
Demo household | members: Demo Shopper (owner), Demo Partner (member), Nina (member)  201
Demo household | members: Demo Shopper (owner), Demo Partner (member), Nina (member)  200
{"error":"No user with this email"}  404
{"error":"email: must be a valid email address"}  400

### 4. adding: the member and the outsider
{"error":"Only the owner can add members"}  403
{"error":"Household not found"}  404

### 5. removing: who may remove whom
-- member removes the owner:
{"error":"Only the owner can remove other members"}  403
-- member removes Nina:
{"error":"Only the owner can remove other members"}  403
-- owner removes himself:
{"error":"The owner cannot leave the household; delete it instead"}  403
-- owner removes Otto (not a member):
{"error":"Member not found"}  404
-- outsider removes the member:
{"error":"Household not found"}  404
-- owner removes Nina:
Demo household | members: Demo Shopper (owner), Demo Partner (member)  200
-- the member leaves:
Demo household | members: Demo Shopper (owner)  200
-- the member's households now:
[]  200

### 6. deleting: member (re-added first), outsider, owner; the shared list becomes private
{"error":"Only the owner can delete this household"}  403
{"error":"Household not found"}  404
before: Party supplies | household 4b2b3104-3a7a-4fac-8158-abd7a0d84fc5 | updated 2026-11-17 20:02:55.251025+00
(no body)  204
after:  Party supplies | household none | updated 2026-11-17 20:03:08.697176+00
OWNER    []  200
MEMBER   []  200

### 7. unknown and malformed ids; no token
{"error":"Household not found"}  404
{"error":"Household not found"}  404
{"error":"Authentication required"} 401

### 8. the log
"event":"household_created" 
"event":"household_member_added" 
"event":"household_member_removed" "left":false "listsMadePrivate":0 
"event":"household_member_removed" "left":true "listsMadePrivate":0 
"event":"household_member_added" 
"event":"household_deleted" "listsMadePrivate":1
names or emails in the household records: 0
errors: 0; database_input_rejected: 0
```

Step 5 removes Nina, then the partner leaves, so for step 6 the partner is added back to try (and be
refused) the deletion. Step 6 shows "Party supplies", shared with the household by the seed, keeping
its items but becoming private, with a new `updated_at`. Step 8: `left` tells a departure from a
removal; no name or email appears in those records.

### M36.3 In the browser: not yet

The household section of the settings page (`HouseholdSection`, `HouseholdCard`) uses these
endpoints, but the settings page still stops on the client stub `validateTrip` (M35.3) before it
renders anything.

### M36.4 Open points

- To confirm (DECISIONS): D-195 (an owner can learn whether an email has an account), D-197 (201 for a
  new member, 200 for an existing one), D-198 (a removed member's lists leave the household), D-199
  (the household after a departure), D-200 (lists bumped when the household is deleted).
- ~~List sharing~~: done in API iteration 15 (M37).


## M37. Lists shared with households (API, iteration 15)

What exists: a list is visible to its owner **and to every member of the household it is shared
with** (TECH_SPEC 6.3). A member may read and rename it, add, edit and remove items, import into it,
compare it and plan it. Only the list's owner may delete it or change its household, and only to a
household she belongs to or `null`. Households work as in M36. Choices: D-202 to D-207. Everything
below was run in this iteration; the outputs are the real ones.

### M37.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh api  npm run test:api
bash tests/run-logged.sh sharing-mutations node tests/manual/sharing-mutations.mjs   # about 4 minutes
```

Results of this iteration: typecheck and lint clean; unit **37 suites, 1640 tests**; web 1 suite, 5 tests;
API **20 suites, 875 tests** (`logs/tests/20261117T202818Z-typecheck.log`, `...202834Z-lint.log`,
`...202846Z-unit.log`, `...202904Z-web.log`, `...203246Z-api.log`). Planted bugs: **12 caught, 0
survivors**, on the first run (`...202411Z-sharing-mutations.log`). The first full API run had one
failure, on purpose: the query-count test of `extremes.test.ts` matched the old `WHERE l.owner_id = $1`.
Its pattern now matches the household branch, and the count is still 3 (`...202909Z-api.log`, then
`...203246Z-api.log`). The security report of M28 (another user against every list route)
still ends `All checks passed.` (`...203828Z-security-check.log`): that user is an outsider.

`server/tests/sharing.test.ts` (60 tests): **Olivia** owns the household "The Smiths" and the list
"Groceries" shared with it; **Mark** is a member; **Otto** is an outsider with his own household; Nina
joins later. The matrix (each cell is a test; a refusal must leave every list, item, membership and
household exactly as it was, checked with a hash):

| Action on "Groceries" | Owner (Olivia) | Member (Mark) | Outsider (Otto) |
|---|---|---|---|
| read it | 200 | 200 | 404 `List not found` |
| rename it | 200 | 200 | 404 |
| make it private (`householdId: null`) | 200 | 403 `Only the owner can change who the list is shared with` | 404 |
| move it to Otto's household | 404 `Household not found` | 403 (same message) | 404 |
| resend the current household | 200 | 200 | 404 |
| add, edit, rename, remove an item | 201 / 200 / 200 / 204 | 201 / 200 / 200 / 204 | 404 |
| bulk add, import | 201 | 201 | 404 |
| comparison, plan | 200 | 200 | 404 |
| delete it | 204 | 403 `Only the owner can delete this list` | 404 |

Also tested:
- **What each one sees.** The outsider's 404 is identical to a list that does not exist. `GET /lists`
  shows shared lists to the owner and the member, and private ones only to their owners. The member
  sees exactly what the owner sees. A member's new item reaches the owner, and the list moves to the
  top. A member's comparison uses **his** chain preferences (1 store against 8). The household's owner,
  on a list of Mark's, may edit but not delete or move it (D-203). `GET /lists` stays at 3 SQL
  statements.
- **Moving.** Made private: the member loses it at once. The member shares a list of his: the owner
  sees it. An unknown household or someone else's: 404, nothing changes; the same for creating a list
  in someone else's household. From one of the owner's households to another: the old members lose
  it, the new ones get it. A member trying any household change: 403.
- **Membership.** A new member sees the lists at once. A member who leaves, or is removed, loses them,
  and his own shared lists leave with him; his items on her list stay. The owner cannot remove herself,
  and a member cannot remove someone else; nothing changes. Deleting the household keeps both lists,
  private, with their items. A member or an outsider trying to delete it: 403 / 404.

**The planted bugs** (12): owner-only visibility again; any household's member sees every shared list;
anyone sees a shared list; only the household's owner sees its lists; a member counted as the list's
owner; the household's owner counted as owner of every shared list; a member may change the household;
a member may delete; a member may not rename; members may not add items; the target household not
checked; the target checked before the rights.

### M37.2 Real requests: an owner, a member and an outsider

Start the API as in M24.2, after `npm run db:reset`. The seed gives the **demo user** ("OWNER") the
household "Demo household" and the list **"Party supplies", shared with it**; the **partner**
("MEMBER") is a member of the household. The script registers **Otto** ("OUT", who creates his own
household "Otto's flat") and **Nina**. In a second terminal, with `DATABASE_URL` set:

```bash
bash logs/tests/m37-steps.sh
```

Each line is one request: who, method, path and body (ids shortened to `<party>`, `<household>`,
`<ottos>`, `<balloons>`, ...), then the status and the answer (`tests/manual/answer-line.mjs`). Expected,
real output (`logs/tests/20261117T203714Z-m37-sharing-by-hand.log`):

```
## 1. who sees which lists
OWNER  GET    /lists                                                           -> 200  [Party supplies, Weekly basics]
MEMBER GET    /lists                                                           -> 200  [Party supplies]
OUT    GET    /lists                                                           -> 200  []

## 2. the shared list 'Party supplies' (owned by the demo user, shared with Demo household)
OWNER  GET    /lists/<party>                                                   -> 200  list "Party supplies", 6 items, shared
MEMBER GET    /lists/<party>                                                   -> 200  list "Party supplies", 6 items, shared
OUT    GET    /lists/<party>                                                   -> 404  error: List not found

## 3. the member works on it; the outsider tries the same
MEMBER PATCH  /lists/<party> {"name":"Party supplies (Sat)"}                   -> 200  list "Party supplies (Sat)", 6 items, shared
MEMBER POST   /lists/<party>/items {"name":"balloons","quantity":20}           -> 201  item "balloons" x20
OUT    PATCH  /lists/<party> {"name":"Party supplies (Sat)"}                   -> 404  error: List not found
OUT    POST   /lists/<party>/items {"name":"balloons","quantity":20}           -> 404  error: List not found
MEMBER PATCH  /lists/<party>/items/<balloons> {"completed":true}               -> 200  item "balloons" x20, done
OUT    PATCH  /lists/<party>/items/<balloons> {"completed":true}               -> 404  error: List not found
OUT    DELETE /lists/<party>/items/<candles>                                   -> 404  error: List not found
MEMBER DELETE /lists/<party>/items/<candles>                                   -> 204  (no body)
MEMBER POST   /lists/<party>/import {"format":"text","content":"2 cola\nchips"} -> 201  imported cola x2, chips x1
OUT    POST   /lists/<party>/import {"format":"text","content":"2 cola\nchips"} -> 404  error: List not found
MEMBER GET    /lists/<party>/comparison                                        -> 200  comparison over 8 store(s)
MEMBER GET    /lists/<party>/optimization?maxStores=2                          -> 200  plan over 8 store(s)
OUT    GET    /lists/<party>/comparison                                        -> 404  error: List not found
OUT    GET    /lists/<party>/optimization?maxStores=2                          -> 404  error: List not found
-- what the owner now sees:
OWNER  GET    /lists/<party>                                                   -> 200  list "Party supplies (Sat)", 8 items, shared
   items: Tortilla chips x2, Cola x3, Sparkling water x1, Frozen pizza x2, Vanilla ice cream x1, balloons x20 (done), cola x2, chips x1; updatedAt 2026-11-17T20:37:17.972Z

## 4. only the owner deletes or moves it
MEMBER PATCH  /lists/<party> {"householdId":null}                              -> 403  error: Only the owner can change who the list is shared with
MEMBER PATCH  /lists/<party> {"householdId":"<ottos>"}                         -> 403  error: Only the owner can change who the list is shared with
MEMBER PATCH  /lists/<party> {"householdId":"<household>","name":"Party supplies"} -> 200  list "Party supplies", 8 items, shared
MEMBER DELETE /lists/<party>                                                   -> 403  error: Only the owner can delete this list
OWNER  PATCH  /lists/<party> {"householdId":"<ottos>"}                         -> 404  error: Household not found
OWNER  PATCH  /lists/<party> {"householdId":"3f0c6a9e-2b1d-4c8e-9a7f-1e2d3c4b5a69"} -> 404  error: Household not found
OWNER  PATCH  /lists/<party> {"householdId":null}                              -> 200  list "Party supplies", 8 items, private
MEMBER GET    /lists/<party>                                                   -> 404  error: List not found
OWNER  PATCH  /lists/<party> {"householdId":"<household>"}                     -> 200  list "Party supplies", 8 items, shared
MEMBER GET    /lists/<party>                                                   -> 200  list "Party supplies", 8 items, shared

## 5. the member shares a list of his own
MEMBER POST   /lists {"name":"BBQ","householdId":"<household>"}                -> 201  list "BBQ", 0 items, shared
OWNER  GET    /lists                                                           -> 200  [BBQ, Party supplies, Weekly basics]
OUT    POST   /lists {"name":"sneaky","householdId":"<household>"}             -> 404  error: Household not found

## 6. membership: leave, remove, and who may not
OWNER  POST   /households/<household>/members {"email":"nina@example.com"}     -> 201  household "Demo household": Demo Shopper (owner), Demo Partner (member), Nina (member)
MEMBER DELETE /households/<household>/members/<nina>                           -> 403  error: Only the owner can remove other members
MEMBER DELETE /households/<household>/members/<demo>                           -> 403  error: Only the owner can remove other members
OWNER  DELETE /households/<household>/members/<demo>                           -> 403  error: The owner cannot leave the household; delete it instead
OUT    DELETE /households/<household>/members/<partner>                        -> 404  error: Household not found
OWNER  DELETE /households/<household>/members/<nina>                           -> 200  household "Demo household": Demo Shopper (owner), Demo Partner (member)
MEMBER DELETE /households/<household>/members/<partner>                        -> 200  household "Demo household": Demo Shopper (owner)
MEMBER GET    /lists                                                           -> 200  [BBQ]
MEMBER GET    /lists/<party>                                                   -> 404  error: List not found
OWNER  GET    /lists                                                           -> 200  [Party supplies, Weekly basics]

## 7. deleting the household keeps its lists, private
OWNER  POST   /households/<household>/members {"email":"partner@grocerysave.test"} -> 201  household "Demo household": Demo Shopper (owner), Demo Partner (member)
MEMBER GET    /lists                                                           -> 200  [BBQ, Party supplies]
MEMBER DELETE /households/<household>                                          -> 403  error: Only the owner can delete this household
OUT    DELETE /households/<household>                                          -> 404  error: Household not found
OWNER  DELETE /households/<household>                                          -> 204  (no body)
OWNER  GET    /lists/<party>                                                   -> 200  list "Party supplies", 8 items, private
MEMBER GET    /lists/<party>                                                   -> 404  error: List not found
MEMBER GET    /lists                                                           -> 200  [BBQ]

## 8. the log
errors: 0; database_input_rejected: 0
```

Reading it:
- **Step 1 and 2**: the member sees the shared list, not the owner's private "Weekly basics"; the
  outsider sees nothing.
- **Step 3**: the member renames the list, adds "balloons", ticks it, removes "Birthday candles",
  imports two lines, and compares and plans it. The outsider gets 404 on each, and the owner sees all
  of the member's changes.
- **Step 4**: the member may not make it private, move it or delete it (403). Resending the current
  household with a rename is fine. The owner may not move it to Otto's household or to an unknown one
  (404). She makes it private (the member loses it) and shares it again.
- **Step 5**: the member shares "BBQ" with the household; the owner sees it; the outsider cannot put
  a list in it.
- **Step 6**: the member cannot remove Nina or the owner; the owner cannot remove herself; the outsider
  gets 404. The owner removes Nina, and the member leaves: he keeps "BBQ", now private, and loses
  "Party supplies". The owner no longer sees "BBQ".
- **Step 7**: the member is added back and sees "Party supplies" again. The owner deletes the household
  (the member 403, the outsider 404). "Party supplies" is kept, private, with its 8 items; the member
  loses it and keeps his own "BBQ".

### M37.3 In the browser: not yet

The list pages need `ListCard` and `ListItemRow` (TECH_SPEC 7.3.3, 7.3.5), still client stubs (D-133),
and the household section is on the settings page, which stops on `validateTrip` (M35.3).

### M37.4 Open points

- To confirm (DECISIONS): D-203 (the household's owner cannot delete a member's shared list; she can
  remove the member or delete the household), D-204 (a member resending the current household is
  allowed), D-205 (a member's items stay on others' lists when he leaves).


## M38. Deals and deal notifications (API, iteration 16)

What exists: `GET /api/deals` (the price drops on the products of the lists the caller can see, with
the caller's threshold and chain preferences, names added, best first) and
`generateDealNotifications(pool)` in `server/src/services/notifications.ts` (one `deal` notification
per deal for every user who wants them, safe to run again, returns how many it inserted). TECH_SPEC
6.3. Choices: D-208 to D-214. **Not yet**: nothing calls the generation (the server start and the sync
endpoint are later iterations), and `GET /api/notifications` is not built; `tests/manual/notify-run.ts`
runs it by hand. Everything below was run in this iteration; the outputs are the real ones.

### M38.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh api  npm run test:api
bash tests/run-logged.sh deals-mutations node tests/manual/deals-mutations.mjs   # about 3 minutes
```

Results of this iteration: typecheck and lint clean; unit **38 suites, 1651 tests**; web 1 suite, 5 tests;
API **21 suites, 893 tests** (`logs/tests/20261117T205419Z-typecheck.log`, `...205426Z-lint.log`,
`...205431Z-unit.log`, `...205440Z-web.log`, `...205443Z-api.log`). Planted bugs: **20 caught, 0
survivors**, on the first run (`...205059Z-deals-mutations.log`).

`server/tests/deals.test.ts` (18 tests), with the real catalog and the four weekly feeds:

| What you asked | Tests |
|---|---|
| the demo user's deals | exactly 9, best first, with names (table in M38.2), the `DealView` fields in order, all dated 2026-11-09. **Cross-checked** with an independent SQL computation of the drops of at least 10 % between each store's two latest snapshots, which does not use `detectDeals`: the same 9 |
| the caller's threshold | 15 % keeps 5; 0 % keeps every drop, more than 9, each a real drop; 100 % none |
| the caller's chain preferences | without Sunrise, 7 deals; only Harvest, the salmon alone |
| the lists the caller can see | the partner (member of Demo household) sees the shared "Party supplies": no deal there. Butter added to the shared list reaches him; toilet paper added to the private list does not. No lists or unmatched items: none. A product on two items counts once, and completed items count |
| a later snapshot | a lower price on 2026-11-16 is a new deal against 2026-11-09 |
| the generation: one per deal, the texts | the demo user's 9 titles (`Chicken Breast 2 lb is 21% cheaper at Corner Co-op`, ...), body `Was $11.49, now $9.13 at Corner Co-op Mill Lane (on sale), in the prices of 2026-11-09.`, type `deal`, prices, ids, feed date, unread. Each notification is one of the deals of `GET /deals` |
| **run it again** | a second run returns 0 and changes no row; a read notification is not sent again; two runs at once insert 9 in all |
| who wants them | notifications off: none; on again: the 9 on the next run. A user who never saved preferences: notified, at 10 % (3 notifications). Two users, each with their own threshold and chains. The household member gets the shared list's deal |
| also | a new drop on a later date is a new notification and the old one stays; no users or no deals: 0; 50 users, 100 notifications: 6 SQL statements and one log record with the counts; `GET /deals` needs a token and takes 5 statements |

Unit (`notifications.test.ts`, 11): the title's rounding (22.4, 22.5, 14.4989, and the spec's
$5.00 to $3.90 is 22), the body's money format (`$1,234.50`), and `dealsFor` (only the lists'
products, best first, names, threshold, chains).

**The planted bugs** (20): chain preferences ignored; a fixed threshold; every product instead of the
lists'; the chain name as the store name; worst first; N not rounded; N rounded down; prices without
`$`; the store in the title instead of the chain; own lists only (no sharing), in the page and in the
generation; every list of every user; the regular price instead of the price paid; everyone notified
even with notifications off; users without preferences left out; everyone at the default threshold;
no `ON CONFLICT`; the deals counted instead of the rows inserted; the feed date not stored; one INSERT
per notification.

### M38.2 By hand: the demo user's deals, and the generation twice

Start the API as in M24.2, after `npm run db:reset`. In a second terminal, with `DATABASE_URL` set:

```bash
bash logs/tests/m38-steps.sh
```

It shows `GET /api/deals` as a table (drop, product, store, old and new price, date, on sale), changes
the demo user's threshold and chains and puts them back, then runs
`npx tsx tests/manual/notify-run.ts` (which calls `generateDealNotifications` against `DATABASE_URL`).
Expected, real output (`logs/tests/20261117T205955Z-m38-deals-by-hand.log`):

```
### 1. GET /api/deals, the demo user (threshold 10 %, every chain)
9 deal(s)  200
   20.54%  Chicken Breast 2 lb    Corner Co-op Mill Lane       11.49 ->  9.13  2026-11-09  on sale
   18.58%  Butter 1 lb            GreenLeaf Market Old Town     4.79 ->  3.90  2026-11-09  on sale
   16.75%  Salmon Fillet 1 lb     Harvest Foods Lakeside        9.49 ->  7.90  2026-11-09  on sale
   15.28%  Large Eggs dozen       FreshMart Beacon Street       5.89 ->  4.99  2026-11-09  on sale
   15.16%  Toilet Paper 12 rolls  Sunrise Market Harbor View   10.49 ->  8.90  2026-11-09  on sale
   14.50%  Whole Milk 1 gal       Sunrise Market Harbor View    4.69 ->  4.01  2026-11-09  on sale
   13.99%  Cheddar Cheese 1 lb    Budget Basket Southside       9.29 ->  7.99  2026-11-09
   13.83%  Pasta Sauce 24 oz      ValuGrocer Westgate           4.99 ->  4.30  2026-11-09
   13.82%  Bananas 1 lb           City Pantry Downtown          5.79 ->  4.99  2026-11-09

### 2. the first deal as sent
{"storeId":"22f3a360-d5fb-41df-890b-b219ee7c69a3","productId":"55bf4547-240e-444d-9613-7a6777c181d3","date":"2026-11-09","oldPrice":11.49,"newPrice":9.13,"dropPct":20.539599651871193,"onSale":true,"productName":"Chicken Breast 2 lb","storeName":"Corner Co-op Mill Lane"}

### 3. the partner (member of Demo household: sees 'Party supplies' only)
0 deal(s)  200

### 4. the demo user with a 15 % threshold, then without Sunrise, then back
PUT /preferences {"dealThresholdPct":15} -> 200
5 deal(s)  200
   20.54%  Chicken Breast 2 lb    Corner Co-op Mill Lane       11.49 ->  9.13  2026-11-09  on sale
   18.58%  Butter 1 lb            GreenLeaf Market Old Town     4.79 ->  3.90  2026-11-09  on sale
   16.75%  Salmon Fillet 1 lb     Harvest Foods Lakeside        9.49 ->  7.90  2026-11-09  on sale
   15.28%  Large Eggs dozen       FreshMart Beacon Street       5.89 ->  4.99  2026-11-09  on sale
   15.16%  Toilet Paper 12 rolls  Sunrise Market Harbor View   10.49 ->  8.90  2026-11-09  on sale
PUT /preferences {"dealThresholdPct":10,"excludedChains":["sunrise"]} -> 200
7 deal(s)  200
PUT /preferences {"excludedChains":[]} -> 200

### 5. no token
{"error":"Authentication required"} 401

### 6. generateDealNotifications, first run
generateDealNotifications(pool) returned 9

demo@grocerysave.test: 9 notification(s)
  Chicken Breast 2 lb is 21% cheaper at Corner Co-op
      Was $11.49, now $9.13 at Corner Co-op Mill Lane (on sale), in the prices of 2026-11-09.
  Butter 1 lb is 19% cheaper at GreenLeaf Market
      Was $4.79, now $3.90 at GreenLeaf Market Old Town (on sale), in the prices of 2026-11-09.
  Salmon Fillet 1 lb is 17% cheaper at Harvest Foods
      Was $9.49, now $7.90 at Harvest Foods Lakeside (on sale), in the prices of 2026-11-09.
  Large Eggs dozen is 15% cheaper at FreshMart
      Was $5.89, now $4.99 at FreshMart Beacon Street (on sale), in the prices of 2026-11-09.
  Toilet Paper 12 rolls is 15% cheaper at Sunrise Market
      Was $10.49, now $8.90 at Sunrise Market Harbor View (on sale), in the prices of 2026-11-09.
  Whole Milk 1 gal is 14% cheaper at Sunrise Market
      Was $4.69, now $4.01 at Sunrise Market Harbor View (on sale), in the prices of 2026-11-09.
  Cheddar Cheese 1 lb is 14% cheaper at Budget Basket
      Was $9.29, now $7.99 at Budget Basket Southside, in the prices of 2026-11-09.
  Pasta Sauce 24 oz is 14% cheaper at ValuGrocer
      Was $4.99, now $4.30 at ValuGrocer Westgate, in the prices of 2026-11-09.
  Bananas 1 lb is 14% cheaper at City Pantry
      Was $5.79, now $4.99 at City Pantry Downtown, in the prices of 2026-11-09.

partner@grocerysave.test: 0 notification(s)

### 7. generateDealNotifications, second run
generateDealNotifications(pool) returned 0
demo@grocerysave.test: 9 notification(s)
partner@grocerysave.test: 0 notification(s)

### 8. the partner turns notifications off; a product with a deal (butter) is added to the shared list; run; he turns them on again; run
PUT /preferences {"notifyDeals":false} -> 200
add butter to Party supplies -> 201
generateDealNotifications(pool) returned 0
demo@grocerysave.test: 9 notification(s)
partner@grocerysave.test: 0 notification(s)
PUT /preferences {"notifyDeals":true} -> 200
generateDealNotifications(pool) returned 1
partner@grocerysave.test: 1 notification(s)
  Butter 1 lb is 19% cheaper at GreenLeaf Market
      Was $4.79, now $3.90 at GreenLeaf Market Old Town (on sale), in the prices of 2026-11-09.

### 9. the log
"users":2,"deals":9,"inserted":9,"alreadyNotified":0
"users":2,"deals":9,"inserted":0,"alreadyNotified":9
"users":1,"deals":9,"inserted":0,"alreadyNotified":9
"users":2,"deals":10,"inserted":1,"alreadyNotified":9
errors: 0; database_input_rejected: 0
```

Reading it:
- **Steps 1 and 2**: 9 deals, best first. `dropPct` is unrounded (D-45). Every deal is a sale or a cut in
  the 2026-11-09 prices.
- **Step 3**: the partner sees the shared list's products only, and none of them dropped.
- **Step 4**: at 15 %, 5 deals; without Sunrise, 7.
- **Steps 6 and 7**: the first run inserts 9 (one per deal), the second **0**, and the counts do not
  move.
- **Step 8**: with notifications off, the partner gets nothing, even though butter, a deal, is now on
  the shared list. Turned on again, the next run inserts exactly his 1.
- **Step 9**: the four runs as logged: inserted 9, then 0 (9 already notified), then 0 for 1 user (the
  partner was off), then 1.

To see them in the database: `psql "$DATABASE_URL" -c "SELECT u.email, n.title, n.old_price,
n.new_price, n.effective_date, n.read_at FROM notifications n JOIN users u ON u.id = n.user_id ORDER BY
u.email, n.title"`.

### M38.3 Open points

- ~~D-46 (stale deals)~~: decided in iteration 17, "remove after 3 syncs" (D-215, M39).
- To confirm (DECISIONS): D-208 (completed items count; the store's name in `storeName`), D-209 (users
  without saved preferences are notified), D-210 (the body adds the store, the sale flag and the date),
  D-211 (a drop is announced once per user, even if the notification was read).
- ~~Next: `GET /api/notifications`, marking them read, the sync~~: iteration 17 (M39). The server start and
  the scheduler (TECH_SPEC 6.2) remain.


## M39. Notifications, sync, and stale deals (API, iteration 17)

What exists: `GET /api/notifications` (the caller's, newest first), `POST /api/notifications/:id/read`
(404 for a missing one or another user's), `POST /api/notifications/read-all` (`{ updated }`, how many
were unread), `GET /api/sync/status` (the 40 most recent runs, newest first) and `POST /api/sync/run`
(the sync, then the notification generation; `{ runs }`). TECH_SPEC 6.3. Also the decision on D-46:
a deal is removed once its store has published 3 newer snapshots without the product (D-215).
**Every endpoint the client calls now exists**: 33, plus health. Choices: D-215 to D-220. Everything
below was run in this iteration; the outputs are the real ones.

### M39.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh api  npm run test:api
bash tests/run-logged.sh notifications-mutations node tests/manual/notifications-mutations.mjs   # about 3 minutes
bash tests/run-logged.sh deals-mutations         node tests/manual/deals-mutations.mjs           # about 3 minutes
```

Results of this iteration: typecheck and lint clean; unit **38 suites, 1659 tests**; web 1 suite, 5 tests;
API **22 suites, 910 tests** (`logs/tests/20261117T211648Z-typecheck.log`, `...211701Z-lint.log`,
`...211708Z-unit.log`, `...211720Z-web.log`, `...211724Z-api.log`). Planted bugs: notifications, sync
and staleness **19 caught, 0 survivors** (`...210939Z-notifications-mutations.log`); deals, after the
staleness filter, **20 caught** (`...211143Z-deals-mutations.log`), on the first run each.

`server/tests/notifications.test.ts` (17 tests):

| What you asked | Tests |
|---|---|
| newest first | after a generation, the demo user's 9, the biggest drop first within the run, as `Notification` objects; inserted at three times: newest first, whatever the drop |
| read one; 404 for a missing one or another user's | 200 with `readAt`; again: the same `readAt`. The partner marking the demo user's, an unknown id, a malformed id: 404 `Notification not found`, nothing changes |
| read all, how many were unread | 9 with one read first: `{ updated: 8 }`, then `{ updated: 0 }`; another user's untouched; none: 0 |
| the 40 most recent runs, newest first | 45 runs inserted: 40 answered, newest first, as `SyncRun` objects |
| run the sync, then the generation; the runs | 8 ok runs, 1136 rows, then the demo user's 9 notifications; the runs are the newest in the status. A failing chain: in the runs as `error`, still 200. Two requests at once: one sync (8 runs, not 16), the same answer. The notifications failing (a trigger): logged, 200, and the next sync generates them |
| **off, a deal added, nothing; on, it appears on the next run** | (1) butter on her list with notifications off: `POST /sync/run` gives nothing; turned on: nothing until the next run, which gives `Butter 1 lb is 19% cheaper at GreenLeaf Market`. (2) the same with a **new weekly feed** (coffee on sale at FreshMart on 2026-11-16), synced from a folder given to `createApp` |
| stale deals (D-215) | eggs at FreshMart: still a deal after 1 and 2 newer FreshMart snapshots without eggs, gone after 3, and not notified (8 instead of 9); a notification already sent stays |
| access | the five routes need a token; no sync without one; the route table has 34 routes |

**The planted bugs** (19): stale deals never removed, removed after 2 or after 4, every store's
snapshots counted, the generation ignoring staleness; oldest first, smallest drop first within a run,
everyone's notifications; another user's marked, `readAt` moved by a second mark, a missing one as
200, read-all counting every notification, read-all marking everyone's; status oldest first or 50
runs; no notifications after the sync; a failed generation failing the request; two requests, two
syncs; the sync reading the default folder instead of the app's.

### M39.2 By hand: notifications off, a deal added, a run; on, the next run

The API reads the feeds from a copy of `data/`, so that a new weekly feed can be added without
changing `data/`:

```bash
export DATABASE_URL=postgres://postgres@localhost:5432/grocerysave JWT_SECRET=$(openssl rand -hex 32) GS_DATA=/tmp/gs-data
rm -rf $GS_DATA && cp -r data $GS_DATA && npm run db:reset
DATA_DIR=$GS_DATA npx tsx tests/manual/api-skeleton.ts          # then, in a second terminal with the same three variables:
bash logs/tests/m39-steps.sh
```

The script defines helpers (`notes`, `deals`, `sync`, `prefs`) and runs the steps below
(`logs/tests/20261117T212205Z-m39-notifications-sync-by-hand.log`). The partner is a member of Demo
household and sees "Party supplies". Expected, real output:

```
### 1. the start: nothing has generated notifications yet
demo:
  0 notification(s)
partner:
  0 notification(s)

### 2. the partner turns deal notifications off
  PUT /preferences {"notifyDeals":false} -> 200

### 3. a deal is added: coffee on the shared list 'Party supplies', and FreshMart's new weekly feed (2026-11-16) has it on sale
  add coffee to Party supplies -> 201
  GS-007,Ground Coffee 12 oz,6.49,8.17,true   (in /tmp/gs-data/mock-api/freshmart/2026-11-16.csv)

### 4. a run: POST /api/sync/run (the sync, then the generation)
  POST /sync/run -> 200: 8 runs, 8 ok, 1173 price rows
the partner's deals:
  1 deal(s): Ground Coffee 12 oz 8.17->6.49 (2026-11-16)
the partner's notifications (off):
  0 notification(s)
the demo user's (on):
  9 notification(s)
    unread Ground Coffee 12 oz is 21% cheaper at FreshMart
    unread Chicken Breast 2 lb is 21% cheaper at Corner Co-op
    unread Butter 1 lb is 19% cheaper at GreenLeaf Market
    unread Salmon Fillet 1 lb is 17% cheaper at Harvest Foods
    unread Toilet Paper 12 rolls is 15% cheaper at Sunrise Market
    unread Whole Milk 1 gal is 14% cheaper at Sunrise Market
    unread Cheddar Cheese 1 lb is 14% cheaper at Budget Basket
    unread Pasta Sauce 24 oz is 14% cheaper at ValuGrocer
    unread Bananas 1 lb is 14% cheaper at City Pantry

### 5. the partner turns them on; nothing until the next run
  PUT /preferences {"notifyDeals":true} -> 200
  0 notification(s)

### 6. the next run
  POST /sync/run -> 200: 8 runs, 8 ok, 1173 price rows
partner:
  1 notification(s)
    unread Ground Coffee 12 oz is 21% cheaper at FreshMart

### 7. a third run adds nothing
  POST /sync/run -> 200: 8 runs, 8 ok, 1173 price rows
partner:
  1 notification(s)
    unread Ground Coffee 12 oz is 21% cheaper at FreshMart
demo (count):
  9 notification(s)

### 8. reading: one, then all; another user's or a missing one is 404
  POST /notifications/<first>/read -> 200: "Ground Coffee 12 oz is 21% cheaper at FreshMart", readAt 2026-11-17T21:22:07.148Z
  the partner marks the demo user's: {"error":"Notification not found"} 404
  a missing one: {"error":"Notification not found"} 404
  POST /notifications/read-all: {"updated":8} 200
  again: {"updated":0} 200
  the partner's, untouched:
  1 notification(s)
    unread Ground Coffee 12 oz is 21% cheaper at FreshMart

### 9. GET /api/sync/status: newest first (the seed's 8 runs and the 3 requested syncs: 32 runs)
  32 run(s); newest first: true
    #32 valugrocer ok 144 rows, started 2026-11-17T21:22:06.950Z
    #31 sunrise ok 136 rows, started 2026-11-17T21:22:06.938Z
    #30 harvest ok 136 rows, started 2026-11-17T21:22:06.920Z
    ...
    #1 budgetbasket ok 144 rows, started 2026-11-17T21:21:57.297Z
  without a token: {"error":"Authentication required"} 401

### 10. the log
"users":1,"deals":9,"inserted":9,"alreadyNotified":0
"users":2,"deals":10,"inserted":1,"alreadyNotified":9
"users":2,"deals":10,"inserted":0,"alreadyNotified":10
  errors: 0; database_input_rejected: 0
```

Reading it:
- **Steps 2 to 4**: the partner turns notifications off. A deal is added: coffee goes on the shared
  list, and FreshMart's new feed has it at 6.49 instead of 8.17. The run (`POST /sync/run`: 1173 rows,
  the 1136 of before plus FreshMart's new week) shows the deal on his page, and **no notification**
  for him. The demo user, who sees the same list, gets it.
- **Steps 5 and 6**: turned on, nothing appears until the next run, which delivers exactly that one.
- **Step 7**: a third run adds nothing (the log's last line: inserted 0, already notified 10).
- The demo user's 9 now include coffee but **not Large Eggs at FreshMart**. FreshMart's new week keeps
  eggs at 4.99, so its two latest snapshots show no drop: the deal has ended (the deal rule, D-46's
  staleness is not involved). Its notification, sent before, would stay.
- **Step 8**: reading one, another user's (404), a missing one (404), read-all: 8 (one was read
  already), then 0. The partner's own notification is untouched.
- **Step 9**: 32 runs: the seed's 8 and 3 requested syncs of 8, newest first.

### M39.3 In the browser: not yet

The notification bell (`NotificationsPanel`, `useNotifications`) and the price data section of the
settings page (`PriceDataSection`, `useSyncStatus`) use these endpoints. The settings page still stops on
`validateTrip` (M35.3), and the deals page needs `DealsList` (TECH_SPEC 7.3.6), a client stub.

### M39.4 Open points

- To confirm (DECISIONS): **D-215's reading of "sync" as a weekly snapshot** (three newer feeds without
  the product, not three sync runs); D-216 (the biggest drop first within one run); D-218 (any signed-in
  user may start a sync); D-219 (concurrent requests share one sync, per process).
- ~~Next: `server/src/index.ts`~~: iteration 18 (M40).


## M40. The server process and `npm start` (API, iteration 18)

What exists: `server/src/index.ts`, the process of TECH_SPEC 6.2. In order: the pool; migrations;
the seed when `chains` is empty; deal notifications once; the scheduler, sharing one sync at a time with
`POST /api/sync/run`; the built client (`dist/`) with its SPA fallback; `listen`; and a clean
shutdown on SIGINT and SIGTERM. **`npm start` and `npm run dev` work now.** Choices: D-221 to D-227.
Everything below was run in this iteration; the outputs are the real ones.

### M40.1 The automated tests

```bash
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh unit npm run test:unit
bash tests/run-logged.sh api  npm run test:api
bash tests/run-logged.sh server-mutations node tests/manual/server-mutations.mjs   # about 8 minutes
```

Results of this iteration: typecheck and lint clean; unit **39 suites, 1663 tests**; web 1 suite, 5 tests;
API **23 suites, 921 tests** (`logs/tests/20261117T221017Z-typecheck.log`, `...221043Z-lint.log`,
`...221100Z-unit.log`, `...221125Z-web.log`, `...221132Z-api.log`). Planted bugs: **15 caught, 0
survivors** (`...214523Z-server-mutations.log`), and the old `start` script is caught by the
`npm start` test (`...220953Z-npm-start-mutant.log`).

`server/tests/server.test.ts` (11 tests) starts the **real process**, `tsx server/src/index.ts`, on the
test database and a free port, with a small built client in a temporary folder (`STATIC_DIR`):

| Test | What it shows |
|---|---|
| an empty database (the schema dropped) | `1 migration(s) applied, empty database seeded`: 8 chains, 8 stores, 40 products, 1136 price rows, 2 users; then `9 new of 9 deal(s)` notifications; `listening ... (API and web client)` |
| health, login | `{ ok: true }`; the demo user signs in |
| the client | `/`, `/compare`, `/lists/<id>`, `/settings`: `index.html`, `text/html`, `no-cache`; the asset with `max-age=31536000, immutable`; `/assets/missing.js` 404; `POST /compare` 404 |
| `/api` | unknown paths: the JSON 404, `application/json` |
| SIGTERM | exit 0, `closed: HTTP server, scheduler, database pool`, the port closed |
| a second start | `0 migration(s) applied, already seeded`, `0 new of 9`; SIGINT exits 0 |
| the scheduler | at about 1 s intervals: 8 more runs within 4 s, `scheduled_sync_completed`, `after_sync_completed` |
| no built client | `API only: no built client ... run npm run build`; `/` 404 |
| **`npm start` itself** | SIGTERM to npm only: the server shuts down, npm exits 0, nothing left (D-226) |
| failures | an unreachable database, a port in use: exit 1, the cause logged |

`server/src/jobs/__tests__/sharedSync.test.ts` (4, unit): callers during a sync share it; a new one
after it ends; a failure is shared too; two guards are separate.

**The planted bugs** (15): no guard; the guard never released; no seed, or a seed at every start; no
notifications at start-up; the scheduler without its callback, or never started; no client; the
fallback for missing assets, or for every method; `index.html` cached; assets not cached; no SIGTERM
handler; a clean shutdown exiting 1; a failed start exiting 0.

### M40.2 The real thing: a fresh empty database, `npm run build`, `npm start`, curl

```bash
psql -h localhost -U postgres -c 'DROP DATABASE IF EXISTS grocerysave_fresh' -c 'CREATE DATABASE grocerysave_fresh'
bash tests/run-logged.sh build npm run build
bash logs/tests/m40-steps.sh
```

`m40-steps.sh` sets `DATABASE_URL` to `grocerysave_fresh`, starts `npm start` in the background, waits
for `listening`, and runs the requests. Each answer is summarised: `golden-check.ts` for the
comparison, `plan-view.mjs` for the plan, `cmp` against `dist/index.html` for the pages. Then it
sends **SIGTERM to the `npm start` process** and reports the exit code. The build:
`logs/tests/20261117T220253Z-build.log` (`✓ built`). The run: `logs/tests/20261117T221005Z-m40-npm-start.log`.
Expected, real output:

```
### 0. the database before: 0 table(s); dist/index.html: present

### 1. npm start (its output in /tmp/m40-server.log)
INFO  app.server server_starting: starting: database grocerysave_fresh, port 3001 {"database":"grocerysave_fresh","port":3001,"dataDir":"/workspace/data","staticDir":"/workspace/dist","price
INFO  app.seed seed_completed: seed completed: catalog, prices (8 chains, 1136 rows) and demo data {"chains":8,"rowsWritten":1136,"durationMs":760}
INFO  app.server database_ready: database ready: 1 migration(s) applied, empty database seeded {"migrationsApplied":["001_init.sql"],"seeded":true}
INFO  app.notifications deal_notifications_generated: deal notifications: 9 new of 9 deal(s) for 2 user(s) {"users":2,"deals":9,"inserted":9,"alreadyNotified":0,"durationMs":73}
INFO  app.scheduler scheduler_started: price sync scheduler started: every 15 minute(s) (900000 ms), first run in 900000 ms {"intervalMinutes":15,"delayMs":900000}
INFO  app.server server_listening: listening on http://localhost:3001 (API and web client) after 1074 ms {"port":3001,"servesClient":true,"durationMs":1074}
the database after: 14 tables, 8 chains, 1136 price rows, 2 users, 9 notifications

### 2. the health check
{"ok":true} 200

### 3. login as the demo user
200 user {"id":"dd516e65-380c-4e99-bf4f-e4f27e0ac5b9","email":"demo@grocerysave.test","displayName":"Demo Shopper"}, token eyJhbGciOiJIUzI1NiIs... (188 characters)

### 4. the comparison of 'Weekly basics', checked against tests/fixtures/spreadsheet.ts
  GET /api/lists/<weekly basics>/comparison -> 200, 24476 bytes
List "Weekly basics": 16 items, 8 stores

OK       total cost, FreshMart                        API 135.51     spreadsheet 135.51
OK       vs optimal, FreshMart                        API [19.95,17.26] spreadsheet [19.95,17.26]
OK       vs cheapest store, FreshMart                 API [0.9,0.67] spreadsheet [0.9,0.67]
OK       total cost, ValuGrocer                       API 147.27     spreadsheet 147.27
OK       vs optimal, ValuGrocer                       API [31.71,27.44] spreadsheet [31.71,27.44]
OK       vs cheapest store, ValuGrocer                API [12.66,9.4] spreadsheet [12.66,9.4]
OK       total cost, GreenLeaf Market                 API 141.67     spreadsheet 141.67
OK       vs optimal, GreenLeaf Market                 API [26.11,22.59] spreadsheet [26.11,22.59]
OK       vs cheapest store, GreenLeaf Market          API [7.06,5.24] spreadsheet [7.06,5.24]
OK       total cost, Harvest Foods                    API 154.51     spreadsheet 154.51
OK       vs optimal, Harvest Foods                    API [38.95,33.71] spreadsheet [38.95,33.71]
OK       vs cheapest store, Harvest Foods             API [19.9,14.78] spreadsheet [19.9,14.78]
OK       total cost, City Pantry                      API 142.02     spreadsheet 142.02
OK       vs optimal, City Pantry                      API [26.46,22.9] spreadsheet [26.46,22.9]
OK       vs cheapest store, City Pantry               API [7.41,5.5] spreadsheet [7.41,5.5]
OK       total cost, Budget Basket                    API 150.23     spreadsheet 150.23
OK       vs optimal, Budget Basket                    API [34.67,30] spreadsheet [34.67,30]
OK       vs cheapest store, Budget Basket             API [15.62,11.6] spreadsheet [15.62,11.6]
OK       total cost, Corner Co-op                     API 146.92     spreadsheet 146.92
OK       vs optimal, Corner Co-op                     API [31.36,27.14] spreadsheet [31.36,27.14]
OK       vs cheapest store, Corner Co-op              API [12.31,9.14] spreadsheet [12.31,9.14]
OK       total cost, Sunrise Market                   API 134.61     spreadsheet 134.61
OK       vs optimal, Sunrise Market                   API [19.05,16.48] spreadsheet [19.05,16.48]
OK       vs cheapest store, Sunrise Market            API [0,0]      spreadsheet [0,0]
OK       average store total (2 decimals)             API 144.09     spreadsheet 144.09
OK       high total                                   API 182.79     spreadsheet 182.79
OK       optimal split (low total)                    API 115.56     spreadsheet 115.56
OK       savings vs average                           API 28.53      spreadsheet 28.53
OK       savings %                                    API 19.8       spreadsheet 19.8
OK       cheapest single store                        API "sunrise"  spreadsheet "sunrise"
OK       all 128 price cells (16 products x 8 chains): mismatches API 0          spreadsheet 0

ALL FIGURES MATCH the spreadsheet
  golden-check exit code: 0

### 5. an optimisation with maxStores=3
List "Weekly basics": 16 item(s)  200
stores (8): budgetbasket, citypantry, cornercoop, freshmart, greenleaf, harvest, sunrise, valugrocer
options: maxStores 3, travelCostPerKm 0, driving, home 29.2, -81.045
best plan: greenleaf -> citypantry -> sunrise | items 119.36 + travel 0.00 (12.36 km, 19 min driving) = 119.36
  greenleaf 45.19: Ground beef 1 x 12.00; Cheddar cheese 1 x 8.80; Butter 1 x 3.90; Orange juice 1 x 5.50; Diapers 1 x 14.99
  citypantry 36.97: Milk 1 x 3.19; Olive oil 1 x 14.90; Coffee 1 x 7.99; Toilet paper 1 x 6.89; Pasta sauce 1 x 4.00
  sunrise 37.20: Chicken breast 1 x 10.00; Eggs 1 x 4.30; Laundry detergent 1 x 9.00; Bananas 1 x 1.50; Salmon 1 x 8.50; Bread 1 x 3.90
cheapest single store: sunrise | items 134.61 + travel 0.00 (7.46 km, 11 min driving) = 134.61
savings vs single store: 15.25
by store count: 1: 134.61 | 2: 124.70 | 3: 119.36
unpriced: none

### 6. / and /compare serve the built page
  GET / -> HTTP/1.1 200 OK; Content-Type: text/html; charset=UTF-8; Cache-Control: no-cache
    <title>: <title>GrocerySave - Shop Smarter, Save Bigger</title>; same bytes as dist/index.html: yes
  GET /compare -> HTTP/1.1 200 OK; Content-Type: text/html; charset=UTF-8; Cache-Control: no-cache
    <title>: <title>GrocerySave - Shop Smarter, Save Bigger</title>; same bytes as dist/index.html: yes
  GET /assets/index-A1aULm92.js (the page's script) -> 200, application/javascript; charset=UTF-8, 37609 bytes; Cache-Control: public, max-age=31536000, immutable
  GET /assets/missing.js -> 404

### 7. an unknown /api path: the JSON 404
{"error":"Not found: GET /api/no/such/thing"} 404
  Content-Type: application/json; charset=utf-8
{"error":"Not found: GET /api/lists/328a2ff4-cbb9-4d71-93a5-8779d4d65393/typo"} 404

### 8. SIGTERM to npm start (pid 18713)
  npm start exited with code 0
INFO  app.server shutdown_started: SIGTERM received: closing {"signal":"SIGTERM"}
INFO  app.scheduler scheduler_stopped: price sync scheduler stopped after 0 tick(s) {"ticks":0,"syncInProgress":false}
INFO  app.server shutdown_completed: closed: HTTP server, scheduler, database pool {"signal":"SIGTERM"}
  after: 000 (000 = nothing listens); processes left: 0
[log saved to logs/tests/20261117T221005Z-m40-npm-start.log, exit 0]
```

Reading it:
- **0-1**: the database has no tables. `npm start` migrates, seeds (8 chains, 1136 price rows, the demo
  users and lists), generates the demo user's 9 notifications, starts the scheduler (every 15 minutes)
  and listens with the built client, in about a second.
- **2-3**: health, and the demo user's login.
- **4**: every figure of "Weekly basics" equals the spreadsheet: 8 store totals, vs optimal and vs
  cheapest ($ and %), 144.09, 182.79, 115.56, 28.53, 19.80 %, Sunrise the cheapest, and all 128 cells.
- **5**: `maxStores=3`: GreenLeaf, City Pantry, Sunrise, **119.36** (the demo user's saved rate is 0, so
  travel is free, while the route is still planned from his home: 12.36 km).
- **6**: `/` and `/compare` answer `dist/index.html`, byte for byte, as HTML with `no-cache`; the page's
  script comes with a one-year cache; a missing asset is 404.
- **7**: unknown `/api` paths: the JSON 404.
- **8**: SIGTERM to `npm start`: the server logs the shutdown and **exits 0**; nothing answers on the
  port, and no process is left.

**The first run of this step failed at step 8**, and it is kept as evidence
(`logs/tests/20261117T220332Z-m40-npm-start.log`): with the old script, `npm start` exited 143, but the
health check still answered 200 and two processes were left. npm forwarded the signal to the `sh -c`
wrapper only. The `start` script now `exec`s `tsx` (D-226), and the second run above is clean.

To try it by hand instead:

```bash
export DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_fresh JWT_SECRET=$(openssl rand -hex 32)
npm run build && npm start        # then open http://localhost:3001, sign in as demo@grocerysave.test / $DEMO_PASSWORD
kill -TERM <pid of npm start>     # or Ctrl+C: "shutdown_completed", exit 0
```

### M40.3 In the browser

With `npm start`, the client is served at `http://localhost:3001`: the login page, the navigation and
the pages load from the same process as the API. Several pages still stop on client stubs:
`ListCard`, `ListItemRow`, `validateTrip`, `DealsList`, the comparison and plan components (TECH_SPEC
7). That is the client stage; every endpoint they call exists.

### M40.4 Open points

- ~~To confirm: D-221 to D-227~~: confirmed in iteration 19.
- ~~The flaky timing test~~: left as it is (iteration 19: resource contention).
- ~~D-215's reading~~: confirmed in iteration 19 ("3 weekly feeds").


## M41. Final verification (API, iteration 19)

The whole suite from an **empty** test database, twice in a row, plus the static checks. To repeat it:

```bash
psql -h localhost -U postgres -c 'DROP DATABASE IF EXISTS grocerysave_test' -c 'CREATE DATABASE grocerysave_test'
export TEST_DATABASE_URL=postgres://postgres@localhost:5432/grocerysave_test
bash tests/run-logged.sh final-typecheck npm run typecheck
bash tests/run-logged.sh final-lint      npm run lint
bash tests/run-logged.sh final-test-1    npm test
bash tests/run-logged.sh final-test-2    npm test
```

Environment: Node v22.21.0, npm 10.9.4, PostgreSQL 16.15 (server and psql), TypeScript 5.6.3, Jest 29.7.0,
ESLint 9.12.0, Linux x86_64. The test database had 0 tables before the first run.

| Command | Result | Log |
|---|---|---|
| `npm run typecheck` | exit 0, no output (both `tsconfig.app.json` and `tsconfig.server.json`) | `logs/tests/20261117T222545Z-final-typecheck.log` |
| `npm run lint` | exit 0, no output | `...222619Z-final-lint.log` |
| `npm test`, first run (from the empty database) | **63 suites, 2589 tests passed**, 191 s | `...222636Z-final-test-1.log` |
| `npm test`, second run (right after) | **63 suites, 2589 tests passed**, 132 s | `...222949Z-final-test-2.log` |

Each run: unit **39 suites** (1663 tests), web **1** (5), API **23** (921). Neither log contains a failure,
a warning, an open handle, a console error or an unhandled rejection (`grep -ciE 'did not exit|open
handle|console\.(error|warn)|warning|deprecat|unhandled'` gives 0 for both), and no server process was
left running afterwards.

Expected end of each `npm test` log:

```
Test Suites: 63 passed, 63 total
Tests:       2589 passed, 2589 total
Snapshots:   0 total
Ran all test suites in 3 projects.
```

How to run the app is in `README.md`.

## M42. Comparison view display formats: `format.ts` (client, iteration 1, step 1)

Spec: TECH_SPEC 7.1.1. File: `src/components/comparison/format.ts`. Tests:
`src/components/comparison/__tests__/format.test.ts` (unit, 71). Decisions D-228 to D-231.

### M42.1 Automated

```bash
bash tests/run-logged.sh format npx jest src/components/comparison/__tests__/format.test.ts
```

Expected: **1 suite, 71 tests passed**, in about 4 s. Four of the tests (`time zones (child processes
with TZ set)`) start `tsx` with `TZ` set to UTC-11, UTC-8, UTC+5:30 and UTC+14 and take about 0.4 to
2 s each (D-231).

### M42.2 The values

```bash
npx tsx tests/manual/try.ts \
  "formatMoneyDelta(2.1)" "formatMoneyDelta(0)" "formatMoneyDelta(-1)" "formatMoneyDelta(-0.004)" "formatMoneyDelta(1234.5)" \
  "formatPctDelta(3.5)" "formatPctDelta(0)" "formatPctDelta(-2)" "formatPctDelta(1234.5)" \
  "formatQuantity(2)" "formatQuantity(0.5)" "formatQuantity(1.25)" "formatQuantity(1.333)" "formatQuantity(1234.5)" \
  "formatKm(3.2)" "formatKm(10)" "formatKm(1234.56)" \
  "formatDuration(45)" "formatDuration(60)" "formatDuration(80)" "formatDuration(61.6)" "formatDuration(59.5)" \
  "formatDateTime('2026-11-13T08:30:00')" "formatDateTime('not a date')" \
  "formatFeedDate('2026-01-05')" "formatFeedDate('2024-02-29')" "formatFeedDate('2026-00-10')" \
  "storeLabel({ name: 'Kroger Downtown', chainName: 'Kroger' })" "storeLabel({ name: 'KROGER downtown', chainName: 'Kroger' })" "storeLabel({ name: 'Corner Market', chainName: 'Trader Joes' })"
```

| # | Expression | Expected | What it proves |
|---|---|---|---|
| 1 | `formatMoneyDelta(2.1)` | `"+$2.10"` | a surcharge gets a plus sign |
| 2 | `formatMoneyDelta(0)` | `"$0.00"` | no sign for zero |
| 3 | `formatMoneyDelta(-1)` | `"-$1.00"` | minus before the symbol |
| 4 | `formatMoneyDelta(-0.004)` | `"$0.00"` | rounds to zero: never `"-$0.00"` |
| 5 | `formatMoneyDelta(1234.5)` | `"+$1,234.50"` | thousands separator |
| 6 | `formatPctDelta(3.5)` | `"+3.50%"` | two decimals, plus sign |
| 7 | `formatPctDelta(0)` | `"0.00%"` | no sign for zero |
| 8 | `formatPctDelta(-2)` | `"-2.00%"` | |
| 9 | `formatPctDelta(1234.5)` | `"+1234.50%"` | **no** thousands separator in percentages |
| 10 | `formatQuantity(2)` | `"2"` | no trailing zeros |
| 11 | `formatQuantity(0.5)` | `"0.5"` | |
| 12 | `formatQuantity(1.25)` | `"1.25"` | |
| 13 | `formatQuantity(1.333)` | `"1.33"` | at most two decimals (the shopping-list `formatQuantity` of 7.3.1 keeps three; a different function) |
| 14 | `formatQuantity(1234.5)` | `"1,234.5"` | thousands separator in quantities |
| 15 | `formatKm(3.2)` | `"3.2 km"` | one decimal |
| 16 | `formatKm(10)` | `"10.0 km"` | the decimal is always there |
| 17 | `formatKm(1234.56)` | `"1234.6 km"` | no thousands separator |
| 18 | `formatDuration(45)` | `"45 min"` | below an hour |
| 19 | `formatDuration(60)` | `"1 h"` | whole hours alone |
| 20 | `formatDuration(80)` | `"1 h 20 min"` | |
| 21 | `formatDuration(61.6)` | `"1 h 2 min"` | rounded to 62 **first** |
| 22 | `formatDuration(59.5)` | `"1 h"` | rounds to 60: never `"60 min"` |
| 23 | `formatDateTime('2026-11-13T08:30:00')` | `"Nov 13, 2026, 8:30 AM"` | `en-US`, no offset = local time (the space before `AM` may be a narrow no-break space with other ICU data; here it is a plain space) |
| 24 | `formatDateTime('not a date')` | `"not a date"` | an unreadable value comes back unchanged |
| 25 | `formatFeedDate('2026-01-05')` | `"Jan 5, 2026"` | a calendar date, no leading zero |
| 26 | `formatFeedDate('2024-02-29')` | `"Feb 29, 2024"` | leap day |
| 27 | `formatFeedDate('2026-00-10')` | `"2026-00-10"` | a part equal to 0 comes back unchanged |
| 28 | `storeLabel({ name: 'Kroger Downtown', chainName: 'Kroger' })` | `"Kroger Downtown"` | chain already in the name |
| 29 | `storeLabel({ name: 'KROGER downtown', chainName: 'Kroger' })` | `"KROGER downtown"` | compared ignoring case |
| 30 | `storeLabel({ name: 'Corner Market', chainName: 'Trader Joes' })` | `"Corner Market (Trader Joes)"` | chain appended when missing |

### M42.3 No time-zone shift (feed dates) and local time (timestamps)

This machine runs in UTC, where the feed-date mistake does not show, so run the same calls in two
far-apart zones:

```bash
for tz in Pacific/Pago_Pago Pacific/Kiritimati; do
  echo "TZ=$tz"
  TZ=$tz npx tsx tests/manual/try.ts "formatFeedDate('2026-01-05')" "formatDateTime('2026-11-13T08:30:00')" \
    "formatDateTime('2026-11-13T08:30:00Z')" "new Date('2026-01-05').toDateString()"
done
```

Expected:

| Expression | `Pacific/Pago_Pago` (UTC-11) | `Pacific/Kiritimati` (UTC+14) | What it proves |
|---|---|---|---|
| `formatFeedDate('2026-01-05')` | `"Jan 5, 2026"` | `"Jan 5, 2026"` | a feed date is the same day everywhere (D-228) |
| `formatDateTime('2026-11-13T08:30:00')` | `"Nov 13, 2026, 8:30 AM"` | `"Nov 13, 2026, 8:30 AM"` | without an offset it is local wall-clock time |
| `formatDateTime('2026-11-13T08:30:00Z')` | `"Nov 12, 2026, 9:30 PM"` | `"Nov 13, 2026, 10:30 PM"` | an instant is shown in the local zone (D-229) |
| `new Date('2026-01-05').toDateString()` | `"Sun Jan 04 2026"` | `"Mon Jan 05 2026"` | the trap: the naive parse is the day before west of UTC |

### M42.4 In the browser

Not testable in the browser yet. `format.ts` is used by `ComparisonTable`, `SummaryCards` and
`StoreCard` (stubs until the next steps), the deals page (`NotificationsPanel`, but the page renders
`DealsList`, a stub, as soon as there are deals), the plan page (`RoutePanel`, behind the 7.2 stubs) and
the settings page (`PriceDataSection` shows each sync run's finish time with `formatDateTime`). The
settings page was tried in this iteration: `npm run build`, `npm start`, login as the demo user, `/settings`.
It shows "Something went wrong", and the browser console gives `Error: not implemented (1 arguments)`
from `TripSettingsSection`, which calls `validateTrip` (`src/components/settings/tripValidation.ts`,
TECH_SPEC 7.3.2, a stub) on every render. So the settings page needs 7.3.2 before the sync times can be
seen there.

### M42.5 Deliberate bugs

```bash
bash tests/run-logged.sh comparison-view-mutations node tests/manual/comparison-view-mutations.mjs
```

Expected: every line `caught`, and a last line `<n> caught; survivors: 0; patterns not found or broken:
0`. The script grows with each step: 31 bugs after step 2 (17 in `format.ts`, 14 in `heatColor.ts`);
the current total is in the latest section (M44.6). The `format.ts` bugs include the time-zone shift,
which only the four child-process tests catch (on a UTC machine every other test passes with it).
The files are restored after each bug, and on Ctrl+C.

## M43. Heat colours: `heatColor.ts` (client, iteration 1, step 2)

Spec: TECH_SPEC 7.1.2. File: `src/components/comparison/heatColor.ts`. Tests:
`src/components/comparison/__tests__/heatColor.test.ts` (unit, 33). Used by the price matrix (next
steps) and by the legend above it (`HeatLegend.tsx`). Decisions D-232, D-233.

### M43.1 Automated

```bash
bash tests/run-logged.sh heatColor npx jest src/components/comparison/__tests__/heatColor.test.ts
```

Expected: **1 suite, 33 tests passed**, in about 1 s.

### M43.2 The values

```bash
npx tsx tests/manual/try.ts "heatColor(10, 10, 15)" "heatColor(12.5, 10, 15)" "heatColor(15, 10, 15)" \
  "heatColor(8, 10, 15)" "heatColor(20, 10, 15)" "heatColor(4, 4, 4)" "heatColor(7, 10, 1)" \
  "heatColor(10.000001, 10, 15).rank" "heatColor(34, 0, 100).style.backgroundColor" "heatColor(67, 0, 100).style.backgroundColor" \
  "heatLegendSteps().map(s => s.rank + ' ' + s.style.backgroundColor)" "heatLegendSteps(1).map(s => s.rank)" "heatLegendSteps(0)"
```

| # | Expression | Expected | What it proves |
|---|---|---|---|
| 1 | `heatColor(10, 10, 15)` | `{"style":{"backgroundColor":"#15803d","color":"#ffffff","fontWeight":700},"rank":"lowest"}` | the low: deep green, white, bold; exactly these three properties |
| 2 | `heatColor(12.5, 10, 15)` | `{"style":{"backgroundColor":"hsl(41.909090909090914 85% 74%)","color":"#111827","fontWeight":400},"rank":"middle"}` | half way: hue 55 + (0.5 - 0.34) / 0.33 x (28 - 55) = 41.91 (amber); space-separated `hsl()`, dark normal text |
| 3 | `heatColor(15, 10, 15)` | `{"style":{"backgroundColor":"hsl(0 85% 74%)","color":"#111827","fontWeight":400},"rank":"highest"}` | the high: red pastel |
| 4 | `heatColor(8, 10, 15)` | same as row 1 | below the low counts as the low |
| 5 | `heatColor(20, 10, 15)` | same as row 3 | above the high counts as the high |
| 6 | `heatColor(4, 4, 4)` | same as row 1 | every value equal: all are the lowest |
| 7 | `heatColor(7, 10, 1)` | same as row 1 | high below low is treated as all equal |
| 8 | `heatColor(10.000001, 10, 15).rank` | `"middle"` | only exactly the low is `lowest` |
| 9 | `heatColor(34, 0, 100).style.backgroundColor` | `"hsl(55 85% 74%)"` | the yellow stop is at 0.34 (not a third) |
| 10 | `heatColor(67, 0, 100).style.backgroundColor` | `"hsl(28 85% 74%)"` | the orange stop is at 0.67 |
| 11 | `heatLegendSteps().map(...)` | `["lowest #15803d","middle hsl(76.1764705882353 85% 74%)","middle hsl(41.909090909090914 85% 74%)","middle hsl(21.212121212121215 85% 74%)","highest hsl(0 85% 74%)"]` | the five legend steps: step i is `heatColor(i, 0, 4)` |
| 12 | `heatLegendSteps(1).map(s => s.rank)` | `["lowest"]` | a single step is the all-equal case |
| 13 | `heatLegendSteps(0)` | `[]` | |

The hue is printed with all its decimals (D-232); the spec allows any number.

### M43.3 See the colours

```bash
npx tsx tests/manual/heat-preview.ts
```

Prints `wrote logs/manual/heat-preview.html: open it in a browser`. Open the file. Check, row by row
(each row states its expectation above it):

1. **10, 12.5, 15**: deep green with white bold text, then amber, then light red.
2. **8, 10, 15, 20**: 8 is identical to 10 (green), 20 identical to 15 (red).
3. **4, 4, 4**: three identical deep green cells.
4. **The legend**: green, yellow-green, amber, orange, red; only the first has white bold text.
5. **0 to 100**: the colour moves steadily from green through yellow and orange to red, and the dark
   text is readable on every cell.

Checked in this iteration in headless Chromium 141: all five rows as described; the browser computes
`hsl(41.909... 85% 74%)` as `rgb(245, 211, 132)` and `hsl(0 85% 74%)` as `rgb(245, 132, 132)`.

**Why not in the component tests:** jsdom (the test DOM) drops the space-separated `hsl()` syntax that
the spec requires: setting `style.backgroundColor = 'hsl(41.909 85% 74%)'` leaves it empty (checked in
this iteration; the comma form is also misread, as a grey). So component tests can check the lowest style
(a hex colour) and the text colour and weight of the others, but never a pastel background. The exact
string is checked by the unit tests (M43.1), the rendering here (D-233).

### M43.4 In the browser

The legend (`HeatLegend.tsx`) and the matrix are on `/compare`, which still stops on the stubs of the
next steps (`SummaryCards`, `ComparisonTable`). To be checked there once they exist.

### M43.5 Deliberate bugs

Part of the run in M42.5: the 14 `heatColor.ts` bugs (stops at thirds, no clamping, clamping below
only, an all-equal row ranked highest, tolerances on lowest and highest, comma or `deg` syntax, a string
font weight, an extra or shared lowest style, a reversed scale, the legend spread over `count`, a
legend for `count` 0) are all `caught`.

## M44. CSV export: `exportCsv.ts` (client, iteration 1, step 3)

Spec: TECH_SPEC 7.1.3. File: `src/components/comparison/exportCsv.ts`. Tests:
`src/components/comparison/__tests__/exportCsv.test.ts` (unit, 44: `buildComparisonCsv`, `csvFilename`)
and `downloadCsv.test.tsx` (web, 9: `downloadCsv` in jsdom, with `URL.createObjectURL` and
`revokeObjectURL` stubbed). Test data: `__tests__/comparisonData.ts`. Decisions D-234 to D-238.

**Since step 4 (D-234, the product owner's decision):** amounts are rounded the way the page rounds
before they are written (`roundTo(value, 2).toFixed(2)`), so an unrounded figure on half a cent is
the same in the file and on the page (an average of 13.575 is `13.58` in both; before, the file had
`13.57`) and a tiny negative is `0.00`, never `-0.00`. The examples below have no half cents, so
their output is unchanged; `exportCsv.test.ts` now has 46 tests (two for D-234).

### M44.1 Automated

```bash
bash tests/run-logged.sh exportCsv npx jest src/components/comparison/__tests__/exportCsv.test.ts \
  src/components/comparison/__tests__/downloadCsv.test.tsx
```

Expected: **2 suites, 55 tests passed** (46 unit, 9 web; 44 and 53 before step 4), a few seconds, and **no `console.error`** in the
output (jsdom's "Not implemented: navigation" is prevented, D-237).

`npm run typecheck` does not look at the component tests (`tsconfig.app.json` excludes `__tests__`, and
ts-jest runs without type checks), so check the iteration's test files with the Jest settings (D-238):

```bash
npx tsc --noEmit --strict --noUnusedLocals --noUnusedParameters --jsx react-jsx --esModuleInterop \
  --isolatedModules --skipLibCheck --module commonjs --moduleResolution node --target es2022 \
  --lib es2023,dom,dom.iterable --types node,jest \
  src/components/comparison/__tests__/*.ts src/components/comparison/__tests__/*.tsx tests/setup-web.ts
```

Expected: exit 0, no output. (Checked that it does catch an error: a `csvFilename(42)` added to a test
gives `TS2345` and exit 2.)

### M44.2 The text, on the test data

```bash
npx tsx tests/manual/export-csv.ts --sample
```

The test data has a store whose name holds a comma (`Smith, Jones & Co`, chain Harbor Foods), an item
label with double quotes (`Milk "organic"`), a store that does not sell eggs (FreshMart Downtown) and
an item that matched no product (`Pasta sauce`, quantity 1.5). Expected output, exactly (`␍␊` marks
each CRLF record separator):

```
list "Weekly shop"  ->  file name weekly-shop-comparison.csv
3 store column(s), 4 item record(s); 557 characters
ends with CRLF: no; bare CR or LF outside CRLF: none

  1 Item,Quantity,"Smith, Jones & Co (Harbor Foods)",FreshMart Downtown (FreshMart),Corner Market (Trader Joes),Average,High,Low,Savings,Savings %␍␊
  2 "Milk ""organic""",2,6.40,5.98,7.50,6.63,7.50,5.98,0.65,9.76␍␊
  3 Eggs,1,4.50,,4.80,4.65,4.80,4.50,0.15,3.23␍␊
  4 Bread,1,2.00,2.00,2.00,2.00,2.00,2.00,0.00,0.00␍␊
  5 Pasta sauce,1.5,,,,,,,0.00,0.00␍␊
  6 Total cost,,12.90,7.98,14.30,13.60,14.30,12.48,1.12,8.24␍␊
  7 Missing items,,0,1,0␍␊
  8 vs optimal ($),,0.42,-4.50,1.82␍␊
  9 vs optimal (%),,3.37,-36.06,14.58␍␊
 10 vs cheapest store ($),,0.00,0.00,1.40␍␊
 11 vs cheapest store (%),,0.00,0.00,10.85   (no line ending: last record)

round trip (RFC 4180 parser): 11 records; fields per record: 10 10 10 10 10 10 5 5 5 5 5
expected: header, items and Total cost 10 fields; the other five footer records 5
wrote logs/manual/weekly-shop-comparison.csv (560 bytes; first bytes EF BB BF: the BOM)
```

What to check in it:

| Record | Look at | Why |
|---|---|---|
| 1 | `"Smith, Jones & Co (Harbor Foods)"` is quoted; `FreshMart Downtown (FreshMart)` is not | a comma forces quotes; the title always carries the chain, even when the name contains it (unlike the page's store label) |
| 2 | `"Milk ""organic"""` | a quote forces quotes, and inner quotes are doubled |
| 2 | `2` | quantity as written, not `2.00` |
| 3 | `4.50,,4.80`: nothing between the commas | FreshMart does not sell eggs: an empty field |
| 5 | `Pasta sauce,1.5,,,,,,,0.00,0.00` | priced nowhere: empty store, average, high and low fields; savings always written |
| 6 | 10 fields, the summary on the right | `Total cost` has S + 7 fields |
| 7-11 | 5 fields, no trailing commas | the other footer records have S + 2 fields |
| 8-9 | `-4.50`, `-36.06` | negatives keep their sign; FreshMart lacks eggs, so its partial total is below the optimum (D-27) |
| 10-11 | FreshMart `0.00` | an incomplete store is not compared with the cheapest (D-14) |
| 11 | no line ending | no trailing newline |
| last line | `EF BB BF` | the file written by the tool starts with the BOM, as the download does |

### M44.3 The text, on a real comparison (the golden list)

Postgres running with the demo data (`npm run db:reset`), then:

```bash
export DATABASE_URL=postgres://postgres@localhost:5432/grocerysave
PRICE_SYNC_INTERVAL_MINUTES=0 npm start &      # wait for the start line
B=http://localhost:3001/api
T=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"demo@grocerysave.test","password":"'"$DEMO_PASSWORD"'"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
L=$(curl -s -H "Authorization: Bearer $T" $B/lists | node -pe 'JSON.parse(require("fs").readFileSync(0)).find(l => l.name === "Weekly basics").id')
curl -s -H "Authorization: Bearer $T" $B/lists/$L/comparison | npx tsx tests/manual/export-csv.ts -
kill %1
```

Expected (checked in this iteration): `list "Weekly basics"  ->  file name weekly-basics-comparison.csv`,
`8 store column(s), 16 item record(s)`, 23 records with `15` fields for the first 18 and `10` for the
last five, and this footer (the store columns are in the API's order, by chain name, D-168; the numbers
are the spreadsheet's, `tests/fixtures/spreadsheet.ts`):

```
 18 Total cost,,150.23,142.02,146.92,135.51,141.67,154.51,134.61,147.27,144.09,182.79,115.56,28.53,19.80␍␊
 19 Missing items,,0,0,0,0,0,0,0,0␍␊
 20 vs optimal ($),,34.67,26.46,31.36,19.95,26.11,38.95,19.05,31.71␍␊
 21 vs optimal (%),,30.00,22.90,27.14,17.26,22.59,33.71,16.48,27.44␍␊
 22 vs cheapest store ($),,15.62,7.41,12.31,0.90,7.06,19.90,0.00,12.66␍␊
 23 vs cheapest store (%),,11.60,5.50,9.14,0.67,5.24,14.78,0.00,9.40   (no line ending: last record)
```

Open `logs/manual/weekly-basics-comparison.csv` in a spreadsheet: 8 store columns, Sunrise Market at
134.61 with `0.00` against the cheapest store.

### M44.4 The download, in a browser

jsdom can only simulate a download (no `URL.createObjectURL`, no file), so the real `downloadCsv` is
checked on a page:

```bash
npx tsx tests/manual/csv-download-page.ts
```

It prints `wrote logs/manual/csv-download.html: open it in a browser and press "Download the CSV"`.
Open the file in a browser and press **Download the CSV**. The page uses the test data of M44.2 for the
list "Café & Bar!" with the Bread row relabelled `Crème fraîche`. Check:

1. The browser saves **`caf-bar-comparison.csv`**.
2. The page then says **`anchors left in the page: 0`**.
3. `xxd caf-bar-comparison.csv | head -1` (in the download folder) prints
   `00000000: efbb bf49 7465 6d2c 5175 616e 7469 7479  ...Item,Quantity`: the BOM `ef bb bf`, then
   `Item,` (xxd groups bytes in pairs).
4. Opened in a spreadsheet: the first store column title **`Smith, Jones & Co (Harbor Foods)`** is in one
   cell; the first item reads **`Milk "organic"`**; **`Crème fraîche`** shows its accents (not
   `CrÃ¨me`); the Eggs row has an **empty** cell under FreshMart Downtown.

Checked in this iteration in headless Chromium 141: the download completed although the URL is revoked
right after the click (D-235), suggested name `caf-bar-comparison.csv`, 570 bytes starting
`ef bb bf 49 74 65`, the content equal to the page's preview, `anchors left in the page: 0`, no page
error. The file opened with LibreOffice's default CSV import (`soffice --headless --convert-to html`)
gave 10 cells per row, `Smith, Jones & Co (Harbor Foods)` in one cell, `Milk "organic"`, `Crème
fraîche`, and an empty Eggs cell under FreshMart.

The button on the real page (`/compare`, "Export CSV") is checked once `SummaryCards` and
`ComparisonTable` exist (the page stops on them until then).

### M44.5 File names

```bash
npx tsx tests/manual/try.ts "csvFilename('Weekly shop')" "csvFilename(' ')" "csvFilename('Café & Bar!')" \
  "csvFilename('Costco RUN 2026')" "csvFilename('日本語')"
```

| Expression | Expected | Why |
|---|---|---|
| `csvFilename('Weekly shop')` | `"weekly-shop-comparison.csv"` | lower case, a space becomes `-` |
| `csvFilename(' ')` | `"list-comparison.csv"` | nothing left: `list` |
| `csvFilename('Café & Bar!')` | `"caf-bar-comparison.csv"` | `é` is not `a-z`: with ` & ` it forms one run, one `-`; the trailing `!` is stripped |
| `csvFilename('Costco RUN 2026')` | `"costco-run-2026-comparison.csv"` | digits kept |
| `csvFilename('日本語')` | `"list-comparison.csv"` | no ASCII letter or digit at all |

### M44.6 Deliberate bugs

```bash
bash tests/run-logged.sh comparison-view-mutations node tests/manual/comparison-view-mutations.mjs
```

Expected after step 3: every line `caught`, last line `62 caught; survivors: 0; patterns not found or
broken: 0`, in about 10 minutes (the script has grown since; the current total is in M45.6): the 31 bugs of M42.5 and M43.5, plus 31 in `exportCsv.ts`. 23 are in the text and
file name (trailing CRLF, LF only, no quoting for a comma or a lone CR, quotes not doubled, every field
quoted, titles like the store label or empty for an unknown store, columns in `data.stores` order, a
two-decimal quantity, `0.00` for missing values, thousands separators, a `%` sign, savings left empty,
padded footer records, `Missing items` as 0 or 1, `0.00` for a store without a total, the money delta
in the `%` record, upper case, accents, dashes kept at the ends, one dash per character, no `list`
fallback). 7 are in the download, checked by the web test (no BOM, a byte-swapped BOM, `text/plain`,
the anchor not attached or left behind, the URL revoked before the click or never, no `download`
attribute). With `--only unit` or `--only web`, one project's bugs only.

In this iteration the first run had one survivor, `Missing items written as 0 or 1`: no test had a store
missing two items. The test `Missing items is the number of missing items: a store missing two writes 2`
was added, and the second run caught all 62.

## M45. Summary cards and store card (client, iteration 1, step 4)

Spec: TECH_SPEC 7.1.4 (`SummaryCards`) and 7.1.5 (`StoreCard`). Files:
`src/components/comparison/SummaryCards.tsx`, `StoreCard.tsx`. Tests:
`src/components/comparison/__tests__/SummaryCards.test.tsx` (web, 16) and `StoreCard.test.tsx` (web, 17),
which find everything by role and text (a region named `Summary`; each card a group named by its title,
D-239; each store card an article named by its heading, with its comparisons as `term` / `definition`,
D-240). Also in this step: the CSV export rounds like the screen (D-234, M44). Decisions D-239 to D-241.

### M45.1 Automated

```bash
bash tests/run-logged.sh cards npx jest src/components/comparison/__tests__/SummaryCards.test.tsx \
  src/components/comparison/__tests__/StoreCard.test.tsx
```

Expected: **2 suites, 36 tests passed** (19 + 17; `SummaryCards` had 16 before the D-241 tests of step 5), no
`console.error` in the output. Then the type
check of the test files, the command of M44.1 (its globs include the new files): exit 0, no output.

### M45.2 What the summary tests show

Two comparisons built with the real `compareBasket` (`__tests__/comparisonData.ts`):

| Card | **A store is cheapest** (A 12.90 complete; B 7.98 misses eggs; C 14.30) | **No store sells every item** (A only milk 3.00, B only eggs 4.00) |
|---|---|---|
| Cheapest single store | `$12.90` / `Smith, Jones & Co (Harbor Foods)` | `None` / `No single store sells every item on this list.` |
| Best possible split | `$12.48` / `Every item bought at its lowest price.` | `$7.00` / same |
| Potential savings | `$1.12` / `8.24% below the average store ($13.60).` | `—` / `No store sells every item, so there is no average to compare with.` (D-241, since step 5; before: `-$3.50` / `-100.00% below the average store ($3.50).`) |
| Stores compared | `3` / `After your store preferences.` | `2` / same |

Also covered: B's lower total is never shown as the cheapest (it misses an item); a cheapest store
whose name contains its chain is shown by its name alone (`FreshMart Downtown`); the value comes from
`storeTotals` and the detail from `data.stores`, each with its own fallback; "Stores compared" counts
`result.storeIds`, not `data.stores`; no stores at all; thousands separators (`$1,234.50`); the golden
dataset (`$134.61` / `Sunrise Market Downtown`, `$115.56`, `$28.53` / `19.80% below the average store
($144.09).`, `8`); no headings; every icon `aria-hidden`.

### M45.3 What the store card tests show

| Case | Expected |
|---|---|
| The cheapest store (`isCheapest`) | the text `Cheapest`, its icon hidden; absent when `isCheapest` is false, whatever the total (the badge follows the prop only) |
| Name and chain | level-3 heading `Corner Market` (the plain name, not `Corner Market (Trader Joes)`), `Trader Joes` next to it; `FreshMart Downtown` also shows `FreshMart` |
| Deltas, in order | terms `vs optimal`, `vs cheapest store`; values `+$1.82 (+14.58%)` and `+$1.40 (+10.85%)` (C); `-$4.50 (-36.06%)` and `$0.00 (0.00%)` (B, incomplete, D-14); `+$1.52 (+14.50%)`, `-$4.50 (-42.94%)`, `+$1,234.50 (+1234.50%)` |
| One missing item | `Missing 1 item: Eggs` |
| Several missing items | `Missing 3 items: Milk, Eggs, Bread` (B sells only tea) |
| Count from the labels | labels `Milk`, `Eggs` with three `missingKeys`: `Missing 2 items: Milk, Eggs` |
| Complete store | no `Missing` text, even when labels are passed |

### M45.4 See them

```bash
npm run build                                   # the preview uses the built Tailwind CSS
npx tsx tests/manual/comparison-preview.ts
```

It prints `wrote logs/manual/comparison-preview.html (styles from dist/assets/index-....css): open it
in a browser`. Open the file; each scenario states what to expect above it:

1. **A store is cheapest**: on a wide window four summary cards side by side (two per row on a tablet
   width, one per row on a phone); `$12.90` / `Smith, Jones & Co (Harbor Foods)`, `$12.48`, `$1.12` /
   `8.24% below the average store ($13.60).`, `3`. Below, three store cards: only **Smith, Jones & Co**
   has the green `Cheapest` badge and a green outline; **FreshMart Downtown** has an amber note
   `Missing 1 item: Eggs`.
2. **No store sells every item**: `None` and the explanation; `Potential savings` shows `—` and `No
   store sells every item, so there is no average to compare with.` (D-241, since step 5); no badge; each
   store card has a `Missing 1 item` note.
3. **Several missing items**: `Missing 3 items: Milk, Eggs, Bread`.

Narrow the window to a phone width: the cards stack one per row and stay readable.

Checked in this iteration in headless Chromium 141 at 1280 px and 390 px wide: as described above, 2
`Summary` regions and 7 articles on the page, no page or console error.

### M45.5 On the real page

Since step 5 the page renders: see M46.5. The store cards appear there only on narrow screens
(`md:hidden`, the region "Totals by store"; checked at 390 px, M46.5 step 5).

### M45.6 Deliberate bugs

```bash
bash tests/run-logged.sh comparison-view-mutations node tests/manual/comparison-view-mutations.mjs
```

Expected after step 4: every line `caught`, last line `86 caught; survivors: 0; patterns not found or
broken: 0`, in about 13 minutes (the script has grown since; the current total is in M46.6). New in step 4 (24, all web): for `SummaryCards`, the region misnamed; the cheapest
value taken as the lowest total (incomplete stores included); the detail without the chain; `$0.00`
instead of `None`; no explanation; the high total as the best split; the optimal total quoted as the
average; `data.stores` counted; icons not hidden; titles as headings; cards not named. For
`StoreCard`: the chain appended to the heading; the chain hidden when the name contains it; the badge
from the total instead of `isCheapest`; the badge icon not hidden; the total unformatted; deltas
without a plus sign; the wrong percentage for vs optimal; the count from `missingKeys`; always
`items`; the note shown whenever labels are passed; labels without commas; the article not named.
Plus one for D-234 in `exportCsv.ts` (amounts with `toFixed` alone). Before the full run, a dry run
checks only that every pattern is found and every mutant parses:
`node tests/manual/comparison-view-mutations.mjs --unit-cmd true --web-cmd true` ended with
`0 caught; survivors: 86; patterns not found or broken: 0` after step 4.

## M46. The price matrix: `ComparisonTable.tsx`, what it shows (client, iteration 1, step 5)

Spec: TECH_SPEC 7.1.6. File: `src/components/comparison/ComparisonTable.tsx`. Tests:
`src/components/comparison/__tests__/ComparisonTable.test.tsx` (web, 33), by role, name and text. This
step is what the table **shows**; the price history buttons are rendered (name, `aria-expanded`) but do
nothing when clicked until the next step (D-243). Also in this step: the summary card's dash when no
store is complete (D-241, M45). Decisions D-241 to D-244.

### M46.1 Automated

```bash
bash tests/run-logged.sh table npx jest src/components/comparison/__tests__/ComparisonTable.test.tsx \
  src/components/comparison/__tests__/SummaryCards.test.tsx
```

Expected: **2 suites, 52 tests passed** (33 + 19), no `console.error`. Then the test-file type check of
M44.1: exit 0, no output.

### M46.2 What the tests show, on three stores and four items

The data (`__tests__/comparisonData.ts`): stores **Smith, Jones & Co** (Harbor Foods), **FreshMart
Downtown** (FreshMart), **Corner Market** (Trader Joes); items `Milk "organic"` x2, `Eggs` (FreshMart does
not sell them), `Bread` (2.00 everywhere), `Pasta sauce` x1.5 (no product match). Text as the tests read
it (the screen-reader-only parts included; `—` is hidden from screen readers):

| Row | Smith, Jones & Co | FreshMart Downtown | Corner Market | Average | High | Low | Savings | % |
|---|---|---|---|---|---|---|---|---|
| *header* | `Smith, Jones & Co` `Harbor Foods` `Cheapest` | `FreshMart Downtown` `FreshMart` | `Corner Market` `Trader Joes` | | | | | |
| `Milk "organic"×2` | `$6.40` | `$5.98 (lowest price)` | `$7.50 (highest price)` | `$6.63` | `$7.50` | `$5.98` | `$0.65` | `9.76%` |
| `Eggs` | `$4.50 (lowest price)` | `—` `not sold here` | `$4.80 (highest price)` | `$4.65` | `$4.80` | `$4.50` | `$0.15` | `3.23%` |
| `Bread` | `$2.00 (lowest price)` | `$2.00 (lowest price)` | `$2.00 (lowest price)` | `$2.00` | `$2.00` | `$2.00` | `$0.00` | `0.00%` |
| `Pasta sauce×1.5` `no product match` | `—` `not sold here` | `—` `not sold here` | `—` `not sold here` | `—` | `—` | `—` | `—` | `—` |
| `Total cost` | `$12.90 (lowest price)` | `$7.98` `missing 1` `: Eggs` | `$14.30 (highest price)` | `$13.60` | `$14.30` | `$12.48` | `$1.12` | `8.24%` |
| `vs optimal` | `+$0.42` `+3.37%` | `-$4.50` `-36.06%` | `+$1.82` `+14.58%` | *(one empty cell over the five)* | | | | |
| `vs cheapest store` | `$0.00` `0.00%` | `$0.00` `0.00%` | `+$1.40` `+10.85%` | *(one empty cell)* | | | | |

Points to notice:
- Matched items are buttons named `Price history for <label>`; `Pasta sauce` is plain text. With
  `selectedKey` = Eggs, only its button has `aria-expanded="true"`.
- `$7.98` is the lowest total of all but FreshMart misses eggs: not coloured, no rank, `missing 1`
  instead (the labels `: Eggs` are for screen readers). Total cost is coloured among the complete
  stores only, so `$12.90` is the lowest and `$14.30` the highest.
- The five right-hand cells of `Total cost` are the summary: the average of the complete stores
  (`$13.60`), the sum of the row highs (`$14.30`), the optimal split under **Low** (`$12.48`), the
  savings (`$1.12`) and its percentage (`8.24%`).
- FreshMart is `$0.00` against the cheapest store: incomplete stores are not compared with it (D-14).

Also covered: quantities `×0.5`, `×1,234.5`, `×0.33` (none for 1); a store missing from `data.stores`
headed by its id; columns in `storeIds` order; no `Cheapest` when there is no cheapest store; a line
total absent from `lineTotals`; an item matched but sold nowhere (a button, then dashes); several
missing items in `missingKeys` order, an unknown key shown as itself (`missing 3: Eggs, ghost, Bread`);
a store with no total (`not sold here` in Total cost, a lone `—` below); one complete store (lowest);
no complete store (no coloured total); no items (header and footer only); no stores (no store
columns); the golden dataset (16 rows, `$134.61 (lowest price)` at Sunrise Market, `$154.51 (highest
price)` at Harvest Foods, `$144.09 $182.79 $115.56 $28.53 19.80%`); the focusable `Price matrix` region.

### M46.3 With no complete store (D-241, D-244)

In the same tests and on the preview page (scenario 2): the summary card shows `—` and `No store sells
every item, so there is no average to compare with.`, while the matrix footer still shows the figures of
the stores that exist, `$3.50 $7.00 $7.00 -$3.50 -100.00%`, with no coloured total (D-244: decided at the
end of the iteration to keep them; pinned by a test since then).

### M46.4 See it

```bash
npm run build
npx tsx tests/manual/comparison-preview.ts
```

Open `logs/manual/comparison-preview.html` and check each scenario's matrix against its "Expect" line:

1. **A store is cheapest**: the legend, then the matrix as in M46.2, in colour: `$5.98` deep green with
   white bold text, `$7.50` light red, `$6.40` yellow-green; a grey dash under FreshMart for Eggs; Bread
   all deep green; the Eggs row header lightly highlighted (the selected row); `$7.98` on amber with
   `missing 1`; in the comparison rows the money above the percentage.
2. **No store sells every item**: no coloured total, both say `missing 1`; footer as in M46.3.
4. **The golden basket**: the matrix is wider than the window. Click inside it (or press Tab until its
   frame shows a focus ring) and press the right arrow key: it scrolls sideways; the **Item** column
   and the header row stay in place. Labels fit on one or two lines (minimum column widths, D-242).

Checked in this iteration in headless Chromium 141 at 1280 px: 3 matrices, no page error; the golden
matrix is 1616 px wide in a 1246 px frame; after focusing it, 30 presses of the right arrow scrolled it
370 px while the Item header stayed at the same x. A first look showed item labels squeezed onto three
lines; minimum widths were added to the Item and store columns, and the second look was as described.

### M46.5 The real page

The comparison page now renders (the price history panel does not open yet, D-243):

```bash
export DATABASE_URL=postgres://postgres@localhost:5432/grocerysave
npm run build && PRICE_SYNC_INTERVAL_MINUTES=0 npm start
```

Open <http://localhost:3001>, sign in as `demo@grocerysave.test` / `$DEMO_PASSWORD`, go to **Compare** and pick
**Weekly basics (16 items)**. Expected:

1. Summary: `$134.61` / `Sunrise Market Harbor View`, `$115.56`, `$28.53` / `19.80% below the average
   store ($144.09).`, `8`.
2. The legend, then the matrix with 8 stores in chain-name order (Budget Basket ... ValuGrocer), every
   row with one or more deep green prices; `Cheapest` under Sunrise Market Harbor View.
3. Scrolled to the right end of the Total cost row: `$134.61` deep green (Sunrise), `$154.51` light red
   (Harvest Foods), then `$144.09 $182.79 $115.56 $28.53 19.80%`.
4. **Export CSV** downloads `weekly-basics-comparison.csv` (the file of M44.3).
5. Narrow the window below 768 px: the store cards ("Totals by store") appear under the matrix.

Checked in this iteration in headless Chromium 141: at 1440 px as in 1 to 4, with no page or console
error, the download starting with `ef bb bf` and holding 23 records; at 390 px (5) the "Totals by store"
region showed 8 store cards, Sunrise Market Harbor View's reading `Cheapest`, `$134.61`, `+$19.05
(+16.48%)`, `$0.00 (0.00%)`; at 1280 px the region is hidden.

### M46.6 Deliberate bugs

```bash
bash tests/run-logged.sh comparison-view-mutations node tests/manual/comparison-view-mutations.mjs
```

Expected after step 5: every line `caught`, last line `118 caught; survivors: 0; patterns not found or
broken: 0`, in about 20 minutes (the script has grown since; the current total is in M47.5; a dry run, `--unit-cmd true --web-cmd true`, ends `0 caught; survivors: 118; ...: 0`).
New in step 5 (32, all web): two for D-241 (the dash decided by the sign; never shown) and 30 for the
matrix: caption; store header without the chain, with an empty name for an unknown store, in
`data.stores` order; `Cheapest` on the first store; the quantity shown for 1, or unformatted; no `no
product match`; a button for an unmatched item; the button misnamed; `aria-expanded` always false; the
dash not hidden; no `not sold here`; an absent line total not treated as unavailable; rank text without
its space, or given to middle prices; no heat colour, or measured from the average; High and Low
swapped; `$0.00` savings for an item priced nowhere; totals coloured with incomplete stores, or an
incomplete store coloured; missing labels not given to screen readers; an unknown key left out; the
average under Low; deltas without `+`; money and percentage in one element; the vs-optimal figures in
the vs-cheapest row; the last cell not spanning; the region not focusable.

## M47. The price matrix: behaviour and accessibility (client, iteration 1, step 6)

Spec: TECH_SPEC 7.1.6. File: `src/components/comparison/ComparisonTable.tsx`. Tests:
`src/components/comparison/__tests__/ComparisonTable.test.tsx` (web, 51; 18 new in this step). Clicking
a matched item, or pressing Enter or Space on it, calls `onSelectRow` with that row; the page then opens
its price history, or closes it when the row was already open. The marked row is shown by more than
colour (D-245), and so is each price's rank (D-246).

### M47.1 Automated

```bash
bash tests/run-logged.sh table npx jest src/components/comparison/__tests__/ComparisonTable.test.tsx
```

Expected: **1 suite, 51 tests passed**, no `console.error`. Then the test-file type check of M44.1: exit
0, no output. What the 18 new tests do, on the data of M46.2 (items `Milk "organic"`, `Eggs`, `Bread`,
`Pasta sauce`, which has no product match):

| Test | Action | Expected |
|---|---|---|
| mouse | click `Price history for Eggs`, then `Price history for Milk "organic"` | `onSelectRow` called once per click, with the very row objects of `data.result.rows` (the same reference) |
| mouse | click the label text inside the button | the same as clicking the button |
| mouse | click a price, the `×2`, the `Pasta sauce` label, a total | no call |
| marked row | with the page's toggle: click Eggs, Milk, Milk | `aria-expanded` of the three buttons: `false false false` -> `false true false` -> `true false false` -> `false false false` |
| parent | `selectedKey` changed by the parent (Bread, the unmatched Pasta sauce, null) | the marks follow; the table keeps no selection |
| keyboard | Tab, Tab, Tab, Tab, Tab | the `Price matrix` region (to scroll it), then Milk, Eggs, Bread, then out of the table: Pasta sauce is skipped |
| keyboard | Tab to Milk, Enter | one call, with Milk's row |
| keyboard | Tab to Eggs, Space | one call, with Eggs' row |
| keyboard | with the page's toggle: Enter on Milk, Tab, Space on Eggs, Enter on Eggs | marks `true false false` -> `false true false` -> `false false false`; focus stays on the button |
| keyboard | `a`, down arrow, Escape | no call |
| colour | every store cell of every item row and the Total cost row, mixed data and golden dataset | every deep green cell is bold, white and named `$… (lowest price)`; every cell named `(lowest price)` is deep green |
| colour | Milk | `$5.98 (lowest price)` bold; `$7.50 (highest price)` and `$6.40` not bold; `$6.40` has no rank text |
| colour | Total cost | `$12.90 (lowest price)` bold; `$14.30 (highest price)` |
| words | Eggs at FreshMart | named `not sold here` |
| no button | Pasta sauce | no button in its row, none named `Pasta sauce`, not reached by Tab |
| names | the three buttons | `aria-label` contains the visible label; unchanged when selected (the state is `aria-expanded`) |
| chevron | every button's icon | `aria-hidden="true"` |

### M47.2 With the mouse, on the real page

```bash
export DATABASE_URL=postgres://postgres@localhost:5432/grocerysave
npm run build && PRICE_SYNC_INTERVAL_MINUTES=0 npm start
```

Open <http://localhost:3001>, sign in as `demo@grocerysave.test` / `$DEMO_PASSWORD`, **Compare**, list **Weekly
basics (16 items)**. Then:

1. Click **Milk** in the Item column. A panel **Weekly prices: Whole Milk 1 gal** opens below the matrix
   with a chart, one line per store. In the matrix, Milk's chevron points down and its row header has a
   green bar on its left; every other item's chevron points right.
2. Click **Milk** again: the panel closes and the mark goes away.
3. Click **Eggs**, then **Butter**: the panel switches to **Large Eggs dozen**, then **Butter 1 lb**; only
   the last one clicked is marked.
4. Click a price cell, a total, or the column headers: nothing opens.

Checked in this iteration in headless Chromium 141, all four steps: (1) panel heading `Weekly prices: Whole
Milk 1 gal`, one chart `canvas`, marks `T...............`; (2) no panel, marks all `.`; (3) `Weekly prices:
Butter 1 lb`, marks `.......T........`; (4) after closing it, clicks on a price, on `Total cost` and on
the `Average` header opened nothing; no page or console error.

### M47.3 With the keyboard, on the real page

On the same page, without the mouse:

1. Press **Tab** until the focus ring is on the matrix frame, then once more: the focus ring is on
   **Milk** (a visible ring around the label).
2. Press **Tab** again: the focus moves to **Olive oil**, then **Chicken breast**, and so on down the Item
   column.
3. On **Eggs** press **Enter**: the panel **Weekly prices: Large Eggs dozen** opens and Eggs is marked;
   the focus stays on Eggs.
4. Press **Shift+Tab** (Cheddar cheese) and **Space**: the panel switches to **Cheddar Cheese 1 lb**, the
   mark moves to Cheddar cheese, the focus stays there.
5. Press **Space** again: the panel closes.

Checked in this iteration in headless Chromium 141: from the list picker, Tab went to the "Ignore my store
preferences" checkbox, the `Price matrix` frame, then `Price history for Milk`, `... Olive oil`, `...
Chicken breast`, `... Ground beef`; from Chicken breast, three Tabs reached `Price history for Eggs`;
Enter opened `Weekly prices: Large Eggs dozen` (marks `.....T..........`); Shift+Tab and
Space opened `Weekly prices: Cheddar Cheese 1 lb` (marks `....T...........`) with the focus on `Price
history for Cheddar cheese`; Space again closed the panel (marks all `.`), the focus still on Cheddar
cheese; no error. Screenshot: the marked row shows the down chevron, the green bar
and the focus ring; the others a right chevron.

### M47.4 Accessible names (Chromium's accessibility tree)

Build the preview of M46.4 (`npm run build`, `npx tsx tests/manual/comparison-preview.ts`) and open
`logs/manual/comparison-preview.html` in Chrome; open DevTools, **Elements**, the **Accessibility** pane,
and select elements of the first matrix (or use a screen reader). In this iteration the tree was read with
Playwright's `ariaSnapshot()` on that page (Eggs is the selected row there):

| Element | Role | Accessible name |
|---|---|---|
| the scroll frame | region | `Price matrix` |
| the table | table | `Line totals per store for each list item, with the lowest price of each row highlighted.` |
| first column header | columnheader | `Item` |
| store headers | columnheader | `Smith, Jones & Co Harbor Foods Cheapest`, `FreshMart Downtown FreshMart`, `Corner Market Trader Joes` |
| summary headers | columnheader | `Average`, `High`, `Low`, `Savings`, `%` |
| item buttons | button | `Price history for Milk "organic"`, `Price history for Eggs` (**expanded**), `Price history for Bread` |
| row headers | rowheader | `Price history for Milk "organic" ×2`, `Price history for Eggs`, `Price history for Bread` (named after their button, D-246), `Pasta sauce×1.5 no product match` |
| Milk's prices | cell | `$6.40`, `$5.98 (lowest price)`, `$7.50 (highest price)` |
| Eggs at FreshMart | cell | `not sold here` |
| Bread's prices | cell | `$2.00 (lowest price)` three times |
| Pasta sauce's summary | cell | `—` five times |
| footer row headers | rowheader | `Total cost`, `vs optimal`, `vs cheapest store` |
| Total cost | cell | `$12.90 (lowest price)`, `$7.98 missing 1 : Eggs`, `$14.30 (highest price)`, then `$13.60`, `$14.30`, `$12.48`, `$1.12`, `8.24%` |
| vs optimal | cell | `+$0.42 +3.37%`, `-$4.50 -36.06%`, `+$1.82 +14.58%`, then one empty cell |
| vs cheapest store | cell | `$0.00 0.00%`, `$0.00 0.00%`, `+$1.40 +10.85%`, then one empty cell |

What to notice: there is no button in the Pasta sauce row; the rank is in words for the lowest and
highest prices; the unavailable cells say `not sold here` (the dash is hidden); the selected button is
`expanded`. The notes of D-246 (row header names, the space before the colon, the lone dashes) are
observations, not failures.

### M47.5 Deliberate bugs

```bash
bash tests/run-logged.sh comparison-view-mutations node tests/manual/comparison-view-mutations.mjs
```

Expected after step 6: every line `caught`, last line `131 caught; survivors: 0; patterns not found or
broken: 0`, in about 25 minutes (one more since, for D-244; the current total is in M48.4) (dry run, `--unit-cmd true --web-cmd true`: `0 caught; survivors: 131; ...: 0`). New in
step 6 (13, all web): clicking does nothing; `onSelectRow` given a copy, always the first row, or called
twice; Enter and Space blocked; buttons out of the tab order; the name changing with the state; a
selection kept inside the table; no rank text for the lowest or the highest; the lowest not bold; the
rank text hidden from screen readers; the chevron not hidden.

## M48. End of client iteration 1: final run and the real page

The product owner's last decision of the iteration, D-244 (the matrix footer keeps the figures of the stores
that exist when no store is complete), is pinned by one more test (`ComparisonTable.test.tsx`, now 52)
and one more deliberate bug. Then the whole iteration was checked once more.

### M48.1 The tests of the iteration

```bash
bash tests/run-logged.sh final-helpers npx jest src/components/comparison/__tests__/format.test.ts \
  src/components/comparison/__tests__/heatColor.test.ts src/components/comparison/__tests__/exportCsv.test.ts
bash tests/run-logged.sh final-components npx jest src/components/comparison/__tests__/downloadCsv.test.tsx \
  src/components/comparison/__tests__/SummaryCards.test.tsx src/components/comparison/__tests__/StoreCard.test.tsx \
  src/components/comparison/__tests__/ComparisonTable.test.tsx
```

Expected, as in this iteration (`logs/tests/20261202T194729Z-final-helpers.log`, `...194742Z-final-components.log`):

```
PASS unit src/components/comparison/__tests__/exportCsv.test.ts
PASS unit src/components/comparison/__tests__/heatColor.test.ts
PASS unit src/components/comparison/__tests__/format.test.ts
Test Suites: 3 passed, 3 total
Tests:       150 passed, 150 total
```

```
PASS web src/components/comparison/__tests__/SummaryCards.test.tsx
PASS web src/components/comparison/__tests__/StoreCard.test.tsx
PASS web src/components/comparison/__tests__/downloadCsv.test.tsx
PASS web src/components/comparison/__tests__/ComparisonTable.test.tsx
Test Suites: 4 passed, 4 total
Tests:       97 passed, 97 total
```

(150 = 71 `format` + 33 `heatColor` + 46 `exportCsv`; 97 = 9 `downloadCsv` + 19 `SummaryCards` + 17
`StoreCard` + 52 `ComparisonTable`.) The suites may finish in another order. Then the whole projects,
`npm run test:unit` (**42 suites, 1813 tests**) and `npm run test:web` (**5 suites, 102 tests**), and the
test-file type check of M44.1 (exit 0, no output).

### M48.2 Typecheck, lint, build

```bash
bash tests/run-logged.sh final-typecheck npm run typecheck
bash tests/run-logged.sh final-lint npm run lint
bash tests/run-logged.sh final-build npm run build
```

Expected: typecheck and lint print only their command lines and exit 0. The build ends with
`✓ built in ...s` and exit 0, after one warning that can be ignored offline:
`Browserslist: caniuse-lite is outdated. Please run: npx update-browserslist-db@latest` (it needs the
network). The comparison page is its own chunk, `dist/assets/ComparisonPage-<hash>.js` (about 17.6 kB,
6.0 kB gzipped, in this iteration).

### M48.3 The real page, and the other pages

```bash
export DATABASE_URL=postgres://postgres@localhost:5432/grocerysave
npm run build && PRICE_SYNC_INTERVAL_MINUTES=0 npm start
```

Open <http://localhost:3001>, sign in as `demo@grocerysave.test` / `$DEMO_PASSWORD`, then:

1. **Compare**, list **Weekly basics (16 items)**: the summary `$134.61` / `Sunrise Market Harbor View`,
   `$115.56`, `$28.53` / `19.80% below the average store ($144.09).`, `8`; the legend; the matrix with
   every row's lowest price deep green and bold; scrolled right, the Total cost row reads `$150.23 $142.02
   $146.92 $135.51 $141.67 $154.51 $134.61 $147.27` then `$144.09 $182.79 $115.56 $28.53 19.80%`, with
   `$134.61` deep green and `$154.51` light red.
2. Click **Bananas**: it is marked (down chevron, green bar) and the panel **Weekly prices: Bananas 1
   lb** opens with a chart of 8 lines over 4 weeks (Oct 19 to Nov 9, 2026). The matrix frame is at
   most 75 % of the window high and scrolls inside the page (D-242).
3. Pick **Party supplies (6 items)**: the row **Birthday candles** reads `no product match` and has no
   button; the note above the summary says `1 item could not be priced` / `No store has a price for
   Birthday candles. They are left out of the totals.`
4. **Export CSV** and the keyboard: as in M44.3, M47.3.
5. The other pages (**Lists**, **Plan**, **Deals**, **Settings**): each still shows "Something went
   wrong" and the browser console has `Error: not implemented (1 arguments)`: they stop on stubs of
   TECH_SPEC 7.2 and 7.3, built in the later client iterations.

Checked in this iteration in headless Chromium 141 (1440 x 1000): 1 to 3 and 5 exactly as described, with no
page or console error on `/compare`.

### M48.4 Deliberate bugs

```bash
bash tests/run-logged.sh comparison-view-mutations node tests/manual/comparison-view-mutations.mjs
```

Expected: every line `caught`, last line `132 caught; survivors: 0; patterns not found or broken: 0`
(`logs/tests/20261202T194906Z-final-mutations.log`): 17 in `format.ts`, 14 in `heatColor.ts`, 32 in
`exportCsv.ts`, 13 in `SummaryCards.tsx` (with D-241), 12 in `StoreCard.tsx`, 44 in `ComparisonTable.tsx`
(with D-244). It took about 30 minutes in this iteration, on a loaded machine. Dry run first:
`node tests/manual/comparison-view-mutations.mjs --unit-cmd true --web-cmd true` ends with
`0 caught; survivors: 132; patterns not found or broken: 0`.

## M49. The map projection: `createProjection` (client, iteration 2, step 1)

Spec: TECH_SPEC 7.2.2, `createProjection` only (`scaleBarKm` and `formatScale` are the next step and
still print `not implemented`). File: `src/components/optimization/mapProjection.ts`. Tests:
`src/components/optimization/__tests__/mapProjection.test.ts` (unit, 44). Decisions D-247, D-248. Not
visible in the browser yet: its only user, `RouteMap`, is a stub.

### M49.1 Automated

```bash
bash tests/run-logged.sh mapProjection npx jest src/components/optimization/__tests__/mapProjection.test.ts
```

Expected: **1 suite, 44 tests passed**, in about 2 s. The groups: the spec's worked examples (5); north
up and east right (4); one kilometre is `pixelsPerKm` on both axes, at latitudes 0, 29.201, 40, 60 and
-45, plus the cross-check against `haversineKm` (8); centred in the box with the padding free (6); a
single point and identical points (4); the 0.4 km minimum span on each axis (6); the real-coordinate
example (11). Then the test file's type check (M44.1's command with
`src/components/optimization/__tests__/*.ts tests/setup-web.ts`): exit 0, no output.

### M49.2 The values

```bash
npx tsx tests/manual/try.ts \
 "createProjection([{lat:0,lng:0},{lat:0,lng:1}], 640, 420, 56)" \
 "createProjection([{lat:0,lng:0},{lat:0,lng:1}], 640, 420, 56).project({lat:0,lng:1})" \
 "createProjection([{lat:0,lng:0},{lat:1,lng:0}], 640, 420, 56).project({lat:1,lng:0})" \
 "createProjection([{lat:60,lng:10},{lat:60,lng:11}], 640, 420, 56).project({lat:60,lng:11}).x - createProjection([{lat:60,lng:10},{lat:60,lng:11}], 640, 420, 56).project({lat:60,lng:10}).x" \
 "createProjection([{lat:29.2,lng:-81.045}], 640, 420, 56)" \
 "createProjection([{lat:29.2,lng:-81.045},{lat:29.2,lng:-81.045}], 640, 420, 56).project({lat:29.2,lng:-81.045})" \
 "createProjection([{lat:0,lng:0},{lat:0,lng:0.1/111.32}], 640, 420, 56)" \
 "createProjection([{lat:0,lng:0},{lat:0,lng:10/111.32}], 640, 420, 56)"
```

| # | Result | What it proves |
|---|---|---|
| 1 | `{"pixelsPerKm":4.743083003952569}` | 528 / 111.32: 1 degree east-west at the equator fills the 528 wide box |
| 2 | `{"x":584,"y":210}` | the east point touches the right padding (640 - 56) |
| 3 | `{"x":320,"y":56}` | north is up: the northern point touches the top padding |
| 4 | `528` | at 60 deg a degree of longitude is 55.66 km (cos 60 = 0.5), and it still fills the box: the longitude correction |
| 5 | `{"pixelsPerKm":770}` | one point: 308 / 0.4, no division by zero |
| 6 | `{"x":320,"y":210}` | two identical points: the centre of the canvas |
| 7 | `{"pixelsPerKm":770}` | 100 m apart: both spans raised to 0.4 km (not 528 / 0.1 = 5280) |
| 8 | `{"pixelsPerKm":52.8}` | 10 km apart: 528 / 10 (the minimum replaces, it is not added) |

### M49.3 A worked example with real coordinates

The demo user's home (29.2, -81.045; `DEMO_HOME` in `server/src/db/seed.ts`) and the 8 stores of
`data/stores.csv`: what the plan page's map fits for the demo user, who keeps all 8 stores.

```bash
P='[[29.2,-81.045],[29.2105,-81.0312],[29.1873,-81.0921],[29.2251,-81.0228],[29.2418,-81.0764],[29.2012,-81.0189],[29.1602,-81.0497],[29.2156,-81.0583],[29.1798,-81.0143]].map(([lat,lng]) => ({lat,lng}))'
npx tsx tests/manual/try.ts "createProjection($P, 640, 420, 56).pixelsPerKm" \
  "$P.map((p) => Object.values(createProjection($P, 640, 420, 56).project(p)).map((v) => +v.toFixed(2)))"
```

By hand (the spec's rules; the test's expected values were computed this way in Python, D-248):

| Step | Value |
|---|---|
| extremes | lat 29.1602 (Budget Basket) to 29.2418 (Harvest); lng -81.0921 (ValuGrocer) to -81.0143 (Sunrise) |
| centre (midpoint of the extremes) | (29.201, -81.0532) |
| `lngFactor` = 111.32 x cos 29.201 deg | 111.32 x 0.872914 = **97.1727 km per degree of longitude** |
| `spanX` = 0.0778 x 97.1727 | 7.5600 km -> 528 / 7.5600 = 69.84 px per km |
| `spanY` = 0.0816 x 111.32 | 9.0837 km -> 308 / 9.0837 = **33.9068 px per km** (the smaller: the height limits) |

Expected output: `33.90684336975828`, then the points in the order above:

| Point | (lat, lng) | (x, y) |
|---|---|---|
| Home | (29.2, -81.045) | (347.02, 213.77) |
| FreshMart Beacon Street | (29.2105, -81.0312) | (392.49, 174.14) |
| ValuGrocer Westgate | (29.1873, -81.0921) | (191.83, 261.71) |
| GreenLeaf Market Old Town | (29.2251, -81.0228) | (420.16, 119.03) |
| Harvest Foods Lakeside | (29.2418, -81.0764) | (243.56, 56) |
| City Pantry Downtown | (29.2012, -81.0189) | (433.01, 209.25) |
| Budget Basket Southside | (29.1602, -81.0497) | (331.53, 364) |
| Corner Co-op Mill Lane | (29.2156, -81.0583) | (303.2, 154.89) |
| Sunrise Market Harbor View | (29.1798, -81.0143) | (448.17, 290.02) |

What to check: the northernmost store (Harvest) is at y = 56 and the southernmost (Budget Basket) at
y = 364, the top and bottom of the padded box (the limiting axis); east-west is centred: ValuGrocer is
128.17 left of 320 and Sunrise 128.17 right of it, leaving 135.83 spare on each side inside the padded
box; Home, just east of the centre longitude and just south of the centre latitude, is right of and
below (320, 210).

### M49.4 Deliberate bugs

```bash
node tests/manual/optimization-view-mutations.mjs --unit-cmd true --web-cmd true   # dry run
bash tests/run-logged.sh optimization-view-mutations node tests/manual/optimization-view-mutations.mjs
```

Expected: the dry run ends `0 caught; survivors: 20; patterns not found or broken: 0`; the real run
prints 20 lines `caught` and `20 caught; survivors: 0; patterns not found or broken: 0`, in about a
minute (`logs/tests/20261203T030144Z-mapProjection-mutations.log`). The bugs: the centre at the mean; no
longitude correction; the cosine in degrees; the cosine of the southern extreme; each point's own
latitude; 111.195 km per degree; no minimum east-west; no minimum north-south; the minimum only for a
zero span; the minimum added; the minimum in degrees; a 1 km minimum; the larger of the two scales;
padding on one side; width and height swapped; south up; west right; left-aligned; top-aligned; two
scales. `git status` afterwards shows only this step's changes (the runner restores the file).

## M50. Scale bar and plan key: `scaleBarKm`, `formatScale`, `planKey` (client, iteration 2, step 2)

Spec: TECH_SPEC 7.2.2 (scale bar) and 7.2.3. Files: `src/components/optimization/mapProjection.ts` (now
complete) and `planKey.ts`. Tests: `mapProjection.test.ts` (unit, 113; 69 new) and `planKey.test.ts` (unit,
22). Decision D-249. Not visible in the browser yet: the users (`RouteMap`, `StoreCountTable`, and the plan
page, which calls `planKey` on every render) are stubs or wait for them.

### M50.1 Automated

```bash
bash tests/run-logged.sh optimization npx jest src/components/optimization
```

Expected: **2 suites, 135 tests passed**, a few seconds. New in `mapProjection.test.ts`: the spec's 16
`scaleBarKm` examples and the two other widths; the **exact boundaries** for each of the 13 steps (a scale at
which the step is exactly 140 px: it fits at 140 and 141, and at 139 the step below is chosen); nothing
fits (0.1); the floating-point exact fit of D-249 and that the slack is not wider than rounding; a sweep of
2,103 scales and widths (the result is a step, it fits, and the next one does not); `formatScale` for the 13
steps and the spec's values; and the four scale examples of `RouteMap` (7.2.4) plus the demo user's map
(`2 km`). `planKey.test.ts`: the spec's examples; **three real routes** (`planRoute`) over the same three
Port Marlowe stores in three orders give one key; all 24 orders of four stores give one key; six kinds of
different store sets give different keys; the plan's own array is not reordered (also with a frozen array);
and on a real optimisation (golden basket, demo home, 0.35 per km, at most 3 stores) the best plan matches
exactly one row of `byStoreCount` by key, also after re-routing. Then the test-file type check (M44.1's
command with `src/components/optimization/__tests__/*.ts tests/setup-web.ts`): exit 0.

### M50.2 The values

```bash
npx tsx tests/manual/try.ts \
 "scaleBarKm(70, 140)" "scaleBarKm(70, 139)" "scaleBarKm(70.5, 140)" "scaleBarKm(1400, 139)" "scaleBarKm(100000, 140)" "scaleBarKm(0.0001, 140)" \
 "scaleBarKm(0.28, 14)" "50 * 0.28" "scaleBarKm(0.2800001, 14)" \
 "formatScale(0.2)" "formatScale(1)" "formatScale(2.5)" "formatScale(0.1234)" "formatScale(1000)" \
 "planKey({ storeIds: ['s10', 's2', 's1'] })" "planKey({ storeIds: ['b', 'B', 'a', 'A'] })" \
 "planKey({ storeIds: ['c', 'b', 'v'] }) === planKey({ storeIds: ['v', 'b', 'c'] })" \
 "planKey({ storeIds: ['v', 'b'] }) === planKey({ storeIds: ['v', 'b', 'c'] })"
```

| # | Result | What it proves |
|---|---|---|
| 1 | `2` | 2 km at 70 px per km is exactly 140 px: equal counts as fitting |
| 2 | `1` | one pixel less (139): 2 km no longer fits, the step below |
| 3 | `1` | 70.5 px per km: 2 km would be 141 px |
| 4 | `0.1` | 0.1 km would be 140 px in 139: nothing fits, the smallest step all the same |
| 5 | `0.1` | nothing fits at a very large scale |
| 6 | `1000` | everything fits: the largest step, never more |
| 7, 8 | `50`, `14.000000000000002` | 50 km at 0.28 px per km is exactly 14 px, although JavaScript computes a hair more (D-249) |
| 9 | `20` | 14.000005 px is really too long: the slack covers rounding only |
| 10 to 14 | `"200 m"`, `"1 km"`, `"2.5 km"`, `"123 m"`, `"1000 km"` | metres under 1 km, whole; kilometres as JavaScript prints them, no separators |
| 15, 16 | `"s1|s10|s2"`, `"A|B|a|b"` | plain string order: not numeric, not locale-aware |
| 17 | `true` | the same stores in another order: the same key |
| 18 | `false` | one store more: another key |

### M50.3 The same stores, routed in different orders

`planRoute` really does visit the same stores in different orders, depending on the start and on round trip
or one way. ValuGrocer (v), City Pantry (c) and Budget Basket (b), from the demo user's home:

```bash
S="[{id: 'v', name: 'V', location: {lat: 29.1873, lng: -81.0921}}, {id: 'c', name: 'C', location: {lat: 29.2012, lng: -81.0189}}, {id: 'b', name: 'B', location: {lat: 29.1602, lng: -81.0497}}]"
npx tsx tests/manual/try.ts \
  "planRoute({lat: 29.2, lng: -81.045}, $S).stops.map((s) => s.storeId)" \
  "planRoute({lat: 29.2, lng: -81.045}, $S, {roundTrip: false}).stops.map((s) => s.storeId)" \
  "planRoute({lat: 29.15, lng: -81.1}, $S).stops.map((s) => s.storeId)" \
  "[planRoute({lat: 29.2, lng: -81.045}, $S), planRoute({lat: 29.2, lng: -81.045}, $S, {roundTrip: false}), planRoute({lat: 29.15, lng: -81.1}, $S)].map((r) => planKey({ storeIds: r.stops.map((s) => s.storeId) }))"
```

Expected: `["v","b","c"]` (round trip), `["c","b","v"]` (one way: the reverse), `["v","c","b"]` (round trip
from the south-west), then `["b|c|v","b|c|v","b|c|v"]`: three orders, one key. This is what keeps the plan
page's selected row when the route of a plan changes.

### M50.4 Deliberate bugs

```bash
node tests/manual/optimization-view-mutations.mjs --unit-cmd true --web-cmd true   # dry run
nohup bash tests/run-logged.sh optimization-view-mutations node tests/manual/optimization-view-mutations.mjs > /tmp/mut.out 2>&1 &
```

Expected: the dry run ends `0 caught; survivors: 46; patterns not found or broken: 0`; the real run, 46 lines
`caught` and `46 caught; survivors: 0; patterns not found or broken: 0`, in 4 to 6 minutes
(`logs/tests/20261203T124842Z-optimization-view-mutations.log`). New in this step: 10 in `scaleBarKm` (an
exact fit refused; no slack, against D-249; a 1 % slack; the first step that fits; the largest or 0 when
nothing fits; 0.5 missing; no 1000; km per pixel; `maxPixels` ignored), 8 in `formatScale` (1 km as metres;
metres not rounded or rounded down; one decimal; whole kilometres; thousands separator; no space; metres
only under 0.5 km), 8 in `planKey` (not sorted; sorted in place; locale order; numeric order; commas;
from `plan.stores`; case-insensitive; descending).

One survivor on the first run was a mutant with no effect, and was replaced: comparing with `<` instead
of `<=` **against the tolerant limit** changes nothing, since an exact fit is 1.4e-10 below that limit
(checked: `<` and `<=` disagree in 7 of 52,000 boundary cases, all exactly at `maxPixels x (1 + 1e-12)`,
inside the slack). The misreading it stood for, "equal does not fit", is `< maxPixels`; that one is caught.
A run of this script was also killed by a tool time limit (SIGKILL, after 36 `caught`); the files were
checked afterwards (`git diff`, the optimisation tests): nothing was left mutated.

## M51. Store cards and the plans table: `PlanStoreCard`, `StoreCountTable` (client, iteration 2, step 3)

Spec: TECH_SPEC 7.2.6, 7.2.7 and 7.2.1 (labels). Files: `src/components/optimization/PlanStoreCard.tsx`,
`StoreCountTable.tsx`, `labels.ts`. Tests: `PlanStoreCard.test.tsx` (web, 14), `StoreCountTable.test.tsx` (web,
32), `labels.test.ts` (unit, 12); shared data `__tests__/planData.ts`. Decisions D-250 to D-252. The plan page
itself still stops on `PlanSummary` and `RouteMap` (stubs), so these are checked on a preview page.

### M51.1 Automated

```bash
bash tests/run-logged.sh optimization npx jest src/components/optimization
```

Expected: **5 suites, 193 tests passed** (unit 147: `mapProjection` 113, `planKey` 22, `labels` 12; web 46), in
about 10 s, with no React warning in the output. Then the test files' type check (M44.1's command with
`src/components/optimization/__tests__/*.ts src/components/optimization/__tests__/*.tsx tests/setup-web.ts`):
exit 0. (It caught an error Jest does not: the mock's `.mock` used on a parameter typed as a plain function.)

What the component tests cover:

- **PlanStoreCard**: the article named by its level-3 heading, the plain store name (not `Downtown (Costco)`);
  the address line `Fresh Mart · 12 Maple St, Springfield` as one element with U+00B7; an unknown store (the
  id as heading and in the caption, no address, no city); the stop number `Stop 2` / `2`, not in the
  heading; no stop number (no `aria-label` starting `Stop `); the caption; the four column headers; every
  row's texts in order (quantities `2`, `0.5`, `1.25`, `1,500`, `0.33`; `$1,234.50`); values shown as given
  (a `$5.99` line of 3 x $2.00, a `$100.00` subtotal over $5.99 of lines); the subtotal as the last row with
  one data cell; no lines; and GreenLeaf Market Old Town from the real best plan (stop 1, five items, $45.19).
- **StoreCountTable**: region, heading, caption, the seven column headers; no plans (header row only); the
  real plans with travel (row headers, every cell); **no travel** (no home: dashes and $0.00; a 0 km route:
  no time; a distance without a route: a dash for the time); a long trip (`$1,200.00`, `12.3 km`, `1 h 5
  min`); labels (`Downtown (Costco)`, `COSTCO Westend`, an unknown id, route order kept); **the best plan**
  (one `Best` element in the row header; found by key on a re-routed copy; none for null or a plan not in the
  list; at most one; independent of the selection); **the selected plan** (none for null; `Showing the
  2-store plan` pressed, the others `Show ...` not pressed; found by key; a key matching nothing); one button
  per row; **mouse** (a click gives `onSelect` the row's own plan object, once; on the hidden part too; on the
  selected row too; nothing for clicks elsewhere in the row); **keyboard** (Tab reaches the buttons in row
  order, Enter and Space each select once, Tab leaves the table after the last); and that the pressed button
  follows `selectedKey` only (after a click, until the parent changes it).

### M51.2 The real figures

The real plans (golden basket, demo home, 0.35 per km, at most 3 stores) as the table shows them:

| Row | Items | Travel distance | Travel time | Travel cost | Grand total |
|---|---|---|---|---|---|
| 1 store FreshMart Beacon Street | $135.51 | 3.5 km | 5 min | $1.24 | $136.75 |
| 2 stores FreshMart Beacon Street, GreenLeaf Market Old Town | $126.20 | 7.1 km | 11 min | $2.49 | $128.69 |
| 3 stores **Best** GreenLeaf Market Old Town, City Pantry Downtown, Sunrise Market Harbor View | $119.36 | 12.4 km | 19 min | $4.33 | $123.69 |

Check them against the optimiser directly:

```bash
npx tsx tests/manual/optimize-travel.ts --home 29.2,-81.045 --rate 0.35 --max 3
```

The 1-store distance is 3.55 km, shown as **3.5 km** (D-252: `formatKm` is `toFixed(1)`; the route panel
prints it the same way). Without a home, the three rows are $134.61, $124.70 and $119.36 with dashes for
distance and time and $0.00 travel cost.

### M51.3 Labels

```bash
npx tsx tests/manual/try.ts "storeLabel({ name: 'Downtown', chainName: 'Costco' })" "storeLabel({ name: 'COSTCO Westend', chainName: 'Costco' })"
```

Expected: `"Downtown (Costco)"`, `"COSTCO Westend"`. (`planStoreLabel` adds only the fallback to the id; every
real Port Marlowe store name contains its chain, so the suffix only shows with made-up stores.)

### M51.4 In the browser

```bash
npm run build
npx tsx tests/manual/plan-preview.ts        # writes logs/manual/plan-preview.html
```

Open the page (any browser) and compare each scenario with its **Expect** line. Then: click Show on another
row of scenario 1 (the selection moves, the key under the table changes); Tab to a button of scenario 2 and
press Space, then Tab and Enter; make the window narrow (390 px).

Done in this iteration with headless Chromium 141 (a global Playwright, not a project dependency):
`node logs/tests/ui/plan-preview-check.cjs` (the script is in the git-ignored `logs/`; it is the one below in
outline). It loads the page at 1280 x 900 and at 390 x 844, clicks, presses Tab, Space and Enter, prints
Chromium's accessibility tree of the first table and the first card, measures the page width, and writes
screenshots to `logs/manual/` (`plan-table-1.png`, `plan-table-2-focus.png`, `plan-table-3-phone.png`,
`plan-card-phone.png`, `plan-preview-desktop.png`). Results:

- after a click on Show the 1-store plan: `Showing the 1-store plan` pressed; scenario 2 after Tab + Space:
  `Showing the 2-store plan`; after Tab + Enter: `Showing the 3-store plan`; no console error or warning;
- accessibility tree: `rowheader "3 stores Best GreenLeaf Market Old Town, City Pantry Downtown, Sunrise
  Market Harbor View"`, `button "Showing the 1-store plan" [pressed]`, `columnheader "Show details"`,
  `article "GreenLeaf Market Old Town"` with `img "Stop 1": "1"`, `table "Items to buy at GreenLeaf Market
  Old Town"`, the last row `Subtotal $45.19`;
- at 390 px: the page is 390 px wide and each table scrolls inside its card (324 px shown of about 830).

Two problems were found here and fixed (D-251): the page was **759 px wide at 390 px**, because the hidden
texts (`sr-only`, `position: absolute`) escaped the scrolling frame (now `relative`); and the first column
was squeezed to `2 / stores` with one word per line (now at least 11rem, the count on one line).

### M51.5 Deliberate bugs

```bash
node tests/manual/optimization-view-mutations.mjs --unit-cmd true --web-cmd true   # dry run: survivors: 100
nohup bash tests/run-logged.sh optimization-view-mutations node tests/manual/optimization-view-mutations.mjs > /tmp/mut.out 2>&1 &
```

Expected: `100 caught; survivors: 0; patterns not found or broken: 0`, in about 15 minutes. New in this step
(54): 2 in `labels.ts` (an unknown id as empty; singular for 0), 17 in `PlanStoreCard` (the heading with the
chain suffix or "Unknown store"; the article unnamed; the address with a hyphen, without the city, split in
two elements; the badge without `role="img"`; the stop number shown for null or put in the heading; the
caption; quantities with `toFixed(2)`; line totals and the subtotal recomputed; unit price and total
swapped; lines sorted; empty cells in the subtotal row; the subtotal row first; "Quantity"), 35 in
`StoreCountTable` (best by object, by route order, on every matching row, by the cheapest total; selected by
route order, the first or the best row when nothing is selected; `aria-pressed` inverted or missing; the
name pluralised; always "Show"; "Details for"; `onSelect` with the first plan, a copy, not for the selected
row, twice; Enter and Space blocked; out of the tab order; the whole row clickable; "0.0 km" and "0 min"
instead of dashes; time for a 0 km route; a dash for $0.00; a hyphen for the em dash; distances rounded half
up (D-252); columns swapped; rows reversed; plain names instead of labels; labels sorted; no space after the
count; "Best plan"; "Distance"; the icon not hidden; no caption).

## M52. The plan summary: `PlanSummary`, and two layout fixes (client, iteration 2, step 4)

Spec: TECH_SPEC 7.2.5. File: `src/components/optimization/PlanSummary.tsx`. Tests: `PlanSummary.test.tsx` (web,
26). Decisions D-253 (the layout fixes, `ComparisonTable.tsx` and `Navbar.tsx`) and D-254.

### M52.1 Automated

```bash
bash tests/run-logged.sh optimization npx jest src/components/optimization
bash tests/run-logged.sh comparison npx jest src/components/comparison     # D-253 touched ComparisonTable.tsx
```

Expected: **6 suites, 219 tests** (unit 147, web 72) and **7 suites, 247 tests**, no React warning; then the
test files' type check (M44.1's command with the optimisation test files): exit 0.

Each summary test checks a card as the complete list of its texts in order (title, value, every line). The
cases, from the real optimizer unless marked:

| Case | Cheapest single store | Best plan | Savings vs single store |
|---|---|---|---|
| best = **3 stores** (golden basket, demo home, 0.35 per km) | $136.75 / FreshMart Beacon Street / Items $135.51 + travel $1.24 / Travel time 5 min | $123.69 / 3 stores: GreenLeaf Market Old Town, City Pantry Downtown, Sunrise Market Harbor View / Items $119.36 + travel $4.33 (12.4 km) / Travel time 19 min | $13.06 / 9.55% less than shopping at one store. / 14 min more travel than the cheapest single store. |
| best = **1 store** (5.00 per km): also a **zero saving** | $153.26 / FreshMart Beacon Street / Items $135.51 + travel $17.75 / Travel time 5 min | $153.26 / 1 store: FreshMart Beacon Street / Items $135.51 + travel $17.75 (3.5 km) / Travel time 5 min | $0.00 / Splitting the shop does not beat the cheapest single store. (no time line: same time) |
| a tiny saving for more minutes (3.00 per km) | | $146.07 / 2 stores: FreshMart Beacon Street, City Pantry Downtown / Items $128.40 + travel $17.67 (5.9 km) / Travel time 9 min | $0.09 / 0.06% less than shopping at one store. / 4 min more travel than the cheapest single store. |
| **no stores** | None / No store has a price for the items on this list. | None / No plan could be made. | $0.00 / Splitting the shop does not beat the cheapest single store. |
| **zero saving, no route** (at most 1 store, no home) | $134.61 / Sunrise Market Harbor View / Items $134.61 | $134.61 / 1 store: Sunrise Market Harbor View / Items $134.61 + travel $0.00 | $0.00 / Splitting the shop does not beat the cheapest single store. |
| zero saving, different times (by hand) | | | $0.00 / Splitting ... / 4 min more travel than the cheapest single store. |
| **no route** (no home, at most 3 stores) | $134.61 / Sunrise Market Harbor View / Items $134.61 | $119.36 / 3 stores: ... / Items $119.36 + travel $0.00 | $15.25 / 11.33% less than shopping at one store. (no time line) |
| saves money **and time**, driving (made-up stores) | $13.78 / Warehouse (Costco) / Items $6.00 + travel $7.78 / Travel time 33 min | $6.33 / 2 stores: Corner Deli, Eastside Foods / Items $5.00 + travel $1.33 (3.8 km) / Travel time 6 min | $7.45 / 54.06% less ... / 27 min less travel than the cheapest single store. |
| the same, walking | ... Travel time 4 h 27 min | ... Travel time 46 min | ... 3 h 41 min less travel than the cheapest single store. |
| no store sells every item (**D-27**, as 7.2.5 says) | $3.00 / Corner Deli / Items $3.00 | $7.00 / 2 stores: Corner Deli, Eastside Foods / Items $7.00 + travel $0.00 | -$4.00 / Splitting the shop does not beat the cheapest single store. |

And, by hand: the spec's percentages (12.50 %, 3.33 %) and example lines (`Items $38.00 + travel $2.00`,
`Items $1,200.00 + travel $34.50 (12.3 km)`, `Travel time 1 h 5 min`); `0.00%` with no single store or one of
$0.00; labels (`Downtown (Costco)`, an unknown id); the single store's travel cost without a distance; no
`(0.0 km)`; no travel time for a 0 km route or for a distance without a route; no time line with one route
missing; a time line against a 0 min route.

### M52.2 The figures, from the optimizer

```bash
npx tsx tests/manual/optimize-travel.ts --home 29.2,-81.045 --rate 0.35 --max 3
npx tsx tests/manual/optimize-travel.ts --home 29.2,-81.045 --rate 3 --max 3
npx tsx tests/manual/optimize-travel.ts --home 29.2,-81.045 --rate 5 --max 3
```

The winner lines give the best plan ($123.69, $146.07, $153.26); the 1-store rows are the cheapest single store
($136.75, $146.16, $153.26). Savings: 136.75 - 123.69 = 13.06 (13.06 / 136.75 = 9.55 %); 146.16 - 146.07 = 0.09
(0.06 %); 0.

### M52.3 The layout fixes (D-253), on the real app

```bash
npm run build && npm start        # with DATABASE_URL and a JWT_SECRET, after npm run db:reset
node logs/tests/ui/compare-width-check.cjs
node logs/tests/ui/menu-800-check.cjs
```

(The two scripts are in the git-ignored `logs/`, using a global Playwright.) Expected:

```
window 1280px: page scrollWidth 1280, matrix visible true, nav ends at 1280, menu button false
window 1024px: page scrollWidth 1024, matrix visible true, nav ends at 1024, menu button false
window 800px: page scrollWidth 800, matrix visible true, nav ends at 800, menu button true
window 390px: page scrollWidth 390, matrix visible true, nav ends at 390, menu button true
```

and `expanded: true`, `links: Lists | Compare | Plan | Deals9 | Settings`, `navigated to /plan ; menu closed:
true`. Before the fix: 1197 px at 800 and 1189 px at 390. By hand: make the window narrower than 1024 px: the
links give way to the menu button; at 1024 px the bar fits with the name cut short.

### M52.4 In the browser

`npm run build`, then `npx tsx tests/manual/plan-preview.ts`: scenarios S1 to S6 show the summary for the cases
above, each with its **Expect** line. Checked in Chromium: three cards side by side at 1280 px, stacked at 390 px,
each line on its own line.

### M52.5 Deliberate bugs

`node tests/manual/optimization-view-mutations.mjs` (dry run: `survivors: 131`). New in this step, 31 in
`PlanSummary.tsx`: the plain name; the single store's travel always shown; travel times without the distance
check (both cards); headlines from the items total (both); a dash for None; the comparison page's sentence; the
count label always plural; stores sorted; the best plan hiding $0.00 travel; `(0.0 km)`; two decimals; raw
minutes; another sentence for no plan; the percentage of the wrong total or not x 100; "less" for a zero saving;
the saving without its sign; the time line only with a saving, with more/less swapped, negative, for equal
times, with one route missing, in raw minutes; lines merged (twice); cards not named; the region and a title
renamed; icons not hidden. In this step only the web bugs were run (`--only web`, 83 of the 131): the unit modules did not
change since step 3's full run. Result (`logs/tests/20261203T150854Z-optimization-view-mutations-web.log`): **82
caught, 1 survivor**, a real gap: "the best plan travel time without the distance check" survived because the 0 km
route had only been tested on the single-store card. A test was added ("the same for the best plan: no Travel time
line for a route of 0 km"); with that bug planted by hand it fails (1 failed, 25 passed), and passes on the real
code.

## M53. The route map: `RouteMap`, and D-27 in the plan summary (client, iteration 2, step 5)

Spec: TECH_SPEC 7.2.4 (and 7.2.5 for D-255). Files: `src/components/optimization/RouteMap.tsx`, `labels.ts`
(`mapLabel`), `PlanSummary.tsx`. Tests: `RouteMap.test.tsx` (web, 48), `labels.test.ts` (unit, 27), `PlanSummary.test.tsx`
(web, 29). Decisions D-255, D-256. With this step every module of 7.2 exists and **the plan page works** (M53.5).

### M53.1 Automated

```bash
bash tests/run-logged.sh optimization npx jest src/components/optimization
```

Expected: **7 suites, 285 tests** (unit 162, web 123), no React warning; then the test files' type check (M44.1's
command with the optimisation test files): exit 0.

What the map tests assert (jsdom has no layout, so: the markup the spec defines):

- **The image**: a `figure` whose only `svg` has `viewBox="0 0 640 420"` and `role="img"`, the only image; the
  accessible name exactly `Route map: start at home, then 1. Alpha Market, 2. Beta Foods, and return home.` (round
  trip), without `, and return home` one way, stops in visiting order.
- **Markers and numbers**: the set of `<title>`s is exactly the home (`Home (start and end)`, once), `Stop {n}:
  {name}` per stop and `{name} (not on this route)` per other store (in the order of `stores`; a stop never drawn
  twice; nothing extra without other stores); the number texts are exactly `1` ... `n`.
- **The route line**: one `polyline`; its vertices equal `createProjection` of the origin, the stops and the other
  stores (exact equality), home first, home again last on a round trip, the last stop last one way; for the spec's
  example also against hand-computed numbers (M53.2); a far other store moves every vertex and zooms out.
- **Labels**: cut after 23 characters with `…`, 24 whole, titles full; a store named `7` or `42` is labelled in
  quotes, so the only digit texts are the stop numbers; a store named `5 km` does not make a second scale text; a
  label that does not fit on the right goes left (Sunrise, x 448), a short one stays right; two stops 1 m apart get
  their labels on different lines (the top marker's on its line); on three maps every label inside the canvas and no
  two overlapping (by the width estimate; the browser measures the real ones, M53.4).
- **Scale bar and north arrow**: the spec's four examples (`1 km`, `100 m`, `500 m`, `100 km`) and a map at 72.5 px
  per km (2 km would be 145 units, over 140: `1 km`); exactly one scale text; the bar (the only `line`) is `step x
  pixelsPerKm` long and at most 140; one `N`.
- **Legend**: the five entries, each the entire text of its own element, also with no stops and no other stores.
- **One stop** (demo home to FreshMart, 7 other stores), **eight stops** (every store: titles `Stop 1: FreshMart Beacon
  Street` ... `Stop 8: Corner Co-op Mill Lane`, 10 vertices, the names `GreenLeaf Market Old To…` and `Sunrise Market
  Harbor V…`), **stops almost at the same place** (two stops 1 m apart: both titled and numbered, 770 px per km,
  `100 m`, finite vertices under a unit apart; home and a stop at the same point: every vertex (320, 210)), **no stops**
  (renders without throwing; `Route map: home only, no stops.`; only the home title; no numbers; the line is the home
  point; `100 m`; `N`; the legend; other stores still drawn).

### M53.2 The spec's example by hand

Home (40, -74), stops Alpha (40.01, -74.01) and Beta (40.02, -73.98), another store Gamma (39.99, -73.97). Extremes
39.99 to 40.02 N (3.34 km) and -74.01 to -73.97 E (0.04 deg x 111.32 x cos 40.005 deg = 3.41 km); 308 / 3.3396 =
**92.2266** px per km (the height limits; 528 / 3.41 = 154.8). Centre (40.005, -73.99).

| Point | (x, y) |
|---|---|
| Home | (241.3585, 261.3333) |
| 1 Alpha Market | (162.7171, 158.6667) |
| 2 Beta Foods | (398.6415, 56): the northernmost point, on the top padding |
| Gamma Grocers (other) | (477.2829, 364): the southernmost, on the bottom padding |

The route line is `Home, Alpha, Beta, Home`; the scale is `1 km` (92 units; 2 km would be 184).

```bash
npx tsx tests/manual/try.ts "(() => { const p = createProjection([{lat:40,lng:-74},{lat:40.01,lng:-74.01},{lat:40.02,lng:-73.98},{lat:39.99,lng:-73.97}], 640, 420, 56); return [p.pixelsPerKm, p.project({lat:40,lng:-74}), p.project({lat:40.02,lng:-73.98})]; })()"
```

Expected: `[92.22660...,{"x":241.358...,"y":261.333...},{"x":398.641...,"y":56}]`.

### M53.3 D-27 in the summary (D-255)

In the preview (M53.4), scenario S6: `Savings vs single store`, `—`, `No single store sells every item, so there is no
single-store price to compare with.` (was `-$4.00` and `Splitting the shop does not beat the cheapest single store.`).

### M53.4 In the browser (preview)

```bash
npm run build
npx tsx tests/manual/plan-preview.ts        # scenarios M1 to M6 are the maps
node logs/tests/ui/map-check.cjs            # Chromium (global Playwright): screenshots logs/manual/map-M1.png ... M6
```

Expected from the script: `maps: 6`, then for every map `all texts inside; no name labels overlap` (measured with
Chromium's real text boxes), `first marker title parent: g > ...` (each title belongs to its marker: hovering a
marker shows its name), `errors: none`; and Chromium names the figure by its legend. Look at the screenshots (each
scenario's **Expect** line says what to see): north up, the arrows along the route, the numbers in visiting order,
grey dots for the other stores, long names cut, the labels near the right edge on the left of their marker, and in
M5 (two stops 1 m apart) "2 Twin Market B" with "Twin Market A" a line below (the discs overlap: D-256 (6)).

Two problems were found here and fixed before the tests were final: "Sunrise Market Harbor V…" ran 3 units past the
right edge (a fixed flip threshold; now the width is estimated), and in M5 the label next to disc 2 was stop 1's
name (now the top marker's label keeps the line).

### M53.5 The real plan page

```bash
npm run build && npm start            # DATABASE_URL, a JWT_SECRET; after npm run db:reset
node logs/tests/ui/plan-page-check.cjs
```

The script signs in as the demo user, opens `/plan`, picks "Weekly basics", sets the travel cost to 0.35 per km
(the demo user saves 0.00), and prints the summary, the table, the cards and the map; then picks the 1-store plan and
switches to walking; then loads the page at 390 px. Results in this iteration:

- the first list shown is "Party supplies (6 items)"; no "Something went wrong";
- Weekly basics at 0.35 per km: the summary `$136.75` (FreshMart, `Items $135.51 + travel $1.24`, `Travel time 5
  min`), `$123.69` (`3 stores: GreenLeaf Market Old Town, City Pantry Downtown, Sunrise Market Harbor View`, `Items
  $119.36 + travel $4.33 (12.4 km)`, `Travel time 19 min`), `$13.06` (`9.55% less than shopping at one store.`, `14
  min more travel than the cheapest single store.`): the figures of M52.1;
- the table with `Best` on the 3-store row, `Showing the 3-store plan` pressed; the cards GreenLeaf, City Pantry,
  Sunrise (stops 1 to 3); the map named `Route map: start at home, then 1. GreenLeaf Market Old Town, 2. City Pantry
  Downtown, 3. Sunrise Market Harbor View, and return home.`, 5 other stores, `2 km`;
- after Show the 1-store plan: the map `Route map: start at home, then 1. FreshMart Beacon Street, and return home.`;
  walking: `Distance 3.5 km Time 43 min Mode Walking`, FreshMart `1.8 km · 21 min from the previous point`;
- at 390 px the page is 390 px wide; screenshots `logs/manual/plan-page-desktop.png`, `plan-page-route.png`,
  `plan-page-phone.png`;
- one console error on every page, not from the plan view: `404 /vite.svg` (the tab icon of `index.html` does not
  exist; reported, not changed).

### M53.6 Deliberate bugs

`node tests/manual/optimization-view-mutations.mjs` (dry run: `survivors: 183`). New in this step: 3 for D-255 (the
sign instead of completeness; the money kept; the time line hidden), 6 in `mapLabel` (cut at 24; from 24 on; three
dots; UTF-16 units; digits not quoted; distances not quoted), 43 in `RouteMap` (the other stores or the origin left out
of the fit; stops drawn twice; padding 40; the line not returning home, returning one way, not starting at home,
reversed, rounded, comma-separated; arrows as a second polyline; the name without numbers, with "and return home" one
way, without the period, joined with "then", empty with no stops; a second home title; stop titles without the number
or with the cut name; numbers from 0; the number in the label; no stop labels; uncut labels; other-store titles without
"(not on this route)"; other stores sorted; "Home" as the title; no home label; the bar up to 150 or always 140; the
label in km only; "North"; labels always right, flipped by a fixed threshold or at the centre, never moved apart, placed
first stop first, swapped between stops; three legend mistakes; an svg legend symbol; no role img; another viewBox).

Results: the full run (`logs/tests/20261203T154223Z-optimization-view-mutations.log`, before the label placement was
reworked) caught 176 of 178, with two survivors: "the saving shown without its sign" has **no effect** since D-255 (a
complete single store is one of the plans ranked, so the saving is never negative; an incomplete one shows a dash), and
was replaced by "the saving shown as a signed delta (+$13.06)"; "the scale bar up to 150 units" showed a **missing
test** (no example had a step between 140 and 150 units), and the 72.5 px per km map was added. Both checked by hand
(the new test fails with the bug, passes without). After the label rework the web bugs were run again on the final code
(`logs/tests/20261203T160533Z-optimization-view-mutations-web.log`).

## M54. The license, and the map under stress (client, iteration 2, step 6)

Decision D-257. Files: `LICENSE` (new, at the root), `package.json` (`"license": "MIT"`), `README.md` (a "License"
section), `src/components/optimization/RouteMap.tsx` and `labels.ts` (`labelWidth`). Tests: `RouteMap.test.tsx` (web,
59), `labels.test.ts` (unit, 35). Tool: `tests/manual/map-stress.ts`.

### M54.1 Automated

```bash
bash tests/run-logged.sh optimization-tests npx jest src/components/optimization
bash tests/run-logged.sh typecheck npm run typecheck
bash tests/run-logged.sh lint npm run lint
bash tests/run-logged.sh build npm run build
```

Expected: **7 suites, 304 tests passed** (unit 170, web 134); typecheck and lint exit 0 with no output; the build
succeeds (one harmless line: `Browserslist: caniuse-lite is outdated`, which cannot be updated offline). Before the map
changes of this step the same four gave 7 suites / 285 tests and exit 0 (`logs/tests/20261203T173258Z-optimization-tests.log`,
`...173310Z-typecheck.log`, `...173326Z-lint.log`, `...173337Z-build.log`).

New map tests: on six maps (the spec's example, the demo best plan, eight stops, eight stops in one building, the town
and a store 300 km away, very wide names) every label (by `labelWidth`, or its squeezed length) is inside the canvas,
clear of the other labels and of every marker; a name too wide for either side goes to the side with more room
(left of a marker right of the centre, squeezed to that room); eight stops in one building: all eight labels, every moved one with a
leader from its marker; no leader for a label on its line; a name too wide for either side is squeezed (`textLength`,
`lengthAdjust="spacingAndGlyphs"`) within the canvas, a name that fits is not; the town and a store 300 km away:
`100 km`, numbers 1 to 9, finite vertices; 300 km east-west: `50 km`, both stops on the padding; every name label comes
before every marker shape (labels under markers); a store listed twice: no React warning. `labelWidth`: the six
character classes, "Sunrise Market Harbor V…" 199.68 (not below the 179 Chromium draws), characters not UTF-16 units.

### M54.2 The license

```bash
head -3 LICENSE; npm pkg get license; grep -n -A3 '^## License' README.md
```

Expected: `MIT License`, a blank line, `Copyright (c) 2026 dikedigital`; `"MIT"`; the README section pointing to
`LICENSE`. `sha256sum LICENSE` gives `b9f9ea02ea1e2f31dffea8c64dbf12830c923efe090b9704156608e70e05fc9f`, the same as
the uploaded `LICENSE.txt`. `npm ls --depth=0` exits 0.

### M54.3 The stress cases in Chromium

```bash
npm run build
npx tsx tests/manual/map-stress.ts
node logs/tests/ui/map-stress-check.cjs      # global Playwright; screenshots logs/manual/map-stress-1.png, -4, -7
```

Expected, after D-257: for each of the ten cases `outside: none`, `overlapping labels: none`, `NaN/Infinity: none`,
the scales `2 km`, `500 m`, `100 m`, `500 m`, `1 km`, `100 km`, `100 km`, `100 km`, `50 km`, `1 km`, and `console:
none`. Before (the map of step 5):

| Case | Before |
|---|---|
| 1. long and wide names | an emoji label outside (329..660); a W label over the CJK label; stop 2's disc hidden under stop 3's label (screenshot) |
| 4. eight stops in one building | 15 overlapping labels |
| 5. eight other stores in one building | 1 |
| 6, 7, 8. the town and a store 300 km away | 11, 10, 10 |
| 10. a store listed twice | console: React "Encountered two children with the same key" |

Look at the screenshots: in case 4 the eight labels form a column beside the building, each with a thin grey line to
the marker; in case 7 the town's labels are readable and Far North Wholesale is at the top; in case 1 the emoji label
is squeezed to fit. `node logs/tests/ui/map-check.cjs` (M53.4) still gives `all texts inside; no name labels overlap`
for the six preview maps.

### M54.4 Deliberate bugs

`node tests/manual/optimization-view-mutations.mjs` (dry run: `survivors: 197`). New in this step, 19: in `labelWidth`
the flat 0.62, emoji as CJK, CJK as lower case, W and M as capitals, UTF-16 units; in the map, a label that fits
neither side put right whatever the room, no label moves, at most three lines, labels over markers, no squeeze, a
squeeze not limited to the room, no leader, leaders everywhere, the labels painted over the markers, the other stores
keyed by id only; and the seven older label bugs rewritten for the new code.

Result (`logs/tests/20261203T173644Z-optimization-view-mutations.log`): **196 caught, 1 survivor**, a missing test: "a
label that fits neither side goes right even when the left has more room" survived because the only squeeze test had
the label at the centre, where both sides have the same room. The test "a name too wide for either side goes to the side
with more room" was added (a stop at x about 350: 268 units on the right, 328 on the left); with the bug planted by hand
it fails (1 failed, 58 passed) and it passes on the real code.


## M55. List display helpers: `shopping-list/format.ts` (client, iteration 3, step 1)

Spec: TECH_SPEC 7.3.1. File: `src/components/shopping-list/format.ts`. Tests:
`src/components/shopping-list/__tests__/format.test.ts` (unit, 79). Decisions D-258, D-262 to D-264.
Not the comparison view's `formatQuantity` (7.1.1, M42): this one keeps **three** decimals and has **no**
thousands separators. In `try.ts` the list helpers are under the name `lists` (D-264).

### M55.1 Automated

```bash
bash tests/run-logged.sh lists-format npx jest src/components/shopping-list/__tests__/format.test.ts
```

Expected: **1 suite, 79 tests passed**, in about 5 to 7 s. The last block, `time zones and locales (child
processes)`, starts `tsx` four times (about 1 s each, up to 4 s on a loaded machine), with `TZ` and
`LC_ALL`/`LANG` set (D-263); its 17 tests all read those four results.

The test file also type-checks (`npm run typecheck` skips test files, D-238):

```bash
npx tsc --noEmit --strict --noUnusedLocals --noUnusedParameters --jsx react-jsx --esModuleInterop \
  --isolatedModules --skipLibCheck --module commonjs --moduleResolution node --target es2022 \
  --lib es2023,dom,dom.iterable --types node,jest \
  src/components/shopping-list/__tests__/*.ts tests/setup-web.ts
```

Expected: exit 0, no output. (It caught one real error in this step: the frozen input of the "does not
modify the input" test is a `readonly` array, which the spec's `T[]` parameter refuses; the test now casts it.)

### M55.2 The values

```bash
npx tsx tests/manual/try.ts \
  "lists.formatDate('2026-11-13T10:00:00')" "lists.formatDate('2026-01-05T12:00:00')" "lists.formatDate('2025-12-31T23:59:59')" \
  "lists.formatDate('2026-03-09T08:15:00')" "lists.formatDate('')" "lists.formatDate('not a date')" "lists.formatDate('2026-02-30T10:00:00')" \
  "lists.formatQuantity(2)" "lists.formatQuantity(1.5)" "lists.formatQuantity(0.333333)" "lists.formatQuantity(1.2346)" \
  "lists.formatQuantity(2.0004)" "lists.formatQuantity(0.2501)" "lists.formatQuantity(1234.5678)" "lists.formatQuantity(-1.5)" \
  "lists.formatQuantity(0.0004)" "lists.formatQuantity(-0.0001)" "lists.formatQuantity(1.2345)" "formatQuantity(0.333333)" \
  "lists.groupByCategory([{n:1,category:'Other'},{n:2,category:'Other'},{n:3,category:'Other'}])" \
  "lists.groupByCategory([{n:1,category:'Produce'},{n:2,category:''},{n:3,category:' Dairy '},{n:4,category:'Pantry'},{n:5,category:'Dairy'},{n:6,category:'apples'},{n:7,category:'Bakery'},{n:8,category:'Other'}]).map(g => g.category + ': ' + g.items.map(i => i.n).join(','))" \
  "lists.groupByCategory([])" "lists.groupByCategory([{category:'   '}])"
```

| # | Expression | Expected | What it proves |
|---|---|---|---|
| 1 | `lists.formatDate('2026-11-13T10:00:00')` | `"Nov 13, 2026"` | `Mon D, YYYY`, English |
| 2 | `lists.formatDate('2026-01-05T12:00:00')` | `"Jan 5, 2026"` | no leading zero on the day |
| 3 | `lists.formatDate('2025-12-31T23:59:59')` | `"Dec 31, 2025"` | last second of a day is still that day (local time) |
| 4 | `lists.formatDate('2026-03-09T08:15:00')` | `"Mar 9, 2026"` | no offset: local time (spec example) |
| 5 | `lists.formatDate('')` | `""` | not a date: empty string, no exception |
| 6 | `lists.formatDate('not a date')` | `""` | the same (the comparison view's `formatDateTime` would return the text unchanged) |
| 7 | `lists.formatDate('2026-02-30T10:00:00')` | `"Mar 2, 2026"` | **for information**: `new Date` rolls an impossible day over instead of refusing it, so it counts as a date (D-262). The API never sends one |
| 8 | `lists.formatQuantity(2)` | `"2"` | whole number: no point, no zeros |
| 9 | `lists.formatQuantity(1.5)` | `"1.5"` | |
| 10 | `lists.formatQuantity(0.333333)` | `"0.333"` | three decimals at most |
| 11 | `lists.formatQuantity(1.2346)` | `"1.235"` | rounded, not cut |
| 12 | `lists.formatQuantity(2.0004)` | `"2"` | rounds to a whole number: no `"2.000"` |
| 13 | `lists.formatQuantity(0.2501)` | `"0.25"` | trailing zero dropped |
| 14 | `lists.formatQuantity(1234.5678)` | `"1234.568"` | no thousands separator |
| 15 | `lists.formatQuantity(-1.5)` | `"-1.5"` | the sign is kept |
| 16 | `lists.formatQuantity(0.0004)` | `"0"` | rounds to nothing |
| 17 | `lists.formatQuantity(-0.0001)` | `"0"` | never `"-0"` |
| 18 | `lists.formatQuantity(1.2345)` | `"1.235"` | the spec's `Math.round` formula (`toFixed(3)` would give `"1.234"`) |
| 19 | `formatQuantity(0.333333)` | `"0.33"` | the **comparison view's** function, for contrast: two decimals |
| 20 | `lists.groupByCategory([...three items of 'Other'])` | `[{"category":"Other","items":[{"n":1,...},{"n":2,...},{"n":3,...}]}]` | a list whose only category is "Other": one group, every item, in order |
| 21 | the eight-item example | `["apples: 6","Bakery: 7","Dairy: 3,5","Pantry: 4","Produce: 1","Other: 2,8"]` | alphabetical with `localeCompare` ("apples" before "Bakery"); `" Dairy "` joins `"Dairy"`; blank and `"Other"` are one group, last, although "Pantry" and "Produce" sort after it; items keep their order |
| 22 | `lists.groupByCategory([])` | `[]` | no items, no groups |
| 23 | `lists.groupByCategory([{category:'   '}])` | `[{"category":"Other","items":[{"category":"   "}]}]` | a blank category is "Other"; the item itself keeps its own category |

### M55.3 Other time zones and locales

This machine runs in UTC with the `en-US` locale, where neither mistake shows. Run the same calls in two
far-apart zones with a non-English locale:

```bash
for env in "Pacific/Pago_Pago sv_SE.UTF-8" "Pacific/Kiritimati de_DE.UTF-8"; do set -- $env; echo "TZ=$1 LC_ALL=$2"
  TZ=$1 LC_ALL=$2 LANG=$2 npx tsx tests/manual/try.ts "lists.formatDate('2026-11-13T03:00:00Z')" "lists.formatDate('2026-03-09T08:15:00')" \
  "new Date('2026-11-13T03:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })" \
  "lists.groupByCategory(['Zucchini', 'Ägg', ''].map(category => ({ category }))).map(g => g.category)" \
  "['Zucchini', 'Ägg'].sort((a, b) => a.localeCompare(b))"; done
```

Expected:

| Expression | Pago Pago (UTC-11), `sv_SE` | Kiritimati (UTC+14), `de_DE` | What it proves |
|---|---|---|---|
| `lists.formatDate('2026-11-13T03:00:00Z')` | `"Nov 12, 2026"` | `"Nov 13, 2026"` | an instant is shown on its **local** day, in English |
| `lists.formatDate('2026-03-09T08:15:00')` | `"Mar 9, 2026"` | `"Mar 9, 2026"` | no offset: the same wall-clock day everywhere |
| `new Date(...).toLocaleDateString(undefined, ...)` | `"12 nov. 2026"` | `"13. Nov. 2026"` | the trap: without a fixed locale the date follows the machine |
| `lists.groupByCategory([...]).map(g => g.category)` | `["Ägg","Zucchini","Other"]` | `["Ägg","Zucchini","Other"]` | the en-US order everywhere (D-258) |
| `['Zucchini', 'Ägg'].sort((a, b) => a.localeCompare(b))` | `["Zucchini","Ägg"]` | `["Ägg","Zucchini"]` | the trap: a bare `localeCompare` follows the machine (Swedish puts Ä after Z) |

### M55.4 In the browser

Not visible yet. The helpers are used by `ListDetailPage` (`groupByCategory`, on every render) and by the
stubs `ListCard` (`formatDate`), `ImportPreview` and `ListItemRow` (`formatQuantity`). What was checked
(`npm run build`, `npm start`, headless Chromium from the global Playwright, demo user; script
`logs/tests/ui/lists-step1-check.cjs`, git-ignored): both `/lists` and `/lists/<Weekly basics id>` still show
"Something went wrong" with `Error: not implemented (1 arguments)` in the console. Every stub gives that
message, so the stop was located in the built bundle: on `/lists` the throwing function is the one rendered
as `jsx(F,{list:...})`, `ListCard`; on `/lists/:id` it is the one rendered as `jsx(It,{item:...})`,
`ListItemRow`, so `groupByCategory`, which runs before it on every render, no longer stops the page.
The page check with real content comes with those steps.

### M55.5 Deliberate bugs

```bash
bash tests/run-logged.sh lists-view-mutations node tests/manual/lists-view-mutations.mjs
```

Expected: every line `caught`, and a last line `38 caught; survivors: 0; patterns not found or broken: 0`
(after step 1: 10 bugs in `formatDate`, 10 in `formatQuantity`, 18 in `groupByCategory`; the script grows
with each step of the iteration). About 5 minutes; run it in the background when a tool has a time limit, and
check `git diff` afterwards. Three bugs are caught **only** by the child-process block (D-263): "the
runtime's locale", "shown in UTC" and "localeCompare in the runtime's locale". Checked by running all 38
with that block left out (`--unit-cmd "npx jest --selectProjects unit src/components/shopping-list/__tests__/format.test.ts
-t '^(?!time zones and locales)'"`): exactly those three survive (in this machine's UTC and `en-US` they
change nothing). "Read as a calendar date" is caught in-process too, by the invalid-date test
(`2026-13-01T00:00:00` would become `Jan 1, 2027`).
`--unit-cmd true --web-cmd true` is a dry run that only checks every pattern and mutant.

## M56. Trip form checks: `settings/tripValidation.ts` (client, iteration 3, step 2)

Spec: TECH_SPEC 7.3.2. File: `src/components/settings/tripValidation.ts`. Tests:
`src/components/settings/__tests__/tripValidation.test.ts` (unit, 98). Decisions D-265 to D-267. The function
checks the **text** typed in the trip form (`TripSettingsSection`, on `/settings`); `homeFromDraft` turns a
valid draft's coordinates into the `home` that is saved.

### M56.1 Automated

```bash
bash tests/run-logged.sh trip-validation npx jest src/components/settings/__tests__/tripValidation.test.ts
npx tsc --noEmit --strict --noUnusedLocals --noUnusedParameters --jsx react-jsx --esModuleInterop \
  --isolatedModules --skipLibCheck --module commonjs --moduleResolution node --target es2022 \
  --lib es2023,dom,dom.iterable --types node,jest \
  src/components/shopping-list/__tests__/*.ts src/components/settings/__tests__/*.ts tests/setup-web.ts
```

Expected: **1 suite, 98 tests passed** in about 1 s; the type check exits 0 with no output. (Lint found one
problem in this step's first version of the tests: a number literal that JavaScript cannot hold exactly.)

### M56.2 The values

Every case asked for: blank and non-numeric max stores, 0, 9, 2.5, 8; a negative and a blank cost; one
coordinate alone, out of range, at the limits; both blank; `homeFromDraft` blank and valid.

```bash
V="travelCostPerKm: '0.35', lat: '', lng: ''"; npx tsx tests/manual/try.ts \
 "validateTrip({ maxStores: '', $V })" "validateTrip({ maxStores: '   ', $V })" "validateTrip({ maxStores: 'three', $V })" \
 "validateTrip({ maxStores: '0', $V })" "validateTrip({ maxStores: '9', $V })" "validateTrip({ maxStores: '2.5', $V })" "validateTrip({ maxStores: '8', $V })" "validateTrip({ maxStores: '1', $V })" \
 "validateTrip({ maxStores: '3', travelCostPerKm: '-0.1', lat: '', lng: '' })" "validateTrip({ maxStores: '3', travelCostPerKm: '', lat: '', lng: '' })" "validateTrip({ maxStores: '3', travelCostPerKm: '  ', lat: '', lng: '' })" "validateTrip({ maxStores: '3', travelCostPerKm: '0', lat: '', lng: '' })" \
 "validateTrip({ maxStores: '3', travelCostPerKm: '0', lat: '12.5', lng: '' })" "validateTrip({ maxStores: '3', travelCostPerKm: '0', lat: '', lng: '7' })" \
 "validateTrip({ maxStores: '3', travelCostPerKm: '0', lat: '90.0001', lng: '0' })" "validateTrip({ maxStores: '3', travelCostPerKm: '0', lat: '0', lng: '-180.0001' })" \
 "validateTrip({ maxStores: '3', travelCostPerKm: '0', lat: '-90', lng: '180' })" "validateTrip({ maxStores: '3', travelCostPerKm: '0', lat: '90', lng: '-180' })" \
 "validateTrip({ maxStores: '3', travelCostPerKm: '0', lat: 'north', lng: '0' })" \
 "validateTrip({ maxStores: '3', travelCostPerKm: '0', lat: '  ', lng: '' })" \
 "validateTrip({ maxStores: '0', travelCostPerKm: '-1', lat: '100', lng: '' })" \
 "homeFromDraft({ maxStores: '3', travelCostPerKm: '0', lat: '', lng: '' })" "homeFromDraft({ maxStores: '3', travelCostPerKm: '0', lat: '  ', lng: ' ' })" \
 "homeFromDraft({ maxStores: '3', travelCostPerKm: '0', lat: ' 12.5 ', lng: ' 7 ' })" "homeFromDraft({ maxStores: '3', travelCostPerKm: '0', lat: '0', lng: '0' })" \
 "validateTrip({ maxStores: '0x8', $V })"
```

| # | Draft (what changes) | Expected | What it proves |
|---|---|---|---|
| 1 | max stores `''` | `{"maxStores":"Enter a whole number from 1 to 8."}` | blank is wrong, and only that key |
| 2 | max stores `'   '` | the same | spaces are blank, never 0 |
| 3 | max stores `'three'` | the same | not a number |
| 4 | max stores `'0'` | the same | below 1 |
| 5 | max stores `'9'` | the same | above 8 |
| 6 | max stores `'2.5'` | the same | not whole |
| 7 | max stores `'8'` | `{}` | the upper limit is valid |
| 8 | max stores `'1'` | `{}` | the lower limit is valid |
| 9 | cost `'-0.1'` | `{"travelCostPerKm":"Enter 0 or more."}` | negative |
| 10 | cost `''` | the same | blank |
| 11 | cost `'  '` | the same | spaces: `Number('  ')` is 0, but a blank is never 0 |
| 12 | cost `'0'` | `{}` | free travel is valid |
| 13 | latitude `'12.5'` alone | `{"lng":"Enter a longitude, or clear both fields."}` | the two go together |
| 14 | longitude `'7'` alone | `{"lat":"Enter a latitude, or clear both fields."}` | the same the other way |
| 15 | latitude `'90.0001'` | `{"lat":"Latitude is a number from -90 to 90."}` | just out of range |
| 16 | longitude `'-180.0001'` | `{"lng":"Longitude is a number from -180 to 180."}` | just out of range |
| 17 | `'-90'`, `'180'` | `{}` | the limits are valid |
| 18 | `'90'`, `'-180'` | `{}` | the other limits |
| 19 | latitude `'north'` | `{"lat":"Latitude is a number from -90 to 90."}` | not a number: the range message |
| 20 | latitude `'  '`, longitude `''` | `{}` | both blank: no home, no error |
| 21 | the spec example `'0'`, `'-1'`, `'100'`, `''` | all four: `maxStores`, `travelCostPerKm`, `lat` (range), `lng` (missing) | every field checked, every problem reported |
| 22 | `homeFromDraft`, both `''` | `null` | no home location |
| 23 | `homeFromDraft`, `'  '` and `' '` | `null` | spaces are blank |
| 24 | `homeFromDraft`, `' 12.5 '` and `' 7 '` | `{"lat":12.5,"lng":7}` | numbers, spaces ignored |
| 25 | `homeFromDraft`, `'0'` and `'0'` | `{"lat":0,"lng":0}` | zero coordinates are a place, not "no home" |
| 26 | max stores `'0x8'` | `{}` | **for information**: `Number` reads hexadecimal, so the spec's rule accepts it (D-266); the page's number field never sends it |

### M56.3 The real page

`/settings` no longer stops on "Something went wrong". With the server running (`npm run build`,
`npm start` with `DATABASE_URL`, `JWT_SECRET` and `PRICE_SYNC_INTERVAL_MINUTES=0`), by hand: sign in as
`demo@grocerysave.test` / `$DEMO_PASSWORD`, open **Settings**, and in **Trip settings**:

| # | Do | Expected |
|---|---|---|
| 1 | Look at the fields | `3`, `0`, `29.2`, `-81.045` (the demo preferences); no message; **Save changes** enabled |
| 2 | Empty **Most stores per trip**, then type `0`, `9`, `2.5` | under the field: `Enter a whole number from 1 to 8.`; **Save changes** disabled each time |
| 3 | Type `8` | the message goes, Save enabled |
| 4 | **Travel cost per km ($)**: `-1`, then empty | `Enter 0 or more.`, Save disabled; then `0`: gone |
| 5 | Latitude `12.5`, Longitude empty | under Longitude: `Enter a longitude, or clear both fields.` |
| 6 | Latitude empty, Longitude `7` | under Latitude: `Enter a latitude, or clear both fields.` |
| 7 | Latitude `100`, Longitude empty | both messages: `Latitude is a number from -90 to 90.` and the longitude one |
| 8 | `-90` and `180` | no message (the limits) |
| 9 | `90.5` and `-180.5` | both range messages; both fields marked invalid (red border) |
| 10 | `4`, `0.35`, `40.7128`, `-74.006`, **Save changes** | `Saved`; reload: the same four values |
| 11 | **Clear**, **Save changes** | `Saved`; reload: both coordinates empty (no home) |
| 12 | Put the demo values back (`3`, `0`, `29.2`, `-81.045`) and save | as at the start |

Checked in headless Chromium (global Playwright, not a project dependency) with
`node logs/tests/ui/settings-trip-check.cjs` (git-ignored; it restores the demo preferences itself), output
in `logs/tests/ui/settings-trip-check.out`: every row as above; after row 10 the server holds
`{"maxStores":4,"travelCostPerKm":0.35,"home":{"lat":40.7128,"lng":-74.006}}`, after row 11 `home: null`, after a
reload both fields are `""`. The only console error is the known missing `/vite.svg` (404), found in client
iteration 2. A browser does not let you type letters into these number fields, so rows 3 and 19 of M56.2 cannot be
reproduced on the page; they are covered by the tests.

**Known gap (reported, D-266 note), closed in step 3 (D-268)**: a cost above 99,999,999.99 used to pass the form
and then fail on the server; the form now refuses it with `Enter 99,999,999.99 or less.` (M57.5).

### M56.4 Times in the user's time zone (D-265)

Timestamps are stamped by Postgres and sent as UTC instants; the browser shows them on its own local day. To
see the raw value and what four time zones make of it:

```bash
TOKEN=$(curl -s -X POST localhost:3001/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"demo@grocerysave.test","password":"'"$DEMO_PASSWORD"'"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
AT=$(curl -s localhost:3001/api/lists -H "Authorization: Bearer $TOKEN" | node -pe 'JSON.parse(require("fs").readFileSync(0))[0].updatedAt')
echo "$AT"
for tz in America/Los_Angeles Asia/Kolkata; do TZ=$tz npx tsx tests/manual/try.ts "lists.formatDate('$AT')"; done
```

Expected: `$AT` ends in `Z` (UTC), for example `2026-12-03T21:01:07.186Z` right after `npm run db:reset`; each
zone prints the local calendar day of that instant (for that value: `Dec 3, 2026` in Los Angeles, `Dec 4, 2026`
in Kolkata). The list cards that show it on a page come with `ListCard` (next steps).

### M56.5 Deliberate bugs

```bash
bash tests/run-logged.sh trip-mutations node tests/manual/lists-view-mutations.mjs --only settings
```

Expected: `33 caught; survivors: 0; patterns not found or broken: 0`, about 2 minutes. The whole script is now
71 bugs (38 of M55.5 and these 33). One bug, "a valid field gets an undefined key", is caught only because the
tests use `toStrictEqual` (D-267). An equivalent change was found while writing the bugs and removed from the
code instead: the `Number.isFinite` inside the coordinate range check could not change any result (`NaN`
fails every comparison and the infinities are out of range), so it was dropped.

## M57. The deals table: `comparison/DealsList.tsx`, and the travel cost limit (client, iteration 3, step 3)

Spec: TECH_SPEC 7.3.6, decisions D-259 and D-269 to D-271; the limit: D-268 (a deviation from 7.3.2). Files:
`src/components/comparison/DealsList.tsx`, `src/components/settings/tripValidation.ts`. Tests:
`src/components/comparison/__tests__/DealsList.test.tsx` (web, 35), `src/components/settings/__tests__/tripValidation.test.ts`
(unit, now 108).

### M57.1 Automated

```bash
bash tests/run-logged.sh deals-list npx jest src/components/comparison/__tests__/DealsList.test.tsx
bash tests/run-logged.sh trip-validation npx jest src/components/settings/__tests__/tripValidation.test.ts
npx tsc --noEmit --strict --noUnusedLocals --noUnusedParameters --jsx react-jsx --esModuleInterop \
  --isolatedModules --skipLibCheck --module commonjs --moduleResolution node --target es2022 \
  --lib es2023,dom,dom.iterable --types node,jest \
  src/components/shopping-list/__tests__/*.ts src/components/settings/__tests__/*.ts \
  src/components/comparison/__tests__/DealsList.test.tsx tests/setup-web.ts
```

Expected: **35 passed** in about 6 s (two of them start `tsx` in another time zone, about 2 s each, D-271);
**108 passed**; the type check exits 0 with no output. Every `DealsList` test also fails if React logs an error
(a duplicate key, for example).

What the 35 cover, in the groups asked for:

| Group | Tests |
|---|---|
| The table | named `Current deals, sorted by price drop`; the six column headers `Product`, `Store`, `Was`, `Now`, `Drop`, `Since` in order; inside the focusable region `Deals table` (D-270) |
| No deals | the table, its caption and the six headers are still there, with **only the header row**: no row header, no cell |
| One deal | one body row; the row header is the product; the cells, in order, `Sunrise Market Harbor View`, `Was $4.69`, `Now $4.01`, `Down 14.50%`, `Nov 9, 2026` (a real deal of the demo data), each also found by `getByRole('cell', { name })` |
| On sale / not | on sale: `ON SALE` inside the row header, the header still **named** `Cola` and **described** `ON SALE` (D-259); not on sale: no "on sale" text anywhere in the row; one of each: the badge only in the first row; the badge is never in a cell |
| Order | the demo user's nine deals **given largest drop first come out in the order given**; given in another order, they come out largest first; equal drops keep the order given (`Zucchini`, `Apples`, `Milk`, not alphabetical); 100 before 19.8 before 9.5 (numbers, not text); by percentage, not money saved; the array received is not modified (a frozen array works); new props redraw; two identical deals give two rows without a warning |
| Formats | `Was $1,234.50`, `Was $1.01` (1.005), `Now $10,500.10`; `Down 19.80%`, `Down 14.50%`, `Down 2.68%` (2.675), `Down 100.00%`; dates `Jan 5, 2026`, `Feb 29, 2024`; the prefixes are the cells' own text, not an `aria-label` |
| Time zones | in Pago Pago (UTC-11) and Kiritimati (UTC+14), `2026-01-05` is still `Jan 5, 2026` (D-271) |

### M57.2 The real page

With the server running (M56.3), sign in as `demo@grocerysave.test` / `$DEMO_PASSWORD` and open **Deals**.

| # | Look at | Expected |
|---|---|---|
| 1 | **Current deals** | a table of nine rows: Chicken Breast 2 lb, Butter 1 lb, Salmon Fillet 1 lb, Large Eggs dozen, Toilet Paper 12 rolls, Whole Milk 1 gal, Cheddar Cheese 1 lb, Pasta Sauce 24 oz, Bananas 1 lb (largest drop first; the API sends them in this order too) |
| 2 | The first row | `Chicken Breast 2 lb` with a red `ON SALE` pill, `Corner Co-op Mill Lane`, `$11.49` struck through, **`$9.13`**, a green `↘ 20.54%`, `Nov 9, 2026` |
| 3 | The badges | `ON SALE` on the first six rows only |
| 4 | The words "Was", "Now", "Down" | **not visible** anywhere in the table (the column headers say it); a screen reader reads them |
| 5 | Narrow the window to a phone (390 px, or the browser's device mode) | the page does not scroll sideways; the table does, inside its frame; when it is scrolled right the **Product column stays** and Drop and Since appear next to it (D-270) |
| 6 | Press Tab until the table frame has a green focus ring, then the right arrow key | the table scrolls sideways |
| 7 | A user with no lists (register one) | **Deals**: "No deals right now" and its explanation, and **no table**: `DealsPage` shows its own empty panel and only renders `DealsList` when there is at least one deal. (`DealsList` with no deals, which the spec defines, is covered by the tests only.) |

Checked in headless Chromium (global Playwright) with `node logs/tests/ui/deals-check.cjs` (git-ignored), output
in `logs/tests/ui/deals-check.out`, screenshots `deals-1280.png`, `deals-390.png` and `deals-390-scrolled.png`:
all rows as above. Chromium's accessibility tree for the first row: `rowheader "Chicken Breast 2 lb"`, `cell
"Corner Co-op Mill Lane"`, `cell "Was $11.49"`, `cell "Now $9.13"`, `cell "Down 20.54%"`, `cell "Nov 9, 2026"`,
and the header's `aria-describedby` text `ON SALE`; the hidden prefixes measure 1 x 1 px. Widths: at 1280 px the
table fits (1214 px); at 390 px the page is 390 px and the table 641 px inside a 356 px frame; Tab, then the right
arrow moved it 80 px. No page error; the only console error is the known `/vite.svg` 404. The script registers a
throw-away user for row 7; remove it afterwards with
`psql -h localhost -U postgres grocerysave -c "DELETE FROM users WHERE email LIKE 'deals-empty-%@grocerysave.test'"`.

Found in that check and fixed in this step: at 390 px the frame happened to end exactly at the edge of the Was
column, so the table **looked complete** with Now and Drop off-screen; the Product column is now sticky (D-270).
Still true: nothing on screen says that the table scrolls (see the open points of D-270).

### M57.3 The values

```bash
npx tsx tests/manual/try.ts "formatMoney(11.49)" "formatPct(20.539599651871193)" "formatFeedDate('2026-11-09')"
```

Expected `"$11.49"`, `"20.54%"`, `"Nov 9, 2026"`: what the first demo row shows (the deal's unrounded drop, as the
API sends it, is shown with two decimals).

### M57.4 Deliberate bugs (`DealsList`)

```bash
bash tests/run-logged.sh deals-mutations node tests/manual/lists-view-mutations.mjs --only deals
```

Expected: `34 caught; survivors: 0; patterns not found or broken: 0`, about 6 minutes. One bug, "the feed date read
as a UTC instant", is caught **only** by the Pago Pago child process (checked: without the two time-zone tests the
other 33 pass with it; Kiritimati, east of UTC, shows the right day either way).

### M57.5 The travel cost limit (D-268)

```bash
V="maxStores: '3', lat: '', lng: ''"; npx tsx tests/manual/try.ts "validateTrip({ $V, travelCostPerKm: '99999999.99' })" \
  "validateTrip({ $V, travelCostPerKm: '99999999.991' })" "validateTrip({ $V, travelCostPerKm: '1e9' })" \
  "validateTrip({ $V, travelCostPerKm: '-1' })" "validateTrip({ $V, travelCostPerKm: 'Infinity' })"
```

| Cost | Expected | What it proves |
|---|---|---|
| `'99999999.99'` | `{}` | the server's largest cost is valid |
| `'99999999.991'` | `{"travelCostPerKm":"Enter 99,999,999.99 or less."}` | compared before rounding, like the server |
| `'1e9'` | the same | |
| `'-1'` | `{"travelCostPerKm":"Enter 0 or more."}` | negatives keep the spec message |
| `'Infinity'` | `{"travelCostPerKm":"Enter 0 or more."}` | not finite: the spec message (7.3.2 asks for a finite number) |

On the page (**Settings**, **Trip settings**, **Travel cost per km ($)**): `100000000` and `99999999.991` show
`Enter 99,999,999.99 or less.` with **Save changes** disabled; `99999999.99` is accepted and saved, and the server
stores `99999999.99`. Put the demo value (`0`) back afterwards. Checked with
`node logs/tests/ui/settings-cost-limit-check.cjs` (it restores the value itself), output in
`logs/tests/ui/settings-cost-limit-check.out`.

Deliberate bugs: `node tests/manual/lists-view-mutations.mjs --only settings` now plants 39 (six for the limit:
no limit, the maximum itself refused, rounding first, another limit, the wrong message, and Infinity given the
too-high message); expected `39 caught; survivors: 0`.

## M58. The list card: `shopping-list/ListCard.tsx` (client, iteration 3, step 4)

Spec: TECH_SPEC 7.3.3, decisions D-265, D-272 to D-274. File: `src/components/shopping-list/ListCard.tsx`. Tests:
`src/components/shopping-list/__tests__/ListCard.test.tsx` (web, 50). The lists page (`/lists`) renders again: it
stopped on this stub since the start of the client.

### M58.1 Automated

```bash
bash tests/run-logged.sh list-card npx jest src/components/shopping-list/__tests__/ListCard.test.tsx
npx tsc --noEmit --strict --noUnusedLocals --noUnusedParameters --jsx react-jsx --esModuleInterop \
  --isolatedModules --skipLibCheck --module commonjs --moduleResolution node --target es2022 \
  --lib es2023,dom,dom.iterable --types node,jest \
  src/components/shopping-list/__tests__/*.ts src/components/shopping-list/__tests__/ListCard.test.tsx \
  src/components/settings/__tests__/*.ts src/components/comparison/__tests__/DealsList.test.tsx tests/setup-web.ts
```

Expected: **50 passed** in about 8 s (two start `tsx` in another time zone, about 1 to 2 s each, D-274); the type
check exits 0 (in this step it caught three type errors in the first version of the test file, which Jest runs
without type checks, D-238). Any React warning fails the test that caused it.

| Group | What is checked |
|---|---|
| Name, date, badge | a level-3 heading whose text is the name, holding a link to `/lists/list-1`; the card is an article named by the list; `Updated Mar 9, 2026` as one text; `Shared · Smith family` as one text; just `Shared` for a missing or empty household name; **no** "Shared" text at all for a list that is not shared, even when a household name is passed |
| Counts and progress | `4 items · 1 done` / `25%`, `1 item · 0 done` / `0%`, `3 items · 2 done` / `67%`, `8 items · 1 done` / `13%` (12.5 rounds up), `0 items · 0 done` / `0%`; completed items counted wherever they are; the progress bar named `Weekly basics progress`, 0 to 100, at the percentage |
| Preview | the first three names, each its own text, in list order (not sorted); `+4 more` for seven items, `+1 more` for four, nothing for three or fewer; `No items yet` for an empty list |
| Links | `Open` to `/lists/<id>`, `Compare` to `/compare?list=<id>`, `Plan` to `/plan?list=<id>`; following Compare navigates there |
| Deleting | **without `canDelete` no button at all**, even while "deleting"; with it, `Delete Weekly basics` only; **the first click does not call `onDelete`**: it shows `Confirm deleting Weekly basics` (its visible text `Delete`) and `Cancel`; **the second click calls `onDelete` once, with the very list object received**; Cancel calls nothing and brings Delete back; after a Cancel it still takes two clicks; while `deleting`, confirm is disabled and `aria-busy="true"` and Cancel disabled, and the card **stays** in confirmation mode; a click on the busy confirm does nothing; if the deletion fails (`deleting` back to false) the question stays with both buttons usable; two cards keep separate confirmations |
| Keyboard (D-272) | Enter on Delete moves the focus to Cancel; Enter twice does not delete (the focus is back on Delete); Tab from Cancel reaches confirm and Enter there deletes; nothing takes the focus on first render |
| Time zones (D-265, D-274) | the server time `2026-12-03T21:01:07.186Z` shows `Updated Dec 3, 2026` in Los Angeles and `Updated Dec 4, 2026` in Kolkata |

### M58.2 The real page

With the server running (M56.3). Sign in as `demo@grocerysave.test` / `$DEMO_PASSWORD`; **Lists** opens `/lists`.

| # | Do / look at | Expected |
|---|---|---|
| 1 | The two cards | **Weekly basics**: `Updated Dec 3, 2026` (the day of the last `npm run db:reset`, in your time zone), `16 items · 0 done`, `0%`, an empty bar, `Milk`, `Olive oil`, `Chicken breast`, `+13 more`; no badge. **Party supplies**: a blue `Shared · Demo household` badge, `6 items · 0 done`, `Tortilla chips`, `Cola`, `Sparkling water`, `+3 more` |
| 2 | Click the list name, then **Back**; **Open**, **Compare**, **Plan** | the list page; the comparison and the plan of that list |
| 3 | **Delete** on a list you do not want to lose (create one first: **New shopping list**, any name, then **My lists**) | nothing is deleted: "Delete this list?", **Cancel** and a red **Delete** appear |
| 4 | **Cancel** | back to the single **Delete** |
| 5 | **Delete**, then the red **Delete** | a toast `"<name>" was removed.`; the card disappears; reload: still gone |
| 6 | With the keyboard: Tab to **Delete** of a card, Enter, Enter | after the first Enter the focus ring is on **Cancel**; the second Enter cancels and the focus is back on **Delete**; nothing deleted |
| 7 | Sign out; sign in as `partner@grocerysave.test` / `$DEMO_PASSWORD` | one card, **Party supplies**, shared with Demo household, with **no Delete** (the partner does not own it) |
| 8 | A phone-sized window (390 px) | the cards stack; the page does not scroll sideways; in confirmation mode the prompt and both buttons fit on the card |

Checked in headless Chromium (global Playwright) with `node logs/tests/ui/lists-check.cjs` (git-ignored; it creates
and deletes its own throw-away list), output in `logs/tests/ui/lists-check.out`, screenshots `lists-1280.png`,
`lists-390.png`, `listcard-confirm-390.png`: every row as above (the accessible names: the articles `Weekly basics`
and `Party supplies`, the bars `Weekly basics progress` and `Party supplies progress`, the buttons `Delete Weekly
basics` and `Delete Party supplies` for the demo user, none for the partner). Keyboard: after Enter the focus was on
`Cancel`, after the second Enter on `Delete Throw-away ...`, and the list was still on the server; after Delete and
confirm, the toast, the card gone and `GET /api/lists` without it. Pages 390 and 1280 px wide at 390 and 1280 px. No
page error; the only console error is the known `/vite.svg` 404.

### M58.3 The date in your time zone (D-265)

The update time is the server's (a UTC instant); the page shows it on the day of the **browser's** time zone. In
Chromium the zone can be changed without changing the machine: DevTools, the three-dot menu, **More tools**,
**Sensors**, **Location**: choose the preset "San Francisco" (America/Los_Angeles), reload `/lists`, then "Mumbai"
(Asia/Kolkata) and reload again ("No override" uses the machine's own zone). Right after `npm run db:reset` at 21:01
UTC, as here, the cards read `Updated Dec 3, 2026` with San Francisco and `Updated Dec 4, 2026` with Mumbai. (Which day you see depends on the time of your reset: the day changes only for resets late or
early in the UTC day.) The check script does the same with Playwright's `timezoneId`: `America/Los_Angeles` gives
`Updated Dec 3, 2026`, `Asia/Kolkata` gives `Updated Dec 4, 2026` for the server time `2026-12-03T21:01:07.186Z`.

### M58.4 Deliberate bugs

```bash
bash tests/run-logged.sh listcard-mutations node tests/manual/lists-view-mutations.mjs --only web
```

Expected: `38 caught; survivors: 0; patterns not found or broken: 0`, about 7 minutes. Most concern the two-step
delete: the first click calling `onDelete` (before or instead of asking), confirm calling it twice, with a copy of the
list or with its id, confirm or Cancel doing the other's job, the confirmation left when `deleting` turns true, Cancel
usable while deleting, the confirm button disabled but not busy, the focus moves (D-272). One bug, "Updated shown in
UTC", is caught **only** by the Kolkata child process (checked: without the two time-zone tests the other 48 pass with
it).

### M58.5 The deals table held sideways (the product owner's question)

```bash
node logs/tests/ui/deals-landscape-check.cjs      # with npm start running
```

Expected (`logs/tests/ui/deals-landscape-check.out`): upright, the table (641 px) scrolls on every phone size; sideways
it **fits** at 740 x 360, 844 x 390 and 932 x 430, and is 24 px too wide at 667 x 375 (iPhone SE). By hand: open
**Deals** on a phone, or in Chromium's device mode with a phone selected, and press the rotate button: every column is
visible. See the step-4 note in DECISIONS for why the table is not drawn rotated.

## M59. The import preview: `shopping-list/ImportPreview.tsx`, and the deals table on a phone (client, iteration 3, step 5)

Spec: TECH_SPEC 7.3.4, decisions D-275 and D-276. Files: `src/components/shopping-list/ImportPreview.tsx`,
`src/components/comparison/DealsList.tsx`. Tests: `src/components/shopping-list/__tests__/ImportPreview.test.tsx` (web,
38), `src/components/comparison/__tests__/DealsList.test.tsx` (web, now 38).

### M59.1 Automated

```bash
bash tests/run-logged.sh import-preview npx jest src/components/shopping-list/__tests__/ImportPreview.test.tsx
bash tests/run-logged.sh deals-list npx jest src/components/comparison/__tests__/DealsList.test.tsx
npx tsc --noEmit --strict --noUnusedLocals --noUnusedParameters --jsx react-jsx --esModuleInterop \
  --isolatedModules --skipLibCheck --module commonjs --moduleResolution node --target es2022 \
  --lib es2023,dom,dom.iterable --types node,jest \
  src/components/shopping-list/__tests__/*.ts src/components/shopping-list/__tests__/ListCard.test.tsx \
  src/components/shopping-list/__tests__/ImportPreview.test.tsx src/components/settings/__tests__/*.ts \
  src/components/comparison/__tests__/DealsList.test.tsx tests/setup-web.ts
```

Expected: **38 passed** (about 4 s) and **38 passed**; the type check exits 0. The `ImportPreview` tests, by the cases
asked for:

| Case | What is checked |
|---|---|
| No items | `null`: only `Preview unavailable. You can still upload; the server reads the list itself.`, no table; `[]`: only `Nothing to import yet.`, no table, no "found"; each without the other message |
| A few items | `3 items found`, `1 item found`; the table `Preview of the items that will be added` with `Item`, `Qty`, `Unit`, `Note`; one header row plus one row per item **in input order**; each row **exactly four cells**, the name a cell and not a row header: `Milk`, `2`, `l`, `` / `Bread`, `1`, `each`, `whole wheat` / `Apples`, `1.5`, `kg`, ``; no overflow text; the array is not modified; two identical lines give two rows; new items redraw |
| A note | the spec's two examples (`Flour`, `0.333`, `kg`, `plain`; `Chicken breast`, `1.5`, `lb`, and an empty cell); a note with punctuation as given; only the item with a note has text in that column |
| Exactly 100 | `100 items found`, 101 rows (header + 100), `Item 100` shown, **no** `more not shown` text (and 99: none either) |
| 101 | `101 items found`, still 101 rows, `Item 100` shown and `Item 101` not, **`...and 1 more not shown.`**; 130 gives `...and 30 more not shown.`; 102 gives exactly `...and 2 more not shown.` with three plain dots, no `…`; the 100 rows are the first 100 |
| Fractional quantities | `0.333333` -> `0.333`, `1.5`, `0.25`, `2.0004` -> `2`, `1.2346` -> `1.235`, 1/3 -> `0.333`, 2/3 -> `0.667`, 0.1 + 0.2 -> `0.3`, `1234.5678` -> `1234.568` (no separator: the list helpers' `formatQuantity`, not the comparison view's) |
| D-276 | the summary is a `status`, and the same element in all three states; the table is not inside it; the table scrolls in a focusable region `Import preview`; no region when there is nothing to show |

The three new `DealsList` tests check the phone hint (D-275): its exact text, once; `aria-hidden="true"`; outside the
scrolling frame.

### M59.2 The real pages

With the server running (M56.3), signed in as the demo user.

**Import preview.** `/lists/:id` still stops on the `ListItemRow` stub when a list has items, so use an **empty**
list: **Lists**, **New shopping list**, any name, **Create list**. The list page opens; in **Add many at once**,
**Type or paste**:

| # | Type | Expected below the box |
|---|---|---|
| 1 | nothing | no preview |
| 2 | `2 lbs chicken breast`, `milk x2`, `0.333333 kg flour (plain)`, `bread (whole wheat)` (four lines) | `4 items found` and a table `ITEM QTY UNIT NOTE`: `chicken breast 2 lb`, `milk 2 each`, `flour 0.333 kg plain`, `bread 1 each whole wheat` |
| 3 | 100 lines (`item 1` to `item 100`) | `100 items found`; the table scrolls inside a frame about ten rows high; no "more not shown" |
| 4 | one line more (101) | `101 items found` and `...and 1 more not shown.` under the frame; the last row is `item 100` |
| 5 | 130 lines | `130 items found`, `...and 30 more not shown.` |
| 6 | clear the box | the preview goes |
| 7 | **Upload CSV**, a file with the header `name,quantity,unit,note` and 101 rows, the first `Thing 1,0.333333,kg,plain` | `101 items found`, first row `Thing 1 0.333 kg plain`, `...and 1 more not shown.` |
| 8 | A phone-sized window (390 px) | the preview fits the width; long names and notes wrap |

Do not press **Add to list** on this list yet (its items would stop the page on the `ListItemRow` stub); delete the
list afterwards (**Delete list** on its page, or its card on **Lists**). `Preview unavailable...` cannot be seen on
the page: neither parser throws (D-276 note).

Checked in headless Chromium with `node logs/tests/ui/import-preview-check.cjs` (git-ignored; it creates and deletes
its own empty list and uploads nothing), output in `logs/tests/ui/import-preview-check.out`, screenshots
`import-preview-1280.png`, `import-preview-390.png`: every row as above; the frame is 254 px high for 2,928 px of rows;
Chromium's accessibility tree has `status: 4 items found`, then separately `region "Import preview"` holding `table
"Preview of the items that will be added"`; the pages 1280 and 390 px wide. No page error.

For information (the parser, not the preview): `olive oil 500 ml (extra virgin, cold pressed)` is read as the item
`olive oil 500 ml`, 1 each, note `extra virgin, cold pressed`: a size written after the name is not taken as the
quantity. The preview shows this before upload, which is its purpose; the server reads the text with the same parser.

**The deals table on a phone (D-275).** **Deals** on a phone, or in Chromium's device mode:

| # | Hold | Expected |
|---|---|---|
| 1 | upright | above the table: `Turn your phone sideways, or scroll the table, to see every column.`; the table scrolls sideways inside its frame |
| 2 | sideways (any phone, the iPhone SE's 667 x 375 included) | no hint; all six columns visible without scrolling |
| 3 | a tablet (768 px or wider) or a desktop window | no hint; the table fits |

Checked with `node logs/tests/ui/deals-landscape-check.cjs` (output `logs/tests/ui/deals-landscape-check.out`,
screenshot `deals-390-hint.png`): the table is now 609 px wide (641 before); upright on the four phones the hint is
shown and the table scrolls; sideways, and on an iPad either way, the hint is hidden and the table fits (iPhone SE
sideways: a 617 px frame). `deals-check.cjs` still gives the same nine rows, six badges, a 390 px page and keyboard
scrolling.

### M59.3 Deliberate bugs

```bash
bash tests/run-logged.sh web-mutations node tests/manual/lists-view-mutations.mjs --only web
bash tests/run-logged.sh deals-mutations node tests/manual/lists-view-mutations.mjs --only deals
```

Expected: `63 caught; survivors: 0` (38 for `ListCard`, 25 for `ImportPreview`, about 30 minutes: every bug runs the
three shopping-list component test files) and `36 caught; survivors: 0` (two more for the phone hint: read by screen
readers, reworded; about 9 minutes). The `ImportPreview` bugs include the comparison view's two-decimal
`formatQuantity`, the name as a row header, a missing note shown as `undefined` or as no cell at all, 99 or 101 rows,
"...and 0 more", an ellipsis character, the summary counting only the rows shown, the two messages swapped, an empty
table for an empty array, the live region around the table or missing, and rows keyed by name.

## M60. The item row: `shopping-list/ListItemRow.tsx` (client, iteration 3, step 6)

Spec: TECH_SPEC 7.3.5, decisions D-260, D-261, D-277, D-278. File: `src/components/shopping-list/ListItemRow.tsx`.
Tests: `src/components/shopping-list/__tests__/ListItemRow.test.tsx` (web, 78). The list page (`/lists/:id`) now
renders for every list; with this step all six 7.3 stubs are built and every page after login works.

### M60.1 Automated

```bash
bash tests/run-logged.sh list-item-row npx jest src/components/shopping-list/__tests__/ListItemRow.test.tsx
npx tsc --noEmit --strict --noUnusedLocals --noUnusedParameters --jsx react-jsx --esModuleInterop \
  --isolatedModules --skipLibCheck --module commonjs --moduleResolution node --target es2022 \
  --lib es2023,dom,dom.iterable --types node,jest \
  src/components/shopping-list/__tests__/*.ts src/components/shopping-list/__tests__/*.tsx \
  src/components/settings/__tests__/*.ts src/components/comparison/__tests__/DealsList.test.tsx tests/setup-web.ts
```

Expected: **78 passed** in about 8 s; the type check exits 0. Everything is driven with user-event (clicks, typing,
Enter, Space, Tab); requests are promises settled by hand, so the row can be looked at while one runs. Any React
warning fails the test that caused it. The arguments of every call are compared exactly (`toStrictEqual` on
`mock.calls`): a patch with an extra or missing key fails.

| Flow | What is checked |
|---|---|
| Display | the name and `2.5 l · semi-skimmed` as one text; `2 kg`, `0.333 kg`, `1234.568 g`; no `·` without a note (null or empty); `No price data for this item` only when `productId` is null; the checkbox `Check Milk` / `Uncheck Milk` with `aria-checked` `false` / `true`; `Edit Milk`, `Delete Milk`; an `li` |
| Checkbox | a click calls **`onUpdate('item-42', { completed: true })`**, once, nothing else (and `{ completed: false }` when done); Space and Enter work; the box follows the item it receives, not its own click |
| Delete | **`onRemove('item-42')`** at once, once, no confirmation, no `onUpdate` |
| Busy | while a toggle or a delete runs: checkbox, Edit and Delete disabled, enabled again after; clicks on them while busy send nothing; a row removed while its delete runs gives no warning |
| Failures | the alert shows the error's message (`Error`, `ApiError`), or the fallback (`Could not update the item.`, `Could not delete the item.`) for `undefined`, an empty message or a plain string; controls enabled again; a new request clears the old message when it starts; one alert at a time |
| Edit mode | **enter**: Quantity `2.5` (formatted: `0.333` for 0.333333), Unit `l`, Note `semi-skimmed` (empty for null); Save is a submit button, Cancel a plain one; Edit, Delete and the quantity line hidden; name, checkbox and no-price text kept. Units: exactly `ITEM_UNITS`; `tub` added after them and selected; a refresh while the form is open keeps the chosen unit and also offers the item's new one. **Change the quantity and save**: `onUpdate('item-42', { quantity: 3, unit: 'l', note: 'semi-skimmed' })`, keys exactly `quantity`, `unit`, `note`, once; the form closes when it resolves. The spec example (1.5, kg, `organic`); notes `  fresh  ` -> `fresh`, `` and spaces -> `null`; quantities ` 2 `, `0.001`, `1e3` read with `Number` |
| Enter submits | Enter in Quantity and in Note saves (one call, the form closes); Enter with an invalid quantity only shows the message; Enter twice while saving sends one request |
| Cancel restores | no call; the form closes with the old line; opening it again shows the item's values, not the typed ones; it opens with the item as it is now after a refresh; typed values survive a refresh while the form is open; Cancel clears the message (D-261) |
| Invalid quantity | `0`, blank, `abc`, spaces, `-1`, `1,5`, `Infinity`, `2 kg`: `Quantity must be a number greater than zero.`, no call, still editing, the typed text kept; the field marked invalid, described by the message, focused; after a fix the save goes through |
| Save pending | Quantity, Unit, Note, Save, Cancel (and the checkbox) disabled; Save `aria-busy="true"`; still editing until it settles; on failure: still editing, everything enabled, Save not busy, the message (`Could not save the changes.` without one), the typed value kept; a toggle while editing disables the form without making Save busy and does not close it (D-277) |
| Focus (D-278) | Edit focuses Quantity with its text selected; Cancel and a successful save focus Edit; a control that lost the focus while disabled gets it back, unless the user moved on; nothing focused at first |

### M60.2 The real page

With the server running (M56.3), signed in as the demo user. Use a list of your own (the steps change items): **Lists**,
**New shopping list**, then add `Milk` (2, `l`, note `semi-skimmed`), `Birthday candles` (1) and `Rice` (0.333333,
`kg`) with **Add an item**.

| # | Do | Expected |
|---|---|---|
| 1 | Look at the rows | `Milk` / `2 l · semi-skimmed`; `Birthday candles` / `1 each` / `No price data for this item`; `Rice` / `0.333 kg` |
| 2 | Click Milk's box | ticked, the name struck through; the header says `3 items · 1 done`; reload: still ticked |
| 3 | Tab to Rice's box, press Space, then Space again | ticked, then unticked; the focus ring stays on the box both times (D-278) |
| 4 | Milk's pencil (**Edit Milk**) | a form: Quantity `2` with the text selected (typing replaces it), Unit `l`, Note `semi-skimmed`; the pencil, the bin and the `2 l` line are gone |
| 5 | Quantity `0`, Enter; then empty, Enter; then `abc`, Enter | each time `Quantity must be a number greater than zero.` in red under the row, the field outlined red, nothing saved |
| 6 | Quantity `3`, Unit `gal`, Note `  whole  `, Enter | the form closes; the row reads `3 gal · whole`; the focus is on the pencil; reload: the same |
| 7 | Pencil, Quantity `8`, **Cancel** | the row is unchanged (`3 gal · whole`); the pencil again shows `3` |
| 8 | Pencil, Quantity `99999999`, Enter | the server refuses it: `quantity: must be at most 9999999.999` under the row, the form still open and usable (see the DECISIONS note) |
| 9 | With Milk's form open and a value typed, change Rice from another tab (or as the partner, on a shared list) | within 5 seconds Rice's row updates; Milk's typed value is still there |
| 10 | Birthday candles' bin | the row disappears at once (no question); reload: gone |
| 11 | A phone-sized window, Milk in edit mode | the fields wrap (Quantity and Unit side by side, Note below); the page does not scroll sideways |
| 12 | Open **Weekly basics** and **Party supplies** | 16 and 6 rows under their categories, `Other` last (Birthday candles, with `No price data for this item`) |

Checked in headless Chromium with `node logs/tests/ui/list-item-row-check.cjs` (git-ignored; it creates and deletes its
own list and only reads the demo lists), output in `logs/tests/ui/list-item-row-check.out`, screenshots
`list-item-row-1280.png` and `list-item-row-390.png`. Every row as above. It slows the item requests down by 700 ms to
look at the busy state in a real browser: while a toggle runs, the box, Edit and Delete are disabled and **Chromium has
moved the focus to the page**; when it ends the focus is back on `Uncheck Rice`, and a second Space unticks it. While a
save runs: Quantity, Unit, Note, Save (`aria-busy="true"`) and Cancel disabled; after it the row reads `3 gal · whole`,
the server has `3 gal "whole"`, and the focus is on `Edit Milk`. Row 9: the server changed Rice to 5 while Milk's form
held `4`; the poll brought `5 kg` in and the `4` stayed. No page error (the console shows the refused save's 400 and the
known `/vite.svg` 404).

### M60.3 The arguments of each callback

| Action | Call |
|---|---|
| tick / untick | `onUpdate(item.id, { completed: !item.completed })`: only that key |
| delete | `onRemove(item.id)` |
| save | `onUpdate(item.id, { quantity, unit, note })`: exactly these three keys; `quantity` a number, `unit` the selected one, `note` trimmed or `null` |
| Cancel, an invalid quantity | no call |

`ListDetailPage` passes `(itemId, patch) => updateItem(list.id, itemId, patch)` and `(itemId) => removeItem(list.id,
itemId)`: the row sends only the item's id; the page adds the list's.

### M60.4 Deliberate bugs

```bash
bash tests/run-logged.sh row-mutations node tests/manual/lists-view-mutations.mjs --only row
```

Expected: `54 caught; survivors: 0; patterns not found or broken: 0`, about 14 minutes. The first full run had one
survivor, "the item's own unit not offered": the item's unit is also the draft's when the form opens, so only a
refresh that changes the unit while the form is open shows the difference; 7.3.5 says the item's unit is offered, so
a test for exactly that was added (checked: it fails with the bug, passes without). Two guards ("ignore a second
request while busy") were removed from the code instead: no test could tell them apart from no guard at all, because
the controls are disabled while busy (D-277 (6)).

### M60.5 The full run, and the deliberate bugs, at the end of the step

From an empty test database (`DROP DATABASE grocerysave_test` and `CREATE DATABASE grocerysave_test`, MANUAL_TESTING 0.5):

```bash
bash tests/run-logged.sh full-test npm test
```

Expected: **83 suites, 3531 tests** (unit 47 / 2170, web 13 / 440, API 23 / 921: the API figures are the back end's,
unchanged), about 9 minutes, no warnings. Result: 83 suites, 3531 tests passed
(`logs/tests/20261204T200751Z-full-test.log`), **but with two `console.warn` notices**: React Router's "Future Flag
Warning" (`v7_startTransition`, `v7_relativeSplatPath`), printed by the first `MemoryRouter` of
`ListCard.test.tsx`. They had been in the web logs since step 4 (the step checks looked at the counts, not the
warnings). The app's `BrowserRouter` (`src/main.tsx`) does not opt into those flags either, so the tests keep
mirroring it: `ListCard.test.tsx` now filters out exactly these two notices and fails on any other warning (checked:
a `console.warn` planted in `ListCard` fails 48 of its 50 tests; the other two render in child processes). Then
`npm run test:web`: **13 suites, 440 tests**, no warning line (`logs/tests/20261204T201913Z-web.log`). The unit and API
projects had none. Every group
of `tests/manual/lists-view-mutations.mjs` was last run after its last change: `unit` 38, `settings` 39, `deals` 36,
`web` 63, `row` 54, all caught (230 in all); `unit` and `row` were rerun at the end of this step.

### M60.6 The quantity limit (D-279, end of the iteration)

The row refuses a quantity above the server's largest, 9,999,999.999, with its own message. Tests: 8 more in
`ListItemRow.test.tsx` (**86** in all): `9999999.999`, `9999999` and ` 9999999.999 ` are sent; `9999999.9991`,
`10000000` and `1e9` give `Quantity must be 9,999,999.999 or less.`, no call, the field invalid, described and focused;
the server's own constant (imported from `server/src/routes/items.ts`) is sent and a thousandth more refused;
`Infinity` keeps `Quantity must be a number greater than zero.`

On the page (an open list, an item's pencil, **Quantity**):

| Type, then Enter | Expected |
|---|---|
| `10000000` | `Quantity must be 9,999,999.999 or less.`, the field outlined red, nothing sent |
| `9999999.9991` | the same (compared before rounding, like the server) |
| `Infinity` | `Quantity must be a number greater than zero.` |
| `9999999.999` | saved: the row reads `9999999.999 kg` |

Checked in headless Chromium with `node logs/tests/ui/quantity-limit-check.cjs` (git-ignored; its own list, deleted at
the end), output in `logs/tests/ui/quantity-limit-check.out`: the three refusals sent **no** `PATCH` request; the last
sent `{"quantity":9999999.999,"unit":"kg","note":null}` and the server stored `9999999.999`.

Deliberate bugs: `node tests/manual/lists-view-mutations.mjs --only row` now plants 60 (six for the limit: none, the
maximum refused, rounding first, ten million, the spec's message, Infinity given the limit's message); expected
`60 caught; survivors: 0`, about 15 minutes. Result: 60 caught (`logs/tests/*-row-mutations-d279.log`).

Not changed (DECISIONS, end of iteration 3): `AddItemForm` has no such limit, and a positive quantity that rounds to 0
(`0.0004`) still reaches the server, which refuses it with its own message.

## M61. `optimizePurchaseLarge`, the seeded city generator and the equality harness (roadmap milestone 1)

What exists: `optimizePurchaseLarge` (`src/utils/optimizerLarge.ts`, with the round-trip bounds of
`src/utils/tourBound.ts`), a branch-and-bound solver that must return **exactly** what the exhaustive
`optimizePurchase` returns (README roadmap, "What exact means"; draft TECH_SPEC 5.7); the seeded city
generator (`tests/fixtures/cityInstances.ts`); and the equality harness (`tests/fixtures/optimizerHarness.ts`,
with the deliberately wrong optimisers of `tests/fixtures/wrongOptimizers.ts`). The harness was first run with the **exhaustive optimiser on both sides**, to prove it works, before it
was used on the new solver. `src/utils/optimizer.ts` is unchanged. Decisions D-283 to D-293. Everything
below was run in this step; the outputs are the real ones (timings differ from machine to machine).

Setup used: the project's `node_modules` (0.1), the Postgres cluster of 0.5, `npm run
db:reset` (`8 chains, 8 stores, 40 products, 1136 price rows, 8 sync runs, 2 users, 1 household(s), 2 lists
(22 items)`), `bash vm-selftest.sh`: `ALL OK`. Baseline before any change: `npm test` **84 suites, 3548
tests**, all passed (`logs/tests/20261206T145620Z-baseline-test.log`).

### M61.1 The automated tests

```bash
bash tests/run-logged.sh m61-new npx jest --runInBand src/utils/__tests__/optimizerHarness.test.ts src/utils/__tests__/optimizerLarge.test.ts src/utils/__tests__/tourBound.test.ts
bash tests/run-logged.sh m61-unit npm run test:unit
bash tests/run-logged.sh m61-full npm test            # needs TEST_DATABASE_URL (0.5)
```

Expected: the three new suites **75 tests passed** (`optimizerHarness.test.ts` 24, `optimizerLarge.test.ts` 45,
`tourBound.test.ts` 6), about 45 s in band (within the 60 s allowed for the new tests, D-283). `test:unit`
**51 suites, 2251 tests** (was 48 / 2176); `test:web` 13 / 448 and `test:api` 23 / 924 unchanged; `npm test`
**87 suites, 3623 tests** (`logs/tests/20261206T155842Z-m61-full-test.log`, 467 s: the test machine was slow during that run, with Jest at about half a CPU; the baseline took 221 s). Typecheck, lint and build exit 0
(`...155659Z-m61-typecheck.log`, `...155739Z-m61-lint.log`, `...155813Z-m61-build.log`).

What the suites check:

| Suite | What |
|---|---|
| `optimizerHarness.test.ts` | the generator is deterministic (seed 1 gives mulberry32's published numbers) and city-like (stores within 9 km, 8 chains with one price per chain by default); the corpus contains errors, no-home cases, plans of 9+ stores, unpriced and unavailable lines, stores in one building, fractional quantities and clamped `maxStores`; **the exhaustive optimiser on both sides: no difference on 118 instances**; each of the **14 wrong optimisers is caught**; the purity check passes the exhaustive optimiser and catches `Math.random`, `Date.now`, `new Date`, writes to the input and a changing answer; `diffValues` is strict and names the path |
| `optimizerLarge.test.ts` | equal to the exhaustive optimiser on: 90 cities of 1-10 stores, 25 of 9-12, 10 whose plans visit 9+ stores (heuristic routes), 5 of 13-16 stores, the seed-51 city, 150 tie-heavy and 150 sparse-stock cities, the golden basket (free and from home at 0, 0.35 and 2 per km, `maxStores` 1-8, walking), the small brute-force fixture (`maxStores` -2 to 9), 700 tiny random instances, equal-price and twin-store ties, 22 edge and error cases one by one, a store without coordinates at each of 7 positions; the error messages; the bound helpers (D-291) and the tie rule (D-289) against a brute force; purity and no state between calls; the README targets (work counts and timing) |
| `tourBound.test.ts` | the 1-tree bound and Held-Karp against a brute force over every visiting order, against larger sets, against planRoute's own route for 2 to 20 stops; and the seed-51 city, where the heuristic route gets longer when a stop is removed |

### M61.2 The generator, and why its defaults are what they are

```bash
npx tsx tests/manual/optimize-large.ts --city 1 24 30 --no-times | head -8      # one city, the large optimiser's plans
npx tsx tests/manual/optimize-large.ts --city 1 16 30 --check | tail -3         # with the exhaustive optimiser's time
```

A city (`cityInstance({ seed, stores, lines, ... })`): stores within 9 km of home (29.2, -81.045), most in a few
shopping areas, about 1 in 12 in the same building as the store before it; 8 chains (store s in chain s mod 8), each
with its own price level, and **the same price at every branch** of a chain; 85% of the products stocked per chain;
12% of prices on sale; prices end in 9 or are round, so ties are common; some lines in halves, thirds, twos and
threes; 4% of lines with no product; defaults 0.5 per km, driving, `maxStores` = the number of stores. D-284.

**Calibration against the README** ("on this project's generated city-like inputs it takes about 0.4 s at 16 stores
and 30 lines, 2 s at 16 stores and 150 lines, and about a minute at 24 stores"; "a 20-store instance ... visiting every
subset takes about 3 s"). Exhaustive `optimizePurchase` on the test machine:

| Instance | Prices per branch (first version) | Prices per chain (the defaults) | README |
|---|---:|---:|---:|
| 16 stores x 30 lines | 34 to 52 s | 0.6 to 3.1 s | 0.4 s |
| 16 stores x 150 lines | 63 to 69 s | 2.6 to 2.9 s | 2 s |
| 20 stores x 30 lines | not tried | 3.6 to 9.2 s | about 3 s |
| 24 stores x 30 lines | not tried | 66, 167 and 85 s (seeds 1 to 3) | about a minute |

With prices that differ at every branch, nearly every subset uses a different set of stores and needs its own exact
route, so the exhaustive search is far slower than the README's; with one price per chain it is in the README's range.
The correctness corpora turn branch differences back on (`branchVariation`, `branchStockout`) to make more varied
store sets; the timing targets use the defaults.

### M61.3 The harness, proven with the exhaustive optimiser on both sides

```bash
npx tsx tests/manual/optimize-large.ts --self --no-times | diff tests/manual/optimize-large-self.expected.md - && echo "M61.3 OK: exhaustive = exhaustive"
npx tsx tests/manual/optimize-large.ts --wrong | diff tests/manual/optimize-large-wrong.expected.md - && echo "M61.3 OK: every wrong optimiser caught"
```

Expected: both `OK` lines. The first runs `optimizePurchase` against itself on the 118 instances of the `small`
corpus (90 cities of 1 to 10 stores, 6 whose plans visit 9+ stores, 22 edge and error cases); every row says `yes`, and
the last line is `EQUALITY: 118 of 118 instances equal`. Errors are compared too: rows 111 to 117 say `throws
RangeError` on both sides. The second shows where the harness catches each deliberately wrong optimiser:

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

The last line is `WRONG OPTIMISERS: 14 of 14 caught`. **What proving the harness found** (D-285): the first corpus had no
plan of 9+ stores, so heuristic routes were never compared. The test "the corpus exercises what the large optimiser
must get right" failed on it, and `heuristicRouteCorpus` was added.

### M61.4 `optimizePurchaseLarge` against the exhaustive optimiser

```bash
npx tsx tests/manual/optimize-large.ts --no-times | diff tests/manual/optimize-large.expected.md - && echo "M61.4 OK: small corpus equal"
npx tsx tests/manual/optimize-large.ts mid | tail -2          # 40 cities of 9-12 stores, about 6 s
npx tsx tests/manual/optimize-large.ts heuristic | tail -2    # 10 cities whose plans visit 9+ stores, about 6 s
npx tsx tests/manual/optimize-large.ts sixteen                # 8 cities of 13-16 stores, about 20 s
npx tsx tests/manual/optimize-large.ts --city 51 11 30 --rate 0.02 --variation 1 --stockout 0.05 --check
npx tsx tests/manual/optimize-large.ts --city 2 24 30 --no-times | diff tests/manual/optimize-large-city.expected.md - && echo "M61.4 OK: 24-store city"
```

Expected: `M61.4 OK: small corpus equal` (118 of 118, including the 22 edge and error cases: the same answers and the
same errors), `EQUALITY: 40 of 40 instances equal`, `EQUALITY: 10 of 10 instances equal` and:

```
| # | Instance | Reference answer | Equal | Exhaustive ms | Candidate ms |
|---:|---|---|---|---:|---:|
| 1 | seed 1: 16 stores x 30 lines, home, 0.5/km, driving, max 16 | best 6 store(s) 170.26, 8 count(s) | yes | 3828 | 227 |
| 2 | seed 2: 16 stores x 30 lines, home, 0.5/km, driving, max 16 | best 7 store(s) 175.61, 7 count(s) | yes | 769 | 71 |
| 3 | seed 3: 16 stores x 30 lines, no home, max 16 | best 7 store(s) 243.63, 7 count(s) | yes | 300 | 37 |
| 4 | seed 4: 16 stores x 30 lines, home, 0/km, driving, max 16 | best 6 store(s) 205.79, 8 count(s) | yes | 1417 | 26 |
| 5 | seed 5: 14 stores x 30 lines, home, 0.5/km, driving, max 14 | best 7 store(s) 137.36, 10 count(s) | yes | 5837 | 167 |
| 6 | seed 6: 13 stores x 25 lines, home, 0.1/km, walking, max 13 | best 8 store(s) 123.50, 9 count(s) | yes | 1792 | 60 |
| 7 | seed 7: 15 stores x 40 lines, home, 0.5/km, driving, max 5 | best 5 store(s) 260.46, 5 count(s) | yes | 146 | 10 |
| 8 | seed 8: 16 stores x 60 lines, home, 0.1/km, driving, max 16 | best 8 store(s) 329.49, 8 count(s) | yes | 3706 | 104 |

EQUALITY: 8 of 8 instances equal
```

**The seed-51 city** is where the heuristic's route gets longer when a stop is removed (11 stores: 21.32 km; without
store 1: 22.51 km; `tourBound.test.ts`). With travel at 0.02 per km its best plan visits 10 stores, so its route comes
from the heuristic; the last lines read:

```
| 9 | Chain G #7 -> Chain E #5 -> Chain B #2 -> ... -> Chain B #10 | items 161.30 + travel 0.42 (20.96 km, 31 min) = 161.72 |
| 10 | Chain G #7 -> Chain E #5 -> Chain B #2 -> ... -> Chain B #10 | items 161.30 + travel 0.42 (21.08 km, 32 min) = 161.72 |

time 131 ms; 130 store sets costed, 35 routes planned, 12 exact round-trip bounds, 103 branches (92 cut, 0 dead ends); the exhaustive search visits 2047 subsets

exhaustive optimizePurchase (1787 ms): EQUAL on every field
```

(The 9- and 10-store plans tie at 161.72: the 9-store plan is the best, fewer stores winning the tie, TECH_SPEC 5.4.)
Check by eye in the 24-store city (`optimize-large-city.expected.md`, seed 2; a snapshot of the solver's own output, so a regression check only: its equality with the exhaustive optimiser is in the table above): a best plan of 7 stores at 138.22; the
cheapest single store misses 2 items (no store sells everything there, D-52); plans for 1 to 8 stores, and none larger,
because with one price per chain a set holds at most one branch of each of the 8 chains (the later branch loses every
tie).

**20 and 24 stores, by hand** (each 24-store check costs the exhaustive optimiser 1 to 3 minutes; run them in the
background): `npx tsx tests/manual/optimize-large-timing.ts --exhaustive24`. Run here, each instance on its own:

| Instance | Exhaustive | `optimizePurchaseLarge` | Equal |
|---|---:|---:|---|
| seed 1: 20 stores x 30 lines, home | 9,179 ms | 124 ms | yes |
| seed 2: 20 stores x 30 lines, home | 5,398 ms | 71 ms | yes |
| seed 3: 20 stores x 30 lines, home | 8,521 ms | 78 ms | yes |
| seed 1: 20 stores x 30 lines, no home | 2,918 ms | 23 ms | yes |
| seed 1: 24 stores x 30 lines, home | 66,185 ms | 139 ms | yes |
| seed 2: 24 stores x 30 lines, home | 166,567 ms | 281 ms | yes |
| seed 3: 24 stores x 30 lines, home | 84,679 ms | 216 ms | yes |

### M61.5 The README timing targets

```bash
npx tsx tests/manual/optimize-large-timing.ts --exhaustive
```

Expected: three tables and `TIMING: all targets met`, exit 0. Run here (median of 3 after a warm-up):

| Target | README | Here | Work |
|---|---:|---:|---|
| 3 x 24 stores x 30 lines, home, 0.5 per km, `maxStores` 24 | under 4 s in total | **489 ms** (126, 249, 114) | 2,969 / 11,571 / 11,095 store sets costed, 47 / 54 / 55 routes, of 16,777,215 subsets |
| 3 x 24 stores x 30 lines, no home | under 1.5 s in total | **215 ms** (36, 83, 95) | 3,718 / 8,420 / 11,229 sets, no routes |
| 1 x 20 stores x 30 lines, home (no fallback to exhaustive search) | under 1.5 s | **58 ms** (the exhaustive search: 14,153 ms on the same run; the answers equal) | 2,406 sets of 1,048,575 subsets |

The unit tests check the same thresholds after a warm-up, and, on any machine, that fewer than 1% of the subsets are
costed and fewer than 500 routes planned (D-293). **Found on the way** (D-292): under Jest the same solver first took
5 times longer than under `tsx` (3.6 s for the three 24-store instances), because Jest runs each test file in a `vm`
sandbox where reading a global like `Infinity` in a hot loop is slow; with the globals read once into module constants
it takes about 0.5 s there too. And routing: before the exact round-trip bound (Held-Karp) was checked ahead of
`planRoute`, seed 2 planned 1,163 routes and took 2.7 s; now 54 routes (D-288).

### M61.6 Deliberate bugs

```bash
nohup bash tests/run-logged.sh optimizerLarge-mutations node tests/manual/optimizerLarge-mutations.mjs > /tmp/mutations.out 2>&1 &
```

About 12 to 20 minutes; no database. It plants 18 bugs one at a time in `optimizerLarge.ts` and `tourBound.ts`, runs
`optimizerLarge.test.ts` and `tourBound.test.ts`, restores the file and prints `caught` or `SURVIVED`. Expected last line:
`18 caught; survivors: 0; patterns not found or broken: 0` (`logs/tests/20261206T161155Z-optimizerLarge-mutations-3.log`).
The bugs: a bound equal to the best plan cuts the branch; a set costing the same as the best plan is skipped; every tie
counted as lost; a branch cut when ONE store count loses; only the largest saving counted; the added stores assumed
farthest from home; a line only open stores sell counted as unavailable; **the chosen stores' planRoute distance used
as the bound** (not valid above 8 stops); no slack for the rounded distance; no slack for the rounded cost; a wrong
1-tree; Held-Karp without the way home; exact bounds switched off; a set with an idle store costed; a store that sells
nothing costed as a one-store plan; stores routed in another order; `maxStores` rounded; the exhaustive search's error
order not followed.

**The first run caught 14 of 18** (`...151644Z-optimizerLarge-mutations.log`). The four survivors were real gaps in
the tests, not in the solver: no instance had a bound exactly equal to the best plan with an earlier set still to find,
none had plan sizes missing different numbers of lines, and the rounding slacks only change an answer within a cent or
two. Added: the tie-heavy and sparse-stock corpora (planting the first two bugs by hand made 6 and 9 of their 300
instances differ) and direct tests of the bound helpers at every rounding step. The second and third runs (the third
after the suites were trimmed to the time budget) caught 18 of 18.

### M61.7 Errors and purity

The edge corpus shows every rule of `optimizePurchase` kept, one instance per rule:

```bash
npx tsx tests/manual/optimize-large.ts edge --no-times | tail -24
```

Expected: 22 rows, all `yes`, `EQUALITY: 22 of 22 instances equal`. Rows 15 to 21 `throws RangeError` on both sides:
`maxStores` NaN (also with no stores), a travel cost of -0.5 or Infinity with a home, a home with `lat` NaN, an unknown
travel mode, a store without coordinates. Row 22: the same bad store without a home is never routed, so both return a
result. The messages about the optimiser's own arguments name the function: `optimizePurchaseLarge: maxStores must be a
number (got NaN)` (D-286; `planRoute`'s messages are identical). By hand:

```bash
npx tsx -e "import { optimizePurchaseLarge } from './src/utils/optimizerLarge'; try { optimizePurchaseLarge([], [], {}, { maxStores: NaN, travelCostPerKm: 0, travelMode: 'driving', home: null }); } catch (e) { console.log(String(e)); }"
```

prints `RangeError: optimizePurchaseLarge: maxStores must be a number (got NaN)`. Purity (no randomness, no clock, no
state between calls, frozen inputs) is checked by the unit tests on an 8-store city, two 24-store cities and the 22 edge
cases; `grep -n "Math.random\|Date\|performance" src/utils/optimizerLarge.ts src/utils/tourBound.ts` finds nothing.

### M61.8 Not verified yet, and open points

- **40 stores and 150 lines** (the README's last target) needs opening hours and a trip time limit: milestone 2. Not
  timed here. Without a time limit, large plans at cheap travel (the `heuristicRouteCorpus` kind) are where the search
  works hardest.
- **Equivalence above 16 stores** rests on the 7 instances of M61.4, checked by hand; the unit tests stop at 16 stores
  (the README's target), because the exhaustive optimiser takes seconds to minutes there.
- **Open**: TECH_SPEC 5.7 was a **draft** here (D-283), approved in step 2; D-286 (error messages name `optimizePurchaseLarge`;
  identical text is a one-line change); D-287 (for plans of 9+ stops, "exact" means equal to the exhaustive search with
  planRoute's heuristic route, not the shortest trip; it depends on D-38's limit, still unacknowledged); D-133 looks
  resolved and can be closed.
- Not wired into the API (D-283): `GET /api/lists/:id/optimization` still uses `optimizePurchase` with at most 8 stores.

## M62. Store selection without a home (roadmap milestone 1, step 2)

What exists: without a home, `optimizePurchaseLarge` now runs a block of its own, `selectStores`
(`src/utils/storeSelection.ts`): store selection only, no distances and no routes. It groups stores with identical
prices (the branches of a chain) into classes, searches class sets with branch and bound, then picks the earliest
tight choice of one store per class. With a home, the search of step 1 (M61) runs unchanged. The stats say which
block ran (`search: storeSelection | withTravel | none`). Decisions D-294 to D-299; the answers of this step (TECH_SPEC 5.7 approved, D-286 and D-287 confirmed, D-133 closed) are recorded there. Focus of the step:
**equality on no-home instances**.

### M62.1 The automated tests

```bash
bash tests/run-logged.sh m62-new npx jest --runInBand src/utils/__tests__/storeSelection.test.ts src/utils/__tests__/optimizerLarge.test.ts
bash tests/run-logged.sh m62-unit npm run test:unit
bash tests/run-logged.sh m62-full npm test            # needs TEST_DATABASE_URL (0.5)
```

Expected: `storeSelection.test.ts` **9 passed**, `optimizerLarge.test.ts` **52 passed** (45 in step 1, 7 new no-home
tests); about 8 s more than step 1. `test:unit` **52 suites, 2267 tests**; `npm test` **88 suites, 3639 tests**.
Typecheck and lint exit 0 (`logs/tests/20261206T183412Z-step2-typecheck.log`, `...183424Z-step2-lint.log`).

| Suite | What |
|---|---|
| `storeSelection.test.ts` (new) | `selectStores` alone against a brute force over every subset (3,000 random price tables with twins, ties and gaps); the grouping into classes; **the later-branch case** (below); identical branches (the earliest is chosen); nothing to choose; `maxStores`; the ranking; the class-level tie rule against a brute force over every class set and every choice of stores |
| `optimizerLarge.test.ts`, "without a home" (new) | equal to the exhaustive optimiser on 400 no-home cities of 2-12 stores, 15 of 13-16 stores and up to 150 lines, every step-1 corpus with the home removed, and the later-branch case; the stats name the block; three 40-store, 150-line cities in under 1.5 s with fewer than 500 class sets each; purity |

### M62.2 Why classes, and the trap

```bash
npx tsx tests/manual/optimize-large.ts --city 1 40 150 --no-home | tail -3
```

Expected last line (time aside): `search: storeSelection; time 42 ms; 8 store classes, 45 class sets costed, 30
choices of stores searched, 27 branches (23 cut, 0 dead ends); the exhaustive search visits 1099511627775 subsets`.
The city has 5 branches of each of 8 chains, and the branches of a chain charge the same, as every chain does in the
app (the price sync writes a chain's feed to every store of the chain, TECH_SPEC 4.2): 40 stores, 8 classes. In step 1
the same call took 14 s and costed about 470,000 store sets: its bound counted one chain's saving once per branch
(D-295).

**The trap** (D-295): a later branch cannot simply be dropped when its earlier twin is left out. Stores 0 and 2 are
one chain (milk 1.00, coffee 5.00); store 1 sells milk at 1.00 and no coffee. In {0, 1} store 0 wins milk (the tie
goes to the earlier store) and coffee, so store 1 buys nothing; in {0, 2} store 2 buys nothing. The only 2-store plan is
**{1, 2}**: store 1 wins milk, store 2 coffee. Both optimisers give `byStoreCount` = `[["s0"], ["s1", "s2"]]`
(test "the later branch of a chain is the only 2-store plan"). In the 400-city corpus, 199 cities have identical
stores and in 24 a plan must use a later branch (M62.3).

### M62.3 Equality without a home

```bash
npx tsx tests/manual/optimize-large.ts nohome --no-times | diff tests/manual/optimize-large-nohome.expected.md - && echo "M62.3 OK: 400 no-home cities equal"
npx tsx tests/manual/optimize-large.ts nohome-large | tail -2     # 15 cities of 13-16 stores, up to 150 lines
npx tsx tests/manual/optimize-large.ts nohome-all | tail -2       # 891 instances, about 10 s
```

Expected: `M62.3 OK: 400 no-home cities equal`, `EQUALITY: 15 of 15 instances equal`, and `EQUALITY: 891 of 891 instances
equal` (the 400 + 15 above, and every corpus of M61 with the home removed: small, mid, heuristic, sixteen, 150
tie-heavy and 150 sparse-stock cities). The `nohome` rows show the features: `max 0`, `max 2.5`, `max Infinity`,
lines from 1 to 30, 2 to 4 chains.

**20 and 24 stores, by hand** (without routes the exhaustive optimiser is quicker, but 24 stores still take 1 to 6
minutes each):

| Instance (no home) | Branch prices | Exhaustive | `optimizePurchaseLarge` | Equal |
|---|---|---:|---:|---|
| seed 1: 20 stores x 30 lines | per chain | 4,433 ms | 20 ms | yes |
| seed 2: 20 stores x 30 lines | per chain | 4,433 ms | 10 ms | yes |
| seed 3: 20 stores x 30 lines | per chain | 4,216 ms | 8 ms | yes |
| seed 1: 20 stores x 150 lines | 10% differ, 3% stock-outs | 20,563 ms | 433 ms | yes |
| seed 4: 20 stores x 30 lines | every branch differs | 4,190 ms | 16 ms | yes |
| seed 1: 24 stores x 30 lines | per chain | 71,402 ms | 2 ms | yes |
| seed 2: 24 stores x 30 lines | per chain | 68,429 ms | 12 ms | yes |
| seed 3: 24 stores x 30 lines | per chain | 77,894 ms | 3 ms | yes |
| seed 1: 24 stores x 150 lines | per chain | 308,117 ms | 10 ms | yes |
| seed 4: 24 stores x 30 lines | every branch differs | 90,108 ms | 128 ms | yes |
| seed 5: 24 stores x 150 lines | 10% differ, 3% stock-outs | 346,040 ms | 1,827 ms | yes |

To repeat one: `npx tsx tests/manual/optimize-large.ts --city 5 24 150 --no-home --variation 0.1 --stockout 0.03 --check`
(about 6 minutes; the last line is `exhaustive optimizePurchase (... ms): EQUAL on every field`).

### M62.4 Timing

```bash
npx tsx tests/manual/optimize-large-timing.ts
```

Expected: `TIMING: all targets met`. The README's no-home target (three 24-store, 30-line cities, under 1.5 s in total)
now takes **14 ms** (5, 8, 2 ms; 34 to 51 class sets of 8 classes), where step 1 took 215 ms. The step-2 check
(D-298, to be accepted): three 40-store, 150-line cities without a home, **42 ms** in total (14, 15,
13 ms; 41 to 59 class sets). For information, with every branch priced differently (24 classes, no identical stores:
the hardest case, where level 1 is step 1's store search): 151, 38 and 214 ms. The targets with a home are unchanged
(M61.5).

### M62.5 Deliberate bugs

```bash
nohup bash tests/run-logged.sh optimizerLarge-mutations node tests/manual/optimizerLarge-mutations.mjs > /tmp/mutations.out 2>&1 &
```

About 20 minutes. It now plants **27** bugs: the 18 of M61.6 and 9 in `storeSelection.ts` (classes from one line's
price; only the first branch of a chain tried; a tie never won by a class added later; ties judged by first stores
only; a set that merely loses its size treated as a dead end; every tie lost; only the largest saving counted; a line
only a tie can take not counted; any tight choice of stores accepted instead of the earliest). Expected last line:
`27 caught; survivors: 0; patterns not found or broken: 0`: so it was on the first run of this step
(`logs/tests/20261206T181451Z-step2-mutations.log`).

### M62.6 Not verified yet, and open points

- **A home with a travel cost of 0** still runs the search with travel (D-294), although its store choice is the
  same as without a home; using the store-selection block there (and routing only the final plans) is a possible next
  change, still to be decided.
- **D-298**: the 40-store no-home check is a target of this step, not the README's; to be accepted or changed.
- Cities with no identical stores are as hard as in step 1 (level 1 is then step 1's search): 24 stores x 150 lines
  with 10% different branch prices take 1.3 to 1.9 s. Not a README target.

## M63. The travelling-salesman lower bound, checked on 12 stores (roadmap milestone 1, step 3)

What exists: `heldKarpBoundKm` and `penalisedOneTreeKm` in `src/utils/tourBound.ts`: the Held-Karp lower bound of a
round trip from home through a set of stores (the 1-tree with penalties raised by subgradient ascent), next to the plain
1-tree and the exact dynamic programme of step 1. Also in this step (D-300): a home with a travel cost of 0 now runs the
store-selection block, and only the final plans are routed. Decisions D-300 to D-304; D-294's option (decided as D-300)
and D-298 (accepted) are recorded there.

### M63.1 Why the bound is valid

For a round trip from home through the stores S (D-301):

1. **1-tree.** Take the round trip's two edges at home away: what is left is a path through S, and a path is a
   spanning tree of S. So the trip is at least the **shortest spanning tree of S plus the two shortest edges at
   home**.
2. **Penalties.** Give every point any number p and weigh edge (i, j) as d(i, j) + p(i) + p(j). A round trip has
   exactly two edges at every point, so under these weights *every* round trip costs its length + 2 x (sum of p). The
   cheapest penalised 1-tree is at most that, so **cheapest penalised 1-tree - 2 x (sum of p) <= the shortest round
   trip, for any p**, negative ones included.
3. **Ascent.** Choosing p well only makes the bound tighter: a point with three or more tree edges gets a higher p (so
   the tree avoids it), a point with one edge a lower p. When every point has exactly two edges, the 1-tree is a round
   trip and the bound *is* the shortest round trip. No convergence is needed for validity: every iteration's value is
   already a bound.
4. **Against planRoute and larger sets.** planRoute returns a round trip (exact up to 8 stops, heuristic beyond), so
   it is at least the shortest one; and the shortest round trip through a larger set is at least as long (the
   triangle inequality: skipping a stop never lengthens a trip). So the bound of the stores a branch must visit holds
   for every plan of the branch. planRoute's own route is not such a bound: it can get *shorter* when stores are
   added (M63.2, section 6).

### M63.2 The 12-store case

```bash
npx tsx tests/manual/tour-bound.ts | diff tests/manual/tour-bound.expected.md - && echo "M63.2 OK: every bound checked"
npx tsx tests/manual/tour-bound.ts        # to read it (about 10 s)
```

Expected: `M63.2 OK: every bound checked`; the last line of the output is `TOUR BOUND CHECKS: all OK`. The case is
ROUTE_STOPS_12 from home 29.2, -81.05 (the 8 stores of `data/stores.csv` and 4 fictional ones, M9.1). What to check by
eye:

| Section | Shows |
|---|---|
| 1 | twice the farthest store (Northridge, 6.99052 km): **13.98103 km** |
| 2 | the 1-tree edge by edge: 11 tree edges, 25.36412 km, plus the two shortest home edges (Corner Co-op 1.91257, FreshMart 2.16628): **29.44297 km**; an independent Prim agrees with `oneTreeBoundKm` |
| 3 | the ascent, iteration by iteration: values go up and down (each is a bound; the best is kept); at **iteration 17 every point has exactly 2 edges**: 33.94496 km, the penalised 1-tree is a round trip, so the bound is the optimum |
| 4 | the exact shortest round trip, **33.94496 km** (Home -> 9 -> 11 -> 1 -> 4 -> 5 -> 2 -> 6 -> 10 -> 8 -> 7 -> 12 -> 3 -> Home), and planRoute's **33.94 km**, the same trip reversed (its tie rule); the chain 13.98 <= 29.44 <= 33.94496 <= 33.94496 <= planRoute |
| 5 | all 4,095 subsets: no bound above the subset's shortest round trip or its planRoute route; Held-Karp **99.98%** of the shortest on average (1-tree 87.33%), equal to it on 3,926 subsets, worst 83.26% (corrected in step 4: the first figures, 99.89% and 3,436, came from 30 iterations); planRoute's heuristic longer than the shortest on 47 of its 299 subsets of 9 to 12 stops, by up to 2.26 km |
| 6 | all **527,345 pairs** I inside U: no bound of I above the shortest round trip of U, and that never shrinks when stores are added; **planRoute's route does shrink in 42 pairs**: the 9 stores {1, 2, 4, 5, 6, 7, 10, 11, 12} take 34.44 km, all 12 only 33.94 km |
| 7 | 2,000 random subsets with random penalties (-20 to +20 km per point): never above the shortest round trip |

### M63.3 The automated tests

```bash
bash tests/run-logged.sh m63-new npx jest --runInBand src/utils/__tests__/tourBound.test.ts src/utils/__tests__/optimizerLarge.test.ts src/utils/__tests__/storeSelection.test.ts
```

Expected: `tourBound.test.ts` **13 passed** (7 new: no penalties = the 1-tree; any penalties give a bound, 1,000 random
sets; the ascent between the 1-tree and the brute force and 99% tight; deterministic; the 12-store numbers; all 4,095
subsets and 527,345 pairs; planRoute's route shrinking from 34.44 to 33.94 km); `optimizerLarge.test.ts` **54 passed**
(2 new for D-300: equality with a home at a rate of 0, including heuristic routes, ties, few-chain cities and the error
cases; and only the final plans routed); `storeSelection.test.ts` 9.

`test:unit` **52 suites, 2276 tests**; `npm test` **88 suites, 3648 tests**, all passed (`logs/tests/20261206T220613Z-step3-full-test.log`;
462 s, the test machine was slow during the run). Typecheck and lint exit 0 (`...220108Z-step3-typecheck.log`,
`...220154Z-step3-lint.log`). The deliberate-bug run: `33 caught; survivors: 0` (`...212641Z-step3-mutations.log`).

### M63.4 A home with a travel cost of 0 (D-300)

```bash
npx tsx tests/manual/optimize-large.ts --city 1 24 30 --rate 0 | tail -1
npx tsx tests/manual/optimize-large.ts --city 51 11 30 --rate 0 --variation 1 --stockout 0.05 --check | grep -E "^best plan|^search|^exhaustive"
```

Expected (times aside): the first line reads `search: storeSelection; ... 8 store classes, 38 class sets costed, 25 choices
of stores searched, 8 routes planned (the final plans), ...`: no route while searching, 8 for the plans returned. The
second is the seed-51 city (M61.4) at a rate of 0: its best plan visits **9 stores** (`... Chain B #10 | items 161.30 +
travel 0.00 (20.96 km, 31 min) = 161.30`), so its route comes from planRoute's heuristic; `... 11 routes planned (the final
plans) ...`; and the last line `exhaustive optimizePurchase (... ms): EQUAL on every field`.

### M63.5 How the search uses the bound (D-303)

Unchanged in this step: the 1-tree at every branch, and the exact dynamic programme (up to 12 stops) before a set is
routed. Measured alternatives (24-store README instances with a home, three together): today 518 ms; Held-Karp at every
branch 1,363 ms (17% fewer sets); only at branches the 1-tree cannot cut 937 ms; before routing sets above 12 stops: no
change. Only cities where every branch prices differently, with dear travel, gain (16 stores at 2 per km: 2.08 s ->
0.83 s). `npx tsx tests/manual/optimize-large-timing.ts` still ends `TIMING: all targets met`. Proposed: start each branch's penalties from its parent's (D-303), expected to matter with milestone 2's trip time limit.

### M63.6 Deliberate bugs

`node tests/manual/optimizerLarge-mutations.mjs` (in the background, about 25 minutes) now plants **33** bugs: the 27
of M62.5 and 6 new: the penalties not taken off again; home's penalty not taken off; only one end of an edge penalised;
penalties moved the wrong way; a home at a rate of 0 searched with travel; the final plans at a rate of 0 not routed.
Expected: `33 caught; survivors: 0; patterns not found or broken: 0`.

## M64. byStoreCount and ties; the bound the standard way (roadmap milestone 1, step 4)

What exists: the ranking and the cutting rules of both blocks in one module, `src/utils/pruning.ts` (D-306): a bound
loses only when **strictly** worse (`>`, never `>=`), a tie is lost only when every set of the branch comes after the
best plan's stores, and a branch is cut only when **every store count** it can reach loses. The tie cases built on
purpose, `tests/fixtures/tieCases.ts` (D-307). And D-303 done the standard way (D-305): each branch's Held-Karp ascent
starts from its parent's penalties (5 iterations). Decisions D-305 to D-308; the status of the milestone (open
points, risks, what comes next) is at the end of DECISIONS and in the README.

### M64.1 The automated tests

```bash
bash tests/run-logged.sh m64-ties npx jest src/utils/__tests__/optimizerTies.test.ts
bash tests/run-logged.sh m64-milestone npx jest --runInBand src/utils/__tests__/optimizerLarge.test.ts src/utils/__tests__/optimizerHarness.test.ts src/utils/__tests__/tourBound.test.ts src/utils/__tests__/storeSelection.test.ts src/utils/__tests__/optimizerTies.test.ts
```

Expected: `optimizerTies.test.ts` **83 passed** in about 2 s (19 cases x 4 or 5 checks, and 6 tests of the shared
rules); the five milestone suites **187 passed**, about 70 s in band (`optimizerLarge.test.ts` 55 (one new: the exact
round trip before routing saves routes, M64.5), `optimizerHarness.test.ts`
24, `tourBound.test.ts` 16, `storeSelection.test.ts` 9, `optimizerTies.test.ts` 83).

### M64.2 The tie cases

```bash
npx tsx tests/manual/optimize-ties.ts | diff tests/manual/optimize-ties.expected.md - && echo "M64.2 OK: every tie case as built"
npx tsx tests/manual/optimize-ties.ts      # to read the table
```

Expected: `M64.2 OK: every tie case as built`; the table ends `TIE CASES: all as expected`. One row per case: the block
that ran (`storeSelection` or `withTravel`), the plan the tie is about (the best plan, or the plan of 2 stores), the
winner with its figures, the **witness** with the **same** figures, what decided, the winner with the stores listed in
reverse, and the comparison with the exhaustive optimiser (as listed and reversed). Check by eye:

| Case | What to see |
|---|---|
| T1, T1h | {s0} 10.00 wins over {s1, s2} 10.00: **fewest stores**; reversed, {s0} still wins (`same`) |
| T2, T2h | {s0, s1} and {s0, s2} both 5.00, both start with s0: decided at the **second** store; reversed, {s2, s0} |
| T3 | line p costs 2.00 at s0 and s1: bought at s0 (the test also checks that, reversed, it is bought at s1) |
| T4 | s0 and s2 are branches of one chain: {s0} wins over its twin {s2} at 6.00 |
| T6, T6h | `byStoreCount[2]` is {s1, s2} against {s1, s3} at 10.00, while the best plan is {s0} |
| T7 | {s0} and {s1} each miss one line at 2.00; s2 is cheaper (0.50) but misses two, and loses |
| T8 | North + East and North + West tie at 4.16 (mirror image); East is listed first |
| T9 | **rounding of the distance**: Far 4.004 km and Near 4.001 km there and back, both charged 4.00 km (16.00 in all at 3 per km): Far, listed first, wins, although it is farther |
| T10 | **rounding of the cost**: 4.02 and 4.01 km at 0.10 per km, 0.402 and 0.401, both 0.40: the first listed wins |
| T11 | a travel cost of 0: a 20 km trip and a 1 km trip tie at 6.00 (store selection; the routes are planned at the end) |
| T12, T12h, T12z | **no first guess is the earliest set**: the greedy guesses give {s1, s2}, {s0, s3} and {s0, s4}; the search must go through s0, whose own plan (10.00) loses its size against s2 (4.00), and then take {s0, s1} at 2.00, the same cost as {s0, s3}, because it comes first |

### M64.3 Pruning per store count, `>` not `>=`

The shared rules are tested directly (`optimizerTies.test.ts`, "the shared cutting rules"): an equal bound is `ties`, not
`loses`; more unavailable lines lose whatever the price; an equal bound loses only when the tie is lost, and the tie is
only computed for an equal bound; `largestLiveSize` keeps a branch when one size may still win, cuts it only when all
lose, keeps every size without a plan, and passes down only the largest live size. And through the tie cases, which
catch on their own every tie bug of M64.5.

### M64.4 The bound the standard way (D-305)

Nothing to run by hand beyond M61.5 / M62.4 (`npx tsx tests/manual/optimize-large-timing.ts`: `TIMING: all targets met`;
here 571 ms for the three 24-store instances with a home, 49 ms without). The tests check that the search's
allocation-free ascent gives exactly `heldKarpAscent`'s numbers and penalties (200 random cases), and that bounds started
from a parent's penalties stay below the shortest round trip along 60 random orders of adding the 12 stores.
Measured effect (D-305): 16 stores with every branch priced differently at 2 per km, 1,895 ms -> 362 ms; the README
instances slightly slower (327 -> 388 ms), far within their targets.

### M64.5 Deliberate bugs

```bash
nohup bash tests/run-logged.sh optimizerLarge-mutations node tests/manual/optimizerLarge-mutations.mjs > /tmp/mutations.out 2>&1 &
node tests/manual/optimizerLarge-mutations.mjs --only ties     # the tie group alone, about 1 minute
```

About 50 minutes in all; no database. Since step 4 the script plants **40** bugs in two groups: `unit` (29, against the
five milestone suites) and `ties` (11, against `optimizerTies.test.ts` **alone**, to show that the tie cases catch them on
their own): an equal total counted as a loss (`>=` for `>`); as many unavailable lines counted as a loss; every tie lost;
a branch cut at the first store count that loses; a store count without a plan treated as lost; fewest stores ignored;
earliest stores reversed; an equal-cost set skipped (with travel, and in store selection); a losing set treated as a
dead end; a line at one price bought at the later store. Expected last line: `40 caught; survivors: 0; patterns not
found or broken: 0` (`logs/tests/20261206T232543Z-step4-mutations-2.log`).

**Found on the way** (D-307): the tie group first had 3 survivors, because the T5 case did not need the tie rule after
all (one of the warm start's three starting stores already finds the earliest set); T12 was built so that none does.
And in the first full run, "exact round-trip bounds switched off" survived: since the bound is warm-started (D-305), the
exact check before routing saves fewer routes (156 instead of 203 for the three 24-store instances, not 54 instead of
1,163), and the old limit of 500 routes no longer noticed it. A test now pins the saving (at most 170 routes, and the
check is used).

### M64.6 20 and 24 stores again, and the full run

The by-hand comparisons of M61.4 and M62.3, run again against the final code of step 4 (the warm-started bound and the
shared rules), with `npx tsx tests/manual/optimize-large.ts --city <seed> <stores> 30 [--no-home] --check` or
`npx tsx tests/manual/optimize-large-timing.ts --exhaustive24`. All **17 EQUAL** (the exhaustive times are long
because the machine was running the full test suite at the same time):

| Instance | Exhaustive | `optimizePurchaseLarge` | Equal |
|---|---:|---:|---|
| seeds 1-3: 20 stores x 30 lines, home, 0.5/km | 22,772 / 10,290 / 19,580 ms | 213 / 400 / 379 ms | yes |
| seeds 1-3: 24 stores x 30 lines, home, 0.5/km | 157,709 / 194,321 / 98,520 ms | 332 / 348 / 326 ms | yes |
| seeds 1-3: 20 stores x 30 lines, no home | 6,388 / 8,181 / 7,966 ms | 62 / 42 / 20 ms | yes |
| seed 1: 20 x 150, no home, 10% branch prices, 3% stock-outs | 32,956 ms | 1,140 ms | yes |
| seed 4: 20 x 30, no home, every branch priced differently | 7,711 ms | 54 ms | yes |
| seeds 1-3: 24 stores x 30 lines, no home | 136,801 / 118,959 / 113,557 ms | 6 / 20 / 4 ms | yes |
| seed 1: 24 x 150, no home | 375,559 ms | 20 ms | yes |
| seed 4: 24 x 30, no home, every branch priced differently | 125,863 ms | 190 ms | yes |
| seed 5: 24 x 150, no home, 10% branch prices, 3% stock-outs | 461,518 ms | 2,970 ms | yes |

Full run: `npm test` **89 suites, 3735 tests**, all passed (`logs/tests/20261206T235905Z-step4-full-test.log`; 475 s with
the comparisons above running alongside); `test:unit` 53 suites, 2,363 tests. Typecheck and lint exit 0
(`...235659Z-step4-typecheck.log`, `...235740Z-step4-lint.log`). The expected outputs of M61, M62 and M63 are unchanged
(`optimize-large*.expected.md`, `tour-bound.expected.md`).

### M64.7 Open points, main risks, what comes next

See the end of `docs/DECISIONS.md` ("Milestone 1: status at the end of step 4") and the README's roadmap ("Status after
milestone 1"). The main risk, measured in this step: **with a home, 40 stores x 150 lines already take about 13 s
without opening hours or a time limit** (32 stores with every branch priced differently, 30 lines, 1 per km: 43 s);
milestone 2's target is 10 s with hours and a limit. To reproduce one:

```bash
npx tsx tests/manual/optimize-large.ts --city 1 40 150 | tail -1     # about 13 s
```
