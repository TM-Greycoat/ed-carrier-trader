import type { MarketStation, Settings } from './types';
import { ageHours } from './trades';

// Fixed tiers: they match the queries the data pipeline makes (pipeline/build-data.mjs).
export const STOCK_TIERS = [5000, 25000, 50000];

export interface Watch {
  id: string;
  commodity: string;
  side: 'buy' | 'sell'; // buy = a station sells to you cheaply (price below), sell = a station pays well (price above)
  threshold: number;
  pad: 'L' | 'M'; // M = medium or large
  minStock: number; // supply for buy watches, demand for sell watches
}

type Lists = Record<string, MarketStation[]>;
export interface WatchEntry {
  buy: { any: Lists; L: Lists };
  sell: { any: Lists; L: Lists };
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
  const list = data?.commodities[w.commodity]?.[w.side][w.pad === 'L' ? 'L' : 'any'][w.minStock];
  if (!list) return { matches: [], best: null, known: false };
  const fresh = list.filter((s) => ageHours(s.updated, now) <= st.maxAgeDays * 24);
  const matches = fresh.filter((s) => (w.side === 'buy' ? s.price < w.threshold : s.price > w.threshold));
  return { matches, best: fresh[0] ?? null, known: true };
}

export const watchRule = (w: Watch) =>
  `${w.side === 'buy' ? 'Buy price below' : 'Sell price above'} ${w.threshold.toLocaleString()} cr`;
