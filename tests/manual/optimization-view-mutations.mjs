/**
 * The deliberate-bug check for the plan and route view (TECH_SPEC 7.2, client iteration 2): each bug is a
 * plausible misreading of the spec and must make the tests of src/components/optimization/__tests__/
 * fail (unit: the .test.ts files; web: the .test.tsx files). Grows with each step of the iteration.
 *
 *   node tests/manual/optimization-view-mutations.mjs          # no database needed
 *
 * Uses the shared runner (mutation-runner.mjs): one bug at a time, the file restored after each, and
 * Ctrl+C restores it too. MANUAL_TESTING M49. `--only unit` or `--only web` runs one project's bugs;
 * `--unit-cmd true --web-cmd true` is a dry run that only checks every pattern and mutant.
 */
import { runMutations } from './mutation-runner.mjs';

const PROJ = 'src/components/optimization/mapProjection.ts';
const KEY = 'src/components/optimization/planKey.ts';
const LABELS = 'src/components/optimization/labels.ts';
const CARD = 'src/components/optimization/PlanStoreCard.tsx';
const TABLE = 'src/components/optimization/StoreCountTable.tsx';
const SELECT = 'onClick={() => onSelect(plan)}';
const SUMMARY = 'src/components/optimization/PlanSummary.tsx';
const MAP = 'src/components/optimization/RouteMap.tsx';
const FIT = 'const fitted: LatLng[] = [route.origin, ...route.stops.map((stop) => stop.location), ...others.map((store) => store.location)];';
const LINE = 'const line = [home, ...stops.map((s) => s.at), ...(route.roundTrip && stops.length > 0 ? [home] : [])];';
const STOP_LABEL = '<NameLabel key={`${stop.storeId}-${index}`} place={stopLabels[index]} text={mapLabel(stop.name)} />';
const RIGHT = 'const right = estimated <= rightRoom || (estimated > leftRoom && rightRoom >= leftRoom);';
const SHIFTS = 'const LABEL_SHIFTS = [0, ...Array.from({ length: Math.ceil(HEIGHT / LINE) }, (_, i) => [(i + 1) * LINE, -(i + 1) * LINE]).flat()];';
const CUT = 'const text = characters.length > 24 ? `${characters.slice(0, 23).join(\'\')}\\u2026` : name;';
const FITS = 'if (step * pixelsPerKm <= limit) best = step;';
const SCALE_TEXT = 'return km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`;';
const KEY_EXPR = 'return [...plan.storeIds].sort().join(\'|\');';

