/**
 * Validation of the trip settings form (TECH_SPEC 7.3.2). The draft is what the user typed; nothing
 * here is sent anywhere. The server checks the same rules again (D-160, D-161).
 */
import type { LatLng } from '../../models';

/** What the user typed in the trip form, before it is validated. */
export interface TripDraft {
  maxStores: string;
  travelCostPerKm: string;
  lat: string;
  lng: string;
}

export interface TripErrors {
  maxStores?: string;
  travelCostPerKm?: string;
  lat?: string;
  lng?: string;
}

const MIN_STORES = 1;
const MAX_STORES = 8;
/**
 * The largest travel cost the server stores (`numeric(10,2)`; `MAX_TRAVEL_COST_PER_KM` in
 * server/src/services/preferences.ts, D-160). Not in 7.3.2: added by the product owner (D-268) so that the
 * form never accepts a cost the server refuses. A test checks the limit against the server's constant.
 */
const MAX_TRAVEL_COST_PER_KM = 99_999_999.99;

/** The exact messages of 7.3.2. */
const TRIP_MESSAGES = {
  maxStores: 'Enter a whole number from 1 to 8.',
  travelCostPerKm: 'Enter 0 or more.',
  travelCostTooHigh: 'Enter 99,999,999.99 or less.',
  latMissing: 'Enter a latitude, or clear both fields.',
  lngMissing: 'Enter a longitude, or clear both fields.',
  latRange: 'Latitude is a number from -90 to 90.',
  lngRange: 'Longitude is a number from -180 to 180.',
} as const;

const isBlank = (text: string) => text.trim() === '';

/** A blank field is NaN, never 0; otherwise `Number(text)`, which ignores surrounding spaces. */
function toNumber(text: string): number {
  return isBlank(text) ? Number.NaN : Number(text);
}

/** Within [min, max], limits included. NaN fails every comparison and the infinities are out of range. */
const inRange = (value: number, min: number, max: number) => value >= min && value <= max;

/** One key per wrong field, with its message; `{}` when the draft is valid. Every field is checked. */
export function validateTrip(draft: TripDraft): TripErrors {
  const errors: TripErrors = {};

  const maxStores = toNumber(draft.maxStores);
  if (!(Number.isInteger(maxStores) && maxStores >= MIN_STORES && maxStores <= MAX_STORES)) {
    errors.maxStores = TRIP_MESSAGES.maxStores;
  }

  const cost = toNumber(draft.travelCostPerKm);
  if (!(Number.isFinite(cost) && cost >= 0)) errors.travelCostPerKm = TRIP_MESSAGES.travelCostPerKm;
  // Compared before any rounding, like the server (D-160): 99999999.991 is too high.
  else if (cost > MAX_TRAVEL_COST_PER_KM) errors.travelCostPerKm = TRIP_MESSAGES.travelCostTooHigh;

  // The home location is optional, but latitude and longitude go together.
  if (!isBlank(draft.lat) || !isBlank(draft.lng)) {
    if (isBlank(draft.lat)) errors.lat = TRIP_MESSAGES.latMissing;
    else if (!inRange(toNumber(draft.lat), -90, 90)) errors.lat = TRIP_MESSAGES.latRange;

    if (isBlank(draft.lng)) errors.lng = TRIP_MESSAGES.lngMissing;
    else if (!inRange(toNumber(draft.lng), -180, 180)) errors.lng = TRIP_MESSAGES.lngRange;
  }

  return errors;
}

/**
 * The home location typed in the draft; null when both fields are blank. Call only on a draft that
 * passed `validateTrip`. Looks only at `lat` and `lng`.
 */
export function homeFromDraft(draft: TripDraft): LatLng | null {
  if (isBlank(draft.lat) && isBlank(draft.lng)) return null;
  return { lat: Number(draft.lat), lng: Number(draft.lng) };
}
