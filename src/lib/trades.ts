import type { MarketData, MarketStation, Opportunity, Settings, Trade } from './types';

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
  const minSpread = st.minLoaderProfit + st.minUnloaderProfit;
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
        const units = defaultUnits(st.carrierCapacity, b, s);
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

export function newTrade(o: Opportunity, st: Settings, now = new Date()): Trade {
  return {
    id: `${o.id}@${now.getTime()}`,
    commodity: o.commodity,
    buy: o.buy,
    sell: o.sell,
    distanceLy: o.distanceLy,
    units: o.units,
    loadProfit: st.minLoaderProfit,
    unloadProfit: st.minUnloaderProfit,
    carrierBuyPrice: o.buy.price + st.minLoaderProfit,
    carrierSellPrice: o.sell.price - st.minUnloaderProfit,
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
