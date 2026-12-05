/**
 * Renders the plan view's finished components on one static page, with the app's real styles, for a
 * look in a browser (MANUAL_TESTING M51.4, M52.4): the summary cards, the "By number of stores" table and the
 * per-store cards of TECH_SPEC 7.2.5 to 7.2.7, on the test data of src/components/optimization/__tests__/planData.ts (real
 * optimisations of the golden basket, and made-up stores). Grows with the iteration.
 *
 *   npm run build                                   # first: the page uses dist/'s Tailwind CSS
 *   npx tsx tests/manual/plan-preview.ts            # writes logs/manual/plan-preview.html
 *
 * The table's buttons work on the page (a small wrapper keeps the selection, as the plan page does).
 * Run from the repository root.
 */
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const ROOT = process.cwd();
const output = path.resolve(process.argv[2] ?? 'logs/manual/plan-preview.html');

const assets = path.join(ROOT, 'dist', 'assets');
const cssFile = fs.existsSync(assets) ? fs.readdirSync(assets).find((name) => /^index-.*\.css$/.test(name)) : undefined;
if (!cssFile) {
  console.error('no dist/assets/index-*.css: run `npm run build` first (the page uses the built Tailwind CSS)');
  process.exit(1);
}
const css = fs.readFileSync(path.join(assets, cssFile), 'utf8');

const entry = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import StoreCountTable from './src/components/optimization/StoreCountTable';
import PlanStoreCard from './src/components/optimization/PlanStoreCard';
import PlanSummary from './src/components/optimization/PlanSummary';
import RouteMap from './src/components/optimization/RouteMap';
import { planRoute } from './src/utils/route';
import { planKey } from './src/components/optimization/planKey';
import {
  DOWNTOWN, EASTSIDE, FRESH, MADE_UP_BY_ID, PORT_MARLOWE_BY_ID, WESTEND,
  goldenWithTravel, goldenWithoutTravel, line, plan, planStore, route,
  golden, farAndNear, noCompleteStore, FAR_NEAR_BY_ID, PORT_MARLOWE, DEMO_HOME,
} from './src/components/optimization/__tests__/planData';

const withTravel = goldenWithTravel();
const withoutTravel = goldenWithoutTravel();

const madeUp = [
  plan([FRESH.id], { itemsTotal: 12, grandTotal: 12, route: route([FRESH.id], 0, 0) }),
  plan([EASTSIDE.id, DOWNTOWN.id], { itemsTotal: 1200, travelDistanceKm: 12.34, travelCost: 34.5, grandTotal: 1234.5, route: route([EASTSIDE.id, DOWNTOWN.id], 65, 12.34) }),
  plan([WESTEND.id, 's-ghost', FRESH.id], { itemsTotal: 1190.25, travelDistanceKm: 40.04, travelCost: 140.14, grandTotal: 1330.39, route: route([WESTEND.id, 's-ghost', FRESH.id], 125.6, 40.04) }),
];

function Selectable({ plans, bestPlan, storeById, initial }) {
  const [selectedKey, setSelectedKey] = useState(initial);
  return (
    <>
      <StoreCountTable plans={plans} bestPlan={bestPlan} selectedKey={selectedKey} storeById={storeById}
        onSelect={(p) => setSelectedKey(planKey(p))} />
      <p className="text-xs text-gray-500">selectedKey: <code>{String(selectedKey)}</code></p>
    </>
  );
}

function Scenario({ title, expect, children }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
      <p className="text-sm text-gray-600"><b>Expect:</b> {expect}</p>
      {children}
    </section>
  );
}

const best = withTravel.bestPlan;

