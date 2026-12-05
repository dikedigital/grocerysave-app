import { MAX_TRAVEL_COST_PER_KM as SERVER_MAX_COST } from '../../../../server/src/services/preferences';
import { homeFromDraft, validateTrip, type TripDraft } from '../tripValidation';

/**
 * TECH_SPEC 7.3.2. The messages are written out here as the spec gives them (not imported), so a typo
 * in the module fails. Results are compared with toStrictEqual: `{ maxStores: undefined }` is not `{}`
 * ("a key only for each field that is wrong"), and toEqual would not tell them apart.
 */
const MAX_STORES = 'Enter a whole number from 1 to 8.';
const COST = 'Enter 0 or more.';
/** Not in 7.3.2: the product owner's limit, the server's largest storable cost (D-268). */
const COST_TOO_HIGH = 'Enter 99,999,999.99 or less.';
const LAT_MISSING = 'Enter a latitude, or clear both fields.';
const LNG_MISSING = 'Enter a longitude, or clear both fields.';
const LAT_RANGE = 'Latitude is a number from -90 to 90.';
const LNG_RANGE = 'Longitude is a number from -180 to 180.';

/** A valid draft with a home location; each test changes what it checks. */
const VALID: TripDraft = { maxStores: '3', travelCostPerKm: '0.35', lat: '40.7128', lng: '-74.006' };
const draft = (changes: Partial<TripDraft>): TripDraft => ({ ...VALID, ...changes });

describe('validateTrip: a valid draft', () => {
  it('returns {} (no keys at all) for a valid draft with a home location', () => {
    expect(validateTrip(VALID)).toStrictEqual({});
  });

  it('returns {} for a valid draft without a home location (both coordinates blank)', () => {
    expect(validateTrip(draft({ lat: '', lng: '' }))).toStrictEqual({});
  });
});

describe('validateTrip: maxStores (a whole number from 1 to 8)', () => {
  it.each(['1', '8', '4', ' 4 ', '\t5\n', '8.0', '+3'])('%p is valid', (maxStores) => {
    expect(validateTrip(draft({ maxStores }))).toStrictEqual({});
  });

  it.each([
    ['', 'blank'],
    ['   ', 'only spaces (a blank is never read as 0)'],
    ['\t', 'only a tab'],
  ])('%p (%s) is wrong', (maxStores) => {
    expect(validateTrip(draft({ maxStores }))).toStrictEqual({ maxStores: MAX_STORES });
  });

  it.each([
    ['three', 'a word'],
    ['abc', 'letters'],
    ['1,5', 'a decimal comma'],
    ['3 stores', 'a number followed by text'],
    ['NaN', 'the text NaN'],
  ])('%p (%s) is wrong: not a number', (maxStores) => {
    expect(validateTrip(draft({ maxStores }))).toStrictEqual({ maxStores: MAX_STORES });
  });

  it.each([
    ['0', 'below the range'],
    ['9', 'above the range'],
    ['-1', 'negative'],
    ['2.5', 'not a whole number'],
    ['8.5', 'not a whole number, between 8 and 9'],
    ['0.999', 'rounds to 1 but is not 1'],
    ['Infinity', 'not finite'],
    ['100', 'far above the range'],
  ])('%p (%s) is wrong', (maxStores) => {
    expect(validateTrip(draft({ maxStores }))).toStrictEqual({ maxStores: MAX_STORES });
  });
});

describe('validateTrip: travelCostPerKm (a finite number, 0 or more)', () => {
  it.each(['0', '0.5', ' 0.35 ', '1000', '0.001', '-0'])('%p is valid', (travelCostPerKm) => {
    expect(validateTrip(draft({ travelCostPerKm }))).toStrictEqual({});
  });

  it.each([
    ['-0.1', 'negative (spec example)'],
    ['-1', 'negative'],
    ['-0.001', 'negative, however small'],
  ])('%p (%s) is wrong', (travelCostPerKm) => {
    expect(validateTrip(draft({ travelCostPerKm }))).toStrictEqual({ travelCostPerKm: COST });
  });

  it.each([
    ['', 'blank'],
    ['  ', 'only spaces: Number("  ") is 0, but a blank is never read as 0'],
    ['\t\n', 'only a tab and a newline (also 0 for Number)'],
  ])('%p (%s) is wrong', (travelCostPerKm) => {
    expect(validateTrip(draft({ travelCostPerKm }))).toStrictEqual({ travelCostPerKm: COST });
  });

  it.each(['99999999.99', ' 99999999.99 ', '99999999', '12345678.9'])('%p is valid: at most 99,999,999.99 (D-268)', (travelCostPerKm) => {
    expect(validateTrip(draft({ travelCostPerKm }))).toStrictEqual({});
  });

  it.each([
    ['99999999.991', 'above the limit by less than a cent (compared before rounding, like the server)'],
    ['100000000', 'a hundred million'],
    ['1e9', 'a billion'],
    ['1e308', 'the largest finite size'],
  ])('%p (%s) is too high: its own message (D-268)', (travelCostPerKm) => {
    expect(validateTrip(draft({ travelCostPerKm }))).toStrictEqual({ travelCostPerKm: COST_TOO_HIGH });
  });

  it("agrees with the server's limit: its maximum is valid, one cent more is too high", () => {
    expect(validateTrip(draft({ travelCostPerKm: String(SERVER_MAX_COST) }))).toStrictEqual({});
    expect(validateTrip(draft({ travelCostPerKm: String(SERVER_MAX_COST + 0.01) }))).toStrictEqual({
      travelCostPerKm: COST_TOO_HIGH,
    });
  });

  it('a negative cost keeps the spec message, whatever its size', () => {
    expect(validateTrip(draft({ travelCostPerKm: '-1e12' }))).toStrictEqual({ travelCostPerKm: COST });
  });

  it.each([
    ['cheap', 'a word'],
    ['$0.35', 'a currency sign'],
    ['0,35', 'a decimal comma'],
    ['Infinity', 'not finite'],
    ['1e309', 'too large for a double: Infinity'],
  ])('%p (%s) is wrong', (travelCostPerKm) => {
    expect(validateTrip(draft({ travelCostPerKm }))).toStrictEqual({ travelCostPerKm: COST });
  });
});

