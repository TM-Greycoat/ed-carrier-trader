// Throwaway spike: does Spansh/EDSM expose a carrier's orbited body? Run from Actions only.
const UA = 'ed-carrier-trader-spike (https://github.com/TM-Greycoat/ed-carrier-trader)';
const j = async (url, init) => {
  const t = Date.now();
  const r = await fetch(url, { ...init, headers: { 'User-Agent': UA, 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  const text = await r.text();
  console.log(`\n## ${init?.method ?? 'GET'} ${url} -> ${r.status} ${text.length}B ${Date.now() - t}ms`);
  try { return JSON.parse(text); } catch { console.log(text.slice(0, 300)); return null; }
};
const keys = (o) => Object.keys(o ?? {}).filter((k) => k !== 'market');

// 1. Carrier records from Spansh
const s = await j('https://spansh.co.uk/api/stations/search', { method: 'POST', body: JSON.stringify({
  reference_system: 'Sol', filters: { type: { value: ['Drake-Class Carrier'] } }, size: 5, page: 0 }) });
const carriers = s?.results ?? [];
console.log('carrier fields:', carriers[0] ? keys(carriers[0]).join(', ') : 'none');
for (const c of carriers.slice(0, 3)) console.log(JSON.stringify({ ...c, market: undefined }));
console.log('searchable_fields:', JSON.stringify(s?.search?.searchable_fields ?? s?.searchable_fields ?? 'n/a').slice(0, 800));

// 2. Carriers in one busy system; how many, any body info
const sys = carriers[0]?.system_name ?? 'Sol';
const bySys = await j('https://spansh.co.uk/api/stations/search', { method: 'POST', body: JSON.stringify({
  reference_system: sys, filters: { type: { value: ['Drake-Class Carrier'] }, system_name: { value: [sys] } }, size: 100, page: 0 }) });
console.log('system', sys, 'count', bySys?.count, 'returned', bySys?.results?.length, 'systems:', [...new Set((bySys?.results ?? []).map((r) => r.system_name))].slice(0, 5));

// 3. Station records in a system: body info?
const st = await j('https://spansh.co.uk/api/stations/search', { method: 'POST', body: JSON.stringify({
  reference_system: 'Sol', filters: { type: { value: ['Orbis Starport', 'Coriolis Starport'] } }, size: 2, page: 0 }) });
console.log('station fields:', st?.results?.[0] ? keys(st.results[0]).join(', ') : 'none');

// 4. Spansh system dump: bodies + stations with body links
const sysDump = await j('https://spansh.co.uk/api/search', { method: 'POST', body: JSON.stringify({ filters: { name: { value: 'Sol' } }, size: 1 }) });
const rec = sysDump?.results?.[0];
console.log('system search record keys:', keys(rec).join(', '));
if (rec?.id64) {
  const d = await j(`https://spansh.co.uk/api/system/${rec.id64}`);
  const stations = d?.record?.stations ?? [];
  console.log('system dump station fields:', stations[0] ? Object.keys(stations[0]).join(', ') : 'none');
  console.log('carrier-type stations in dump:', stations.filter((x) => /Carrier/.test(x.type ?? '')).length, 'of', stations.length);
  const sample = stations.find((x) => /Carrier/.test(x.type ?? '')) ?? stations[0];
  console.log('sample:', JSON.stringify({ ...sample, market: undefined }).slice(0, 600));
}

// 4b. Spansh dump for the system the carriers are in (carriers near a body?)
const sys2 = await j('https://spansh.co.uk/api/search', { method: 'POST', body: JSON.stringify({ filters: { name: { value: sys } }, size: 1 }) });
const r2 = sys2?.results?.[0];
if (r2?.id64) {
  const d = await j(`https://spansh.co.uk/api/system/${r2.id64}`);
  const stations = d?.record?.stations ?? [];
  const cs = stations.filter((x) => /Carrier/.test(x.type ?? ''));
  console.log(sys, 'dump: stations', stations.length, 'carriers', cs.length);
  if (cs[0]) console.log('carrier in dump:', JSON.stringify({ ...cs[0], market: undefined }).slice(0, 600));
}

// 5. EDSM
const e1 = await j(`https://www.edsm.net/api-system-v1/stations?systemName=${encodeURIComponent('Sol')}`);
console.log('EDSM stations fields:', e1?.stations?.[0] ? Object.keys(e1.stations[0]).join(', ') : 'none', '| sample:', JSON.stringify(e1?.stations?.[0]).slice(0, 400));
const e2 = await j(`https://www.edsm.net/api-system-v1/traffic?systemName=${encodeURIComponent('Sol')}`);
console.log('EDSM traffic:', JSON.stringify(e2).slice(0, 400));

// 6. Budget probe: size of a full market fetch for one station, repeated for throughput
const t0 = Date.now();
for (let i = 0; i < 5; i++) await j('https://spansh.co.uk/api/stations/search', { method: 'POST', body: JSON.stringify({ reference_system: 'Sol', filters: { type: { value: ['Orbis Starport'] } }, size: 25, page: i }) });
console.log('5 paged queries ms:', Date.now() - t0);
