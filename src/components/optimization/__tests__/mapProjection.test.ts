/**
 * createProjection, scaleBarKm and formatScale (TECH_SPEC 7.2.2), and the scale examples of RouteMap (7.2.4). The expected numbers are written out by hand or come from the
 * spec's worked examples; the real-coordinate example (Port Marlowe) was computed separately, outside
 * the code under test (MANUAL_TESTING M49). Never compare the function with a copy of its own formula.
 */
import type { LatLng } from '../../../models';
import { haversineKm } from '../../../utils/route';
import { PORT_MARLOWE_STORES } from '../../../../tests/fixtures/route';
import { createProjection, formatScale, scaleBarKm } from '../mapProjection';

/** The map of RouteMap (7.2.4): a 640 x 420 canvas with 56 free on every side, so a 528 x 308 box. */
const W = 640;
const H = 420;
const PAD = 56;
const K = 111.32;

const at = (lat: number, lng: number): LatLng => ({ lat, lng });

/** Projected coordinates agree to 1e-9 (the formulas are exact; only floating-point noise is allowed). */
function expectAt(actual: { x: number; y: number }, x: number, y: number) {
  expect(actual.x).toBeCloseTo(x, 9);
  expect(actual.y).toBeCloseTo(y, 9);
}

/** Longitude degrees that make `km` kilometres east-west at latitude `lat` (the spec's own factor). */
const lngDegreesFor = (km: number, lat: number) => km / (K * Math.cos((lat * Math.PI) / 180));

describe("createProjection: the spec's worked examples (640 x 420, padding 56)", () => {
  it('(0, 0) and (0, 1): the width limits, 528 / 111.32 px per km; the two points touch the left and right padding', () => {
    const { project, pixelsPerKm } = createProjection([at(0, 0), at(0, 1)], W, H, PAD);
    expect(pixelsPerKm).toBeCloseTo(528 / 111.32, 12);
    expect(pixelsPerKm).toBeCloseTo(4.7431, 4);
    expectAt(project(at(0, 0)), 56, 210);
    expectAt(project(at(0, 1)), 584, 210);
  });

  it('(0, 0) and (1, 0): the height limits, 308 / 111.32 px per km; north on top', () => {
    const { project, pixelsPerKm } = createProjection([at(0, 0), at(1, 0)], W, H, PAD);
    expect(pixelsPerKm).toBeCloseTo(308 / 111.32, 12);
    expect(pixelsPerKm).toBeCloseTo(2.7668, 4);
    expectAt(project(at(1, 0)), 320, 56);
    expectAt(project(at(0, 0)), 320, 364);
  });

  it('(60, 10) and (60, 11): a degree of longitude is 55.66 km at 60 deg, so 528 / 55.66 px per km and 528 apart', () => {
    const { project, pixelsPerKm } = createProjection([at(60, 10), at(60, 11)], W, H, PAD);
    expect(pixelsPerKm).toBeCloseTo(528 / 55.66, 9);
    expect(pixelsPerKm).toBeCloseTo(9.4862, 4);
    const west = project(at(60, 10));
    const east = project(at(60, 11));
    expect(east.x - west.x).toBeCloseTo(528, 9);
    expectAt(west, 56, 210);
    expectAt(east, 584, 210);
  });

  it('one point: 308 / 0.4 = 770 px per km, and the point is the centre (320, 210)', () => {
    const { project, pixelsPerKm } = createProjection([at(29.2, -81.045)], W, H, PAD);
    expect(pixelsPerKm).toBe(770);
    expectAt(project(at(29.2, -81.045)), 320, 210);
  });

  it('(0, 0) and (0, 10 / 111.32): 10 km east-west gives 52.8 px per km (the height uses the 0.4 km minimum)', () => {
    const { pixelsPerKm } = createProjection([at(0, 0), at(0, 10 / 111.32)], W, H, PAD);
    expect(pixelsPerKm).toBeCloseTo(52.8, 9);
  });
});

