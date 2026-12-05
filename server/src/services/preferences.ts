/**
 * User preferences (TECH_SPEC 6.3 **Preferences**; decisions D-159 to D-166).
 *
 * - A user without a `user_preferences` row has the defaults of TECH_SPEC 6.3; reading never writes
 *   a row (D-159).
 * - A save is **one statement**: `INSERT ... ON CONFLICT (user_id) DO UPDATE`, where every column
 *   takes the new value only when its field was sent, and keeps the stored one otherwise (D-162). So
 *   the merge happens inside Postgres, under the row lock of the upsert: two saves at the same time
 *   that change different fields both keep their change, and two first saves for the same user
 *   cannot both insert.
 * - Validation is the router's job (routes/preferences.ts); this module trusts its input, except that
 *   `unknownChainIds` answers which chain ids do not exist.
 */
import type { LatLng, TravelMode, UserPreferences } from '../../../src/models';
import type { Queryable } from '../db/pool';
import { hasControlCharacters } from '../middleware/validate';

/** `maxStores` range (TECH_SPEC 6.3; the schema's CHECK and the optimiser's 8-store design, 5.4). */
export const MIN_STORES = 1;
export const MAX_STORES = 8;
/** `user_preferences.travel_cost_per_km` is numeric(10, 2) (D-160); also the largest query override (D-177). */
export const MAX_TRAVEL_COST_PER_KM = 99_999_999.99;

/** The travel modes (`TravelMode`, TECH_SPEC 5.5), for validating preferences and route requests. */
export const TRAVEL_MODES = ['driving', 'walking'] as const satisfies ReadonlyArray<TravelMode>;

/** TECH_SPEC 6.3: what `GET /preferences` answers for a user who never saved any. */
export const DEFAULT_PREFERENCES: Readonly<UserPreferences> = Object.freeze({
  includedChains: Object.freeze([]) as unknown as string[],
  excludedChains: Object.freeze([]) as unknown as string[],
  maxStores: 3,
  travelCostPerKm: 0,
  travelMode: 'driving',
  home: null,
  notifyDeals: true,
  dealThresholdPct: 10,
});

/** A fresh copy of the defaults (arrays included), safe to change. */
export function defaultPreferences(): UserPreferences {
  return { ...DEFAULT_PREFERENCES, includedChains: [], excludedChains: [] };
}

/** The fields of `UserPreferences`, in the model's order. */
export const PREFERENCE_FIELDS = [
  'includedChains',
  'excludedChains',
  'maxStores',
  'travelCostPerKm',
  'travelMode',
  'home',
  'notifyDeals',
  'dealThresholdPct',
] as const satisfies ReadonlyArray<keyof UserPreferences>;

export type PreferenceField = (typeof PREFERENCE_FIELDS)[number];
export type PreferencesPatch = Partial<UserPreferences>;

export interface PreferencesRow {
  included_chains: string[];
  excluded_chains: string[];
  max_stores: number;
  travel_cost_per_km: number;
  travel_mode: TravelMode;
  home_latitude: number | null;
  home_longitude: number | null;
  notify_deals: boolean;
  deal_threshold_pct: number;
}

export const PREFERENCE_COLUMNS =
  'included_chains, excluded_chains, max_stores, travel_cost_per_km, travel_mode, home_latitude, home_longitude, notify_deals, deal_threshold_pct';

/**
 * The row as the API model. The home is a location only when both coordinates are there (the API
 * always writes them together; a half-written row from SQL by hand reads as no home). Numbers are
 * numbers (`numeric` is parsed by db/pool.ts); `-0` reads as 0.
 */
export function toPreferences(row: PreferencesRow): UserPreferences {
  const home: LatLng | null =
    row.home_latitude === null || row.home_longitude === null ? null : { lat: Number(row.home_latitude) + 0, lng: Number(row.home_longitude) + 0 };
  return {
    includedChains: [...row.included_chains],
    excludedChains: [...row.excluded_chains],
    maxStores: Number(row.max_stores),
    travelCostPerKm: Number(row.travel_cost_per_km),
    travelMode: row.travel_mode,
    home,
    notifyDeals: row.notify_deals,
    dealThresholdPct: Number(row.deal_threshold_pct),
  };
}

/** The user's preferences, or the defaults when they have never saved any (no row is written). */
export async function getPreferences(db: Queryable, userId: string): Promise<UserPreferences> {
  const { rows } = await db.query<PreferencesRow>(`SELECT ${PREFERENCE_COLUMNS} FROM user_preferences WHERE user_id = $1`, [userId]);
  return rows[0] ? toPreferences(rows[0]) : defaultPreferences();
}

