/**
 * RouteMap (TECH_SPEC 7.2.4): the offline SVG route map. jsdom has no layout, so the tests assert what the
 * spec defines as markup: the image's accessible name, the <title> of every marker, the <text> numbers and
 * labels, the vertices of the one <polyline> (against createProjection, itself tested in mapProjection.test.ts,
 * and against hand-computed values), the scale label and bar, the north arrow and the legend. The spec names
 * the SVG elements, so querying them by tag name is part of the contract here.
 */
import { render, screen, within } from '@testing-library/react';
import type { LatLng, RoutePlan, RouteStop, Store } from '../../../models';
import { planRoute } from '../../../utils/route';
import RouteMap from '../RouteMap';
import { labelWidth } from '../labels';
import { createProjection } from '../mapProjection';
import { DEMO_HOME, PORT_MARLOWE } from './planData';

const at = (lat: number, lng: number): LatLng => ({ lat, lng });

function store(id: string, name: string, location: LatLng): Store {
  return { id, chainId: id, chainName: 'Chain', name, address: '1 Main St', city: 'Springfield', location };
}

/** A route through `stops` in the order given (the map draws what it is given; no routing here). */
function routeThrough(origin: LatLng, stops: Store[], roundTrip = true): RoutePlan {
  const routeStops: RouteStop[] = stops.map((s) => ({ storeId: s.id, name: s.name, location: s.location, legDistanceKm: 1, legDurationMin: 2 }));
  return { mode: 'driving', origin, stops: routeStops, roundTrip, returnDistanceKm: roundTrip ? 1 : 0, totalDistanceKm: 3, totalDurationMin: 6 };
}

function renderMap(route: RoutePlan, stores: Store[]) {
  return render(<RouteMap route={route} stores={stores} />);
}

const map = () => screen.getByRole('img');
const titles = () => Array.from(map().querySelectorAll('title')).map((t) => t.textContent);
const texts = () => Array.from(map().querySelectorAll('text')).map((t) => t.textContent ?? '');
const numberTexts = () => texts().filter((t) => /^\d+$/.test(t));
const scaleTexts = () => texts().filter((t) => /^\d+(\.\d+)? k?m$/.test(t));
const labelText = (content: string) => Array.from(map().querySelectorAll('text')).find((t) => t.textContent === content);
/** The name labels: the texts placed beside a marker (text-anchor start or end). */
const nameLabels = () =>
  Array.from(map().querySelectorAll('text')).filter((t) => ['start', 'end'].includes(t.getAttribute('text-anchor') ?? ''));

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const overlapping = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Every name label's box (by labelWidth, or its squeezed textLength) is inside the canvas, overlaps no other
 * label and no marker (the home square, 18 units; stop discs, radius 11; other stores, radius 5).
 */
function expectLabelsClear(route: RoutePlan, stores: Store[]) {
  const { project } = expectedProjection(route, stores);
  const stopIds = new Set(route.stops.map((s) => s.storeId));
  const markers: Box[] = [
    { at: project(route.origin), half: 9 },
    ...route.stops.map((s) => ({ at: project(s.location), half: 11 })),
    ...stores.filter((s) => !stopIds.has(s.id)).map((s) => ({ at: project(s.location), half: 5 })),
  ].map(({ at: p, half }) => ({ left: p.x - half, right: p.x + half, top: p.y - half, bottom: p.y + half }));
  const boxes = nameLabels().map((t) => {
    const x = Number(t.getAttribute('x'));
    const y = Number(t.getAttribute('y'));
    const size = Number(t.getAttribute('font-size'));
    const squeezed = t.getAttribute('textLength');
    const width = squeezed === null ? labelWidth(t.textContent ?? '', size) : Number(squeezed);
    const left = t.getAttribute('text-anchor') === 'end' ? x - width : x;
    return { text: t.textContent, left, right: left + width, top: y - size, bottom: y + 3 };
  });
  expect(boxes.length).toBeGreaterThanOrEqual(2);
  const problems: string[] = [];
  boxes.forEach((b, i) => {
    if (b.left < 0 || b.right > 640 || b.top < 0 || b.bottom > 420) problems.push(`${b.text} outside`);
    boxes.slice(i + 1).forEach((other) => overlapping(b, other) && problems.push(`${b.text} / ${other.text}`));
    markers.forEach((m, j) => overlapping(b, m) && problems.push(`${b.text} covers marker ${j}`));
  });
  expect(problems).toEqual([]);
}