describe('createProjection: north is up and east is right', () => {
  it('a larger latitude gives a smaller y; the longitude does not move y', () => {
    const { project } = createProjection([at(0, 0), at(1, 0)], W, H, PAD);
    expect(project(at(1, 0)).y).toBeCloseTo(56, 9); // north: top of the padded box
    expect(project(at(0.5, 0)).y).toBeCloseTo(210, 9); // halfway: the centre line
    expect(project(at(0, 0)).y).toBeCloseTo(364, 9); // south: bottom of the padded box
    expect(project(at(0.5, 0.3)).y).toBeCloseTo(210, 9);
  });

  it('a larger longitude gives a larger x; the latitude does not move x', () => {
    const { project } = createProjection([at(0, 0), at(0, 1)], W, H, PAD);
    expect(project(at(0, 0)).x).toBeCloseTo(56, 9);
    expect(project(at(0, 0.5)).x).toBeCloseTo(320, 9);
    expect(project(at(0, 1)).x).toBeCloseTo(584, 9);
    expect(project(at(0.3, 0.5)).x).toBeCloseTo(320, 9);
  });

  it('in the western and southern hemispheres too (negative coordinates): north up, east right', () => {
    // Near Cape Town: north is the less negative latitude; east the larger longitude.
    const south = createProjection([at(-34, 18.4), at(-33.9, 18.5)], W, H, PAD).project;
    expect(south(at(-33.9, 18.4)).y).toBeLessThan(south(at(-34, 18.4)).y);
    expect(south(at(-34, 18.5)).x).toBeGreaterThan(south(at(-34, 18.4)).x);
    // Port Marlowe: -81.0143 is east of -81.0921.
    const west = createProjection([at(29.2, -81.0921), at(29.25, -81.0143)], W, H, PAD).project;
    expect(west(at(29.2, -81.0143)).x).toBeGreaterThan(west(at(29.2, -81.0921)).x);
    expect(west(at(29.25, -81.05)).y).toBeLessThan(west(at(29.2, -81.05)).y);
  });

  it('the Port Marlowe stores: the northernmost (Harvest) is highest, the southernmost (Budget Basket) lowest', () => {
    const points = PORT_MARLOWE_STORES.map((store) => store.location);
    const { project } = createProjection(points, W, H, PAD);
    const byY = [...PORT_MARLOWE_STORES].sort((a, b) => project(a.location).y - project(b.location).y);
    const byLatDescending = [...PORT_MARLOWE_STORES].sort((a, b) => b.location.lat - a.location.lat);
    expect(byY.map((store) => store.id)).toEqual(byLatDescending.map((store) => store.id));
    expect(byY[0].id).toBe('store-harvest');
    expect(byY[byY.length - 1].id).toBe('store-budgetbasket');
  });
});

describe('createProjection: one kilometre is pixelsPerKm units on both axes (the longitude correction)', () => {
  // At each latitude, fit a few kilometres around a centre, then measure 1 km east and 1 km north of it.
  it.each([0, 29.201, 40, 60, -45])('at latitude %p: 1 km east is pixelsPerKm to the right, 1 km north is pixelsPerKm up', (lat) => {
    const lng = 10;
    const fit = [at(lat - 0.02, lng - 0.03), at(lat + 0.02, lng + 0.03)]; // centre (lat, lng)
    const { project, pixelsPerKm } = createProjection(fit, W, H, PAD);
    const origin = project(at(lat, lng));
    const east = project(at(lat, lng + lngDegreesFor(1, lat)));
    const north = project(at(lat + 1 / K, lng));
    expect(east.x - origin.x).toBeCloseTo(pixelsPerKm, 9);
    expect(east.y - origin.y).toBeCloseTo(0, 9);
    expect(origin.y - north.y).toBeCloseTo(pixelsPerKm, 9);
    expect(north.x - origin.x).toBeCloseTo(0, 9);
  });

  it('without the correction the east-west distance would be wrong: at 60 deg, one degree of longitude is half of one at the equator', () => {
    const equator = createProjection([at(0, 0), at(0, 1)], W, H, PAD);
    const sixty = createProjection([at(60, 0), at(60, 1)], W, H, PAD);
    // Both fill the 528 wide box, but 1 degree is 111.32 km at the equator and 55.66 km at 60 deg.
    expect(sixty.pixelsPerKm / equator.pixelsPerKm).toBeCloseTo(2, 9);
  });

  it('the factor is the cosine of the centre latitude, used for every point whatever its own latitude', () => {
    // Fit 0 to 60 deg north: centre latitude 30 deg, lngFactor = 111.32 * cos 30 deg = 96.4059...
    const { project, pixelsPerKm } = createProjection([at(0, 0), at(60, 1)], W, H, PAD);
    const lngFactor = 111.32 * Math.cos(Math.PI / 6);
    const dxAt0 = project(at(0, 1)).x - project(at(0, 0)).x;
    const dxAt60 = project(at(60, 1)).x - project(at(60, 0)).x;
    expect(dxAt0).toBeCloseTo(lngFactor * pixelsPerKm, 9);
    expect(dxAt60).toBeCloseTo(dxAt0, 9); // not cos 60 deg at the top and cos 0 deg at the bottom
  });

  it('the map distances of Port Marlowe agree with great-circle distances (haversineKm) to within 0.3 %', () => {
    // 111.32 km per degree against haversine's 6371 km radius (111.195 km per degree) is 0.11 % alone.
    // Without the correction, east-west distances would be about 14.6 % too long (1 / cos 29.2 deg).
    const points = PORT_MARLOWE_STORES.map((store) => store.location);
    const { project, pixelsPerKm } = createProjection(points, W, H, PAD);
    let pairs = 0;
    for (const a of points) {
      for (const b of points) {
        if (a === b) continue;
        const pa = project(a);
        const pb = project(b);
        const mapKm = Math.hypot(pb.x - pa.x, pb.y - pa.y) / pixelsPerKm;
        expect(Math.abs(mapKm / haversineKm(a, b) - 1)).toBeLessThan(0.003);
        pairs += 1;
      }
    }
    expect(pairs).toBe(56);
  });
});

