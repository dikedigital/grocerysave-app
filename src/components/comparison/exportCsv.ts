/**
 * CSV export of the comparison matrix (TECH_SPEC 7.1.3): the same rows as the table, for a
 * spreadsheet.
 */
import type { ComparisonResponse, StoreTotal } from '../../models';
import { roundTo } from '../../utils/money';

/** The UTF-8 byte order mark, so that spreadsheets read the file as UTF-8 (Blob encodes it as EF BB BF). */
const BOM = '\uFEFF';

/**
 * A money amount or percentage: two decimals with a "." (Number.prototype.toFixed), no currency
 * symbol, no thousands separator, no "%". null or absent is an empty field.
 *
 * Rounded first the way the screen rounds (`roundTo`, half a cent away from zero without binary
 * drift, as formatMoney and formatPct do), so the file and the page show the same digits: 13.575 is
 * 13.58 in both, and a tiny negative is 0.00, never -0.00 (D-234, product owner's decision).
 */
function amount(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : roundTo(value, 2).toFixed(2);
}

/** RFC 4180: a field holding a comma, a double quote, CR or LF is quoted, inner quotes doubled. */
function field(text: string): string {
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** The comparison matrix as CSV text: one row per item, then the same footer rows as the table. */
export function buildComparisonCsv(data: ComparisonResponse): string {
  const { storeIds, rows, storeTotals, summary } = data.result;
  const storeById = new Map(data.stores.map((store) => [store.id, store]));
  const totalById = new Map(storeTotals.map((total) => [total.storeId, total]));

  // Always "<name> (<chain>)", even when the name contains the chain (unlike storeLabel).
  const storeTitle = (id: string) => {
    const store = storeById.get(id);
    return store ? `${store.name} (${store.chainName})` : id;
  };
  /** One field per store column from its StoreTotal; empty for a store without one. */
  const perStore = (pick: (total: StoreTotal) => string) =>
    storeIds.map((id) => {
      const total = totalById.get(id);
      return total ? pick(total) : '';
    });

  const records: string[][] = [
    ['Item', 'Quantity', ...storeIds.map(storeTitle), 'Average', 'High', 'Low', 'Savings', 'Savings %'],
    ...rows.map((row) => [
      row.label,
      String(row.quantity),
      ...storeIds.map((id) => amount(row.lineTotals[id])),
      amount(row.average),
      amount(row.high),
      amount(row.low),
      amount(row.savings),
      amount(row.savingsPct),
    ]),
    [
      'Total cost',
      '',
      ...perStore((total) => amount(total.total)),
      amount(summary.averageTotal),
      amount(summary.highTotal),
      amount(summary.optimalTotal),
      amount(summary.savings),
      amount(summary.savingsPct),
    ],
    // These five have S + 2 fields: no trailing empty summary fields.
    ['Missing items', '', ...perStore((total) => String(total.missingKeys.length))],
    ['vs optimal ($)', '', ...perStore((total) => amount(total.vsOptimal))],
    ['vs optimal (%)', '', ...perStore((total) => amount(total.vsOptimalPct))],
    ['vs cheapest store ($)', '', ...perStore((total) => amount(total.vsCheapestStore))],
    ['vs cheapest store (%)', '', ...perStore((total) => amount(total.vsCheapestStorePct))],
  ];
  return records.map((record) => record.map(field).join(',')).join('\r\n');
}

/** Offers `text` to the browser as a CSV download (with a BOM so spreadsheets read UTF-8). */
export function downloadCsv(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([BOM, text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link); // must be in the document when it is clicked
  try {
    link.click();
  } finally {
    link.remove();
    URL.revokeObjectURL(url);
  }
}

/** "Weekly shop" -> "weekly-shop-comparison.csv"; nothing usable left -> "list-comparison.csv". */
export function csvFilename(listName: string): string {
  const slug = listName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // non-ASCII letters count as separators: "Café" -> "caf-"
    .replace(/^-+|-+$/g, '');
  return `${slug || 'list'}-comparison.csv`;
}