const mk = (id, name, lat, lng) => ({ id, chainId: id, chainName: 'Chain', name, address: '1 Main St', city: 'Springfield', location: { lat, lng } });
const through = (origin, stops, roundTrip = true) => ({
  mode: 'driving', origin, roundTrip, returnDistanceKm: 0, totalDistanceKm: 0, totalDurationMin: 0,
  stops: stops.map((s) => ({ storeId: s.id, name: s.name, location: s.location, legDistanceKm: 0, legDurationMin: 0 })),
});
const ALPHA = mk('a', 'Alpha Market', 40.01, -74.01), BETA = mk('b', 'Beta Foods', 40.02, -73.98), GAMMA = mk('g', 'Gamma Grocers', 39.99, -73.97);
const TWIN_A = mk('ta', 'Twin Market A', 40.0005, -74.0005), TWIN_B = mk('tb', 'Twin Market B', 40.00051, -74.00049);
const mapBox = (children) => <div className="max-w-3xl">{children}</div>;
const route3 = best.route;
const stopOf = (id) => route3.stops.findIndex((s) => s.storeId === id) + 1;

function Page() {
  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900">Plan view: route map, summary, plans by number of stores, store cards</h1>
      <Scenario title="M1. Map: the best plan's route (demo home, 3 stops, 5 other stores)"
        expect="a blue square Home with its label below; green discs 1 GreenLeaf Market Old To… (the name cut), 2 City Pantry Downtown, 3 Sunrise Market Harbor V…, joined by a green line from home through 1, 2, 3 and back home, an arrow in the middle of each long leg pointing along the route; five small grey dots with grey names (FreshMart, ValuGrocer, Harvest, Budget Basket, Corner Co-op). North is up: Harvest Foods Lakeside is the highest point, Budget Basket Southside the lowest. Scale bar bottom left: 2 km, about 68 units long. N with an arrow top right. Labels near the right edge end at their marker, to its left; no label leaves the map. Below: the legend, five entries. Hover a marker: its tooltip (title).">
        {mapBox(<RouteMap route={best.route} stores={PORT_MARLOWE} />)}
      </Scenario>
      <Scenario title="M2. Map: one stop (FreshMart), 7 other stores"
        expect="Home, one disc 1 FreshMart Beacon Street, a line there and back with an arrow on each leg if it is at least 36 units long; seven grey dots.">
        {mapBox(<RouteMap route={planRoute(DEMO_HOME, [PORT_MARLOWE[0]])} stores={PORT_MARLOWE} />)}
      </Scenario>
      <Scenario title="M3. Map: eight stops (every store)"
        expect="discs 1 to 8 in visiting order (FreshMart, GreenLeaf, City Pantry, Sunrise, Budget Basket, ValuGrocer, Harvest, Corner Co-op), no grey dot; the line closes back at Home. Labels may touch where stores are close (Home, FreshMart and Corner Co-op); the numbers stay readable.">
        {mapBox(<RouteMap route={planRoute(DEMO_HOME, PORT_MARLOWE)} stores={PORT_MARLOWE} />)}
      </Scenario>
      <Scenario title="M4. Map: the spec's example, one way"
        expect="Home at (241, 261), 1 Alpha Market up-left, 2 Beta Foods at the top edge; the line ends at Beta Foods (one way); Gamma Grocers grey at the bottom right with its label on the left of the dot; scale 1 km, about 92 units.">
        {mapBox(<RouteMap route={through({ lat: 40, lng: -74 }, [ALPHA, BETA], false)} stores={[ALPHA, BETA, GAMMA]} />)}
      </Scenario>
      <Scenario title="M5. Map: two stops almost at the same place"
        expect="the two discs 1 and 2 on top of each other (about a unit apart, as the spec draws everything at its projected position), their labels overlapping; Home 60 m away at the bottom left; scale 100 m, 77 units. Known limit: the map does not spread markers apart.">
        {mapBox(<RouteMap route={through({ lat: 40, lng: -74 }, [TWIN_A, TWIN_B])} stores={[TWIN_A, TWIN_B]} />)}
      </Scenario>
      <Scenario title="M6. Map: no stops"
        expect="only Home in the middle, the scale (100 m) and N; no line visible, no numbers; the legend all the same.">
        {mapBox(<RouteMap route={through({ lat: 40, lng: -74 }, [])} stores={[]} />)}
      </Scenario>
      <Scenario title="S1. Summary: the best plan is three stores (demo home, 0.35 per km)"
        expect="three cards side by side on a wide window (one per row on a phone). Cheapest single store $136.75 / FreshMart Beacon Street / Items $135.51 + travel $1.24 / Travel time 5 min. Best plan $123.69 / 3 stores: GreenLeaf Market Old Town, City Pantry Downtown, Sunrise Market Harbor View / Items $119.36 + travel $4.33 (12.4 km) / Travel time 19 min. Savings vs single store $13.06 / 9.55% less than shopping at one store. / 14 min more travel than the cheapest single store. Each line on its own line.">
        <PlanSummary result={golden({ rate: 0.35 })} storeById={PORT_MARLOWE_BY_ID} />
      </Scenario>
      <Scenario title="S2. Summary: the best plan is one store, no saving (5.00 per km)"
        expect="$153.26 twice (FreshMart, 1 store: FreshMart Beacon Street, Items $135.51 + travel $17.75 (3.5 km), Travel time 5 min); Savings $0.00 / Splitting the shop does not beat the cheapest single store. and no time line.">
        <PlanSummary result={golden({ rate: 5 })} storeById={PORT_MARLOWE_BY_ID} />
      </Scenario>
      <Scenario title="S3. Summary: no stores"
        expect="None / No store has a price for the items on this list.; None / No plan could be made.; $0.00 / Splitting the shop does not beat the cheapest single store.">
        <PlanSummary result={golden({ stores: [] })} storeById={new Map()} />
      </Scenario>
      <Scenario title="S4. Summary: no route (no home)"
        expect="$134.61 / Sunrise Market Harbor View / Items $134.61 (no travel, no time); $119.36 / 3 stores ... / Items $119.36 + travel $0.00; $15.25 / 11.33% less than shopping at one store. (no time line).">
        <PlanSummary result={golden({ home: null })} storeById={PORT_MARLOWE_BY_ID} />
      </Scenario>
      <Scenario title="S5. Summary: the best plan saves money and time (walking)"
        expect="$13.78 / Warehouse (Costco) / Items $6.00 + travel $7.78 / Travel time 4 h 27 min; $6.33 / 2 stores: Corner Deli, Eastside Foods / Items $5.00 + travel $1.33 (3.8 km) / Travel time 46 min; $7.45 / 54.06% less than shopping at one store. / 3 h 41 min less travel than the cheapest single store.">
        <PlanSummary result={farAndNear('walking')} storeById={FAR_NEAR_BY_ID} />
      </Scenario>
      <Scenario title="S6. Summary: no store sells every item (D-27, decided: D-255)"
        expect="$3.00 / Corner Deli / Items $3.00; $7.00 / 2 stores: Corner Deli, Eastside Foods; Savings — / No single store sells every item, so there is no single-store price to compare with. (D-255).">
        <PlanSummary result={noCompleteStore()} storeById={FAR_NEAR_BY_ID} />
      </Scenario>
      <Scenario title="1. With travel (golden basket, demo home, 0.35 per km): the best plan selected"
        expect="three rows. 1 store FreshMart Beacon Street: $135.51, 3.5 km, 5 min, $1.24, $136.75. 2 stores FreshMart Beacon Street, GreenLeaf Market Old Town: $126.20, 7.1 km, 11 min, $2.49, $128.69. 3 stores with a green Best badge (trophy icon) and the three names on a second line: $119.36, 12.4 km, 19 min, $4.33, $123.69. Row 3 is selected: pale green background, a dark green bar on its left edge and a filled green Showing button; the others have an outlined Show button. Clicking Show on another row moves the selection (the key below the table changes). The numbers are right-aligned and line up. Tab moves from button to button with a visible focus ring.">
        <Selectable plans={withTravel.byStoreCount} bestPlan={withTravel.bestPlan} storeById={PORT_MARLOWE_BY_ID} initial={planKey(withTravel.bestPlan)} />
      </Scenario>
      <Scenario title="2. No home location: no travel, nothing selected"
        expect="Travel distance and Travel time are an em dash (—) in every row, Travel cost $0.00; items equal grand total: $134.61, $124.70, $119.36 (Best on 3 stores). Every button says Show; none is filled.">
        <Selectable plans={withoutTravel.byStoreCount} bestPlan={withoutTravel.bestPlan} storeById={PORT_MARLOWE_BY_ID} initial={null} />
      </Scenario>
      <Scenario title="3. Made-up plans: labels, unknown store, long trips"
        expect="row 1: 1 store Fresh Mart Maple, a 0 km route: dashes. Row 2: 2 stores Eastside Foods, Downtown (Costco): $1,200.00, 12.3 km, 1 h 5 min, $34.50, $1,234.50. Row 3: 3 stores COSTCO Westend, s-ghost, Fresh Mart Maple: 40.0 km, 2 h 6 min. No Best badge (no best plan given). On a narrow window (phone) the table scrolls sideways inside the card; the page itself does not.">
        <Selectable plans={madeUp} bestPlan={null} storeById={MADE_UP_BY_ID} initial={null} />
      </Scenario>
      <Scenario title="4. The best plan's stores, in route order"
        expect="three cards (two per row on a wide window): a green disc 1 GreenLeaf Market Old Town, GreenLeaf Market · 18 Magnolia Avenue, Port Marlowe, 5 items, Subtotal $45.19; 2 City Pantry Downtown ($36.97); 3 Sunrise Market Harbor View ($37.20). Columns Item, Qty, Unit price, Total, numbers right-aligned; the Subtotal row bold, its label spanning the first three columns. The caption (Items to buy at ...) is not visible.">
        <div className="grid gap-4 lg:grid-cols-2">
          {best.storeIds.map((id) => {
            const ps = best.stores.find((s) => s.storeId === id);
            return <PlanStoreCard key={id} planStore={ps} store={PORT_MARLOWE_BY_ID.get(id)} stopNumber={stopOf(id)} />;
          })}
        </div>
      </Scenario>
      <Scenario title="5. Cards: quantities, thousands, an unknown store, no stop, no lines"
        expect="Fresh Mart Maple without a disc: quantities 2, 0.5, 1.25, 1,500, 0.33; Party tent $1,234.50; Subtotal $1,283.46. s-ghost: the id as the heading, no address line, Milk 1 $3.00. Downtown with stop 4 and no lines: just the header row and Subtotal $0.00.">
        <div className="grid gap-4 lg:grid-cols-2">
          <PlanStoreCard store={FRESH} stopNumber={null} planStore={planStore(FRESH.id, [
            line('k1', 'Whole milk', 2, 3.19, 6.38), line('k2', 'Bananas', 0.5, 1.5, 0.75), line('k3', 'Cheddar', 1.25, 8.8, 11),
            line('k4', 'Paper cups', 1500, 0.02, 30), line('k5', 'Flour', 0.333333, 2.5, 0.83), line('k6', 'Party tent', 1, 1234.5, 1234.5),
          ], 1283.46)} />
          <PlanStoreCard store={undefined} stopNumber={3} planStore={planStore('s-ghost', [line('k1', 'Milk', 1, 3, 3)], 3)} />
          <PlanStoreCard store={DOWNTOWN} stopNumber={4} planStore={planStore(DOWNTOWN.id, [], 0)} />
        </div>
      </Scenario>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<Page />);
`;

async function main() {
  const bundle = await build({
    stdin: { contents: entry, resolveDir: ROOT, sourcefile: 'plan-preview-entry.tsx', loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    minify: true,
    logLevel: 'silent',
  });
  const script = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Plan view preview</title><style>${css}</style></head>
<body class="bg-gray-50"><div id="root"></div><script>${script}</script></body></html>
`;
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, html);
  console.log(`wrote ${path.relative(ROOT, output)} (styles from dist/assets/${cssFile}): open it in a browser`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
