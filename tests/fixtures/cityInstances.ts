/**
 * Seeded, city-like inputs for the purchase optimisers (decision D-284). Used by the equality
 * harness (tests/fixtures/optimizerHarness.ts), the unit tests of src/utils/optimizerLarge.ts and
 * the manual scripts tests/manual/optimize-large*.ts.
 *
 * The same seed and options always give the same instance, on every machine: the only source of
 * randomness is mulberry32 below, seeded by the caller, and every number is built from it with plain
 * arithmetic (no Math.random, no clock, no locale).
 *
 * What "city-like" means here (all defaults can be overridden):
 *   - Stores lie within `radiusKm` (9 km) of home, most of them around a few shopping areas
 *     (within about 600 m of an area's centre), the rest scattered over the disc. About 1 store in 12
 *     shares the exact spot of the store before it (two shops in one building).
 *   - Stores belong to chains (8 chains, or one per store below 8 stores; store s belongs to chain
 *     s mod chains, so a 24-store city has 3 branches of each chain). A chain has a price level
 *     (0.85 to 1.15 of the base price) and, like real chains, charges the same price at every branch.
 *     `branchVariation` is the share of (branch, product) prices that differ from the chain's
 *     (default 0); the correctness corpus raises it to make store sets more varied.
 *   - A chain stocks `stockRate` (85%) of the products; a branch misses one of them with
 *     probability `branchStockout` (default 0; the correctness corpus raises it).
 *   - Calibration: with the defaults the exhaustive optimiser takes about as long as the README
 *     reports for "this project's generated city-like inputs" (D-284, MANUAL_TESTING M61.2).
 *   - Prices are shelf prices in cents ending in 9 (3.49, 12.99) or round (4.00), so equal prices
 *     (ties) are common. About 12% are on sale (10% to 40% off).
 *   - Lines: mostly quantity 1, some 2, 3, 0.5, 1.5 or 0.333 (a half-cent line total is possible).
 *     About 1 line in 25 matches no product (productId null), and with `unsoldLine` one product is
 *     sold by no store. A product may appear on two lines.
 */
import type { BasketLine, LatLng, OptimizeOptions, PriceTable, Store, TravelMode } from '../../src/models';

/** Port Marlowe, the demo user's home in the seed data (TECH_SPEC 4.3). */
export const CITY_HOME: LatLng = { lat: 29.2, lng: -81.045 };

/** Deterministic 32-bit generator (mulberry32): returns a function giving numbers in [0, 1). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface CityInstanceOptions {
  seed: number;
  stores: number;
  lines: number;
  /** Home location; null means no home (free travel, no routes). Default CITY_HOME. */
  home?: LatLng | null;
  /** Default 0.5 per km (README roadmap targets). */
  travelCostPerKm?: number;
  /** Default 'driving'. */
  travelMode?: TravelMode;
  /** Default: the number of stores. */
  maxStores?: number;
  /** Stores lie within this distance of home. Default 9 km. */
  radiusKm?: number;
  /** Number of shopping areas the stores gather around. Default max(1, round(stores / 6)). */
  areas?: number;
  /** Number of chains. Default min(stores, 8). */
  chains?: number;
  /** Share of products a chain stocks. Default 0.85. */
  stockRate?: number;
  /** Probability that a branch lacks a product its chain stocks. Default 0. */
  branchStockout?: number;
  /** Share of (branch, product) prices that differ from the chain price. Default 0. */
  branchVariation?: number;
  /** Add one line whose product no store sells. Default false. */
  unsoldLine?: boolean;
  /** Share of lines with no catalog product. Default 0.04. */
  unmatchedRate?: number;
  /**
   * When given, every chain price is one of these amounts (dollars) and nothing is on sale: plans then
   * tie exactly, and only the tie-breaks of TECH_SPEC 5.4 decide. Default: realistic prices.
   */
  priceLevels?: number[];
}

export interface OptimizerInstance {
  /** Short description: seed, sizes and options, e.g. `seed 7: 16 stores x 30 lines, home, 0.5/km, driving, max 16`. */
  label: string;
  lines: BasketLine[];
  stores: Store[];
  prices: PriceTable;
  options: OptimizeOptions;
}

