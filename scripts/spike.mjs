const UA = 'ed-carrier-trader-spike';
const H = { 'Content-Type': 'application/json', 'User-Agent': UA };
const show = (t, v) => console.log(`\n=== ${t}\n` + (typeof v === 'string' ? v : JSON.stringify(v, null, 1)).slice(0, 3500));
async function post(path, body) {
  const r = await fetch('https://spansh.co.uk/api/' + path, { method: 'POST', headers: H, body: JSON.stringify(body) });
  const text = await r.text();
  let j; try { j = JSON.parse(text); } catch { j = text.slice(0, 300); }
  return { status: r.status, cors: r.headers.get('access-control-allow-origin'), j };
}
async function get(path) {
  const r = await fetch('https://spansh.co.uk/api/' + path, { headers: { 'User-Agent': UA } });
  const text = await r.text();
  let j; try { j = JSON.parse(text); } catch { j = text.slice(0, 300); }
  return { status: r.status, cors: r.headers.get('access-control-allow-origin'), len: text.length, j };
}
const trimMarket = (s) => s && { ...s, market: s.market ? `[${s.market.length} rows] ` + JSON.stringify(s.market.slice(0, 2)) : undefined };

// A: carriers in station search (several shapes; first run returned 400)
let car;
for (const [label, body] of [
  ['type only', { filters: { type: { value: ['Drake-Class Carrier'] } }, size: 2 }],
  ['type+reference', { reference_system: 'Sol', filters: { type: { value: ['Drake-Class Carrier'] } }, size: 2 }],
  ['type+sort', { reference_system: 'Sol', filters: { type: { value: ['Drake-Class Carrier'] } }, sort: [{ market_updated_at: [{ direction: 'desc' }] }], size: 2 }],
  ['has_market+type', { reference_system: 'Sol', filters: { type: { value: ['Drake-Class Carrier'] }, has_market: { value: true } }, size: 2 }],
]) {
  const a = await post('stations/search', body);
  show('A ' + label, { status: a.status, n: a.j.results?.length, err: a.status !== 200 ? a.j : undefined, first: a.status === 200 ? trimMarket(a.j.results?.[0]) : undefined });
  if (a.status === 200 && a.j.results?.length && !car) car = a.j.results[0];
}
if (car) {
  const b = await post('stations/search', { reference_system: 'Sol', filters: { name: { value: [car.name] } }, size: 3 });
  show('B carrier by name', { status: b.status, names: b.j.results?.map((r) => [r.name, r.type, r.system_name, r.market_updated_at]) });
  const b2 = await post('stations/search', { reference_system: 'Sol', filters: { name: { value: [car.name, 'Jameson Memorial'] } }, size: 5 });
  show('B2 two names in one query', { status: b2.status, names: b2.j.results?.map((r) => [r.name, r.type]) });
  for (const p of [`station/${car.market_id}`, `system/${car.system_id64}`]) {
    const g = await get(p);
    show('C GET ' + p, { status: g.status, cors: g.cors, len: g.len, top: typeof g.j === 'object' ? Object.keys(g.j) : g.j });
  }
}

// W: watchlist-style query and category info
const w = await post('stations/search', { reference_system: 'Sol', filters: { distance: { min: '0', max: '2000' }, has_large_pad: { value: true }, market: [{ name: 'Silver', supply: { comparison: '<=>', value: [25000, 1e9] } }] }, sort: [{ market_buy_price: [{ name: 'Silver', direction: 'asc' }] }], size: 5 });
show('W large+supply+sort', { status: w.status, n: w.j.results?.length, rows: w.j.results?.map((r) => [r.name, r.large_pads, (r.market || []).find((m) => m.commodity === 'Silver')]) });
const big = await post('stations/search', { reference_system: 'Sol', filters: { distance: { min: '0', max: '2000' }, has_large_pad: { value: true } }, size: 50 });
const cats = {}; let rare = 0;
for (const s of big.j.results || []) for (const m of s.market || []) { cats[m.category] = (cats[m.category] || new Set()).add(m.commodity); if (m.is_rare) rare++; }
show('W size 50 discovery', { status: big.status, n: big.j.results?.length, categories: Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, [...v].length])), minerals: [...(cats.Minerals || [])], rare });

// D: ordinary station: pad info, market keys, system endpoint with bodies
const d = await post('stations/search', { filters: { name: { value: ['Jameson Memorial'] } }, size: 1 });
const st = d.j.results?.[0];
show('D station', { keys: Object.keys(st ?? {}), st: trimMarket(st) });
if (st) {
  for (const p of [`system/${st.system_id64}`, `dump/${st.system_id64}`]) {
    const g = await get(p);
    const rec = g.j?.record ?? g.j?.system ?? g.j;
    const bodies = rec?.bodies;
    show('D GET ' + p, { status: g.status, cors: g.cors, len: g.len, top: typeof g.j === 'object' ? Object.keys(g.j) : g.j, recKeys: rec && typeof rec === 'object' ? Object.keys(rec) : null, nBodies: bodies?.length, body0: bodies?.[0] && Object.keys(bodies[0]), body0Sample: bodies?.[0], stations: rec?.stations?.slice?.(0, 2) });
  }
}
