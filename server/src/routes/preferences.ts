/**
 * `GET /api/preferences` and `PUT /api/preferences` (TECH_SPEC 6.3 **Preferences**; decisions D-159
 * to D-166). Both need a token (declared through the RouteBuilder, D-117).
 *
 * PUT takes a partial `UserPreferences`, checks every field that was sent, merges it into what is
 * stored (or the defaults) and answers with the full object. Order of checks: the body's shape and
 * every rule that needs no database (all problems reported together, D-111), then the chain ids
 * against `chains` (one query), then the write. A refused PUT writes nothing.
 */
import { z } from 'zod';
import { roundCents, roundTo } from '../../../src/utils/money';
import type { AppDeps } from '../deps';
import { badRequest } from '../httpError';
import { authUser } from '../middleware/auth';
import { OBJECT_BODY, latLng, unknownIdsMessage } from '../middleware/validate';
import {
  MAX_STORES,
  MAX_TRAVEL_COST_PER_KM,
  MIN_STORES,
  TRAVEL_MODES,
  getPreferences,
  savePreferences,
  sentFields,
  unknownChainIds,
  type PreferencesPatch,
} from '../services/preferences';
import type { RouteBuilder } from './define';

// The limits live with the service (the optimisation uses them too); re-exported for the tests.
export { MAX_STORES, MAX_TRAVEL_COST_PER_KM, MIN_STORES } from '../services/preferences';
export const MAX_DEAL_THRESHOLD_PCT = 100;
/** Most entries in `includedChains` or `excludedChains` (D-161); there are 8 chains. */
export const MAX_CHAIN_IDS = 100;
export { TRAVEL_MODES } from '../services/preferences';

const number = () => z.number({ invalid_type_error: 'must be a number' });

/** An integer from 1 to 8. `3.0` in JSON is 3; `2.5`, `0`, `9` and `"3"` are refused. */
const maxStores = number().refine(
  (value) => Number.isInteger(value) && value >= MIN_STORES && value <= MAX_STORES,
  `must be a whole number from ${MIN_STORES} to ${MAX_STORES}`,
);

/**
 * 0 or more, rounded to cents as stored (D-160). The sign and size are checked **before** rounding
 * (D-154): `-0.001` is negative, so refused, although it would round to 0; `1e400` (JSON's Infinity)
 * is too large, not "0".
 */
const travelCostPerKm = number().transform((value, ctx) => {
  if (value < 0) {
    ctx.addIssue({ code: 'custom', message: 'must be 0 or more' });
    return z.NEVER;
  }
  if (!(value <= MAX_TRAVEL_COST_PER_KM)) {
    ctx.addIssue({ code: 'custom', message: `must be at most ${MAX_TRAVEL_COST_PER_KM}` });
    return z.NEVER;
  }
  return roundCents(value);
});

/** From 0 to 100 inclusive, checked before rounding to 2 decimals as stored (D-160). */
const dealThresholdPct = number().transform((value, ctx) => {
  if (!(value >= 0 && value <= MAX_DEAL_THRESHOLD_PCT)) {
    ctx.addIssue({ code: 'custom', message: `must be from 0 to ${MAX_DEAL_THRESHOLD_PCT}` });
    return z.NEVER;
  }
  return roundTo(value, 2);
});

/** `{ lat, lng }`, both required, or `null` to clear the location (D-159). Other keys are dropped. */
const home = latLng('must be { lat, lng } or null').nullable();

const travelMode = z.enum(TRAVEL_MODES, { errorMap: () => ({ message: `must be ${TRAVEL_MODES.map((mode) => `"${mode}"`).join(' or ')}` }) });

const notifyDeals = z.boolean({ invalid_type_error: 'must be true or false' });

/** A list of chain ids (text), duplicates removed, first occurrence kept. Existence is checked afterwards (D-161). */
const chainIds = z
  .array(z.string({ invalid_type_error: 'must be a chain id (text)' }), { invalid_type_error: 'must be a list of chain ids' })
  .max(MAX_CHAIN_IDS, `must contain at most ${MAX_CHAIN_IDS} chain ids`)
  .transform((ids) => [...new Set(ids)]);

/**
 * The PUT body: every field optional, unknown keys ignored (as for lists and items, D-129, D-136),
 * so `{}` changes nothing (D-159). A field sent as `null` is refused, except `home`.
 */
export const preferencesPatchSchema = z.object(
  {
    includedChains: chainIds.optional(),
    excludedChains: chainIds.optional(),
    maxStores: maxStores.optional(),
    travelCostPerKm: travelCostPerKm.optional(),
    travelMode: travelMode.optional(),
    home: home.optional(),
    notifyDeals: notifyDeals.optional(),
    dealThresholdPct: dealThresholdPct.optional(),
  },
  OBJECT_BODY,
);

/** `includedChains: unknown chain id "x"` / `... unknown chain ids "x", "y" and 3 more` (pure, for the tests). */
export function unknownChainsMessage(field: 'includedChains' | 'excludedChains', unknown: readonly string[]): string {
  return unknownIdsMessage(field, 'chain', unknown);
}

export function preferenceRoutes(r: RouteBuilder, { pool, logger }: AppDeps): void {
  const log = logger.child('preferences');

  r.get('/', async (req, res) => {
    res.json(await getPreferences(pool, authUser(req).id));
  });

  r.put('/', async (req, res) => {
    const user = authUser(req);
    const patch: PreferencesPatch = preferencesPatchSchema.parse(req.body);

    // Every chain id must be in `chains`; only the lists that were sent are checked (D-161).
    const problems: string[] = [];
    const lists = (['includedChains', 'excludedChains'] as const).filter((field) => patch[field] !== undefined);
    if (lists.length > 0) {
      const unknown = new Set(await unknownChainIds(pool, lists.flatMap((field) => patch[field] ?? [])));
      for (const field of lists) {
        const bad = (patch[field] ?? []).filter((id) => unknown.has(id));
        if (bad.length > 0) problems.push(unknownChainsMessage(field, bad));
      }
    }
    if (problems.length > 0) throw badRequest(problems.join('; '));

    const changed = sentFields(patch);
    if (changed.length === 0) {
      // `{}` (or only unknown keys): nothing to merge, nothing written (D-159).
      res.json(await getPreferences(pool, user.id));
      return;
    }
    const saved = await savePreferences(pool, user.id, patch);
    // Field names only: never the values (the home location is personal data, D-165).
    log.info('preferences_updated', `user ${user.id} saved ${changed.join(', ')}`, { userId: user.id, changed });
    res.json(saved);
  });
}
