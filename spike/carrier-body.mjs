// Throwaway spike (round 2): does Spansh/EDSM expose a carrier's orbited body?
const UA = 'ed-carrier-trader-spike (https://github.com/TM-Greycoat/ed-carrier-trader)';
const j = async (url, init) => {
  const r = await fetch(url, { ...init, headers: { 'User-Agent': UA, 'Content-Type': 'application/json' } });
  const text = await r.text();
  console.log(`\n## ${init?.method ?? 'GET'} ${url} -> ${r.status} ${text.length}B`);
  try { return JSON.parse(text); } catch { console.log(text.slice(0, 300)); return null; }
};
const s = await j('https://spansh.co.uk/api/stations/search', { method: 'POST', body: JSON.stringify({
  reference_system: 'Sol', filters: { type: { value: ['Drake-Class Carrier'] } }, size: 20, page: 0 }) });
const all = new Set();
for (const c of s.results) Object.keys(c).forEach((k) => all.add(k));
console.log('ALL carrier fields:', [...all].join(' | '));
const c0 = s.results.find((c) => c.distance_to_arrival > 0) ?? s.results[0];
console.log('carrier sample (no arrays):', JSON.stringify(Object.fromEntries(Object.entries(c0).filter(([, v]) => typeof v !== 'object'))));
console.log('distance_to_arrival of 20 carriers:', s.results.map((c) => Math.round(c.distance_to_arrival)).join(','));
console.log('search keys:', Object.keys(s), 'search:', JSON.stringify(s.search).slice(0, 600));
const id64 = c0.system_id64;
console.log('carrier system:', c0.system_name, id64);
for (const url of [`https://spansh.co.uk/api/dump/${id64}`, `https://spansh.co.uk/api/system/${id64}`]) {
  const d = await j(url);
  const rec = d?.system ?? d?.record ?? d;
  if (!rec) continue;
  console.log('top keys:', Object.keys(rec).join(','));
  const stations = rec.stations ?? [];
  console.log('stations:', stations.length, 'carriers:', stations.filter((x) => /Carrier/.test(x.type)).length);
  const cs = stations.find((x) => /Carrier/.test(x.type));
  if (cs) console.log('carrier in dump:', JSON.stringify({ ...cs, market: undefined, modules: undefined, ships: undefined }).slice(0, 700));
  const bodies = rec.bodies ?? [];
  console.log('bodies:', bodies.length, 'station in body.stations?', bodies.some((b) => b.stations?.length), 'carrier in body.stations?', bodies.some((b) => b.stations?.some((x) => /Carrier/.test(x.type))));
}
const e = await j(`https://www.edsm.net/api-system-v1/stations?systemName=${encodeURIComponent(c0.system_name)}`);
console.log('EDSM lists carriers?', (e?.stations ?? []).filter((x) => /Carrier/.test(x.type)).length, 'of', e?.stations?.length);
console.log('EDSM carrier sample:', JSON.stringify((e?.stations ?? []).find((x) => /Carrier/.test(x.type))));
