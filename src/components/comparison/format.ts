/**
 * Display formats of the comparison view (TECH_SPEC 7.1.1), also used by the plan, deals and settings
 * pages. Everything is `en-US`, whatever the locale of the machine. Money and percentages come from
 * `src/utils/money.ts`, which rounds half a cent away from zero and never prints "-$0.00".
 */
import type { Store } from '../../models';
import { formatMoney, formatPct } from '../../utils/money';

const quantityFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** A feed date is formatted in UTC from a UTC date, so no time zone can move it to another day. */
const feedDateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "2", "0.5", "1.25", "1.33" (for 1.333), "1,234.5": at most two decimals, no trailing zeros. */
export function formatQuantity(quantity: number): string {
  return quantityFormat.format(quantity);
}

/** "+$2.10" for a surcharge, "$0.00" for none, "-$1.00" for a saving. */
export function formatMoneyDelta(amount: number): string {
  // formatMoney turns NaN and amounts that round to zero (-0.004) into "$0.00", with no sign.
  return amount > 0 ? `+${formatMoney(amount)}` : formatMoney(amount);
}

/** "+3.50%" for a surcharge, "0.00%" for none, "-2.00%" for a saving. No thousands separator. */
export function formatPctDelta(value: number): string {
  return value > 0 ? `+${formatPct(value)}` : formatPct(value);
}

/** "3.2 km", "10.0 km": one decimal, no thousands separator. */
export function formatKm(km: number): string {
  return `${km.toFixed(1)} km`;
}

/** "45 min", "1 h", "1 h 20 min". Rounded to whole minutes first, so 59.5 is "1 h". */
export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/**
 * "Nov 13, 2026, 8:30 AM" from an ISO timestamp, in the runtime's local time zone (a timestamp
 * without an offset is local time). A value that is not a date comes back unchanged.
 */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  // Built per call rather than once, so that it always uses the current local time zone.
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

/**
 * "Nov 13, 2026" from a feed date 'YYYY-MM-DD', read as a calendar date: no time-zone shift.
 * (`new Date('2026-01-05')` would be midnight UTC, which is Jan 4 west of Greenwich.)
 * Unless the three parts are positive numbers, the input comes back unchanged.
 */
export function formatFeedDate(feedDate: string): string {
  const [year, month, day] = feedDate.split('-').map(Number);
  if (!(year > 0 && month > 0 && day > 0)) return feedDate;
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCFullYear(year); // Date.UTC reads years 0-99 as 1900-1999
  return feedDateFormat.format(date);
}

/** Store name, with " (<chain>)" appended unless the name already contains the chain name (any case). */
export function storeLabel(store: Pick<Store, 'name' | 'chainName'>): string {
  return store.name.toLowerCase().includes(store.chainName.toLowerCase())
    ? store.name
    : `${store.name} (${store.chainName})`;
}
