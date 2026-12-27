// Temporary design-review tab: real active-trade cards fed with mock live data.
import { useState } from 'react';
import { DEFAULT_SETTINGS, type MarketStation, type Trade } from '../lib/types';
import type { LiveStatus } from '../lib/status';
import { Trades } from './Trades';

const ago = (mins: number) => new Date(Date.now() - mins * 60000).toISOString();
const station = (o: Partial<MarketStation>): MarketStation => ({
  name: 'Station', system: 'System', x: 0, y: 0, z: 0, type: 'Coriolis Starport', largePads: 6, mediumPads: 4,
  distanceToArrival: 500, updated: ago(90), price: 1000, supply: 50000, demand: 50000, ...o,
});
const trade = (id: string, commodity: string, buy: MarketStation, sell: MarketStation, units: number): Trade => ({
  id, commodity, buy, sell, distanceLy: 62.4, units, loadProfit: 10000, unloadProfit: 12000,
  carrierBuyPrice: buy.price + 10000, carrierSellPrice: sell.price - 12000, status: 'active', startedAt: ago(60 * 20),
});

const INITIAL: Trade[] = [
  trade('a', 'Silver', station({ name: 'Bhadaba Hub', system: 'Bhadaba', price: 4500, supply: 58000 }), station({ name: 'Kinesis Port', system: 'Lave', price: 49000 }), 18000),
  trade('b', 'Gold', station({ name: 'Powell Hub', system: 'Wolf 359', price: 8800 }), station({ name: 'Jameson Memorial', system: 'Shinrarta Dezhra', price: 52000 }), 25000),
  trade('c', 'Tritium', station({ name: 'Ohm City', system: 'Alioth', price: 41900 }), station({ name: 'Cleve Hub', system: 'Eotienses', price: 60500 }), 20000),
  trade('d', 'Palladium', station({ name: 'Old Outpost', system: 'Quiet', price: 13000 }), station({ name: 'Busy Port', system: 'Hub', price: 60000 }), 12000),
];

const LIVE: Record<string, LiveStatus> = {
  // warnings: buy price rose, sell demand below what is left to unload
  a: {
    carrierMatched: true,
    buy: { price: 4850, supply: 58000, updated: ago(12) },
    sell: { price: 49000, demand: 9200, updated: ago(35) },
    carrier: { supply: 4000, demand: 10000, updated: ago(35) },
  },
  // carrier has no recent market update
  b: {
    carrierMatched: true,
    buy: { price: 8800, supply: 40000, updated: ago(20) },
    sell: { price: 52000, demand: 60000, updated: ago(20) },
  },
  // station fell out of the top 30 and the watchlist data
  d: { buyMissing: true, sell: { price: 61000, demand: 30000, updated: ago(15) }, carrierMatched: true, carrierNote: 'Carrier market not yet updated.' },
  // healthy, fully loaded and part-unloaded
  c: {
    carrierMatched: true,
    buy: { price: 41900, supply: 30000, updated: ago(10) },
    sell: { price: 60500, demand: 45000, updated: ago(10) },
    carrier: { supply: 8000, demand: 0, updated: ago(240) },
  },
};

export function Previews() {
  const [trades, setTrades] = useState(INITIAL);
  return (
    <>
      <p className="muted">Temporary design review: active trade cards with mock live data. Tap the red triangle for the warning detail.</p>
      <Trades
        mode="active"
        trades={trades}
        settings={{ ...DEFAULT_SETTINGS, carrierName: 'Example Carrier', carrierId: 'ABC-123' }}
        live={LIVE}
        onChange={(t) => setTrades((p) => p.map((x) => (x.id === t.id ? t : x)))}
        onDelete={(id) => setTrades((p) => p.filter((x) => x.id !== id))}
      />
    </>
  );
}
