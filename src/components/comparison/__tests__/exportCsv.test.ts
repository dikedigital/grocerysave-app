import type { ComparisonResponse } from '../../../models';
import { parseCsv } from '../../../utils/csv';
import { GOLDEN_LINES, GOLDEN_PRICES, GOLDEN_STORES } from '../../../../tests/fixtures/golden';
import { GOLDEN_CHAINS, GOLDEN_EXPECTED, GOLDEN_PRODUCTS } from '../../../../tests/fixtures/spreadsheet';
import { buildComparisonCsv, csvFilename } from '../exportCsv';
import { STORE_A, STORE_B, STORE_C, makeStore, mixedResponse, respond } from './comparisonData';

/** The CSV split into records (the separator is CRLF). */
const records = (csv: string) => csv.split('\r\n');
/** The CSV read back by an RFC 4180 parser (src/utils/csv.ts). */
const parsed = (csv: string) => parseCsv(csv, { delimiter: ',' });

/** The whole expected export of mixedResponse(), worked out by hand (see comparisonData.ts). */
const MIXED_CSV = [
  'Item,Quantity,"Smith, Jones & Co (Harbor Foods)",FreshMart Downtown (FreshMart),Corner Market (Trader Joes),Average,High,Low,Savings,Savings %',
  '"Milk ""organic""",2,6.40,5.98,7.50,6.63,7.50,5.98,0.65,9.76',
  'Eggs,1,4.50,,4.80,4.65,4.80,4.50,0.15,3.23',
  'Bread,1,2.00,2.00,2.00,2.00,2.00,2.00,0.00,0.00',
  'Pasta sauce,1.5,,,,,,,0.00,0.00',
  'Total cost,,12.90,7.98,14.30,13.60,14.30,12.48,1.12,8.24',
  'Missing items,,0,1,0',
  'vs optimal ($),,0.42,-4.50,1.82',
  'vs optimal (%),,3.37,-36.06,14.58',
  'vs cheapest store ($),,0.00,0.00,1.40',
  'vs cheapest store (%),,0.00,0.00,10.85',
].join('\r\n');

describe('buildComparisonCsv: the whole export', () => {
  it('writes header, one record per item and the six footer records, exactly', () => {
    expect(buildComparisonCsv(mixedResponse())).toBe(MIXED_CSV);
  });
});

describe('buildComparisonCsv: quoting', () => {
  it('quotes a store title holding a comma, so it stays one column', () => {
    const header = parsed(buildComparisonCsv(mixedResponse()))[0];
    expect(header[2]).toBe('Smith, Jones & Co (Harbor Foods)');
    expect(header).toHaveLength(3 + 7);
    expect(records(buildComparisonCsv(mixedResponse()))[0]).toContain(',"Smith, Jones & Co (Harbor Foods)",');
  });

  it('quotes a label holding a double quote and doubles the inner quotes', () => {
    const csv = buildComparisonCsv(mixedResponse());
    expect(records(csv)[1].startsWith('"Milk ""organic""",2,')).toBe(true);
    expect(parsed(csv)[1][0]).toBe('Milk "organic"');
  });

  it('quotes only what needs it: plain fields, "&" and spaces stay bare', () => {
    const header = records(buildComparisonCsv(mixedResponse()))[0];
    expect(header).toContain(',FreshMart Downtown (FreshMart),');
    expect(header.startsWith('Item,Quantity,')).toBe(true);
  });

  it.each([
    ['Salt, fine', '"Salt, fine"'],
    ['He said "hi"', '"He said ""hi"""'],
    ['"', '""""'],
    [',', '","'],
    ['Two\nlines', '"Two\nlines"'],
    ['Carriage\rreturn', '"Carriage\rreturn"'],
    ['Plain', 'Plain'],
    ["It's", "It's"],
  ])('label %j is written as %j', (label, written) => {
    const csv = buildComparisonCsv(respond([{ key: 'k', label, quantity: 1, productId: null }], [STORE_C], {}));
    // The first item record starts right after the header's CRLF (a label may hold a line break).
    const afterHeader = csv.slice(csv.indexOf('\r\n') + 2);
    expect(afterHeader.startsWith(`${written},1,`)).toBe(true);
  });

  it('survives a round trip through an RFC 4180 parser, line breaks in labels and titles included', () => {
    const labels = ['Milk "organic"', 'Salt, fine', 'Two\nlines', 'Windows\r\nbreak', 'Plain'];
    const stores = [makeStore('s-1', 'Quote "Q" Mart', 'Chain, Inc.'), makeStore('s-2', 'Line\nBreak', 'Two')];
    const lines = labels.map((label, i) => ({ key: `k${i}`, label, quantity: 1, productId: 'p' }));
    const rows = parsed(buildComparisonCsv(respond(lines, stores, { p: { 's-1': 1.5, 's-2': 2 } })));
    expect(rows).toHaveLength(1 + labels.length + 6);
    expect(rows[0].slice(2, 4)).toEqual(['Quote "Q" Mart (Chain, Inc.)', 'Line\nBreak (Two)']);
    expect(rows.slice(1, 1 + labels.length).map((row) => row[0])).toEqual(labels);
    rows.slice(1, 1 + labels.length).forEach((row) => expect(row).toHaveLength(2 + 2 + 5));
  });
});

