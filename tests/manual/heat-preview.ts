/**
 * Writes an HTML page showing heatColor and heatLegendSteps (TECH_SPEC 7.1.2) as a browser renders
 * them, for a visual check (MANUAL_TESTING M43). jsdom cannot show these colours: it drops the
 * space-separated hsl() syntax the spec requires (D-233), so the page is the way to see them.
 *
 *   npx tsx tests/manual/heat-preview.ts [output.html]     (default logs/manual/heat-preview.html)
 *
 * Each cell shows the value, its rank and the exact CSS background; the page title lists what to
 * look for. Open the file in any browser.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { CSSProperties } from 'react';
import { heatColor, heatLegendSteps } from '../../src/components/comparison/heatColor';
import type { Heat } from '../../src/components/comparison/heatColor';

const output = path.resolve(process.argv[2] ?? 'logs/manual/heat-preview.html');

/** React style object -> CSS text (backgroundColor -> background-color; numbers as they are). */
function cssText(style: CSSProperties): string {
  return Object.entries(style)
    .map(([key, value]) => `${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${String(value)}`)
    .join('; ');
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function cell(label: string, heat: Heat): string {
  return `<td style="${escape(cssText(heat.style))}"><b>${escape(label)}</b><br>${heat.rank}<br><code>${escape(
    String(heat.style.backgroundColor),
  )}</code></td>`;
}

function row(title: string, note: string, cells: string[]): string {
  return `<h2>${escape(title)}</h2><p>${escape(note)}</p><table><tr>${cells.join('')}</tr></table>`;
}

const sections = [
  row('A row of 10, 12.5 and 15 (low 10, high 15)', 'Expect: deep green with white bold text, then amber, then light red.', [
    cell('10', heatColor(10, 10, 15)),
    cell('12.5', heatColor(12.5, 10, 15)),
    cell('15', heatColor(15, 10, 15)),
  ]),
  row('Outside the range (low 10, high 15)', 'Expect: 8 looks exactly like 10, and 20 exactly like 15.', [
    cell('8', heatColor(8, 10, 15)),
    cell('10', heatColor(10, 10, 15)),
    cell('15', heatColor(15, 10, 15)),
    cell('20', heatColor(20, 10, 15)),
  ]),
  row('Every value equal (4, 4, 4)', 'Expect: three identical deep green cells.', [4, 4, 4].map((v) => cell(String(v), heatColor(v, 4, 4)))),
  row('The legend: heatLegendSteps()', 'Expect: green, yellow-green, amber, orange, red; only the first is bold white.', heatLegendSteps().map((heat, i) => cell(`step ${i}`, heat))),
  row(
    'The whole scale: 0 to 100 in steps of 10',
    'Expect: the colour moves steadily from green through yellow and orange to red; text stays readable on every cell.',
    Array.from({ length: 11 }, (_, i) => cell(String(i * 10), heatColor(i * 10, 0, 100))),
  ),
];

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>heatColor preview</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 24px; color: #111827; }
  table { border-collapse: collapse; margin-bottom: 8px; }
  td { border: 1px solid #d1d5db; padding: 8px 12px; min-width: 110px; font-size: 13px; }
  code { font-size: 11px; }
  h2 { font-size: 16px; margin: 20px 0 4px; } p { margin: 0 0 8px; font-size: 13px; color: #4b5563; }
</style></head>
<body><h1>heatColor preview (TECH_SPEC 7.1.2)</h1>${sections.join('\n')}</body></html>
`;

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, html);
console.log(`wrote ${path.relative(process.cwd(), output)}: open it in a browser`);
