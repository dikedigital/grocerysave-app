import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { formatDate, formatQuantity, groupByCategory } from '../format';

/** TECH_SPEC 7.3.1. The machine and its time zone matter here; see the child-process block at the end. */

describe('formatDate', () => {
  it.each([
    ['2026-11-13T10:00:00', 'Nov 13, 2026'],
    ['2026-01-05T12:00:00', 'Jan 5, 2026'],
    ['2025-12-31T23:59:59', 'Dec 31, 2025'],
    ['2026-03-09T08:15:00', 'Mar 9, 2026'],
  ])('spec example: %p -> %p', (iso, expected) => {
    expect(formatDate(iso)).toBe(expected);
  });

  it.each([
    ['2026-01-15T12:00:00', 'Jan 15, 2026'],
    ['2026-02-15T12:00:00', 'Feb 15, 2026'],
    ['2026-03-15T12:00:00', 'Mar 15, 2026'],
    ['2026-04-15T12:00:00', 'Apr 15, 2026'],
    ['2026-05-15T12:00:00', 'May 15, 2026'],
    ['2026-06-15T12:00:00', 'Jun 15, 2026'],
    ['2026-07-15T12:00:00', 'Jul 15, 2026'],
    ['2026-08-15T12:00:00', 'Aug 15, 2026'],
    ['2026-09-15T12:00:00', 'Sep 15, 2026'],
    ['2026-10-15T12:00:00', 'Oct 15, 2026'],
    ['2026-11-15T12:00:00', 'Nov 15, 2026'],
    ['2026-12-15T12:00:00', 'Dec 15, 2026'],
  ])('three-letter English month: %p -> %p', (iso, expected) => {
    expect(formatDate(iso)).toBe(expected);
  });

  it('has the form "Mon D, YYYY": no leading zero on the day, no time, no weekday', () => {
    expect(formatDate('2026-02-01T09:00:00')).toBe('Feb 1, 2026');
    expect(formatDate('2026-02-01T09:00:00')).toMatch(/^[A-Z][a-z]{2} [1-9]\d?, \d{4}$/);
  });

  it('a timestamp without an offset is local time, up to the last millisecond of the day', () => {
    expect(formatDate('2026-03-09T00:00:00')).toBe('Mar 9, 2026');
    expect(formatDate('2026-03-08T23:59:59.999')).toBe('Mar 8, 2026');
  });

  it('a timestamp with an offset is shown on its local calendar day', () => {
    // Worked out with Date's local getters, so it holds in any time zone; the block at the end fixes
    // the zones. This is the shape the API sends (`updatedAt`, TECH_SPEC 6).
    const iso = '2026-11-13T03:00:00.000Z';
    const local = new Date(iso);
    const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][local.getMonth()];
    expect(formatDate(iso)).toBe(`${month} ${local.getDate()}, ${local.getFullYear()}`);
  });

  it.each(['', 'not a date', '   ', '2026-13-01T00:00:00'])(
    'gives the empty string for %p, which is not a date, and does not throw',
    (iso) => {
      expect(() => formatDate(iso)).not.toThrow();
      expect(formatDate(iso)).toBe('');
    },
  );
});

describe('formatQuantity', () => {
  it('0.333333 -> "0.333" (three decimals at most)', () => {
    expect(formatQuantity(0.333333)).toBe('0.333');
  });

  it('2 -> "2" (a whole number has no decimal point and no zeros)', () => {
    expect(formatQuantity(2)).toBe('2');
  });

  it.each([
    [1.5, '1.5'],
    [1.2346, '1.235'],
    [2.0004, '2'],
    [0.2501, '0.25'],
    [2.5, '2.5'],
    [0.001, '0.001'],
    [12.3456, '12.346'],
  ])('spec example and more: %p -> %p (no trailing zeros)', (quantity, expected) => {
    expect(formatQuantity(quantity)).toBe(expected);
  });

  it.each([
    [1234.5678, '1234.568'],
    [1000000, '1000000'],
  ])('no thousands separators: %p -> %p', (quantity, expected) => {
    expect(formatQuantity(quantity)).toBe(expected);
  });

  it.each([
    [-1.5, '-1.5'],
    [-0.333333, '-0.333'],
  ])('a negative value keeps its sign: %p -> %p', (quantity, expected) => {
    expect(formatQuantity(quantity)).toBe(expected);
  });

  it.each([
    [0, 'zero'],
    [-0, 'negative zero'],
    [0.0004, 'a positive value below half a thousandth'],
    [-0.0001, 'a negative value that rounds to zero (toFixed(3) would give "-0.000")'],
    [-0.0005, 'minus half a thousandth (Math.round rounds it up to -0; toFixed(3) gives "-0.001")'],
  ])('%p (%s) gives "0", never "-0"', (quantity) => {
    expect(formatQuantity(quantity)).toBe('0');
  });

  it.each([
    [1.2345, '1.235', 'toFixed(3) gives "1.234"'],
    [1.0005, '1.001', 'toFixed(3) gives "1.000"'],
    [0.0005, '0.001', 'half a thousandth rounds up'],
    [-1.2345, '-1.234', 'Math.round rounds halves up, towards +Infinity; Intl would give "-1.235"'],
    [0.1 + 0.2, '0.3', 'floating-point noise is rounded away'],
  ])('rounds with Math.round(q * 1000) / 1000: %p -> %p (%s)', (quantity, expected) => {
    expect(formatQuantity(quantity)).toBe(expected);
  });
});

