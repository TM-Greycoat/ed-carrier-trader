import { describe, expect, it } from 'vitest';
import { findOpportunities, groupOpportunities, newTrade, opportunityId, startingProfits, tradeProfit } from './trades';
import { computeStats } from './stats';
import { formatCarrierId, isValidCarrierId } from './carrier';
import { evaluateWatch, type Watch, type WatchData } from './watch';
import { availableCapacity, DEFAULT_SETTINGS, normalizeSettings, type MarketData, type MarketStation } from './types';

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

describe('sortTrades', () => {
  it('sorts by column and breaks ties newest first', async () => {
    const { sortTrades } = await import('./history');
    const base = newTrade(findOpportunities(data, DEFAULT_SETTINGS, now)[0]);
    const trades = [
      { ...base, id: 'old', units: 100, completedAt: '2026-01-01T00:00:00Z' },
      { ...base, id: 'new', units: 100, completedAt: '2026-02-01T00:00:00Z' },
      { ...base, id: 'big', units: 900, completedAt: '2025-01-01T00:00:00Z' },
    ];
    expect(sortTrades(trades, { key: 'date', dir: 'desc' }).map((t) => t.id)).toEqual(['new', 'old', 'big']);
    expect(sortTrades(trades, { key: 'units', dir: 'asc' }).map((t) => t.id)).toEqual(['new', 'old', 'big']);
    expect(sortTrades(trades, { key: 'profit', dir: 'desc' }).map((t) => t.id)).toEqual(['big', 'new', 'old']);
  });
});

describe('opportunityId', () => {
  it('recovers the opportunity id from a trade id', () => {
    const [o] = findOpportunities(data, DEFAULT_SETTINGS, now);
    expect(opportunityId(newTrade(o))).toBe(o.id);
  });
});

describe('evaluateWatch', () => {
  const stations = [st({ name: 'Cheap', price: 4000 }), st({ name: 'Mid', price: 4800 }), st({ name: 'Old', price: 3000, updated: '2025-12-01T00:00:00Z' })];
  const side = { stations, any: {}, L: { '25000': [0, 1, 2] } };
  const wd: WatchData = { generatedAt: '', commodities: { Silver: { updated: '', buy: side, sell: { stations: [], any: {}, L: {} } } } };
  const w: Watch = { id: '1', commodity: 'Silver', side: 'buy', threshold: 4500, pad: 'L', minStock: 25000 };
  it('returns fresh stations under the threshold', () => {
    const r = evaluateWatch(w, wd, DEFAULT_SETTINGS, now);
    expect(r.matches.map((s) => s.name)).toEqual(['Cheap']);
    expect(r.best?.name).toBe('Cheap');
  });
  it('reports unknown combinations', () => {
    expect(evaluateWatch({ ...w, pad: 'M' }, wd, DEFAULT_SETTINGS, now).known).toBe(false);
  });
});

describe('tradeState', () => {
  it('derives progress and warnings from live data', async () => {
    const { tradeState } = await import('./status');
    const t = { ...newTrade(findOpportunities(data, DEFAULT_SETTINGS, now)[0], new Date(now)), units: 1000 };
    const r = tradeState(t, {
      buy: { price: t.buy.price + 100, supply: 300, updated: '' },
      carrier: { supply: 100, demand: 400, updated: '2026-01-01T00:00:00Z' },
    });
    expect(r.loadPct).toBeCloseTo(0.6); // 1000 − 400 demand left
    expect(r.unloadPct).toBeCloseTo(0.5); // 600 loaded − 100 still in stock
    expect(r.bad).toMatchObject({ buyPrice: true, supply: true });
    expect(tradeState(t, undefined).loadPct).toBeNull();
  });
});

describe('computeLive', () => {
  it('flags stations missing from market and watch data, and falls back to watch data', async () => {
    const { computeLive } = await import('./live');
    const t = { ...newTrade(findOpportunities(data, DEFAULT_SETTINGS, now)[0], new Date(now)) };
    const empty: MarketData = { generatedAt: '', commodities: { Gold: { buy: [], sell: [] } } };
    const none = computeLive([t], empty, null, null, '')[t.id];
    expect(none.buyMissing && none.sellMissing).toBe(true);
    const watch: WatchData = { generatedAt: '', commodities: { Gold: { updated: '', sell: { stations: [], any: {}, L: {} }, buy: { stations: [t.buy], any: {}, L: {} } } } };
    const viaWatch = computeLive([t], empty, watch, null, '')[t.id];
    expect(viaWatch.buyMissing).toBe(false);
    expect(viaWatch.sellMissing).toBe(true);
  });
});

describe('carrier id', () => {
  it('formats while typing and validates', () => {
    expect(formatCarrierId('abc123')).toBe('ABC-123');
    expect(formatCarrierId('ab-c 1234567')).toBe('ABC-123');
    expect(formatCarrierId('ABC')).toBe('ABC');
    expect(isValidCarrierId('ABC-123')).toBe(true);
    expect(isValidCarrierId('ABC-12')).toBe(false);
  });
});

