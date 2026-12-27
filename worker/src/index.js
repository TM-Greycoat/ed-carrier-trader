// Two jobs:
//  1. Cron: GitHub's own cron is best-effort and often skips runs, so this Worker's (reliable) Cloudflare cron
//     starts the data refresh workflow instead, passing the registered carrier IDs as a workflow input.
//  2. POST /carriers: the app registers the user's carrier ID so the pipeline tracks its market. Only the ID and a
//     last-seen time are stored; IDs not heard from for 14 days are dropped. No IPs or other request data are kept.
const ID_RE = /^[A-Z0-9]{3}-[A-Z0-9]{3}$/;
const DAY = 86400;
const TTL = 14 * DAY;
const REFRESH_AFTER = 23 * 3600; // re-registering sooner than this is a no-op (no database write)
const MAX_DISPATCH_IDS = 2000; // workflow inputs are limited in size

const normalize = (v) => {
  const s = String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 6 ? `${s.slice(0, 3)}-${s.slice(3)}` : '';
};

async function activeCarriers(env) {
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare('DELETE FROM carriers WHERE last_seen < ?').bind(now - TTL).run();
  const { results } = await env.DB.prepare('SELECT id FROM carriers ORDER BY last_seen DESC LIMIT ?').bind(MAX_DISPATCH_IDS).all();
  return results.map((r) => r.id);
}

async function dispatch(env) {
  let ids = [];
  try {
    ids = await activeCarriers(env);
  } catch (e) {
    console.warn(`carrier lookup failed: ${e.message}`); // still refresh the market data
  }
  const res = await fetch(`https://api.github.com/repos/${env.REPO}/actions/workflows/${env.WORKFLOW}/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'ed-carrier-trader-scheduler',
    },
    body: JSON.stringify({ ref: 'main', inputs: { carriers: ids.join(',') } }),
  });
  if (res.status !== 204) throw new Error(`workflow dispatch failed: ${res.status} ${await res.text()}`);
}

const cors = (env) => ({
  'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  Vary: 'Origin',
});
const json = (env, body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors(env), 'Content-Type': 'application/json' } });

async function register(request, env) {
  let body;
  try {
    body = JSON.parse((await request.text()).slice(0, 500));
  } catch {
    return json(env, { error: 'invalid JSON' }, 400);
  }
  const id = normalize(body?.id);
  if (!ID_RE.test(id)) return json(env, { error: 'invalid carrier ID (expected XXX-XXX)' }, 400);
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare('INSERT INTO carriers (id, last_seen) VALUES (?1, ?2) ON CONFLICT(id) DO UPDATE SET last_seen = ?2 WHERE last_seen < ?2 - ?3')
    .bind(id, now, REFRESH_AFTER).run();
  return json(env, { id });
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(dispatch(env));
  },
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env) });
    if (request.method === 'POST' && pathname === '/carriers') {
      try {
        return await register(request, env);
      } catch (e) {
        return json(env, { error: 'unavailable' }, 503);
      }
    }
    return json(env, { error: 'not found' }, 404);
  },
};