describe('groupByCategory', () => {
  interface Item {
    id: string;
    category: string;
    name?: string;
  }
  const item = (id: string, category: string): Item => ({ id, category, name: `Item ${id}` });
  /** [category, ids] per group, for compact comparisons. */
  const shape = (groups: { category: string; items: Item[] }[]) =>
    groups.map((group) => [group.category, group.items.map((entry) => entry.id)]);

  it('groups by category, alphabetically, with "Other" last; items keep their input order', () => {
    const items = [
      item('1', 'Produce'),
      item('2', 'Dairy'),
      item('3', ''),
      item('4', 'Produce'),
      item('5', 'Bakery'),
      item('6', 'Dairy'),
      item('7', 'Other'),
    ];
    expect(shape(groupByCategory(items))).toEqual([
      ['Bakery', ['5']],
      ['Dairy', ['2', '6']],
      ['Produce', ['1', '4']],
      ['Other', ['3', '7']],
    ]);
  });

  it('inside a group the items keep their input order, not an alphabetical one', () => {
    const items = [
      { category: 'Dairy', name: 'Yogurt' },
      { category: 'Bakery', name: 'Rolls' },
      { category: 'Dairy', name: 'Butter' },
      { category: 'Dairy', name: 'Milk' },
      { category: 'Bakery', name: 'Bagels' },
    ];
    expect(groupByCategory(items).map((group) => [group.category, group.items.map((entry) => entry.name)])).toEqual([
      ['Bakery', ['Rolls', 'Bagels']],
      ['Dairy', ['Yogurt', 'Butter', 'Milk']],
    ]);
  });

  it('a list whose only category is "Other" gives one group "Other" with every item, in order', () => {
    const items = [item('a', 'Other'), item('b', 'Other'), item('c', 'Other')];
    const groups = groupByCategory(items);
    expect(shape(groups)).toEqual([['Other', ['a', 'b', 'c']]]);
  });

  it('a list of blank categories only is also one group "Other"', () => {
    const items = [item('a', ''), item('b', '   '), item('c', '\t\n')];
    expect(shape(groupByCategory(items))).toEqual([['Other', ['a', 'b', 'c']]]);
  });

  it('blank categories and the literal "Other" (trimmed) form one group, in input order', () => {
    const items = [item('a', 'Other'), item('b', ''), item('c', ' Other '), item('d', '  ')];
    expect(shape(groupByCategory(items))).toEqual([['Other', ['a', 'b', 'c', 'd']]]);
  });

  it('"Other" is last even though "Pantry" and "Produce" sort after it', () => {
    const items = [item('1', 'Produce'), item('2', ''), item('3', 'Pantry'), item('4', 'Bakery')];
    expect(groupByCategory(items).map((group) => group.category)).toEqual(['Bakery', 'Pantry', 'Produce', 'Other']);
  });

  it('"Other" is last even when it comes first in the input', () => {
    const items = [item('1', 'Other'), item('2', 'Zucchini'), item('3', 'Apples')];
    expect(groupByCategory(items).map((group) => group.category)).toEqual(['Apples', 'Zucchini', 'Other']);
  });

  it('a category is trimmed: " Dairy " and "Dairy" are one group named "Dairy"', () => {
    const items = [item('1', ' Dairy '), item('2', 'Dairy'), item('3', 'Dairy  ')];
    expect(shape(groupByCategory(items))).toEqual([['Dairy', ['1', '2', '3']]]);
  });

  it('sorts with localeCompare, not by code point: "apples" before "Bakery", "Épicerie" before "Frozen"', () => {
    const items = [item('1', 'Frozen'), item('2', 'Bakery'), item('3', 'Épicerie'), item('4', 'apples')];
    expect(groupByCategory(items).map((group) => group.category)).toEqual(['apples', 'Bakery', 'Épicerie', 'Frozen']);
  });

  it('compares categories case-sensitively: "dairy" and "Dairy" are two groups', () => {
    const groups = groupByCategory([item('1', 'Dairy'), item('2', 'dairy'), item('3', 'Dairy')]);
    expect(groups.map((group) => group.category).sort()).toEqual(['Dairy', 'dairy']);
    expect(groups.find((group) => group.category === 'Dairy')?.items.map((entry) => entry.id)).toEqual(['1', '3']);
  });

  it('only the exact name "Other" is the catch-all: "other" is an ordinary category, sorted by name', () => {
    const items = [item('1', 'other'), item('2', 'Pantry'), item('3', ''), item('4', 'Bakery')];
    expect(groupByCategory(items).map((group) => group.category)).toEqual(['Bakery', 'other', 'Pantry', 'Other']);
  });

  it('the order of the groups does not depend on the order of the input', () => {
    const items = [item('1', 'Produce'), item('2', ''), item('3', 'Dairy'), item('4', 'Bakery')];
    const forwards = groupByCategory(items).map((group) => group.category);
    const backwards = groupByCategory([...items].reverse()).map((group) => group.category);
    expect(backwards).toEqual(forwards);
  });

  it('no items give []', () => {
    expect(groupByCategory([])).toEqual([]);
  });

  it('returns the original objects (same identity, every field untouched)', () => {
    const milk = { id: 'm', category: ' Dairy ', name: 'Milk', quantity: 2, extra: { nested: true } };
    const bread = { id: 'b', category: '', name: 'Bread', quantity: 1, extra: { nested: false } };
    const groups = groupByCategory([milk, bread]);
    expect(groups[0].items[0]).toBe(milk);
    expect(groups[1].items[0]).toBe(bread);
    // The item keeps its own (untrimmed, blank) category; only the group name is cleaned.
    expect(milk).toEqual({ id: 'm', category: ' Dairy ', name: 'Milk', quantity: 2, extra: { nested: true } });
    expect(bread.category).toBe('');
  });

  it('does not modify the input array or its items (frozen input works)', () => {
    const items = [item('1', 'Produce'), item('2', ''), item('3', 'Bakery'), item('4', ' Produce ')];
    const before = JSON.parse(JSON.stringify(items));
    // The signature (fixed by 7.3.1) takes a mutable array; freezing is the runtime proof that it is not written.
    const frozen = Object.freeze(items.map((entry) => Object.freeze(entry))) as Item[];
    expect(() => groupByCategory(frozen)).not.toThrow();
    expect(items).toEqual(before);
    expect(items.map((entry) => entry.id)).toEqual(['1', '2', '3', '4']);
  });

  it('each group has exactly the keys "category" and "items"', () => {
    const [group] = groupByCategory([item('1', 'Dairy')]);
    expect(Object.keys(group).sort()).toEqual(['category', 'items']);
  });
});

