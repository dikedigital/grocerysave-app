/**
 * Prints a GET /api/lists/:id/optimization answer in a few lines, for manual checks (MANUAL_TESTING
 * M33). Reads the body from stdin, optionally followed by the HTTP status that `curl -w ' %{http_code}'`
 * appends. An error body is printed as it is.
 *
 *   curl -s -w ' %{http_code}' -H "Authorization: Bearer $T" "$B/lists/$L/optimization?maxStores=8" | node tests/manual/plan-view.mjs
 *
 * Stores are shown by chain id. For the best plan: the stores in visiting order, what each buys
 * (with the unit flag of D-175, when a line was priced as one package), and the money.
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

const { list, stores, options, result } = body;
const chain = new Map(stores.map((s) => [s.id, s.chainId]));
const money = (v) => (v === null || v === undefined ? '—' : v.toFixed(2));
const names = (plan) => plan.storeIds.map((id) => chain.get(id) ?? id).join(' -> ') || '(no store)';
const summary = (plan) =>
  plan === null
    ? 'none'
    : `${names(plan)} | items ${money(plan.itemsTotal)} + travel ${money(plan.travelCost)} (${plan.travelDistanceKm} km${plan.route ? `, ${plan.route.totalDurationMin} min ${plan.route.mode}` : ', no route'}) = ${money(plan.grandTotal)}${plan.unavailableKeys.length ? ` | ${plan.unavailableKeys.length} unavailable` : ''}`;

console.log(`List "${list.name}": ${list.items.length} item(s)  ${status}`);
console.log(`stores (${stores.length}): ${stores.map((s) => s.chainId).join(', ')}`);
console.log(`options: maxStores ${options.maxStores}, travelCostPerKm ${options.travelCostPerKm}, ${options.travelMode}, home ${options.home ? `${options.home.lat}, ${options.home.lng}` : 'none'}`);
console.log(`best plan: ${summary(result.bestPlan)}`);
if (result.bestPlan) {
  for (const store of result.bestPlan.stores) {
    const lines = store.lines.map((l) => `${l.label} ${l.quantity} x ${money(l.unitPrice)}${l.unitMismatch ? ` [asked ${l.unitMismatch.quantity} ${l.unitMismatch.unit}; priced as 1 ${l.unitMismatch.productUnit}]` : ''}`);
    console.log(`  ${chain.get(store.storeId)} ${money(store.subtotal)}: ${lines.join('; ')}`);
  }
}
console.log(`cheapest single store: ${summary(result.cheapestSingleStore)}`);
console.log(`savings vs single store: ${money(result.savingsVsSingleStore)}`);
console.log(`by store count: ${result.byStoreCount.map((p) => `${p.storeIds.length}: ${money(p.grandTotal)}`).join(' | ') || 'none'}`);
console.log(`unpriced: ${result.unpricedKeys.length === 0 ? 'none' : result.unpricedKeys.map((k) => list.items.find((i) => i.id === k)?.name ?? k).join(', ')}`);
