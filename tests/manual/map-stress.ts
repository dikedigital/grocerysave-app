/**
 * Stress cases for the route map (TECH_SPEC 7.2.4; MANUAL_TESTING M54): long and wide names, stops at the same
 * coordinates, a very large spread. Writes logs/manual/map-stress.html, one RouteMap per case, each with an id
 * (`case-<n>`) and a title, for a look in a browser and for the measuring script in M54.
 *
 *   npm run build                                   # first: the page uses dist/'s Tailwind CSS
 *   npx tsx tests/manual/map-stress.ts
 *
 * Run from the repository root.
 */
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const ROOT = process.cwd();
const output = path.resolve(process.argv[2] ?? 'logs/manual/map-stress.html');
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
import RouteMap from './src/components/optimization/RouteMap';
import { planRoute } from './src/utils/route';
import { PORT_MARLOWE, DEMO_HOME } from './src/components/optimization/__tests__/planData';

const mk = (id, name, lat, lng) => ({ id, chainId: id, chainName: 'Chain', name, address: '1 Main St', city: 'Springfield', location: { lat, lng } });
const through = (origin, stops, roundTrip = true) => ({
  mode: 'driving', origin, roundTrip, returnDistanceKm: 0, totalDistanceKm: 0, totalDurationMin: 0,
  stops: stops.map((s) => ({ storeId: s.id, name: s.name, location: s.location, legDistanceKm: 0, legDurationMin: 0 })),
});
const HOME = { lat: 40, lng: -74 };
const W24 = 'W'.repeat(24);
const M40 = 'MMMMMMMMMM WWWWWWWWWW MMMMMMMMMM WWWWWWWWWW';
const CJK = '東京中央卸売市場スーパーマーケット本店食品館新館別館';
const EMOJI = '🍎🍐🍊🍋🍌🍉🍇🍓🫐🍈🍒🍑🥭🍍🥥🥝🍅🍆🥑🥦🥬🥒🌶🫑🌽';
const NOSPACE = 'Supercalifragilisticexpialidociousmarket';

// Long and wide names at the left edge, the centre and the right edge (x about 56, 320 and 584).
const wideStops = [mk('w1', W24, 40, -74.05), mk('w2', M40, 40, -74), mk('w3', CJK, 40, -73.95)];
const wideOthers = [mk('w4', EMOJI, 40.02, -74.05), mk('w5', NOSPACE, 40.02, -73.95), mk('w6', EMOJI, 39.98, -74)];
// Eight stores in one building, plus home 2 km away.
const mall = Array.from({ length: 8 }, (_, i) => mk('m' + i, 'Mall Store ' + String.fromCharCode(65 + i), 40.018, -74));
// Port Marlowe plus a store 300 km away (north), as a stop and as another store.
const far = mk('far', 'Far North Wholesale', 29.2 + 300 / 111.32, -81.05);
const town = PORT_MARLOWE;

const CASES = [
  ['1. Long and wide names, stops at the left, centre and right', through(HOME, wideStops), [...wideStops, ...wideOthers]],
  ['2. Two stops at exactly the same coordinates', through(HOME, [mk('s1', 'Twin A', 40.01, -74.01), mk('s2', 'Twin B', 40.01, -74.01)]), []],
  ['3. Home and every stop at the same point', through(HOME, [mk('s1', 'Same Place One', 40, -74), mk('s2', 'Same Place Two', 40, -74)]), []],
  ['4. Eight stops in one building', through(HOME, mall), mall],
  ['5. Eight other stores in one building, one stop elsewhere', through(HOME, [mk('x', 'Corner Shop', 39.99, -74.01)]), [...mall, mk('x', 'Corner Shop', 39.99, -74.01)]],
  ['6. A stop 300 km away, the town as other stores', planRoute(DEMO_HOME, [far, town[2], town[4]]), [...town, far]],
  ['7. Eight town stops and one 300 km away', planRoute(DEMO_HOME, [...town, far]), [...town, far]],
  ['8. A store 300 km away that is not on the route', planRoute(DEMO_HOME, [town[0]]), [...town, far]],
  ['9. Stops 300 km apart east-west, one way', through(HOME, [mk('e1', 'West End', 40, -74 - 1.76), mk('e2', 'East End', 40, -74 + 1.76)], false), []],
  ['10. The same store twice in the store list (a data error)', through(HOME, [mk('x', 'Corner Shop', 39.99, -74.01)]), [mall[0], mall[1], mall[0]]],
];

function Page() {
  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <h1 className="text-2xl font-bold">Route map stress cases</h1>
      {CASES.map(([title, route, stores], i) => (
        <section key={i} id={'case-' + (i + 1)} className="space-y-2">
          <h2 className="font-semibold">{title}</h2>
          <RouteMap route={route} stores={stores} />
        </section>
      ))}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<Page />);
`;

async function main() {
  const bundle = await build({
    stdin: { contents: entry, resolveDir: ROOT, sourcefile: 'map-stress-entry.tsx', loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
    logLevel: 'silent',
  });
  const script = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Route map stress cases</title><style>${css}</style></head>
<body class="bg-gray-50"><div id="root"></div><script>${script}</script></body></html>
`;
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, html);
  console.log(`wrote ${path.relative(ROOT, output)}: open it in a browser, or measure it (MANUAL_TESTING M54)`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
