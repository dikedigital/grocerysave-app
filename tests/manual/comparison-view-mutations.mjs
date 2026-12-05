/**
 * The deliberate-bug check for the comparison view's pure helpers (TECH_SPEC 7.1, client iteration 1):
 * each bug is a plausible misreading of the spec and must make the tests of
 * src/components/comparison/__tests__/ fail (unit: the .test.ts files; web: the .test.tsx files).
 * Grows with each step of the iteration.
 *
 *   node tests/manual/comparison-view-mutations.mjs          # about 25 minutes; no database needed
 *
 * Uses the shared runner (mutation-runner.mjs): one bug at a time, the file restored after each, and
 * Ctrl+C restores it too. MANUAL_TESTING M42.5, M43.5, M44.6, M45.6, M46.6, M47.5 and M48. `--only unit` or `--only web` runs
 * one project's bugs.
 */
import { runMutations } from './mutation-runner.mjs';

const FORMAT = 'src/components/comparison/format.ts';
const HEAT = 'src/components/comparison/heatColor.ts';
const CSV = 'src/components/comparison/exportCsv.ts';
const CARDS = 'src/components/comparison/SummaryCards.tsx';
const CARD = 'src/components/comparison/StoreCard.tsx';
const TABLE = 'src/components/comparison/ComparisonTable.tsx';
const CASE_FREE = 'store.name.toLowerCase().includes(store.chainName.toLowerCase())';
const PASTEL = '`hsl(${hueAt(position)} 85% 74%)`';

