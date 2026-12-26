import type { Settings, Trade } from './types';

// 10000 -> "10k", 17500 -> "17.5k"
export const thousands = (n: number) => `${Math.round(n / 100) / 10}k`;

export function discordMessage(kind: 'load' | 'unload', t: Trade, s: Pick<Settings, 'carrierName' | 'carrierId'>): string {
  const station = kind === 'load' ? t.buy : t.sell;
  const profit = kind === 'load' ? t.carrierBuyPrice - t.buy.price : t.sell.price - t.carrierSellPrice;
  const name = s.carrierName || 'Carrier';
  const carrier = s.carrierId ? `${name} (${s.carrierId})` : name;
  const pads = station.largePads > 0 ? 'L' : 'M';
  return `**${carrier}** is ${kind === 'load' ? 'loading' : 'unloading'} **${t.commodity}** ${kind === 'load' ? 'from' : 'to'} **${station.name}** (${pads} pads) in **${station.system}**. ${thousands(profit)}/unit profit, ${thousands(t.units)} units`;
}