/**
 * The upsert (D-162). `$2`..`$10` are the complete preferences to insert when the user has no row
 * yet (the defaults with the patch applied); `$11` names the fields that were sent. On conflict,
 * a column takes the new value only when its field is in `$11`. Fixed SQL text: nothing but values
 * travels in the parameters (D-153).
 */
export const UPSERT_PREFERENCES_SQL = `INSERT INTO user_preferences AS p (user_id, ${PREFERENCE_COLUMNS})
VALUES ($1, $2::text[], $3::text[], $4, $5, $6, $7, $8, $9, $10)
ON CONFLICT (user_id) DO UPDATE SET
  included_chains    = CASE WHEN 'includedChains'   = ANY($11::text[]) THEN EXCLUDED.included_chains    ELSE p.included_chains    END,
  excluded_chains    = CASE WHEN 'excludedChains'   = ANY($11::text[]) THEN EXCLUDED.excluded_chains    ELSE p.excluded_chains    END,
  max_stores         = CASE WHEN 'maxStores'        = ANY($11::text[]) THEN EXCLUDED.max_stores         ELSE p.max_stores         END,
  travel_cost_per_km = CASE WHEN 'travelCostPerKm'  = ANY($11::text[]) THEN EXCLUDED.travel_cost_per_km ELSE p.travel_cost_per_km END,
  travel_mode        = CASE WHEN 'travelMode'       = ANY($11::text[]) THEN EXCLUDED.travel_mode        ELSE p.travel_mode        END,
  home_latitude      = CASE WHEN 'home'             = ANY($11::text[]) THEN EXCLUDED.home_latitude      ELSE p.home_latitude      END,
  home_longitude     = CASE WHEN 'home'             = ANY($11::text[]) THEN EXCLUDED.home_longitude     ELSE p.home_longitude     END,
  notify_deals       = CASE WHEN 'notifyDeals'      = ANY($11::text[]) THEN EXCLUDED.notify_deals       ELSE p.notify_deals       END,
  deal_threshold_pct = CASE WHEN 'dealThresholdPct' = ANY($11::text[]) THEN EXCLUDED.deal_threshold_pct ELSE p.deal_threshold_pct END,
  updated_at         = now()
RETURNING ${PREFERENCE_COLUMNS}`;

/** The fields a patch really carries (a key whose value is `undefined` is not sent), in model order. */
export function sentFields(patch: PreferencesPatch): PreferenceField[] {
  return PREFERENCE_FIELDS.filter((field) => patch[field] !== undefined);
}

/** The parameters of UPSERT_PREFERENCES_SQL for a validated patch (pure, exported for the tests). */
export function upsertParameters(userId: string, patch: PreferencesPatch): unknown[] {
  const full: UserPreferences = { ...defaultPreferences(), ...Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)) };
  return [
    userId,
    full.includedChains,
    full.excludedChains,
    full.maxStores,
    full.travelCostPerKm,
    full.travelMode,
    full.home ? full.home.lat : null,
    full.home ? full.home.lng : null,
    full.notifyDeals,
    full.dealThresholdPct,
    sentFields(patch),
  ];
}

/**
 * Merges a **validated** patch into the stored preferences (or the defaults) and returns the full
 * result, as stored. `home: null` clears the location; a field that is not sent keeps its value.
 */
export async function savePreferences(db: Queryable, userId: string, patch: PreferencesPatch): Promise<UserPreferences> {
  const { rows } = await db.query<PreferencesRow>(UPSERT_PREFERENCES_SQL, upsertParameters(userId, patch));
  return toPreferences(rows[0]);
}

/** Longest text sent to Postgres as a chain id; anything longer cannot be one. */
export const MAX_CHAIN_ID_LENGTH = 100;

/**
 * The ids that are not in `chains`, each once, in the order given (D-161). One query for all of
 * them. Ids that cannot be a chain id (longer than MAX_CHAIN_ID_LENGTH, or holding a control
 * character such as NUL, which Postgres refuses in text) are unknown without being sent.
 */
export async function unknownChainIds(db: Queryable, ids: readonly string[]): Promise<string[]> {
  const distinct = [...new Set(ids)];
  const candidates = distinct.filter((id) => id.length <= MAX_CHAIN_ID_LENGTH && !hasControlCharacters(id));
  let known = new Set<string>();
  if (candidates.length > 0) {
    const { rows } = await db.query<{ id: string }>('SELECT id FROM chains WHERE id = ANY($1::text[])', [candidates]);
    known = new Set(rows.map((row) => row.id));
  }
  return distinct.filter((id) => !known.has(id));
}
