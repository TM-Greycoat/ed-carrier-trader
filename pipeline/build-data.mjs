// Fetches commodity-price station lists from Spansh and writes public/data/*.json.
// Runs on GitHub Actions (Spansh has no CORS headers, so browsers can't call it directly).
//
// Outputs: market.json (trade routes), watch.json (watchlist), carriers.json (progress of active trades),
// traffic.json (carriers near each station's system), supply.json (rolling supply samples),
// plus shortlist.json / stats.json which only this script reads back (from the published site).
import { mkdirSync, writeFileSync } from 'node:fs';

const API = process.env.SPANSH_API || 'https://spansh.co.uk/api/stations/search';
const UA = 'ed-carrier-trader (https://github.com/TM-Greycoat/ed-carrier-trader)';
const PAGES = process.env.PAGES_URL || 'https://ed-carrier-trader.pages.dev/';
const SHORTLIST_MAX_AGE_H = Number(process.env.SHORTLIST_MAX_AGE_H || 6);
const TOP_COMMODITIES = Number(process.env.TOP_COMMODITIES || 25);
const PER_SIDE = Number(process.env.PER_SIDE || 30);
const MIN_STOCK = 10000; // client applies the user's own (higher) threshold
const MAX_AGE_DAYS = 7;
const TYPES = ['Coriolis Starport', 'Orbis Starport', 'Ocellus Starport', 'Outpost', 'Asteroid base', 'Dodec Starport'];
const SKIP_CATEGORIES = new Set(['Minerals', 'Salvage']); // mined-only / not carrier trade goods; rare goods are skipped too

