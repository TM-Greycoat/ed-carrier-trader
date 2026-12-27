import type { MarketData, MarketStation, Trade } from './types';
import type { WatchData } from './watch';
import type { LiveStatus } from './status';

export interface CarrierData {
  generatedAt: string;
  carriers: Record<string, { name: string; system: string; updated: string | null; market: Record<string, { supply: number; demand: number }> }>;
}

// Freshest copy of a station's figures for one side of a commodity, from the top-30 lists first and then the watchlist pool.
function findStation(commodity: string, side: 'buy' | 'sell', s: MarketStation, market: MarketData | null, watch: WatchData | null): MarketStation | null {
  const same = (x: MarketStation) => x.name === s.name && x.system === s.system;
  const found = [
    ...(market?.commodities[commodity]?.[side] ?? []).filter(same),
    ...(watch?.commodities[commodity]?.[side]?.stations ?? []).filter(same),
  ];
  return found.reduce<MarketStation | null>((best, x) => (!best || Date.parse(x.updated) > Date.parse(best.updated) ? x : best), null);
}

export function computeLive(trades: Trade[], market: MarketData | null, watch: WatchData | null, carriers: CarrierData | null, carrierId: string): Record<string, LiveStatus> {
  if (!market) return {};
  const id = carrierId.trim().toUpperCase();
  const carrier = id ? carriers?.carriers[id] : undefined;
  let carrierNote: string | undefined;
  if (!id) carrierNote = 'Carrier progress unknown: set your carrier ID in Settings.';
  else if (!carriers) carrierNote = 'Carrier progress unknown: carrier data not loaded.';
  else if (!carrier) carrierNote = `Carrier progress unknown: ${id} isn't in the tracked data yet. It is registered automatically and appears after a refresh or two; if it never does, check the ID.`;

  const out: Record<string, LiveStatus> = {};
  for (const t of trades) {
    if (t.status !== 'active') continue;
    const b = findStation(t.commodity, 'buy', t.buy, market, watch);
    const s = findStation(t.commodity, 'sell', t.sell, market, watch);
    const row = carrier?.market[t.commodity];
    out[t.id] = {
      buy: b ? { price: b.price, supply: b.supply, updated: b.updated } : undefined,
      sell: s ? { price: s.price, demand: s.demand, updated: s.updated } : undefined,
      buyMissing: !b,
      sellMissing: !s,
      carrierMatched: !!carrier,
      carrier: row && carrier?.updated ? { supply: row.supply, demand: row.demand <= 1 ? 0 : row.demand, updated: carrier.updated } : undefined,
      carrierNote: carrierNote ?? (!carrier?.updated
        ? 'No recent carrier market update (needs a pilot docked with EDMC/EDDN)'
        : !row ? `The carrier's market has no ${t.commodity} entry (no orders posted yet, or all finished), so progress is unknown.` : undefined),
    };
  }
  return out;
}
