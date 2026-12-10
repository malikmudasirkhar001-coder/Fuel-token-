import webpush from 'web-push';
const E = process.env;
export async function redis(...cmd) {
  const r = await fetch(E.UPSTASH_REDIS_REST_URL || E.KV_REST_API_URL, { method: 'POST',
    headers: { Authorization: `Bearer ${E.UPSTASH_REDIS_REST_TOKEN || E.KV_REST_API_TOKEN}` }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
export const all = async key => ((await redis('HVALS', key)) || []).map(x => JSON.parse(x));
// Push keys are created once and kept in the database
export async function keys() {
  await redis('SETNX', 'vapid', JSON.stringify(webpush.generateVAPIDKeys()));
  return JSON.parse(await redis('GET', 'vapid'));
}
export async function push(title, body, tag) {
  const k = await keys();
  webpush.setVapidDetails('mailto:admin@example.com', k.publicKey, k.privateKey);
  let sent = 0;
  for (const s of await all('subs')) {
    try { await webpush.sendNotification(s, JSON.stringify({ title, body, tag }), { urgency: 'high', TTL: 86400 }); sent++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await redis('HDEL', 'subs', s.endpoint); }
  }
  return sent;
}