describe('computeStats', () => {
  const day = 864e5;
  const done = (ago: number, units: number, commodity = 'Gold') => ({
    ...newTrade(findOpportunities(data, DEFAULT_SETTINGS, now)[0], new Date(now)),
    commodity, units, status: 'complete' as const, startedAt: new Date(now - (ago + 1) * day).toISOString(), completedAt: new Date(now - ago * day).toISOString(),
  });
  it('filters by range and averages per day over a rolling 30 days', () => {
    const trades = [done(1, 1000), done(10, 1000), done(60, 1000)];
    const one = computeStats(trades, 'all', now).perTrade.total;
    expect(computeStats(trades, '7', now).count).toBe(1);
    expect(computeStats(trades, '30', now).count).toBe(2);
    expect(computeStats(trades, 'all', now).count).toBe(3);
    expect(computeStats(trades, '7', now).perDay30.total).toBeCloseTo((2 * one) / 30);
    expect(computeStats(trades, 'all', now).buckets.reduce((s, b) => s + b.total, 0)).toBeCloseTo(3 * one);
  });
});

describe('carrier margin and services', () => {
  it('splits what the margin leaves evenly in 1k steps within the slider range', () => {
    expect(startingProfits(81000, 20000)).toEqual({ load: 30000, unload: 30000 });
    expect(startingProfits(55000, 20000)).toEqual({ load: 17000, unload: 17000 });
    expect(startingProfits(30000, 20000)).toEqual({ load: 10000, unload: 10000 });
    const t = newTrade(findOpportunities(data, DEFAULT_SETTINGS, now)[0], new Date(now), 20000);
    expect([t.loadProfit, t.unloadProfit]).toEqual([10000, 10000]);
    expect(tradeProfit(t).carrier).toBe(21000 * 25000);
  });
  it('subtracts installed services from the trading capacity and feeds the trade size', () => {
    const settings = { ...DEFAULT_SETTINGS, carrierServices: ['refuel', 'shipyard'] };
    expect(availableCapacity(settings)).toBe(25000 - 500 - 3000);
    expect(findOpportunities(data, settings, now)[0].units).toBe(21500);
  });
  it('repairs invalid appearance settings', () => {
    const n = normalizeSettings({ theme: 'nope', tabsPosition: 'left', carrierServices: 'x', carrierMargin: -5 });
    expect([n.theme, n.tabsPosition, n.carrierServices, n.carrierMargin]).toEqual(['ember', 'top', [], 10000]);
  });
});

describe('groupOpportunities', () => {
  const multi: MarketData = {
    generatedAt: '',
    commodities: {
      Gold: {
        buy: [st({ name: 'B', price: 9000 }), st({ name: 'B2', price: 9500 })],
        sell: [st({ name: 'T', system: 'T', x: 100, price: 50000 }), st({ name: 'U', system: 'U', x: 200, price: 60000, demand: 30000 })],
      },
    },
  };
  it('merges routes sharing a buy station and lists each sell station once', () => {
    const opps = findOpportunities(multi, DEFAULT_SETTINGS, now);
    expect(opps).toHaveLength(4);
    const groups = groupOpportunities(opps);
    expect(groups).toHaveLength(2);
    expect(groups[0].buy.name).toBe('B');
    expect(groups[0].options.map((o) => o.sell.name)).toEqual(['U', 'T']);
  });
  it('orders sell stations by the chosen pairing rule', () => {
    const opps = findOpportunities(multi, DEFAULT_SETTINGS, now);
    expect(groupOpportunities(opps, 'distance')[0].options[0].sell.name).toBe('T');
    expect(groupOpportunities(opps, 'demand')[0].options[0].sell.name).toBe('T');
    expect(groupOpportunities(opps, 'perTonne')[0].options[0].sell.name).toBe('U');
  });
});

describe('watch augmented by trade routes', () => {
  const w: Watch = { id: 'w', commodity: 'Gold', side: 'buy', threshold: 9200, pad: 'L', minStock: 25000 };
  const wd: WatchData = {
    generatedAt: '',
    commodities: { Gold: { updated: '', sell: { stations: [], any: {}, L: {} }, buy: { stations: [st({ name: 'Old', price: 9800, updated: '2026-01-01T06:00:00Z' })], any: {}, L: { '25000': [0] } } } },
  };
  it('uses newer trade-route prices and adds stations the watch data lacks', () => {
    const r = evaluateWatch(w, wd, DEFAULT_SETTINGS, now, data);
    expect(r.best?.name).toBe('B');
    expect(r.matches.map((s) => s.name)).toEqual(['B']);
    expect(r.count).toBe(2);
    expect(r.average).toBe((9000 + 9800) / 2);
    const newer = { generatedAt: '', commodities: { Gold: { sell: [], buy: [st({ name: 'Old', price: 8000, supply: 100, updated: '2026-01-01T18:00:00Z' })] } } };
    expect(evaluateWatch(w, wd, DEFAULT_SETTINGS, now, newer).best).toBeNull(); // newer row no longer meets the supply filter
  });
  it('covers commodities the watch data does not have', () => {
    expect(evaluateWatch({ ...w, commodity: 'Gold' }, null, DEFAULT_SETTINGS, now, data).known).toBe(true);
    expect(evaluateWatch({ ...w, commodity: 'Tea' }, null, DEFAULT_SETTINGS, now, data).known).toBe(false);
  });
});
