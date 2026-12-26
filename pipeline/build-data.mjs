// Fetches commodity-price station lists from Spansh and writes public/data/market.json.
// Runs on GitHub Actions (Spansh has no CORS headers, so browsers can't call it directly).
import { mkdirSync, writeFileSync } from 'node:fs';

const API = 'https://spansh.co.uk/api/stations/search';
const UA = 'ed-carrier-trader (https://github.com/TM-Greycoat/ed-carrier-trader)';
const PAGES = process.env.PAGES_URL || 'https://ed-carrier-trader.pages.dev/';
const SHORTLIST_MAX_AGE_H = Number(process.env.SHORTLIST_MAX_AGE_H || 6);
const TOP_COMMODITIES = Number(process.env.TOP_COMMODITIES || 25);
const PER_SIDE = Number(process.env.PER_SIDE || 30);
const MIN_STOCK = 10000; // client applies the user's own (higher) threshold
const MAX_AGE_DAYS = 7;
const TYPES = ['Coriolis Starport', 'Orbis Starport', 'Ocellus Starport', 'Outpost', 'Asteroid base', 'Dodec Starport'];

// Watchlist lookups: the best few stations per commodity for each pad/stock combination the app offers.
const WATCH_TIERS = [5000, 25000, 50000];
const WATCH_PER_LIST = 5;
const WATCH_MAX_AGE_DAYS = 3;
const WATCH_REBUILD_MIN = Number(process.env.WATCH_REBUILD_MIN || 50);
const WATCH_SKIP_CATEGORIES = new Set(['Minerals', 'Salvage']); // mined-only / not carrier trade goods

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function search({ commodity, side, size, minStock = MIN_STOCK, largeOnly = false, maxAgeDays = MAX_AGE_DAYS }) {
  const since = new Date(Date.now() - maxAgeDays * 864e5).toISOString();
  const stock = { comparison: '<=>', value: [minStock, 1e9] };
  const filters = {
    distance: { min: '0', max: '2000' },
    type: { value: TYPES },
    market_updated_at: { comparison: '>=', value: since },
  };
  let sort;
  if (commodity) {
    filters.market = [{ name: commodity, [side === 'buy' ? 'supply' : 'demand']: stock }];
    sort = [side === 'buy' ? { market_buy_price: [{ name: commodity, direction: 'asc' }] } : { market_sell_price: [{ name: commodity, direction: 'desc' }] }];
  }
  if (largeOnly || !commodity) filters.has_large_pad = { value: true };
  const body = { reference_system: 'Sol', filters, size, page: 0, ...(sort && { sort }) };
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      await sleep(250);
      return json.results ?? [];
    } catch (e) {
      if (attempt >= 3) throw e;
      await sleep(2000 * attempt);
    }
  }
}

const toStation = (s, commodity, side) => {
  const row = (s.market || []).find((m) => m.commodity === commodity);
  if (!row) return null;
  return {
    name: s.name,
    system: s.system_name,
    x: s.system_x,
    y: s.system_y,
    z: s.system_z,
    type: s.type,
    largePads: s.large_pads ?? 0,
    mediumPads: s.medium_pads ?? 0,
    distanceToArrival: s.distance_to_arrival ?? null,
    updated: s.market_updated_at,
    price: side === 'buy' ? row.buy_price : row.sell_price,
    supply: row.supply,
    demand: row.demand,
  };
};

async function previousShortlist() {
  try {
    const r = await fetch(`${PAGES}data/shortlist.json`, { headers: { 'User-Agent': UA } });
    if (!r.ok) return null;
    const j = await r.json();
    const ageH = (Date.now() - Date.parse(j.generatedAt)) / 36e5;
    return ageH < SHORTLIST_MAX_AGE_H && j.commodities?.length ? j : null;
  } catch {
    return null;
  }
}

