import React from 'react';
import type { LatLng, RoutePlan, Store } from '../../models';
import { labelWidth, mapLabel } from './labels';
import { createProjection, formatScale, scaleBarKm } from './mapProjection';
import type { ProjectedPoint } from './mapProjection';

interface RouteMapProps {
  route: RoutePlan;
  /** Every store of the comparison; the ones outside the route are drawn as muted dots. */
  stores: Store[];
}

/** The canvas of TECH_SPEC 7.2.4: a 640 x 420 viewBox with 56 units kept free on every side. */
const WIDTH = 640;
const HEIGHT = 420;
const PADDING = 56;
/** The scale bar is at most this long (7.2.4). */
const SCALE_MAX = 140;
/** Legs shorter than this get no direction arrow (7.2.4). */
const ARROW_MIN_LEG = 36;
/** Labels keep at least this far from the edges of the canvas. */
const EDGE = 6;
/** One line of labels. */
const LINE = 14;
/**
 * Vertical steps tried, in order, to move a label off the labels and markers already placed: 0, one line
 * down, one line up, two down, ... as far as the canvas goes (D-257).
 */
const LABEL_SHIFTS = [0, ...Array.from({ length: Math.ceil(HEIGHT / LINE) }, (_, i) => [(i + 1) * LINE, -(i + 1) * LINE]).flat()];

const HOME_SIZE = 18;
const STOP_RADIUS = 11;
const OTHER_RADIUS = 5;

const COLORS = {
  home: '#1d4ed8', // blue-700
  stop: '#15803d', // green-700
  route: '#16a34a', // green-600
  other: '#9ca3af', // gray-400
  label: '#111827', // gray-900
  muted: '#4b5563', // gray-600
};

/** "x,y x,y ...", each number as JavaScript prints it (no rounding, so tests can compare exactly). */
const pointsAttribute = (points: ProjectedPoint[]) => points.map((p) => `${p.x},${p.y}`).join(' ');

interface LabelRequest {
  at: ProjectedPoint;
  /** Distance from the marker's centre to the label. */
  offset: number;
  text: string;
  fontSize: number;
}

