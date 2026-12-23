// Web Push ohne Zusatzdienst und ohne Fremdpaket.
// Die Nachricht wird OHNE Inhalt geschickt; der Service Worker (sw.js) holt sich die Zahl der neuen Events selbst aus events.json.
//   node tools/events/push.mjs keys   → erzeugt das Schlüsselpaar und legt es in .env ab (nie committen!)
//   node tools/events/push.mjs send   → schickt an alle Geräte aus PUSH_SUBSCRIPTIONS (.env oder Umgebung)
// .env-Felder: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_SUBSCRIPTIONS (JSON-Liste der Geräte-Anmeldungen)
import fs from 'node:fs';
import crypto from 'node:crypto';
const ENV = new URL('../../.env', import.meta.url);
const CONTACT = 'https://github.com/cbayer76/kinder-ausflugsziele-karte';
const b64u = b => Buffer.from(b).toString('base64url');
function readEnv() {
  const env = { ...process.env };
  if (fs.existsSync(ENV)) for (const line of fs.readFileSync(ENV, 'utf8').split('\n')) { const m = line.match(/^([A-Z_]+)=(.*)$/); if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^'(.*)'$/, '$1'); }
  return env;
}
const cmd = process.argv[2];
if (cmd === 'keys') {
  if (fs.existsSync(ENV) && /VAPID_PRIVATE_KEY=/.test(fs.readFileSync(ENV, 'utf8'))) { console.log('Schlüssel existieren schon in .env – nichts geändert.'); process.exit(0); }
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jp = publicKey.export({ format: 'jwk' }), js = privateKey.export({ format: 'jwk' });
  const pub = b64u(Buffer.concat([Buffer.from([4]), Buffer.from(jp.x, 'base64url'), Buffer.from(jp.y, 'base64url')]));
  fs.appendFileSync(ENV, `VAPID_PUBLIC_KEY=${pub}\nVAPID_PRIVATE_KEY=${js.d}\nPUSH_SUBSCRIPTIONS='[]'\n`, { mode: 0o600 });
  console.log('Öffentlicher Schlüssel (darf in index.html):\n' + pub);
} else if (cmd === 'send') {
  const env = readEnv();
  const subs = JSON.parse(env.PUSH_SUBSCRIPTIONS || '[]');
  if (!env.VAPID_PRIVATE_KEY || !subs.length) { console.log('Keine Schlüssel oder keine Geräte angemeldet – nichts gesendet.'); process.exit(0); }
  const pub = Buffer.from(env.VAPID_PUBLIC_KEY, 'base64url');
  const key = crypto.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: env.VAPID_PRIVATE_KEY, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) } });
  let ok = 0;
  for (const s of subs) {
    const aud = new URL(s.endpoint).origin;
    const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
    const body = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: CONTACT }));
    const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
    const res = await fetch(s.endpoint, { method: 'POST', headers: { TTL: '86400', Urgency: 'normal', Authorization: `vapid t=${head}.${body}.${b64u(sig)}, k=${env.VAPID_PUBLIC_KEY}`, 'Content-Length': '0' } });
    console.log(`${new URL(s.endpoint).host}: HTTP ${res.status}${res.status === 404 || res.status === 410 ? ' (Gerät abgemeldet – aus PUSH_SUBSCRIPTIONS entfernen)' : ''}`);
    if (res.ok) ok++;
  }
  process.exit(ok ? 0 : 1);
} else console.log('usage: node tools/events/push.mjs keys|send');
