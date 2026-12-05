/**
 * Shows what the comparison page's "Export CSV" produces (TECH_SPEC 7.1.3, MANUAL_TESTING M44):
 * the file name, every record with its line ending made visible, the field count of each record
 * after an RFC 4180 round trip, and the file itself, written as the download writes it (BOM + text).
 *
 *   npx tsx tests/manual/export-csv.ts --sample              # the test data: a comma, a quote, a gap
 *   curl -s -H "Authorization: Bearer $T" $B/lists/$L/comparison | npx tsx tests/manual/export-csv.ts -
 *
 * The file goes to logs/manual/<csvFilename(list name)> (git-ignored); open it in a spreadsheet.
 * In the printed records a CR is shown as ␍ and an LF as ␊; each printed line ends where a CRLF
 * record separator is. A trailing ` 200` (curl -w ' %{http_code}') after the JSON is accepted.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ComparisonResponse } from '../../src/models';
import { mixedResponse } from '../../src/components/comparison/__tests__/comparisonData';
import { parseCsv } from '../../src/utils/csv';

// exportCsv.ts uses the DOM (downloadCsv), and `npm run typecheck` checks tests/ with the server
// settings, which have no DOM library on purpose; so the module is loaded through a path that
// TypeScript does not follow, with the two functions' types spelled out here (D-238).
const { buildComparisonCsv, csvFilename } = (await import(path.resolve('src/components/comparison/exportCsv'))) as {
  buildComparisonCsv: (data: ComparisonResponse) => string;
  csvFilename: (listName: string) => string;
};

function readInput(): ComparisonResponse {
  const arg = process.argv[2];
  if (arg === '--sample') return mixedResponse();
  if (arg !== '-') {
    console.error('usage: npx tsx tests/manual/export-csv.ts --sample | -   (- reads a comparison answer from stdin)');
    process.exit(2);
  }
  const text = fs.readFileSync(0, 'utf8').trim().replace(/ \d{3}$/, '');
  const body = JSON.parse(text) as ComparisonResponse & { error?: string };
  if (body.error !== undefined || !body.result) {
    console.error(`not a comparison answer: ${text.slice(0, 200)}`);
    process.exit(1);
  }
  return body;
}

const data = readInput();
const csv = buildComparisonCsv(data);
const filename = csvFilename(data.list.name);
const records = csv.split('\r\n');
const parsed = parseCsv(csv, { delimiter: ',' });
const S = data.result.storeIds.length;

console.log(`list "${data.list.name}"  ->  file name ${filename}`);
console.log(`${S} store column(s), ${data.result.rows.length} item record(s); ${csv.length} characters`);
console.log(`ends with CRLF: ${csv.endsWith('\r\n') ? 'yes (WRONG)' : 'no'}; bare CR or LF outside CRLF: ${/[\r\n]/.test(csv.replace(/\r\n/g, '')) ? 'yes (inside quoted fields only if the labels have line breaks)' : 'none'}`);
console.log('');
records.forEach((record, i) => console.log(`${String(i + 1).padStart(3)} ${record.replace(/\r/g, '␍').replace(/\n/g, '␊')}␍␊`.replace(/␍␊$/, i === records.length - 1 ? '   (no line ending: last record)' : '␍␊')));
console.log('');
console.log(`round trip (RFC 4180 parser): ${parsed.length} records; fields per record: ${parsed.map((r) => r.length).join(' ')}`);
console.log(`expected: header, items and Total cost ${S + 7} fields; the other five footer records ${S + 2}`);

const out = path.resolve('logs/manual', filename);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(csv, 'utf8')]));
const head = [...fs.readFileSync(out).subarray(0, 3)].map((b) => b.toString(16).toUpperCase()).join(' ');
console.log(`wrote ${path.relative(process.cwd(), out)} (${fs.statSync(out).size} bytes; first bytes ${head}: the BOM)`);
