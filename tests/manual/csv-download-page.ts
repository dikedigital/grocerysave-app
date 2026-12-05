/**
 * Builds a one-page check of downloadCsv in a real browser (TECH_SPEC 7.1.3, MANUAL_TESTING M44.4):
 * the page's button calls the real `downloadCsv(csvFilename(...), buildComparisonCsv(...))`,
 * bundled with esbuild, on the sample comparison (a store name with a comma, a label with a quote,
 * a store that does not sell an item) plus a label with accents, for the list "Café & Bar!".
 *
 *   npx tsx tests/manual/csv-download-page.ts [output.html]   (default logs/manual/csv-download.html)
 *
 * Open the page in a browser, press the button, and check the downloaded file as the page says.
 * (jsdom can only simulate a download: it has no URL.createObjectURL and does not save files.)
 */
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const ROOT = process.cwd(); // run from the repository root, like every command in MANUAL_TESTING
const output = path.resolve(process.argv[2] ?? 'logs/manual/csv-download.html');

const entry = `
import { buildComparisonCsv, csvFilename, downloadCsv } from './src/components/comparison/exportCsv';
import { mixedResponse } from './src/components/comparison/__tests__/comparisonData';

const data = mixedResponse();
data.list.name = 'Café & Bar!';
data.result.rows[2] = { ...data.result.rows[2], label: 'Crème fraîche' };
const text = buildComparisonCsv(data);
const filename = csvFilename(data.list.name);
document.getElementById('filename').textContent = filename;
document.getElementById('preview').textContent = text.replace(/\\r\\n/g, '␍␊\\n');
document.getElementById('download').addEventListener('click', () => {
  downloadCsv(filename, text);
  document.getElementById('status').textContent =
    'downloadCsv called; anchors left in the page: ' + document.querySelectorAll('a').length;
});
`;

async function main() {
  const bundle = await build({
    stdin: { contents: entry, resolveDir: ROOT, sourcefile: 'csv-download-entry.ts', loader: 'ts' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    logLevel: 'silent',
  });
  const script = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>downloadCsv check</title>
<style>body { font-family: system-ui, sans-serif; margin: 24px; max-width: 900px; } pre { background: #f3f4f6; padding: 12px; overflow-x: auto; font-size: 12px; } button { font-size: 16px; padding: 8px 16px; }</style>
</head><body>
<h1>downloadCsv check (TECH_SPEC 7.1.3)</h1>
<p><button id="download" type="button">Download the CSV</button> <span id="status"></span></p>
<h2>What to check</h2>
<ol>
  <li>The browser saves a file named <code id="filename"></code> (from the list name "Caf&eacute; &amp; Bar!").</li>
  <li>The page says <em>anchors left in the page: 0</em>.</li>
  <li>Open the file in a spreadsheet (LibreOffice Calc, Excel, Numbers): the first store column is titled
      <em>Smith, Jones &amp; Co (Harbor Foods)</em> in <b>one</b> cell; the first item reads
      <em>Milk "organic"</em> with its quotes; <em>Cr&egrave;me fra&icirc;che</em> shows its accents (the BOM tells the
      spreadsheet the file is UTF-8); the Eggs row has an empty cell under FreshMart Downtown.</li>
  <li>In a hex viewer (<code>xxd file | head -1</code>) the file starts with <code>ef bb bf</code>.</li>
</ol>
<h2>The text that is downloaded (after the BOM; &#9229;&#9226; marks each CRLF)</h2>
<pre id="preview"></pre>
<script>${script}</script>
</body></html>
`;
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, html);
  console.log(`wrote ${path.relative(process.cwd(), output)}: open it in a browser and press "Download the CSV"`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
