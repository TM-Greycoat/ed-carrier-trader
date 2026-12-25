// Probes Spansh and Ardent to learn request/response shapes, CORS and cost.
// Usage: node scripts/api-spike.mjs   (Node 18+). Writes raw responses to ./spike-out
import { mkdirSync, writeFileSync } from 'node:fs';

const SPANSH = 'https://spansh.co.uk/api';
const ARDENT = 'https://api.ardent-insight.com/v2';
const ORIGIN = 'https://tm-greycoat.github.io';
const OUT = 'spike-out';
mkdirSync(OUT, { recursive: true });

const log = (...a) => console.log(...a);
const save = (name, data) =>
  writeFileSync(`${OUT}/${name}.json`, typeof data === 'string' ? data : JSON.stringify(data, null, 2));

async function call(name, url, init = {}) {
  const t = Date.now();
  try {
    const res = await fetch(url, {
      ...init,
      headers: { Origin: ORIGIN, 'User-Agent': 'ed-carrier-trader-spike', ...(init.headers || {}) },
    });
    const text = await res.text();
    const ms = Date.now() - t;
    let json;
    try { json = JSON.parse(text); } catch { /* not json */ }
    save(name, json ?? text);
    const cors = {
      'access-control-allow-origin': res.headers.get('access-control-allow-origin'),
      'access-control-allow-headers': res.headers.get('access-control-allow-headers'),
      'access-control-allow-methods': res.headers.get('access-control-allow-methods'),
    };
    log(`\n[${name}] ${init.method || 'GET'} ${url}\n  status=${res.status} ms=${ms} bytes=${text.length}`);
    log('  cors=', JSON.stringify(cors));
    const rl = [...res.headers].filter(([k]) => /rate|limit|retry/i.test(k));
    if (rl.length) log('  ratelimit=', JSON.stringify(rl));
    if (!res.ok) log('  body=', text.slice(0, 600));
    return { res, json, text };
  } catch (e) {
    log(`\n[${name}] FAILED ${url}: ${e.message}`);
    return {};
  }
}

const post = (name, body) =>
  call(name, `${SPANSH}/stations/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

// ---- CORS preflight (what a browser sends before a JSON POST)
for (const [name, url] of [
  ['preflight-spansh', `${SPANSH}/stations/search`],
  ['preflight-ardent', `${ARDENT}/commodities`],
]) {
  await call(name, url, {
    method: 'OPTIONS',
    headers: { 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
  });
}

// ---- Spansh: self-describing field lists
const sf = await call('spansh-searchable', `${SPANSH}/stations/searchable_fields`);
await call('spansh-sortable', `${SPANSH}/stations/sortable_fields`);
const want = ['market', 'has_large_pad', 'large_pads', 'medium_pads', 'is_planetary', 'type', 'distance',
  'system_population', 'market_updated_at', 'has_market', 'is_dssa_carrier'];
for (const f of sf.json?.fields ?? []) {
  if (want.includes(f.field)) log('  searchable:', JSON.stringify(f));
}

// ---- Spansh: station search variants. Gold is a high-value, widely traded commodity.
const base = { reference_system: 'Sol', size: 10, page: 0 };
const commonFilters = {
  distance: { min: '0', max: '2000' },
  has_large_pad: { value: true },
  is_planetary: { value: false },
};

// A: buy side (lowest buy_price, supply >= 25k)
const A = await post('spansh-search-A-buy', {
  ...base,
  filters: {
    ...commonFilters,
    market: [{ name: 'Gold', supply: { comparison: '<=>', value: [25000, 100000000] } }],
  },
  sort: [{ market_buy_price: [{ name: 'Gold', direction: 'asc' }] }],
});

// B: sell side (highest sell_price, demand >= 25k)
const B = await post('spansh-search-B-sell', {
  ...base,
  filters: {
    ...commonFilters,
    market: [{ name: 'Gold', demand: { comparison: '<=>', value: [25000, 100000000] } }],
  },
  sort: [{ market_sell_price: [{ name: 'Gold', direction: 'desc' }] }],
});

// C: minimal (no market filter) to learn the bare response shape and station types
await post('spansh-search-C-minimal', {
  ...base,
  filters: { ...commonFilters },
  sort: [{ distance: { direction: 'asc' } }],
});

// D: exclude carriers via type filter
await post('spansh-search-D-type', {
  ...base,
  filters: {
    ...commonFilters,
    type: { value: ['Coriolis Starport', 'Orbis Starport', 'Ocellus Starport', 'Outpost', 'Asteroid base'] },
    market: [{ name: 'Gold', supply: { comparison: '<=>', value: [25000, 100000000] } }],
  },
  sort: [{ market_buy_price: [{ name: 'Gold', direction: 'asc' }] }],
});

for (const [k, r] of [['A', A], ['B', B]]) {
  const rec = r.json?.results?.[0];
  if (rec) {
    log(`\n  ${k}: count=${r.json.count} first=`, JSON.stringify({
      name: rec.name, system: rec.system_name, type: rec.type,
      xyz: [rec.system_x, rec.system_y, rec.system_z], pads: [rec.large_pads, rec.medium_pads],
      updated: rec.market_updated_at, marketRows: rec.market?.length,
      gold: rec.market?.filter((m) => m.commodity === 'Gold'),
    }));
  }
}

// ---- Ardent
await call('ardent-version', `${ARDENT}/version`);
const comms = await call('ardent-commodities', `${ARDENT}/commodities`);
if (Array.isArray(comms.json)) log('  commodities:', comms.json.length, 'sample=', JSON.stringify(comms.json[0]));
const ex = await call(
  'ardent-nearby-exports',
  `${ARDENT}/system/name/Sol/commodity/name/gold/nearby/exports?maxDistance=500&minVolume=25000&fleetCarriers=false&maxDaysAgo=3`,
);
if (Array.isArray(ex.json)) log('  nearby exports rows:', ex.json.length, 'first=', JSON.stringify(ex.json[0]));

log('\nDone. Raw responses are in', OUT);
