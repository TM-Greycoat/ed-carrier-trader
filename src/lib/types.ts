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
  tabsPosition: 'top' | 'bottom';
  carrierMargin: number; // carrier profit per tonne the starting load/unload prices aim for
  theme: ThemeKey;
  carrierServices: string[]; // keys of CARRIER_SERVICES installed on the carrier
}

export const THEMES = [
  { key: 'ember', label: 'Ember', blurb: 'Dark with the classic orange', colour: '#ff7100' },
  { key: 'deepspace', label: 'Deep Space', blurb: 'Navy blue with a sky accent', colour: '#38bdf8' },
  { key: 'verdant', label: 'Verdant', blurb: 'Forest dark with lime', colour: '#a3e635' },
  { key: 'nebula', label: 'Nebula', blurb: 'Deep purple with violet', colour: '#c084fc' },
  { key: 'daylight', label: 'Daylight', blurb: 'Light, for bright rooms', colour: '#c2410c' },
] as const;
export type ThemeKey = (typeof THEMES)[number]['key'];

// Cargo space each fleet carrier service takes up (community figures; suspended services still use the space).
export const CARRIER_SERVICES = [
  { key: 'refuel', label: 'Refuel', tonnes: 500 },
  { key: 'repair', label: 'Repair', tonnes: 180 },
  { key: 'rearm', label: 'Rearm', tonnes: 250 },
  { key: 'redemption', label: 'Redemption Office', tonnes: 100 },
  { key: 'shipyard', label: 'Shipyard', tonnes: 3000 },
  { key: 'outfitting', label: 'Outfitting', tonnes: 1750 },
  { key: 'cartographics', label: 'Universal Cartographics', tonnes: 120 },
  { key: 'genomics', label: 'Vista Genomics', tonnes: 120 },
  { key: 'pioneer', label: 'Pioneer Supplies', tonnes: 120 },
  { key: 'bar', label: 'Concourse Bar', tonnes: 250 },
] as const;

/** Cargo space left for trading once the installed services are accounted for. */
export const availableCapacity = (s: Pick<Settings, 'carrierCapacity' | 'carrierServices'>) =>
  Math.max(0, s.carrierCapacity - CARRIER_SERVICES.filter((x) => s.carrierServices.includes(x.key)).reduce((n, x) => n + x.tonnes, 0));

export const DEFAULT_SETTINGS: Settings = {
  carrierName: '',
  carrierId: '',
  carrierCapacity: 25000,
  radiusLy: 500,
  minSupply: 25000,
  minDemand: 25000,
  padSize: 'L',
  maxAgeDays: 3,
  tabsPosition: 'top',
  carrierMargin: 10000,
  theme: 'ember',
  carrierServices: [],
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
  if (!THEMES.some((t) => t.key === out.theme)) out.theme = DEFAULT_SETTINGS.theme;
  if (out.tabsPosition !== 'top' && out.tabsPosition !== 'bottom') out.tabsPosition = DEFAULT_SETTINGS.tabsPosition;
  if (!Array.isArray(out.carrierServices)) out.carrierServices = [];
  if (typeof out.carrierMargin !== 'number' || !(out.carrierMargin >= 0)) out.carrierMargin = DEFAULT_SETTINGS.carrierMargin;
  return out as unknown as Settings;
}