describe('buildComparisonCsv: a store that does not sell an item', () => {
  it('leaves its cell empty: nothing between the commas', () => {
    const eggs = records(buildComparisonCsv(mixedResponse()))[2];
    expect(eggs).toBe('Eggs,1,4.50,,4.80,4.65,4.80,4.50,0.15,3.23');
    expect(parsed(buildComparisonCsv(mixedResponse()))[2][3]).toBe('');
  });

  it('an absent line total is written like null', () => {
    const data = mixedResponse();
    const [milk, ...others] = data.result.rows;
    const lineTotals = { ...milk.lineTotals };
    delete lineTotals['s-b'];
    const absent: ComparisonResponse = { ...data, result: { ...data.result, rows: [{ ...milk, lineTotals }, ...others] } };
    expect(records(buildComparisonCsv(absent))[1]).toBe('"Milk ""organic""",2,6.40,,7.50,6.63,7.50,5.98,0.65,9.76');
  });

  it('an item priced nowhere: empty store, average, high and low fields; savings written as 0.00', () => {
    expect(records(buildComparisonCsv(mixedResponse()))[4]).toBe('Pasta sauce,1.5,,,,,,,0.00,0.00');
  });

  it('Missing items is the number of missing items: a store missing two writes 2', () => {
    const lines = ['Milk', 'Eggs', 'Bread'].map((label) => ({ key: label, label, quantity: 1, productId: `p-${label}` }));
    // B sells only bread: it misses milk and eggs.
    const prices = { 'p-Milk': { 's-a': 3 }, 'p-Eggs': { 's-a': 4 }, 'p-Bread': { 's-a': 2, 's-b': 1.5 } };
    const footer = records(buildComparisonCsv(respond(lines, [STORE_A, STORE_B], prices)));
    expect(footer[5]).toBe('Missing items,,0,2');
  });

  it('the store missing an item still has its footer fields: 1 missing, and its (partial) total', () => {
    const footer = parsed(buildComparisonCsv(mixedResponse())).slice(5);
    expect(footer[0][3]).toBe('7.98');
    expect(footer[1]).toEqual(['Missing items', '', '0', '1', '0']);
  });
});

