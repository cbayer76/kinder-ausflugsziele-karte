// Reine Regeln des Event-Anzeigers (ohne Netz) – werden von build-events.mjs und den Tests genutzt.

export const HOME = { lat: 49.3346915, lon: 11.0294139 };   // Schwabach
export const MAX_DRIVE_MIN = 60;                            // Region: bis 1 Std. Fahrzeit …
export const EXTRA_CITIES = ['bamberg', 'bayreuth', 'munchen', 'muenchen'];  // … plus diese Städte
export const WINDOW_DAYS = 92;                              // ca. 3 Monate
export const NEW_DAYS = 7;                                  // „Neu“ = in den letzten 7 Tagen zuerst gefunden

const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/ß/g, 'ss').replace(/&/g, ' und ').replace(/[^a-z0-9]+/g, ' ').trim();

// Doppelte: gleicher Titel + gleicher Ort + gleicher Beginn
export const eventKey = e => `${norm(e.title)}|${norm(typeof e.venue === 'string' ? e.venue : e.venue?.name)}|${(e.start || '').slice(0, 16)}`;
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
  if (/zirkus|circus|zauber|magic/.test(t)) return 'Zirkus & Zauber';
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