// Stress data (D-257): eight stores in one building; a store 300 km north of the town; very wide names.
const MALL = Array.from({ length: 8 }, (_, i) => store(`s-mall-${i}`, `Mall Store ${String.fromCharCode(65 + i)}`, at(40.018, -74)));
const FAR_NORTH = store('s-far-north', 'Far North Wholesale', at(29.2 + 300 / 111.32, -81.05));
const WIDE = [
  store('s-w', 'W'.repeat(24), at(40, -74.05)),
  store('s-m', 'MMMMMMMMMM WWWWWWWWWW MMMMMMMMMM', at(40, -74)),
  store('s-cjk', '東京中央卸売市場スーパーマーケット本店食品館新館別館', at(40, -73.95)),
  store('s-emoji', '🍎🍐🍊🍋🍌🍉🍇🍓🫐🍈🍒🍑🥭🍍🥥🥝🍅🍆🥑🥦🥬🥒🌶🫑🌽', at(40.02, -74)),
];

/** The vertices of the route line, parsed from its points attribute. */
function vertices(): { x: number; y: number }[] {
  const lines = map().querySelectorAll('polyline');
  expect(lines).toHaveLength(1);
  const points = (lines[0].getAttribute('points') ?? '').trim();
  expect(points).toMatch(/^-?[\d.e+-]+,-?[\d.e+-]+( -?[\d.e+-]+,-?[\d.e+-]+)*$/); // "x,y x,y ..."
  return points.split(' ').map((pair) => {
    const [x, y] = pair.split(',').map(Number);
    return { x, y };
  });
}

/** The projection the spec prescribes: the origin, the stops, then the other stores, into 640 x 420 with 56 free. */
function expectedProjection(route: RoutePlan, stores: Store[]) {
  const stopIds = new Set(route.stops.map((s) => s.storeId));
  const others = stores.filter((s) => !stopIds.has(s.id));
  return createProjection([route.origin, ...route.stops.map((s) => s.location), ...others.map((s) => s.location)], 640, 420, 56);
}

// The spec's example (7.2.4): home (40, -74), stops (40.01, -74.01) and (40.02, -73.98), another store (39.99, -73.97).
const ALPHA = store('s-alpha', 'Alpha Market', at(40.01, -74.01));
const BETA = store('s-beta', 'Beta Foods', at(40.02, -73.98));
const GAMMA = store('s-gamma', 'Gamma Grocers', at(39.99, -73.97));
const SPEC_STORES = [ALPHA, BETA, GAMMA];
const SPEC_ROUTE = routeThrough(at(40, -74), [ALPHA, BETA]);

describe('RouteMap: the figure and the image', () => {
  it('a figure with exactly one svg (the only image) and a figcaption', () => {
    const { container } = renderMap(SPEC_ROUTE, SPEC_STORES);
    const figure = screen.getByRole('figure');
    expect(container.firstElementChild).toBe(figure);
    expect(figure.querySelectorAll('svg')).toHaveLength(1);
    expect(within(figure).getAllByRole('img')).toEqual([figure.querySelector('svg')]);
    expect(figure.querySelector('figcaption')).not.toBeNull();
  });

  it('the svg: viewBox "0 0 640 420" and role img', () => {
    renderMap(SPEC_ROUTE, SPEC_STORES);
    expect(map().tagName.toLowerCase()).toBe('svg');
    expect(map()).toHaveAttribute('viewBox', '0 0 640 420');
    expect(map()).toHaveAttribute('role', 'img');
  });

  it('round trip: "Route map: start at home, then 1. Alpha Market, 2. Beta Foods, and return home."', () => {
    renderMap(SPEC_ROUTE, SPEC_STORES);
    expect(map()).toHaveAccessibleName('Route map: start at home, then 1. Alpha Market, 2. Beta Foods, and return home.');
    expect(screen.getByRole('img', { name: 'Route map: start at home, then 1. Alpha Market, 2. Beta Foods, and return home.' })).toBe(map());
  });

  it('one way: "Route map: start at home, then 1. Alpha Market, 2. Beta Foods."', () => {
    renderMap(routeThrough(at(40, -74), [ALPHA, BETA], false), SPEC_STORES);
    expect(map()).toHaveAccessibleName('Route map: start at home, then 1. Alpha Market, 2. Beta Foods.');
  });

  it('the stops in the accessible name are the stop names, in visiting order', () => {
    renderMap(routeThrough(at(40, -74), [BETA, GAMMA, ALPHA]), SPEC_STORES);
    expect(map()).toHaveAccessibleName('Route map: start at home, then 1. Beta Foods, 2. Gamma Grocers, 3. Alpha Market, and return home.');
  });
});