const KM_PER_DEGREE_LAT = (6371 * Math.PI) / 180;

/** A point `km` away from `origin` in direction `bearing` (radians), on a flat local map. */
function offset(origin: LatLng, km: number, bearing: number): LatLng {
  const dLat = (km * Math.cos(bearing)) / KM_PER_DEGREE_LAT;
  const dLng = (km * Math.sin(bearing)) / (KM_PER_DEGREE_LAT * Math.cos((origin.lat * Math.PI) / 180));
  // Six decimals (about 10 cm), like coordinates in a real catalog.
  return { lat: Math.round((origin.lat + dLat) * 1e6) / 1e6, lng: Math.round((origin.lng + dLng) * 1e6) / 1e6 };
}

/** A shelf price in cents: ends in 9 (x.x9) most of the time, otherwise a round amount. */
function shelfCents(dollars: number, random: () => number): number {
  const cents = Math.max(19, Math.round(dollars * 100));
  if (random() < 0.75) return Math.max(19, Math.round((cents - 9) / 10) * 10 + 9);
  return Math.max(100, Math.round(cents / 100) * 100);
}

const QUANTITIES = [1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 0.5, 1.5, 0.333];
const PRODUCT_WORDS = ['Milk', 'Bread', 'Eggs', 'Rice', 'Coffee', 'Tea', 'Butter', 'Cheese', 'Apples', 'Pasta', 'Salmon', 'Beans', 'Flour', 'Sugar', 'Yogurt', 'Soap'];

/** Builds one instance. Deterministic: the same options give a deep-equal instance. */
export function cityInstance(options: CityInstanceOptions): OptimizerInstance {
  const random = seededRandom(options.seed);
  const between = (low: number, high: number) => low + random() * (high - low);
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
  const home = options.home === undefined ? CITY_HOME : options.home;
  const centre = home ?? CITY_HOME;
  const radiusKm = options.radiusKm ?? 9;
  const storeCount = options.stores;
  const chainCount = Math.max(1, options.chains ?? Math.min(storeCount, 8));
  const areaCount = options.areas ?? Math.max(1, Math.round(storeCount / 6));
  const stockRate = options.stockRate ?? 0.85;
  const branchStockout = options.branchStockout ?? 0;
  const branchVariation = options.branchVariation ?? 0;
  const unmatchedRate = options.unmatchedRate ?? 0.04;

  // Shopping areas: 1.5 km to 0.8 x radius from home.
  const areas = Array.from({ length: areaCount }, () => offset(centre, between(1.5, radiusKm * 0.8), between(0, 2 * Math.PI)));
  const chains = Array.from({ length: chainCount }, (_, c) => ({
    id: `chain-${String(c + 1).padStart(2, '0')}`,
    name: `Chain ${String.fromCharCode(65 + (c % 26))}${c >= 26 ? Math.floor(c / 26) : ''}`,
    level: between(0.85, 1.15),
  }));

  const stores: Store[] = [];
  for (let s = 0; s < storeCount; s += 1) {
    const chain = chains[s % chainCount];
    let location: LatLng;
    if (s > 0 && random() < 1 / 12) location = { ...stores[s - 1].location }; // same building
    else if (random() < 0.65) location = offset(pick(areas), between(0, 0.6), between(0, 2 * Math.PI));
    else location = offset(centre, radiusKm * Math.sqrt(random()), between(0, 2 * Math.PI));
    const id = `store-${String(s + 1).padStart(2, '0')}`;
    stores.push({ id, chainId: chain.id, chainName: chain.name, name: `${chain.name} #${s + 1}`, address: `${s + 1} Test Street`, city: 'Port Marlowe', location });
  }

  // Products: one per line (a few lines share a product), base price 0.60 to about 25.
  const productCount = Math.max(1, options.lines);
  const products = Array.from({ length: productCount }, (_, p) => ({
    id: `prod-${String(p + 1).padStart(3, '0')}`,
    name: `${PRODUCT_WORDS[p % PRODUCT_WORDS.length]} ${p + 1}`,
    base: 0.6 * Math.exp(between(0, Math.log(40))),
  }));

  const prices: PriceTable = {};
  products.forEach((product, p) => {
    const row: Record<string, number> = {};
    const chainPrice = chains.map((chain) => {
      if (options.priceLevels) return Math.round(options.priceLevels[Math.floor(random() * options.priceLevels.length)] * 100);
      const shelf = shelfCents(product.base * chain.level * between(0.92, 1.08), random);
      return random() < 0.12 ? Math.max(10, Math.round(shelf * between(0.6, 0.9))) : shelf; // on sale
    });
    const chainStocks = chains.map(() => random() < stockRate);
    stores.forEach((store, s) => {
      const c = s % chainCount;
      if (!chainStocks[c] || random() < branchStockout) return;
      const varies = branchVariation > 0 && random() < branchVariation;
      const cents = varies ? shelfCents((chainPrice[c] / 100) * between(0.9, 1.1), random) : chainPrice[c];
      row[store.id] = cents / 100;
    });
    const unsold = options.unsoldLine === true && p === productCount - 1;
    if (!unsold) {
      // Every product except the unsold one is stocked somewhere.
      if (Object.keys(row).length === 0 && stores.length > 0) row[stores[Math.floor(random() * stores.length)].id] = shelfCents(product.base, random) / 100;
      prices[product.id] = row;
    } else {
      prices[product.id] = {};
    }
  });

  const lines: BasketLine[] = Array.from({ length: options.lines }, (_, i) => {
    const shared = i > 0 && random() < 0.04; // the same product as an earlier line
    const product = shared ? products[Math.floor(random() * i)] : products[i];
    const unmatched = random() < unmatchedRate;
    return {
      key: `line-${String(i + 1).padStart(3, '0')}`,
      label: unmatched ? `Unknown item ${i + 1}` : product.name,
      quantity: pick(QUANTITIES),
      productId: unmatched ? null : product.id,
    };
  });

  const travelCostPerKm = options.travelCostPerKm ?? 0.5;
  const travelMode = options.travelMode ?? 'driving';
  const maxStores = options.maxStores ?? storeCount;
  const label =
    `seed ${options.seed}: ${storeCount} stores x ${options.lines} lines, ` +
    `${home ? `home, ${travelCostPerKm}/km, ${travelMode}` : 'no home'}, max ${maxStores}`;
  return { label, lines, stores, prices, options: { maxStores, travelCostPerKm, travelMode, home } };
}

