import type { Trade } from './types';
import { tradeProfit } from './trades';

export type Range = '7' | '30' | '90' | 'all';
export const RANGES: { key: Range; label: string }[] = [
  { key: '7', label: '7 days' },
  { key: '30', label: '30 days' },
  { key: '90', label: '90 days' },
  { key: 'all', label: 'All time' },
];

const DAY = 864e5;
export interface Split { total: number; loader: number; carrier: number; unloader: number }
const zero = (): Split => ({ total: 0, loader: 0, carrier: 0, unloader: 0 });
const add = (a: Split, b: Split): Split => ({ total: a.total + b.total, loader: a.loader + b.loader, carrier: a.carrier + b.carrier, unloader: a.unloader + b.unloader });
const scale = (a: Split, f: number): Split => ({ total: a.total * f, loader: a.loader * f, carrier: a.carrier * f, unloader: a.unloader * f });

export const completedTime = (t: Trade) => Date.parse(t.completedAt ?? t.startedAt);

export function inRange(trades: Trade[], range: Range, now = Date.now()): Trade[] {
  const done = trades.filter((t) => t.status === 'complete');
  return range === 'all' ? done : done.filter((t) => completedTime(t) >= now - Number(range) * DAY);
}

export interface Stats {
  count: number;
  tonnes: number;
  sum: Split;
  perTrade: Split;
  perDay30: Split; // rolling 30 days, independent of the range filter
  best: { trade: Trade; profit: Split } | null;
  avgDurationHours: number | null;
  buckets: { start: number; total: number }[];
  commodities: { name: string; total: number; count: number }[];
}

export function computeStats(all: Trade[], range: Range, now = Date.now()): Stats {
  const trades = inRange(all, range, now);
  const profits = trades.map((t) => ({ t, p: tradeProfit(t) }));
  const sum = profits.reduce((s, { p }) => add(s, p), zero());
  const last30 = inRange(all, '30', now).reduce((s, t) => add(s, tradeProfit(t)), zero());
  const best = profits.reduce<Stats['best']>((b, { t, p }) => (!b || p.total > b.profit.total ? { trade: t, profit: p } : b), null);
  const durations = trades.filter((t) => t.completedAt).map((t) => Date.parse(t.completedAt!) - Date.parse(t.startedAt));

  const bucketDays = range === '7' ? 1 : 7;
  const n = range === '7' ? 7 : range === '30' ? 5 : range === '90' ? 13 : 12;
  const buckets = Array.from({ length: n }, (_, i) => ({ start: now - (n - i) * bucketDays * DAY, total: 0 }));
  for (const { t, p } of profits) {
    const i = n - 1 - Math.floor((now - completedTime(t)) / (bucketDays * DAY));
    if (i >= 0 && i < n) buckets[i].total += p.total;
  }

  const byCommodity = new Map<string, { total: number; count: number }>();
  for (const { t, p } of profits) {
    const c = byCommodity.get(t.commodity) ?? { total: 0, count: 0 };
    byCommodity.set(t.commodity, { total: c.total + p.total, count: c.count + 1 });
  }
  return {
    count: trades.length,
    tonnes: trades.reduce((s, t) => s + t.units, 0),
    sum,
    perTrade: trades.length ? scale(sum, 1 / trades.length) : zero(),
    perDay30: scale(last30, 1 / 30),
    best,
    avgDurationHours: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length / 36e5 : null,
    buckets,
    commodities: [...byCommodity].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.total - a.total).slice(0, 5),
  };
}