runMutations(
  [
    // format.ts (7.1.1, step 1)
    ['unit', 'feed date parsed as UTC midnight, formatted locally (the time-zone shift)', FORMAT, '  const date = new Date(Date.UTC(year, month - 1, day));\n  date.setUTCFullYear(year); // Date.UTC reads years 0-99 as 1900-1999\n  return feedDateFormat.format(date);', "  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(feedDate));"],
    ['unit', 'feed date validation accepts parts equal to 0', FORMAT, 'if (!(year > 0 && month > 0 && day > 0)) return feedDate;', 'if ([year, month, day].some((part) => Number.isNaN(part))) return feedDate;'],
    ['unit', 'date-time formatted in UTC instead of local time', FORMAT, "{ dateStyle: 'medium', timeStyle: 'short' }", "{ dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }"],
    ['unit', 'date-time: an invalid value gives an empty string', FORMAT, 'if (Number.isNaN(date.getTime())) return iso;', "if (Number.isNaN(date.getTime())) return '';"],
    ['unit', 'date-time: en-GB instead of en-US', FORMAT, "new Intl.DateTimeFormat('en-US', { dateStyle", "new Intl.DateTimeFormat('en-GB', { dateStyle"],
    ['unit', 'duration not rounded first (floor)', FORMAT, 'const total = Math.round(minutes);', 'const total = Math.floor(minutes);'],
    ['unit', 'duration: 60 shown as minutes', FORMAT, 'if (total < 60)', 'if (total <= 60)'],
    ['unit', 'money delta: a plus sign on zero', FORMAT, 'return amount > 0 ? `+${formatMoney(amount)}`', 'return amount >= 0 ? `+${formatMoney(amount)}`'],
    // (No "$" in replacements: String.replace reads "$'" and "$&" as patterns.)
    ['unit', 'money delta: sign from the raw value (-0.004 gives "-$0.00")', FORMAT, 'return amount > 0 ? `+${formatMoney(amount)}` : formatMoney(amount);', "return (amount > 0 ? '+' : amount < 0 ? '-' : '') + formatMoney(Math.abs(amount));"],
    ['unit', 'percentage delta with a thousands separator', FORMAT, 'return value > 0 ? `+${formatPct(value)}` : formatPct(value);', "return (value > 0 ? '+' : '') + new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) + '%';"],
    ['unit', 'percentage delta: a plus sign on zero', FORMAT, 'return value > 0 ? `+${formatPct(value)}`', 'return value >= 0 ? `+${formatPct(value)}`'],
    ['unit', 'quantity with toFixed(2)', FORMAT, 'return quantityFormat.format(quantity);', 'return quantity.toFixed(2);'],
    ['unit', 'quantity without thousands separator', FORMAT, '{ maximumFractionDigits: 2 }', '{ maximumFractionDigits: 2, useGrouping: false }'],
    ['unit', 'distance with a thousands separator', FORMAT, 'return `${km.toFixed(1)} km`;', "return km.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';"],
    ['unit', 'store label compared case-sensitively', FORMAT, CASE_FREE, 'store.name.includes(store.chainName)'],
    ['unit', 'store label: the chain must start the name', FORMAT, CASE_FREE, 'store.name.toLowerCase().startsWith(store.chainName.toLowerCase())'],
    ['unit', 'store label: an empty chain appended as " ()"', FORMAT, CASE_FREE, "store.chainName !== '' && " + CASE_FREE],

    // heatColor.ts (7.1.2, step 2)
    ['unit', 'hue stops at thirds instead of 0.34 / 0.67', HEAT, '[0.34, 55],\n  [0.67, 28],', '[1 / 3, 55],\n  [2 / 3, 28],'],
    ['unit', 'no clamping: the position can leave 0..1', HEAT, 'Math.min(1, Math.max(0, (value - low) / (high - low)))', '(value - low) / (high - low)'],
    ['unit', 'clamped below only', HEAT, 'Math.min(1, Math.max(0, (value - low) / (high - low)))', 'Math.max(0, (value - low) / (high - low))'],
    ['unit', 'all-equal row ranked highest (position 1)', HEAT, ': 0;\n  if (position === 0)', ': 1;\n  if (position === 0)'],
    ['unit', 'lowest decided with a tolerance', HEAT, 'if (position === 0)', 'if (position < 0.01)'],
    ['unit', 'highest decided with a tolerance', HEAT, "rank: position === 1 ? 'highest'", "rank: position > 0.99 ? 'highest'"],
    ['unit', 'comma-separated hsl()', HEAT, PASTEL, '`hsl(${hueAt(position)}, 85%, 74%)`'],
    ['unit', 'hue with a deg unit', HEAT, PASTEL, '`hsl(${hueAt(position)}deg 85% 74%)`'],
    ['unit', 'font weight as a string', HEAT, "color: '#111827', fontWeight: 400", "color: '#111827', fontWeight: '400'"],
    ['unit', 'lowest style with an extra property', HEAT, 'fontWeight: 700 } as const', "fontWeight: 700, border: 'none' } as const"],
    ['unit', 'lowest style shared between results (not copied)', HEAT, "return { style: { ...LOWEST_STYLE }, rank: 'lowest' };", "return { style: LOWEST_STYLE as CSSProperties, rank: 'lowest' };"],
    ['unit', 'hue scale reversed (rises with the value)', HEAT, PASTEL, '`hsl(${hueAt(1 - position)} 85% 74%)`'],
    ['unit', 'legend spread over count instead of count - 1', HEAT, 'heatColor(i, 0, count - 1))', 'heatColor(i, 0, count))'],
    ['unit', 'legend of count 0 gives one step', HEAT, '{ length: Math.max(0, count) }', '{ length: Math.max(1, count) }'],

    // exportCsv.ts (7.1.3, step 3): the text (unit tests) ...
    ['unit', 'a trailing CRLF after the last record', CSV, "return records.map((record) => record.map(field).join(',')).join('\\r\\n');", "return records.map((record) => record.map(field).join(',')).join('\\r\\n') + '\\r\\n';"],
    ['unit', 'records separated by LF only', CSV, "return records.map((record) => record.map(field).join(',')).join('\\r\\n');", "return records.map((record) => record.map(field).join(',')).join('\\n');"],
    ['unit', 'a comma does not trigger quoting', CSV, 'return /[",\\r\\n]/.test(text)', 'return /["\\r\\n]/.test(text)'],
    ['unit', 'a CR alone does not trigger quoting', CSV, 'return /[",\\r\\n]/.test(text)', 'return /[",\\n]/.test(text)'],
    ['unit', 'inner quotes not doubled', CSV, '`"${text.replace(/"/g, \'""\')}"`', '`"${text}"`'],
    ['unit', 'every field quoted', CSV, 'return /[",\\r\\n]/.test(text) ?', 'return true ?'],
    ['unit', 'store title like storeLabel (no chain when the name has it)', CSV, 'return store ? `${store.name} (${store.chainName})` : id;', 'return store ? (store.name.toLowerCase().includes(store.chainName.toLowerCase()) ? store.name : `${store.name} (${store.chainName})`) : id;'],
    ['unit', 'unknown store titled with an empty field', CSV, 'return store ? `${store.name} (${store.chainName})` : id;', "return store ? `${store.name} (${store.chainName})` : '';"],
    ['unit', 'store columns in data.stores order', CSV, "['Item', 'Quantity', ...storeIds.map(storeTitle)", "['Item', 'Quantity', ...data.stores.map((store) => storeTitle(store.id))"],
    ['unit', 'quantity with two decimals', CSV, '      String(row.quantity),', '      row.quantity.toFixed(2),'],
    ['unit', 'a missing value written as 0.00', CSV, "return value === null || value === undefined ? '' : roundTo(value, 2).toFixed(2);", "return value === null || value === undefined ? '0.00' : roundTo(value, 2).toFixed(2);"],
    ['unit', 'amounts with a thousands separator', CSV, "return value === null || value === undefined ? '' : roundTo(value, 2).toFixed(2);", "return value === null || value === undefined ? '' : roundTo(value, 2).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });"],
    ['unit', 'amounts not rounded like the screen (toFixed alone; D-234 undone)', CSV, 'roundTo(value, 2).toFixed(2);', 'value.toFixed(2);'],
    ['unit', 'percentages written with %', CSV, '      amount(row.savingsPct),', "      amount(row.savingsPct) + '%',"],
    ['unit', 'savings left empty for an item priced nowhere', CSV, '      amount(row.savings),\n      amount(row.savingsPct),', '      amount(row.average === null ? null : row.savings),\n      amount(row.average === null ? null : row.savingsPct),'],
    ['unit', 'short footer records padded to S + 7 fields', CSV, "['Missing items', '', ...perStore((total) => String(total.missingKeys.length))],", "['Missing items', '', ...perStore((total) => String(total.missingKeys.length)), '', '', '', '', ''],"],
    ['unit', 'Missing items written as 0 or 1', CSV, 'String(total.missingKeys.length)', 'String(total.missingKeys.length > 0 ? 1 : 0)'],
    ['unit', 'a store with no StoreTotal written as 0.00', CSV, "      return total ? pick(total) : '';", "      return total ? pick(total) : '0.00';"],
    ['unit', 'vs cheapest store (%) holds the money delta', CSV, "['vs cheapest store (%)', '', ...perStore((total) => amount(total.vsCheapestStorePct))]", "['vs cheapest store (%)', '', ...perStore((total) => amount(total.vsCheapestStore))]"],
    // ... the file name (unit tests) ...
    ['unit', 'file name keeps upper case', CSV, "  const slug = listName\n    .toLowerCase()\n    .replace(/[^a-z0-9]+/g, '-')", "  const slug = listName\n    .replace(/[^a-zA-Z0-9]+/g, '-')"],
    ['unit', 'file name keeps accented letters', CSV, ".replace(/[^a-z0-9]+/g, '-')", ".replace(/[^\\p{Ll}0-9]+/gu, '-')"],
    ['unit', 'file name: dashes not stripped at the ends', CSV, "    .replace(/^-+|-+$/g, '');", "    .replace(/^$/g, '');"],
    ['unit', 'file name: one dash per character, not per run', CSV, ".replace(/[^a-z0-9]+/g, '-')", ".replace(/[^a-z0-9]/g, '-')"],
    ['unit', 'file name: no "list" fallback', CSV, "return `${slug || 'list'}-comparison.csv`;", 'return `${slug}-comparison.csv`;'],
    // ... and the download (web tests, jsdom)
    ['web', 'no BOM', CSV, 'new Blob([BOM, text]', 'new Blob([text]'],
    ['web', 'a byte-swapped BOM (U+FFFE)', CSV, "const BOM = '\\uFEFF';", "const BOM = '\\uFFFE';"],
    ['web', 'MIME type text/plain', CSV, "{ type: 'text/csv;charset=utf-8' }", "{ type: 'text/plain;charset=utf-8' }"],
    ['web', 'anchor clicked without being attached', CSV, '  document.body.appendChild(link); // must be in the document when it is clicked\n', ''],
    ['web', 'anchor left in the document', CSV, '    link.remove();\n', ''],
    ['web', 'URL revoked before the click', CSV, '  try {\n    link.click();\n  } finally {\n    link.remove();\n    URL.revokeObjectURL(url);\n  }', '  URL.revokeObjectURL(url);\n  try {\n    link.click();\n  } finally {\n    link.remove();\n  }'],
    ['web', 'URL never revoked', CSV, '    URL.revokeObjectURL(url);\n', ''],
    ['web', 'no download attribute (the browser would navigate)', CSV, '  link.download = filename;\n', ''],

    // SummaryCards.tsx (7.1.4, step 4): web tests
    ['web', 'summary region misnamed', CARDS, 'aria-label="Summary"', 'aria-label="Summary cards"'],
    ['web', 'cheapest value: the lowest total, incomplete stores included', CARDS, 'storeTotals.find((total) => total.storeId === cheapestId)', '[...storeTotals].sort((a, b) => a.total - b.total)[0]'],
    ['web', 'cheapest detail: the plain name instead of the store label', CARDS, 'storeLabel(cheapestStore)', 'cheapestStore.name'],
    ['web', 'no cheapest total shown as $0.00 instead of None', CARDS, "formatMoney(cheapestTotal.total) : 'None'", "formatMoney(cheapestTotal.total) : formatMoney(0)"],
    ['web', 'no explanation when no store is complete', CARDS, ": 'No single store sells every item on this list.'", ": ''"],
    ['web', 'best split shows the high total', CARDS, 'value={formatMoney(summary.optimalTotal)}', 'value={formatMoney(summary.highTotal)}'],
    ['web', 'savings detail quotes the optimal total as the average', CARDS, 'below the average store (${formatMoney(summary.averageTotal)}).', 'below the average store (${formatMoney(summary.optimalTotal)}).'],
    ['web', 'stores compared counts data.stores', CARDS, 'value={String(storeIds.length)}', 'value={String(data.stores.length)}'],
    ['web', 'summary icons not hidden', CARDS, 'className={`h-4 w-4 flex-shrink-0 ${iconClass}`} aria-hidden="true"', 'className={`h-4 w-4 flex-shrink-0 ${iconClass}`}'],
    ['web', 'card titles as headings', CARDS, '<p id={titleId} className="text-sm font-medium text-gray-600">\n          {title}\n        </p>', '<h3 id={titleId} className="text-sm font-medium text-gray-600">\n          {title}\n        </h3>'],
    ['web', 'cards not named (no group label)', CARDS, 'role="group" aria-labelledby={titleId}', 'role="group"'],

    // StoreCard.tsx (7.1.5, step 4): web tests
    ['web', 'card heading with the chain appended', CARD, '            {store.name}\n          </h3>', '            {store.name} ({store.chainName})\n          </h3>'],
    ['web', 'chain hidden when the name contains it', CARD, '<p className="text-sm text-gray-600">{store.chainName}</p>', '{!store.name.toLowerCase().includes(store.chainName.toLowerCase()) && <p className="text-sm text-gray-600">{store.chainName}</p>}'],
    ['web', 'Cheapest badge from the total instead of isCheapest', CARD, '{isCheapest && (', '{total.vsCheapestStore === 0 && ('],
    ['web', 'badge icon not hidden', CARD, '<Trophy className="h-3 w-3" aria-hidden="true" />', '<Trophy className="h-3 w-3" />'],
    ['web', 'total without money formatting', CARD, '{formatMoney(total.total)}</p>', '{total.total.toFixed(2)}</p>'],
    ['web', 'deltas without a plus sign', CARD, '`${formatMoneyDelta(money)} (${formatPctDelta(pct)})`', "`${formatMoneyDelta(money).replace('+', '')} (${formatPctDelta(pct).replace('+', '')})`"],
    ['web', 'vs optimal shows the vs-cheapest percentage', CARD, 'delta(total.vsOptimal, total.vsOptimalPct)', 'delta(total.vsOptimal, total.vsCheapestStorePct)'],
    ['web', 'missing count from missingKeys', CARD, 'const missing = missingLabels.length;', 'const missing = total.missingKeys.length;'],
    ['web', 'always "items", even for one', CARD, "missing === 1 ? 'item' : 'items'", "'items'"],
    ['web', 'note shown whenever labels are passed', CARD, '{!total.complete && (', '{missingLabels.length > 0 && ('],
    ['web', 'labels joined without commas', CARD, "missingLabels.join(', ')", "missingLabels.join(' ')"],
    ['web', 'article not named by its heading', CARD, '      aria-labelledby={headingId}\n', ''],

    // SummaryCards.tsx, D-241 (step 5): web tests
    ['web', 'savings dash decided by the sign, not by completeness', CARDS, 'storeTotals.some((total) => total.complete)', 'summary.savings >= 0'],
    ['web', 'savings dash never shown (the partial-basket average again)', CARDS, 'storeTotals.some((total) => total.complete)', 'true'],

    // ComparisonTable.tsx (7.1.6, step 5: what it shows): web tests
    ['web', 'table caption changed', TABLE, 'with the lowest price of each row highlighted.', 'with the lowest price highlighted.'],
    ['web', 'store header without the chain name', TABLE, "                      <span className=\"block text-xs font-normal text-gray-500\">{store.chainName}</span>\n", ''],
    ['web', 'store header: an unknown store shown as an empty header', TABLE, '{store ? store.name : storeId}', "{store ? store.name : ''}"],
    ['web', 'store columns in data.stores order (header)', TABLE, '            {storeIds.map((storeId) => {\n              const store = storeById.get(storeId);', '            {data.stores.map((s) => s.id).map((storeId) => {\n              const store = storeById.get(storeId);'],
    ['web', 'Cheapest on the first store instead of cheapestStoreId', TABLE, '{storeId === summary.cheapestStoreId && (', '{storeId === storeIds[0] && ('],
    ['web', 'quantity shown even when it is 1', TABLE, '{row.quantity !== 1 && (', '{row.quantity > 0 && ('],
    ['web', 'quantity printed raw (no formatQuantity)', TABLE, '×{formatQuantity(row.quantity)}', '×{String(row.quantity)}'],
    ['web', 'no "no product match" for an unmatched item', TABLE, '>no product match</span>', '></span>'],
    ['web', 'unmatched item also gets a button', TABLE, '{row.productId !== null ? (', '{row.productId !== undefined ? ('],
    ['web', 'button name without "Price history for"', TABLE, 'aria-label={`Price history for ${row.label}`}', 'aria-label={row.label}'],
    ['web', 'aria-expanded always false', TABLE, 'aria-expanded={selected}', 'aria-expanded={false}'],
    ['web', 'the dash of an unavailable cell not hidden', TABLE, '<span aria-hidden="true">{DASH}</span>\n    <span className="sr-only">not sold here</span>', '<span>{DASH}</span>\n    <span className="sr-only">not sold here</span>'],
    ['web', 'no "not sold here" for screen readers', TABLE, '<span className="sr-only">not sold here</span>', ''],
    ['web', 'an absent line total not treated as unavailable', TABLE, 'if (lineTotal === null || lineTotal === undefined || row.low === null', 'if (lineTotal === null || row.low === null'],
    ['web', 'rank text without its leading space', TABLE, "if (heat.rank === 'lowest') return ' (lowest price)';", "if (heat.rank === 'lowest') return '(lowest price)';"],
    ['web', 'rank text also for middle prices', TABLE, "if (heat.rank === 'highest') return ' (highest price)';\n  return '';", "if (heat.rank === 'highest') return ' (highest price)';\n  return ' (price)';"],
    ['web', 'price cells not heat-coloured', TABLE, '<td className={cellBase} style={heat.style}>', '<td className={cellBase}>'],
    ['web', 'heat measured against the row average instead of low', TABLE, 'heat={heatColor(lineTotal, row.low, row.high)}', 'heat={heatColor(lineTotal, row.average ?? row.low, row.high)}'],
    ['web', 'summary columns High and Low swapped', TABLE, '<SummaryCell text={moneyOrDash(row.high)} />\n                <SummaryCell text={moneyOrDash(row.low)} />', '<SummaryCell text={moneyOrDash(row.low)} />\n                <SummaryCell text={moneyOrDash(row.high)} />'],
    ['web', 'savings shown as $0.00 for an item priced nowhere', TABLE, '<SummaryCell text={priced ? formatMoney(row.savings) : DASH} />', '<SummaryCell text={formatMoney(row.savings)} />'],
    ['web', 'totals coloured among all stores, incomplete ones included', TABLE, 'storeTotals.filter((total) => total.complete).map((total) => total.total)', 'storeTotals.map((total) => total.total)'],
    ['web', 'an incomplete store coloured like a complete one', TABLE, '    if (total.complete) {\n      return <HeatCell', '    if (total.total >= 0) {\n      return <HeatCell'],
    ['web', 'missing labels not given to screen readers', TABLE, '<span className="sr-only">: {labels}</span>', ''],
    ['web', 'a missing key with no row left out', TABLE, 'labelByKey.get(key) ?? key', "labelByKey.get(key) ?? ''"],
    ['web', 'footer Low holds the average instead of the optimal total', TABLE, '<SummaryCell text={formatMoney(summary.optimalTotal)} />', '<SummaryCell text={formatMoney(summary.averageTotal)} />'],
    ['web', 'deltas without a plus sign', TABLE, '<span className="block">{formatMoneyDelta(money)}</span>', '<span className="block">{formatMoney(money)}</span>'],
    ['web', 'money and percentage deltas in one element', TABLE, "<span className=\"block\">{formatMoneyDelta(money)}</span>{' '}\n        <span className=\"block text-xs text-gray-500\">{formatPctDelta(pct)}</span>", '<span className="block">{`${formatMoneyDelta(money)} ${formatPctDelta(pct)}`}</span>'],
    ['web', 'vs cheapest store shows the vs optimal figures', TABLE, 'deltaCell(storeId, (total) => [total.vsCheapestStore, total.vsCheapestStorePct])', 'deltaCell(storeId, (total) => [total.vsOptimal, total.vsOptimalPct])'],
    ['web', 'the last footer cell does not span the summary columns', TABLE, '            {storeIds.map((storeId) => deltaCell(storeId, (total) => [total.vsOptimal, total.vsOptimalPct]))}\n            <td colSpan={SUMMARY_HEADERS.length}', '            {storeIds.map((storeId) => deltaCell(storeId, (total) => [total.vsOptimal, total.vsOptimalPct]))}\n            <td'],
    ['web', 'scroll region not focusable', TABLE, '      tabIndex={0}\n', ''],

    // ComparisonTable.tsx, behaviour and accessibility (step 6): web tests
    ['web', 'clicking does nothing (onSelectRow not wired)', TABLE, '                      onClick={() => onSelectRow(row)}\n', ''],
    ['web', 'onSelectRow gets a copy of the row', TABLE, 'onClick={() => onSelectRow(row)}', 'onClick={() => onSelectRow({ ...row })}'],
    ['web', 'onSelectRow always gets the first row', TABLE, 'onClick={() => onSelectRow(row)}', 'onClick={() => onSelectRow(rows[0])}'],
    ['web', 'onSelectRow called twice per click', TABLE, 'onClick={() => onSelectRow(row)}', 'onClick={() => { onSelectRow(row); onSelectRow(row); }}'],
    ['web', 'Enter and Space blocked on the button', TABLE, 'onClick={() => onSelectRow(row)}', 'onClick={() => onSelectRow(row)}\n                      onKeyDown={(event) => event.preventDefault()}\n                      onKeyUp={(event) => event.preventDefault()}'],
    ['web', 'buttons taken out of the tab order', TABLE, 'onClick={() => onSelectRow(row)}', 'onClick={() => onSelectRow(row)}\n                      tabIndex={-1}'],
    ['web', 'the button name changes with the state', TABLE, 'aria-label={`Price history for ${row.label}`}', "aria-label={`${selected ? 'Hide' : 'Show'} price history for ${row.label}`}"],
    ['web', 'the selection kept inside the table (aria-expanded stays after the parent clears it)', TABLE, 'const selected = row.key === selectedKey;', 'const selected = row.key === selectedKey || (selectedKey === null && row.key === rows[1]?.key);'],
    ['web', 'no screen-reader text for the lowest price', TABLE, "if (heat.rank === 'lowest') return ' (lowest price)';", "if (heat.rank === 'lowest') return '';"],
    ['web', 'no screen-reader text for the highest price', TABLE, "if (heat.rank === 'highest') return ' (highest price)';", "if (heat.rank === 'highest') return '';"],
    ['web', 'the lowest price not bold (style overridden)', TABLE, '<td className={cellBase} style={heat.style}>', "<td className={cellBase} style={{ ...heat.style, fontWeight: 400 }}>"],
    ['web', 'the rank text hidden from screen readers too', TABLE, '{rank && <span className="sr-only">{rank}</span>}', '{rank && <span aria-hidden="true">{rank}</span>}'],
    ['web', 'the chevron not hidden (the state told twice)', TABLE, '<ChevronDown className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />', '<ChevronDown className="mt-0.5 h-4 w-4 flex-shrink-0" aria-label="open" />'],

    // D-244 (step 7): web tests
    ['web', 'footer summary dashed when no store is complete (against D-244)', TABLE, '<SummaryCell text={formatMoney(summary.averageTotal)} />', '<SummaryCell text={completeTotals.length > 0 ? formatMoney(summary.averageTotal) : DASH} />'],
  ],
  {
    unit: 'npx jest --selectProjects unit --testPathPattern "src/components/comparison/__tests__/(format|heatColor|exportCsv).test.ts"',
    web: 'npx jest --selectProjects web --testPathPattern "src/components/comparison/__tests__/(downloadCsv|SummaryCards|StoreCard|ComparisonTable).test.tsx"',
  },
);
