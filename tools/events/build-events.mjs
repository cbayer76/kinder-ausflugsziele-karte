// Baut events.json aus den Quell-Caches (tools/events/cache/*.json).
// usage: node build-events.mjs [--baseline]   (TODAY=JJJJ-MM-TT zum Testen)
// --baseline: erster Lauf, nichts wird als „Neu“ markiert.
import fs from 'node:fs';
import { HOME, WINDOW_DAYS, eventKey, venueKey, isCourseOrAdult, ageFits, artOf, priceInfo, isOngoing, inRegion, inWindow, haversine } from './lib.mjs';

const UA = 'kinder-ausflugsziele-karte (https://github.com/cbayer76/kinder-ausflugsziele-karte)';
const ROOT = new URL('../../', import.meta.url);
const OUT = new URL('events.json', ROOT);
const CACHE = new URL('./cache/', import.meta.url);
const baseline = process.argv.includes('--baseline');
const today = process.env.TODAY || new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date());
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SOURCE_NAMES = {
  frankenkids: 'frankenkids.de', curt: 'curt.de (Familie)', muenchen: 'muenchen.de (Familie/Kinder)', 'in-muenchen': 'in-muenchen.de Kinderprogramm',
  frankentourismus: 'Frankentourismus Familienland', mummpitz: 'Theater Mummpitz', pfuetze: 'Theater Pfütze', mtfk: 'Münchner Theater für Kinder',
  marionetten: 'Schwabacher Marionettenbühne',
};

// --- vorheriger Stand: firstSeen und bekannte Orte (dient als Geo-Cache) ---
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { events: [], venues: {} };
const prevByKey = new Map(prev.events.map(e => [e.key, e]));
const venues = { ...(prev.venues || {}) };   // venueKey -> {lat, lon, approx, driveMin, driveKm, city}

// --- Quellen einlesen ---
const sources = []; let raw = [];
for (const f of fs.existsSync(CACHE) ? fs.readdirSync(CACHE).filter(f => f.endsWith('.json')) : []) {
  const id = f.replace(/\.json$/, '');
  const c = JSON.parse(fs.readFileSync(new URL(f, CACHE), 'utf8'));
  sources.push({ id, name: SOURCE_NAMES[id] || id, fetchedAt: c.fetchedAt, complete: c.complete !== false, raw: c.events.length });
  if (c.complete === false) {
    // Quelle unvollständig (z. B. gebremst): alten Stand dieser Quelle behalten
    const kept = prev.events.filter(e => e.source === id);
    console.warn(`Quelle ${id} unvollständig – behalte ${kept.length} Events vom letzten Stand.`);
    raw.push(...kept.map(e => ({ ...e, _kept: true })));
  } else raw.push(...c.events);
}

// --- filtern ---
const stats = { roh: raw.length, kurs: 0, alter: 0, zeitraum: 0, region: 0, doppelt: 0, ortUnbekannt: 0 };
let list = [];
for (const r of raw) {
  if (r._kept) { list.push(r); continue; }
  if (isCourseOrAdult(r)) { stats.kurs++; continue; }
  if (!ageFits(r.age)) { stats.alter++; continue; }
  if (!inWindow(r.start, today)) { stats.zeitraum++; continue; }
  list.push(r);
}

// --- Dauerangebote zusammenfassen (z. B. Ausstellung täglich) ---
const ongoing = new Map(); const single = [];
for (const r of list) {
  if (r._kept || !isOngoing(r)) { single.push(r); continue; }
  const k = `${r.title}|${venueKey(r.venue)}`;
  const o = ongoing.get(k);
  if (!o) ongoing.set(k, { ...r, ongoing: true, until: r.end || r.start });
  else { if (r.start < o.start) o.start = r.start; if ((r.end || r.start) > o.until) o.until = r.end || r.start; }
}
list = [...single, ...ongoing.values()];

// --- Doppelte über alle Quellen entfernen ---
const byKey = new Map();
const score = e => (e.age ? 2 : 0) + (e.cost ? 1 : 0) + (e.organizerUrl ? 1 : 0);
for (const e of list) {
  const k = e._kept ? e.key : eventKey(e);
  const o = byKey.get(k);
  if (!o) byKey.set(k, { ...e, key: k });
  else { stats.doppelt++; if (!e._kept && score(e) > score(o)) byKey.set(k, { ...e, key: k, alsoIn: [...(o.alsoIn || []), o.source] }); else (o.alsoIn ||= []).push(e.source); }
}
list = [...byKey.values()];
// zweiter Abgleich: gleicher Titel + gleicher Beginn + gleiche Stadt (Ortsnamen schreiben Quellen verschieden)
{
  const n2 = e => `${eventKey({ title: e.title, venue: '', start: e.start })}|${String(e.venue?.city || '').toLowerCase()}`;
  const seen = new Map(); const keep = [];
  for (const e of list) {
    if (e._kept || !e.venue?.city) { keep.push(e); continue; }
    const k = n2(e), o = seen.get(k);
    if (!o) { seen.set(k, e); keep.push(e); }
    else { stats.doppelt++; (o.alsoIn ||= []).push(e.source); if (score(e) > score(o)) Object.assign(o, { ...e, key: o.key, alsoIn: o.alsoIn }); }
  }
  list = keep;
}

