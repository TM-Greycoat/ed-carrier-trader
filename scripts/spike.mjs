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

// A: carriers in station search
const a = await post('stations/search', { filters: { type: { value: ['Drake-Class Carrier'] } }, sort: [{ market_updated_at: [{ direction: 'desc' }] }], size: 2 });
show('A carriers search', { status: a.status, n: a.j.results?.length, keys: Object.keys(a.j.results?.[0] ?? {}), first: trimMarket(a.j.results?.[0]) });
const car = a.j.results?.[0];

if (car) {
  // B: carrier lookup by name
  const b = await post('stations/search', { filters: { name: { value: [car.name] } }, size: 3 });
  show('B carrier by name', { status: b.status, n: b.j.results?.length, names: b.j.results?.map((r) => [r.name, r.type, r.system_name, r.market_updated_at]) });
  const b2 = await post('stations/search', { filters: { name: { value: [car.name, 'Jameson Memorial'] } }, size: 5 });
  show('B2 two names in one query', { status: b2.status, names: b2.j.results?.map((r) => [r.name, r.type]) });
  // C: single station endpoints
  for (const p of [`station/${car.market_id}`, `stations/${car.market_id}`, `station/${car.id}`, `dump/${car.system_id64}`, `system/${car.system_id64}`]) {
    const g = await get(p);
    show('C GET ' + p, { status: g.status, cors: g.cors, len: g.len, top: typeof g.j === 'object' ? Object.keys(g.j) : g.j });
  }
}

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
