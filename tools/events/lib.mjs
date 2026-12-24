// Reine Regeln des Event-Anzeigers (ohne Netz) – werden von build-events.mjs und den Tests genutzt.

export const HOME = { lat: 49.3346915, lon: 11.0294139 };   // Schwabach
export const MAX_DRIVE_MIN = 60;                            // Region: bis 1 Std. Fahrzeit …
export const EXTRA_CITIES = ['bamberg', 'bayreuth', 'munchen', 'muenchen'];  // … plus diese Städte
export const WINDOW_DAYS = 92;                              // ca. 3 Monate
export const NEW_DAYS = 7;                                  // „Neu“ = in den letzten 7 Tagen zuerst gefunden

const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/ß/g, 'ss').replace(/&/g, ' und ').replace(/[^a-z0-9]+/g, ' ').trim();

// Titel ohne Alterszusatz: „Ox und Esel (6+)“, „… (o.A.)“, „… (ab 4 Jahren)“, „… – ab 5 J.“ zählen wie der reine Titel
export const coreTitle = t => norm(String(t || '')
  .replace(/\(\s*(?:ab\s*)?\d{1,2}\s*(?:\+|J\b\.?|Jahren?)?\s*\)|\(\s*o\.?\s*A\.?\s*\)|\(\s*\d{1,2}\s*[-–]\s*\d{1,2}\s*(?:J\b\.?|Jahren?)?\s*\)/gi, ' ')
  .replace(/[\s,–-]+ab\s*\d{1,2}\s*(?:J\b\.?|Jahren?)\s*$/i, ' ')) || norm(t);
const vName = e => typeof e.venue === 'string' ? e.venue : e.venue?.name;
const minute = s => String(s || '').slice(0, 16).replace('T', ' ');

// Doppelte: gleicher Titel (ohne Alterszusatz) + gleicher Ort + gleicher Beginn
export const eventKey = e => `${coreTitle(e.title)}|${norm(vName(e))}|${norm(e.city || e.venue?.city)}|${minute(e.start)}`;
export const venueKey = v => `${norm(v.name)}|${norm(v.city)}`;

// Keine Events: Kurse, Eltern-/Babyangebote, Jugend
const SKIP_CATEGORIES = ['Eltern', 'Baby', 'Teens'];
const COURSE_RX = /(kurs|kurse|kursreihe|training|fruherziehung|krabbel|pekip|spielgruppe|kinderballett|ballettkurs|ballettschule|turnen|treff|elterncafe|after school|schnupper|voltigieren|gardetanz|garde|probe|infoabend|informationsabend|sprechstunde|beratung|schwangeren|stillcafe|yoga|fit mit)/;
export function isCourseOrAdult(e) {
  if ((e.categories || []).some(c => SKIP_CATEGORIES.includes(c))) return true;
  const t = norm([e.title, ...(e.tags || [])].join(' '));
  return COURSE_RX.test(t);
}

// Alter: unter 10 J. passend? Unbekanntes Alter bleibt drin.
export function ageFits(age) {
  if (!age || age.min == null) return true;
  return age.min < 10;
}

// Art für Filter und Anzeige
export function artOf(e) {
  const c = e.categories || []; const t = norm([e.title, ...(e.tags || [])].join(' '));
  if (/zirkus|circus|zauber|magic|flic ?flac/.test(t)) return 'Zirkus & Zauber';
  if (/musical/.test(t)) return 'Musical';
  if (/figuren|marionett|puppen|kasperl/.test(t)) return 'Figurentheater';
  if (c.includes('Theater')) return 'Theater';
  if (c.includes('Konzerte') || /konzert/.test(t)) return 'Konzert';
  if (c.includes('Literatur') || /lesung|vorlese|bilderbuch/.test(t)) return 'Lesung';
  if (c.includes('Filme') || /kino/.test(t)) return 'Kino';
  if (c.includes('Museen') || c.includes('Führungen')) return 'Museum & Führung';
  if (c.includes('Feste') || c.includes('Märkte') || /fasching|fest|markt/.test(t)) return 'Fest & Markt';
  if (c.includes('Freizeitparks')) return 'Freizeitpark';
  if (c.includes('Sport')) return 'Sport';
  return 'Mitmachen & Sonstiges';
}

export function priceInfo(cost) {
  const s = (cost || '').trim();
  if (!s) return { price: null, free: null };
  if (/kostenlos|frei\b|eintritt frei|gratis|^0(,00)?\s*€?$/i.test(s)) return { price: 'kostenlos', free: true };
  return { price: s, free: false };
}

