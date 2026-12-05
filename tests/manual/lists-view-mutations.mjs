/**
 * The deliberate-bug check for the lists, deals and settings pieces (TECH_SPEC 7.3, client iteration 3):
 * each bug is a plausible misreading of the spec and must make the tests of the matching __tests__/
 * folder fail (unit: the .test.ts files; web: the .test.tsx files). Grows with each step of the iteration.
 *
 *   node tests/manual/lists-view-mutations.mjs          # no database needed
 *
 * Uses the shared runner (mutation-runner.mjs): one bug at a time, the file restored after each, and
 * Ctrl+C restores it too. MANUAL_TESTING M55 to M57. `--only unit` (shopping-list helpers), `--only web`
 * (ListCard.tsx, ImportPreview.tsx), `--only row` (ListItemRow.tsx), `--only settings` (tripValidation.ts) or
 * `--only deals` (DealsList.tsx) runs one group's bugs; `--unit-cmd true --web-cmd true --settings-cmd true
 * --deals-cmd true --row-cmd true` is a dry run that only checks every pattern and mutant.
 * Run it in the background when a tool has a time limit (a SIGKILL cannot restore the file).
 */
import { runMutations } from './mutation-runner.mjs';

const FORMAT = 'src/components/shopping-list/format.ts';
const DATE_FORMAT = "  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);";
const INVALID = "  if (Number.isNaN(date.getTime())) return '';";
const QUANTITY = '  return String(Math.round(quantity * 1000) / 1000);';
const CATEGORY = '    const category = item.category.trim() || OTHER;';
const COMPARE = '      return a.category.localeCompare(b.category, CATEGORY_LOCALE);';
const OTHER_LAST = '      if (a.category === OTHER) return 1;\n      if (b.category === OTHER) return -1;\n';
const TRIP = 'src/components/settings/tripValidation.ts';
const TO_NUMBER = '  return isBlank(text) ? Number.NaN : Number(text);';
const STORES_RULE = '  if (!(Number.isInteger(maxStores) && maxStores >= MIN_STORES && maxStores <= MAX_STORES)) {';
const COST_RULE = '  if (!(Number.isFinite(cost) && cost >= 0)) errors.travelCostPerKm = TRIP_MESSAGES.travelCostPerKm;';
const HOME_GATE = '  if (!isBlank(draft.lat) || !isBlank(draft.lng)) {';
const LAT_RULE = '    else if (!inRange(toNumber(draft.lat), -90, 90)) errors.lat = TRIP_MESSAGES.latRange;';
const LNG_RULE = '    else if (!inRange(toNumber(draft.lng), -180, 180)) errors.lng = TRIP_MESSAGES.lngRange;';
const HOME_NULL = '  if (isBlank(draft.lat) && isBlank(draft.lng)) return null;';
const HOME_VALUE = '  return { lat: Number(draft.lat), lng: Number(draft.lng) };';
const CARD = 'src/components/shopping-list/ListCard.tsx';
const FIRST_CLICK = '<Button ref={deleteRef} type="button" variant="ghost" size="sm" onClick={() => switchTo(true)}>';
const CONFIRM_CLICK = '                  onClick={() => onDelete(list)}';
const CANCEL_CLICK = '                  onClick={() => switchTo(false)}';
const H3_BLOCK = "        <h3 id={headingId} className=\"min-w-0 break-words text-lg font-semibold text-gray-900\">\n          <Link\n            to={`/lists/${list.id}`}\n            className=\"rounded hover:text-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500\"\n          >\n            {list.name}\n          </Link>\n        </h3>";
const BADGE = "{householdName ? `Shared · ${householdName}` : 'Shared'}";
const COUNT_LINE = "<p className=\"text-gray-700\">{`${total} ${total === 1 ? 'item' : 'items'} · ${completed} done`}</p>";
const PROGRESS = '  const progress = total === 0 ? 0 : Math.round((completed / total) * 100);';
const PREVIEW = 'src/components/shopping-list/ImportPreview.tsx';
const SUMMARY = "  const message = items === null ? UNAVAILABLE : count === 0 ? NOTHING : `${count} ${count === 1 ? 'item' : 'items'} found`;";
const NAME_CELL = '<td className={`${cell} break-words text-gray-900`}>{item.name}</td>';
const NOTE_CELL = "<td className={`${cell} break-words text-gray-500`}>{item.note ?? ''}</td>";
const OVERFLOW = '{hidden > 0 && <p className="text-xs text-gray-500">{`...and ${hidden} more not shown.`}</p>}';
const ROW = 'src/components/shopping-list/ListItemRow.tsx';
const TOGGLE = "  const toggle = () => void run('toggle', () => onUpdate(item.id, { completed: !item.completed }));";
const REMOVE = "  const remove = () => void run('remove', () => onRemove(item.id));";
const PROBLEM = '    const problem = !Number.isFinite(quantity) || quantity <= 0 ? QUANTITY_ERROR : quantity > MAX_QUANTITY ? QUANTITY_TOO_HIGH : null;';
const PATCH = "    const patch: ItemPatch = { quantity, unit: draft.unit, note: note === '' ? null : note };";
const OPEN_DRAFT = "    setDraft({ quantity: formatQuantity(item.quantity), unit: item.unit, note: item.note ?? '' });";
const UNITS_LOOP = '  for (const extra of [item.unit, draft.unit]) if (extra && !units.includes(extra)) units.push(extra);';
const DETAILS = "  const details = `${formatQuantity(item.quantity)} ${item.unit}${item.note ? ` · ${item.note}` : ''}`;";
const TRY_BLOCK = '    try {\n      await request();\n      onSuccess?.();\n    } catch (caught) {\n      setError({ text: errorMessage(caught, FALLBACK[action]), quantity: false });\n    } finally {\n      setPending(null);';
const RESTORE = '    } else if (target.isConnected && (document.activeElement === null || document.activeElement === document.body)) {';
const DEALS = 'src/components/comparison/DealsList.tsx';
const SORT = '  const sorted = useMemo(() => [...deals].sort((a, b) => b.dropPct - a.dropPct), [deals]);';
const WAS = '        <span className="sr-only">Was </span>\n        <span className="line-through">{formatMoney(deal.oldPrice)}</span>';
const NOW = '        <span className="sr-only">Now </span>\n        {formatMoney(deal.newPrice)}';
const DROP = '        <span className="sr-only">Down </span>\n        {formatPct(deal.dropPct)}';
const SINCE = '{formatFeedDate(deal.date)}</td>';
const BADGE_IF = '        {deal.onSale && (';