describe('buildComparisonCsv: line endings', () => {
  const csv = buildComparisonCsv(mixedResponse());

  it('separates records with CRLF', () => {
    expect(records(csv)).toHaveLength(11);
  });

  it('has no bare LF or CR outside quoted fields', () => {
    expect(csv.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  it('has no trailing newline', () => {
    expect(csv.endsWith('\n')).toBe(false);
    expect(csv.endsWith('10.85')).toBe(true);
  });

  it('a line break inside a label is quoted and does not start a new record', () => {
    const withBreak = buildComparisonCsv(respond([{ key: 'k', label: 'Two\nlines', quantity: 1, productId: null }], [STORE_C], {}));
    expect(parsed(withBreak)).toHaveLength(1 + 1 + 6);
    expect(withBreak).toContain('\r\n"Two\nlines",1,');
  });
});

describe('buildComparisonCsv: columns and field counts', () => {
  it('S + 7 fields in the header, item and Total cost records; S + 2 in the other footer records', () => {
    expect(parsed(buildComparisonCsv(mixedResponse())).map((row) => row.length)).toEqual([
      10, 10, 10, 10, 10, 10, 5, 5, 5, 5, 5,
    ]);
  });

  it('titles a store with its chain even when the name already contains it (unlike storeLabel)', () => {
    expect(parsed(buildComparisonCsv(mixedResponse()))[0][3]).toBe('FreshMart Downtown (FreshMart)');
  });

  it('titles a store missing from data.stores with its raw id', () => {
    const data = mixedResponse();
    const header = parsed(buildComparisonCsv({ ...data, stores: [STORE_A, STORE_C] }))[0];
    expect(header.slice(2, 5)).toEqual(['Smith, Jones & Co (Harbor Foods)', 's-b', 'Corner Market (Trader Joes)']);
  });

  it('orders store columns by result.storeIds, not by data.stores', () => {
    const data = mixedResponse();
    expect(buildComparisonCsv({ ...data, stores: [STORE_C, STORE_B, STORE_A] })).toBe(MIXED_CSV);
  });

  it('a store with no StoreTotal gets an empty field in every footer record', () => {
    const data = mixedResponse();
    const storeTotals = data.result.storeTotals.filter((total) => total.storeId !== 's-b');
    expect(records(buildComparisonCsv({ ...data, result: { ...data.result, storeTotals } })).slice(5)).toEqual([
      'Total cost,,12.90,,14.30,13.60,14.30,12.48,1.12,8.24',
      'Missing items,,0,,0',
      'vs optimal ($),,0.42,,1.82',
      'vs optimal (%),,3.37,,14.58',
      'vs cheapest store ($),,0.00,,1.40',
      'vs cheapest store (%),,0.00,,10.85',
    ]);
  });
});

describe('buildComparisonCsv: amounts and quantities', () => {
  it('quantity as String(quantity); amounts with two decimals, no "$", "%" or thousands separator', () => {
    const lines = [
      { key: 'a', label: 'A', quantity: 1.5, productId: 'p-a' },
      { key: 'b', label: 'B', quantity: 0.333, productId: 'p-b' },
      { key: 'c', label: 'C', quantity: 1200, productId: 'p-c' },
    ];
    const rows = parsed(buildComparisonCsv(respond(lines, [STORE_C], { 'p-a': { 's-c': 2 }, 'p-b': { 's-c': 3 }, 'p-c': { 's-c': 1 } })));
    expect(rows[1].slice(0, 3)).toEqual(['A', '1.5', '3.00']);
    expect(rows[2].slice(0, 3)).toEqual(['B', '0.333', '1.00']);
    expect(rows[3].slice(0, 3)).toEqual(['C', '1200', '1200.00']);
    const amounts = rows.slice(1).flatMap((row) => row.slice(1));
    expect(amounts.filter((value) => /[$%,]/.test(value))).toEqual([]);
  });

  it('negative values keep their sign', () => {
    expect(records(buildComparisonCsv(mixedResponse()))[7]).toBe('vs optimal ($),,0.42,-4.50,1.82');
  });
});

describe('buildComparisonCsv: rounded like the screen (D-234)', () => {
  it('a half cent rounds away from zero, as formatMoney does: an average of 13.575 is 13.58, not 13.57', () => {
    // 13.57 and 13.58: average 13.575 (a binary 13.57499...), savings 0.005. toFixed alone gives 13.57.
    const data = respond([{ key: 'k', label: 'Tea', quantity: 1, productId: 'p' }], [STORE_A, STORE_C], { p: { 's-a': 13.57, 's-c': 13.58 } });
    expect(data.result.rows[0].average).toBe(13.575);
    const rows = records(buildComparisonCsv(data));
    expect(rows[1]).toBe('Tea,1,13.57,13.58,13.58,13.58,13.57,0.01,0.04');
    expect(rows[2]).toBe('Total cost,,13.57,13.58,13.58,13.58,13.57,0.01,0.04');
  });

  it('a tiny negative is written 0.00, never -0.00', () => {
    // B lacks a 1-cent item: its total is 0.01 below the optimal 600.00, so vs optimal is -0.0017 %.
    const lines = [
      { key: 'big', label: 'Big', quantity: 1, productId: 'p1' },
      { key: 'tiny', label: 'Tiny', quantity: 1, productId: 'p2' },
    ];
    const data = respond(lines, [STORE_A, STORE_C], { p1: { 's-a': 599.99, 's-c': 599.99 }, p2: { 's-a': 0.01 } });
    expect(data.result.storeTotals[1].vsOptimalPct).toBeLessThan(0);
    const rows = records(buildComparisonCsv(data));
    expect(rows[5]).toBe('vs optimal ($),,0.00,-0.01');
    expect(rows[6]).toBe('vs optimal (%),,0.00,0.00');
    expect(buildComparisonCsv(data)).not.toContain('-0.00');
  });
});

describe('buildComparisonCsv: empty data', () => {
  it('no items: the header and the six footer records', () => {
    expect(records(buildComparisonCsv(respond([], [STORE_A, STORE_B], {})))).toEqual([
      'Item,Quantity,"Smith, Jones & Co (Harbor Foods)",FreshMart Downtown (FreshMart),Average,High,Low,Savings,Savings %',
      'Total cost,,0.00,0.00,0.00,0.00,0.00,0.00,0.00',
      'Missing items,,0,0',
      'vs optimal ($),,0.00,0.00',
      'vs optimal (%),,0.00,0.00',
      'vs cheapest store ($),,0.00,0.00',
      'vs cheapest store (%),,0.00,0.00',
    ]);
  });

  it('no stores: no store columns, and two fields in the short footer records', () => {
    expect(records(buildComparisonCsv(respond([{ key: 'k', label: 'Milk', quantity: 1, productId: 'p' }], [], {})))).toEqual([
      'Item,Quantity,Average,High,Low,Savings,Savings %',
      'Milk,1,,,,0.00,0.00',
      'Total cost,,0.00,0.00,0.00,0.00,0.00',
      'Missing items,',
      'vs optimal ($),',
      'vs optimal (%),',
      'vs cheapest store ($),',
      'vs cheapest store (%),',
    ]);
  });
});

describe('buildComparisonCsv: the golden dataset (TECH_SPEC 9)', () => {
  const rows = parsed(buildComparisonCsv(respond(GOLDEN_LINES, GOLDEN_STORES, GOLDEN_PRICES)));
  const two = (values: number[]) => values.map((value) => value.toFixed(2));

  it('16 item records in product order, with every spreadsheet price', () => {
    const items = rows.slice(1, 17);
    expect(items.map((row) => row[0])).toEqual(GOLDEN_PRODUCTS.map((product) => product.name));
    items.forEach((row, i) => expect(row.slice(2, 10)).toEqual(two(GOLDEN_PRODUCTS[i].prices)));
  });

  it('the footer reproduces the spreadsheet', () => {
    const footer = rows.slice(17);
    const e = GOLDEN_EXPECTED;
    expect(footer).toHaveLength(6);
    expect(footer[0]).toEqual(['Total cost', '', ...two(e.storeTotals), ...two([e.averageTotal, e.highTotal, e.optimalTotal, e.savings, e.savingsPct])]);
    expect(footer[0]).toHaveLength(15);
    expect(footer[1]).toEqual(['Missing items', '', ...GOLDEN_CHAINS.map(() => '0')]);
    expect(footer[2]).toEqual(['vs optimal ($)', '', ...two(e.vsOptimal)]);
    expect(footer[3]).toEqual(['vs optimal (%)', '', ...two(e.vsOptimalPct)]);
    expect(footer[4]).toEqual(['vs cheapest store ($)', '', ...two(e.vsCheapestStore)]);
    expect(footer[5]).toEqual(['vs cheapest store (%)', '', ...two(e.vsCheapestStorePct)]);
  });
});

describe('csvFilename', () => {
  it.each([
    ['Weekly shop', 'weekly-shop-comparison.csv'],
    [' ', 'list-comparison.csv'],
    ['Café & Bar!', 'caf-bar-comparison.csv'],
    ['Costco RUN 2026', 'costco-run-2026-comparison.csv'],
    ['Milk & eggs -- (big!) list', 'milk-eggs-big-list-comparison.csv'],
    ['  --Party!!  ', 'party-comparison.csv'],
    ['Café Crème', 'caf-cr-me-comparison.csv'],
    ['', 'list-comparison.csv'],
    ['!!! ???', 'list-comparison.csv'],
    ['日本語', 'list-comparison.csv'],
    ['../../etc/passwd', 'etc-passwd-comparison.csv'],
  ])('%j -> %j', (name, expected) => {
    expect(csvFilename(name)).toBe(expected);
  });
});
