// Holt das Kinderprogramm von in-muenchen.de: Listenseiten und je Reihe die Detailseite mit ALLEN Terminen.
// Die Liste nennt pro Reihe nur den nächsten Termin („9 Termine bis …“), deshalb der zweite Schritt.
// usage: node fetch-in-muenchen.mjs [tage=92]  → schreibt cache/in-muenchen.json (Dauer ca. 5–8 Min.)
// Höflich: 1 Abruf alle 5 s; bei 403/429 sofort Abbruch (Exit-Code 2, complete:false).
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { inWindow } from './lib.mjs';

const UA = 'kinder-ausflugsziele-karte (https://github.com/cbayer76/kinder-ausflugsziele-karte)';
const LIST = 'https://www.in-muenchen.de/themes/tipps-fur-kids';
const PAUSE_MS = 5000, MAX_PAGES = 8;

const dec = s => (s || '').replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const jsonLd = html => [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap(m => { try { const j = JSON.parse(m[1]); return j['@graph'] || [j]; } catch { return []; } });
const local = iso => iso ? (iso.length > 10 ? iso.slice(0, 19).replace('T', ' ') : iso + ' 00:00:00') : null;

const WORDS = { drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, zwei: 2 };
export function ageFrom(text) {
  const t = (text || '').replace(/\b(zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf)\b/gi, w => WORDS[w.toLowerCase()]);
  let m = t.match(/(\d{1,2})\s*(?:-|–|bis|und)\s*(\d{1,2})[\s-]*(?:J\b|Jahr|Jährig)/i);
  if (m && +m[1] < +m[2]) return { min: +m[1], max: +m[2], text: `${m[1]}–${m[2]} J.` };
  m = t.match(/\bab\s*(\d{1,2})\s*(?:J\b|Jahr)/i) || t.match(/\((\d{1,2})\s*\+\)/);
  return m ? { min: +m[1], max: null, text: `ab ${m[1]} J.` } : null;
}

export function categoryOf(genre, title) {
  const t = `${genre} ${title}`.toLowerCase();
  if (/workshop|bastel|handwerk|kunsthandwerk|gestaltung/.test(t)) return 'Kinder';
  if (/theater|musical|oper|schauspiel|märchen|zirkus|circus|zauber|puppen|kasperl|show|erzähl|weihnachtsstück|ballett|varieté/.test(t) && !/führung/.test(t)) return 'Theater';
  if (/kino|film/.test(t)) return 'Filme';
  if (/konzert|musik|jazz|rock|pop|klassik|percussion/.test(t)) return 'Konzerte';
  if (/lesung|hörspiel|bilderbuch|literatur/.test(t)) return 'Literatur';
  if (/führung|spaziergang/.test(t)) return 'Führungen';
  if (/fest|fasching|markt/.test(t)) return 'Feste';
  if (/sport|schach/.test(t)) return 'Sport';
  return 'Kinder';
}

// Kurse, Babyangebote und Ferienbetreuung (nur Reihen mit fortlaufender Teilnahme; einzelne Workshops bleiben drin)
export function isCourse(c) {
  const t = `${c.title} ${c.genre}`.toLowerCase();
  if (/\bbaby|bebés|selbstverteidigung|selbstbehauptung|sprachkurs|sprachcamp|\bcamp\b|kindertanz|ferienprogramm|infoabend|sommerakademie/.test(t)) return true;
  return /workshop|tanz\b/.test(c.genre.toLowerCase() + ' ' + (/workshop/i.test(c.title) ? 'workshop' : '')) && !/tanztheater/i.test(c.genre) && c.count > 3;
}

// „So, 24.1.2027 15:00–16:30 Uhr“, „Do, 24.12. 10:00 Uhr“ (ohne Jahr = nächstes passendes Datum)
export function parseWhen(s, today) {
  const m = (s || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})?(?:\s+(\d{1,2}):(\d{2})(?:\s*[–-]\s*(\d{1,2}):(\d{2}))?)?/); if (!m) return null;
  const p = x => String(x).padStart(2, '0'); let y = m[3] || today.slice(0, 4); let d = `${y}-${p(m[2])}-${p(m[1])}`;
  if (!m[3] && (new Date(today) - new Date(d)) / 864e5 > 180) d = `${+y + 1}${d.slice(4)}`;
  return { start: m[4] ? `${d} ${p(m[4])}:${m[5]}:00` : `${d} 00:00:00`, end: m[6] ? `${d} ${p(m[6])}:${m[7]}:00` : null, allDay: !m[4] };
}

