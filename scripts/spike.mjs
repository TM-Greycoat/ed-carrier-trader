const UA = 'ed-carrier-trader-spike';
const H = { 'Content-Type': 'application/json', 'User-Agent': UA };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function post(body) {
  const r = await fetch('https://spansh.co.uk/api/stations/search', { method: 'POST', headers: H, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  await sleep(200);
  return (await r.json()).results ?? [];
}
const dist = { min: '0', max: '2000' };
const TYPES = ['Coriolis Starport', 'Orbis Starport', 'Ocellus Starport', 'Outpost', 'Asteroid base', 'Dodec Starport'];
const since = new Date(Date.now() - 3 * 864e5).toISOString();

// 1. carrier with a live market (what does its market look like?)
const cars = await post({ reference_system: 'Sol', filters: { type: { value: ['Drake-Class Carrier'] }, market_updated_at: { comparison: '>=', value: since } }, size: 3 });
console.log('CARRIERS with recent market:', cars.length);
for (const c of cars) console.log(JSON.stringify({ name: c.name, updated: c.market_updated_at, rows: (c.market || []).length, sample: (c.market || []).filter((m) => m.supply > 0 || m.demand > 1).slice(0, 4) }));
if (cars[0]) {
  const again = await post({ reference_system: 'Sol', filters: { name: { value: cars.map((c) => c.name) } }, size: 10 });
  console.log('LOOKUP by names ->', again.length, 'results; market rows:', again.map((a) => (a.market || []).length).join(','));
}

// 2. screen every commodity: best/10th-best buy and sell (stock >= 10k, bubble, 3 days)
const big = await post({ reference_system: 'Sol', filters: { distance: dist, has_large_pad: { value: true } }, size: 50 });
const info = new Map();
for (const s of big) for (const m of s.market || []) {
  const e = info.get(m.commodity) ?? { cat: m.category, rare: 0 };
  if (m.is_rare) e.rare++;
  info.set(m.commodity, e);
}
console.log('commodities discovered', info.size);
const stock = { comparison: '<=>', value: [10000, 1e9] };
const q = (c, side) => post({ reference_system: 'Sol', filters: { distance: dist, type: { value: TYPES }, market_updated_at: { comparison: '>=', value: since }, market: [{ name: c, [side === 'buy' ? 'supply' : 'demand']: stock }] }, sort: [side === 'buy' ? { market_buy_price: [{ name: c, direction: 'asc' }] } : { market_sell_price: [{ name: c, direction: 'desc' }] }], size: 10 });
const px = (rows, c, side) => rows.map((r) => { const m = r.market.find((x) => x.commodity === c); return m ? (side === 'buy' ? m.buy_price : m.sell_price) : 0; });
console.log('commodity | cat | rare | buy best/10th | sell best/10th | spread');
const out = [];
for (const [c, e] of info) {
  if (e.cat === 'Minerals' || e.cat === 'Salvage' || e.rare) continue;
  try {
    const b = px(await q(c, 'buy'), c, 'buy'), s = px(await q(c, 'sell'), c, 'sell');
    out.push([c, e.cat, b[0] ?? 0, b[b.length - 1] ?? 0, s[0] ?? 0, s[s.length - 1] ?? 0, (s[0] ?? 0) - (b[0] ?? 0)]);
  } catch (err) { console.log('ERR', c, err.message); }
}
out.sort((a, b) => b[6] - a[6]);
for (const r of out) console.log(r.join(' | '));