describe('validateTrip: the home location (optional, but latitude and longitude go together)', () => {
  it.each([
    ['', ''],
    ['   ', ''],
    ['', '\t'],
    [' ', '  '],
  ])('both blank (%p, %p): valid, no error for either', (lat, lng) => {
    expect(validateTrip(draft({ lat, lng }))).toStrictEqual({});
  });

  it('latitude alone: the longitude is asked for', () => {
    expect(validateTrip(draft({ lat: '12.5', lng: '' }))).toStrictEqual({ lng: LNG_MISSING });
  });

  it('latitude alone, with only spaces as longitude: the same', () => {
    expect(validateTrip(draft({ lat: '12.5', lng: '   ' }))).toStrictEqual({ lng: LNG_MISSING });
  });

  it('longitude alone: the latitude is asked for', () => {
    expect(validateTrip(draft({ lat: '', lng: '7' }))).toStrictEqual({ lat: LAT_MISSING });
  });

  it('longitude alone, with only spaces as latitude: the same', () => {
    expect(validateTrip(draft({ lat: '  ', lng: '7' }))).toStrictEqual({ lat: LAT_MISSING });
  });

  it('a wrong latitude alone: the range message for it and the missing message for the longitude', () => {
    expect(validateTrip(draft({ lat: '100', lng: '' }))).toStrictEqual({ lat: LAT_RANGE, lng: LNG_MISSING });
  });

  it('a wrong longitude alone: the range message for it and the missing message for the latitude', () => {
    expect(validateTrip(draft({ lat: '', lng: 'east' }))).toStrictEqual({ lat: LAT_MISSING, lng: LNG_RANGE });
  });

  it.each([
    ['90', 'the northern limit'],
    ['-90', 'the southern limit'],
    ['0', 'the equator'],
    [' 45.5 ', 'surrounded by spaces'],
    ['-0', 'negative zero'],
  ])('latitude %p (%s) is valid', (lat) => {
    expect(validateTrip(draft({ lat }))).toStrictEqual({});
  });

  it.each([
    ['180', 'the eastern limit'],
    ['-180', 'the western limit'],
    ['0', 'the prime meridian'],
    [' -74.006 ', 'surrounded by spaces'],
  ])('longitude %p (%s) is valid', (lng) => {
    expect(validateTrip(draft({ lng }))).toStrictEqual({});
  });

  it('0 is valid for both at once (the point 0, 0 is a real place)', () => {
    expect(validateTrip(draft({ lat: '0', lng: '0' }))).toStrictEqual({});
  });

  it.each([
    ['90.0001', 'just above the limit'],
    ['-90.0001', 'just below the limit'],
    ['91', 'above'],
    ['-91', 'below'],
    ['180', 'a longitude value used as a latitude'],
    ['north', 'not a number'],
    ['12,5', 'a decimal comma'],
    ['Infinity', 'not finite'],
  ])('latitude %p (%s) gives the range message', (lat) => {
    expect(validateTrip(draft({ lat }))).toStrictEqual({ lat: LAT_RANGE });
  });

  it.each([
    ['180.0001', 'just above the limit'],
    ['-180.0001', 'just below the limit'],
    ['181', 'above'],
    ['-181', 'below'],
    ['360', 'a full turn'],
    ['east', 'not a number'],
    ['-Infinity', 'not finite'],
  ])('longitude %p (%s) gives the range message', (lng) => {
    expect(validateTrip(draft({ lng }))).toStrictEqual({ lng: LNG_RANGE });
  });

  it('both coordinates wrong: both range messages', () => {
    expect(validateTrip(draft({ lat: '-95', lng: '200' }))).toStrictEqual({ lat: LAT_RANGE, lng: LNG_RANGE });
  });
});