describe("RouteMap: the spec's example, marker by marker", () => {
  beforeEach(() => renderMap(SPEC_ROUTE, SPEC_STORES));

  it('titles: the home, each stop, each other store, and nothing else', () => {
    expect([...titles()].sort()).toEqual(['Gamma Grocers (not on this route)', 'Home (start and end)', 'Stop 1: Alpha Market', 'Stop 2: Beta Foods']);
  });

  it('texts: Home, the numbers 1 and 2, the name labels, the scale label and N', () => {
    expect([...texts()].sort()).toEqual(['1', '1 km', '2', 'Alpha Market', 'Beta Foods', 'Gamma Grocers', 'Home', 'N'].sort());
  });

  it('the route line: home, stop 1, stop 2, home, at the projected positions (92.2266 px per km)', () => {
    const v = vertices();
    // Hand-computed (MANUAL_TESTING M53.2): the height limits, 308 / (0.03 x 111.32) = 92.2266 px per km.
    const expected = [
      [241.3585, 261.3333], // home (40, -74)
      [162.7171, 158.6667], // Alpha (40.01, -74.01)
      [398.6415, 56], // Beta (40.02, -73.98): the northernmost point touches the top padding
      [241.3585, 261.3333], // home again
    ];
    expect(v).toHaveLength(4);
    v.forEach((p, i) => {
      expect(p.x).toBeCloseTo(expected[i][0], 3);
      expect(p.y).toBeCloseTo(expected[i][1], 3);
    });
  });

  it('the vertices are exactly the projection of the origin, the stops and the other stores', () => {
    const { project } = expectedProjection(SPEC_ROUTE, SPEC_STORES);
    expect(vertices()).toEqual([project(at(40, -74)), project(ALPHA.location), project(BETA.location), project(at(40, -74))]);
  });
});

describe('RouteMap: markers and numbers', () => {
  it('exactly one "Home (start and end)" title and one "Home" text, also for a round trip', () => {
    renderMap(SPEC_ROUTE, SPEC_STORES);
    expect(titles().filter((t) => t === 'Home (start and end)')).toHaveLength(1);
    expect(texts().filter((t) => t === 'Home')).toHaveLength(1);
  });

  it('a store that is a stop is not drawn a second time as another store', () => {
    renderMap(SPEC_ROUTE, SPEC_STORES);
    expect(titles().filter((t) => t?.endsWith('(not on this route)'))).toEqual(['Gamma Grocers (not on this route)']);
    expect(texts().filter((t) => t === 'Alpha Market')).toHaveLength(1);
  });

  it('the other stores follow the order of the stores array', () => {
    const delta = store('s-delta', 'Delta Deli', at(40.005, -74.02));
    renderMap(routeThrough(at(40, -74), [BETA]), [GAMMA, ALPHA, delta, BETA]);
    expect(titles().filter((t) => t?.endsWith('(not on this route)'))).toEqual([
      'Gamma Grocers (not on this route)',
      'Alpha Market (not on this route)',
      'Delta Deli (not on this route)',
    ]);
  });

  it('with no other stores nothing extra is drawn', () => {
    renderMap(SPEC_ROUTE, [ALPHA, BETA]);
    expect([...titles()].sort()).toEqual(['Home (start and end)', 'Stop 1: Alpha Market', 'Stop 2: Beta Foods']);
  });

  it('each stop number is a text of its own holding only the number', () => {
    renderMap(SPEC_ROUTE, SPEC_STORES);
    expect(numberTexts()).toEqual(['1', '2']);
  });
});

