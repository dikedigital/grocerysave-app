/**
 * Renders the comparison view's finished components on one static page, with the app's real styles,
 * for a look in a browser (MANUAL_TESTING M45.4, M46.4): the summary cards, store cards and price matrix
 * of TECH_SPEC 7.1.4 to 7.1.6, on the test data of src/components/comparison/__tests__/comparisonData.ts
 * and on the golden dataset (tests/fixtures).
 *
 *   npm run build                                   # first: the page uses dist/'s Tailwind CSS
 *   npx tsx tests/manual/comparison-preview.ts      # writes logs/manual/comparison-preview.html
 *
 * Scenarios: (1) a store is cheapest, (2) no store sells every item, (3) store cards with one and with
 * several missing items, (4) the golden basket (16 items, 8 stores). The page states what to look for.
 * Run from the repository root.
 */
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const ROOT = process.cwd();
const output = path.resolve(process.argv[2] ?? 'logs/manual/comparison-preview.html');

const assets = path.join(ROOT, 'dist', 'assets');
const cssFile = fs.existsSync(assets) ? fs.readdirSync(assets).find((name) => /^index-.*\.css$/.test(name)) : undefined;
if (!cssFile) {
  console.error('no dist/assets/index-*.css: run `npm run build` first (the page uses the built Tailwind CSS)');
  process.exit(1);
}
const css = fs.readFileSync(path.join(assets, cssFile), 'utf8');

const entry = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import SummaryCards from './src/components/comparison/SummaryCards';
import StoreCard from './src/components/comparison/StoreCard';
import ComparisonTable from './src/components/comparison/ComparisonTable';
import HeatLegend from './src/components/comparison/HeatLegend';
import { GOLDEN_LINES, GOLDEN_PRICES, GOLDEN_STORES } from './tests/fixtures/golden';
import { STORE_A, STORE_B, STORE_C, mixedResponse, respond } from './src/components/comparison/__tests__/comparisonData';

const mixed = mixedResponse();
const noComplete = respond(
  [{ key: 'm', label: 'Milk', quantity: 1, productId: 'p-milk' }, { key: 'e', label: 'Eggs', quantity: 1, productId: 'p-eggs' }],
  [STORE_A, STORE_B],
  { 'p-milk': { 's-a': 3 }, 'p-eggs': { 's-b': 4 } },
);
const golden = respond(GOLDEN_LINES, GOLDEN_STORES, GOLDEN_PRICES, 'Weekly basics');
const several = respond(
  ['Milk', 'Eggs', 'Bread', 'Tea'].map((label) => ({ key: label, label, quantity: 1, productId: 'p-' + label })),
  [STORE_A, STORE_B],
  { 'p-Milk': { 's-a': 3 }, 'p-Eggs': { 's-a': 4 }, 'p-Bread': { 's-a': 2 }, 'p-Tea': { 's-a': 5, 's-b': 4 } },
);

function cardsOf(data) {
  const stores = new Map(data.stores.map((s) => [s.id, s]));
  const labels = new Map(data.result.rows.map((r) => [r.key, r.label]));
  return data.result.storeTotals.map((total) => (
    <StoreCard key={total.storeId} store={stores.get(total.storeId)} total={total}
      isCheapest={total.storeId === data.result.summary.cheapestStoreId}
      missingLabels={total.missingKeys.map((k) => labels.get(k) ?? k)} />
  ));
}

function Table({ data, selectedKey = null }) {
  return (
    <div className="space-y-3">
      <HeatLegend />
      <ComparisonTable data={data} selectedKey={selectedKey} onSelectRow={() => {}} />
    </div>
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

function Page() {
  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8">
      <h1 className="text-2xl font-bold text-gray-900">Comparison view: summary cards, price matrix, store cards</h1>
      <Scenario title="1. A store is cheapest"
        expect="four summary cards side by side on a wide window (two per row on a tablet, one on a phone): $12.90 / Smith, Jones & Co (Harbor Foods), $12.48, $1.12 with 8.24% below the average store ($13.60), 3. The legend, then the matrix: headers with store and chain, Cheapest under Smith, Jones & Co; Milk &quot;organic&quot; ×2 with $5.98 deep green, $7.50 light red, $6.40 in between; Eggs with a grey dash under FreshMart Downtown; Bread all deep green; Pasta sauce ×1.5 with no product match and dashes; Eggs highlighted as the selected row. Footer: $12.90 green, $7.98 on amber with missing 1, $14.30 red; $13.60 $14.30 $12.48 $1.12 8.24% on the right; the two comparison rows with the money above the percentage. Below, three store cards; only Smith, Jones & Co has the green Cheapest badge and a green outline; FreshMart Downtown has the amber note Missing 1 item: Eggs.">
        <SummaryCards data={mixed} />
        <Table data={mixed} selectedKey="k-eggs" />
        <div className="grid gap-4 sm:grid-cols-2">{cardsOf(mixed)}</div>
      </Scenario>
      <Scenario title="2. No store sells every item"
        expect="Cheapest single store: None, No single store sells every item on this list.; Potential savings: a dash and No store sells every item, so there is no average to compare with. (D-241); no Cheapest badge anywhere; in the matrix no total is coloured, each says missing 1; each store card has a Missing 1 item note.">
        <SummaryCards data={noComplete} />
        <Table data={noComplete} />
        <div className="grid gap-4 sm:grid-cols-2">{cardsOf(noComplete)}</div>
      </Scenario>
      <Scenario title="3. Several missing items"
        expect="FreshMart Downtown: Missing 3 items: Milk, Eggs, Bread, on one or more lines, the icon at the top left of the note.">
        <div className="grid gap-4 sm:grid-cols-2">{cardsOf(several)}</div>
      </Scenario>
      <Scenario title="4. The golden basket (16 items, 8 stores)"
        expect="$134.61 / Sunrise Market Downtown, $115.56, $28.53 with 19.80% below the average store ($144.09), 8. The matrix is wider than the window: it scrolls sideways inside its frame, the Item column and the header row stay in place while scrolling, and every row has a deep green lowest price. Footer: $134.61 (Sunrise) deep green, $154.51 (Harvest Foods) red.">
        <SummaryCards data={golden} />
        <Table data={golden} />
      </Scenario>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<Page />);
`;

async function main() {
  const bundle = await build({
    stdin: { contents: entry, resolveDir: ROOT, sourcefile: 'comparison-preview-entry.tsx', loader: 'tsx' },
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
<title>Comparison view preview</title><style>${css}</style></head>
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