// Dauerangebote (Ausstellung, Eisbahn …): ganztägig oder über viele Stunden – werden zusammengefasst
export function isOngoing(e) {
  if (e.allDay) return true;
  const a = new Date(e.start.replace(' ', 'T')), b = new Date((e.end || e.start).replace(' ', 'T'));
  return (b - a) / 36e5 >= 5;
}

export function inRegion(city, driveMin) {
  if (driveMin != null && driveMin <= MAX_DRIVE_MIN) return true;
  const n = norm(city).replace(/ /g, ''); return EXTRA_CITIES.some(c => n.startsWith(c));
}

// Stadt für Filter und Region. Quellen für einen Großraum setzen venue.area („München“): Umlandorte bis 50 km zählen dann dazu,
// außer sie liegen ohnehin im 1-Stunden-Umkreis. Die Adresse zeigt weiter den echten Ort.
const AREAS = { 'München': { lat: 48.1371, lon: 11.5754 } };
export function regionCity(venue, geo) {
  const real = venue.city || geo?.city || '', c = AREAS[venue.area];
  if (!c || !geo?.lat || (geo.driveMin != null && geo.driveMin <= MAX_DRIVE_MIN)) return real;
  return haversine(c.lat, c.lon, geo.lat, geo.lon) <= 50 ? venue.area : real;
}

export function isNew(firstSeen, today, baseline) {
  if (baseline) return false;
  return (new Date(today) - new Date(firstSeen)) / 864e5 < NEW_DAYS;
}

// Innerhalb des Fensters? (Ende inklusive)
export function inWindow(start, today, days = WINDOW_DAYS) {
  const d = start.slice(0, 10);
  const endDay = new Date(new Date(today + 'T12:00:00Z').getTime() + days * 864e5).toISOString().slice(0, 10);
  return d >= today && d <= endDay;
}

