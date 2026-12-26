import { describe, expect, it } from 'vitest';
import { findOpportunities, newTrade, opportunityId, tradeProfit } from './trades';
import { DEFAULT_SETTINGS, type MarketData, type MarketStation } from './types';

const now = Date.parse('2026-01-02T00:00:00Z');
const st = (o: Partial<MarketStation>): MarketStation => ({
  name: 'S', system: 'A', x: 0, y: 0, z: 0, type: 'Coriolis Starport', largePads: 4, mediumPads: 2,
  distanceToArrival: 10, updated: '2026-01-01T12:00:00Z', price: 1000, supply: 50000, demand: 50000, ...o,
});
const data: MarketData = {
  generatedAt: '',
  commodities: {
    Gold: {
      buy: [st({ name: 'B', price: 9000, supply: 30000 })],
      sell: [st({ name: 'T', system: 'T', x: 100, price: 50000, demand: 10000 }), st({ name: 'U', system: 'U', x: 100, price: 50000, demand: 40000 })],
    },
  },
};

describe('trades', () => {
  it('filters by demand, radius and computes defaults', () => {
    const o = findOpportunities(data, DEFAULT_SETTINGS, now);
    expect(o).toHaveLength(1);
    expect(o[0].sell.name).toBe('U');
    expect(o[0].units).toBe(25000);
    expect(findOpportunities(data, { ...DEFAULT_SETTINGS, radiusLy: 50 }, now)).toHaveLength(0);
  });
  it('drops stale data and wrong pad sizes', () => {
    expect(findOpportunities(data, { ...DEFAULT_SETTINGS, maxAgeDays: 0.1 }, now)).toHaveLength(0);
    const noL: MarketData = { generatedAt: '', commodities: { Gold: { ...data.commodities.Gold, buy: [st({ largePads: 0, price: 9000 })] } } };
    expect(findOpportunities(noL, DEFAULT_SETTINGS, now)).toHaveLength(0);
    expect(findOpportunities(noL, { ...DEFAULT_SETTINGS, padSize: 'M' }, now)).toHaveLength(1);
  });
  it('splits profit three ways that sum to the total', () => {
    const o = findOpportunities(data, DEFAULT_SETTINGS, now)[0];
    const t = newTrade(o);
    expect(t.carrierBuyPrice).toBe(19000);
    expect(t.carrierSellPrice).toBe(40000);
    const p = tradeProfit(t);
    expect(p).toEqual({ loader: 250e6, unloader: 250e6, carrier: 525e6, total: 1025e6 });
    expect(p.total).toBe((50000 - 9000) * 25000);
  });
});

describe('discord', () => {
  it('formats load/unload messages', async () => {
    const { discordMessage } = await import('./discord');
    const t = newTrade(findOpportunities(data, DEFAULT_SETTINGS, now)[0]);
    const c = { carrierName: 'Foo', carrierId: 'ABC-123' };
    expect(discordMessage('load', t, c)).toBe('**Foo (ABC-123)** is loading **Gold** from **B** (L pads) in **A**. 10k/unit profit, 25k units');
    expect(discordMessage('unload', { ...t, units: 17500 }, c)).toBe('**Foo (ABC-123)** is unloading **Gold** to **U** (L pads) in **U**. 10k/unit profit, 17.5k units');
  });
});

describe('normalizeSettings', () => {
  it('migrates and drops legacy keys', async () => {
    const { normalizeSettings } = await import('./types');
    const s = normalizeSettings({ carrierRegistration: 'ABC-123', minStock: 40000, minLoaderProfit: 5000, radiusLy: 300 });
    expect(s).toMatchObject({ carrierId: 'ABC-123', minSupply: 40000, minDemand: 40000, radiusLy: 300 });
    expect('minLoaderProfit' in s).toBe(false);
    expect('carrierRegistration' in s).toBe(false);
  });
});

describe('opportunityId', () => {
  it('recovers the opportunity id from a trade id', () => {
    const [o] = findOpportunities(data, DEFAULT_SETTINGS, now);
    expect(opportunityId(newTrade(o))).toBe(o.id);
  });
});
