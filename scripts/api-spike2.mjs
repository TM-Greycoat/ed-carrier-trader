// Round 2: size/pagination, payload reduction, freshness + pad filters, Ardent errors.
import { mkdirSync, writeFileSync } from 'node:fs';

const SPANSH = 'https://spansh.co.uk/api';
const ARDENT = 'https://api.ardent-insight.com/v2';
const OUT = 'spike-out2';
mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);

async function call(name, url, init = {}) {
  const t = Date.now();
  try {
    const res = await fetch(url, { ...init, headers: { 'User-Agent': 'ed-carrier-trader-spike', ...(init.headers || {}) } });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { /* */ }
    writeFileSync(`${OUT}/${name}.json`, text);
    log(`[${name}] status=${res.status} ms=${Date.now() - t} bytes=${text.length} enc=${res.headers.get('content-encoding')} clen=${res.headers.get('content-length')}`);
    if (!res.ok) log('   body=', text.slice(0, 400));
    return { res, json, text };
  } catch (e) {
    log(`[${name}] FAILED ${e.message}`);
    return {};
  }
}
const post = (name, body) =>
  call(name, `${SPANSH}/stations/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const types = ['Coriolis Starport', 'Orbis Starport', 'Ocellus Starport', 'Outpost', 'Asteroid base', 'Dodec Starport'];
const sup = { name: 'Gold', supply: { comparison: '<=>', value: [25000, 100000000] } };
const summarise = (r, tag) => {
  const rs = r.json?.results;
  if (!rs) return;
  log(`   ${tag}: n=${rs.length} count=${r.json.count}`);
  for (const s of rs.slice(0, 4)) {
    const g = (s.market || []).find((m) => m.commodity === 'Gold');
    log(`     ${s.name} | ${s.system_name} | ${s.type} | L${s.large_pads} M${s.medium_pads} | upd ${s.market_updated_at} | gold ${g ? `${g.buy_price}/${g.sell_price} s${g.supply} d${g.demand}` : '-'} | keys=${Object.keys(s).length}`);
  }
};
const f = (extra = {}, market = [sup]) => ({
  reference_system: 'Sol',
  filters: { distance: { min: '0', max: '2000' }, type: { value: types }, market, ...extra },
  sort: [{ market_buy_price: [{ name: 'Gold', direction: 'asc' }] }],
  size: 5,
  page: 0,
});

// 1. Payload reduction attempts
const r1 = await post('p1-fields', { ...f(), fields: ['name', 'system_name', 'market_updated_at'] });
summarise(r1, 'fields');
await post('p1-include', { ...f(), include: ['name'] });
await post('p1-size1', { ...f(), size: 1 });
await post('p1-size100', { ...f(), size: 100 });
await post('p1-page1', { ...f(), page: 1 });
await post('p1-size1000', { ...f(), size: 1000 });

// 2. Freshness filter variants (market_updated_at)
const since = new Date(Date.now() - 3 * 864e5).toISOString();
for (const [n, v] of [
  ['v1', { value: [since, '2100-01-01'], comparison: '<=>' }],
  ['v2', { min: since, max: '2100-01-01' }],
  ['v3', { value: [since.slice(0, 10), '2100-01-01'], comparison: '<=>' }],
  ['v4', { comparison: '>=', value: since }],
]) {
  const r = await post(`p2-updated-${n}`, f({ market_updated_at: v }));
  summarise(r, `updated-${n}`);
}

// 3. Pad filters
summarise(await post('p3-large', f({ has_large_pad: { value: true } })), 'has_large_pad');
summarise(await post('p3-medium-min', f({ medium_pads: { min: 1 } })), 'medium_pads min1');
summarise(await post('p3-medium-cmp', f({ medium_pads: { comparison: '>=', value: 1 } })), 'medium_pads cmp');
summarise(await post('p3-large-pads-min', f({ large_pads: { min: 1 } })), 'large_pads min1');

// 4. Price-in-market filter (exclude zero/invalid buy prices) and multi-commodity
summarise(
  await post('p4-buyprice', f({}, [{ ...sup, buy_price: { comparison: '<=>', value: [1, 100000000] } }])),
  'buy_price filter',
);
summarise(await post('p4-multi', f({}, [sup, { name: 'Silver', supply: sup.supply }])), 'multi commodity');

// 5. Sell side with demand + sell sort and type allow-list (excludes colonisation ships/carriers)
summarise(
  await post('p5-sell', {
    reference_system: 'Sol',
    filters: {
      distance: { min: '0', max: '2000' },
      type: { value: types },
      has_large_pad: { value: true },
      market: [{ name: 'Gold', demand: { comparison: '<=>', value: [25000, 100000000] } }],
    },
    sort: [{ market_sell_price: [{ name: 'Gold', direction: 'desc' }] }],
    size: 5,
    page: 0,
  }),
  'sell side',
);

// 6. Reference by coordinates / other station (buy -> sell radius use case)
summarise(await post('p6-ref-station-sys', { ...f({}), reference_system: 'Alpha Centauri' }), 'reference Alpha Centauri');

// 7. Ardent error investigation
await call('a-version', `${ARDENT}/version`);
const nm = await call('a-commodities', `${ARDENT}/commodities`);
if (Array.isArray(nm.json)) {
  log('   commodity names sample:', nm.json.slice(0, 6).map((c) => c.commodityName).join(' | '), '| total', nm.json.length);
  const g = nm.json.find((c) => /gold/.test(c.commodityName));
  log('   gold row:', JSON.stringify(g));
}
for (const [n, u] of [
  ['a-sys-sol', `${ARDENT}/system/name/Sol`],
  ['a-gold-exports-global', `${ARDENT}/commodity/name/gold/exports`],
  ['a-gold-exports-global-params', `${ARDENT}/commodity/name/gold/exports?minVolume=25000&fleetCarriers=false&maxDaysAgo=3`],
  ['a-nearby-noparams', `${ARDENT}/system/name/Sol/commodity/name/gold/nearby/exports`],
  ['a-nearby-dist', `${ARDENT}/system/name/Sol/commodity/name/gold/nearby/exports?maxDistance=200`],
  ['a-nearby-vol', `${ARDENT}/system/name/Sol/commodity/name/gold/nearby/exports?maxDistance=200&minVolume=25000`],
  ['a-nearby-full', `${ARDENT}/system/name/Sol/commodity/name/gold/nearby/exports?maxDistance=200&minVolume=25000&fleetCarriers=false&maxDaysAgo=3`],
  ['a-nearby-imports', `${ARDENT}/system/name/Sol/commodity/name/gold/nearby/imports?maxDistance=200&minVolume=25000&fleetCarriers=false&maxDaysAgo=3`],
  ['a-sys-commodities', `${ARDENT}/system/name/Sol/commodities`],
]) {
  const r = await call(n, u);
  if (Array.isArray(r.json) && r.json.length) log(`   rows=${r.json.length} first=${JSON.stringify(r.json[0]).slice(0, 700)}`);
  else if (r.json && !Array.isArray(r.json)) log(`   obj=${JSON.stringify(r.json).slice(0, 500)}`);
}
