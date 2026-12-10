import { redis, push } from './_lib.js';
// Called by QStash at the reminder time, even if your browser is not open
export default async function handler(req, res) {
  if (!process.env.CRON_SECRET || req.headers['x-secret'] !== process.env.CRON_SECRET) return res.status(401).end();
  const raw = await redis('HGET', 'tokens', req.body.id);
  const t = raw && JSON.parse(raw);
  if (!t || t.done || t.sent) return res.status(200).end();
  const sent = await push('⛽ Fuel token reminder', `Collect the new token for ${t.car}. ${t.details}`, t.id);
  if (!sent) return res.status(500).end(); // QStash retries
  await redis('HSET', 'tokens', t.id, JSON.stringify({ ...t, sent: true }));
  res.status(200).end();
}