// Watchlist: per commodity, 2 sides x 2 pad options x 2 query floors = 8 queries. The 25k/50k tiers are cut from
// the 10k-floor results. Each commodity is refreshed about hourly (a rotating share of them every run).
const WATCH_TIERS = [0, 10000, 25000, 50000]; // 0 = any stock
const WATCH_FLOORS = [1, 10000];
const WATCH_QUERY_SIZE = 40;
const WATCH_PER_LIST = 10;
const WATCH_MAX_AGE_DAYS = 3;
const WATCH_MAX_COMMODITIES = 40;
const WATCH_FULL_CYCLE_MIN = 60;
// Commodities whose best buy->sell spread has ever reached this (in the last STATS_DAYS) stay on the watchlist,
// even if today's prices are poor.
const WATCH_MIN_SPREAD = 20000;
const STATS_DAYS = 14;
// Known volatile high-value goods that are always worth watching.
const ALWAYS_WATCH = ['Agronomic Treatment', 'Tritium', 'Gold', 'Silver', 'Palladium', 'Platinum', 'Osmium'];
const CARRIER_IDS = [...new Set((process.env.CARRIER_IDS || '').split(/[\s,]+/).map((s) => s.trim().toUpperCase()).filter(Boolean))];
const CARRIER_BATCH = 50; // IDs per query: one request covers many carriers

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function post(body) {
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

function search({ commodity, side, size, minStock = MIN_STOCK, largeOnly = false, maxAgeDays = MAX_AGE_DAYS }) {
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
  return post({ reference_system: 'Sol', filters, size, page: 0, ...(sort && { sort }) });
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

async function previous(name) {
  try {
    const r = await fetch(`${PAGES}data/${name}.json`, { headers: { 'User-Agent': UA } });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

const out = (name, data) => writeFileSync(`public/data/${name}.json`, JSON.stringify(data));

// ---------- shortlist (top spreads, rebuilt every few hours) and the history that feeds the watchlist ----------

async function buildShortlist() {
  console.log('Building commodity shortlist');
  const stations = await search({ size: 20 });
  const names = new Set();
  for (const s of stations) for (const m of s.market || []) if (!m.is_rare && !SKIP_CATEGORIES.has(m.category)) names.add(m.commodity);
  console.log(`  ${names.size} candidate commodities`);
  const ranked = [];
  for (const c of names) {
    const [b] = await search({ commodity: c, side: 'buy', size: 1 });
    const [s] = await search({ commodity: c, side: 'sell', size: 1 });
    const bp = b && toStation(b, c, 'buy');
    const sp = s && toStation(s, c, 'sell');
    if (bp && sp && bp.price > 0) ranked.push({ c, spread: sp.price - bp.price });
  }
  ranked.sort((a, b) => b.spread - a.spread);
  return {
    shortlist: { generatedAt: new Date().toISOString(), commodities: ranked.slice(0, TOP_COMMODITIES).map((r) => r.c) },
    spreads: Object.fromEntries(ranked.map((r) => [r.c, r.spread])),
  };
}

// stats.json: per commodity, [hours-since-epoch, best spread] observations from the last STATS_DAYS.
function updateStats(prev, spreads) {
  const nowH = Math.floor(Date.now() / 36e5);
  const cutoff = nowH - STATS_DAYS * 24;
  const result = {};
  for (const [c, obs] of Object.entries(prev?.spreads ?? {})) {
    const kept = obs.filter(([h]) => h >= cutoff);
    if (kept.length) result[c] = kept;
  }
  for (const [c, spread] of Object.entries(spreads)) (result[c] ??= []).push([nowH, Math.round(spread)]);
  return { generatedAt: new Date().toISOString(), spreads: result };
}

const peakSpread = (stats, c) => Math.max(0, ...(stats?.spreads[c] ?? []).map(([, s]) => s));

function watchCandidates(stats, shortlist) {
  const set = new Set([...ALWAYS_WATCH, ...shortlist.commodities]);
  for (const c of Object.keys(stats?.spreads ?? {})) if (peakSpread(stats, c) >= WATCH_MIN_SPREAD) set.add(c);
  const always = new Set(ALWAYS_WATCH);
  return [...set].sort((a, b) => Number(always.has(b)) - Number(always.has(a)) || peakSpread(stats, b) - peakSpread(stats, a)).slice(0, WATCH_MAX_COMMODITIES);
}

// ---------- watchlist ----------

async function watchEntry(c) {
  const entry = { updated: new Date().toISOString() };
  for (const side of ['buy', 'sell']) {
    const stations = [];
    const index = (s) => {
      const i = stations.findIndex((x) => x.name === s.name && x.system === s.system);
      return i >= 0 ? i : stations.push(s) - 1;
    };
    const stockOf = (s) => (side === 'buy' ? s.supply : s.demand);
    const lists = { any: {}, L: {} };
    for (const pad of ['any', 'L']) {
      const byFloor = {};
      for (const floor of WATCH_FLOORS) {
        const rows = await search({ commodity: c, side, size: WATCH_QUERY_SIZE, minStock: floor, largeOnly: pad === 'L', maxAgeDays: WATCH_MAX_AGE_DAYS });
        byFloor[floor] = rows.map((r) => toStation(r, c, side)).filter((s) => s && s.price > 0);
      }
      for (const tier of WATCH_TIERS) {
        const source = tier === 0 ? byFloor[WATCH_FLOORS[0]] : byFloor[WATCH_FLOORS[1]];
        lists[pad][tier] = source.filter((s) => stockOf(s) >= tier).slice(0, WATCH_PER_LIST).map(index);
      }
    }
    entry[side] = { stations, ...lists };
  }
  return entry;
}

async function buildWatch(candidates) {
  const prev = await previous('watch');
  const previousEntries = prev?.commodities ?? {};
  const entries = Object.fromEntries(candidates.filter((c) => Array.isArray(previousEntries[c]?.buy?.stations)).map((c) => [c, previousEntries[c]]));
  // Refresh the stalest commodities first, in proportion to the time since the last run (everything within ~an hour).
  const elapsedMin = prev ? (Date.now() - Date.parse(prev.generatedAt)) / 6e4 : Infinity;
  const budget = Math.min(candidates.length, Math.max(1, Math.ceil((candidates.length * elapsedMin) / WATCH_FULL_CYCLE_MIN)));
  const due = [...candidates].sort((a, b) => Date.parse(entries[a]?.updated ?? 0) - Date.parse(entries[b]?.updated ?? 0)).slice(0, budget);
  console.log(`Watchlist: ${candidates.length} commodities, refreshing ${due.length}`);
  let failures = 0;
  for (const c of due) {
    try {
      entries[c] = await watchEntry(c);
      failures = 0;
    } catch (e) {
      console.warn(`  ${c}: ${e.message}`);
      if (++failures >= 3) break; // Spansh unhappy: stop and keep what we have
    }
  }
  return { generatedAt: new Date().toISOString(), commodities: entries };
}

// ---------- carriers (market entry per tracked carrier; progress of active trades) ----------

async function buildCarriers() {
  const carriers = {};
  for (let i = 0; i < CARRIER_IDS.length; i += CARRIER_BATCH) {
    const batch = CARRIER_IDS.slice(i, i + CARRIER_BATCH);
    const rows = await post({ reference_system: 'Sol', filters: { name: { value: batch }, type: { value: ['Drake-Class Carrier'] } }, size: batch.length + 10, page: 0 });
    for (const r of rows) {
      const id = String(r.name).toUpperCase();
      if (!batch.includes(id)) continue;
      const market = {};
      for (const m of r.market || []) if (m.supply > 0 || m.demand > 1) market[m.commodity] = { supply: m.supply, demand: m.demand };
      carriers[id] = { name: r.name, system: r.system_name, updated: r.market_updated_at ?? null, market };
    }
  }
  console.log(`Carriers: ${CARRIER_IDS.length} registered, ${Object.keys(carriers).length} found in ${Math.ceil(CARRIER_IDS.length / CARRIER_BATCH)} queries`);
  return { generatedAt: new Date().toISOString(), carriers };
}

// ---------- main ----------

mkdirSync('public/data', { recursive: true });
const prevShortlist = await previous('shortlist');
const shortlistAgeH = prevShortlist ? (Date.now() - Date.parse(prevShortlist.generatedAt)) / 36e5 : Infinity;
let shortlist;
let stats = await previous('stats');
if (shortlistAgeH < SHORTLIST_MAX_AGE_H && prevShortlist.commodities?.length) {
  shortlist = prevShortlist;
  console.log(`Reusing shortlist from ${shortlist.generatedAt}`);
} else {
  const built = await buildShortlist();
  shortlist = built.shortlist;
  stats = updateStats(stats, built.spreads);
}
out('shortlist', shortlist);
if (stats) out('stats', stats);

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
out('market', { generatedAt: new Date().toISOString(), commodities });
console.log('Wrote market.json');

// Everything below is optional: a failure must not block the main refresh, so keep the published copy instead.
async function optional(name, build) {
  try {
    const data = await build();
    out(name, data);
    console.log(`Wrote ${name}.json`);
    return data;
  } catch (e) {
    console.warn(`${name} failed (${e.message}); keeping the previous copy if any`);
    const prev = await previous(name);
    if (prev) out(name, prev);
    return prev;
  }
}

// ---------- traffic: carriers near each station's system ----------
// Spansh gives no body for carriers, only system and distance to the arrival star. The app counts carriers at a similar
// distance to a station as "probably the same body". Carriers move rarely, so this is rebuilt about hourly.

const TRAFFIC_MAX_AGE_MIN = 55;
const TRAFFIC_BATCH = 10; // systems per query
const TRAFFIC_PAGE = 500;
const TRAFFIC_MAX_PAGES = 4;
const CARRIER_MAX_AGE_DAYS = 14; // older carriers are probably gone

function stationSystems(...datasets) {
  const systems = new Set();
  const add = (s) => s?.system && systems.add(s.system);
  for (const d of datasets) {
    for (const entry of Object.values(d?.commodities ?? {})) {
      for (const side of ['buy', 'sell']) (Array.isArray(entry[side]) ? entry[side] : entry[side]?.stations ?? []).forEach(add);
    }
  }
  return [...systems].sort();
}

async function buildTraffic(market, watch) {
  const prev = await previous('traffic');
  if (prev && (Date.now() - Date.parse(prev.generatedAt)) / 6e4 < TRAFFIC_MAX_AGE_MIN) {
    console.log('Reusing traffic.json');
    return prev;
  }
  const systems = stationSystems(market, watch);
  const since = Date.now() - CARRIER_MAX_AGE_DAYS * 864e5;
  const result = {};
  for (let i = 0; i < systems.length; i += TRAFFIC_BATCH) {
    const batch = systems.slice(i, i + TRAFFIC_BATCH);
    for (let page = 0; page < TRAFFIC_MAX_PAGES; page++) {
      const rows = await post({ reference_system: 'Sol', filters: { type: { value: ['Drake-Class Carrier'] }, system_name: { value: batch } }, size: TRAFFIC_PAGE, page });
      for (const r of rows) {
        const seen = Math.max(Date.parse(r.updated_at ?? 0) || 0, Date.parse(r.market_updated_at ?? 0) || 0);
        if (seen >= since && r.distance_to_arrival != null) (result[r.system_name] ??= []).push(Math.round(r.distance_to_arrival));
      }
      if (rows.length < TRAFFIC_PAGE) break;
    }
  }
  for (const list of Object.values(result)) list.sort((a, b) => a - b);
  console.log(`Traffic: ${systems.length} systems, ${Object.keys(result).length} with carriers`);
  return { generatedAt: new Date().toISOString(), systems: result };
}

// ---------- supply: rolling samples for depletion estimates ----------
// One [minutes, tonnes] sample per distinct market update (not per run), so the flat stretches between player uploads
// don't look like zero depletion. Buy stations record supply, sell stations record demand.

const SUPPLY_WINDOW_H = 72;
const SUPPLY_MAX_SAMPLES = 48;
const SUPPLY_MAX_SERIES = 3000;

function updateSupply(prev, market, watch) {
  const now = Date.now();
  const cutoff = Math.floor(now / 6e4) - SUPPLY_WINDOW_H * 60;
  const series = {};
  for (const [k, v] of Object.entries(prev?.series ?? {})) {
    const kept = v.filter(([m]) => m >= cutoff);
    if (kept.length) series[k] = kept;
  }
  for (const [commodity, entry] of [...Object.entries(market?.commodities ?? {}), ...Object.entries(watch?.commodities ?? {})]) {
    for (const side of ['buy', 'sell']) {
      for (const st of Array.isArray(entry[side]) ? entry[side] : entry[side]?.stations ?? []) {
        const minutes = Math.floor(Date.parse(st.updated) / 6e4);
        if (!Number.isFinite(minutes) || minutes < cutoff) continue;
        const list = (series[`${st.system}|${st.name}|${commodity}|${side}`] ??= []);
        const last = list[list.length - 1];
        if (last && minutes <= last[0]) continue;
        list.push([minutes, side === 'buy' ? st.supply : st.demand]);
        if (list.length > SUPPLY_MAX_SAMPLES) list.shift();
      }
    }
  }
  const keys = Object.keys(series);
  if (keys.length > SUPPLY_MAX_SERIES) {
    keys.sort((a, b) => series[b].at(-1)[0] - series[a].at(-1)[0]);
    for (const k of keys.slice(SUPPLY_MAX_SERIES)) delete series[k];
  }
  console.log(`Supply: ${Object.keys(series).length} series`);
  return { generatedAt: new Date().toISOString(), series };
}

await optional('carriers', buildCarriers);
const watch = await optional('watch', () => buildWatch(watchCandidates(stats, shortlist)));
const marketData = { commodities };
await optional('traffic', () => buildTraffic(marketData, watch));
const prevSupply = await previous('supply');
await optional('supply', async () => updateSupply(prevSupply, marketData, watch));