describe('createProjection: centred in the box, padding kept free', () => {
  it('the limiting axis touches the padding on both sides; the other axis is centred with equal margins', () => {
    // Wide and flat: 1 degree east-west (111.32 km), 0.5 degree north-south (55.66 km), centred on the
    // equator (latitudes -0.25 to 0.25, so cos 0 = 1 exactly). 528 / 111.32 = 4.7431 < 308 / 55.66 = 5.5336:
    // the width limits.
    const points = [at(-0.25, 0), at(0.25, 0.2), at(-0.15, 1)];
    const { project, pixelsPerKm } = createProjection(points, W, H, PAD);
    expect(pixelsPerKm).toBeCloseTo(528 / 111.32, 12);
    const xs = points.map((p) => project(p).x);
    const ys = points.map((p) => project(p).y);
    expect(Math.min(...xs)).toBeCloseTo(56, 9);
    expect(Math.max(...xs)).toBeCloseTo(584, 9);
    // North-south: 55.66 km x 4.7431 = 264 units tall, so (308 - 264) / 2 = 22 spare above and below.
    expect(Math.min(...ys)).toBeCloseTo(56 + 22, 9);
    expect(Math.max(...ys)).toBeCloseTo(364 - 22, 9);
  });

  it('the centre is the midpoint of the extremes, not the mean of the points', () => {
    // Longitudes 0, 0.1, 0.2, 1: mean 0.325, midpoint 0.5. The midpoint goes to x = 320.
    const points = [at(0, 0), at(0, 0.1), at(0, 0.2), at(0, 1)];
    const { project } = createProjection(points, W, H, PAD);
    expect(project(at(0, 0.5)).x).toBeCloseTo(320, 9);
    expect(project(at(0, 0)).x).toBeCloseTo(56, 9);
    expect(project(at(0, 1)).x).toBeCloseTo(584, 9);
    expect(project(at(0, 0.1)).x).toBeCloseTo(56 + 52.8, 9); // a tenth of 528
  });

  it('every fitted point stays inside the padded box (Port Marlowe, home and all 8 stores)', () => {
    const points = [at(29.2, -81.045), ...PORT_MARLOWE_STORES.map((store) => store.location)];
    const { project } = createProjection(points, W, H, PAD);
    for (const point of points) {
      const { x, y } = project(point);
      expect(x).toBeGreaterThanOrEqual(56 - 1e-9);
      expect(x).toBeLessThanOrEqual(584 + 1e-9);
      expect(y).toBeGreaterThanOrEqual(56 - 1e-9);
      expect(y).toBeLessThanOrEqual(364 + 1e-9);
    }
  });

  it('a point that was not fitted may fall outside the box', () => {
    const { project } = createProjection([at(0, 0), at(0, 1)], W, H, PAD);
    expectAt(project(at(0, 2)), 1112, 210);
    expectAt(project(at(0, -1)), -472, 210);
  });

  it('uses the width, height and padding it is given (300 x 500, padding 20)', () => {
    // Box 260 x 460. Points 1 degree apart north-south at the equator: 460 / 111.32 px per km (height limits).
    const { project, pixelsPerKm } = createProjection([at(0, 0), at(1, 0)], 300, 500, 20);
    expect(pixelsPerKm).toBeCloseTo(460 / 111.32, 12);
    expectAt(project(at(1, 0)), 150, 20);
    expectAt(project(at(0, 0)), 150, 480);
  });

  it('padding 0: the extremes touch the edges of the canvas', () => {
    const { project } = createProjection([at(0, 0), at(0, 1)], 640, 420, 0);
    expectAt(project(at(0, 0)), 0, 210);
    expectAt(project(at(0, 1)), 640, 210);
  });
});

