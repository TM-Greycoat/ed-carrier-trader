import type { MarketStation, Settings } from './types';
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
  known: boolean; // false when the pipeline has no data for this combination
}

export function evaluateWatch(w: Watch, data: WatchData | null, st: Settings, now = Date.now()): WatchResult {
  const side = data?.commodities[w.commodity]?.[w.side];
  const idx = side?.[w.pad === 'L' ? 'L' : 'any'][w.minStock];
  if (!side || !idx) return { matches: [], best: null, known: false };
  const list = idx.map((i) => side.stations[i]);
  // best price first; equal prices by most recently updated
  const dir = w.side === 'buy' ? 1 : -1;
  const fresh = list
    .filter((s) => ageHours(s.updated, now) <= st.maxAgeDays * 24)
    .sort((a, b) => dir * (a.price - b.price) || Date.parse(b.updated) - Date.parse(a.updated));
  const matches = fresh.filter((s) => (w.side === 'buy' ? s.price < w.threshold : s.price > w.threshold));
  return { matches, best: fresh[0] ?? null, known: true };
}

export const watchRule = (w: Watch) =>
  `${w.side === 'buy' ? 'Buy price below' : 'Sell price above'} ${w.threshold.toLocaleString()} cr`;
