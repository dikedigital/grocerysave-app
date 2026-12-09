/**
 * The equality harness: runs a candidate optimiser and the reference (the exhaustive
 * `optimizePurchase`) on the same instance and lists every difference, field by field (decision
 * D-285). Used by src/utils/__tests__/optimizerHarness.test.ts (which proves the harness itself, with
 * the exhaustive optimiser on both sides and with deliberately wrong optimisers),
 * src/utils/__tests__/optimizerLarge.test.ts and tests/manual/optimize-large*.ts.
 *
 * "Equal" is strict: the same own keys, the same types, the same array lengths and order, and
 * numbers identical by Object.is (so 0 and -0 differ, NaN equals NaN). This is what Jest's
 * toStrictEqual checks for these plain JSON-like results, but the harness says *where* two results
 * differ, which a manual run prints.
 *
 * Errors: when the reference throws, the candidate must throw too, an error of the same class with
 * the same message once the name of the function that threw is taken out of it (the exhaustive
 * optimiser's messages start `optimizePurchase:`, the large one's `optimizePurchaseLarge:`; messages
 * from planRoute are the same for both). Decision D-286.
 */
import type { BasketLine, OptimizationResult, OptimizeOptions, PriceTable, Store } from '../../src/models';
import type { OptimizerInstance } from './cityInstances';

export type Optimizer = (lines: BasketLine[], stores: Store[], prices: PriceTable, options: OptimizeOptions) => OptimizationResult;

export type Outcome =
  | { kind: 'result'; result: OptimizationResult; ms: number }
  | { kind: 'error'; name: string; message: string; ms: number };

/** Runs an optimiser on an instance and captures its result or the error it throws, with the time. */
export function runOptimizer(optimizer: Optimizer, instance: OptimizerInstance): Outcome {
  const started = performance.now();
  try {
    const result = optimizer(instance.lines, instance.stores, instance.prices, instance.options);
    return { kind: 'result', result, ms: performance.now() - started };
  } catch (error) {
    const ms = performance.now() - started;
    if (error instanceof Error) return { kind: 'error', name: error.name, message: error.message, ms };
    return { kind: 'error', name: typeof error, message: String(error), ms };
  }
}

/** The function-name prefix of an optimiser's own error messages, which may differ (D-286). */
export function normaliseErrorMessage(message: string): string {
  return message.replace(/^optimizePurchase(Large)?: /, 'optimizer: ');
}

function describe(value: unknown): string {
  if (typeof value === 'number') return Object.is(value, -0) ? '-0' : String(value);
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `array(${value.length})`;
  if (value === null) return 'null';
  if (typeof value === 'object') return `object{${Object.keys(value as object).join(',')}}`;
  return String(value);
}

/**
 * Every difference between two JSON-like values, as `path: expected X, got Y` lines (at most
 * `limit`; the last line then says how many more there were).
 */
