import type { Trade } from './types';
import { num } from './format';

// Latest market data for an active trade's stations and the carrier's own market entry.
export interface LiveStatus {
  buy?: { price: number; supply: number; updated: string };
  sell?: { price: number; demand: number; updated: string };
  // carrier's order book for the commodity; undefined = no recent carrier update (unknown)
  carrier?: { supply: number; demand: number; updated: string };
  // station absent from every published list (top-30 routes and watchlist): current figures are unknown
  buyMissing?: boolean;
  sellMissing?: boolean;
  carrierMatched?: boolean; // the user's carrier ID is one the pipeline tracks; progress UI is hidden otherwise
  carrierNote?: string; // why carrier progress is unknown (not configured, not tracked, ...)
}

export interface TradeState {
  loadPct: number | null; // null = unknown
  unloadPct: number | null;
  carrierUpdated: string | null;
  unknown: { buy: boolean; sell: boolean };
  carrierNote: string | null;
  carrierMatched: boolean;
  bad: { buyPrice: boolean; supply: boolean; sellPrice: boolean; demand: boolean };
  warnings: string[];
}

const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

export function tradeState(t: Trade, live: LiveStatus | undefined): TradeState {
  const units = Math.max(1, t.units);
  const c = live?.carrier;
  // The carrier's buy order (demand) shrinks as loads arrive; what it then holds in stock (supply) shrinks as unloads leave.
  const loaded = c ? clamp(units - c.demand, units) : 0;
  const unloaded = c ? clamp(loaded - c.supply, units) : 0;
  const loadLeft = units - loaded;
  const unloadLeft = units - unloaded;

  const bad = { buyPrice: false, supply: false, sellPrice: false, demand: false };
  const warnings: string[] = [];
  if (live?.buyMissing) warnings.push('Buy station is no longer in the latest price lists (outside the top 30 and the watchlist data), so its current price and supply are unknown. Check in game.');
  if (live?.sellMissing) warnings.push('Sell station is no longer in the latest price lists (outside the top 30 and the watchlist data), so its current price and demand are unknown. Check in game.');
  if (live?.buy) {
    if (live.buy.price > t.buy.price) {
      bad.buyPrice = true;
      warnings.push(`Buy price rose from ${num(t.buy.price)} to ${num(live.buy.price)} cr (loader profit −${num(live.buy.price - t.buy.price)} cr/t).`);
    }
    if (loadLeft > 0 && live.buy.supply < loadLeft) {
      bad.supply = true;
      warnings.push(`Buy supply (${num(live.buy.supply)} t) is below the ${num(loadLeft)} t still to load.`);
    }
  }
  if (live?.sell) {
    if (live.sell.price < t.sell.price) {
      bad.sellPrice = true;
      warnings.push(`Sell price fell from ${num(t.sell.price)} to ${num(live.sell.price)} cr (unloader profit −${num(t.sell.price - live.sell.price)} cr/t).`);
    }
    if (unloadLeft > 0 && live.sell.demand < unloadLeft) {
      bad.demand = true;
      warnings.push(`Sell demand (${num(live.sell.demand)} t) is below the ${num(unloadLeft)} t still to unload.`);
    }
  }
  return {
    loadPct: c ? loaded / units : null,
    unloadPct: c ? unloaded / units : null,
    carrierUpdated: c?.updated ?? null,
    unknown: { buy: !!live?.buyMissing, sell: !!live?.sellMissing },
    carrierNote: live?.carrierNote ?? null,
    carrierMatched: !!live?.carrierMatched,
    bad,
    warnings,
  };
}