describe('createProjection: a single point and identical points do not divide by zero', () => {
  it('a single point: finite scale (770), at the centre', () => {
    const { project, pixelsPerKm } = createProjection([at(40, -74)], W, H, PAD);
    expect(Number.isFinite(pixelsPerKm)).toBe(true);
    expect(pixelsPerKm).toBe(770);
    expectAt(project(at(40, -74)), 320, 210);
  });

  it('the same point three times: the same as one point', () => {
    const { project, pixelsPerKm } = createProjection([at(40, -74), at(40, -74), at(40, -74)], W, H, PAD);
    expect(pixelsPerKm).toBe(770);
    expectAt(project(at(40, -74)), 320, 210);
  });

  it('home and a store at the same place (Port Marlowe): finite, centred, and a point 100 m north is 77 units up', () => {
    const home = PORT_MARLOWE_STORES[0].location;
    const { project, pixelsPerKm } = createProjection([home, { ...home }], W, H, PAD);
    expect(pixelsPerKm).toBe(770);
    expectAt(project(home), 320, 210);
    const north = project(at(home.lat + 0.1 / K, home.lng));
    expect(north.x).toBeCloseTo(320, 9);
    expect(north.y).toBeCloseTo(210 - 77, 9);
  });

  it('a single point at a pole (the longitude factor is almost 0): still finite, still centred', () => {
    const { project, pixelsPerKm } = createProjection([at(90, 0)], W, H, PAD);
    expect(pixelsPerKm).toBe(770);
    const p = project(at(90, 0));
    expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
    expectAt(p, 320, 210);
  });
});

describe('createProjection: the 0.4 km minimum span, on each axis separately', () => {
  it('points 100 m apart east-west: both axes use 0.4 km, so 770 px per km (not 5280 from 0.1 km)', () => {
    const { project, pixelsPerKm } = createProjection([at(0, 0), at(0, 0.1 / K)], W, H, PAD);
    expect(pixelsPerKm).toBe(770); // min(528 / 0.4 = 1320, 308 / 0.4 = 770)
    // The two points sit 77 units apart, centred: 320 -/+ 38.5.
    expectAt(project(at(0, 0)), 281.5, 210);
    expectAt(project(at(0, 0.1 / K)), 358.5, 210);
  });

  it('north-south 0.39 km is raised to 0.4 km (770); 0.41 km is used as it is (308 / 0.41)', () => {
    expect(createProjection([at(0, 0), at(0.39 / K, 0)], W, H, PAD).pixelsPerKm).toBe(770);
    expect(createProjection([at(0, 0), at(0.41 / K, 0)], W, H, PAD).pixelsPerKm).toBeCloseTo(308 / 0.41, 9);
  });

  it('the minimum replaces a shorter span, it is not added: 10 km east-west is 528 / 10 = 52.8, not 528 / 10.4', () => {
    expect(createProjection([at(0, 0), at(0, 10 / K)], W, H, PAD).pixelsPerKm).toBeCloseTo(52.8, 9);
  });

  it('the minimum is in kilometres, not degrees: 0.004 deg of latitude (0.445 km) is not raised', () => {
    expect(createProjection([at(0, 0), at(0.004, 0)], W, H, PAD).pixelsPerKm).toBeCloseTo(308 / (0.004 * K), 9);
  });

  it('the east-west minimum applies on its own: on a tall canvas, points 1 km apart due north give 200 / 0.4', () => {
    // 200 x 1000, no padding. North-south 1 km: 1000 / 1 = 1000. East-west 0 km, raised to 0.4: 200 / 0.4 = 500.
    // Without the east-west minimum the scale would be min(Infinity, 1000) = 1000.
    const { project, pixelsPerKm } = createProjection([at(0, 0), at(1 / K, 0)], 200, 1000, 0);
    expect(pixelsPerKm).toBeCloseTo(500, 9);
    expectAt(project(at(0, 0)), 100, 750); // 500 - 0.5 km x 500
    expectAt(project(at(1 / K, 0)), 100, 250);
  });

  it('the north-south minimum applies on its own: points 0.5 km apart due east give 308 / 0.4 = 770, not 528 / 0.5 = 1056', () => {
    // East-west 0.5 km: 528 / 0.5 = 1056. North-south 0 km, raised to 0.4: 308 / 0.4 = 770, the smaller.
    // Without the north-south minimum the scale would be min(1056, Infinity) = 1056.
    const { project, pixelsPerKm } = createProjection([at(0, 0), at(0, 0.5 / K)], W, H, PAD);
    expect(pixelsPerKm).toBe(770);
    expectAt(project(at(0, 0)), 320 - 192.5, 210); // 0.25 km x 770 either side of the centre
    expectAt(project(at(0, 0.5 / K)), 320 + 192.5, 210);
  });
});

