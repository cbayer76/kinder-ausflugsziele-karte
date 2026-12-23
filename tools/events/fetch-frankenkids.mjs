// Holt kommende Events aus der offenen Schnittstelle von frankenkids.de – langsam und höflich.
// usage: node fetch-frankenkids.mjs [tage=92]  → schreibt cache/frankenkids.json
// Bei 403/429 wird sofort abgebrochen (Exit-Code 2); die Seite soll nie belastet werden.
import fs from 'node:fs';
const UA = 'kinder-ausflugsziele-karte (https://github.com/cbayer76/kinder-ausflugsziele-karte)';
const DAYS = +(process.argv[2] || 92);
const PAUSE_MS = 12000;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const iso = d => d.toISOString().slice(0, 10);
const today = new Date(); const end = new Date(Date.now() + DAYS * 864e5);
const dec = s => (s || '').replace(/&#8211;/g, '–').replace(/&#8212;/g, '—').replace(/&#038;|&amp;/g, '&').replace(/&#8222;|&#8220;|&#8221;/g, '"').replace(/&#8217;/g, '’').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').trim();
const text = html => dec((html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
// Altersangabe aus dem Text: "ab 5 Jahren", "3-6 Jahre", "(5 ± 2)" ...
export function ageFrom(t) {
  t = t || '';
  let m = t.match(/(\d{1,2})\s*[-–bis ]+\s*(\d{1,2})\s*(?:J\b|Jahr)/i); if (m) return { min: +m[1], max: +m[2], text: `${m[1]}–${m[2]} J.` };
  m = t.match(/ab\s*(\d{1,2})\s*(?:J\b|Jahr|\+)/i) || t.match(/\b(\d{1,2})\s*\+/); if (m) return { min: +m[1], max: null, text: `ab ${m[1]} J.` };
  return null;
}
const out = []; let page = 1, pages = 1;
fs.mkdirSync(new URL('./cache/', import.meta.url), { recursive: true });
while (page <= pages) {
  const url = `https://www.frankenkids.de/wp-json/tribe/events/v1/events?per_page=50&page=${page}&start_date=${iso(today)}&end_date=${iso(end)}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (res.status === 403 || res.status === 429) { console.error(`STOP: HTTP ${res.status} auf Seite ${page} – frankenkids blockt, Abbruch.`); process.exitCode = 2; break; }
  if (!res.ok) { console.error(`HTTP ${res.status} auf Seite ${page}`); process.exitCode = 1; break; }
  const d = await res.json(); pages = d.total_pages || 1;
  for (const e of d.events) {
    if (e.hide_from_listings || e.status !== 'publish') continue;
    const desc = text(e.description);
    const v = e.venue && !Array.isArray(e.venue) ? e.venue : {};
    out.push({
      source: 'frankenkids', sourceId: String(e.id), title: dec(e.title),
      start: e.start_date, end: e.end_date, allDay: !!e.all_day,
      venue: { name: dec(v.venue), address: dec(v.address), zip: v.zip || '', city: dec(v.city) },
      categories: (e.categories || []).map(c => dec(c.name)), tags: (e.tags || []).map(t => dec(t.name)),
      cost: dec(e.cost), age: ageFrom(desc) || ageFrom((e.tags || []).map(t => t.name).join(' ')),
      sourceUrl: e.url, organizerUrl: e.website || v.website || '',
      soldOut: /ausverkauft/i.test(desc + ' ' + e.title), cancelled: /abgesagt|entfällt/i.test(desc + ' ' + e.title),
    });
  }
  console.log(`Seite ${page}/${pages}: ${out.length} Events`);
  page++; if (page <= pages) await sleep(PAUSE_MS);
}
fs.writeFileSync(new URL('./cache/frankenkids.json', import.meta.url), JSON.stringify({ fetchedAt: new Date().toISOString(), complete: !process.exitCode, events: out }, null, 1));