describe('RouteMap: the route line', () => {
  it('exactly one polyline, also with other stores and arrows', () => {
    renderMap(SPEC_ROUTE, SPEC_STORES);
    expect(map().querySelectorAll('polyline')).toHaveLength(1);
  });

  it('one way: home, then the stops; it ends at the last stop', () => {
    const route = routeThrough(at(40, -74), [ALPHA, BETA], false);
    renderMap(route, SPEC_STORES);
    const { project } = expectedProjection(route, SPEC_STORES);
    expect(vertices()).toEqual([project(route.origin), project(ALPHA.location), project(BETA.location)]);
  });

  it('the other stores change the zoom and the centring: a far store moves every vertex', () => {
    const far = store('s-far', 'Far Farm Shop', at(40.2, -73.8));
    const { unmount } = renderMap(SPEC_ROUTE, SPEC_STORES);
    const near = vertices();
    unmount();
    renderMap(SPEC_ROUTE, [...SPEC_STORES, far]);
    const withFar = vertices();
    const { project } = expectedProjection(SPEC_ROUTE, [...SPEC_STORES, far]);
    expect(withFar).toEqual([project(at(40, -74)), project(ALPHA.location), project(BETA.location), project(at(40, -74))]);
    expect(withFar[0]).not.toEqual(near[0]);
    // Zoomed out: latitudes 39.99 to 40.2 are 23.38 km, so 308 / 23.38 = 13.17 px per km (the height limits);
    // 10 km = 131.7 px fits in 140, 20 km = 263 px does not.
    expect(scaleTexts()).toEqual(['10 km']);
  });

  it('the points attribute is "x,y" pairs separated by single spaces', () => {
    renderMap(SPEC_ROUTE, SPEC_STORES);
    const points = map().querySelector('polyline')?.getAttribute('points') ?? '';
    expect(points.split(' ')).toHaveLength(4);
    points.split(' ').forEach((pair) => expect(pair.split(',')).toHaveLength(2));
  });
});

describe('RouteMap: name labels', () => {
  it('a name longer than 24 characters is cut to 23 and "…"; the title keeps the full name', () => {
    const long = store('s-long', 'Sunrise Market Harbor View', at(40.01, -74.01)); // 26 characters
    const exactly24 = store('s-24', 'Twenty Four Chars Market', at(40.02, -73.98)); // 24 characters
    renderMap(routeThrough(at(40, -74), [long, exactly24]), [long, exactly24]);
    expect(texts()).toContain('Sunrise Market Harbor V\u2026');
    expect(texts()).toContain('Twenty Four Chars Market');
    expect(titles()).toContain('Stop 1: Sunrise Market Harbor View');
  });

  it('a name label never consists only of digits: a store called "7" is labelled in quotes; the number stays alone', () => {
    const seven = store('s-7', '7', at(40.01, -74.01));
    const other = store('s-42', '42', at(39.99, -73.97));
    renderMap(routeThrough(at(40, -74), [seven]), [seven, other]);
    expect(numberTexts()).toEqual(['1']); // only the stop number
    expect(texts()).toContain('\u201c7\u201d');
    expect(texts()).toContain('\u201c42\u201d');
    expect(titles()).toContain('Stop 1: 7');
    expect(titles()).toContain('42 (not on this route)');
  });

  it('a store named like a distance does not look like a second scale label', () => {
    const odd = store('s-odd', '5 km', at(40.01, -74.01));
    renderMap(routeThrough(at(40, -74), [odd]), [odd]);
    expect(scaleTexts()).toHaveLength(1);
    expect(texts()).toContain('\u201c5 km\u201d');
  });

  it('a label that does not fit on the right of its marker is drawn on its left (D-256, D-257)', () => {
    // The best plan of the demo map. Sunrise at x = 448, "Sunrise Market Harbor V…" estimated 199.7 units:
    // 448 + 16 + 199.7 = 663.7 is past the right edge (634), so on the left. City Pantry at x = 433, "City Pantry
    // Downtown" estimated 173.3 units: 433 + 16 + 173.3 = 622.3 fits, so on the right.
    const [greenleaf, citypantry, sunrise] = ['store-greenleaf', 'store-citypantry', 'store-sunrise'].map(
      (id) => PORT_MARLOWE.find((s) => s.id === id) as Store
    );
    renderMap(routeThrough(DEMO_HOME, [greenleaf, citypantry, sunrise]), PORT_MARLOWE);
    expect(labelText('Sunrise Market Harbor V\u2026')).toHaveAttribute('text-anchor', 'end');
    expect(labelText('City Pantry Downtown')).toHaveAttribute('text-anchor', 'start');
  });

  it('a short label near the right edge stays on the right when it fits', () => {
    renderMap(SPEC_ROUTE, SPEC_STORES);
    expect(labelText('Gamma Grocers')).toHaveAttribute('text-anchor', 'start'); // x = 477: 477 + 9 + 89 < 634
  });

  it('stops at almost the same place get their labels on different lines, so both names can be read', () => {
    const a = store('s-a', 'Twin Market A', at(40.0005, -74.0005));
    const b = store('s-b', 'Twin Market B', at(40.00051, -74.00049));
    renderMap(routeThrough(at(40, -74), [a, b]), [a, b]);
    const ya = Number(labelText('Twin Market A')?.getAttribute('y'));
    const yb = Number(labelText('Twin Market B')?.getAttribute('y'));
    expect(Math.abs(ya - yb)).toBeGreaterThanOrEqual(14);
    // Stop 2 is drawn over stop 1, so its label keeps the marker's line (the number 2's line); stop 1's moves.
    const yNumber2 = Number(Array.from(map().querySelectorAll('text')).find((t) => t.textContent === '2')?.getAttribute('y'));
    expect(yb).toBe(yNumber2);
    expect(ya).not.toBe(yNumber2);
  });

  it.each([
    ['the spec example', () => SPEC_ROUTE, () => SPEC_STORES],
    ['the demo best plan, 5 other stores', () => routeThrough(DEMO_HOME, PORT_MARLOWE.filter((s) => ['store-greenleaf', 'store-citypantry', 'store-sunrise'].includes(s.id))), () => PORT_MARLOWE],
    ['eight stops', () => planRoute(DEMO_HOME, PORT_MARLOWE), () => PORT_MARLOWE],
    ['eight stops in one building', () => routeThrough(at(40, -74), MALL), () => MALL],
    ['the town and a store 300 km away', () => planRoute(DEMO_HOME, [...PORT_MARLOWE, FAR_NORTH]), () => [...PORT_MARLOWE, FAR_NORTH]],
    ['wide names (W, CJK, emoji)', () => routeThrough(at(40, -74), WIDE), () => WIDE],
  ])('%s: every label inside the canvas, clear of the other labels and of every marker', (_case, routeOf, storesOf) => {
    const route = routeOf();
    const stores = storesOf();
    renderMap(route, stores);
    expectLabelsClear(route, stores);
  });
});

