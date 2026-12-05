/**
 * Prints a GET /api/lists/:id/comparison answer laid out like the reference spreadsheet, for manual
 * checks (MANUAL_TESTING M32). Reads the body from stdin, optionally followed by the HTTP status that
 * `curl -w ' %{http_code}'` appends. An error body is printed as it is.
 *
 *   curl -s -w ' %{http_code}' -H "Authorization: Bearer $T" $B/lists/$L/comparison | node tests/manual/comparison-view.mjs
 *
 * Columns are the stores in the answer's order (chain ids as headers). Money has 2 decimals; the
 * unrounded fields (averages, savings, percentages) are shown rounded to 2 decimals, and the exact
 * value of the summary average is printed too, and the rows priced as one package because the item's
 * unit is not the product's (`unitMismatch`, D-175).
 */
import fs from 'node:fs';

const text = fs.readFileSync(0, 'utf8').trim();
const match = / (\d{3})$/.exec(text);
const status = match ? match[1] : '';
const body = JSON.parse(match ? text.slice(0, match.index) : text);
if (body.error !== undefined || !body.result) {
  console.log(`${JSON.stringify(body)}  ${status}`);
  process.exit(0);
}

const { list, stores, result } = body;
const chainOf = new Map(stores.map((s) => [s.id, s.chainId]));
const ids = result.storeIds;
const money = (v) => (v === null || v === undefined ? '—' : v.toFixed(2));
const W = 12;
const pad = (s, w = W) => String(s).padStart(w);
const labelW = Math.max(24, ...result.rows.map((r) => r.label.length + 6));
const line = (label, cells, extra = []) => console.log(`${label.padEnd(labelW)}${cells.map((c) => pad(c)).join('')}${extra.map((c) => pad(c, 10)).join('')}`);

console.log(`List "${list.name}": ${list.items.length} item(s); ${stores.length} store(s)  ${status}\n`);
line('Item (qty)', ids.map((id) => chainOf.get(id) ?? id), ['Average', 'High', 'Low', 'Savings', '%']);
for (const row of result.rows) {
  line(`${row.label} (${row.quantity})`, ids.map((id) => money(row.lineTotals[id])), [money(row.average), money(row.high), money(row.low), money(row.savings), money(row.savingsPct)]);
}
const totals = new Map(result.storeTotals.map((t) => [t.storeId, t]));
const per = (f) => ids.map((id) => (totals.has(id) ? f(totals.get(id)) : '—'));
const s = result.summary;
console.log('');
line('Total cost', per((t) => money(t.total)), [money(s.averageTotal), money(s.highTotal), money(s.optimalTotal), money(s.savings), money(s.savingsPct)]);
line('Missing items', per((t) => t.missingKeys.length));
line('vs optimal ($)', per((t) => money(t.vsOptimal)));
line('vs optimal (%)', per((t) => money(t.vsOptimalPct)));
line('vs cheapest store ($)', per((t) => money(t.vsCheapestStore)));
line('vs cheapest store (%)', per((t) => money(t.vsCheapestStorePct)));
console.log('');
console.log(`cheapest store: ${s.cheapestStoreId === null ? 'none (no store sells every item)' : `${chainOf.get(s.cheapestStoreId)} (${money(totals.get(s.cheapestStoreId)?.total)})`}`);
console.log(`average store total (unrounded): ${s.averageTotal}`);
console.log(`unpriced items: ${s.unpricedKeys.length === 0 ? 'none' : s.unpricedKeys.map((k) => result.rows.find((r) => r.key === k)?.label ?? k).join(', ')}`);
const flagged = result.rows.filter((r) => r.unitMismatch);
console.log(`priced as one package (D-169, D-175): ${flagged.length === 0 ? 'none' : flagged.map((r) => `${r.label} (asked ${r.unitMismatch.quantity} ${r.unitMismatch.unit}; priced as 1 ${r.unitMismatch.productUnit})`).join(', ')}`);
