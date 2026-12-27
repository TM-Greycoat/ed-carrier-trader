// Temporary design-review tab: the real History view fed with dummy completed trades.
import { useState } from 'react';
import { DEFAULT_SETTINGS, type MarketStation, type Trade } from '../lib/types';
import { History } from './History';

const DAY = 864e5;
const station = (name: string, system: string, price: number): MarketStation => ({
  name, system, x: 0, y: 0, z: 0, type: 'Coriolis Starport', largePads: 6, mediumPads: 4, distanceToArrival: 500,
  updated: new Date().toISOString(), price, supply: 50000, demand: 50000,
});
const DUMMY: [string, number, number, number, number, number][] = [
  // commodity, buy, sell, units, days ago completed, days it took
  ['Silver', 4500, 49000, 18000, 1, 2], ['Gold', 8800, 52000, 25000, 3, 3], ['Tritium', 41900, 60500, 20000, 5, 1],
  ['Silver', 5200, 48000, 25000, 8, 2], ['Palladium', 13000, 60000, 12000, 11, 4], ['Gold', 9100, 51000, 25000, 15, 2],
  ['Agronomic Treatment', 3200, 26000, 25000, 19, 3], ['Silver', 4800, 47000, 22000, 24, 2], ['Tritium', 42500, 61000, 25000, 29, 1],
  ['Gold', 8500, 53000, 25000, 38, 3], ['Silver', 5000, 49500, 25000, 52, 2], ['Palladium', 12500, 59000, 15000, 67, 5],
  ['Agronomic Treatment', 3600, 25500, 20000, 81, 3], ['Gold', 9000, 50000, 25000, 96, 2],
];
const trade = ([commodity, buy, sell, units, ago, took]: (typeof DUMMY)[number], i: number): Trade => {
  const done = Date.now() - ago * DAY;
  const margin = sell - buy;
  return {
    id: `h${i}`, commodity, buy: station('Buy Hub', 'Bhadaba', buy), sell: station('Sell Port', 'Lave', sell), distanceLy: 62.4, units,
    carrierBuyPrice: buy + 10000, carrierSellPrice: sell - 10000 - Math.round(margin * 0.02), loadProfit: 10000, unloadProfit: 10000,
    status: 'complete', startedAt: new Date(done - took * DAY).toISOString(), completedAt: new Date(done).toISOString(),
  };
};

export function HistoryPreview() {
  const [trades, setTrades] = useState(DUMMY.map(trade));
  return (
    <>
      <p className="muted">Temporary design review: History with dummy completed trades (14 trades over ~100 days).</p>
      <History
        trades={trades}
        settings={DEFAULT_SETTINGS}
        onChange={(t) => setTrades((p) => p.map((x) => (x.id === t.id ? t : x)))}
        onDelete={(id) => setTrades((p) => p.filter((x) => x.id !== id))}
      />
    </>
  );
}