async function buildShortlist() {
  console.log('Building commodity shortlist');
  const stations = await search({ size: 20 });
  const names = new Set();
  for (const s of stations) for (const m of s.market || []) if (!m.is_rare) names.add(m.commodity);
  console.log(`  ${names.size} non-rare commodities discovered`);
  const ranked = [];
  for (const c of names) {
    const [b] = await search({ commodity: c, side: 'buy', size: 1 });
    const [s] = await search({ commodity: c, side: 'sell', size: 1 });
    const bp = b && toStation(b, c, 'buy');
    const sp = s && toStation(s, c, 'sell');
    if (bp && sp && bp.price > 0) ranked.push({ c, spread: sp.price - bp.price });
  }
  ranked.sort((a, b) => b.spread - a.spread);
  return { generatedAt: new Date().toISOString(), commodities: ranked.slice(0, TOP_COMMODITIES).map((r) => r.c) };
}

async function previousWatch() {
  try {
    const r = await fetch(`${PAGES}data/watch.json`, { headers: { 'User-Agent': UA } });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

async function watchCommodities(extra) {
  const names = new Set(extra);
  for (const s of await search({ size: 50 })) {
    for (const m of s.market || []) if (!m.is_rare && !WATCH_SKIP_CATEGORIES.has(m.category)) names.add(m.commodity);
  }
  return [...names].sort();
}

async function buildWatch(names) {
  const commodities = {};
  for (const c of names) {
    const entry = { buy: { any: {}, L: {} }, sell: { any: {}, L: {} } };
    for (const side of ['buy', 'sell']) {
      for (const pad of ['any', 'L']) {
        for (const tier of WATCH_TIERS) {
          const rows = await search({ commodity: c, side, size: WATCH_PER_LIST, minStock: tier, largeOnly: pad === 'L', maxAgeDays: WATCH_MAX_AGE_DAYS });
          entry[side][pad][tier] = rows.map((r) => toStation(r, c, side)).filter((r) => r && r.price > 0);
        }
      }
    }
    commodities[c] = entry;
  }
  return { generatedAt: new Date().toISOString(), commodities };
}

mkdirSync('public/data', { recursive: true });
let shortlist = await previousShortlist();
if (shortlist) console.log(`Reusing shortlist from ${shortlist.generatedAt}`);
else shortlist = await buildShortlist();
writeFileSync('public/data/shortlist.json', JSON.stringify(shortlist));

const commodities = {};
for (const c of shortlist.commodities) {
  const [buys, sells] = await Promise.all([search({ commodity: c, side: 'buy', size: PER_SIDE }), search({ commodity: c, side: 'sell', size: PER_SIDE })]);
  commodities[c] = {
    buy: buys.map((s) => toStation(s, c, 'buy')).filter((s) => s && s.price > 0),
    sell: sells.map((s) => toStation(s, c, 'sell')).filter((s) => s && s.price > 0),
  };
  console.log(`${c}: ${commodities[c].buy.length} buy / ${commodities[c].sell.length} sell`);
}
if (!Object.keys(commodities).length) throw new Error('No data produced');

// Watchlist data is rebuilt about hourly (hundreds of queries); other runs reuse the published copy.
// A failure here must not block the main refresh.
try {
  const prev = await previousWatch();
  const ageMin = prev ? (Date.now() - Date.parse(prev.generatedAt)) / 6e4 : Infinity;
  if (ageMin < WATCH_REBUILD_MIN) {
    console.log(`Reusing watch data from ${prev.generatedAt}`);
    writeFileSync('public/data/watch.json', JSON.stringify(prev));
  } else {
    console.log('Building watch data');
    const watch = await buildWatch(await watchCommodities(Object.keys(prev?.commodities ?? {})));
    console.log(`  ${Object.keys(watch.commodities).length} commodities`);
    writeFileSync('public/data/watch.json', JSON.stringify(watch));
  }
} catch (e) {
  console.warn(`Watch data failed (${e.message}); keeping the previous copy if any`);
  const prev = await previousWatch();
  if (prev) writeFileSync('public/data/watch.json', JSON.stringify(prev));
}
writeFileSync('public/data/market.json', JSON.stringify({ generatedAt: new Date().toISOString(), commodities }));
console.log('Wrote public/data/market.json');