/**
 * The standard corpus of the equality checks: `count` instances from `firstSeed` on, sweeping store
 * counts from `minStores` to `maxStores`, line counts, home or none, travel rates, modes and
 * maxStores values (including out-of-range and fractional ones, which the optimisers clamp).
 */
export function cityCorpus(params: { firstSeed: number; count: number; minStores: number; maxStores: number; maxLines?: number }): OptimizerInstance[] {
  const { firstSeed, count, minStores, maxStores } = params;
  const maxLines = params.maxLines ?? 30;
  const rates = [0, 0.1, 0.35, 0.5, 1, 2];
  const instances: OptimizerInstance[] = [];
  for (let i = 0; i < count; i += 1) {
    const seed = firstSeed + i;
    const random = seededRandom(seed * 7919 + 17);
    const stores = minStores + Math.floor(random() * (maxStores - minStores + 1));
    const lines = 1 + Math.floor(random() * maxLines);
    const withHome = random() < 0.8;
    const limitKind = random();
    const maxStoresOption =
      limitKind < 0.45 ? stores
        : limitKind < 0.7 ? 1 + Math.floor(random() * stores)
          : limitKind < 0.8 ? [0, -1, 2.5, stores + 3, Infinity][Math.floor(random() * 5)]
            : Math.min(stores, 8 + Math.floor(random() * 4));
    instances.push(
      cityInstance({
        seed,
        stores,
        lines,
        home: withHome ? CITY_HOME : null,
        travelCostPerKm: rates[Math.floor(random() * rates.length)],
        travelMode: random() < 0.2 ? 'walking' : 'driving',
        maxStores: maxStoresOption,
        unsoldLine: random() < 0.15,
        radiusKm: random() < 0.25 ? 3 : 9,
        branchVariation: [0, 0, 0.1, 0.3, 1][Math.floor(random() * 5)],
        branchStockout: [0, 0, 0.03, 0.1][Math.floor(random() * 4)],
      })
    );
  }
  return instances;
}

