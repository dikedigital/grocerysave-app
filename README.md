# GrocerySave

Compare the cost of a shopping list across supermarkets, find the cheapest single store or the
best multi-store split, and plan the trip.

Everything runs offline against a local Postgres database. Supermarket price APIs are mocked by
CSV files, and routes are computed locally, so no external service is needed.

The full specification is [`TECH_SPEC.md`](TECH_SPEC.md). Design decisions are recorded in
[`docs/DECISIONS.md`](docs/DECISIONS.md), and step-by-step manual checks with real outputs are in
[`docs/MANUAL_TESTING.md`](docs/MANUAL_TESTING.md).

## Features

- **Shopping lists**: create, rename and delete lists; add items one at a time, paste many lines at
  once, or import a text or CSV file with a preview of the parsed lines; edit quantities and units
  inline; items grouped by category.
- **Price comparison**: the price of every item at each of eight supermarkets, store totals, the
  optimal split total, savings, a colour heat scale, and CSV export.
- **Purchase planning**: given a maximum number of stores, a home location and a travel cost per
  kilometre, the cheapest plan counting both items and travel, with the best plan for every store
  count.
- **Route planning**: the stops of a plan ordered into the shortest round trip from home (exact up
  to 8 stops, nearest neighbour plus 2-opt beyond), drawn on an offline SVG map with distances and
  travel times.
- **Deals**: week-over-week price drops detected from the price history, with notifications.
- **Households**: share lists with the members of a household.
- **Price feeds**: three mocked feed formats normalised by provider adapters, synced into Postgres
  at start-up, on a timer and on demand.
- **Accounts**: registration and sign-in with hashed passwords and JWT sessions; store and trip
  preferences.

## Tech stack

| Layer | Technology |
|---|---|
| Language | TypeScript throughout (browser, server and shared logic) |
| Web app | React 18, Vite 5, Tailwind CSS 3, React Router 6, Zustand, react-hook-form, zod, Chart.js |
| API | Node.js 20, Express 4, JWT authentication with bcrypt password hashing |
| Database | PostgreSQL 13+ through `pg`, plain SQL migrations, a `current_prices` view |
| Shared logic | `src/utils`: money in exact cents, list parsing, product matching, comparison, purchase optimisation, routing, deal detection |
| Maps | Offline SVG route map with a local map projection (no map provider) |
| Tests | Jest 29, Testing Library (jsdom), Supertest against a real test database |
| Quality | ESLint, `tsc` strict type checks for the app, the server and the tests |

## Testing

```bash
npm run test:unit     # pure logic, no database
npm run test:web      # React components in jsdom
npm run test:api      # HTTP API against TEST_DATABASE_URL (wiped on each run)
npm test              # all of the above, in band
```

Current state: `test:unit` runs 2,363 tests, `test:web` 448 and `test:api` 924 (`npm test`: 89 suites, 3,735 tests). On macOS, one `fetchChainFeed`
test fails because the default disk is case-insensitive; it passes on Linux. The comparison
tests check every number against a golden 16 × 8 price matrix (`tests/fixtures/spreadsheet.ts`).
`tests/manual/` holds runnable checks and deliberate-bug scripts that confirm the tests catch
real mistakes.

`bash vm-selftest.sh` checks a fresh machine before work starts: Node version, native binaries,
type check, lint, build and the two Postgres databases. It needs no network.

## Roadmap: exact store selection and routing at city scale

The current optimiser (`optimizePurchase`) is exact but visits every subset of stores: 2^n subsets
for n stores. It suits the 8 stores in `data/`, and on this project's generated city-like inputs it
takes about 0.4 s at 16 stores and 30 lines, 2 s at 16 stores and 150 lines, and about a minute at
24 stores. The next work is `optimizePurchaseLarge`, an exact branch-and-bound solver that picks the
stores and plans the route together for up to 40 stores and 150 list lines, with store opening
hours and a trip time limit. It combines store selection with a travelling-salesman route, which is
NP-hard in general. All prices come from the mocked CSV feeds; no real supermarket data is used.

### The hard part

- **A tight travelling-salesman lower bound and safe pruning**, so that the search stays exact and
  still finishes in time. A bound must cover the shortest round trip through the stores a branch
  must include: adding stores can only lengthen that trip. The route of a particular set of stores
  is not such a bound, because `planRoute` is exact only up to 8 stops and uses nearest neighbour
  plus 2-opt beyond that (TECH_SPEC 5.5).
- **Non-linear pricing once promotions arrive.** With multi-buys, coupons and minimum spends, a
  line no longer simply goes to its cheapest store in the chosen set, so assigning lines to stores
  becomes a search of its own.

### What "exact" means

