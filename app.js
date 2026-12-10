import { randomUUID } from 'node:crypto';
import { redis, all, keys, push } from './_lib.js';
const E = process.env, WEEK = 7 * 864e5;

async function create(req, car, details, received, test) {
  const now = Date.now(), due = test ? now + 60000 : received + WEEK;
  if (!car || !Number.isFinite(due) || (!test && received > now + 60000)) throw new Error('Check vehicle number and date (not in the future)');
  const t = { id: randomUUID(), car, details, received, due, test, done: false, sent: false };
  const host = E.VERCEL_PROJECT_PRODUCTION_URL || req.headers.host;
  // Save first so data is never lost, then schedule the alert
  await redis('HSET', 'tokens', t.id, JSON.stringify(t));
  const r = await fetch(`${E.QSTASH_URL || 'https://qstash.upstash.io'}/v2/publish/https://${host}/api/send`, { method: 'POST',
    headers: { Authorization: `Bearer ${E.QSTASH_TOKEN}`, 'Content-Type': 'application/json',
      'Upstash-Not-Before': String(Math.floor(Math.min(Math.max(due, now + 5000), now + WEEK) / 1000)),
      'Upstash-Forward-X-Secret': E.CRON_SECRET },
    body: JSON.stringify({ id: t.id }) });
  if (!r.ok) { await redis('HDEL', 'tokens', t.id); throw new Error('Alert could not be scheduled: ' + await r.text()); }
}

export default async function handler(req, res) {
  if (!E.APP_PIN || req.headers['x-pin'] !== encodeURIComponent(E.APP_PIN)) return res.status(401).json({ error: 'Wrong password' });
  try {
    const b = req.body || {};
    if (b.action === 'add') await create(req, String(b.car || '').trim().toUpperCase(), String(b.details || '').trim(), b.received, !!b.test);
    if (b.action === 'renew') {
      const old = JSON.parse(await redis('HGET', 'tokens', b.id));
      if (!old.done) {
        await create(req, old.car, old.details, Date.now(), old.test);
        await redis('HSET', 'tokens', old.id, JSON.stringify({ ...old, done: true }));
      }
    }
    if (b.action === 'delete') await redis('HDEL', 'tokens', b.id);
    if (b.action === 'subscribe') await redis('HSET', 'subs', b.sub.endpoint, JSON.stringify(b.sub));
    if (b.action === 'test' && !await push('⛽ Test alert', 'Notifications are working.', 'test')) throw new Error('Enable alerts first');
    res.status(200).json({ tokens: await all('tokens'), key: (await keys()).publicKey });
  } catch (e) { res.status(400).json({ error: e.message }); }
}
