import type { Trade } from './types';
import { tradeProfit } from './trades';

export type SortKey = 'date' | 'commodity' | 'units' | 'buy' | 'sell' | 'profit' | 'carrier';
export interface Sort { key: SortKey; dir: 'asc' | 'desc' }

const VALUE: Record<SortKey, (t: Trade) => number | string> = {
  date: (t) => Date.parse(t.completedAt ?? t.startedAt),
  commodity: (t) => t.commodity,
  units: (t) => t.units,
  buy: (t) => t.buy.price,
  sell: (t) => t.sell.price,
  profit: (t) => tradeProfit(t).total,
  carrier: (t) => tradeProfit(t).carrier,
};

// Ties are shown newest first.
export function sortTrades(trades: Trade[], { key, dir }: Sort): Trade[] {
  const value = VALUE[key];
  return [...trades].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    const order = typeof x === 'string' ? x.localeCompare(y as string) : x - (y as number);
    return (dir === 'asc' ? order : -order) || (VALUE.date(b) as number) - (VALUE.date(a) as number);
  });
}