export function diffValues(expected: unknown, actual: unknown, path = 'result', limit = 20): string[] {
  const out: string[] = [];
  let extra = 0;
  const add = (line: string) => {
    if (out.length < limit) out.push(line);
    else extra += 1;
  };
  const walk = (a: unknown, b: unknown, at: string) => {
    if (typeof a === 'number' && typeof b === 'number') {
      if (!Object.is(a, b)) add(`${at}: expected ${describe(a)}, got ${describe(b)}`);
      return;
    }
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
      if (!Object.is(a, b)) add(`${at}: expected ${describe(a)}, got ${describe(b)}`);
      return;
    }
    if (Array.isArray(a) !== Array.isArray(b)) {
      add(`${at}: expected ${describe(a)}, got ${describe(b)}`);
      return;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) add(`${at}.length: expected ${a.length}, got ${b.length}`);
      for (let i = 0; i < Math.min(a.length, b.length); i += 1) walk(a[i], b[i], `${at}[${i}]`);
      return;
    }
    const aKeys = Object.keys(a as object);
    const bKeys = Object.keys(b as object);
    for (const key of aKeys) {
      if (!Object.prototype.hasOwnProperty.call(b, key)) add(`${at}.${key}: missing (expected ${describe((a as Record<string, unknown>)[key])})`);
      else walk((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${at}.${key}`);
    }
    for (const key of bKeys) if (!Object.prototype.hasOwnProperty.call(a, key)) add(`${at}.${key}: unexpected (got ${describe((b as Record<string, unknown>)[key])})`);
  };
  walk(expected, actual, path);
  if (extra > 0) out.push(`... and ${extra} more difference(s)`);
  return out;
}

/** The differences between the reference's outcome and the candidate's on one instance. */
export function diffOutcomes(reference: Outcome, candidate: Outcome): string[] {
  if (reference.kind === 'result' && candidate.kind === 'result') return diffValues(reference.result, candidate.result);
  if (reference.kind === 'error' && candidate.kind === 'error') {
    const out: string[] = [];
    if (reference.name !== candidate.name) out.push(`error class: expected ${reference.name}, got ${candidate.name}`);
    if (normaliseErrorMessage(reference.message) !== normaliseErrorMessage(candidate.message)) {
      out.push(`error message: expected ${JSON.stringify(reference.message)}, got ${JSON.stringify(candidate.message)}`);
    }
    return out;
  }
  if (reference.kind === 'error') return [`expected ${reference.name}: ${reference.message}, got a result`];
  return [`expected a result, got ${(candidate as { name: string }).name}: ${(candidate as { message: string }).message}`];
}

export interface Comparison {
  label: string;
  equal: boolean;
  differences: string[];
  reference: Outcome;
  candidate: Outcome;
}

/**
 * Runs both optimisers on one instance and compares. `referenceOutcome` lets a caller reuse a
 * reference run it already has (the exhaustive optimiser is the slow side).
 */
export function compareOnInstance(reference: Optimizer, candidate: Optimizer, instance: OptimizerInstance, referenceOutcome?: Outcome): Comparison {
  const ref = referenceOutcome ?? runOptimizer(reference, instance);
  const cand = runOptimizer(candidate, instance);
  const differences = diffOutcomes(ref, cand);
  return { label: instance.label, equal: differences.length === 0, differences, reference: ref, candidate: cand };
}

/** Freezes an object graph in place (arrays and plain objects), so any write to it throws. */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value as object)) deepFreeze((value as Record<string, unknown>)[key]);
  }
  return value;
}

/** A deep copy of an instance (structuredClone keeps Infinity, NaN and -0, which JSON would not). */
export function cloneInstance(instance: OptimizerInstance): OptimizerInstance {
  return structuredClone(instance);
}

/**
 * Purity checks of TECH_SPEC's "deterministic and pure" target (README roadmap): returns a list of
 * problems, empty when the optimiser
 *   - runs on deeply frozen inputs (so it writes to none of them),
 *   - leaves the inputs deep-equal to a copy taken before the call,
 *   - gives a deep-equal outcome when called twice,
 *   - never calls Math.random, Date.now, new Date() or performance.now (no randomness, no clock).
 */
export function checkPurity(optimizer: Optimizer, instance: OptimizerInstance): string[] {
  const problems: string[] = [];
  const before = cloneInstance(instance);
  const frozen = deepFreeze(cloneInstance(instance));

  const calls: string[] = [];
  const originalRandom = Math.random;
  const originalNow = Date.now;
  const originalPerfNow = performance.now;
  const OriginalDate = Date;
  Math.random = () => {
    calls.push('Math.random');
    return originalRandom();
  };
  Date.now = () => {
    calls.push('Date.now');
    return originalNow();
  };
  performance.now = () => {
    calls.push('performance.now');
    return originalPerfNow.call(performance);
  };
  const SpyDate = function (this: unknown, ...args: unknown[]) {
    calls.push('new Date');
    return new (OriginalDate as unknown as new (...a: unknown[]) => Date)(...args);
  } as unknown as DateConstructor;
  SpyDate.now = Date.now;
  globalThis.Date = SpyDate;
  let first: Outcome;
  let second: Outcome;
  try {
    first = runQuietly(optimizer, frozen);
    second = runQuietly(optimizer, frozen);
  } finally {
    Math.random = originalRandom;
    Date.now = originalNow;
    performance.now = originalPerfNow;
    globalThis.Date = OriginalDate;
  }
  if (calls.length > 0) problems.push(`called ${[...new Set(calls)].join(', ')}`);
  if (first.kind === 'error' && /read only|read-only|not extensible|Cannot assign|Cannot add|Cannot delete/i.test(first.message)) {
    problems.push(`wrote to a frozen input: ${first.message}`);
  }
  const inputChanges = diffValues(before, frozen, 'input');
  if (inputChanges.length > 0) problems.push(`changed its input: ${inputChanges[0]}`);
  const unequal = diffOutcomes(first, second);
  if (unequal.length > 0) problems.push(`two calls differ: ${unequal[0]}`);
  return problems;
}

/** runOptimizer without the timing (the clock is being watched in checkPurity). */
function runQuietly(optimizer: Optimizer, instance: OptimizerInstance): Outcome {
  try {
    return { kind: 'result', result: optimizer(instance.lines, instance.stores, instance.prices, instance.options), ms: 0 };
  } catch (error) {
    if (error instanceof Error) return { kind: 'error', name: error.name, message: error.message, ms: 0 };
    return { kind: 'error', name: typeof error, message: String(error), ms: 0 };
  }
}

/** Facts about what an instance's reference result exercises (used to prove the corpus is not trivial). */
export interface InstanceFeatures {
  error: boolean;
  home: boolean;
  /** The best plan visits 9 or more stores, so its route comes from the heuristic (TECH_SPEC 5.5). */
  bestHeuristicRoute: boolean;
  /** Some byStoreCount plan visits 9 or more stores. */
  anyHeuristicRoute: boolean;
  maxCount: number;
  unpriced: boolean;
  /** The best plan cannot buy some priceable line. */
  unavailableInBest: boolean;
  /** Two stores share the exact same location. */
  colocated: boolean;
  fractionalQuantity: boolean;
  /** maxStores is outside 1..stores, or not a whole number (the optimisers clamp it). */
  clampedMaxStores: boolean;
}

export function instanceFeatures(instance: OptimizerInstance, outcome: Outcome): InstanceFeatures {
  const { maxStores, home } = instance.options;
  const seen = new Set<string>();
  let colocated = false;
  for (const store of instance.stores) {
    const key = `${store.location.lat},${store.location.lng}`;
    if (seen.has(key)) colocated = true;
    seen.add(key);
  }
  const base = {
    home: home !== null,
    colocated,
    fractionalQuantity: instance.lines.some((line) => !Number.isInteger(line.quantity)),
    clampedMaxStores: !Number.isInteger(maxStores) || maxStores < 1 || maxStores > instance.stores.length,
  };
  if (outcome.kind === 'error') {
    return { ...base, error: true, bestHeuristicRoute: false, anyHeuristicRoute: false, maxCount: 0, unpriced: false, unavailableInBest: false };
  }
  const { result } = outcome;
  const counts = result.byStoreCount.map((plan) => plan.storeIds.length);
  return {
    ...base,
    error: false,
    bestHeuristicRoute: (result.bestPlan?.route?.stops.length ?? 0) >= 9,
    anyHeuristicRoute: result.byStoreCount.some((plan) => (plan.route?.stops.length ?? 0) >= 9),
    maxCount: counts.length > 0 ? Math.max(...counts) : 0,
    unpriced: result.unpricedKeys.length > 0,
    unavailableInBest: (result.bestPlan?.unavailableKeys.length ?? 0) > 0,
  };
}
