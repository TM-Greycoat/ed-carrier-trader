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
  carrierRegistration: string;
  carrierCapacity: number;
  radiusLy: number;
  minLoaderProfit: number; // cr per tonne
  minUnloaderProfit: number; // cr per tonne
  minStock: number; // supply / demand floor
  padSize: 'L' | 'M';
  maxAgeDays: number;
}

export const DEFAULT_SETTINGS: Settings = {
  carrierName: '',
  carrierRegistration: '',
  carrierCapacity: 25000,
  radiusLy: 500,
  minLoaderProfit: 10000,
  minUnloaderProfit: 10000,
  minStock: 25000,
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
  status: 'active' | 'complete';
  startedAt: string;
  completedAt?: string;
}