export function parseList(html, today) {
  const places = new Map(); for (const x of jsonLd(html)) if (x.address && x['@id']) places.set(x['@id'].replace(/#.*$/, ''), x);
  const cards = [];
  for (const q of html.split(/(?=<div class="teaser-item)/).slice(1)) {
    if (!q.startsWith('<div class="teaser-item medium')) continue;
    const url = q.match(/href="(https:\/\/www\.in-muenchen\.de\/events\/[^"#]+\.html)"/)?.[1], title = dec(q.match(/class="title"[^>]*>([\s\S]*?)<\/a>/)?.[1]);
    if (!url || !title) continue;
    const loc = q.match(/class="location__link" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/), pl = loc && places.get(loc[1]);
    cards.push({
      url, title, genre: dec(q.match(/event-genre__tag">([\s\S]*?)<\/span>/)?.[1]), desc: dec(q.match(/class="description"[^>]*>([\s\S]*?)<\/a>/)?.[1]),
      when: parseWhen(dec(q.match(/date__when">([\s\S]*?)<\/b>/)?.[1]), today), count: +(q.match(/>(\d+) Termine</)?.[1] || 1),
      price: dec(q.match(/<div class="price">([\s\S]*?)<\/div>/)?.[1]) || null,
      venue: venueOf(pl) || { name: dec(loc?.[2] || q.match(/class="location__parent">([\s\S]*?)<\/div>/)?.[1]), address: null, zip: null, city: 'München' },
      soldOut: /ausverkauft/i.test(dec(q)), cancelled: /abgesagt/i.test(dec(q)),
    });
  }
  return cards;
}
function venueOf(p) {
  if (!p?.name) return null; const a = p.address || {};
  return { name: dec(p.name), address: a.streetAddress || null, zip: a.postalCode || null, city: a.addressLocality || 'München', ...(p.geo?.latitude ? { lat: +p.geo.latitude, lon: +p.geo.longitude } : {}) };
}

export function parseDetail(html) {
  const seen = new Map();
  for (const x of jsonLd(html)) {
    if (!x.startDate) continue; const o = [x.offers].flat().filter(Boolean);
    seen.set(x.startDate, { start: local(x.startDate), end: local(x.endDate), allDay: x.startDate.length <= 10, venue: venueOf(x.location), soldOut: o.length > 0 && o.every(i => /SoldOut/.test(i.availability || '')), cancelled: /Cancelled|Postponed/.test(x.eventStatus || '') });
  }
  const text = dec(html.match(/<h1[\s\S]*?id="tickets"/)?.[0].replace(/<(script|style)[\s\S]*?<\/\1>/g, ''));
  return { dates: [...seen.values()], age: ageFrom(text) };
}

export function toEvent(c, d) {
  return {
    source: 'in-muenchen', sourceId: `${c.url.split('/').pop().replace('.html', '')}@${d.start.slice(0, 16)}`, title: c.title, start: d.start, end: d.end, allDay: d.allDay,
    venue: { ...(d.venue || c.venue), area: 'München' }, categories: [categoryOf(c.genre, c.title)], tags: c.genre ? [c.genre] : [], cost: c.price, age: c.age || null,
    sourceUrl: c.url, organizerUrl: null, soldOut: !!d.soldOut, cancelled: !!d.cancelled,
  };
}

async function main() {
  const days = +(process.argv[2] || 92); const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
  const sleep = ms => new Promise(r => setTimeout(r, ms)); let complete = true;
  const get = async u => { const r = await fetch(u, { headers: { 'User-Agent': UA } }); await sleep(PAUSE_MS); if (r.status === 403 || r.status === 429) throw new Error(`STOP HTTP ${r.status}`); if (!r.ok) { console.error(`HTTP ${r.status} ${u}`); return null; } return r.text(); };
  const cards = new Map(), out = []; let details = 0, failed = 0;
  try {
    for (let p = 1; p <= MAX_PAGES; p++) {
      const html = await get(p === 1 ? LIST : `${LIST}?seite=${p}`); if (!html) { complete = false; break; }
      const list = parseList(html, today), fresh = list.filter(c => !cards.has(c.url)); fresh.forEach(c => cards.set(c.url, c));
      console.log(`Liste ${p}: ${list.length} Karten, ${fresh.length} neu`); if (!fresh.length || list.length < 50) break;
    }
    if (cards.size < 50) { complete = false; console.error('Zu wenige Karten – hat sich der Seitenaufbau geändert?'); }
    for (const c of cards.values()) {
      c.age = ageFrom(`${c.title} ${c.desc}`);
      if (isCourse(c) || /online|streaming/i.test(c.venue.name) || (c.when && !inWindow(c.when.start, today, days))) continue;   // Karte zeigt den nächsten Termin: liegt er hinter dem Fenster, tun es alle
      let dates = c.when ? [{ ...c.when, soldOut: c.soldOut, cancelled: c.cancelled }] : [];
      if (c.count > 1 || !c.when) {
        const html = await get(c.url); details++;
        const d = html && parseDetail(html);
        if (d?.dates.length) { dates = d.dates; c.age ||= d.age; if (d.dates.length < c.count - 1) console.warn(`Weniger Termine als angekündigt: ${c.title} (${d.dates.length}/${c.count})`); } else { failed++; console.warn(`Keine Termine auf der Detailseite: ${c.url}`); }
      }
      for (const d of dates) if (inWindow(d.start, today, days)) out.push(toEvent(c, d));
    }
    if (failed > details * 0.2) complete = false;
  } catch (e) { console.error(e.message); complete = false; process.exitCode = 2; }
  fs.mkdirSync(new URL('./cache/', import.meta.url), { recursive: true });
  fs.writeFileSync(new URL('./cache/in-muenchen.json', import.meta.url), JSON.stringify({ fetchedAt: new Date().toISOString(), complete, events: out }, null, 1));
  console.log(`${cards.size} Karten, ${details} Detailseiten, ${failed} ohne Termine, ${out.length} Termine, vollständig: ${complete}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