interface PlacedLabel {
  x: number;
  y: number;
  anchor: 'start' | 'end';
  /** Set when the label fits on neither side: its width is squeezed to this (SVG textLength). */
  squeeze?: number;
  /** Set when the label was moved off its marker's line: a leader joins the two. */
  leader?: string;
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Where each name label goes (D-256, D-257): on the right of its marker when it fits in the canvas, otherwise
 * on its left; when it fits on neither side (very wide characters), on the side with more room, squeezed to
 * that room. Then, if it would overlap a label placed before it or any marker, as few lines lower or higher as
 * needed; a moved label gets a leader to its marker. Requests are placed in the order given, so the caller
 * lists the most important first. `fixed` are boxes already taken (the markers and the home label).
 */
function placeLabels(requests: LabelRequest[], fixed: Box[]): PlacedLabel[] {
  const taken = [...fixed];
  return requests.map(({ at, offset, text, fontSize }) => {
    const estimated = labelWidth(text, fontSize);
    const rightRoom = WIDTH - EDGE - (at.x + offset);
    const leftRoom = at.x - offset - EDGE;
    const right = estimated <= rightRoom || (estimated > leftRoom && rightRoom >= leftRoom);
    const room = right ? rightRoom : leftRoom;
    const width = Math.min(estimated, room);
    const x = right ? at.x + offset : at.x - offset;
    const left = right ? x : x - width;
    const box = (dy: number): Box => ({ left, right: left + width, top: at.y + 4 + dy - fontSize, bottom: at.y + 4 + dy + 3 });
    const dy =
      LABEL_SHIFTS.find((shift) => {
        const candidate = box(shift);
        return candidate.top >= EDGE && candidate.bottom <= HEIGHT - EDGE && !taken.some((other) => overlaps(candidate, other));
      }) ?? 0;
    taken.push(box(dy));
    return {
      x,
      y: at.y + 4 + dy,
      anchor: right ? 'start' : 'end',
      squeeze: estimated > room ? room : undefined,
      leader: dy === 0 ? undefined : `M ${at.x} ${at.y} L ${x} ${at.y + dy}`,
    };
  });
}

/** The box a marker covers, for the labels to keep clear of. */
const markerBox = (at: ProjectedPoint, half: number): Box => ({ left: at.x - half, right: at.x + half, top: at.y - half, bottom: at.y + half });

/** A name label, where placeLabels put it. */
const NameLabel: React.FC<{ place: PlacedLabel; text: string; muted?: boolean }> = ({ place, text, muted }) => {
  return (
    <text
      x={place.x}
      y={place.y}
      textAnchor={place.anchor}
      textLength={place.squeeze}
      lengthAdjust={place.squeeze === undefined ? undefined : 'spacingAndGlyphs'}
      fontSize={muted ? 11 : 12}
      fontWeight={muted ? 400 : 600}
      fill={muted ? COLORS.muted : COLORS.label}
      stroke="#ffffff"
      strokeWidth={3}
      paintOrder="stroke"
    >
      {text}
    </text>
  );
};

/** A small arrow in the middle of each leg at least ARROW_MIN_LEG units long, pointing along the route. */
function legArrows(points: ProjectedPoint[]) {
  const arrows: React.ReactNode[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const from = points[i - 1];
    const to = points[i];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (Math.hypot(dx, dy) < ARROW_MIN_LEG) continue;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    arrows.push(
      <path
        key={i}
        d="M -5 -4.5 L 5 0 L -5 4.5 Z"
        fill={COLORS.route}
        transform={`translate(${(from.x + to.x) / 2} ${(from.y + to.y) / 2}) rotate(${angle})`}
      />
    );
  }
  return arrows;
}

const LEGEND_SYMBOL = 'inline-block flex-shrink-0';

/**
 * Offline route map: no tiles, just the home location, the stops and the other stores projected onto an
 * SVG (TECH_SPEC 7.2.4), with the route as one polyline with direction arrows, a scale bar, a north arrow
 * and a legend. Legs are straight lines between points; roads will differ. Every marker carries a
 * `<title>` (its tooltip) inside its own group (D-256). The legend's symbols are plain HTML, hidden from
 * assistive technology, so the map is the only image and the only `<svg>`.
 */
const RouteMap: React.FC<RouteMapProps> = ({ route, stores }) => {
  const stopIds = new Set(route.stops.map((stop) => stop.storeId));
  const others = stores.filter((store) => !stopIds.has(store.id));

  const fitted: LatLng[] = [route.origin, ...route.stops.map((stop) => stop.location), ...others.map((store) => store.location)];
  const { project, pixelsPerKm } = createProjection(fitted, WIDTH, HEIGHT, PADDING);

  const home = project(route.origin);
  const stops = route.stops.map((stop) => ({ stop, at: project(stop.location) }));
  const line = [home, ...stops.map((s) => s.at), ...(route.roundTrip && stops.length > 0 ? [home] : [])];

  // Labels: the stops first (they matter most), last stop first: stops are drawn in order, so where markers
  // overlap the later one is on top, and its label keeps the marker's line; then the other stores. The home
  // label below the home is fixed.
  const otherPoints = others.map((store) => project(store.location));
  const homeLabelBox: Box = { left: home.x - 20, right: home.x + 20, top: home.y + HOME_SIZE / 2 + 2, bottom: home.y + HOME_SIZE / 2 + 17 };
  const markerBoxes = [
    markerBox(home, HOME_SIZE / 2),
    ...stops.map(({ at }) => markerBox(at, STOP_RADIUS)),
    ...otherPoints.map((at) => markerBox(at, OTHER_RADIUS)),
  ];
  const placed = placeLabels(
    [
      ...[...stops].reverse().map(({ stop, at }) => ({ at, offset: STOP_RADIUS + 5, text: mapLabel(stop.name), fontSize: 12 })),
      ...others.map((store, index) => ({ at: otherPoints[index], offset: OTHER_RADIUS + 4, text: mapLabel(store.name), fontSize: 11 })),
    ],
    [homeLabelBox, ...markerBoxes]
  );
  const stopLabels = placed.slice(0, stops.length).reverse();
  const otherLabels = placed.slice(stops.length);

  const scaleKm = scaleBarKm(pixelsPerKm, SCALE_MAX);
  const scaleLength = scaleKm * pixelsPerKm;
  const scaleX = 20;
  const scaleY = HEIGHT - 22;

  const label =
    route.stops.length === 0
      ? 'Route map: home only, no stops.'
      : `Route map: start at home, then ${route.stops.map((stop, index) => `${index + 1}. ${stop.name}`).join(', ')}${
          route.roundTrip ? ', and return home' : ''
        }.`;

  return (
    <figure className="space-y-3">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={label}
        className="h-auto w-full rounded-md border border-gray-200 bg-slate-50"
      >
        {/* The route first, so that the markers sit on top of it. */}
        <polyline
          points={pointsAttribute(line)}
          fill="none"
          stroke={COLORS.route}
          strokeWidth={3}
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeOpacity={0.85}
        />
        {legArrows(line)}

        {/* The name labels and their leaders, under every marker so that no label hides a marker (D-257). */}
        <g>
          {[...stopLabels, ...otherLabels].map((place, index) =>
            place.leader ? <path key={index} d={place.leader} stroke={COLORS.other} strokeWidth={1} fill="none" /> : null
          )}
          {others.map((store, index) => (
            <NameLabel key={`${store.id}-${index}`} place={otherLabels[index]} text={mapLabel(store.name)} muted />
          ))}
          {stops.map(({ stop }, index) => (
            <NameLabel key={`${stop.storeId}-${index}`} place={stopLabels[index]} text={mapLabel(stop.name)} />
          ))}
        </g>

        {others.map((store, index) => {
          const at = otherPoints[index];
          return (
            <g key={`${store.id}-${index}`}>
              <title>{`${store.name} (not on this route)`}</title>
              <circle cx={at.x} cy={at.y} r={OTHER_RADIUS} fill={COLORS.other} stroke="#ffffff" strokeWidth={1.5} />
            </g>
          );
        })}

        <g>
          <title>Home (start and end)</title>
          <rect
            x={home.x - HOME_SIZE / 2}
            y={home.y - HOME_SIZE / 2}
            width={HOME_SIZE}
            height={HOME_SIZE}
            rx={3}
            fill={COLORS.home}
            stroke="#ffffff"
            strokeWidth={2}
          />
          <text x={home.x} y={home.y + HOME_SIZE / 2 + 14} textAnchor="middle" fontSize={12} fontWeight={700} fill={COLORS.home} stroke="#ffffff" strokeWidth={3} paintOrder="stroke">
            Home
          </text>
        </g>

        {stops.map(({ stop, at }, index) => (
          <g key={`${stop.storeId}-${index}`}>
            <title>{`Stop ${index + 1}: ${stop.name}`}</title>
            <circle cx={at.x} cy={at.y} r={STOP_RADIUS} fill={COLORS.stop} stroke="#ffffff" strokeWidth={2} />
            <text x={at.x} y={at.y + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill="#ffffff">
              {index + 1}
            </text>
          </g>
        ))}

        {/* Scale bar (the map's only <line>; its end ticks are a path) and its label. */}
        <g>
          <line x1={scaleX} y1={scaleY} x2={scaleX + scaleLength} y2={scaleY} stroke={COLORS.label} strokeWidth={2} />
          <path
            d={`M ${scaleX} ${scaleY - 5} V ${scaleY + 1} M ${scaleX + scaleLength} ${scaleY - 5} V ${scaleY + 1}`}
            stroke={COLORS.label}
            strokeWidth={2}
            fill="none"
          />
          <text x={scaleX} y={scaleY - 9} fontSize={11} fill={COLORS.label}>
            {formatScale(scaleKm)}
          </text>
        </g>

        {/* North arrow, top right. */}
        <g transform={`translate(${WIDTH - 28} 18)`}>
          <path d="M 0 0 L 7 18 L 0 13 L -7 18 Z" fill={COLORS.label} />
          <text x={0} y={32} textAnchor="middle" fontSize={12} fontWeight={700} fill={COLORS.label}>
            N
          </text>
        </g>
      </svg>

      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-gray-600">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`${LEGEND_SYMBOL} h-3 w-3 rounded-sm bg-blue-700`} />
          <span>Home</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`${LEGEND_SYMBOL} h-3.5 w-3.5 rounded-full bg-green-700`} />
          <span>Numbered stop, in visiting order</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`${LEGEND_SYMBOL} h-0.5 w-5 bg-green-600`} />
          <span>Route and direction</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className={`${LEGEND_SYMBOL} h-2.5 w-2.5 rounded-full bg-gray-400`} />
          <span>Other store, not on this route</span>
        </span>
        <span className="basis-full text-gray-500">Straight lines between points; real roads differ.</span>
      </figcaption>
    </figure>
  );
};

export default RouteMap;