describe('RouteMap: crowded maps, long names and a large spread (D-257)', () => {
  it('eight stops in one building: all eight labels, each moved one line further, with a leader to its marker', () => {
    const route = routeThrough(at(40, -74), MALL);
    renderMap(route, MALL);
    expect(nameLabels()).toHaveLength(8);
    const { project } = expectedProjection(route, MALL);
    const marker = project(MALL[0].location);
    const leaders = Array.from(map().querySelectorAll('path')).map((p) => p.getAttribute('d'));
    const moved = nameLabels().filter((t) => Number(t.getAttribute('y')) !== marker.y + 4);
    expect(moved.length).toBeGreaterThanOrEqual(7); // at most one label can sit on the marker's line
    moved.forEach((t) => expect(leaders).toContain(`M ${marker.x} ${marker.y} L ${t.getAttribute('x')} ${Number(t.getAttribute('y')) - 4}`));
  });

  it('a label on its marker line has no leader', () => {
    renderMap(SPEC_ROUTE, SPEC_STORES);
    const leaders = Array.from(map().querySelectorAll('path')).filter((p) => /^M [\d.]+ [\d.]+ L [\d.]+ [\d.]+$/.test(p.getAttribute('d') ?? ''));
    expect(leaders).toHaveLength(0);
  });

  it('a name too wide for either side is squeezed to the room it has (textLength), its text unchanged', () => {
    const emoji = store('s-emoji', '🍎'.repeat(24), at(40, -74)); // 24 x 1.25 x 12 = 360 units: fits neither side of x 320
    const route = routeThrough(at(40, -74.05), [emoji, store('s-east', 'East', at(40, -73.95))]);
    renderMap(route, []);
    const label = labelText('🍎'.repeat(24)) as SVGTextElement;
    expect(label).toBeDefined();
    expect(label).toHaveAttribute('lengthAdjust', 'spacingAndGlyphs');
    const squeezed = Number(label.getAttribute('textLength'));
    const x = Number(label.getAttribute('x'));
    expect(squeezed).toBeLessThan(360);
    if (label.getAttribute('text-anchor') === 'start') expect(x + squeezed).toBeLessThanOrEqual(634 + 1e-9);
    else expect(x - squeezed).toBeGreaterThanOrEqual(6 - 1e-9);
    expect(labelText('East')).not.toHaveAttribute('textLength'); // a name that fits is not squeezed
  });

  it('a name too wide for either side goes to the side with more room: left of a marker right of the centre', () => {
    // West and east ends at x 56 and 584 (8.53 km apart: 61.9 px per km); the emoji stop 0.4845 km east of the centre,
    // x about 350: room on the right 634 - 366 = 268, on the left 350 - 22 = 328; the label needs about 360.
    const west = store('s-west', 'West', at(40, -74.05));
    const east = store('s-east', 'East', at(40, -73.95));
    const emoji = store('s-emoji', '🍎'.repeat(24), at(40, -74 + 0.4845 / (111.32 * Math.cos((40 * Math.PI) / 180))));
    const route = routeThrough(at(40, -74), [west, emoji, east]);
    renderMap(route, []);
    const x = expectedProjection(route, []).project(emoji.location).x;
    expect(x).toBeGreaterThan(340);
    expect(x).toBeLessThan(360);
    const label = labelText('🍎'.repeat(24)) as SVGTextElement;
    expect(label).toHaveAttribute('text-anchor', 'end');
    expect(Number(label.getAttribute('textLength'))).toBeCloseTo(x - 11 - 5 - 6, 9);
  });

  it('the town and a store 300 km away: the scale is 100 km, the numbers 1 to 9, every vertex finite', () => {
    const route = planRoute(DEMO_HOME, [...PORT_MARLOWE, FAR_NORTH]);
    renderMap(route, [...PORT_MARLOWE, FAR_NORTH]);
    expect(scaleTexts()).toEqual(['100 km']);
    expect(numberTexts()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    vertices().forEach((p) => expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true));
    expect(titles()).toContain(`Stop ${route.stops.findIndex((s) => s.storeId === 's-far-north') + 1}: Far North Wholesale`);
  });

  it('stops 300 km apart east-west: 50 km scale, both at the padding', () => {
    const west = store('s-west', 'West End', at(40, -74 - 1.76));
    const east = store('s-east', 'East End', at(40, -74 + 1.76));
    renderMap(routeThrough(at(40, -74), [west, east], false), []);
    expect(scaleTexts()).toEqual(['50 km']);
    const [, w, e] = vertices();
    expect(w.x).toBeCloseTo(56, 9);
    expect(e.x).toBeCloseTo(584, 9);
  });

  it('no label is painted over a marker: every name label comes before every marker shape', () => {
    renderMap(planRoute(DEMO_HOME, PORT_MARLOWE.slice(0, 3)), PORT_MARLOWE);
    const all = Array.from(map().querySelectorAll('*'));
    const lastLabel = Math.max(...nameLabels().map((t) => all.indexOf(t)));
    const firstMarker = Math.min(...Array.from(map().querySelectorAll('circle, rect')).map((m) => all.indexOf(m)));
    expect(lastLabel).toBeLessThan(firstMarker);
  });

  it('the same store twice in the store list (a data error): no React key warning', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      renderMap(routeThrough(at(40, -74), [ALPHA]), [GAMMA, BETA, GAMMA]);
      expect(spy).not.toHaveBeenCalled();
      expect(titles().filter((t) => t === 'Gamma Grocers (not on this route)')).toHaveLength(2);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('RouteMap: the scale bar and the north arrow', () => {
  it.each([
    ["the spec's example: 92.2 px per km", SPEC_ROUTE, SPEC_STORES, '1 km', 1],
    ['home and one stop at (40.0005, -74.0005): 770 px per km', routeThrough(at(40, -74), [store('s-a', 'A', at(40.0005, -74.0005))]), [], '100 m', 0.1],
    [
      'one stop 2.2 km east of home at latitude 40: 237 px per km',
      routeThrough(at(40, -74), [store('s-a', 'A', at(40, -74 + 0.02 / Math.cos((40 * Math.PI) / 180)))]),
      [],
      '500 m',
      0.5,
    ],
    ['one stop at (42, -70): 1.38 px per km', routeThrough(at(40, -74), [store('s-a', 'A', at(42, -70))]), [], '100 km', 100],
    // 308 / 4.248 km = 72.5 px per km: 2 km would be 145 units, just over the 140 limit, so 1 km.
    ['one stop 4.248 km due north: 72.5 px per km', routeThrough(at(40, -74), [store('s-a', 'A', at(40 + 308 / 72.5 / 111.32, -74))]), [], '1 km', 1],
  ])('%s: one scale label and one bar, step x pixelsPerKm long', (_case, route, stores, scaleLabel, step) => {
    renderMap(route as RoutePlan, stores as Store[]);
    expect(scaleTexts()).toEqual([scaleLabel]);
    const bars = map().querySelectorAll('line');
    expect(bars).toHaveLength(1);
    const length = Number(bars[0].getAttribute('x2')) - Number(bars[0].getAttribute('x1'));
    expect(length).toBeCloseTo((step as number) * expectedProjection(route as RoutePlan, stores as Store[]).pixelsPerKm, 9);
    expect(length).toBeLessThanOrEqual(140);
  });

  it('one "N" for the north arrow', () => {
    renderMap(SPEC_ROUTE, SPEC_STORES);
    expect(texts().filter((t) => t === 'N')).toHaveLength(1);
  });
});

describe('RouteMap: the legend', () => {
  const ENTRIES = [
    'Home',
    'Numbered stop, in visiting order',
    'Route and direction',
    'Other store, not on this route',
    'Straight lines between points; real roads differ.',
  ];

  it('the five entries, each the entire text of its own element, in the figcaption', () => {
    const { container } = renderMap(SPEC_ROUTE, SPEC_STORES);
    const caption = container.querySelector('figcaption') as HTMLElement;
    ENTRIES.forEach((entry) => expect(within(caption).getByText(entry)).toHaveTextContent(new RegExp(`^${entry.replace(/[.;,]/g, '\\$&')}$`)));
  });

  it('present also without other stores and without stops', () => {
    const { container } = renderMap(routeThrough(at(40, -74), []), []);
    const caption = container.querySelector('figcaption') as HTMLElement;
    ENTRIES.forEach((entry) => expect(within(caption).getByText(entry)).toBeInTheDocument());
  });

  it('the decorative symbols are hidden: the figure has one image, the map', () => {
    renderMap(SPEC_ROUTE, SPEC_STORES);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    // (Chromium also names the figure by its caption; jsdom's name computation does not, so that is checked
    // in the browser, M53.4.)
  });
});

describe('RouteMap: one stop (the demo home to FreshMart, the other 7 stores muted)', () => {
  const route = planRoute(DEMO_HOME, [PORT_MARLOWE[0]]);
  beforeEach(() => renderMap(route, PORT_MARLOWE));

  it('the name, the titles and the numbers', () => {
    expect(map()).toHaveAccessibleName('Route map: start at home, then 1. FreshMart Beacon Street, and return home.');
    expect(titles().filter((t) => t?.startsWith('Stop '))).toEqual(['Stop 1: FreshMart Beacon Street']);
    expect(titles().filter((t) => t?.endsWith('(not on this route)'))).toHaveLength(7);
    expect(numberTexts()).toEqual(['1']);
  });

  it('the line is home, FreshMart, home, projected with all 8 stores and the home; 2 km scale', () => {
    const { project } = expectedProjection(route, PORT_MARLOWE);
    expect(vertices()).toEqual([project(DEMO_HOME), project(PORT_MARLOWE[0].location), project(DEMO_HOME)]);
    expect(scaleTexts()).toEqual(['2 km']); // the demo map of M49.3: 33.9 px per km
  });
});

describe('RouteMap: eight stops (the demo home through every Port Marlowe store)', () => {
  const route = planRoute(DEMO_HOME, PORT_MARLOWE);
  beforeEach(() => renderMap(route, PORT_MARLOWE));

  it('eight stop titles in visiting order, the numbers 1 to 8, and no other store', () => {
    expect(titles().filter((t) => t?.startsWith('Stop '))).toEqual([
      'Stop 1: FreshMart Beacon Street',
      'Stop 2: GreenLeaf Market Old Town',
      'Stop 3: City Pantry Downtown',
      'Stop 4: Sunrise Market Harbor View',
      'Stop 5: Budget Basket Southside',
      'Stop 6: ValuGrocer Westgate',
      'Stop 7: Harvest Foods Lakeside',
      'Stop 8: Corner Co-op Mill Lane',
    ]);
    expect(numberTexts()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    expect(titles().filter((t) => t?.endsWith('(not on this route)'))).toHaveLength(0);
    expect(titles()).toHaveLength(9);
  });

  it('the line has 10 vertices (home, 8 stops, home), each at its projected position', () => {
    const { project } = expectedProjection(route, PORT_MARLOWE);
    expect(vertices()).toEqual([project(DEMO_HOME), ...route.stops.map((s) => project(s.location)), project(DEMO_HOME)]);
  });

  it('the two long names are cut: "GreenLeaf Market Old To…" and "Sunrise Market Harbor V…"', () => {
    expect(texts()).toContain('GreenLeaf Market Old To\u2026');
    expect(texts()).toContain('Sunrise Market Harbor V\u2026');
    expect(texts()).toContain('FreshMart Beacon Street'); // 23 characters: whole
  });

  it('the accessible name lists all eight stops in order', () => {
    expect(map()).toHaveAccessibleName(
      'Route map: start at home, then 1. FreshMart Beacon Street, 2. GreenLeaf Market Old Town, 3. City Pantry Downtown, ' +
        '4. Sunrise Market Harbor View, 5. Budget Basket Southside, 6. ValuGrocer Westgate, 7. Harvest Foods Lakeside, ' +
        '8. Corner Co-op Mill Lane, and return home.'
    );
  });
});

describe('RouteMap: stops that are almost the same place', () => {
  // Two stops about 1 m apart, 60 m from home: the 0.4 km minimum span sets the zoom (770 px per km).
  const home = at(40, -74);
  const a = store('s-a', 'Twin Market A', at(40.0005, -74.0005));
  const b = store('s-b', 'Twin Market B', at(40.00051, -74.00049));
  const route = routeThrough(home, [a, b]);

  it('both stops are drawn and numbered, the zoom is finite (770 px per km), the scale "100 m"', () => {
    renderMap(route, [a, b]);
    expect(titles().filter((t) => t?.startsWith('Stop '))).toEqual(['Stop 1: Twin Market A', 'Stop 2: Twin Market B']);
    expect(numberTexts()).toEqual(['1', '2']);
    expect(expectedProjection(route, [a, b]).pixelsPerKm).toBe(770);
    expect(scaleTexts()).toEqual(['100 m']);
  });

  it('the vertices are finite, inside the canvas, and at their projected positions (under a unit apart)', () => {
    renderMap(route, [a, b]);
    const v = vertices();
    const { project } = expectedProjection(route, [a, b]);
    expect(v).toEqual([project(home), project(a.location), project(b.location), project(home)]);
    v.forEach((p) => {
      expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(640);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(420);
    });
    expect(Math.hypot(v[2].x - v[1].x, v[2].y - v[1].y)).toBeLessThan(1.2);
  });

  it('identical locations: home and a stop at the same point still render (the point at the centre)', () => {
    const same = store('s-same', 'Next Door', home);
    renderMap(routeThrough(home, [same]), [same]);
    expect(vertices()).toEqual([
      { x: 320, y: 210 },
      { x: 320, y: 210 },
      { x: 320, y: 210 },
    ]);
    expect(scaleTexts()).toEqual(['100 m']);
  });
});

describe('RouteMap: a route with no stops', () => {
  const empty = routeThrough(at(40, -74), []);

  it('renders without throwing: the image, the home marker, the scale bar, the north arrow and the legend', () => {
    expect(() => renderMap(empty, [])).not.toThrow();
    expect(map()).toHaveAccessibleName(/^Route map:/);
    expect(titles()).toEqual(['Home (start and end)']);
    expect(texts()).toContain('Home');
    expect(texts()).toContain('N');
    expect(scaleTexts()).toEqual(['100 m']); // a single point: 770 px per km
    expect(map().querySelectorAll('line')).toHaveLength(1);
    expect(screen.getByText('Straight lines between points; real roads differ.')).toBeInTheDocument();
  });

  it('no stop numbers and no "Stop ..." titles; the line starts (and stays) at home, the centre', () => {
    renderMap(empty, []);
    expect(numberTexts()).toEqual([]);
    expect(titles().filter((t) => t?.startsWith('Stop '))).toEqual([]);
    expect(vertices()).toEqual([{ x: 320, y: 210 }]);
  });

  it('the other stores are still drawn, and fit the zoom', () => {
    renderMap(empty, SPEC_STORES);
    expect(titles().filter((t) => t?.endsWith('(not on this route)'))).toHaveLength(3);
    const { project } = expectedProjection(empty, SPEC_STORES);
    expect(vertices()).toEqual([project(at(40, -74))]);
  });
});
