import type { LatLng } from '../../models';

export interface ProjectedPoint {
  x: number;
  y: number;
}

export interface MapProjection {
  project: (point: LatLng) => ProjectedPoint;
  /** Pixels (in viewBox units) per kilometre. */
  pixelsPerKm: number;
}

/** Kilometres per degree of latitude (and of longitude at the equator), TECH_SPEC 7.2.2. */
const KM_PER_DEGREE = 111.32;

/** Smallest span fitted on each axis, in km, so that one point or points very close together do not zoom to infinity. */
const MIN_SPAN_KM = 0.4;

/**
 * Equirectangular projection fitted to `points` (TECH_SPEC 7.2.2): longitude is shrunk by the cosine of
 * the centre latitude so that distances look right, north is up, and the points are centred inside a
 * width x height box with `padding` kept free on every side. At least one point is needed (an empty list
 * gives NaN coordinates). Points outside the fitted ones may project outside the padded box.
 */
export function createProjection(
  points: LatLng[],
  width: number,
  height: number,
  padding: number
): MapProjection {
  // 1. The extremes; the centre is their midpoint, not the mean of the points.
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const point of points) {
    minLat = Math.min(minLat, point.lat);
    maxLat = Math.max(maxLat, point.lat);
    minLng = Math.min(minLng, point.lng);
    maxLng = Math.max(maxLng, point.lng);
  }
  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;

  // 2. Kilometres per degree of longitude, at the centre latitude, for every point.
  const lngFactor = KM_PER_DEGREE * Math.cos((centerLat * Math.PI) / 180);

  // 3. Spans in km, each at least MIN_SPAN_KM (a single point has spans of 0).
  const spanX = Math.max((maxLng - minLng) * lngFactor, MIN_SPAN_KM);
  const spanY = Math.max((maxLat - minLat) * KM_PER_DEGREE, MIN_SPAN_KM);

  // 4. One scale for both axes: the limiting axis fills the padded box, the other is centred.
  const pixelsPerKm = Math.min((width - 2 * padding) / spanX, (height - 2 * padding) / spanY);

  // 5. North up (y grows southwards), east right; the centre of the extremes is the centre of the canvas.
  return {
    pixelsPerKm,
    project: (point: LatLng): ProjectedPoint => ({
      x: width / 2 + (point.lng - centerLng) * lngFactor * pixelsPerKm,
      y: height / 2 - (point.lat - centerLat) * KM_PER_DEGREE * pixelsPerKm,
    }),
  };
}

/** Scale-bar lengths in km, shortest first (TECH_SPEC 7.2.2). */
const SCALE_STEPS_KM = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000] as const;

/**
 * Relative slack when comparing a step's pixel length with `maxPixels`, so that a step that fits exactly
 * still fits after floating-point rounding (50 x 0.28 is 14.000000000000002, not 14). Rounding noise of one
 * multiplication is below 2.3e-16; 1e-12 is far above that and far below any visible length (D-249).
 */
const FIT_TOLERANCE = 1e-12;

/**
 * A round scale-bar length (km): the largest step whose length `step * pixelsPerKm` is at most
 * `maxPixels` (equal counts as fitting); the smallest step, 0.1, when none fits.
 */
export function scaleBarKm(pixelsPerKm: number, maxPixels: number): number {
  const limit = maxPixels + Math.abs(maxPixels) * FIT_TOLERANCE;
  let best: number = SCALE_STEPS_KM[0];
  for (const step of SCALE_STEPS_KM) {
    if (step * pixelsPerKm <= limit) best = step;
  }
  return best;
}

/** "100 m", "679 m" (whole metres under 1 km); "1 km", "2.5 km", "1000 km" (the number as JavaScript prints it). */
export function formatScale(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`;
}