/**
 * Hand-made instances for the rules every optimiser must share (TECH_SPEC 5.4, D-48, D-55, D-30):
 * the inputs a caller hits (no stores, no lines, nothing priceable, maxStores out of range) and the
 * inputs that throw (maxStores NaN, a bad travel cost with a home, a bad home, an unknown travel
 * mode, a store without finite coordinates). Built on small city instances so the rest is realistic.
 */
export function edgeInstances(): OptimizerInstance[] {
  const base = cityInstance({ seed: 900, stores: 6, lines: 8 });
  const noHome = cityInstance({ seed: 901, stores: 6, lines: 8, home: null });
  const make = (label: string, from: OptimizerInstance, change: Partial<OptimizerInstance> & { optionChanges?: Partial<OptimizeOptions> }): OptimizerInstance => ({
    label,
    lines: change.lines ?? from.lines,
    stores: change.stores ?? from.stores,
    prices: change.prices ?? from.prices,
    options: { ...from.options, ...(change.optionChanges ?? {}) },
  });
  const badStoreAt = (index: number, location: LatLng) => base.stores.map((store, i) => (i === index ? { ...store, location } : store));
  return [
    make('edge: no stores (home)', base, { stores: [] }),
    make('edge: no stores (no home)', noHome, { stores: [] }),
    make('edge: no lines (home)', base, { lines: [] }),
    make('edge: no lines (no home)', noHome, { lines: [] }),
    make('edge: nothing priceable (home)', base, { lines: base.lines.map((line) => ({ ...line, productId: null })) }),
    make('edge: one store sells nothing wanted (home)', base, { prices: Object.fromEntries(Object.entries(base.prices).map(([product, row]) => [product, Object.fromEntries(Object.entries(row).filter(([storeId]) => storeId !== base.stores[0].id))])) }),
    make('edge: maxStores 0', base, { optionChanges: { maxStores: 0 } }),
    make('edge: maxStores -3', base, { optionChanges: { maxStores: -3 } }),
    make('edge: maxStores 2.9', base, { optionChanges: { maxStores: 2.9 } }),
    make('edge: maxStores Infinity', base, { optionChanges: { maxStores: Infinity } }),
    make('edge: maxStores -Infinity', base, { optionChanges: { maxStores: -Infinity } }),
    make('edge: home, travel cost 0', base, { optionChanges: { travelCostPerKm: 0 } }),
    make('edge: no home, travel cost -1 (not used, not checked)', noHome, { optionChanges: { travelCostPerKm: -1 } }),
    make('edge: walking', base, { optionChanges: { travelMode: 'walking' } }),
    make('error: maxStores NaN', base, { optionChanges: { maxStores: NaN } }),
    make('error: maxStores NaN, no stores', base, { stores: [], optionChanges: { maxStores: NaN } }),
    make('error: home, travel cost -0.5', base, { optionChanges: { travelCostPerKm: -0.5 } }),
    make('error: home, travel cost Infinity', base, { optionChanges: { travelCostPerKm: Infinity } }),
    make('error: home with lat NaN', base, { optionChanges: { home: { lat: NaN, lng: -81 } } }),
    make('error: unknown travel mode', base, { optionChanges: { travelMode: 'flying' as TravelMode } }),
    make('error: store 4 has no finite latitude (home)', base, { stores: badStoreAt(4, { lat: NaN, lng: -81.05 }) }),
    make('edge: store 4 has no finite latitude (no home: never routed)', noHome, { stores: noHome.stores.map((store, i) => (i === 4 ? { ...store, location: { lat: NaN, lng: -81.05 } } : store)) }),
  ];
}

/**
 * Instances whose plans visit 9 stores or more, so their routes come from planRoute's heuristic
 * (TECH_SPEC 5.5): 9 to `maxStores` stores with prices that differ from branch to branch, a home, cheap
 * travel (0 to 0.1 per km) and 20 to 40 lines. These are the plans where D-56's "dropping a stop never
 * lengthens the route" no longer holds, so the large optimiser must not rely on it.
 */