/**
 * The machine's settings must not change the results. Jest cannot change the time zone or the
 * locale of its own process (D-231), so the functions run in child processes started with `TZ`
 * and `LC_ALL`/`LANG` set. Each child reports its UTC offset and default locale, so a child that
 * ignored them fails instead of passing, and what the runtime's default locale would have given
 * ("naive"), to show that each locale really differs from en-US.
 */
describe('time zones and locales (child processes)', () => {
  const ROOT = path.resolve(__dirname, '../../../..');
  const TSX = path.join(ROOT, 'node_modules', '.bin', 'tsx');
  const FORMAT = path.join(ROOT, 'src/components/shopping-list/format.ts');
  const CATEGORIES = ['Zucchini', 'Ägg', 'Kale', 'Yeast', 'Ice', ''];
  /** en-US: Ä sorts with A, Y after K. Swedish puts Ä after Z; Lithuanian puts Y between I and K. */
  const EN_ORDER = ['Ägg', 'Ice', 'Kale', 'Yeast', 'Zucchini', 'Other'];

  interface ChildResult {
    offset: number;
    locale: string;
    dates: string[];
    naiveDate: string;
    order: string[];
    naiveOrder: string[];
    quantities: string[];
  }

  function runIn(timeZone: string, locale: string): ChildResult {
    const script = `
      import { formatDate, formatQuantity, groupByCategory } from ${JSON.stringify(FORMAT)};
      const categories = ${JSON.stringify(CATEGORIES)};
      console.log(JSON.stringify({
        offset: new Date(2026, 10, 13).getTimezoneOffset(),
        locale: new Intl.DateTimeFormat().resolvedOptions().locale,
        dates: [
          formatDate('2026-03-09T08:15:00'),
          formatDate('2026-11-13T03:00:00Z'),
          formatDate('2026-12-31T20:00:00Z'),
          formatDate('2026-03-09'),
          formatDate('not a date'),
          formatDate('2026-12-03T21:01:07.186Z'),
        ],
        naiveDate: new Date(2026, 10, 13).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
        order: groupByCategory(categories.map((category) => ({ category }))).map((group) => group.category),
        naiveOrder: categories.filter(Boolean).sort((a, b) => a.localeCompare(b)),
        quantities: [formatQuantity(1234.5678), formatQuantity(0.333333), formatQuantity(-0.0001)],
      }));`;
    const result = spawnSync(TSX, ['-e', script], {
      cwd: ROOT,
      env: { ...process.env, TZ: timeZone, LC_ALL: locale, LANG: locale },
      encoding: 'utf8',
      timeout: 60000,
    });
    if (result.status !== 0) throw new Error(`tsx failed in ${timeZone} / ${locale}: ${result.stderr}`);
    return JSON.parse(result.stdout) as ChildResult;
  }

  // [time zone, locale, UTC offset in Nov (minutes, as getTimezoneOffset), default locale,
  //  the day of 2026-11-13T03:00Z, of 2026-12-31T20:00Z, of the date-only '2026-03-09' (UTC midnight),
  //  of 2026-12-03T21:01:07.186Z (an `updatedAt` exactly as GET /api/lists sends it, D-265)]
  const CASES = [
    ['America/Los_Angeles', 'de_DE.UTF-8', 480, 'de-DE', 'Nov 12, 2026', 'Dec 31, 2026', 'Mar 8, 2026', 'Dec 3, 2026'],
    ['Pacific/Pago_Pago', 'sv_SE.UTF-8', 660, 'sv-SE', 'Nov 12, 2026', 'Dec 31, 2026', 'Mar 8, 2026', 'Dec 3, 2026'],
    ['Asia/Kolkata', 'lt_LT.UTF-8', -330, 'lt-LT', 'Nov 13, 2026', 'Jan 1, 2027', 'Mar 9, 2026', 'Dec 4, 2026'],
    ['Pacific/Kiritimati', 'ja_JP.UTF-8', -840, 'ja-JP', 'Nov 13, 2026', 'Jan 1, 2027', 'Mar 9, 2026', 'Dec 4, 2026'],
  ] as const;

  const results = new Map<string, ChildResult>();
  beforeAll(() => {
    for (const [timeZone, locale] of CASES) results.set(timeZone, runIn(timeZone, locale));
  }, 240000);

  it.each(CASES)('%s with %s: the child really ran in that zone and locale', (timeZone, _locale, offset, defaultLocale) => {
    const out = results.get(timeZone)!;
    expect(out.offset).toBe(offset);
    expect(out.locale).toBe(defaultLocale);
    // The runtime's own date format is not English there, so an unfixed locale would show.
    expect(out.naiveDate).not.toBe('Nov 13, 2026');
  });

  it.each(CASES)(
    '%s with %s: dates are English, on the local calendar day',
    (timeZone, _locale, _offset, _defaultLocale, nov13At3Utc, dec31At20Utc, dateOnly, serverUpdatedAt) => {
      const out = results.get(timeZone)!;
      expect(out.dates).toEqual([
        'Mar 9, 2026', // no offset: local time, the same day everywhere
        nov13At3Utc,
        dec31At20Utc, // east of UTC+4 this is already next year
        dateOnly, // new Date('2026-03-09') is UTC midnight: the day before, west of UTC
        '',
        serverUpdatedAt, // the server's clock (UTC), shown on the user's own day (D-265)
      ]);
    },
  );

  it.each(CASES)('%s with %s: categories keep the en-US order, "Other" last', (timeZone) => {
    expect(results.get(timeZone)!.order).toEqual(EN_ORDER);
  });

  it('Swedish and Lithuanian collation really differ from en-US here, so the fixed locale matters', () => {
    expect(results.get('Pacific/Pago_Pago')!.naiveOrder).toEqual(['Ice', 'Kale', 'Yeast', 'Zucchini', 'Ägg']);
    expect(results.get('Asia/Kolkata')!.naiveOrder).toEqual(['Ägg', 'Ice', 'Yeast', 'Kale', 'Zucchini']);
  });

  it.each(CASES)('%s with %s: quantities have no separators and a dot as decimal mark', (timeZone) => {
    expect(results.get(timeZone)!.quantities).toEqual(['1234.568', '0.333', '0']);
  });
});
