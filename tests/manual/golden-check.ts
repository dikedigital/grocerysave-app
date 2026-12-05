/**
 * Checks a `GET /api/lists/:id/comparison` answer for the golden list ("Weekly basics", TECH_SPEC 9)
 * against the reference spreadsheet, `tests/fixtures/spreadsheet.ts` (GOLDEN_EXPECTED), figure by
 * figure, and prints one line per figure with OK or a MISMATCH (MANUAL_TESTING M40). Reads the answer on
 * stdin. Stores are matched by chain id, so the column order does not matter. Exits 1 on a mismatch.
 *
 *   curl -s -H "Authorization: Bearer $T" $B/lists/$W/comparison | npx tsx tests/manual/golden-check.ts
 */
import fs from 'node:fs';
import type { ComparisonResponse } from '../../src/models';
import { roundTo } from '../../src/utils/money';
import { GOLDEN_CHAINS, GOLDEN_EXPECTED, GOLDEN_PRODUCTS } from '../fixtures/spreadsheet';

const body = JSON.parse(fs.readFileSync(0, 'utf8')) as ComparisonResponse;
let mismatches = 0;
const check = (what: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) mismatches += 1;
  console.log(`${ok ? 'OK      ' : 'MISMATCH'} ${what.padEnd(44)} API ${JSON.stringify(actual).padEnd(10)} spreadsheet ${JSON.stringify(expected)}`);
};
const storeOf = (chainId: string) => body.stores.find((s) => s.chainId === chainId)?.id ?? '';
const totalOf = (chainId: string) => body.result.storeTotals.find((t) => t.storeId === storeOf(chainId));

console.log(`List "${body.list.name}": ${body.list.items.length} items, ${body.stores.length} stores\n`);
GOLDEN_CHAINS.forEach((chain, i) => {
  const total = totalOf(chain.id);
  check(`total cost, ${chain.name}`, total?.total, GOLDEN_EXPECTED.storeTotals[i]);
  check(`vs optimal, ${chain.name}`, [total?.vsOptimal, roundTo(total?.vsOptimalPct ?? NaN, 2)], [GOLDEN_EXPECTED.vsOptimal[i], GOLDEN_EXPECTED.vsOptimalPct[i]]);
  check(`vs cheapest store, ${chain.name}`, [total?.vsCheapestStore, roundTo(total?.vsCheapestStorePct ?? NaN, 2)], [GOLDEN_EXPECTED.vsCheapestStore[i], GOLDEN_EXPECTED.vsCheapestStorePct[i]]);
});
const s = body.result.summary;
check('average store total (2 decimals)', roundTo(s.averageTotal, 2), GOLDEN_EXPECTED.averageTotal);
check('high total', s.highTotal, GOLDEN_EXPECTED.highTotal);
check('optimal split (low total)', s.optimalTotal, GOLDEN_EXPECTED.optimalTotal);
check('savings vs average', roundTo(s.savings, 2), GOLDEN_EXPECTED.savings);
check('savings %', roundTo(s.savingsPct, 2), GOLDEN_EXPECTED.savingsPct);
check('cheapest single store', body.stores.find((st) => st.id === s.cheapestStoreId)?.chainId, GOLDEN_EXPECTED.cheapestChainId);
// Every cell: the rows are in list order, which is the spreadsheet's product order for "Weekly basics".
let cells = 0;
let cellMismatches = 0;
body.result.rows.forEach((row, p) => {
  GOLDEN_CHAINS.forEach((chain, c) => {
    cells += 1;
    if (row.unitPrices[storeOf(chain.id)] !== GOLDEN_PRODUCTS[p]?.prices[c]) cellMismatches += 1;
  });
});
check(`all ${cells} price cells (16 products x 8 chains): mismatches`, cellMismatches, 0);
console.log(`\n${mismatches === 0 ? 'ALL FIGURES MATCH the spreadsheet' : `${mismatches} MISMATCH(ES)`}`);
process.exit(mismatches === 0 ? 0 : 1);
