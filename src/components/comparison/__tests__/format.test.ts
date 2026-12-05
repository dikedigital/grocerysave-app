import { spawnSync } from 'node:child_process';
import path from 'node:path';
import {
  formatDateTime,
  formatDuration,
  formatFeedDate,
  formatKm,
  formatMoneyDelta,
  formatPctDelta,
  formatQuantity,
  storeLabel,
} from '../format';

/** TECH_SPEC 7.1.1: the space before AM/PM may be a narrow no-break space, depending on ICU data. */
const normalSpaces = (text: string) => text.replace(/[\u202f\u00a0]/g, ' ');

describe('formatMoneyDelta', () => {
  it.each([
    [2.1, '+$2.10'],
    [0, '$0.00'],
    [-1, '-$1.00'],
    [1234.5, '+$1,234.50'],
    [1.005, '+$1.01'],
    [-1.005, '-$1.01'],
    [-4.5, '-$4.50'],
  ])('%p -> %p', (amount, expected) => {
    expect(formatMoneyDelta(amount)).toBe(expected);
  });

  it.each([
    [-0.004, 'a negative amount that rounds to zero'],
    [-0, 'negative zero'],
    [Number.NaN, 'NaN'],
  ])('%p (%s) gives "$0.00", never "-$0.00" or "+$0.00"', (amount) => {
    expect(formatMoneyDelta(amount)).toBe('$0.00');
  });
});

describe('formatPctDelta', () => {
  it.each([
    [3.5, '+3.50%'],
    [0, '0.00%'],
    [-2, '-2.00%'],
    [2.675, '+2.68%'],
    [-2.675, '-2.68%'],
    [10.004, '+10.00%'],
    [1234.5, '+1234.50%'], // no thousands separator
    [-0, '0.00%'],
  ])('%p -> %p', (value, expected) => {
    expect(formatPctDelta(value)).toBe(expected);
  });
});

describe('formatQuantity', () => {
  it.each([
    [2, '2'],
    [0.5, '0.5'],
    [1.25, '1.25'],
    [1.333, '1.33'],
    [3.0, '3'],
    [0, '0'],
    [1234.5, '1,234.5'],
    [1000, '1,000'],
    [0.333333, '0.33'],
  ])('%p -> %p', (quantity, expected) => {
    expect(formatQuantity(quantity)).toBe(expected);
  });
});

describe('formatKm', () => {
  it.each([
    [3.2, '3.2 km'],
    [10, '10.0 km'],
    [0, '0.0 km'],
    [3.26, '3.3 km'],
    [1234.56, '1234.6 km'], // no thousands separator
  ])('%p -> %p', (km, expected) => {
    expect(formatKm(km)).toBe(expected);
  });
});

describe('formatDuration', () => {
  it.each([
    [45, '45 min'],
    [60, '1 h'],
    [80, '1 h 20 min'],
    [61.6, '1 h 2 min'], // rounded to 62 first
    [61, '1 h 1 min'],
    [0, '0 min'],
    [0.4, '0 min'],
    [44.6, '45 min'],
    [59, '59 min'],
    [59.5, '1 h'], // rounds to 60: never "60 min"
    [125.6, '2 h 6 min'],
    [600, '10 h'],
  ])('%p minutes -> %p', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected);
  });
});

describe('formatDateTime', () => {
  it.each([
    ['2026-11-13T08:30:00', 'Nov 13, 2026, 8:30 AM'],
    ['2026-03-05T17:05:00', 'Mar 5, 2026, 5:05 PM'],
    ['2026-01-02T00:00:00', 'Jan 2, 2026, 12:00 AM'],
  ])('a timestamp without offset is local time: %p -> %p', (iso, expected) => {
    expect(normalSpaces(formatDateTime(iso))).toBe(expected);
  });

  it('formats a timestamp with an offset in the local time zone', () => {
    const iso = '2026-11-13T08:30:00.000Z';
    const local = new Date(iso);
    const hour12 = local.getHours() % 12 || 12;
    const minutes = String(local.getMinutes()).padStart(2, '0');
    const amPm = local.getHours() < 12 ? 'AM' : 'PM';
    const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][local.getMonth()];
    expect(normalSpaces(formatDateTime(iso))).toBe(
      `${month} ${local.getDate()}, ${local.getFullYear()}, ${hour12}:${minutes} ${amPm}`,
    );
  });

  it.each(['not a date', ''])('returns %p unchanged when it is not a date', (iso) => {
    expect(formatDateTime(iso)).toBe(iso);
  });
});

