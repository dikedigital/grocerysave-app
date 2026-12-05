/**
 * Prints a POST /api/routes/optimize answer (a RoutePlan) in a few lines, for manual checks
 * (MANUAL_TESTING M34). Reads the body from stdin, optionally followed by the HTTP status that
 * `curl -w ' %{http_code}'` appends. An error body is printed as it is. Stops are shown by store name.
 *
 *   curl -s -w ' %{http_code}' -X POST -H "Authorization: Bearer $T" -H 'Content-Type: application/json' \
 *     -d '{"storeIds":["..."]}' $B/routes/optimize | node tests/manual/route-view.mjs
 */
import fs from 'node:fs';

const text = fs.readFileSync(0, 'utf8').trim();
const match = / (\d{3})$/.exec(text);
const status = match ? match[1] : '';
const plan = JSON.parse(match ? text.slice(0, match.index) : text);
if (plan.error !== undefined || !plan.stops) {
  console.log(`${JSON.stringify(plan)}  ${status}`);
  process.exit(0);
}
const legs = plan.stops.map((s) => `${s.name} (${s.legDistanceKm} km, ${s.legDurationMin} min)`).join(' -> ');
console.log(`${status} ${plan.mode}, ${plan.roundTrip ? 'round trip' : 'one way'} from ${plan.origin.lat}, ${plan.origin.lng}`);
console.log(`  ${legs}${plan.roundTrip ? ` -> back to the start (${plan.returnDistanceKm} km)` : ''}`);
console.log(`  total ${plan.totalDistanceKm} km, ${plan.totalDurationMin} min`);
