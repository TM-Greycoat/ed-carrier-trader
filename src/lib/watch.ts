import type { MarketData, MarketStation, Settings } from './types';
import { ageHours } from './trades';

// Fixed tiers: they match the queries the data pipeline makes (pipeline/build-data.mjs).
export const STOCK_TIERS = [0, 10000, 25000, 50000]; // 0 = any
export const stockLabel = (n: number) => (n === 0 ? 'Any' : `${n / 1000}k+`);

export interface Watch {
  id: string;
  commodity: string;
  side: 'buy' | 'sell'; // buy = a station sells to you cheaply (price below), sell = a station pays well (price above)
  threshold: number;
  pad: 'L' | 'M'; // M = medium or large
  minStock: number; // supply for buy watches, demand for sell watches
}

// Lists hold indices into `stations`, best price first.
type Lists = Record<string, number[]>;
interface WatchSide {
  stations: MarketStation[];
  any: Lists;
  L: Lists;
}
export interface WatchEntry {
  updated: string;
  buy: WatchSide;
  sell: WatchSide;
}
export interface WatchData {
  generatedAt: string;
  commodities: Record<string, WatchEntry>;
}

export interface WatchResult {
  matches: MarketStation[];
  best: MarketStation | null; // best price available regardless of the threshold
  average: number | null; // mean price of the fresh markets
  count: number; // how many fresh markets the best and average are drawn from
  known: boolean; // false when the pipeline has no data for this combination
}

const passes = (s: MarketStation, w: Watch) =>
  (w.pad === 'L' ? s.largePads > 0 : s.largePads + s.mediumPads > 0) && (w.side === 'buy' ? s.supply : s.demand) >= w.minStock;

// Trade-route lists hold the same kind of station rows, so they can top up the watchlist pool for a commodity.
function merge(base: MarketStation[], extra: MarketStation[]): MarketStation[] {
  const byKey = new Map<string, MarketStation>();
  for (const s of [...base, ...extra]) {
    const k = `${s.system}/${s.name}`;
    const old = byKey.get(k);
    if (!old || Date.parse(s.updated) > Date.parse(old.updated)) byKey.set(k, s);
  }
  return [...byKey.values()];
}

export const watchCommodities = (data: WatchData | null, market?: MarketData | null) =>
  [...new Set([...Object.keys(data?.commodities ?? {}), ...Object.keys(market?.commodities ?? {})])].sort();

/** `market` (the trade-route data) is optional; where it has newer figures for a station they replace the watchlist's. */
export function evaluateWatch(w: Watch, data: WatchData | null, st: Settings, now = Date.now(), market?: MarketData | null): WatchResult {
  const side = data?.commodities[w.commodity]?.[w.side];
  const idx = side?.[w.pad === 'L' ? 'L' : 'any'][w.minStock];
  const extra = market?.commodities[w.commodity]?.[w.side] ?? [];
  if (!idx && !extra.some((s) => passes(s, w))) return { matches: [], best: null, average: null, count: 0, known: false };
  const base = idx && side ? idx.map((i) => side.stations[i]) : [];
  // a trade-route row wins only when newer (so a station that has since dropped below the filters disappears)
  // and trade-route rows must pass the watch's own pad/stock filters; watchlist rows already did
  const list = merge(base, extra).filter((s) => base.includes(s) || passes(s, w));
  // best price first; equal prices by most recently updated
  const dir = w.side === 'buy' ? 1 : -1;
  const fresh = list
    .filter((s) => ageHours(s.updated, now) <= st.maxAgeDays * 24)
    .sort((a, b) => dir * (a.price - b.price) || Date.parse(b.updated) - Date.parse(a.updated));
  const matches = fresh.filter((s) => (w.side === 'buy' ? s.price < w.threshold : s.price > w.threshold));
  const average = fresh.length ? fresh.reduce((n, x) => n + x.price, 0) / fresh.length : null;
  return { matches, best: fresh[0] ?? null, average, count: fresh.length, known: true };
}

export const watchRule = (w: Watch) =>
  `${w.side === 'buy' ? 'Buy price below' : 'Sell price above'} ${w.threshold.toLocaleString()} cr`;