`optimizePurchaseLarge` returns a result deeply equal to the exhaustive optimiser's on the same
input, using the same `planRoute`. That covers the best plan for every store count, the route and
the rounded costs. Equal plans are ordered by the rule of TECH_SPEC 5.4: fewest unavailable lines,
then lowest grand total in cents, then fewest stores, then the earliest stores in input order; a
line goes to the earlier of two stores at the same price. That rule is extended before opening
hours and promotions add new kinds of ties, for example which store gets a multi-buy, or which of
two routes that both fit the opening hours.

### Milestones

1. **Branch and bound** with a travelling-salesman lower bound, checked against the exhaustive
   optimiser. **Implemented**: `optimizePurchaseLarge` in `src/utils/optimizerLarge.ts` (with
   `src/utils/tourBound.ts`, `src/utils/storeSelection.ts` and `src/utils/pruning.ts`), a seeded city
   generator (`tests/fixtures/cityInstances.ts`), an equality harness proven with the exhaustive
   optimiser on both sides (`tests/fixtures/optimizerHarness.ts`) and 19 tie cases built on purpose
   (`tests/fixtures/tieCases.ts`). It is equal to `optimizePurchase` on every generated input tested
   (up to 16 stores in the unit tests, 20 and 24 stores by hand), and the 20- and 24-store targets
   below are met. Without a home, or with a travel cost of 0, store selection runs as a block of its
   own that groups identical branches of a chain; with a home, travel is bounded with the 1-tree and
   a Held-Karp lower bound of the shortest round trip, warm-started from the parent branch. Decisions
   D-283 to D-308, manual checks MANUAL_TESTING M61 to M64, spec TECH_SPEC 5.7.
2. **Pruning, opening hours and the trip time limit**, with benchmarks. Opening hours come from a
   new `data/opening-hours.csv` and a `002` migration; existing data and migrations stay as they
   are. The exhaustive optimiser gains the same rules first, so the equality check still holds.
   The trip time limit is a constraint on the shopper's trip: the solver has no run-time cap and
   always returns a proven answer.
3. **A small promotion rule language**: multi-buy, loyalty prices, coupons and minimum spend,
   priced exactly by the optimiser and checked against a brute-force reference on inputs small
   enough to try every assignment of lines to stores.
4. **Price-target alerts** driven by the same pricing engine.
5. If time remains, **a crash-safe sync engine** for messy legacy supermarket feeds: a
   deterministic fake feed server and an idempotent sync.

### Status after milestone 1: open points, risks, next

