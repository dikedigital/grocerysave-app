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

Current state: `test:unit` runs 2,170 tests and `test:web` runs 448. On macOS, one `fetchChainFeed`
test fails because the default disk is case-insensitive; it passes on Linux. The comparison
tests check every number against a golden 16 × 8 price matrix (`tests/fixtures/spreadsheet.ts`).
`tests/manual/` holds runnable checks and deliberate-bug scripts that confirm the tests catch
real mistakes.

`bash vm-selftest.sh` checks a fresh machine before work starts: Node version, native binaries,
type check, lint, build and the two Postgres databases. It needs no network.

## Roadmap: purchase optimisation at scale

The current optimiser is exact but visits every subset of stores: 2^n subsets for n stores. That
is instant for 8 stores and about a minute for 24. The next milestone is an exact branch-and-bound
optimiser (`optimizePurchaseLarge`) for city-sized store lists. Choosing which stores to buy from
and routing between them combines store selection with a travelling-salesman route, which is
NP-hard in general.

Success targets, each checked by automated tests:

- **Exact equivalence**: on every input, the result is deeply equal to the exhaustive optimiser's.
  That includes the best plan for every store count, every tie-break, the route and the rounded
  costs.
- **Speed with travel**: three generated 24-store, 30-line instances (stores within about 9 km of
  home, `travelCostPerKm` 0.5, `maxStores` 24) finish in under 4 seconds in total.
- **Speed without a home**: the same three instances finish in under 1.5 seconds in total.
- **No fallback**: a 20-store instance finishes in under 1.5 seconds; exhaustive search takes about
  3 seconds there.
- Deterministic and pure: no randomness, no clock, no state between calls, no mutated arguments.

Also planned: live list updates over server-sent events (replacing polling), pack sizes and unit
prices, price targets and alerts, cheaper substitutes, and trip spending with budgets.

## Requirements

- Node.js 20 or newer
- PostgreSQL 13 or newer

## Quick start

```bash
npm ci
cp .env.example .env        # then edit DATABASE_URL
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
The demo account is defined in `server/src/db/seed.ts`.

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