describe('createProjection: a worked example with real coordinates (the demo user in Port Marlowe)', () => {
  // The demo user's home (server/src/db/seed.ts, DEMO_HOME) and the 8 stores of data/stores.csv: what the
  // plan page's map fits for the demo user, who keeps all 8 stores. Expected values computed separately.
  const HOME = at(29.2, -81.045);
  const points = [HOME, ...PORT_MARLOWE_STORES.map((store) => store.location)];

  it('extremes 29.1602 to 29.2418 N and -81.0921 to -81.0143 E: 9.0837 km by 7.5600 km, the height limits at 33.9068 px per km', () => {
    // centre (29.201, -81.0532); lngFactor = 111.32 x cos 29.201 deg = 97.17274 km per degree of longitude
    // spanX = 0.0778 x 97.17274 = 7.56004 km -> 528 / 7.56004 = 69.84 px per km
    // spanY = 0.0816 x 111.32 = 9.08371 km -> 308 / 9.08371 = 33.9068 px per km (the smaller: height limits)
    const { pixelsPerKm } = createProjection(points, W, H, PAD);
    expect(pixelsPerKm).toBeCloseTo(33.90684336975828, 9);
  });

  it.each([
    ['Home', 29.2, -81.045, 347.01753055326293, 213.7745098039261],
    ['FreshMart Beacon Street', 29.2105, -81.0312, 392.48605758192383, 174.14215686274895],
    ['ValuGrocer Westgate', 29.1873, -81.0921, 191.8314709120005, 261.7107843137246],
    ['GreenLeaf Market Old Town', 29.2251, -81.0228, 420.1625522949973, 119.03431372548951],
    ['Harvest Foods Lakeside', 29.2418, -81.0764, 243.5601574590724, 56],
    ['City Pantry Downtown', 29.2012, -81.0189, 433.01235341179483, 209.24509803921745],
    ['Budget Basket Southside', 29.1602, -81.0497, 331.53187279712955, 364],
    ['Corner Co-op Mill Lane', 29.2156, -81.0583, 303.1964139241987, 154.89215686275398],
    ['Sunrise Market Harbor View', 29.1798, -81.0143, 448.1685290879995, 290.0196078431369],
  ])('%s (%p, %p) -> (%p, %p)', (_name, lat, lng, x, y) => {
    const { project } = createProjection(points, W, H, PAD);
    expectAt(project(at(lat, lng)), x, y);
  });

  it('north-south fills the box (Harvest at 56, Budget Basket at 364); east-west is centred (128.17 either side of 320)', () => {
    const { project } = createProjection(points, W, H, PAD);
    const xs = points.map((p) => project(p).x);
    const ys = points.map((p) => project(p).y);
    expect(Math.min(...ys)).toBeCloseTo(56, 9);
    expect(Math.max(...ys)).toBeCloseTo(364, 9);
    expect(320 - Math.min(...xs)).toBeCloseTo(Math.max(...xs) - 320, 9); // ValuGrocer and Sunrise
    expect(320 - Math.min(...xs)).toBeCloseTo(128.1685290879995, 9);
  });
});

/** The 13 scale-bar steps of 7.2.2, written out here rather than imported. */
const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