export function heuristicRouteCorpus(params: { firstSeed: number; count: number; maxStores?: number }): OptimizerInstance[] {
  const top = params.maxStores ?? 11;
  return Array.from({ length: params.count }, (_, i) => {
    const seed = params.firstSeed + i;
    const random = seededRandom(seed * 104729 + 3);
    const stores = 9 + Math.floor(random() * (top - 8));
    return cityInstance({
      seed,
      stores,
      lines: 20 + Math.floor(random() * 21),
      travelCostPerKm: [0, 0, 0.02, 0.05, 0.1][Math.floor(random() * 5)],
      travelMode: random() < 0.2 ? 'walking' : 'driving',
      maxStores: random() < 0.7 ? stores : 9 + Math.floor(random() * (stores - 8)),
      branchVariation: 1,
      branchStockout: 0.05,
      radiusKm: random() < 0.5 ? 3 : 9,
    });
  });
}

/**
 * Instances built to stress the search's cutting rules (D-289): `ties` draws every price from two or
 * three amounts, so many plans cost exactly the same and only the tie-breaks decide; `sparse` lets
 * each chain stock a third to a half of the products, so plans of different sizes miss different
 * numbers of lines. 6 to 10 stores, home or none, free or cheap travel.
 */
export function stressCorpus(params: { firstSeed: number; count: number; kind: 'ties' | 'sparse' }): OptimizerInstance[] {
  return Array.from({ length: params.count }, (_, i) => {
    const seed = params.firstSeed + i;
    const random = seededRandom(seed * 31337 + (params.kind === 'ties' ? 1 : 2));
    const stores = 6 + Math.floor(random() * 5);
    const withHome = random() < 0.6;
    return cityInstance({
      seed,
      stores,
      lines: 4 + Math.floor(random() * 12),
      home: withHome ? CITY_HOME : null,
      travelCostPerKm: [0, 0, 0.05, 0.5][Math.floor(random() * 4)],
      maxStores: random() < 0.7 ? stores : 2 + Math.floor(random() * (stores - 1)),
      branchVariation: params.kind === 'ties' ? 0.5 : 1,
      stockRate: params.kind === 'sparse' ? 0.3 + random() * 0.2 : 0.85,
      priceLevels: params.kind === 'ties' ? [[1, 2], [1, 2, 3], [2, 2.5]][Math.floor(random() * 3)] : undefined,
      unmatchedRate: 0,
    });
  });
}

/**
 * No-home cities for the store-selection block (storeSelection.ts, D-294 to D-299): few chains
 * (2 to 4), so several branches of a chain have identical prices (one store class); prices often
 * from a short list, so different chains tie on a line and the tie goes to the earlier store; some
 * branch stock-outs and branch prices, so near-identical stores fall into different classes;
 * 1 to `maxLines` lines and maxStores values from 1 to beyond the number of stores. The travel rate
 * is sometimes negative or not a number: without a home it is not used and not checked (D-55).
 */
export function noHomeCorpus(params: { firstSeed: number; count: number; minStores: number; maxStores: number; maxLines?: number }): OptimizerInstance[] {
  const { firstSeed, count, minStores, maxStores } = params;
  const maxLines = params.maxLines ?? 30;
  return Array.from({ length: count }, (_, i) => {
    const seed = firstSeed + i;
    const random = seededRandom(seed * 65537 + 11);
    const stores = minStores + Math.floor(random() * (maxStores - minStores + 1));
    const limitKind = random();
    return cityInstance({
      seed,
      stores,
      lines: 1 + Math.floor(random() * maxLines),
      home: null,
      travelCostPerKm: [0, 0.5, -1, NaN][Math.floor(random() * 4)],
      maxStores: limitKind < 0.5 ? stores : limitKind < 0.85 ? 1 + Math.floor(random() * stores) : [0, 2.5, stores + 2, Infinity][Math.floor(random() * 4)],
      chains: 2 + Math.floor(random() * 3),
      branchVariation: [0, 0, 0, 0.05, 0.2][Math.floor(random() * 5)],
      branchStockout: [0, 0, 0.05, 0.15][Math.floor(random() * 4)],
      stockRate: random() < 0.3 ? 0.5 : 0.85,
      priceLevels: random() < 0.4 ? [[1, 2], [1, 1.5, 2], [2, 3, 3.5]][Math.floor(random() * 3)] : undefined,
      unsoldLine: random() < 0.1,
    });
  });
}
