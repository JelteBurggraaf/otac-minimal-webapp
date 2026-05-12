import { getStore } from '@netlify/blobs';

const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(body, init = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...CORS, ...(init.headers ?? {}) },
  });
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

  const store  = getStore('otac-minimal');
  const action = new URL(req.url).searchParams.get('action');

  // Webapp → installation: participant entered their name
  if (action === 'set-name' && req.method === 'POST') {
    const { token, name } = await req.json().catch(() => ({}));
    if (!token || !name) return json({ error: 'Missing token or name' }, { status: 400 });
    await store.set(`name-${token}`, JSON.stringify({ name, at: Date.now() }));
    return json({ ok: true });
  }

  // Installation polls: has a participant started?
  if (action === 'poll-start') {
    const token = new URL(req.url).searchParams.get('token');
    const raw   = token ? await store.get(`name-${token}`, { type: 'json' }) : null;
    return json(raw ? { started: true, name: raw.name } : { started: false });
  }

  // Installation → webapp: game won
  if (action === 'set-won' && req.method === 'POST') {
    const { token } = await req.json().catch(() => ({}));
    if (!token) return json({ error: 'Missing token' }, { status: 400 });
    await store.set(`won-${token}`, '1');
    return json({ ok: true });
  }

  // Webapp polls: has the game been won?
  if (action === 'poll-won') {
    const token = new URL(req.url).searchParams.get('token');
    const raw   = token ? await store.get(`won-${token}`) : null;
    return json({ won: !!raw });
  }

  return json({ error: 'Unknown action' }, { status: 400 });
}