describe("scaleBarKm: the spec's examples (maxPixels 140)", () => {
  it.each([
    [92, 1], // 1 km = 92 px fits, 2 km = 184 px does not
    [70, 2], // 2 km = exactly 140 px: equal counts as fitting
    [70.5, 1], // 2 km = 141 px: one pixel too many
    [237, 0.5],
    [528, 0.2],
    [770, 0.1],
    [100000, 0.1], // nothing fits: the smallest step
    [50, 2],
    [27, 5],
    [8, 10],
    [6, 20],
    [2.5, 50],
    [1.3834, 100],
    [0.6, 200],
    [0.25, 500],
    [0.0001, 1000], // everything fits: the largest step, never beyond it
  ])('%p px per km -> %p km', (pixelsPerKm, km) => {
    expect(scaleBarKm(pixelsPerKm, 140)).toBe(km);
  });

  it('uses the maxPixels it is given: 10 px per km gives 2 km within 30 px and 20 km within 300 px', () => {
    expect(scaleBarKm(10, 30)).toBe(2);
    expect(scaleBarKm(10, 300)).toBe(20);
  });
});

describe('scaleBarKm: exact boundaries', () => {
  // For each step, a scale at which that step is exactly 140 px long.
  it.each(STEPS.map((step, index) => [step, 140 / step, index === 0 ? 0.1 : STEPS[index - 1]]))(
    'step %p km at %p px per km: fits exactly in 140 px; with 139 px the step below (%p) is chosen',
    (step, pixelsPerKm, below) => {
      expect(scaleBarKm(pixelsPerKm, 140)).toBe(step); // exactly 140 px: fits
      expect(scaleBarKm(pixelsPerKm, 141)).toBe(step); // one pixel more: still this step (the next is 2x or more)
      expect(scaleBarKm(pixelsPerKm, 139)).toBe(below); // one pixel less: does not fit any more
    }
  );

  it('one pixel less than the smallest step: nothing fits, so the smallest step, 0.1, all the same', () => {
    // 0.1 km at 1400 px per km is 140 px; the limit 139 leaves no step that fits.
    expect(scaleBarKm(1400, 139)).toBe(0.1);
    expect(scaleBarKm(1400, 140)).toBe(0.1);
  });

  it('an exact fit counts even when floating point overshoots it (D-249): 50 km at 0.28 px per km in 14 px', () => {
    // In JavaScript 50 * 0.28 is 14.000000000000002 and 500 * 0.028 is 14.000000000000002: both are exact fits.
    expect(50 * 0.28).toBeGreaterThan(14);
    expect(scaleBarKm(0.28, 14)).toBe(50);
    expect(scaleBarKm(0.14, 7)).toBe(50);
    expect(scaleBarKm(0.035, 7)).toBe(200);
  });

  it('the tolerance absorbs rounding only: 50 km at 0.2800001 px per km (14.000005 px) does not fit in 14', () => {
    expect(scaleBarKm(0.2800001, 14)).toBe(20);
    expect(scaleBarKm(70.0000001, 140)).toBe(1); // 2 km would be 140.0000002 px
  });
});

describe('scaleBarKm: nothing fits, and always one of the 13 steps', () => {
  it.each([
    [770, 50], // 0.1 km = 77 px > 50
    [100000, 140],
    [1, 0], // no room at all
    [1, -10],
    [Infinity, 140],
    [NaN, 140],
  ])('%p px per km in %p px: the smallest step, 0.1', (pixelsPerKm, maxPixels) => {
    expect(scaleBarKm(pixelsPerKm, maxPixels)).toBe(0.1);
  });

  it('the largest step that fits, not the first one: 1 px per km in 140 px gives 100 km (0.1 to 100 all fit)', () => {
    expect(scaleBarKm(1, 140)).toBe(100);
  });

  it('over 2,000 scales from 0.00001 to 1,000,000 px per km and three widths: a step, that fits, and the next one does not', () => {
    let checked = 0;
    for (const maxPixels of [30, 140, 300]) {
      for (let i = 0; i <= 700; i += 1) {
        const pixelsPerKm = 10 ** (-5 + (11 * i) / 700);
        const km = scaleBarKm(pixelsPerKm, maxPixels);
        expect(STEPS).toContain(km);
        const index = STEPS.indexOf(km);
        const fits = km * pixelsPerKm <= maxPixels * (1 + 1e-9);
        if (fits) {
          if (index < STEPS.length - 1) expect(STEPS[index + 1] * pixelsPerKm).toBeGreaterThan(maxPixels);
        } else {
          expect(km).toBe(0.1); // only when nothing fits
        }
        checked += 1;
      }
    }
    expect(checked).toBe(2103);
  });
});

