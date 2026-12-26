export interface MarketStation {
  name: string;
  system: string;
  x: number;
  y: number;
  z: number;
  type: string;
  largePads: number;
  mediumPads: number;
  distanceToArrival: number | null;
  updated: string; // ISO timestamp of market data
  price: number;
  supply: number;
  demand: number;
}

export interface CommodityData {
  buy: MarketStation[]; // cheapest places to buy (supply)
  sell: MarketStation[]; // highest paying places to sell (demand)
}

export interface MarketData {
  generatedAt: string;
  commodities: Record<string, CommodityData>;
}

export interface Settings {
  carrierName: string;
  carrierId: string;
  carrierCapacity: number;
  radiusLy: number;
  minSupply: number;
  minDemand: number;
  padSize: 'L' | 'M';
  maxAgeDays: number;
}

export const DEFAULT_SETTINGS: Settings = {
  carrierName: '',
  carrierId: '',
  carrierCapacity: 25000,
  radiusLy: 500,
  minSupply: 25000,
  minDemand: 25000,
  padSize: 'L',
  maxAgeDays: 3,
};

export interface Opportunity {
  id: string;
  commodity: string;
  buy: MarketStation;
  sell: MarketStation;
  distanceLy: number;
  profitPerTonne: number; // sell.price - buy.price
  units: number;
  totalProfit: number;
}

export interface Trade {
  id: string;
  commodity: string;
  buy: MarketStation;
  sell: MarketStation;
  distanceLy: number;
  units: number;
  carrierBuyPrice: number; // price the carrier pays the loader
  carrierSellPrice: number; // price the carrier charges the unloader
  loadProfit?: number; // recommended loader profit per tonne (slider)
  unloadProfit?: number; // recommended unloader profit per tonne (slider)
  status: 'active' | 'complete';
  startedAt: string;
  completedAt?: string;
}

// Recommended carrier profit per tonne for loaders/unloaders (adjusted per trade with sliders)
export const MIN_HAULER_PROFIT = 10000;
export const MAX_HAULER_PROFIT = 30000;

// Accepts saved/imported settings from any app version and returns only current keys.
export function normalizeSettings(raw: Record<string, unknown> | undefined | null): Settings {
  const r = { ...(raw ?? {}) } as Record<string, unknown>;
  if (r.carrierId === undefined && typeof r.carrierRegistration === 'string') r.carrierId = r.carrierRegistration;
  if (typeof r.minStock === 'number') {
    r.minSupply ??= r.minStock;
    r.minDemand ??= r.minStock;
  }
  const out = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
  for (const k of Object.keys(DEFAULT_SETTINGS)) if (r[k] !== undefined) out[k] = r[k];
  return out as unknown as Settings;
}