describe('formatFeedDate', () => {
  it.each([
    ['2026-11-13', 'Nov 13, 2026'],
    ['2026-01-05', 'Jan 5, 2026'],
    ['2026-12-31', 'Dec 31, 2026'],
    ['2024-02-29', 'Feb 29, 2024'],
    ['2026-01-01', 'Jan 1, 2026'],
  ])('%p -> %p', (feedDate, expected) => {
    expect(formatFeedDate(feedDate)).toBe(expected);
  });

  it.each(['soon', '', '2026-11', '2026-00-10', '2026-11-00', 'abcd-ef-gh'])(
    'returns %p unchanged (a part is missing, not a number, or 0)',
    (feedDate) => {
      expect(formatFeedDate(feedDate)).toBe(feedDate);
    },
  );
});

/**
 * Feed dates are calendar dates: the same text in every time zone. Jest cannot change the time zone
 * of its own process (setting process.env.TZ in a test has no effect), and this check only bites
 * west of UTC (`new Date('2026-01-05')` is then Jan 4). So the functions run in child processes
 * started with TZ set; each child also reports its UTC offset, proving the zone was applied.
 */
describe('time zones (child processes with TZ set)', () => {
  const ROOT = path.resolve(__dirname, '../../../..');
  const TSX = path.join(ROOT, 'node_modules', '.bin', 'tsx');
  const FORMAT = path.join(ROOT, 'src/components/comparison/format.ts');
  const FEED_DATES = ['2026-01-05', '2026-12-31', '2024-02-29', '2026-11-13'];

  function runIn(timeZone: string) {
    const script = `
      import { formatDateTime, formatFeedDate } from ${JSON.stringify(FORMAT)};
      console.log(JSON.stringify({
        offset: new Date(2026, 0, 5).getTimezoneOffset(),
        feed: ${JSON.stringify(FEED_DATES)}.map(formatFeedDate),
        local: formatDateTime('2026-11-13T08:30:00'),
        utc: formatDateTime('2026-11-13T08:30:00Z'),
      }));`;
    const result = spawnSync(TSX, ['-e', script], {
      cwd: ROOT,
      env: { ...process.env, TZ: timeZone },
      encoding: 'utf8',
      timeout: 30000,
    });
    if (result.status !== 0) throw new Error(`tsx failed in ${timeZone}: ${result.stderr}`);
    const out = JSON.parse(result.stdout);
    return { ...out, local: normalSpaces(out.local), utc: normalSpaces(out.utc) };
  }

  it.each([
    ['Pacific/Pago_Pago', 660, 'Nov 12, 2026, 9:30 PM'], // UTC-11
    ['America/Los_Angeles', 480, 'Nov 13, 2026, 12:30 AM'], // UTC-8
    ['Asia/Kolkata', -330, 'Nov 13, 2026, 2:00 PM'], // UTC+5:30
    ['Pacific/Kiritimati', -840, 'Nov 13, 2026, 10:30 PM'], // UTC+14
  ])(
    'in %s: feed dates keep their day; timestamps use local time',
    (timeZone, offset, utcAsLocal) => {
      const out = runIn(timeZone);
      expect(out.offset).toBe(offset);
      expect(out.feed).toEqual(['Jan 5, 2026', 'Dec 31, 2026', 'Feb 29, 2024', 'Nov 13, 2026']);
      expect(out.local).toBe('Nov 13, 2026, 8:30 AM');
      expect(out.utc).toBe(utcAsLocal);
    },
    30000,
  );
});

describe('storeLabel', () => {
  it.each([
    [{ name: 'Kroger Downtown', chainName: 'Kroger' }, 'Kroger Downtown'],
    [{ name: 'KROGER downtown', chainName: 'Kroger' }, 'KROGER downtown'],
    [{ name: 'The Big Aldi Store', chainName: 'Aldi' }, 'The Big Aldi Store'],
  ])('the name already contains the chain: %p -> %p', (store, expected) => {
    expect(storeLabel(store)).toBe(expected);
  });

  it.each([
    [{ name: 'Corner Market', chainName: 'Trader Joes' }, 'Corner Market (Trader Joes)'],
    [{ name: 'Downtown', chainName: 'Costco' }, 'Downtown (Costco)'],
  ])('the name does not contain the chain: %p -> %p', (store, expected) => {
    expect(storeLabel(store)).toBe(expected);
  });

  it('an empty chain name is contained in every name, so the label is the name alone', () => {
    expect(storeLabel({ name: 'Corner Market', chainName: '' })).toBe('Corner Market');
  });
});
