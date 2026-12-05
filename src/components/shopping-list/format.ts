/**
 * Display helpers of the list pages (TECH_SPEC 7.3.1). Not the same rules as the comparison view's
 * `formatQuantity` (`comparison/format.ts`, 7.1.1: two decimals, thousands separators): lists show
 * up to three decimals and no separators.
 */

/** The catch-all group: blank categories go here, and it is always shown last. */
const OTHER = 'Other';

/**
 * Fixed collation for the category order, so that the order does not depend on the machine's
 * locale (decision D-258: under `sv-SE`, for example, "Ägg" would sort after "Zucchini").
 */
const CATEGORY_LOCALE = 'en-US';

/**
 * "Nov 13, 2026" (en-US, in the local time zone); empty when the timestamp is not a date.
 * A timestamp without an offset (`2026-03-09T08:15:00`) is read as local time.
 */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  // Built per call, like formatDateTime (D-229), so that it always uses the current local time zone.
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

/**
 * 2 -> "2", 1.5 -> "1.5", 0.333333 -> "0.333", 1234.5678 -> "1234.568": rounded to three decimals
 * with `Math.round` (so 1.2345 gives "1.235" and -0.0005 gives "0"), no trailing zeros, no
 * thousands separators. Never "-0": `String(-0)` is "0".
 */
export function formatQuantity(quantity: number): string {
  return String(Math.round(quantity * 1000) / 1000);
}

/**
 * Groups items by their trimmed category; a blank category counts as "Other". Groups are sorted
 * alphabetically (`localeCompare`, en-US), with "Other" always last. Items keep their input order
 * and identity inside a group; the input is not modified.
 */
export function groupByCategory<T extends { category: string }>(items: T[]): { category: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const category = item.category.trim() || OTHER;
    const group = groups.get(category);
    if (group) group.push(item);
    else groups.set(category, [item]);
  }
  return [...groups]
    .map(([category, members]) => ({ category, items: members }))
    .sort((a, b) => {
      if (a.category === OTHER) return 1;
      if (b.category === OTHER) return -1;
      return a.category.localeCompare(b.category, CATEGORY_LOCALE);
    });
}
