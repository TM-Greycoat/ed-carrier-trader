// Round 3: Spansh trade endpoints (loops / route) - limits, shape, job latency.
import { mkdirSync, writeFileSync } from 'node:fs';

const SPANSH = 'https://spansh.co.uk/api';
const OUT = 'spike-out';
mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { 'User-Agent': 'ed-carrier-trader-spike' };
const SOL_STATION = 128016896; // Abraham Lincoln (Sol)

async function job(name, path, form) {
  const t = Date.now();
  const body = new URLSearchParams(Object.entries(form).map(([k, v]) => [k, String(v)]));
  const q = await fetch(`${SPANSH}${path}`, {
    method: 'POST',
    headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const qt = await q.text();
  log(`\n[${name}] POST ${path} ${JSON.stringify(form)}\n   queue status=${q.status} body=${qt.slice(0, 300)}`);
  let id;
  try { id = JSON.parse(qt).job; } catch { /* */ }
  if (!id) return;
  for (let i = 0; i < 60; i++) {
    await sleep(2000);
    const r = await fetch(`${SPANSH}/results/${id}`, { headers: UA });
    const text = await r.text();
    if (r.status === 202) continue;
    writeFileSync(`${OUT}/${name}.json`, text);
    log(`   done status=${r.status} after ${Date.now() - t} ms, bytes=${text.length}`);
    let j;
    try { j = JSON.parse(text); } catch { log('   (not json)', text.slice(0, 300)); return; }
    if (r.status !== 200) { log('   body=', text.slice(0, 500)); return; }
    const res = j.result;
    log(`   result type=${Array.isArray(res) ? 'array' : typeof res} len=${Array.isArray(res) ? res.length : Object.keys(res || {}).length}`);
    log('   first=', JSON.stringify(Array.isArray(res) ? res[0] : res).slice(0, 1800));
    return j;
  }
  log('   TIMEOUT waiting for result');
}

const common = { requires_large_pad: 1, allow_planetary: 0, allow_player_owned: 0, max_price_age: 3 * 86400 };

await job('loops-galaxy', '/trade/loops', { ...common, loop_size: 2, top: 50, min_supply: 25000, max_hop_distance: 0 });
await job('loops-near-sol-2000', '/trade/loops', { ...common, near_market_id: SOL_STATION, within: 2000, loop_size: 2, top: 50, min_supply: 25000, max_hop_distance: 500 });
await job('loops-near-sol-hop0', '/trade/loops', { ...common, near_market_id: SOL_STATION, within: 2000, loop_size: 2, top: 50, min_supply: 25000, max_hop_distance: 0 });
await job('loops-near-sol-within5000', '/trade/loops', { ...common, near_market_id: SOL_STATION, within: 5000, loop_size: 2, top: 50, min_supply: 25000, max_hop_distance: 500 });
await job('route-hop1-500', '/trade/route', { ...common, starting_market_id: SOL_STATION, max_hops: 1, max_hop_distance: 500, max_cargo: 25000, starting_capital: 5000000000 });
await job('route-hop1-nolimit', '/trade/route', { ...common, starting_market_id: SOL_STATION, max_hops: 1, max_hop_distance: 0, max_cargo: 25000, starting_capital: 5000000000 });
await job('route-hop1-nolimit-nopad', '/trade/route', { starting_market_id: SOL_STATION, max_hops: 1, max_hop_distance: 0, max_cargo: 25000, starting_capital: 5000000000, max_price_age: 3 * 86400 });
