/**
 * Manual check of any pure helper: evaluates each argument as an expression with every export of
 * src/utils, and of the comparison view's helpers (src/components/comparison/format.ts, heatColor.ts
 * and exportCsv.ts, TECH_SPEC 7.1) and of the plan view (src/components/optimization/mapProjection.ts and
 * planKey.ts, TECH_SPEC 7.2.2 and 7.2.3), in scope, and prints the result as JSON (so -0, NaN and strings
 * are visible). The list pages' helpers (src/components/shopping-list/format.ts, TECH_SPEC 7.3.1) are under
 * the name `lists`, because their `formatQuantity` is not the comparison view's (three decimals, no
 * thousands separators): `lists.formatQuantity(1234.5678)` is "1234.568", `formatQuantity(1234.5678)` is
 * "1,234.57". The trip form's checks (src/components/settings/tripValidation.ts, 7.3.2) are in scope as they are:
 * `validateTrip({ maxStores: '9', travelCostPerKm: '', lat: '100', lng: '' })`.
 *
 *   npx tsx tests/manual/try.ts "roundCents(1.005)" "formatMoney(-0.004)" "parseQuantity('1 1/2')"
 *   npx tsx tests/manual/try.ts "formatMoneyDelta(2.1)" "heatColor(12.5, 10, 15)" "csvFilename('Café & Bar!')"
 *   npx tsx tests/manual/try.ts "createProjection([{lat: 0, lng: 0}, {lat: 0, lng: 1}], 640, 420, 56).project({lat: 0, lng: 1})"
 *   npx tsx tests/manual/try.ts "formatScale(scaleBarKm(92, 140))" "planKey({ storeIds: ['c', 'a', 'b'] })"
 *   npx tsx tests/manual/try.ts "lists.formatQuantity(0.333333)" "lists.formatDate('2026-03-09T08:15:00')"
 *
 * (downloadCsv needs a browser: here it prints "document is not defined".)
 *
 * Functions that are not implemented yet print "not implemented (...)".
 */
import * as utils from '../../src/utils';
import * as comparisonFormat from '../../src/components/comparison/format';
import * as comparisonHeat from '../../src/components/comparison/heatColor';
import * as optimizationMap from '../../src/components/optimization/mapProjection';
import * as optimizationKey from '../../src/components/optimization/planKey';
import * as listsFormat from '../../src/components/shopping-list/format';
import * as tripValidation from '../../src/components/settings/tripValidation';
import path from 'node:path';

// exportCsv.ts uses the DOM (downloadCsv). `npm run typecheck` also checks tests/ with the server
// settings, which have no DOM library on purpose, so this module is loaded through a path that
// TypeScript does not follow (D-238). Run from the repository root, like every manual command.
const comparisonCsv = (await import(path.resolve('src/components/comparison/exportCsv'))) as Record<string, unknown>;

const modules: Record<string, Record<string, unknown>> = {
  'src/utils': utils,
  'comparison/format': comparisonFormat,
  'comparison/heatColor': comparisonHeat,
  'comparison/exportCsv': comparisonCsv,
  'optimization/mapProjection': optimizationMap,
  'optimization/planKey': optimizationKey,
  'settings/tripValidation': tripValidation,
};
const scopeByName = new Map<string, unknown>();
for (const [moduleName, exports] of Object.entries(modules)) {
  for (const [name, value] of Object.entries(exports)) {
    // Two modules exporting the same name would make one shadow the other: refuse to guess.
    if (scopeByName.has(name)) throw new Error(`try.ts: "${name}" is exported twice (again by ${moduleName})`);
    scopeByName.set(name, value);
  }
}
// A namespace rather than loose names: shopping-list/format.ts also exports a `formatQuantity`.
if (scopeByName.has('lists')) throw new Error('try.ts: "lists" is already an exported name');
scopeByName.set('lists', listsFormat);

function show(value: unknown): string {
  if (typeof value === 'number' && !Number.isFinite(value)) return String(value);
  if (Object.is(value, -0)) return '-0';
  return JSON.stringify(value) ?? String(value);
}

const names = [...scopeByName.keys()];
const scope = [...scopeByName.values()];
const expressions = process.argv.slice(2);
if (expressions.length === 0) {
  console.error('usage: npx tsx tests/manual/try.ts "<expression>" ...');
  console.error(`in scope: ${names.join(', ')}`);
  process.exit(2);
}
let failed = false;
for (const expression of expressions) {
  try {
    const evaluate = new Function(...names, `"use strict"; return (${expression});`) as (...args: unknown[]) => unknown;
    console.log(`${expression}  ->  ${show(evaluate(...scope))}`);
  } catch (error) {
    failed = true;
    console.log(`${expression}  !!  ${error instanceof Error ? error.message : String(error)}`);
  }
}
process.exit(failed ? 1 : 0);