describe('validateTrip: every field is checked, every problem reported', () => {
  it('the spec example gives all four errors', () => {
    expect(validateTrip({ maxStores: '0', travelCostPerKm: '-1', lat: '100', lng: '' })).toStrictEqual({
      maxStores: MAX_STORES,
      travelCostPerKm: COST,
      lat: LAT_RANGE,
      lng: LNG_MISSING,
    });
  });

  it('everything blank: max stores and cost are wrong, the home location is fine', () => {
    expect(validateTrip({ maxStores: '', travelCostPerKm: '', lat: '', lng: '' })).toStrictEqual({
      maxStores: MAX_STORES,
      travelCostPerKm: COST,
    });
  });

  it('a wrong field does not hide another: each combination reports exactly its own keys', () => {
    expect(validateTrip(draft({ maxStores: '9', lng: '181' }))).toStrictEqual({ maxStores: MAX_STORES, lng: LNG_RANGE });
    expect(validateTrip(draft({ travelCostPerKm: 'x', lat: '' }))).toStrictEqual({ travelCostPerKm: COST, lat: LAT_MISSING });
  });

  it('does not modify the draft (a frozen draft works)', () => {
    const frozen = Object.freeze({ maxStores: ' 9 ', travelCostPerKm: '-1', lat: ' 100 ', lng: '' });
    expect(() => validateTrip(frozen)).not.toThrow();
    expect(frozen).toStrictEqual({ maxStores: ' 9 ', travelCostPerKm: '-1', lat: ' 100 ', lng: '' });
  });

  it('returns a new object on every call (no shared result to mutate)', () => {
    const first = validateTrip(VALID);
    (first as Record<string, string>).maxStores = 'changed';
    expect(validateTrip(VALID)).toStrictEqual({});
  });
});

describe('homeFromDraft', () => {
  it.each([
    ['', ''],
    ['  ', ''],
    ['', '\t'],
    [' ', ' '],
  ])('both blank (%p, %p): null, no home location', (lat, lng) => {
    expect(homeFromDraft(draft({ lat, lng }))).toBeNull();
  });

  it('only both blank means "no home": with one coordinate typed the result is not null', () => {
    // Such a draft fails validateTrip and the page never saves it; 7.3.2 still defines it ("otherwise").
    expect(homeFromDraft(draft({ lat: '12.5', lng: '' }))?.lat).toBe(12.5);
    expect(homeFromDraft(draft({ lat: ' ', lng: '7' }))?.lng).toBe(7);
  });

  it('spec example: " 12.5 " and " 7 " give { lat: 12.5, lng: 7 }', () => {
    expect(homeFromDraft(draft({ lat: ' 12.5 ', lng: ' 7 ' }))).toStrictEqual({ lat: 12.5, lng: 7 });
  });

  it('zero coordinates are kept: { lat: 0, lng: 0 }, not null', () => {
    expect(homeFromDraft(draft({ lat: '0', lng: '0' }))).toStrictEqual({ lat: 0, lng: 0 });
  });

  it.each([
    ['90', '180', { lat: 90, lng: 180 }],
    ['-90', '-180', { lat: -90, lng: -180 }],
    ['40.7128', '-74.006', { lat: 40.7128, lng: -74.006 }],
  ])('(%p, %p) -> %p', (lat, lng, expected) => {
    expect(homeFromDraft(draft({ lat, lng }))).toStrictEqual(expected);
  });

  it('gets back exactly the numbers the settings page put in the form with String() (no precision lost)', () => {
    const home = { lat: 40 + 1 / 7, lng: -(74 + 1 / 3) }; // 17 significant digits each
    expect(homeFromDraft(draft({ lat: String(home.lat), lng: String(home.lng) }))).toStrictEqual(home);
  });

  it('looks only at lat and lng: invalid max stores and cost do not matter', () => {
    const result = homeFromDraft({ maxStores: 'many', travelCostPerKm: '-5', lat: '1.5', lng: '2.5' });
    expect(result).toStrictEqual({ lat: 1.5, lng: 2.5 });
    expect(homeFromDraft({ maxStores: 'many', travelCostPerKm: '-5', lat: '', lng: '' })).toBeNull();
  });

  it('returns numbers, not the typed text', () => {
    const home = homeFromDraft(draft({ lat: '12.5', lng: '7' }));
    expect(typeof home?.lat).toBe('number');
    expect(typeof home?.lng).toBe('number');
  });

  it('agrees with validateTrip: a valid draft without a home gives null, one with a home gives its numbers', () => {
    const withoutHome = draft({ lat: ' ', lng: '' });
    expect(validateTrip(withoutHome)).toStrictEqual({});
    expect(homeFromDraft(withoutHome)).toBeNull();
    expect(validateTrip(VALID)).toStrictEqual({});
    expect(homeFromDraft(VALID)).toStrictEqual({ lat: 40.7128, lng: -74.006 });
  });

  it('does not modify the draft', () => {
    const frozen = Object.freeze({ ...VALID, lat: ' 12.5 ' });
    expect(() => homeFromDraft(frozen)).not.toThrow();
    expect(frozen.lat).toBe(' 12.5 ');
  });
});
