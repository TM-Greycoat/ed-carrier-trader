import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Watchlist } from './Watchlist';
import { DEFAULT_SETTINGS, type MarketStation } from '../lib/types';
import type { Watch, WatchData } from '../lib/watch';

const station = (name: string, price: number): MarketStation => ({
  name, price, system: 'Sol', x: 0, y: 0, z: 0, type: 'Coriolis Starport',
  largePads: 4, mediumPads: 2, distanceToArrival: 10, supply: 50000, demand: 50000,
  updated: '2026-01-01T12:00:00Z',
});
const buy: Watch = { id: 'buy', commodity: 'Silver', side: 'buy', threshold: 4500, pad: 'L', minStock: 25000 };
const sell: Watch = { ...buy, id: 'sell', side: 'sell', threshold: 49000 };
const data: WatchData = {
  generatedAt: '2026-01-01T12:00:00Z',
  commodities: {
    Silver: {
      updated: '2026-01-01T12:00:00Z',
      buy: { stations: [station('Cheap Port', 4000)], any: {}, L: { '25000': [0] } },
      sell: { stations: [station('High Port', 50000)], any: {}, L: { '25000': [0] } },
    },
  },
};
const render = (watches: Watch[], marketData: WatchData | null = data) =>
  renderToStaticMarkup(<Watchlist watches={watches} data={marketData} settings={DEFAULT_SETTINGS} onChange={() => {}} />);

describe('combined watchlist cards', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-02T00:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('groups both sides and existing duplicate rules into one commodity card', () => {
    const html = render([buy, sell, { ...buy, id: 'another', threshold: 4200 }]);
    expect(html.match(/class="card watch-card"/g)).toHaveLength(1);
    expect(html).toContain('Buy below 4,500 cr');
    expect(html).toContain('Buy below 4,200 cr');
    expect(html).toContain('Sell above 49,000 cr');
    expect(html).toContain('Cheap Port');
    expect(html).toContain('High Port');
    expect(html).toContain('aria-label="Silver buy markets"');
    expect(html).toContain('aria-label="Silver sell markets"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
  });

  it('lights only the side with matching trades and keeps the other best market', () => {
    const html = render([buy, { ...sell, threshold: 51000 }]);
    expect(html.match(/watch-indicator hit/g)).toHaveLength(1);
    expect(html).toContain('No match');
    expect(html).toContain('threshold not met');
    expect(html).toContain('High Port');
  });

  it.each([
    { watch: buy, label: 'Sell best: 50,000 cr', market: 'High Port', side: 'sell' },
    { watch: sell, label: 'Buy best: 4,000 cr', market: 'Cheap Port', side: 'buy' },
  ])('shows the missing $side side best market using the saved filters', ({ watch, label, market, side }) => {
    const html = render([watch]);
    expect(html).toContain(label);
    expect(html).toContain(market);
    expect(html).toContain('Best market · threshold not set');
    expect(html).toContain(`Set ${side} threshold`);
    expect(html.match(/watch-indicator hit/g)).toHaveLength(1);
  });

  it('orders matches by price then latest update, showing 3 until expanded', () => {
    const at = (name: string, price: number, hour: number) => ({ ...station(name, price), updated: `2026-01-01T${hour}:00:00Z` });
    const stations = [at('Fourth', 4300, 12), at('Older', 4200, 10), at('Newer', 4200, 11), at('Best', 4000, 10), at('Fifth', 4400, 12)];
    const many: WatchData = { ...data, commodities: { Silver: { ...data.commodities.Silver, buy: { stations, any: {}, L: { '25000': [0, 1, 2, 3, 4] } } } } };
    const html = render([buy], many);
    expect(html.match(/Best<|Newer<|Older</g)).toEqual(['Best<', 'Newer<', 'Older<']);
    expect(html).not.toContain('Fourth');
    expect(html).toContain('+ 2 more matching markets');
    expect(html).toContain('aria-label="Coriolis Starport"');
  });

  it('does not light indicators or invent best prices when data is missing or stale', () => {
    for (const marketData of [null, data]) {
      vi.setSystemTime(new Date('2026-02-01T00:00:00Z'));
      const html = render([buy], marketData);
      expect(html).not.toContain('watch-indicator hit');
      expect(html).toContain('Sell best: unavailable');
      expect(html).not.toContain('High Port');
      expect(html).not.toContain('Cheap Port');
    }
  });
});
