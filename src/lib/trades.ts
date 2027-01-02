import { availableCapacity, MAX_HAULER_PROFIT, MIN_HAULER_PROFIT, type MarketData, type MarketStation, type Opportunity, type Settings, type Trade } from './types';

export const dist = (a: MarketStation, b: MarketStation) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export const ageHours = (iso: string, now = Date.now()) => (now - Date.parse(iso)) / 36e5;

export function stationOk(s: MarketStation, st: Settings, now = Date.now()): boolean {
  const pads = st.padSize === 'L' ? s.largePads : s.largePads + s.mediumPads;
  return pads > 0 && ageHours(s.updated, now) <= st.maxAgeDays * 24;
}

export const defaultUnits = (capacity: number, buy: MarketStation, sell: MarketStation) =>
  Math.max(0, Math.min(capacity, buy.supply, sell.demand));

export function findOpportunities(data: MarketData, st: Settings, now = Date.now()): Opportunity[] {
  const out: Opportunity[] = [];
  const minSpread = MIN_HAULER_PROFIT * 2;
  for (const [commodity, { buy, sell }] of Object.entries(data.commodities)) {
    const buys = buy.filter((s) => stationOk(s, st, now) && s.supply >= st.minSupply);
    const sells = sell.filter((s) => stationOk(s, st, now) && s.demand >= st.minDemand);
    for (const b of buys) {
      for (const s of sells) {
        const spread = s.price - b.price;
        if (spread < minSpread) continue;
        const d = dist(b, s);
        if (b.name === s.name && b.system === s.system) continue;
        if (d > st.radiusLy) continue;
        const units = defaultUnits(availableCapacity(st), b, s);
        out.push({
          id: `${commodity}|${b.system}/${b.name}|${s.system}/${s.name}`,
          commodity,
          buy: b,
          sell: s,
          distanceLy: d,
          profitPerTonne: spread,
          units,
          totalProfit: spread * units,
        });
      }
    }
  }
  return out.sort((a, b) => b.totalProfit - a.totalProfit);
}

/**
 * Starting hauler profits per tonne: whatever the spread leaves after the carrier's margin is split evenly between
 * loader and unloader, in 1k steps and within the slider range.
 */
export function startingProfits(spread: number, margin: number): { load: number; unload: number } {
  const each = Math.floor((spread - margin) / 2 / 1000) * 1000;
  const v = Math.min(MAX_HAULER_PROFIT, Math.max(MIN_HAULER_PROFIT, each));
  return { load: v, unload: v };
}

export type Pairing = 'profit' | 'perTonne' | 'distance' | 'demand' | 'fresh';
export const PAIRINGS: { key: Pairing; label: string }[] = [
  { key: 'profit', label: 'Total profit' },
  { key: 'perTonne', label: 'Profit per tonne' },
  { key: 'distance', label: 'Closest' },
  { key: 'demand', label: 'Most demand' },
  { key: 'fresh', label: 'Freshest data' },
];
const PAIRING_ORDER: Record<Pairing, (a: Opportunity, b: Opportunity) => number> = {
  profit: (a, b) => b.totalProfit - a.totalProfit,
  perTonne: (a, b) => b.profitPerTonne - a.profitPerTonne,
  distance: (a, b) => a.distanceLy - b.distanceLy,
  demand: (a, b) => b.sell.demand - a.sell.demand,
  fresh: (a, b) => Date.parse(b.sell.updated) - Date.parse(a.sell.updated),
};

export interface OpportunityGroup {
  key: string; // commodity + buy station
  commodity: string;
  buy: MarketStation;
  options: Opportunity[]; // one per distinct sell station, best pairing first
}

/** Merges routes that share a commodity and buy station into one group listing each sell station once. */
export function groupOpportunities(opps: Opportunity[], pairing: Pairing = 'profit'): OpportunityGroup[] {
  const groups = new Map<string, OpportunityGroup>();
  for (const o of opps) {
    const key = `${o.commodity}|${o.buy.system}/${o.buy.name}`;
    const g = groups.get(key) ?? { key, commodity: o.commodity, buy: o.buy, options: [] };
    if (!g.options.some((x) => x.sell.name === o.sell.name && x.sell.system === o.sell.system)) g.options.push(o);
    groups.set(key, g);
  }
  const order = PAIRING_ORDER[pairing];
  const out = [...groups.values()];
  for (const g of out) g.options.sort((a, b) => order(a, b) || b.totalProfit - a.totalProfit);
  return out.sort((a, b) => b.options[0].totalProfit - a.options[0].totalProfit);
}

// Trade ids are `<opportunity id>@<timestamp>`; this recovers the opportunity id.
export const opportunityId = (t: Pick<Trade, 'id'>) => t.id.slice(0, t.id.lastIndexOf('@'));

export function newTrade(o: Opportunity, now = new Date(), margin?: number): Trade {
  const { load, unload } = margin == null ? { load: MIN_HAULER_PROFIT, unload: MIN_HAULER_PROFIT } : startingProfits(o.profitPerTonne, margin);
  return {
    id: `${o.id}@${now.getTime()}`,
    commodity: o.commodity,
    buy: o.buy,
    sell: o.sell,
    distanceLy: o.distanceLy,
    units: o.units,
    loadProfit: load,
    unloadProfit: unload,
    carrierBuyPrice: o.buy.price + load,
    carrierSellPrice: o.sell.price - unload,
    status: 'active',
    startedAt: now.toISOString(),
  };
}

export function tradeProfit(t: Pick<Trade, 'buy' | 'sell' | 'units' | 'carrierBuyPrice' | 'carrierSellPrice'>) {
  const loader = (t.carrierBuyPrice - t.buy.price) * t.units;
  const unloader = (t.sell.price - t.carrierSellPrice) * t.units;
  const carrier = (t.carrierSellPrice - t.carrierBuyPrice) * t.units;
  return { loader, unloader, carrier, total: loader + unloader + carrier };
}