The full tables are at the end of [`docs/DECISIONS.md`](docs/DECISIONS.md) ("Milestone 1: status at the end of
step 4"). In short:

- **Done**: `optimizePurchaseLarge` equal to the exhaustive optimiser on every input checked (generated cities up to
  16 stores in the unit tests, 17 instances of 20 and 24 stores by hand, 19 tie cases built on purpose); the milestone-1
  targets are met. The generator gives every branch of a chain the same prices, as the price sync does (TECH_SPEC 4.2);
  with a different price at every store the same 24-store targets take about 20 times longer, still under 4 s in total.
- **Open points**: about twenty decisions of the milestone are still marked Proposed; whether `optimizer.ts` may gain
  the milestone-2 rules first (milestone 1 left it unchanged on purpose); the tie rule for opening hours; the test time
  of the milestone's suites (about 70 s on a slow run); when the API switches to the large optimiser; older open
  decisions (D-27, D-38, D-51, D-101, D-252).
- **Main risk**: the 40-store target of milestone 2. Without hours or a time limit, 40 stores x 150 lines with a home
  take from about 3 s to 13 s depending on the machine, because the search with travel tries every combination of a
  chain's branches; store classes with travel, and the trip time limit, are the planned answer.
- **Next**: agree the tie rule; add opening hours and the trip time limit to the exhaustive optimiser first; then
  `data/opening-hours.csv` with a `002` migration, the time limit as a cut in the search, store classes with travel, and
  the 40-store benchmarks.

### Success targets

Each target is checked by automated tests:

- **Exact equivalence**: deeply equal to the exhaustive optimiser on every generated input of up to
  16 stores.
- **24 stores**: three generated 24-store, 30-line instances (stores within about 9 km of home,
  `travelCostPerKm` 0.5, `maxStores` 24) finish in under 4 s in total, or in under 1.5 s in total
  without a home location.
- **40 stores**: three generated 40-store, 150-line instances with opening hours and a trip time
  limit each finish in under 10 s.
- **No fallback to exhaustive search**: a 20-store instance finishes in under 1.5 s; visiting every
  subset takes about 3 s there.
- **Deterministic and pure**: no randomness, no clock, no state between calls, no mutated arguments.

## Requirements

- Node.js 20 or newer
- PostgreSQL 13 or newer

## Quick start

```bash
npm ci
cp .env.example .env        # then fill in DATABASE_URL, TEST_DATABASE_URL, JWT_SECRET, DEMO_PASSWORD
export $(grep -v '^#' .env | xargs)
npm run db:reset            # create the schema, load stores, products, prices and demo data
npm run dev                 # API on :3001, web app on :5173
```

Production-style run (one process serving the API and the built web app):

```bash
npm run build
npm start                   # http://localhost:3001
```

The server applies pending migrations on start and seeds an empty database by itself.

There are no built-in credentials. The server stops at start-up with a message naming what is
missing when `DATABASE_URL` or `JWT_SECRET` is unset, and the database commands stop without
`DATABASE_URL`. The demo users (`demo@grocerysave.test` and `partner@grocerysave.test`, defined in
`server/src/db/seed.ts`) log in with `DEMO_PASSWORD`; without it they get a random password that
nobody knows. The tests make their own random secrets and passwords
(`tests/fixtures/credentials.ts`).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | API server (watch mode) and Vite dev server together |
| `npm run build` | Production build of the web app into `dist/` |
| `npm start` | API server; also serves `dist/` when it exists |
| `npm run db:migrate` | Apply pending SQL migrations |
| `npm run db:seed` | Migrate, then load catalog, prices and demo data (idempotent) |
| `npm run db:reset` | Drop everything, migrate and seed |
| `npm run sync-prices` | Re-read every supermarket price feed now |
| `npm run test:unit` | Pure logic tests (no database) |
| `npm run test:web` | React component tests (jsdom, Testing Library; no browser) |
| `npm run test:api` | API tests against `TEST_DATABASE_URL` (the database is wiped) |
| `npm test` | All tests in band: unit, web (React components, jsdom) and API (wipes `TEST_DATABASE_URL`) |
| `npm run typecheck` / `npm run lint` | Static checks |

## Logs

Execution logs are written for troubleshooting:

- `logs/app/grocerysave-YYYY-MM-DD.log` holds one JSON object per line (`time`, `level`, `component`,
  `event`, `message`, plus context such as `source`, `line` and `reason`). A new file starts each
  day (UTC).
- A readable copy of each record goes to stderr.
- Settings (see `.env.example`): `LOG_LEVEL` (`debug`, `info`, `warn`, `error`, `silent`; default
  `info`), `LOG_DIR` (empty disables the file) and `LOG_CONSOLE`.

For example, a feed row that cannot be read is logged as `row_skipped`, with the file, the line
number, a reason code and the raw line:

```bash
grep '"event":"row_skipped"' logs/app/grocerysave-*.log
```

## How it is organised

```
data/
  stores.csv, products.csv         catalog
  mock-api/<chain>/<date>.csv      mocked supermarket API responses, one per weekly snapshot
server/
  migrations/                      SQL schema
  src/providers/                   one adapter per feed format -> normalised price rows
  src/jobs/syncPrices.ts           ingests feeds into Postgres; also runs on a timer
  src/routes/, src/services/       Express API
  src/db/                          pool, migrations, seed, CLI
  tests/                           API tests (Jest + supertest)
src/
  models/                          shared types (browser and server)
  utils/                           pure logic: list parsing, product matching, comparison,
                                   purchase optimisation, route planning, deal detection
  services/api.ts                  typed API client
  hooks/, store/, contexts/        React state
  components/                      shopping-list, comparison, optimization, settings, layout, ui
  pages/                           routed pages (lazy-loaded)
tests/fixtures/spreadsheet.ts      golden dataset used by the tests
```

## Mocked supermarket APIs

Each chain publishes a weekly price feed. In this project a feed is a CSV file under
`data/mock-api/<chain>/<YYYY-MM-DD>.csv`, in one of three formats (`standard`, `cents`, `flyer`)
that mimic how real feeds differ: column names, separators, prices in cents, sale flags.

A provider adapter (`server/src/providers/`) turns each format into the same normalised rows.
`syncPrices` stores them in `price_history`; the `current_prices` view exposes the latest price per
store and product. The sync runs at start-up, on a timer (`PRICE_SYNC_INTERVAL_MINUTES`) and on
demand from Settings. To simulate a new week, add a CSV with a later date and sync.

To connect a real API later, write a provider that fetches over HTTP and returns the same rows.

## The comparison numbers

For a list, the comparison matrix shows the price of every item at every store, plus:

- **Total cost** per store: buying everything there.
- **Optimal total**: the sum of each item's lowest price, i.e. splitting across stores.
- **vs optimal**: store total minus the optimal total (percentage of the optimal total).
- **vs cheapest store**: store total minus the cheapest store's total.
- **Savings**: average store total minus the optimal total (percentage of the average).

The purchase planner goes further: given a maximum number of stores and a travel cost per
kilometre, it searches every combination of stores and returns the plan with the lowest
items-plus-travel total, with the stops ordered into the shortest round trip from home.

## Scope notes

- Photo upload of a shopping list is not implemented: it needs an OCR service, which is not
  available offline.
- Shared lists stay in sync by polling every few seconds rather than a push channel.
- Distances are straight-line; travel times use a fixed average speed per travel mode.

## License

GrocerySave is released under the MIT License; see [`LICENSE`](LICENSE) at the repository root
(Copyright (c) 2026 dikedigital).
