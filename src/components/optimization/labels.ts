/**
 * Labels of the plan view (TECH_SPEC 7.2.1, and the map's name labels of 7.2.4), shared by StoreCountTable,
 * PlanSummary and RouteMap. The store label
 * itself is the comparison view's `storeLabel` (7.1.1, the same rule); what 7.2.1 adds is the fallback
 * for an id that is not in the map.
 */
import type { Store } from '../../models';
import { storeLabel } from '../comparison/format';

/** "Downtown (Costco)", "COSTCO Westend"; the store id itself when the store is not in `storeById`. */
export function planStoreLabel(storeId: string, storeById: Map<string, Store>): string {
  const store = storeById.get(storeId);
  return store ? storeLabel(store) : storeId;
}

/** "1 store", "2 stores", "0 stores": singular only for exactly one. */
export function countLabel(count: number): string {
  return count === 1 ? '1 store' : `${count} stores`;
}

/**
 * The text of a name label (7.2.4): a name longer than 24 characters is cut to its first 23 and "…".
 * Characters are counted as code points, so a letter outside the basic plane is never split. A name that
 * is only digits, or that reads like a distance ("5 km"), is put in quotes: a name label never consists
 * only of digits (those are the stop numbers), and only the scale bar reads like a distance (D-256).
 */
export function mapLabel(name: string): string {
  const characters = Array.from(name);
  const text = characters.length > 24 ? `${characters.slice(0, 23).join('')}\u2026` : name;
  return /^\d+(\.\d+)?( k?m)?$/.test(text) ? `\u201c${text}\u201d` : text;
}

/**
 * Estimated width of a label in canvas units (D-257). jsdom cannot measure text, so the map places its labels
 * from this estimate. Widths per character as a share of the font size, measured in Chromium 141 on the app's
 * sans-serif font (bold / regular) and rounded up: emoji and pictographs 1.25; CJK, kana, Hangul and
 * full-width forms 1.00; W and M (either case) 1.10; other capitals and digits 0.78; everything else 0.66
 * (lower case is 0.64 / 0.56). Fonts differ between machines, so the map also squeezes a label that does not
 * fit (RouteMap).
 */
export function labelWidth(text: string, fontSize: number): number {
  // (Characters from U+1F000 on, CJK extensions included, count as 1.25: a little wide for the latter.)
  let ems = 0;
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code >= 0x1f000 || (code >= 0x2600 && code <= 0x27bf)) ems += 1.25;
    else if (
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0xa4cf) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe30 && code <= 0xfe4f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6)
    )
      ems += 1;
    else if (/[WMwm]/.test(character)) ems += 1.1;
    else if (/[A-Z0-9]/.test(character)) ems += 0.78;
    else ems += 0.66;
  }
  return ems * fontSize;
}