runMutations(
  [
    // format.ts, formatDate (7.3.1, step 1)
    ['unit', "date: the runtime's locale instead of en-US", FORMAT, DATE_FORMAT, "  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);"],
    ['unit', 'date: shown in UTC instead of local time', FORMAT, DATE_FORMAT, "  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);"],
    ['unit', 'date: read as a calendar date (the first ten characters, like formatFeedDate)', FORMAT, '  const date = new Date(iso);', "  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);\n  const date = iso.length > 9 && y > 0 ? new Date(y, m - 1, d) : new Date(NaN);"],
    ['unit', 'date: day with a leading zero', FORMAT, DATE_FORMAT, "  return new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).format(date);"],
    ['unit', 'date: the full month name', FORMAT, DATE_FORMAT, "  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(date);"],
    ['unit', 'date: a two-digit year', FORMAT, DATE_FORMAT, "  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: '2-digit' }).format(date);"],
    ['unit', 'date: with the time (formatDateTime reused)', FORMAT, DATE_FORMAT, "  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(date);"],
    ['unit', 'date: an invalid date returned unchanged (as formatDateTime does)', FORMAT, INVALID, '  if (Number.isNaN(date.getTime())) return iso;'],
    ['unit', 'date: no check for an invalid date (Intl throws a RangeError)', FORMAT, INVALID, ''],
    ['unit', 'date: "Invalid Date" shown', FORMAT, INVALID, "  if (Number.isNaN(date.getTime())) return 'Invalid Date';"],

    // format.ts, formatQuantity (7.3.1, step 1)
    ['unit', 'quantity: the comparison view\'s rule (Intl, two decimals, separators)', FORMAT, QUANTITY, "  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(quantity);"],
    ['unit', 'quantity: Intl with three decimals (thousands separators, "-0")', FORMAT, QUANTITY, "  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }).format(quantity);"],
    ['unit', 'quantity: toLocaleString without grouping ("-0" for a tiny negative)', FORMAT, QUANTITY, "  return quantity.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 3 });"],
    ['unit', 'quantity: toFixed(3) with the trailing zeros stripped (1.2345 gives 1.234)', FORMAT, QUANTITY, '  return String(Number(quantity.toFixed(3)));'],
    ['unit', 'quantity: toFixed(3) with the zeros kept', FORMAT, QUANTITY, '  return quantity.toFixed(3);'],
    ['unit', 'quantity: truncated instead of rounded', FORMAT, QUANTITY, '  return String(Math.trunc(quantity * 1000) / 1000);'],
    ['unit', 'quantity: halves rounded away from zero', FORMAT, QUANTITY, '  return String((Math.sign(quantity) * Math.round(Math.abs(quantity) * 1000)) / 1000);'],
    ['unit', 'quantity: two decimals', FORMAT, QUANTITY, '  return String(Math.round(quantity * 100) / 100);'],
    ['unit', 'quantity: three significant digits', FORMAT, QUANTITY, '  return String(Number(quantity.toPrecision(3)));'],
    ['unit', 'quantity: not rounded at all', FORMAT, QUANTITY, '  return String(quantity);'],

    // format.ts, groupByCategory (7.3.1, step 1)
    ['unit', 'groups: categories not trimmed', FORMAT, CATEGORY, '    const category = item.category || OTHER;'],
    ['unit', 'groups: trimmed after the blank test (spaces make a group named "")', FORMAT, CATEGORY, '    const category = (item.category || OTHER).trim();'],
    ['unit', 'groups: compared ignoring case', FORMAT, CATEGORY, '    const category = item.category.trim().toLowerCase() || OTHER;'],
    ['unit', 'groups: any case of "other" is the catch-all', FORMAT, CATEGORY, "    const category = item.category.trim().toLowerCase() === 'other' || !item.category.trim() ? OTHER : item.category.trim();"],
    ['unit', 'groups: blank categories called "Uncategorized"', FORMAT, CATEGORY, "    const category = item.category.trim() || 'Uncategorized';"],
    ['unit', 'groups: "Other" sorted like any other name', FORMAT, OTHER_LAST, ''],
    ['unit', 'groups: "Other" first', FORMAT, OTHER_LAST, '      if (a.category === OTHER) return -1;\n      if (b.category === OTHER) return 1;\n'],
    ['unit', 'groups: "Other" last only when it is the left operand', FORMAT, OTHER_LAST, '      if (a.category === OTHER) return 1;\n'],
    ['unit', 'groups: sorted by code point ("Bakery" before "apples")', FORMAT, COMPARE, '      return a.category < b.category ? -1 : a.category > b.category ? 1 : 0;'],
    ['unit', "groups: localeCompare in the runtime's locale", FORMAT, COMPARE, '      return a.category.localeCompare(b.category);'],
    ['unit', 'groups: sorted in reverse', FORMAT, COMPARE, '      return b.category.localeCompare(a.category, CATEGORY_LOCALE);'],
    ['unit', 'groups: not sorted (first-seen order)', FORMAT, COMPARE, '      return 0;'],
    ['unit', 'groups: items in reverse order (unshift)', FORMAT, '    if (group) group.push(item);', '    if (group) group.unshift(item);'],
    ['unit', 'groups: items sorted by name inside a group', FORMAT, '    .map(([category, members]) => ({ category, items: members }))', "    .map(([category, members]) => ({ category, items: [...members].sort((a, b) => String((a as { name?: string }).name).localeCompare(String((b as { name?: string }).name))) }))"],
    ['unit', 'groups: copies of the items instead of the originals', FORMAT, '    if (group) group.push(item);\n    else groups.set(category, [item]);', '    if (group) group.push({ ...item });\n    else groups.set(category, [{ ...item }]);'],
    ['unit', 'groups: the trimmed category written back into the item', FORMAT, CATEGORY, '    const category = item.category.trim() || OTHER;\n    (item as { category: string }).category = category;'],
    ['unit', 'groups: the input sorted in place first', FORMAT, '  for (const item of items) {', '  items.sort((a, b) => a.category.localeCompare(b.category));\n  for (const item of items) {'],
    ['unit', 'groups: an empty input gives an empty "Other" group', FORMAT, '  return [...groups]', '  if (items.length === 0) return [{ category: OTHER, items: [] }];\n  return [...groups]'],

    // tripValidation.ts, reading the text (7.3.2, step 2)
    ['settings', 'trip: a blank field read as 0 (plain Number)', TRIP, TO_NUMBER, '  return Number(text);'],
    ['settings', 'trip: only the empty string is blank (spaces count as text)', TRIP, "const isBlank = (text: string) => text.trim() === '';", "const isBlank = (text: string) => text === '';"],
    ['settings', 'trip: parseFloat instead of Number ("3 stores" is 3)', TRIP, TO_NUMBER, '  return isBlank(text) ? Number.NaN : Number.parseFloat(text);'],
    // tripValidation.ts, maxStores
    ['settings', 'trip: max stores need not be whole', TRIP, STORES_RULE, '  if (!(maxStores >= MIN_STORES && maxStores <= MAX_STORES)) {'],
    ['settings', 'trip: max stores rounded before the check', TRIP, '  const maxStores = toNumber(draft.maxStores);', '  const maxStores = Math.round(toNumber(draft.maxStores));'],
    ['settings', 'trip: 1 store refused (strict lower limit)', TRIP, STORES_RULE, '  if (!(Number.isInteger(maxStores) && maxStores > MIN_STORES && maxStores <= MAX_STORES)) {'],
    ['settings', 'trip: 8 stores refused (strict upper limit)', TRIP, STORES_RULE, '  if (!(Number.isInteger(maxStores) && maxStores >= MIN_STORES && maxStores < MAX_STORES)) {'],
    ['settings', 'trip: up to 9 stores', TRIP, 'const MAX_STORES = 8;', 'const MAX_STORES = 9;'],
    ['settings', 'trip: from 0 stores', TRIP, 'const MIN_STORES = 1;', 'const MIN_STORES = 0;'],
    ['settings', 'trip: max stores message without its full stop', TRIP, "maxStores: 'Enter a whole number from 1 to 8.',", "maxStores: 'Enter a whole number from 1 to 8',"],
    // tripValidation.ts, travelCostPerKm
    ['settings', 'trip: a cost of 0 refused', TRIP, COST_RULE, '  if (!(Number.isFinite(cost) && cost > 0)) errors.travelCostPerKm = TRIP_MESSAGES.travelCostPerKm;'],
    ['settings', 'trip: an infinite cost accepted', TRIP, COST_RULE, '  if (!(cost >= 0)) errors.travelCostPerKm = TRIP_MESSAGES.travelCostPerKm;'],
    ['settings', 'trip: negative costs accepted (only NaN refused)', TRIP, COST_RULE, '  if (Number.isNaN(cost)) errors.travelCostPerKm = TRIP_MESSAGES.travelCostPerKm;'],
    ['settings', 'trip: no upper limit on the cost (7.3.2 as first written, before D-268)', TRIP, '  else if (cost > MAX_TRAVEL_COST_PER_KM) errors.travelCostPerKm = TRIP_MESSAGES.travelCostTooHigh;\n', ''],
    ['settings', 'trip: the largest cost itself refused', TRIP, '  else if (cost > MAX_TRAVEL_COST_PER_KM)', '  else if (cost >= MAX_TRAVEL_COST_PER_KM)'],
    ['settings', 'trip: the cost rounded to cents before the limit', TRIP, '  else if (cost > MAX_TRAVEL_COST_PER_KM)', '  else if (Math.round(cost * 100) / 100 > MAX_TRAVEL_COST_PER_KM)'],
    ['settings', 'trip: the limit a hundred million', TRIP, 'const MAX_TRAVEL_COST_PER_KM = 99_999_999.99;', 'const MAX_TRAVEL_COST_PER_KM = 100_000_000;'],
    ['settings', 'trip: a cost above the limit given the "0 or more" message', TRIP, "  travelCostTooHigh: 'Enter 99,999,999.99 or less.',", "  travelCostTooHigh: 'Enter 0 or more.',"],
    ['settings', 'trip: the limit checked even for a non-finite cost (Infinity gets the too-high message)', TRIP, '  else if (cost > MAX_TRAVEL_COST_PER_KM)', '  if (cost > MAX_TRAVEL_COST_PER_KM)'],
    ['settings', 'trip: cost message reworded', TRIP, "travelCostPerKm: 'Enter 0 or more.',", "travelCostPerKm: 'Enter a number of 0 or more.',"],
    ['settings', 'trip: the cost check stops the other checks (early return)', TRIP, COST_RULE, '  if (!(Number.isFinite(cost) && cost >= 0)) return { ...errors, travelCostPerKm: TRIP_MESSAGES.travelCostPerKm };'],
    ['settings', 'trip: a valid field gets an undefined key', TRIP, '  const errors: TripErrors = {};', '  const errors: TripErrors = { maxStores: undefined, travelCostPerKm: undefined };'],
    // tripValidation.ts, the home location
    ['settings', 'trip: coordinates checked only when both are typed', TRIP, HOME_GATE, '  if (!isBlank(draft.lat) && !isBlank(draft.lng)) {'],
    ['settings', 'trip: coordinates checked only when the latitude is typed', TRIP, HOME_GATE, '  if (!isBlank(draft.lat)) {'],
    ['settings', 'trip: a missing latitude not reported', TRIP, '    if (isBlank(draft.lat)) errors.lat = TRIP_MESSAGES.latMissing;\n    else if', '    if (isBlank(draft.lat)) { /* nothing */ }\n    else if'],
    ['settings', 'trip: a missing longitude given the range message', TRIP, '    if (isBlank(draft.lng)) errors.lng = TRIP_MESSAGES.lngMissing;', '    if (isBlank(draft.lng)) errors.lng = TRIP_MESSAGES.lngRange;'],
    ['settings', 'trip: latitude limits excluded', TRIP, 'const inRange = (value: number, min: number, max: number) => value >= min && value <= max;', 'const inRange = (value: number, min: number, max: number) => value > min && value < max;'],
    ['settings', 'trip: latitude checked against the longitude range', TRIP, LAT_RULE, '    else if (!inRange(toNumber(draft.lat), -180, 180)) errors.lat = TRIP_MESSAGES.latRange;'],
    ['settings', 'trip: longitude checked against the latitude range', TRIP, LNG_RULE, '    else if (!inRange(toNumber(draft.lng), -90, 90)) errors.lng = TRIP_MESSAGES.lngRange;'],
    ['settings', 'trip: a non-numeric latitude accepted (only the range checked, NaN ignored)', TRIP, LAT_RULE, '    else if (toNumber(draft.lat) < -90 || toNumber(draft.lat) > 90) errors.lat = TRIP_MESSAGES.latRange;'],
    ['settings', 'trip: latitude 0 treated as missing', TRIP, '    if (isBlank(draft.lat)) errors.lat = TRIP_MESSAGES.latMissing;', '    if (isBlank(draft.lat) || toNumber(draft.lat) === 0) errors.lat = TRIP_MESSAGES.latMissing;'],
    ['settings', 'trip: latitude messages swapped', TRIP, "  latMissing: 'Enter a latitude, or clear both fields.',", "  latMissing: 'Latitude is a number from -90 to 90.',"],
    // tripValidation.ts, homeFromDraft
    ['settings', 'home: null when either coordinate is blank', TRIP, HOME_NULL, '  if (isBlank(draft.lat) || isBlank(draft.lng)) return null;'],
    ['settings', 'home: null only for empty strings (spaces kept as a location)', TRIP, HOME_NULL, "  if (draft.lat === '' && draft.lng === '') return null;"],
    ['settings', 'home: the typed text returned instead of numbers', TRIP, HOME_VALUE, '  return { lat: draft.lat.trim(), lng: draft.lng.trim() } as unknown as LatLng;'],
    ['settings', 'home: latitude and longitude swapped', TRIP, HOME_VALUE, '  return { lat: Number(draft.lng), lng: Number(draft.lat) };'],
    ['settings', 'home: 0, 0 taken as "no home"', TRIP, HOME_NULL, '  if (isBlank(draft.lat) && isBlank(draft.lng)) return null;\n  if (Number(draft.lat) === 0 && Number(draft.lng) === 0) return null;'],
    ['settings', 'home: rounded to 4 decimals', TRIP, HOME_VALUE, '  return { lat: Math.round(Number(draft.lat) * 1e4) / 1e4, lng: Math.round(Number(draft.lng) * 1e4) / 1e4 };'],
    // ListCard.tsx, deleting (7.3.3, step 4)
    ['web', 'card: the first click on Delete calls onDelete (and then asks)', CARD, FIRST_CLICK, '<Button ref={deleteRef} type="button" variant="ghost" size="sm" onClick={() => { onDelete(list); switchTo(true); }}>'],
    ['web', 'card: the first click deletes at once (no confirmation)', CARD, FIRST_CLICK, '<Button ref={deleteRef} type="button" variant="ghost" size="sm" onClick={() => onDelete(list)}>'],
    ['web', 'card: Confirm calls onDelete twice', CARD, CONFIRM_CLICK, '                  onClick={() => { onDelete(list); onDelete(list); }}'],
    ['web', 'card: Confirm passes a copy of the list', CARD, CONFIRM_CLICK, '                  onClick={() => onDelete({ ...list })}'],
    ['web', 'card: Confirm passes the id instead of the list', CARD, CONFIRM_CLICK, '                  onClick={() => (onDelete as (value: unknown) => void)(list.id)}'],
    ['web', 'card: Confirm also leaves the confirmation', CARD, CONFIRM_CLICK, '                  onClick={() => { onDelete(list); switchTo(false); }}'],
    ['web', 'card: Cancel deletes', CARD, CANCEL_CLICK, '                  onClick={() => onDelete(list)}'],
    ['web', 'card: Cancel does not leave the confirmation', CARD, CANCEL_CLICK, '                  onClick={() => switchTo(true)}'],
    ['web', 'card: the confirmation left when the deletion starts (mode derived from deleting)', CARD, '            {confirming ? (', '            {confirming && !deleting ? ('],
    ['web', 'card: Cancel usable while deleting', CARD, '                  disabled={deleting}\n', ''],
    ['web', 'card: the confirm button disabled but not busy', CARD, '                  isLoading={deleting}', '                  disabled={deleting}'],
    ['web', 'card: the confirm button named like the first one', CARD, '                  aria-label={`Confirm deleting ${list.name}`}', '                  aria-label={`Delete ${list.name}`}'],
    ['web', 'card: the confirm button says "Confirm"', CARD, '                  Delete\n                </Button>', '                  Confirm\n                </Button>'],
    ['web', 'card: the Delete button without the list name in its name', CARD, '<span className="sr-only">{` ${list.name}`}</span>', ''],
    ['web', 'card: a delete control even without canDelete', CARD, '        {canDelete && (', '        {(canDelete || !canDelete) && ('],
    ['web', 'card: focus not moved to Cancel (it falls back to the page)', CARD, '    (confirming ? cancelRef : deleteRef).current?.focus();', '    if (!confirming) deleteRef.current?.focus();'],
    ['web', 'card: focus moved to the confirm button (a second Enter deletes)', CARD, '    (confirming ? cancelRef : deleteRef).current?.focus();', "    if (confirming) document.querySelector<HTMLButtonElement>('[aria-label^=\"Confirm deleting\"]')?.focus();\n    else deleteRef.current?.focus();"],
    ['web', 'card: focus not returned to Delete after Cancel', CARD, '    (confirming ? cancelRef : deleteRef).current?.focus();', '    if (confirming) cancelRef.current?.focus();'],
    ['web', 'card: the focus taken when the card first appears', CARD, '    if (!switched.current) return;\n', ''],
    // ListCard.tsx, content
    ['web', 'card: the badge shown for a household name without a shared list', CARD, '        {list.householdId !== null && (', '        {(list.householdId !== null || householdName) && ('],
    ['web', 'card: "Shared · " with an empty household name', CARD, BADGE, "{householdName !== undefined ? `Shared · ${householdName}` : 'Shared'}"],
    ['web', 'card: the badge with a hyphen', CARD, BADGE, "{householdName ? `Shared - ${householdName}` : 'Shared'}"],
    ['web', 'card: the badge without the household name', CARD, BADGE, "{'Shared'}"],
    ['web', 'card: "0 item" (singular for 0 too)', CARD, COUNT_LINE, "<p className=\"text-gray-700\">{`${total} ${total <= 1 ? 'item' : 'items'} · ${completed} done`}</p>"],
    ['web', 'card: the count line in several elements', CARD, COUNT_LINE, "<p className=\"text-gray-700\">{total} <span>{total === 1 ? 'item' : 'items'}</span> · {completed} done</p>"],
    ['web', 'card: the items not done counted as done', CARD, '  const completed = list.items.filter((item) => item.completed).length;', '  const completed = list.items.filter((item) => !item.completed).length;'],
    ['web', 'card: progress rounded down', CARD, PROGRESS, '  const progress = total === 0 ? 0 : Math.floor((completed / total) * 100);'],
    ['web', 'card: progress NaN for an empty list', CARD, PROGRESS, '  const progress = Math.round((completed / total) * 100);'],
    ['web', 'card: the progress bar named "Progress"', CARD, '          aria-label={`${list.name} progress`}', "          aria-label=\"Progress\""],
    ['web', 'card: the progress bar without aria-valuenow', CARD, '          aria-valuenow={progress}\n', ''],
    ['web', 'card: four items previewed', CARD, 'const PREVIEW_SIZE = 3;', 'const PREVIEW_SIZE = 4;'],
    ['web', 'card: "+n more" counts every item', CARD, '{`+${hidden} more`}', '{`+${total} more`}'],
    ['web', 'card: "+0 more" for three items', CARD, '{hidden > 0 && <p', '{hidden >= 0 && <p'],
    ['web', 'card: the preview sorted by name', CARD, '  const preview = list.items.slice(0, PREVIEW_SIZE);', '  const preview = [...list.items].sort((a, b) => a.name.localeCompare(b.name)).slice(0, PREVIEW_SIZE);'],
    ['web', 'card: the Compare link with the id in the path', CARD, '<Link to={`/compare?list=${list.id}`} className={cardLink}>', '<Link to={`/compare/${list.id}`} className={cardLink}>'],
    ['web', 'card: the heading at level 2', CARD, H3_BLOCK, H3_BLOCK.replace('<h3 ', '<h2 ').replace('</h3>', '</h2>')],
    ['web', 'card: "Updated" shows the creation date', CARD, '{`Updated ${formatDate(list.updatedAt)}`}', '{`Updated ${formatDate(list.createdAt)}`}'],
    ['web', 'card: "Updated" shown in UTC, not in the user\'s zone', CARD, '{`Updated ${formatDate(list.updatedAt)}`}', "{`Updated ${new Date(list.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}`}"],

    // ImportPreview.tsx (7.3.4, step 5)
    ['web', 'preview: 99 rows at most', PREVIEW, 'const MAX_ROWS = 100;', 'const MAX_ROWS = 99;'],
    ['web', 'preview: 101 rows at most', PREVIEW, 'const MAX_ROWS = 100;', 'const MAX_ROWS = 101;'],
    ['web', 'preview: no limit on the rows', PREVIEW, '  const rows = items ? items.slice(0, MAX_ROWS) : [];', '  const rows = items ?? [];'],
    ['web', 'preview: the overflow note for 100 items or fewer too ("...and 0 more")', PREVIEW, OVERFLOW, '{hidden >= 0 && <p className="text-xs text-gray-500">{`...and ${hidden} more not shown.`}</p>}'],
    ['web', 'preview: the overflow note with an ellipsis character', PREVIEW, OVERFLOW, '{hidden > 0 && <p className="text-xs text-gray-500">{`\u2026and ${hidden} more not shown.`}</p>}'],
    ['web', 'preview: the overflow note counts every item', PREVIEW, OVERFLOW, '{hidden > 0 && <p className="text-xs text-gray-500">{`...and ${count} more not shown.`}</p>}'],
    ['web', 'preview: the summary counts the rows shown', PREVIEW, SUMMARY, "  const message = items === null ? UNAVAILABLE : count === 0 ? NOTHING : `${Math.min(count, MAX_ROWS)} ${count === 1 ? 'item' : 'items'} found`;"],
    ['web', 'preview: "1 items found"', PREVIEW, SUMMARY, "  const message = items === null ? UNAVAILABLE : count === 0 ? NOTHING : `${count} items found`;"],
    ['web', 'preview: null shows the empty message', PREVIEW, SUMMARY, "  const message = count === 0 ? NOTHING : `${count} ${count === 1 ? 'item' : 'items'} found`;"],
    ['web', 'preview: the two messages swapped', PREVIEW, SUMMARY, "  const message = items === null ? NOTHING : count === 0 ? UNAVAILABLE : `${count} ${count === 1 ? 'item' : 'items'} found`;"],
    ['web', 'preview: an empty table for an empty array', PREVIEW, '      {rows.length > 0 && (', '      {items !== null && ('],
    ['web', 'preview: the name as a row header', PREVIEW, NAME_CELL, '<th scope="row" className={`${cell} break-words text-gray-900`}>{item.name}</th>'],
    ['web', 'preview: a missing note shows "undefined"', PREVIEW, NOTE_CELL, '<td className={`${cell} break-words text-gray-500`}>{String(item.note)}</td>'],
    ['web', 'preview: no Note cell when there is no note', PREVIEW, NOTE_CELL, "{item.note !== undefined && <td className={`${cell} break-words text-gray-500`}>{item.note}</td>}"],
    ['web', "preview: the comparison view's formatQuantity (two decimals, separators)", PREVIEW, "import { formatQuantity } from './format';", "import { formatQuantity } from '../comparison/format';"],
    ['web', 'preview: the quantity not formatted', PREVIEW, '                    {formatQuantity(item.quantity)}', '                    {item.quantity}'],
    ['web', 'preview: the quantity with two fixed decimals', PREVIEW, '                    {formatQuantity(item.quantity)}', '                    {item.quantity.toFixed(2)}'],
    ['web', 'preview: unit and note columns swapped', PREVIEW, "<td className={`${cell} text-gray-700`}>{item.unit}</td>", "<td className={`${cell} text-gray-700`}>{item.note ?? ''}</td>"],
    ['web', 'preview: "Quantity" as the header', PREVIEW, "<th scope=\"col\" className={`${headerCell} !text-right`}>Qty</th>", "<th scope=\"col\" className={`${headerCell} !text-right`}>Quantity</th>"],
    ['web', 'preview: the caption "Preview"', PREVIEW, '<caption className="sr-only">Preview of the items that will be added</caption>', '<caption className="sr-only">Preview</caption>'],
    ['web', 'preview: the rows sorted by name', PREVIEW, '  const rows = items ? items.slice(0, MAX_ROWS) : [];', '  const rows = items ? [...items].sort((a, b) => a.name.localeCompare(b.name)).slice(0, MAX_ROWS) : [];'],
    ['web', 'preview: the live region wraps the table too', PREVIEW, '    <div className="space-y-2">\n      <p role="status"', '    <div role="status" className="space-y-2">\n      <p'],
    ['web', 'preview: no live region', PREVIEW, '      <p role="status" className=', '      <p className='],
    ['web', 'preview: rows keyed by name (duplicate lines warn)', PREVIEW, '<tr key={index} className="border-t border-gray-100">', '<tr key={item.name} className="border-t border-gray-100">'],
    ['web', 'preview: the scrolling frame cannot take focus', PREVIEW, '          tabIndex={0}\n', ''],

    // ListItemRow.tsx, the checkbox and delete (7.3.5, step 6)
    ['row', 'row: the toggle sends the current state, not its opposite', ROW, TOGGLE, "  const toggle = () => void run('toggle', () => onUpdate(item.id, { completed: item.completed }));"],
    ['row', 'row: the toggle sends the whole item', ROW, TOGGLE, "  const toggle = () => void run('toggle', () => onUpdate(item.id, { ...item, completed: !item.completed }));"],
    ['row', 'row: the toggle sends the list id', ROW, TOGGLE, "  const toggle = () => void run('toggle', () => onUpdate(item.listId, { completed: !item.completed }));"],
    ['row', 'row: Delete passes the item instead of its id', ROW, REMOVE, "  const remove = () => void run('remove', () => (onRemove as (value: unknown) => Promise<void>)(item));"],
    ['row', 'row: Delete sends an update instead', ROW, REMOVE, "  const remove = () => void run('remove', () => onUpdate(item.id, { completed: true }));"],
    ['row', 'row: the checkbox always named "Check"', ROW, "aria-label={`${item.completed ? 'Uncheck' : 'Check'} ${item.name}`}", 'aria-label={`Check ${item.name}`}'],
    ['row', 'row: aria-checked the other way round', ROW, 'aria-checked={item.completed}', 'aria-checked={!item.completed}'],
    ['row', 'row: a native checkbox input (no aria-checked attribute, D-260)', ROW, '          aria-checked={item.completed}\n', ''],
    // ListItemRow.tsx, busy and errors
    ['row', 'row: the checkbox stays enabled while busy', ROW, '          disabled={busy}\n          onClick={toggle}', '          onClick={toggle}'],
    ['row', 'row: Edit stays enabled while busy', ROW, '              disabled={busy}\n              onClick={openEditor}', '              onClick={openEditor}'],
    ['row', 'row: Delete stays enabled while busy', ROW, '              disabled={busy}\n              onClick={remove}', '              onClick={remove}'],
    ['row', 'row: still busy after a failure', ROW, TRY_BLOCK, '    try {\n      await request();\n      onSuccess?.();\n      setPending(null);\n    } catch (caught) {\n      setError({ text: errorMessage(caught, FALLBACK[action]), quantity: false });\n    } finally {'],
    ['row', 'row: the error shown raw (String(error))', ROW, 'setError({ text: errorMessage(caught, FALLBACK[action]), quantity: false });', 'setError({ text: String(caught), quantity: false });'],
    ['row', 'row: one fallback for every action', ROW, 'setError({ text: errorMessage(caught, FALLBACK[action]), quantity: false });', "setError({ text: errorMessage(caught, FALLBACK.save), quantity: false });"],
    ['row', 'row: the toggle fallback reworded', ROW, "  toggle: 'Could not update the item.',", "  toggle: 'Could not update this item.',"],
    ['row', 'row: an earlier message kept when a new request starts', ROW, '    setError(null); // a new request clears an earlier message\n', ''],
    ['row', 'row: the message not an alert', ROW, '        <p id={errorId} role="alert" className="mt-2 text-sm text-red-600">', '        <p id={errorId} className="mt-2 text-sm text-red-600">'],
    // ListItemRow.tsx, display
    ['row', 'row: a hyphen before the note', ROW, DETAILS, "  const details = `${formatQuantity(item.quantity)} ${item.unit}${item.note ? ` - ${item.note}` : ''}`;"],
    ['row', 'row: " · " for an empty note', ROW, DETAILS, "  const details = `${formatQuantity(item.quantity)} ${item.unit}${item.note !== null ? ` · ${item.note}` : ''}`;"],
    ['row', 'row: the quantity not formatted', ROW, DETAILS, "  const details = `${item.quantity} ${item.unit}${item.note ? ` · ${item.note}` : ''}`;"],
    ['row', 'row: "No price data" for matched items', ROW, '          {item.productId === null && (', '          {item.productId !== null && ('],
    ['row', 'row: the quantity line kept in edit mode', ROW, '          {!editing && <p className="break-words text-sm text-gray-600">{details}</p>}', '          <p className="break-words text-sm text-gray-600">{details}</p>'],
    // ListItemRow.tsx, edit mode
    ['row', 'row: the form not reset when it opens (the first values kept)', ROW, OPEN_DRAFT, "    setDraft((current) => (current.unit === '' ? { quantity: formatQuantity(item.quantity), unit: item.unit, note: item.note ?? '' } : current));"],
    ['row', 'row: the draft overwritten by every refresh of the item', ROW, '  const closeEditor = () => {', "  // eslint-disable-next-line react-hooks/rules-of-hooks, react-hooks/exhaustive-deps\n  useEffect(() => { if (editing) setDraft({ quantity: formatQuantity(item.quantity), unit: item.unit, note: item.note ?? '' }); }, [item]);\n\n  const closeEditor = () => {"],
    ['row', 'row: the quantity filled raw', ROW, OPEN_DRAFT, "    setDraft({ quantity: String(item.quantity), unit: item.unit, note: item.note ?? '' });"],
    ['row', 'row: the note filled with "null"', ROW, OPEN_DRAFT, '    setDraft({ quantity: formatQuantity(item.quantity), unit: item.unit, note: String(item.note) });'],
    ['row', "row: the item's own unit not offered", ROW, UNITS_LOOP, '  for (const extra of [draft.unit]) if (extra && !units.includes(extra)) units.push(extra);'],
    ['row', "row: the draft's unit not offered (a refresh loses it)", ROW, UNITS_LOOP, '  for (const extra of [item.unit]) if (extra && !units.includes(extra)) units.push(extra);'],
    ['row', 'row: the extra unit offered first', ROW, UNITS_LOOP, '  for (const extra of [item.unit, draft.unit]) if (extra && !units.includes(extra)) units.unshift(extra);'],
    ['row', 'row: the units sorted', ROW, '  const units: string[] = [...ITEM_UNITS];', '  const units: string[] = [...ITEM_UNITS].sort();'],
    ['row', 'row: a quantity of 0 accepted', ROW, PROBLEM, '    const problem = !Number.isFinite(quantity) || quantity < 0 ? QUANTITY_ERROR : quantity > MAX_QUANTITY ? QUANTITY_TOO_HIGH : null;'],
    ['row', 'row: Infinity accepted', ROW, PROBLEM, '    const problem = Number.isNaN(quantity) || quantity <= 0 ? QUANTITY_ERROR : quantity > MAX_QUANTITY && quantity !== Infinity ? QUANTITY_TOO_HIGH : null;'],
    ['row', 'row: no upper limit on the quantity (7.3.5 as written, before D-279)', ROW, PROBLEM, '    const problem = !Number.isFinite(quantity) || quantity <= 0 ? QUANTITY_ERROR : null;'],
    ['row', 'row: the largest quantity itself refused', ROW, PROBLEM, '    const problem = !Number.isFinite(quantity) || quantity <= 0 ? QUANTITY_ERROR : quantity >= MAX_QUANTITY ? QUANTITY_TOO_HIGH : null;'],
    ['row', 'row: the quantity rounded to thousandths before the limit', ROW, PROBLEM, '    const problem = !Number.isFinite(quantity) || quantity <= 0 ? QUANTITY_ERROR : Math.round(quantity * 1000) / 1000 > MAX_QUANTITY ? QUANTITY_TOO_HIGH : null;'],
    ['row', 'row: the limit ten million', ROW, 'const MAX_QUANTITY = 9_999_999.999;', 'const MAX_QUANTITY = 10_000_000;'],
    ['row', 'row: a quantity above the limit given the spec message', ROW, "const QUANTITY_TOO_HIGH = 'Quantity must be 9,999,999.999 or less.';", 'const QUANTITY_TOO_HIGH = QUANTITY_ERROR;'],
    ['row', 'row: Infinity given the limit message (the limit checked first)', ROW, PROBLEM, '    const problem = quantity > MAX_QUANTITY ? QUANTITY_TOO_HIGH : !Number.isFinite(quantity) || quantity <= 0 ? QUANTITY_ERROR : null;'],
    ['row', 'row: parseFloat ("2 kg" is 2)', ROW, '    const quantity = Number(draft.quantity);', '    const quantity = Number.parseFloat(draft.quantity);'],
    ['row', 'row: the quantity message reworded', ROW, "const QUANTITY_ERROR = 'Quantity must be a number greater than zero.';", "const QUANTITY_ERROR = 'Enter a quantity.';"],
    ['row', 'row: the note not trimmed', ROW, PATCH, "    const patch: ItemPatch = { quantity, unit: draft.unit, note: draft.note === '' ? null : draft.note };"],
    ['row', 'row: an empty note sent as ""', ROW, PATCH, '    const patch: ItemPatch = { quantity, unit: draft.unit, note };'],
    ['row', 'row: the patch also carries the name', ROW, PATCH, "    const patch: ItemPatch = { name: item.name, quantity, unit: draft.unit, note: note === '' ? null : note };"],
    ['row', 'row: the quantity sent as text', ROW, PATCH, "    const patch = { quantity: draft.quantity, unit: draft.unit, note: note === '' ? null : note } as unknown as ItemPatch;"],
    ['row', "row: the item's unit sent, not the chosen one", ROW, PATCH, "    const patch: ItemPatch = { quantity, unit: item.unit, note: note === '' ? null : note };"],
    ['row', 'row: the form closed before the save settles', ROW, "    void run('save', () => onUpdate(item.id, patch), () => {", "    setEditing(false);\n    void run('save', () => onUpdate(item.id, patch), () => {"],
    ['row', 'row: the form closed even when the save fails', ROW, TRY_BLOCK, '    try {\n      await request();\n    } catch (caught) {\n      setError({ text: errorMessage(caught, FALLBACK[action]), quantity: false });\n    } finally {\n      onSuccess?.();\n      setPending(null);'],
    ['row', 'row: Save disabled but not busy', ROW, "isLoading={pending === 'save'} disabled={busy}", 'disabled={busy}'],
    ['row', 'row: Save busy during any request (D-277)', ROW, "isLoading={pending === 'save'} disabled={busy}", 'isLoading={busy}'],
    ['row', 'row: Cancel usable during the save', ROW, 'onClick={closeEditor} disabled={busy}', 'onClick={closeEditor}'],
    ['row', 'row: the Note field usable during the save', ROW, '                    maxLength={NOTE_MAX_LENGTH}\n                    value={draft.note}\n                    onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}\n                    disabled={busy}', '                    maxLength={NOTE_MAX_LENGTH}\n                    value={draft.note}\n                    onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}'],
    ['row', 'row: Save is a plain button (Enter does not submit)', ROW, '<Button type="submit" size="sm"', '<Button type="button" size="sm"'],
    ['row', 'row: Cancel keeps the error message (against D-261)', ROW, '    setError(null); // decision D-261\n', ''],
    ['row', 'row: Cancel sends the draft', ROW, '  const closeEditor = () => {\n    setEditing(false);', '  const closeEditor = () => {\n    void onUpdate(item.id, { quantity: Number(draft.quantity) });\n    setEditing(false);'],
    ['row', 'row: the quantity field not marked invalid', ROW, '                  aria-invalid={error?.quantity ? true : undefined}\n', ''],
    // ListItemRow.tsx, focus (D-278)
    ['row', 'row: Quantity not focused when the form opens', ROW, "    pendingFocus.current = 'quantity';\n  };", '  };'],
    ['row', 'row: the quantity text not selected', ROW, '      quantityRef.current?.select();\n', ''],
    ['row', 'row: focus not returned to Edit', ROW, "    } else if (target === 'edit') {\n      editRef.current?.focus();", "    } else if (target === 'edit') {\n      // nothing"],
    ['row', 'row: focus not given back after a request', ROW, '      if (!pendingFocus.current && before) pendingFocus.current = before;\n', ''],
    ['row', 'row: focus taken back even when the user moved on', ROW, RESTORE, '    } else if (target.isConnected) {'],

    // DealsList.tsx, the order (7.3.6, step 3)
    ['deals', 'deals: smallest drop first', DEALS, SORT, '  const sorted = useMemo(() => [...deals].sort((a, b) => a.dropPct - b.dropPct), [deals]);'],
    ['deals', 'deals: not sorted (the order received)', DEALS, SORT, '  const sorted = useMemo(() => [...deals], [deals]);'],
    ['deals', 'deals: the props sorted in place', DEALS, SORT, '  const sorted = useMemo(() => deals.sort((a, b) => b.dropPct - a.dropPct), [deals]);'],
    ['deals', 'deals: drops compared as text', DEALS, SORT, '  const sorted = useMemo(() => [...deals].sort((a, b) => String(b.dropPct).localeCompare(String(a.dropPct))), [deals]);'],
    ['deals', 'deals: sorted by the money saved', DEALS, SORT, '  const sorted = useMemo(() => [...deals].sort((a, b) => b.oldPrice - b.newPrice - (a.oldPrice - a.newPrice)), [deals]);'],
    ['deals', 'deals: equal drops sorted by product name', DEALS, SORT, '  const sorted = useMemo(() => [...deals].sort((a, b) => b.dropPct - a.dropPct || a.productName.localeCompare(b.productName)), [deals]);'],
    ['deals', 'deals: equal drops in reverse order', DEALS, SORT, '  const sorted = useMemo(() => [...deals].reverse().sort((a, b) => b.dropPct - a.dropPct), [deals]);'],
    ['deals', 'deals: sorted once, new props ignored (memo without dependencies)', DEALS, SORT, '  // eslint-disable-next-line react-hooks/exhaustive-deps\n  const sorted = useMemo(() => [...deals].sort((a, b) => b.dropPct - a.dropPct), []);'],
    ['deals', 'deals: keys without the index (a duplicate deal warns)', DEALS, 'key={`${deal.storeId}-${deal.productId}-${deal.date}-${index}`}', 'key={`${deal.storeId}-${deal.productId}-${deal.date}`}'],
    // DealsList.tsx, the table
    ['deals', 'deals: caption "Current deals"', DEALS, '<caption className="sr-only">Current deals, sorted by price drop</caption>', '<caption className="sr-only">Current deals</caption>'],
    ['deals', 'deals: no caption (the table has no name)', DEALS, '        <caption className="sr-only">Current deals, sorted by price drop</caption>\n', ''],
    ['deals', 'deals: "Old" and "New" as column headers', DEALS, "const COLUMNS = ['Product', 'Store', 'Was', 'Now', 'Drop', 'Since'] as const;", "const COLUMNS = ['Product', 'Store', 'Old', 'New', 'Drop', 'Since'] as const;"],
    ['deals', 'deals: "Now" before "Was" in the headers', DEALS, "const COLUMNS = ['Product', 'Store', 'Was', 'Now', 'Drop', 'Since'] as const;", "const COLUMNS = ['Product', 'Store', 'Now', 'Was', 'Drop', 'Since'] as const;"],
    ['deals', 'deals: the product header scoped as a column header', DEALS, '        scope="row"', '        scope="col"'],
    ['deals', 'deals: the scrolling frame is not a region', DEALS, '      role="region"\n', ''],
    ['deals', 'deals: the scrolling frame cannot take focus', DEALS, '      tabIndex={0}\n', ''],
    // DealsList.tsx, the sale badge (D-259)
    ['deals', 'deals: the header named from its content ("Cola ON SALE")', DEALS, '        aria-labelledby={nameId}\n', ''],
    ['deals', 'deals: the badge not described', DEALS, '        aria-describedby={deal.onSale ? saleId : undefined}\n', ''],
    ['deals', 'deals: the same ids in every row (one id for the whole table)', DEALS, '  const id = useId();', "  const id = 'deal';"],
    ['deals', 'deals: the badge on every deal', DEALS, BADGE_IF, '        {(deal.onSale || !deal.onSale) && ('],
    ['deals', 'deals: the badge only when not on sale', DEALS, BADGE_IF, '        {!deal.onSale && ('],
    ['deals', 'deals: the badge says "On sale"', DEALS, '<span id={saleId}>ON SALE</span>', '<span id={saleId}>On sale</span>'],
    // DealsList.tsx, the cells
    ['deals', 'deals: no "Was " prefix', DEALS, WAS, '        <span className="line-through">{formatMoney(deal.oldPrice)}</span>'],
    ['deals', 'deals: the "Was" prefix only as an aria-label', DEALS, WAS, '        <span aria-label={`Was ${formatMoney(deal.oldPrice)}`} className="line-through">{formatMoney(deal.oldPrice)}</span>'],
    ['deals', 'deals: old and new prices swapped', DEALS, '{formatMoney(deal.oldPrice)}</span>', '{formatMoney(deal.newPrice)}</span>'],
    ['deals', 'deals: no "Now " prefix', DEALS, NOW, '        {formatMoney(deal.newPrice)}'],
    ['deals', 'deals: prices with toFixed (no thousands separator)', DEALS, NOW, '        <span className="sr-only">Now </span>\n        {`$${deal.newPrice.toFixed(2)}`}'],
    ['deals', 'deals: no "Down " prefix', DEALS, DROP, '        {formatPct(deal.dropPct)}'],
    ['deals', 'deals: the drop with one decimal', DEALS, DROP, '        <span className="sr-only">Down </span>\n        {formatPct(deal.dropPct, 1)}'],
    ['deals', 'deals: the drop with toFixed (2.675 gives 2.67)', DEALS, DROP, '        <span className="sr-only">Down </span>\n        {`${deal.dropPct.toFixed(2)}%`}'],
    ['deals', 'deals: the drop written as a negative number', DEALS, DROP, '        <span className="sr-only">Down </span>\n        {formatPct(-deal.dropPct)}'],
    ['deals', 'deals: the feed date shown raw', DEALS, SINCE, '{deal.date}</td>'],
    ['deals', 'deals: the feed date read as a UTC instant (a day early west of UTC)', DEALS, SINCE, "{new Date(deal.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>"],
    ['deals', 'deals: the phone hint read by screen readers', DEALS, '      <p aria-hidden="true" className="mb-2 hidden text-xs text-gray-500 portrait:max-md:block">', '      <p className="mb-2 hidden text-xs text-gray-500 portrait:max-md:block">'],
    ['deals', 'deals: the phone hint reworded', DEALS, '        Turn your phone sideways, or scroll the table, to see every column.', '        Scroll to see more.'],
    ['deals', 'deals: the store name missing', DEALS, '{deal.storeName}</td>', '{deal.storeId}</td>'],
    ['settings', 'home: the trimmed text written back into the draft', TRIP, HOME_NULL, '  if (isBlank(draft.lat) && isBlank(draft.lng)) return null;\n  draft.lat = draft.lat.trim();'],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern "src/components/shopping-list/__tests__/.*\\.test\\.ts$"',
    web: 'npx jest --selectProjects web --testPathPattern "src/components/shopping-list/__tests__/.*\\.test\\.tsx$"',
    settings: 'npx jest --selectProjects unit --testPathPattern "src/components/settings/__tests__/.*\\.test\\.ts$"',
    deals: 'npx jest --selectProjects web --testPathPattern "src/components/comparison/__tests__/DealsList\\.test\\.tsx$"',
    row: 'npx jest --selectProjects web --testPathPattern "src/components/shopping-list/__tests__/ListItemRow\\.test\\.tsx$"',
  },
);