runMutations(
  [
    // mapProjection.ts, createProjection (7.2.2, step 1)
    ['unit', 'centre at the mean of the points, not the midpoint of the extremes', PROJ, '  const centerLat = (minLat + maxLat) / 2;\n  const centerLng = (minLng + maxLng) / 2;', '  const centerLat = points.reduce((sum, p) => sum + p.lat, 0) / points.length;\n  const centerLng = points.reduce((sum, p) => sum + p.lng, 0) / points.length;'],
    ['unit', 'no longitude correction (a degree of longitude taken as 111.32 km)', PROJ, 'const lngFactor = KM_PER_DEGREE * Math.cos((centerLat * Math.PI) / 180);', 'const lngFactor = KM_PER_DEGREE;'],
    ['unit', 'cosine of the latitude in degrees (radians forgotten)', PROJ, 'Math.cos((centerLat * Math.PI) / 180)', 'Math.abs(Math.cos(centerLat))'],
    ['unit', 'cosine of the southern extreme instead of the centre latitude', PROJ, 'Math.cos((centerLat * Math.PI) / 180)', 'Math.cos((minLat * Math.PI) / 180)'],
    ['unit', "each point's own latitude for its longitude factor", PROJ, 'x: width / 2 + (point.lng - centerLng) * lngFactor * pixelsPerKm,', 'x: width / 2 + (point.lng - centerLng) * KM_PER_DEGREE * Math.cos((point.lat * Math.PI) / 180) * pixelsPerKm,'],
    ['unit', 'the spherical Earth of haversineKm (111.195 km per degree) instead of 111.32', PROJ, 'const KM_PER_DEGREE = 111.32;', 'const KM_PER_DEGREE = (2 * Math.PI * 6371) / 360;'],
    ['unit', 'no minimum span east-west', PROJ, 'const spanX = Math.max((maxLng - minLng) * lngFactor, MIN_SPAN_KM);', 'const spanX = (maxLng - minLng) * lngFactor;'],
    ['unit', 'no minimum span north-south', PROJ, 'const spanY = Math.max((maxLat - minLat) * KM_PER_DEGREE, MIN_SPAN_KM);', 'const spanY = (maxLat - minLat) * KM_PER_DEGREE;'],
    ['unit', 'the minimum only for a zero span (a single point), not for short spans', PROJ, 'const spanY = Math.max((maxLat - minLat) * KM_PER_DEGREE, MIN_SPAN_KM);', 'const spanY = (maxLat - minLat) * KM_PER_DEGREE || MIN_SPAN_KM;'],
    ['unit', 'the minimum added to the span instead of replacing it', PROJ, 'const spanX = Math.max((maxLng - minLng) * lngFactor, MIN_SPAN_KM);', 'const spanX = (maxLng - minLng) * lngFactor + MIN_SPAN_KM;'],
    ['unit', 'the minimum span read as 0.4 degrees of latitude', PROJ, 'const spanY = Math.max((maxLat - minLat) * KM_PER_DEGREE, MIN_SPAN_KM);', 'const spanY = Math.max(maxLat - minLat, MIN_SPAN_KM) * KM_PER_DEGREE;'],
    ['unit', 'the minimum span 1 km instead of 0.4', PROJ, 'const MIN_SPAN_KM = 0.4;', 'const MIN_SPAN_KM = 1;'],
    ['unit', 'the larger scale of the two axes (the other axis overflows)', PROJ, 'const pixelsPerKm = Math.min(', 'const pixelsPerKm = Math.max('],
    ['unit', 'padding kept on one side only', PROJ, 'Math.min((width - 2 * padding) / spanX, (height - 2 * padding) / spanY)', 'Math.min((width - padding) / spanX, (height - padding) / spanY)'],
    ['unit', 'width and height swapped in the scale', PROJ, 'Math.min((width - 2 * padding) / spanX, (height - 2 * padding) / spanY)', 'Math.min((height - 2 * padding) / spanX, (width - 2 * padding) / spanY)'],
    ['unit', 'south up (y not flipped)', PROJ, 'y: height / 2 - (point.lat - centerLat)', 'y: height / 2 + (point.lat - centerLat)'],
    ['unit', 'west right (x flipped)', PROJ, 'x: width / 2 + (point.lng - centerLng)', 'x: width / 2 - (point.lng - centerLng)'],
    ['unit', 'aligned to the left of the padded box, not centred', PROJ, 'x: width / 2 + (point.lng - centerLng) * lngFactor * pixelsPerKm,', 'x: padding + (point.lng - minLng) * lngFactor * pixelsPerKm,'],
    ['unit', 'aligned to the top of the padded box, not centred', PROJ, 'y: height / 2 - (point.lat - centerLat) * KM_PER_DEGREE * pixelsPerKm,', 'y: padding + (maxLat - point.lat) * KM_PER_DEGREE * pixelsPerKm,'],
    ['unit', 'each axis stretched to fill its side (two scales)', PROJ, 'x: width / 2 + (point.lng - centerLng) * lngFactor * pixelsPerKm,', 'x: width / 2 + (point.lng - centerLng) * lngFactor * ((width - 2 * padding) / spanX),'],

    // mapProjection.ts, scaleBarKm (7.2.2, step 2)
    // "Equal does not fit" is a strict comparison with maxPixels itself. (`< limit` would be a mutant with no
    // effect: the tolerant limit is above an exact fit, so < and <= only differ 1e-12 beyond it. Replaced.)
    ['unit', 'scale bar: an exact fit does not count (strict < maxPixels)', PROJ, FITS, 'if (step * pixelsPerKm < maxPixels) best = step;'],
    ['unit', 'scale bar: no tolerance, floating-point overshoot breaks an exact fit (against D-249)', PROJ, 'const limit = maxPixels + Math.abs(maxPixels) * FIT_TOLERANCE;', 'const limit = maxPixels;'],
    ['unit', 'scale bar: a 1 % tolerance (a bar a pixel too long fits)', PROJ, 'const FIT_TOLERANCE = 1e-12;', 'const FIT_TOLERANCE = 1e-2;'],
    ['unit', 'scale bar: the first (smallest) step that fits instead of the largest', PROJ, FITS, 'if (step * pixelsPerKm <= limit) return step;'],
    ['unit', 'scale bar: the largest step when nothing fits', PROJ, 'let best: number = SCALE_STEPS_KM[0];', 'let best: number = SCALE_STEPS_KM[SCALE_STEPS_KM.length - 1];'],
    ['unit', 'scale bar: 0 when nothing fits', PROJ, 'let best: number = SCALE_STEPS_KM[0];', 'let best: number = 0;'],
    ['unit', 'scale bar: 0.5 missing from the steps', PROJ, '[0.1, 0.2, 0.5, 1,', '[0.1, 0.2, 1,'],
    ['unit', 'scale bar: the steps stop at 500', PROJ, '200, 500, 1000] as const;', '200, 500] as const;'],
    ['unit', 'scale bar: km per pixel instead of pixels per km', PROJ, FITS, 'if (step / pixelsPerKm <= limit) best = step;'],
    ['unit', 'scale bar: maxPixels ignored (always 140)', PROJ, 'const limit = maxPixels + Math.abs(maxPixels) * FIT_TOLERANCE;', 'const limit = 140 + 140 * FIT_TOLERANCE;'],
    // mapProjection.ts, formatScale (7.2.2, step 2)
    ['unit', 'scale text: 1 km written as metres (<= 1)', PROJ, SCALE_TEXT, 'return km <= 1 ? `${Math.round(km * 1000)} m` : `${km} km`;'],
    ['unit', 'scale text: metres not rounded', PROJ, SCALE_TEXT, 'return km < 1 ? `${km * 1000} m` : `${km} km`;'],
    ['unit', 'scale text: metres rounded down', PROJ, SCALE_TEXT, 'return km < 1 ? `${Math.floor(km * 1000)} m` : `${km} km`;'],
    ['unit', 'scale text: kilometres with one decimal', PROJ, SCALE_TEXT, 'return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;'],
    ['unit', 'scale text: kilometres rounded to whole numbers', PROJ, SCALE_TEXT, 'return km < 1 ? `${Math.round(km * 1000)} m` : `${Math.round(km)} km`;'],
    ['unit', 'scale text: thousands separator', PROJ, SCALE_TEXT, "return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toLocaleString('en-US')} km`;"],
    ['unit', 'scale text: no space before the unit', PROJ, SCALE_TEXT, 'return km < 1 ? `${Math.round(km * 1000)}m` : `${km}km`;'],
    ['unit', 'scale text: metres only under 0.5 km', PROJ, SCALE_TEXT, 'return km < 0.5 ? `${Math.round(km * 1000)} m` : `${km} km`;'],
    // planKey.ts (7.2.3, step 2)
    ['unit', 'plan key: not sorted (route order)', KEY, KEY_EXPR, "return [...plan.storeIds].join('|');"],
    ['unit', "plan key: sorts the plan's own array in place", KEY, KEY_EXPR, "return plan.storeIds.sort().join('|');"],
    ['unit', 'plan key: locale-aware sort', KEY, KEY_EXPR, "return [...plan.storeIds].sort((a, b) => a.localeCompare(b)).join('|');"],
    ['unit', 'plan key: numeric sort (s2 before s10)', KEY, KEY_EXPR, "return [...plan.storeIds].sort((a, b) => a.localeCompare(b, 'en', { numeric: true, caseFirst: 'upper' })).join('|');"],
    ['unit', 'plan key: joined with commas', KEY, KEY_EXPR, "return [...plan.storeIds].sort().join(',');"],
    ['unit', 'plan key: from plan.stores instead of storeIds', KEY, KEY_EXPR, "return plan.stores.map((s) => s.storeId).sort().join('|');"],
    ['unit', 'plan key: ids compared ignoring case', KEY, KEY_EXPR, "return plan.storeIds.map((id) => id.toLowerCase()).sort().join('|');"],
    ['unit', 'plan key: sorted descending', KEY, KEY_EXPR, "return [...plan.storeIds].sort().reverse().join('|');"],

    // labels.ts (7.2.1, step 3)
    ['unit', 'label: an unknown id shows as an empty string', LABELS, 'return store ? storeLabel(store) : storeId;', "return store ? storeLabel(store) : '';"],
    ['unit', 'count label: singular for 0 as well', LABELS, "return count === 1 ? '1 store' : `${count} stores`;", "return count <= 1 ? `${count} store` : `${count} stores`;"],
    // PlanStoreCard.tsx (7.2.7, step 3)
    ['web', 'card: the heading is the store label (with the chain suffix)', CARD, 'const heading = store ? store.name : planStore.storeId;', 'const heading = store ? `${store.name} (${store.chainName})` : planStore.storeId;'],
    ['web', 'card: an unknown store is called "Unknown store"', CARD, 'const heading = store ? store.name : planStore.storeId;', "const heading = store ? store.name : 'Unknown store';"],
    ['web', 'card: the article is not named by its heading', CARD, '<article aria-labelledby={headingId} className', '<article className'],
    ['web', 'card: address with a hyphen instead of the middle dot', CARD, '`${store.chainName} · ${store.address}, ${store.city}`', '`${store.chainName} - ${store.address}, ${store.city}`'],
    ['web', 'card: address without the city', CARD, '`${store.chainName} · ${store.address}, ${store.city}`', '`${store.chainName} · ${store.address}`'],
    ['web', 'card: the chain and the address in separate elements', CARD, '<p className="break-words text-sm text-gray-600">{`${store.chainName} · ${store.address}, ${store.city}`}</p>', '<p className="break-words text-sm text-gray-600"><span>{store.chainName}</span> · <span>{`${store.address}, ${store.city}`}</span></p>'],
    ['web', 'card: the stop badge without role="img" (a name on a plain span, against D-250)', CARD, '            role="img"\n', ''],
    ['web', 'card: the stop number shown even when null', CARD, '{stopNumber !== null && (', '{stopNumber !== undefined && ('],
    ['web', 'card: the stop number inside the heading', CARD, '            {heading}\n          </h3>', '            {stopNumber !== null ? `${stopNumber}. ` : \'\'}{heading}\n          </h3>'],
    ['web', 'card: the caption says "Items at"', CARD, '{`Items to buy at ${heading}`}', '{`Items at ${heading}`}'],
    ['web', 'card: quantity with two fixed decimals', CARD, '{formatQuantity(line.quantity)}', '{line.quantity.toFixed(2)}'],
    ['web', 'card: line total recomputed from quantity and price', CARD, '{formatMoney(line.lineTotal)}', '{formatMoney(line.quantity * line.unitPrice)}'],
    ['web', 'card: subtotal summed from the lines', CARD, '{formatMoney(planStore.subtotal)}', '{formatMoney(planStore.lines.reduce((sum, l) => sum + l.lineTotal, 0))}'],
    ['web', 'card: unit price and total swapped', CARD, "<td className={`${numberCell} text-gray-700`}>{formatMoney(line.unitPrice)}</td>\n              <td className={`${numberCell} text-gray-900`}>{formatMoney(line.lineTotal)}</td>", "<td className={`${numberCell} text-gray-700`}>{formatMoney(line.lineTotal)}</td>\n              <td className={`${numberCell} text-gray-900`}>{formatMoney(line.unitPrice)}</td>"],
    ['web', 'card: lines sorted by label', CARD, '{planStore.lines.map((line, index) => (', '{[...planStore.lines].sort((a, b) => a.label.localeCompare(b.label)).map((line, index) => ('],
    ['web', 'card: the subtotal row has empty cells under Qty and Unit price', CARD, '<th scope="row" colSpan={3} className="pt-2 text-left font-semibold text-gray-900">\n              Subtotal\n            </th>', '<th scope="row" className="pt-2 text-left font-semibold text-gray-900">\n              Subtotal\n            </th>\n            <td></td>\n            <td></td>'],
    ['web', 'card: the subtotal row first (in the header)', CARD, '        <thead>\n          <tr className="border-b', '        <thead>\n          <tr><th scope="row">Subtotal</th><td>{formatMoney(planStore.subtotal)}</td></tr>\n          <tr className="border-b'],
    ['web', 'card: column header "Quantity" instead of "Qty"', CARD, '              Qty\n', '              Quantity\n'],
    // StoreCountTable.tsx (7.2.6, step 3)
    ['web', 'table: best found by object, not by key', TABLE, 'plans.findIndex((plan) => planKey(plan) === bestKey)', 'plans.findIndex((plan) => plan === bestPlan)'],
    ['web', 'table: best found by route order (storeIds joined as they are)', TABLE, 'plans.findIndex((plan) => planKey(plan) === bestKey)', "plans.findIndex((plan) => plan.storeIds.join('|') === bestPlan?.storeIds.join('|'))"],
    ['web', 'table: every row with the best key marked (not at most one)', TABLE, 'const best = index === bestIndex;', 'const best = bestKey !== null && key === bestKey;'],
    ['web', 'table: the cheapest row marked best, whatever bestPlan says', TABLE, 'const best = index === bestIndex;', 'const best = plan.grandTotal === Math.min(...plans.map((p) => p.grandTotal));'],
    ['web', 'table: selected by route order, not by key', TABLE, 'const selected = selectedKey !== null && key === selectedKey;', "const selected = selectedKey !== null && plan.storeIds.join('|') === selectedKey;"],
    ['web', 'table: the first row selected when selectedKey is null', TABLE, 'const selected = selectedKey !== null && key === selectedKey;', 'const selected = selectedKey === null ? index === 0 : key === selectedKey;'],
    ['web', 'table: the best row selected when nothing is', TABLE, 'const selected = selectedKey !== null && key === selectedKey;', 'const selected = selectedKey === null ? best : key === selectedKey;'],
    ['web', 'table: aria-pressed inverted', TABLE, 'aria-pressed={selected}', 'aria-pressed={!selected}'],
    ['web', 'table: aria-pressed missing', TABLE, '                      aria-pressed={selected}\n', ''],
    ['web', 'table: the button name pluralised ("2 stores plan")', TABLE, '{` the ${count}-store plan`}', '{` the ${countLabel(count)} plan`}'],
    ['web', 'table: the button always says Show', TABLE, "{selected ? 'Showing' : 'Show'}", "{'Show'}"],
    ['web', 'table: the whole button name visible, no "Show" first (Details for ...)', TABLE, "{selected ? 'Showing' : 'Show'}", "{selected ? 'Details for' : 'Details for'}"],
    ['web', 'table: onSelect with the first plan', TABLE, SELECT, 'onClick={() => onSelect(plans[0])}'],
    ['web', 'table: onSelect with a copy of the plan', TABLE, SELECT, 'onClick={() => onSelect({ ...plan })}'],
    ['web', 'table: the selected row ignores clicks', TABLE, SELECT, 'onClick={() => { if (!selected) onSelect(plan); }}'],
    ['web', 'table: onSelect called twice per click', TABLE, SELECT, 'onClick={() => { onSelect(plan); onSelect(plan); }}'],
    ['web', 'table: Enter and Space blocked on the button', TABLE, SELECT, 'onClick={() => onSelect(plan)}\n                      onKeyDown={(event) => event.preventDefault()}\n                      onKeyUp={(event) => event.preventDefault()}'],
    ['web', 'table: buttons out of the tab order', TABLE, SELECT, 'onClick={() => onSelect(plan)}\n                      tabIndex={-1}'],
    ['web', 'table: the whole row clickable', TABLE, "<tr key={`${key}-${index}`} className=", "<tr key={`${key}-${index}`} onClick={() => onSelect(plan)} className="],
    ['web', 'table: "0.0 km" instead of a dash without travel', TABLE, '{travelled ? formatKm(plan.travelDistanceKm) : DASH}', '{formatKm(plan.travelDistanceKm)}'],
    ['web', 'table: travel time shown for a route of 0 km', TABLE, '{plan.route !== null && travelled ? formatDuration(plan.route.totalDurationMin) : DASH}', '{plan.route !== null ? formatDuration(plan.route.totalDurationMin) : DASH}'],
    ['web', 'table: "0 min" instead of a dash without a route', TABLE, '{plan.route !== null && travelled ? formatDuration(plan.route.totalDurationMin) : DASH}', '{travelled ? formatDuration(plan.route?.totalDurationMin ?? 0) : DASH}'],
    ['web', 'table: a dash for a travel cost of 0', TABLE, '{formatMoney(plan.travelCost)}', '{plan.travelCost > 0 ? formatMoney(plan.travelCost) : DASH}'],
    ['web', 'table: a hyphen instead of the em dash', TABLE, "const DASH = '—';", "const DASH = '-';"],
    ['web', 'table: distance rounded half-up (against D-252, unlike the route panel)', TABLE, '{travelled ? formatKm(plan.travelDistanceKm) : DASH}', '{travelled ? `${(Math.round(plan.travelDistanceKm * 10 + 1e-9) / 10).toFixed(1)} km` : DASH}'],
    ['web', 'table: travel cost and grand total swapped', TABLE, "<td className={`${numberCell} text-gray-700`}>{formatMoney(plan.travelCost)}</td>\n                  <td className={`${numberCell} font-semibold text-gray-900`}>{formatMoney(plan.grandTotal)}</td>", "<td className={`${numberCell} text-gray-700`}>{formatMoney(plan.grandTotal)}</td>\n                  <td className={`${numberCell} font-semibold text-gray-900`}>{formatMoney(plan.travelCost)}</td>"],
    ['web', 'table: rows in reverse order', TABLE, '{plans.map((plan, index) => {', '{[...plans].reverse().map((plan, index) => {'],
    ['web', 'table: the plain store name instead of the store label', TABLE, 'plan.storeIds.map((storeId) => planStoreLabel(storeId, storeById))', "plan.storeIds.map((storeId) => storeById.get(storeId)?.name ?? storeId)"],
    ['web', 'table: store labels sorted instead of route order', TABLE, "plan.storeIds.map((storeId) => planStoreLabel(storeId, storeById)).join(', ')", "[...plan.storeIds].sort().map((storeId) => planStoreLabel(storeId, storeById)).join(', ')"],
    ['web', 'table: no space between the count and the rest of the row header', TABLE, "<span className=\"whitespace-nowrap font-semibold text-gray-900\">{countLabel(count)}</span>{' '}", '<span className="whitespace-nowrap font-semibold text-gray-900">{countLabel(count)}</span>'],
    ['web', 'table: the marker says "Best plan"', TABLE, '<span>Best</span>', '<span>Best plan</span>'],
    ['web', 'table: column header "Distance"', TABLE, "'Travel distance'", "'Distance'"],
    ['web', 'table: the trophy icon not hidden', TABLE, '<Trophy className="h-3 w-3" aria-hidden="true" />', '<Trophy className="h-3 w-3" aria-label="best" />'],
    ['web', 'table: the caption missing (the table has no name)', TABLE, '<caption className="sr-only">Best plan for each number of stores visited</caption>', ''],

    // PlanSummary.tsx (7.2.5, step 4)
    ['web', 'summary: the single store by its plain name, not its label', SUMMARY, 'singleLines.push(planStoreLabel(single.storeIds[0], storeById));', "singleLines.push(storeById.get(single.storeIds[0])?.name ?? '');"],
    ['web', 'summary: the single store always shows its travel, even $0.00', SUMMARY, 'single.travelCost > 0 ?', 'single.travelCost >= 0 ?'],
    ['web', 'summary: the single store travel time without the distance check', SUMMARY, 'if (single.route !== null && single.travelDistanceKm > 0) {', 'if (single.route !== null) {'],
    ['web', 'summary: the single store headline is the items total', SUMMARY, 'value={single ? formatMoney(single.grandTotal) : \'None\'}', 'value={single ? formatMoney(single.itemsTotal) : \'None\'}'],
    ['web', 'summary: a dash instead of None', SUMMARY, 'value={single ? formatMoney(single.grandTotal) : \'None\'}', 'value={single ? formatMoney(single.grandTotal) : \'—\'}'],
    ['web', "summary: the comparison page's sentence for no single store", SUMMARY, "singleLines.push('No store has a price for the items on this list.');", "singleLines.push('No single store sells every item on this list.');"],
    ['web', 'summary: the count label always plural', SUMMARY, 'bestLines.push(`${countLabel(best.storeIds.length)}: ${labels}`);', 'bestLines.push(`${best.storeIds.length} stores: ${labels}`);'],
    ['web', 'summary: the best plan stores sorted, not in route order', SUMMARY, 'const labels = best.storeIds.map(', 'const labels = [...best.storeIds].sort().map('],
    ['web', 'summary: the best plan hides a travel cost of $0.00', SUMMARY, '`Items ${formatMoney(best.itemsTotal)} + travel ${formatMoney(best.travelCost)}${', '`Items ${formatMoney(best.itemsTotal)}${best.travelCost > 0 ? ` + travel ${formatMoney(best.travelCost)}` : \'\'}${'],
    ['web', 'summary: "(0.0 km)" without travel', SUMMARY, "best.travelDistanceKm > 0 ? ` (${formatKm(best.travelDistanceKm)})` : ''", '` (${formatKm(best.travelDistanceKm)})`'],
    ['web', 'summary: the distance with two decimals', SUMMARY, '` (${formatKm(best.travelDistanceKm)})`', '` (${best.travelDistanceKm.toFixed(2)} km)`'],
    ['web', 'summary: the best plan travel time without the distance check', SUMMARY, 'if (best.route !== null && best.travelDistanceKm > 0) {', 'if (best.route !== null) {'],
    ['web', 'summary: travel time in raw minutes', SUMMARY, 'bestLines.push(`Travel time ${formatDuration(best.route.totalDurationMin)}`);', 'bestLines.push(`Travel time ${best.route.totalDurationMin} min`);'],
    ['web', 'summary: the best plan headline is the items total', SUMMARY, "value={best ? formatMoney(best.grandTotal) : 'None'}", "value={best ? formatMoney(best.itemsTotal) : 'None'}"],
    ['web', 'summary: another sentence when there is no plan', SUMMARY, "bestLines.push('No plan could be made.');", "bestLines.push('No plan.');"],
    ['web', 'summary: the percentage of the best plan total instead of the single store', SUMMARY, '(savings / single.grandTotal) * 100', '(savings / (best?.grandTotal ?? 1)) * 100'],
    ['web', 'summary: the percentage as a fraction (not x 100)', SUMMARY, '(savings / single.grandTotal) * 100', 'savings / single.grandTotal'],
    ['web', 'summary: "less than shopping at one store" for a zero saving', SUMMARY, 'if (savings > 0) {', 'if (savings >= 0) {'],
    // (Replaced in step 5: "the saving shown without its sign" has no effect since D-255: a complete single store
    // is one of the plans ranked, so the saving is never negative, and an incomplete one shows a dash.)
    ['web', 'summary: the saving shown as a signed delta (+$13.06)', SUMMARY, "value={singleIncomplete ? '—' : formatMoney(savings)}", "value={singleIncomplete ? '—' : (savings > 0 ? '+' : '') + formatMoney(savings)}"],
    ['web', 'summary: the time line only when there is a saving', SUMMARY, 'if (single?.route && best?.route && single.route.totalDurationMin !== best.route.totalDurationMin) {', 'if (savings > 0 && single?.route && best?.route && single.route.totalDurationMin !== best.route.totalDurationMin) {'],
    ['web', 'summary: more and less swapped', SUMMARY, "difference > 0 ? 'more' : 'less'", "difference < 0 ? 'more' : 'less'"],
    ['web', 'summary: the time difference not made positive', SUMMARY, 'const d = formatDuration(Math.abs(difference));', 'const d = formatDuration(difference);'],
    ['web', 'summary: the time line also for equal times ("0 min less")', SUMMARY, 'if (single?.route && best?.route && single.route.totalDurationMin !== best.route.totalDurationMin) {', 'if (single?.route && best?.route) {'],
    ['web', 'summary: the time line also with one route missing (counted as 0 min)', SUMMARY, 'if (single?.route && best?.route && single.route.totalDurationMin !== best.route.totalDurationMin) {', 'if ((single?.route || best?.route) && single?.route?.totalDurationMin !== best?.route?.totalDurationMin) {'],
    ['web', 'summary: the time line in raw minutes', SUMMARY, 'const d = formatDuration(Math.abs(difference));', 'const d = `${Math.abs(difference)} min`;'],
    ['web', 'summary: the detail lines merged into one element', SUMMARY, 'lines={singleLines}', "lines={[singleLines.join(' ')]}"],
    ['web', 'summary: the time line merged with the savings sentence', SUMMARY, 'lines={savingsLines}', "lines={[savingsLines.join(' ')]}"],
    ['web', 'summary: the cards not named (no group)', SUMMARY, '<div role="group" aria-labelledby={titleId} className', '<div className'],
    ['web', 'summary: the region called "Summary"', SUMMARY, '<section aria-label="Plan summary"', '<section aria-label="Summary"'],
    ['web', 'summary: the third title "Savings"', SUMMARY, 'title="Savings vs single store"', 'title="Savings"'],
    ['web', 'summary: the icons not hidden', SUMMARY, '<Icon className={`h-4 w-4 flex-shrink-0 ${iconClass}`} aria-hidden="true" />', '<Icon className={`h-4 w-4 flex-shrink-0 ${iconClass}`} />'],

    // PlanSummary.tsx, D-27 decided (D-255, step 5)
    ['web', 'summary: the D-27 case decided by the sign, not completeness', SUMMARY, 'const singleIncomplete = single !== null && single.unavailableKeys.length > 0;', 'const singleIncomplete = savings < 0;'],
    ['web', 'summary: the D-27 case keeps the negative money', SUMMARY, "value={singleIncomplete ? '—' : formatMoney(savings)}", 'value={formatMoney(savings)}'],
    ['web', 'summary: the D-27 case hides the time line', SUMMARY, 'if (single?.route && best?.route && single.route.totalDurationMin !== best.route.totalDurationMin) {', 'if (!singleIncomplete && single?.route && best?.route && single.route.totalDurationMin !== best.route.totalDurationMin) {'],
    // labels.ts, mapLabel (7.2.4, step 5)
    ['unit', 'map label: cut at 24 characters instead of 23 + "…"', LABELS, CUT, 'const text = characters.length > 24 ? `${characters.slice(0, 24).join(\'\')}\\u2026` : name;'],
    ['unit', 'map label: cut from 24 characters on (>= 24)', LABELS, CUT, 'const text = characters.length >= 24 ? `${characters.slice(0, 23).join(\'\')}\\u2026` : name;'],
    ['unit', 'map label: three dots instead of the ellipsis', LABELS, CUT, 'const text = characters.length > 24 ? `${characters.slice(0, 23).join(\'\')}...` : name;'],
    ['unit', 'map label: UTF-16 units instead of characters', LABELS, 'const characters = Array.from(name);', 'const characters = name.split(\'\');'],
    ['unit', 'map label: digits-only names not quoted', LABELS, "return /^\\d+(\\.\\d+)?( k?m)?$/.test(text) ? `\\u201c${text}\\u201d` : text;", 'return text;'],
    ['unit', 'label width: the flat 0.62 per character of the first version (D-257)', LABELS, '  return ems * fontSize;', '  return Array.from(text).length * 0.62 * fontSize;'],
    ['unit', 'label width: emoji counted as wide as CJK', LABELS, 'ems += 1.25;', 'ems += 1;'],
    ['unit', 'label width: CJK counted as Latin lower case', LABELS, '      ems += 1;\n', '      ems += 0.66;\n'],
    ['unit', 'label width: W and M counted as other capitals', LABELS, "else if (/[WMwm]/.test(character)) ems += 1.1;", "else if (/[WMwm]/.test(character)) ems += 0.78;"],
    ['unit', 'label width: UTF-16 units instead of characters', LABELS, '  for (const character of text) {', '  for (const character of text.split(\'\')) {'],
    ['unit', 'map label: distance-like names not quoted', LABELS, '/^\\d+(\\.\\d+)?( k?m)?$/', '/^\\d+$/'],
    // RouteMap.tsx (7.2.4, step 5)
    ['web', 'map: the other stores left out of the fit', MAP, FIT, 'const fitted: LatLng[] = [route.origin, ...route.stops.map((stop) => stop.location)];'],
    ['web', 'map: the origin left out of the fit', MAP, FIT, 'const fitted: LatLng[] = [...route.stops.map((stop) => stop.location), ...others.map((store) => store.location), ...(route.stops.length ? [] : [route.origin])];'],
    ['web', 'map: all stores fitted, stops included twice (same zoom, but stops drawn again)', MAP, 'const others = stores.filter((store) => !stopIds.has(store.id));', 'const others = stores;'],
    ['web', 'map: a padding of 40 instead of 56', MAP, 'const PADDING = 56;', 'const PADDING = 40;'],
    ['web', 'map: the line does not return home on a round trip', MAP, LINE, 'const line = [home, ...stops.map((s) => s.at)];'],
    ['web', 'map: the line always returns home, also one way', MAP, LINE, 'const line = [home, ...stops.map((s) => s.at), ...(stops.length > 0 ? [home] : [])];'],
    ['web', 'map: the line does not start at home', MAP, LINE, 'const line = [...stops.map((s) => s.at), ...(route.roundTrip && stops.length > 0 ? [home] : [])];'],
    ['web', 'map: the line in reverse order', MAP, LINE, 'const line = [home, ...stops.map((s) => s.at), ...(route.roundTrip && stops.length > 0 ? [home] : [])].reverse();'],
    ['web', 'map: the vertices rounded to one decimal', MAP, 'points.map((p) => `${p.x},${p.y}`).join(\' \')', 'points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(\' \')'],
    ['web', 'map: the vertices separated by commas and spaces', MAP, 'points.map((p) => `${p.x},${p.y}`).join(\' \')', 'points.map((p) => `${p.x} ${p.y}`).join(\', \')'],
    ['web', 'map: the arrows drawn as a second polyline', MAP, '      <path\n        key={i}\n        d="M -5 -4.5 L 5 0 L -5 4.5 Z"', '      <polyline\n        key={i}\n        points="-5,-4.5 5,0 -5,4.5"'],
    ['web', 'map: the aria-label without the numbers', MAP, '`${index + 1}. ${stop.name}`', 'stop.name'],
    ['web', "map: the aria-label says 'and return home' also one way", MAP, "route.roundTrip ? ', and return home' : ''", "', and return home'"],
    ['web', 'map: the aria-label without the final period', MAP, "route.roundTrip ? ', and return home' : ''\n        }.`;", "route.roundTrip ? ', and return home' : ''\n        }`;"],
    ['web', 'map: stops joined with " then "', MAP, ".join(', ')}${", ".join(' then ')}${"],
    ['web', 'map: an empty label with no stops', MAP, "? 'Route map: home only, no stops.'", "? ''"],
    ['web', 'map: a second title for the return home', MAP, '        {stops.map(({ stop, at }, index) => (', '        {route.roundTrip && stops.length > 0 && <g><title>Home (start and end)</title></g>}\n        {stops.map(({ stop, at }, index) => ('],
    ['web', 'map: the stop title without the number', MAP, '<title>{`Stop ${index + 1}: ${stop.name}`}</title>', '<title>{`Stop: ${stop.name}`}</title>'],
    ['web', 'map: the stop title with the cut label instead of the full name', MAP, '<title>{`Stop ${index + 1}: ${stop.name}`}</title>', '<title>{`Stop ${index + 1}: ${mapLabel(stop.name)}`}</title>'],
    ['web', 'map: stop numbers from 0', MAP, '              {index + 1}\n            </text>', '              {index}\n            </text>'],
    ['web', 'map: the stop number inside the name label', MAP, STOP_LABEL, '<NameLabel key={`${stop.storeId}-${index}`} place={stopLabels[index]} text={`${index + 1} ${mapLabel(stop.name)}`} />'],
    ['web', 'map: no name label for the stops', MAP, STOP_LABEL, 'null'],
    ['web', 'map: the stop labels not cut', MAP, STOP_LABEL, '<NameLabel key={`${stop.storeId}-${index}`} place={stopLabels[index]} text={stop.name} />'],
    ['web', 'map: the other-store title without "(not on this route)"', MAP, '<title>{`${store.name} (not on this route)`}</title>', '<title>{store.name}</title>'],
    ['web', 'map: the other stores sorted by name', MAP, 'const others = stores.filter((store) => !stopIds.has(store.id));', 'const others = stores.filter((store) => !stopIds.has(store.id)).sort((a, b) => a.name.localeCompare(b.name));'],
    ['web', 'map: the home title "Home"', MAP, '<title>Home (start and end)</title>', '<title>Home</title>'],
    ['web', 'map: the home label missing', MAP, '            Home\n          </text>', '          </text>'],
    ['web', 'map: the scale bar up to 150 units', MAP, 'const SCALE_MAX = 140;', 'const SCALE_MAX = 150;'],
    ['web', 'map: the scale bar always 140 units long', MAP, 'const scaleLength = scaleKm * pixelsPerKm;', 'const scaleLength = SCALE_MAX;'],
    ['web', 'map: the scale label in kilometres only', MAP, '{formatScale(scaleKm)}', '{`${scaleKm} km`}'],
    ['web', 'map: the north arrow says "North"', MAP, '            N\n          </text>', '            North\n          </text>'],
    ['web', 'map: labels always on the right of their marker', MAP, RIGHT, 'const right = true;'],
    ['web', 'map: labels flipped by a fixed threshold, whatever their width', MAP, RIGHT, 'const right = at.x <= WIDTH - 170;'],
    ['web', 'map: labels flipped whenever they pass the centre', MAP, RIGHT, 'const right = at.x < WIDTH / 2;'],
    ['web', 'map: a label that fits neither side goes right even when the left has more room', MAP, RIGHT, 'const right = estimated <= rightRoom || estimated > leftRoom;'],
    ['web', 'map: labels never moved off other labels', MAP, SHIFTS, 'const LABEL_SHIFTS = [0];'],
    ['web', 'map: labels moved at most three lines (the first version, D-257)', MAP, SHIFTS, 'const LABEL_SHIFTS = [0, 14, -14, 28, -28, 42, -42];'],
    ['web', 'map: labels allowed over the markers', MAP, '[homeLabelBox, ...markerBoxes]', '[homeLabelBox]'],
    ['web', 'map: no squeeze for a label too wide for either side', MAP, 'squeeze: estimated > room ? room : undefined,', 'squeeze: undefined,'],
    ['web', 'map: the squeeze not limited to the room', MAP, 'squeeze: estimated > room ? room : undefined,', 'squeeze: estimated > room ? estimated : undefined,'],
    ['web', 'map: no leader for a moved label', MAP, 'leader: dy === 0 ? undefined : `M ${at.x} ${at.y} L ${x} ${at.y + dy}`,', 'leader: undefined,'],
    ['web', 'map: leaders drawn for every label', MAP, 'leader: dy === 0 ? undefined : `M ${at.x} ${at.y} L ${x} ${at.y + dy}`,', 'leader: `M ${at.x} ${at.y} L ${x} ${at.y + dy}`,'],
    ['web', 'map: the labels painted over the markers (their layer last)', MAP, '        {/* Scale bar (the map\'s only <line>; its end ticks are a path) and its label. */}', '        <g>{stops.map(({ stop }, index) => <NameLabel key={index} place={stopLabels[index]} text={mapLabel(stop.name)} />)}</g>\n        {/* Scale bar (the map\'s only <line>; its end ticks are a path) and its label. */}'],
    ['web', 'map: the other stores keyed by id only (a React warning for a repeated store)', MAP, '<g key={`${store.id}-${index}`}>', '<g key={store.id}>'],
    ['web', 'map: stop labels placed first stop first (the hidden stop keeps the line)', MAP, '      ...[...stops].reverse().map(({ stop, at })', '      ...[...stops].map(({ stop, at })'],
    ['web', 'map: the label order not turned back (labels swapped between stops)', MAP, 'const stopLabels = placed.slice(0, stops.length).reverse();', 'const stopLabels = placed.slice(0, stops.length);'],
    ['web', 'map: the legend says "Stop" instead of "Numbered stop, in visiting order"', MAP, '<span>Numbered stop, in visiting order</span>', '<span>Stop</span>'],
    ['web', 'map: the legend without the roads note', MAP, '<span className="basis-full text-gray-500">Straight lines between points; real roads differ.</span>', ''],
    ['web', 'map: the legend entries merged into one element', MAP, '<span>Route and direction</span>\n        </span>\n        <span className="inline-flex items-center gap-1.5">\n          <span aria-hidden="true" className={`${LEGEND_SYMBOL} h-2.5 w-2.5 rounded-full bg-gray-400`} />\n          <span>Other store, not on this route</span>', '<span>Route and direction; Other store, not on this route</span>'],
    ['web', 'map: a legend symbol drawn as an svg image', MAP, '<span aria-hidden="true" className={`${LEGEND_SYMBOL} h-3 w-3 rounded-sm bg-blue-700`} />', '<svg role="img" aria-label="home symbol" width="12" height="12"><rect width="12" height="12" /></svg>'],
    ['web', 'map: the svg without role img', MAP, '        role="img"\n        aria-label={label}', '        aria-label={label}'],
    ['web', 'map: another viewBox', MAP, 'viewBox={`0 0 ${WIDTH} ${HEIGHT}`}', 'viewBox={`0 0 ${WIDTH + 40} ${HEIGHT}`}'],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern "src/components/optimization/__tests__/.*\\.test\\.ts$"',
    web: 'npx jest --selectProjects web --testPathPattern "src/components/optimization/__tests__/.*\\.test\\.tsx$"',
  },
);
