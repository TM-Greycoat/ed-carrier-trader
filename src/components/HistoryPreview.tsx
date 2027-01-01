// Temporary design-review tab: candidate History table formats fed with dummy completed trades.
import { useState } from 'react';
import { DEFAULT_SETTINGS, type MarketStation, type Trade } from '../lib/types';
import { inRange, RANGES, type Range } from '../lib/stats';
import { HistoryStats } from './HistoryStats';
import { HistoryTable, type TableVariant } from './HistoryTable';

const FORMATS: { key: TableVariant; label: string; note: string }[] = [
  { key: 'ledger', label: '1 · Ledger', note: 'Compact striped rows, all columns on one line (scrolls sideways on narrow screens).' },
  { key: 'cards', label: '2 · Row cards', note: 'Each trade is a separate panel; on mobile it wraps into a small card with no sideways scrolling.' },
  { key: 'ruled', label: '3 · Profit bars', note: 'Ruled table with a bar behind each profit to compare trades at a glance (scrolls sideways on narrow screens).' },
];

const DAY = 864e5;
const TYPES = ['Coriolis Starport', 'Orbis Starport', 'Ocellus Starport', 'Outpost', 'Asteroid base', 'Dodec Starport'];
const station = (name: string, system: string, price: number, type: string): MarketStation => ({
  name, system, x: 0, y: 0, z: 0, type, largePads: 6, mediumPads: 4, distanceToArrival: 500,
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
    id: `h${i}`, commodity, buy: station('Buy Hub', 'Bhadaba', buy, TYPES[i % TYPES.length]), sell: station('Sell Port', 'Lave', sell, TYPES[(i + 1) % TYPES.length]), distanceLy: 62.4, units,
    carrierBuyPrice: buy + 10000, carrierSellPrice: sell - 10000 - Math.round(margin * 0.02), loadProfit: 10000, unloadProfit: 10000,
    status: 'complete', startedAt: new Date(done - took * DAY).toISOString(), completedAt: new Date(done).toISOString(),
  };
};

export function HistoryPreview() {
  const [trades, setTrades] = useState(DUMMY.map(trade));
  const [format, setFormat] = useState(FORMATS[0]);
  const [range, setRange] = useState<Range>('30');
  const done = trades.filter((t) => t.status === 'complete');
  return (
    <>
      <p className="muted">Temporary design review: 3 History table formats with dummy trades. Restore and delete only affect this preview.</p>
      <span className="seg range" role="group" aria-label="Table format">
        {FORMATS.map((f) => <button key={f.key} className={format === f ? 'on' : ''} aria-pressed={format === f} onClick={() => setFormat(f)}>{f.label}</button>)}
      </span>
      <p className="hint">{format.note}</p>
      <span className="seg range" role="group" aria-label="History range">
        {RANGES.map((r) => <button key={r.key} className={range === r.key ? 'on' : ''} onClick={() => setRange(r.key)}>{r.label}</button>)}
      </span>
      <HistoryStats trades={done} range={range} />
      <HistoryTable
        variant={format.key}
        trades={inRange(done, range)}
        settings={DEFAULT_SETTINGS}
        onChange={(t) => setTrades((p) => p.map((x) => (x.id === t.id ? t : x)))}
        onDelete={(id) => setTrades((p) => p.filter((x) => x.id !== id))}
      />
    </>
  );
}