export function haversine(a, b, c, d) {
  const R = 6371, p = x => x * Math.PI / 180;
  const x = Math.sin(p(c - a) / 2) ** 2 + Math.cos(p(a)) * Math.cos(p(c)) * Math.sin(p(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

// --- Gleicher Ort, gleicher Titel, Doppelte ---
// Wörter, die keinen bestimmten Ort bezeichnen („Marionettentheater“ gibt es mehrmals in München)
const GENERIC = new Set('theater figurentheater marionettentheater puppentheater kindertheater buhne marionettenbuhne stadttheater stadt stadtbibliothek stadtbucherei bibliothek bucherei stadthalle halle saal haus gemeindehaus gemeindezentrum pfarrheim kirche museum kulturzentrum zentrum burgerhaus burgerzentrum kinder und jugendhaus jugendzentrum schule grundschule schloss park altstadt innenstadt fur der die das den dem des im in am an auf bei zum zur von vom mit'.split(' '));
const words = s => norm(s).split(' ').filter(Boolean);
const special = (name, city) => { const c = words(city), stem = c.map(w => w.slice(0, 5)); return words(name).filter(w => w.length > 2 && !GENERIC.has(w) && !stem.some(x => w.startsWith(x)) && !/^(munchn|nurnberg|furth|erlang|schwabach)/.test(w)); };

// Ort als { name, city, lat, lon, approx }. Bekannte Koordinaten entscheiden, sonst die eigentlichen Namensteile.
export function sameVenue(a, b) {
  const ca = norm(a.city), cb = norm(b.city); if (ca && cb && !ca.startsWith(cb) && !cb.startsWith(ca)) return false;
  if (norm(a.name) === norm(b.name)) return true;
  if (a.lat && b.lat && !a.approx && !b.approx) {
    const km = haversine(a.lat, a.lon, b.lat, b.lon); if (km <= 0.15) return true; if (km > 0.6) return false;
  }
  const A = special(a.name, a.city || b.city), B = special(b.name, b.city || a.city);
  return A.some(w => B.includes(w));
}

const STOP = new Set('der die das und ein eine einer im in von vom mit fur den dem des zum zur am an auf bei oder'.split(' '));
// Titel verschiedener Quellen: gleich oder der kürzere steckt vollständig im längeren („Conni – Musical“ / „Conni – Das Musical“)
export function sameTitle(a, b) {
  if (coreTitle(a) === coreTitle(b)) return true;
  const w = t => new Set(coreTitle(t).split(' ').filter(x => x && !STOP.has(x))); let A = w(a), B = w(b);
  if (A.size > B.size) [A, B] = [B, A];
  return A.size > 0 && [...A].every(x => B.has(x));
}

// Fasst Doppelte zusammen. place(e) liefert den Ort für sameVenue, score(e) die Güte. Ergebnis trägt variants (alle Schreibweisen) und alsoIn.
// Innerhalb einer Quelle nur bei gleichem Titel, über Quellen hinweg auch bei Titelvarianten.
export function mergeDuplicates(list, place, score = () => 0) {
  const byStart = new Map(), out = []; let merged = 0;
  for (const e of list) {
    const k = minute(e.start), near = byStart.get(k) || []; byStart.set(k, near);
    const hit = near.find(g => g.items.some(o => (coreTitle(o.title) === coreTitle(e.title) || (g.items.every(i => i.source !== e.source) && sameTitle(o.title, e.title))) && sameVenue(place(o), place(e))));
    if (hit) { hit.items.push(e); merged++; } else { const g = { items: [e] }; near.push(g); out.push(g); }
  }
  return { merged, events: out.map(({ items }) => {
    const best = items.reduce((a, b) => score(b) > score(a) ? b : a);
    const also = [...new Set(items.flatMap(i => [i.source, ...(i.alsoIn || [])]))].filter(s => s !== best.source);
    const fill = {}; for (const f of ['age', 'cost', 'organizerUrl']) if (!best._kept && !best[f]) { const o = items.find(i => i[f]); if (o) fill[f] = o[f]; }   // fehlende Angaben aus der anderen Quelle
    return { ...best, ...fill, alsoIn: also, variants: items.map(i => ({ title: i.title, place: place(i) })) };
  }) };
}

// --- „Neu“ je Stück, nicht je Termin ---
// pieces: { Kerntitel: [{ v: Ort, c: Stadt, lat, lon, f: zuerst gesehen, l: zuletzt gesehen, b: 1 = schon beim ersten Lauf da }] }
export function findPiece(pieces, title, place) {
  return (pieces[coreTitle(title)] || []).find(p => sameVenue({ name: p.v, city: p.c, lat: p.lat, lon: p.lon, approx: !p.lat }, place)) || null;
}
export function rememberPiece(pieces, title, place, { firstSeen, baseline, seen }) {
  const p = findPiece(pieces, title, place);
  if (p) { if (firstSeen < p.f) p.f = firstSeen; if (baseline) p.b = 1; if (seen > p.l) p.l = seen; return p; }
  const n = { v: place.name || '', c: place.city || '', ...(place.lat && !place.approx ? { lat: +place.lat.toFixed(4), lon: +place.lon.toFixed(4) } : {}), f: firstSeen, l: seen, ...(baseline ? { b: 1 } : {}) };
  (pieces[coreTitle(title)] ||= []).push(n); return n;
}
// Bestimmt für alle Events „bekannt oder neu“ und trägt alle Schreibweisen in pieces ein. Alle Termine eines Stücks an einem Ort bekommen
// denselben Stand – auch wenn nur einer davon über eine andere Schreibweise als bekannt erkannt wird.
export function markPieces(pieces, events, today, baseline = false) {
  const hits = e => e.variants.map(v => findPiece(pieces, v.title, v.place)).filter(Boolean);
  let open = events;
  for (let before = -1; open.length !== before;) {   // bekannte Stücke zuerst; ihre Schreibweisen machen weitere Termine bekannt
    before = open.length;
    open = open.filter(e => {
      const k = hits(e); if (!k.length) return true;
      const firstSeen = k.map(p => p.f).sort()[0], isBase = k.some(p => p.b);
      for (const v of e.variants) rememberPiece(pieces, v.title, v.place, { firstSeen, baseline: isBase, seen: today });
      return false;
    });
  }
  for (const e of open) for (const v of e.variants) rememberPiece(pieces, v.title, v.place, { firstSeen: today, baseline, seen: today });
  // Stände angleichen, bis sich nichts mehr ändert, dann ablesen
  for (let changed = true; changed;) {
    changed = false;
    for (const e of events) { const k = hits(e), f = k.map(p => p.f).sort()[0], b = k.some(p => p.b); for (const p of k) if (p.f !== f || !!p.b !== b) { p.f = f; if (b) p.b = 1; changed = true; } }
  }
  return events.map(e => { const p = hits(e)[0]; return { firstSeen: p.f, baseline: !!p.b }; });
}
// Nach gut einem Jahr ohne Termin vergessen – dann ist das Stück wieder neu
export function prunePieces(pieces, today, days = 400) {
  for (const [k, l] of Object.entries(pieces)) { const keep = l.filter(p => (new Date(today) - new Date(p.l)) / 864e5 <= days); if (keep.length) pieces[k] = keep; else delete pieces[k]; }
  return pieces;
}