describe('formatScale', () => {
  it.each([
    [0.1, '100 m'],
    [0.2, '200 m'],
    [0.5, '500 m'],
    [1, '1 km'],
    [2, '2 km'],
    [5, '5 km'],
    [10, '10 km'],
    [20, '20 km'],
    [50, '50 km'],
    [100, '100 km'],
    [200, '200 km'],
    [500, '500 km'],
    [1000, '1000 km'],
  ])('the step %p is %p', (km, text) => {
    expect(formatScale(km)).toBe(text);
  });

  it.each([
    [0.1234, '123 m'], // whole metres: 123.4 rounds down
    [0.6789, '679 m'], // 678.9 rounds up
    [0.0015, '2 m'], // Math.round: half up
    [0.999, '999 m'],
    [2.5, '2.5 km'], // from 1 km: as JavaScript prints it
    [1.25, '1.25 km'],
    [1.23456, '1.23456 km'], // no rounding
    [1234.5, '1234.5 km'], // no thousands separator
  ])('%p is %p', (km, text) => {
    expect(formatScale(km)).toBe(text);
  });

  it('1 km exactly is "1 km", not "1000 m"; just under 1 km is metres (0.9996 rounds to "1000 m", as the rule says)', () => {
    expect(formatScale(1)).toBe('1 km');
    expect(formatScale(0.9996)).toBe('1000 m'); // unreachable from scaleBarKm, which returns steps only
  });

  it('a number, one space, the unit: nothing else', () => {
    for (const km of [...STEPS, 0.1234, 2.5]) expect(formatScale(km)).toMatch(/^\d+(\.\d+)? (m|km)$/);
  });
});

describe('the scale bar of RouteMap (7.2.4): createProjection, scaleBarKm(pixelsPerKm, 140) and formatScale together', () => {
  // The spec's four examples, then the demo user's map. The bar is step x pixelsPerKm long, at most 140.
  const scaleOf = (points: LatLng[]) => {
    const { pixelsPerKm } = createProjection(points, W, H, PAD);
    const km = scaleBarKm(pixelsPerKm, 140);
    return { pixelsPerKm, label: formatScale(km), barLength: km * pixelsPerKm };
  };

  it('home (40, -74), stops (40.01, -74.01) and (40.02, -73.98), another store (39.99, -73.97): 92.2 px per km, "1 km"', () => {
    const scale = scaleOf([at(40, -74), at(40.01, -74.01), at(40.02, -73.98), at(39.99, -73.97)]);
    expect(scale.pixelsPerKm).toBeCloseTo(92.2, 1); // 308 / (0.03 x 111.32): the height limits
    expect(scale.label).toBe('1 km');
    expect(scale.barLength).toBeCloseTo(92.2266, 4);
  });

  it('home with one stop at (40.0005, -74.0005): 770 px per km, "100 m" (a 77 unit bar)', () => {
    const scale = scaleOf([at(40, -74), at(40.0005, -74.0005)]);
    expect(scale.pixelsPerKm).toBe(770);
    expect(scale.label).toBe('100 m');
    expect(scale.barLength).toBeCloseTo(77, 9);
  });

  it('one stop 2.2 km east of home at latitude 40: 237 px per km, "500 m"', () => {
    const scale = scaleOf([at(40, -74), at(40, -74 + 0.02 / Math.cos((40 * Math.PI) / 180))]);
    expect(scale.pixelsPerKm).toBeCloseTo(237.15, 2); // 528 / 2.2264 km
    expect(scale.label).toBe('500 m');
  });

  it('one stop at (42, -70): 1.38 px per km, "100 km"', () => {
    const scale = scaleOf([at(40, -74), at(42, -70)]);
    expect(scale.pixelsPerKm).toBeCloseTo(1.3834, 4);
    expect(scale.label).toBe('100 km');
  });

  it('the demo user in Port Marlowe (home and 8 stores): 33.9 px per km, "2 km", a 67.8 unit bar (5 km would be 169.5)', () => {
    const scale = scaleOf([at(29.2, -81.045), ...PORT_MARLOWE_STORES.map((store) => store.location)]);
    expect(scale.label).toBe('2 km');
    expect(scale.barLength).toBeCloseTo(67.8137, 4);
    expect(5 * scale.pixelsPerKm).toBeGreaterThan(140);
  });
});