// --- Orte geokodieren (nur neue) ---
async function geocode(q) {
  const u = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=de&q=' + encodeURIComponent(q);
  const res = await fetch(u, { headers: { 'User-Agent': UA } }); await sleep(1100);
  if (!res.ok) return null; const j = await res.json(); return j[0] ? { lat: +j[0].lat, lon: +j[0].lon } : null;
}
const todo = new Map();
for (const e of list) { if (e._kept) continue; const vk = venueKey(e.venue); if (!venues[vk] && !todo.has(vk)) todo.set(vk, e.venue); }
console.log(`Neue Orte zu geokodieren: ${todo.size}`);
for (const [vk, v] of todo) {
  let g = null, approx = false;
  if (v.lat && v.lon) g = { lat: v.lat, lon: v.lon };
  if (!g && v.address) g = await geocode(`${v.address}, ${v.zip} ${v.city}`.replace(/^,\s*/, ''));
  if (!g && v.name) g = await geocode(`${v.name}, ${v.city}`);
  if (!g && v.city) { g = await geocode(v.city); approx = true; }
  if (g) venues[vk] = { ...g, approx, city: v.city };
}

// --- Orte ohne Stadt: Stadt per Rückwärtssuche ergänzen ---
for (const v of Object.values(venues)) {
  if (v.city || !v.lat || v.cityChecked) continue;
  const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&lat=${v.lat}&lon=${v.lon}`, { headers: { 'User-Agent': UA } }); await sleep(1100);
  if (res.ok) { const a = (await res.json()).address || {}; v.city = a.city || a.town || a.village || a.municipality || ''; }
  v.cityChecked = true;
}

// --- Fahrzeiten ab Schwabach (OSRM, gebündelt) ---
const needDrive = Object.entries(venues).filter(([, v]) => v.driveMin == null && v.lat);
for (let i = 0; i < needDrive.length; i += 80) {
  const chunk = needDrive.slice(i, i + 80);
  const coords = [`${HOME.lon},${HOME.lat}`, ...chunk.map(([, v]) => `${v.lon},${v.lat}`)].join(';');
  const res = await fetch(`https://router.project-osrm.org/table/v1/driving/${coords}?sources=0&annotations=duration,distance`, { headers: { 'User-Agent': UA } });
  if (res.ok) { const j = await res.json(); chunk.forEach(([, v], n) => { const d = j.durations?.[0]?.[n + 1], m = j.distances?.[0]?.[n + 1]; if (d != null) { v.driveMin = Math.round(d / 60); v.driveKm = Math.round(m / 100) / 10; } }); }
  await sleep(1500);
}

// --- Region, Felder, „Neu“ ---
const events = [];
for (const e of list) {
  if (e._kept) { const { _kept, ...rest } = e; events.push({ ...rest, stale: true }); continue; }
  const v = venues[venueKey(e.venue)];
  if (!v) { stats.ortUnbekannt++; continue; }
  if (!inRegion(e.venue.city || v.city, v.driveMin)) { stats.region++; continue; }
  const p = prevByKey.get(e.key);
  const { price, free } = priceInfo(e.cost);
  events.push({
    key: e.key, title: e.title, art: e.art || artOf(e), start: e.start.replace(' ', 'T').slice(0, 16), end: e.end ? e.end.replace(' ', 'T').slice(0, 16) : null,
    allDay: !!e.allDay, ongoing: !!e.ongoing, until: e.ongoing ? e.until.slice(0, 10) : null,
    venue: e.venue.name, addr: [e.venue.address, `${e.venue.zip || ''} ${e.venue.city || ''}`.trim()].filter(Boolean).join(', '), city: e.venue.city || v.city || 'Ort unbekannt',
    lat: v.lat, lon: v.lon, approx: !!v.approx, driveMin: v.driveMin ?? null, driveKm: v.driveKm ?? null,
    distanceKm: Math.round(haversine(HOME.lat, HOME.lon, v.lat, v.lon) * 10) / 10,
    age: e.age || null, price, free,
    status: e.cancelled ? 'abgesagt' : e.soldOut ? 'ausverkauft' : 'ok',
    url: [e.organizerUrl, e.sourceUrl].map(u => (u || '').trim()).map(u => /^https?:\/\//.test(u) ? u : /^www\.|^[\w-]+\.[a-z]{2,}(\/|$)/i.test(u) ? 'https://' + u : '').find(Boolean) || null, sourceUrl: e.sourceUrl, source: e.source, alsoIn: e.alsoIn || [],
    firstSeen: p?.firstSeen || today, baseline: p ? !!p.baseline : baseline, checked: today,
  });
}
events.sort((a, b) => a.start.localeCompare(b.start) || (a.city === 'Schwabach' ? -1 : 0) - (b.city === 'Schwabach' ? -1 : 0) || a.title.localeCompare(b.title));

const out = { generatedAt: new Date().toISOString(), today, windowDays: WINDOW_DAYS, sources: sources.map(s => ({ ...s, used: events.filter(e => e.source === s.id).length })), stats, venues, events };
fs.writeFileSync(OUT, JSON.stringify(out, null, 0).replace(/},{"key"/g, '},\n{"key"'));
console.log(JSON.stringify({ events: events.length, ...stats }));
