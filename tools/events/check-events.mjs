// Tests der Regeln + Prüfung von events.json. Exit-Code ≠ 0 → nichts veröffentlichen.
// usage: node check-events.mjs [pfad/zu/events.json]
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { eventKey, isCourseOrAdult, ageFits, artOf, priceInfo, isOngoing, inRegion, regionCity, inWindow, isNew, coreTitle, sameVenue, sameTitle, mergeDuplicates, findPiece, rememberPiece, markPieces, prunePieces } from './lib.mjs';
import { parseList, parseDetail, parseWhen, ageFrom, isCourse, toEvent } from './fetch-in-muenchen.mjs';

let fails = 0; const t = (name, fn) => { try { fn(); console.log('ok  ', name); } catch (e) { fails++; console.log('FAIL', name, '–', e.message); } };

// --- Regeln (feste Kontrollwerte) ---
t('Zeitraum: 30 Tage ab 25.12. schließt 24.1. ein (Ende inklusive)', () => { assert.equal(inWindow('2027-01-24 14:00:00', '2026-12-25', 30), true); assert.equal(inWindow('2027-01-25 10:00:00', '2026-12-25', 30), false); });
t('Zeitraum: vergangene Events fallen heraus', () => assert.equal(inWindow('2026-12-24 16:00:00', '2026-12-25'), false));
t('Zeitraum: 3 Monate (92 Tage) ab 23.12. bis 25.3.', () => { assert.equal(inWindow('2027-03-25 11:00:00', '2026-12-23'), true); assert.equal(inWindow('2027-03-26 11:00:00', '2026-12-23'), false); });
t('Doppelte: gleicher Titel/Ort/Beginn ergibt gleichen Schlüssel', () => {
  const a = { title: 'Der Regenbogenfisch', venue: { name: 'Theater Salz+Pfeffer' }, start: '2027-01-23 15:00:00' };
  const b = { title: 'Der  Regenbogenfisch ', venue: { name: 'Theater Salz + Pfeffer' }, start: '2027-01-23 15:00' };
  const c = { ...a, start: '2027-01-24 15:00:00' };
  assert.equal(eventKey(a), eventKey(b)); assert.notEqual(eventKey(a), eventKey(c));
});
t('Alter: unter 10 passt, ab 10 nicht, unbekannt bleibt drin', () => { assert.equal(ageFits({ min: 4 }), true); assert.equal(ageFits({ min: 10 }), false); assert.equal(ageFits(null), true); });
t('Kurse und Elternangebote fallen heraus', () => {
  assert.equal(isCourseOrAdult({ title: 'Kinderballett (5-7 Jahre)', categories: ['Kinder'] }), true);
  assert.equal(isCourseOrAdult({ title: 'Krabbel-Café für Eltern mit Babys', categories: ['Baby'] }), true);
  assert.equal(isCourseOrAdult({ title: 'Der Froschkönig', categories: ['Theater'], tags: ['Kasperltheater'] }), false);
});
t('Art wird erkannt', () => {
  assert.equal(artOf({ title: 'Der Froschkönig', categories: ['Theater'], tags: ['Figurentheater'] }), 'Figurentheater');
  assert.equal(artOf({ title: 'Circus Krone Winterprogramm', categories: [] }), 'Zirkus & Zauber');
  assert.equal(artOf({ title: 'Flic Flac Nürnberg - Die 13. X-MAS-Show', categories: [] }), 'Zirkus & Zauber');  // Zirkus ohne „Zirkus“ im Namen
  assert.equal(artOf({ title: 'Vorlesespaß', categories: ['Literatur'] }), 'Lesung');
});
t('Preis: kostenlos erkannt, leer bleibt unbekannt', () => { assert.deepEqual(priceInfo('Eintritt frei'), { price: 'kostenlos', free: true }); assert.deepEqual(priceInfo(''), { price: null, free: null }); assert.equal(priceInfo('ab 9 €').free, false); });
t('Dauerangebot: ganztägig oder ≥ 5 Std.', () => { assert.equal(isOngoing({ allDay: true, start: '2027-01-10 00:00:00' }), true); assert.equal(isOngoing({ start: '2027-01-10 15:00:00', end: '2027-01-10 16:00:00' }), false); });
t('Region: ≤ 60 Min oder Bamberg/Bayreuth/München', () => { assert.equal(inRegion('Ansbach', 45), true); assert.equal(inRegion('Hof', 95), false); assert.equal(inRegion('München', 104), true); assert.equal(inRegion('Bayreuth', 70), true); });
t('Region: Münchner Umland zählt zu München, Nürnberg und Fernes nicht', () => {
  const planegg = { lat: 48.105, lon: 11.425, driveMin: 105 };
  assert.equal(regionCity({ city: 'Planegg', area: 'München' }, planegg), 'München'); assert.equal(regionCity({ city: 'Planegg' }, planegg), 'Planegg');
  assert.equal(regionCity({ city: 'Nürnberg', area: 'München' }, { lat: 49.44, lon: 11.1, driveMin: 25 }), 'Nürnberg'); assert.equal(regionCity({ city: 'Füssen', area: 'München' }, { lat: 47.57, lon: 10.70, driveMin: 160 }), 'Füssen');
});
t('Neu: nur innerhalb 7 Tagen, nie beim ersten Lauf', () => { assert.equal(isNew('2027-01-04', '2027-01-06', false), true); assert.equal(isNew('2026-12-21', '2027-01-06', false), false); assert.equal(isNew('2027-01-04', '2027-01-06', true), false); });

// --- Doppelte: Titel und Ort ---
const N = 'Nürnberg', M = 'München';
t('Titel: Alterszusätze zählen nicht, echte Unterschiede schon', () => {
  for (const x of ['Ox und Esel (6+)', 'Ox und Esel (o.A.)', 'Ox und Esel (ab 6 Jahren)', 'Ox und Esel (6-9 Jahre)', 'Ox und Esel – ab 6 J.', 'OX UND ESEL']) assert.equal(coreTitle(x), 'ox und esel', x);
  assert.notEqual(coreTitle('Die 7 Zwerge'), coreTitle('Die Zwerge')); assert.equal(coreTitle('(6+)'), '6');
});
t('Ort: andere Schreibweise = gleicher Ort', () => {
  for (const [a, b, c] of [['Theater Mummpitz', 'Theater Mummpitz im Kachelbau', N], ['Gasteig HP8', 'Gasteig HP8: Gasteig HP8 - Saal X', M], ['Apollotempel Cramer-Klett-Park', 'Nürnberger Marionettentheater Apollotempel', N], ['TamS', 'Lach- und Schießgesellschaft im TamS', M]])
    assert.equal(sameVenue({ name: a, city: c }, { name: b, city: c }), true, `${a} / ${b}`);
});
t('Ort: verschiedene Häuser bleiben verschieden', () => {
  for (const [a, b, c] of [['Marionettentheater Bille', 'Münchner Marionettentheater', M], ['Kinder- und Jugendhaus Suspect', 'Kulturwerkstatt auf AEG', N], ['Stadtbibliothek Langwasser', 'Stadtbibliothek Zentrum', N], ['Alte Kongresshalle', 'Werk 7 Theater im Werksviertel', M]])
    assert.equal(sameVenue({ name: a, city: c }, { name: b, city: c }), false, `${a} / ${b}`);
  assert.equal(sameVenue({ name: 'Stadtbibliothek', city: N }, { name: 'Stadtbibliothek', city: 'Fürth' }), false);
  assert.equal(sameVenue({ name: 'Saal Aurora', city: N, lat: 49.45, lon: 11.07 }, { name: 'Aurora Haus', city: N, lat: 49.40, lon: 11.07 }), false);
});
t('Titelvarianten verschiedener Quellen', () => {
  assert.equal(sameTitle('Conni - Das Musical', 'Conni – Musical'), true); assert.equal(sameTitle('Alles erlaubt?', 'Alles Erlaubt? – oder immer brav sein, das schafft keiner'), true);
  assert.equal(sameTitle('Die Weihnachtsgeschichte', 'Hänsel und Gretel'), false);
});
const E = (source, title, venue, city, start = '2027-01-30 15:00:00', x = {}) => ({ source, title, venue: { name: venue, city }, start, ...x });
const merge = l => mergeDuplicates(l, e => ({ name: e.venue.name, city: e.venue.city }), e => e.age ? 1 : 0);
t('Zusammenfassen: Doppelte weg, gleiche Stücke an zwei Orten bleiben', () => {
  const r = merge([E('a', 'Ox und Esel', 'Theater Mummpitz im Kachelbau', N), E('b', 'Ox und Esel (6+)', 'Theater Mummpitz', N, undefined, { age: { min: 6 } }), E('a', 'Schneewittchen', 'Marionettentheater Bille', M), E('b', 'Schneewittchen', 'Münchner Marionettentheater', M)]);
  assert.equal(r.merged, 1); assert.equal(r.events.length, 3); assert.equal(r.events[0].source, 'b'); assert.deepEqual(r.events[0].alsoIn, ['a']);
});
t('Zusammenfassen: fehlendes Alter, Preis und Link kommen aus der anderen Quelle', () => {
  const [e] = merge([E('a', 'X', 'TamS', M, undefined, { age: { min: 4 } }), E('b', 'X', 'TamS', M, undefined, { cost: '9 €', organizerUrl: 'https://x.de' })]).events;
  assert.deepEqual([e.source, e.age.min, e.cost, e.organizerUrl], ['a', 4, '9 €', 'https://x.de']);
});
t('Zusammenfassen: andere Uhrzeit bleibt, Titelvarianten nur über Quellen hinweg', () => {
  assert.equal(merge([E('a', 'X Stück', 'TamS', M), E('a', 'X Stück', 'TamS', M, '2027-01-30 17:00:00')]).events.length, 2);
  assert.equal(merge([E('a', 'Vorlesezeit', 'TamS', M), E('a', 'Vorlesezeit auf Türkisch', 'TamS', M)]).events.length, 2);
  assert.equal(merge([E('a', 'Vorlesezeit', 'TamS', M), E('b', 'Vorlesezeit im TamS', 'TamS', M)]).events.length, 1);
});
// --- „Neu“ je Stück ---
t('Neu: weiterer Termin eines bekannten Stücks ist nicht neu, anderer Ort schon', () => {
  const p = {}; rememberPiece(p, 'Peter Pan', { name: 'Theater Mummpitz', city: N }, { firstSeen: '2026-12-21', baseline: true, seen: '2026-12-21' });
  assert.equal(findPiece(p, 'Peter Pan (6+)', { name: 'Theater Mummpitz im Kachelbau', city: N }).f, '2026-12-21');
  assert.equal(findPiece(p, 'Peter Pan', { name: 'Tafelhalle', city: N }), null); assert.equal(findPiece(p, 'Pinocchio', { name: 'Theater Mummpitz', city: N }), null);
  rememberPiece(p, 'Peter Pan', { name: 'Theater Mummpitz', city: N }, { firstSeen: '2027-01-04', baseline: false, seen: '2027-01-04' });
  assert.deepEqual(p['peter pan'], [{ v: 'Theater Mummpitz', c: N, f: '2026-12-21', l: '2027-01-04', b: 1 }]);
});
t('Neu: alle Termine eines Stücks am selben Ort haben denselben Stand (Fall „Conni“ vom 24.12.2026)', () => {
  const pl = { name: 'Alte Kongresshalle', city: M }, ev = (...titles) => ({ variants: titles.map(title => ({ title, place: pl })) });
  for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2]]) {
    const p = {}; rememberPiece(p, 'Conni – Musical', pl, { firstSeen: '2026-12-23', baseline: true, seen: '2026-12-23' });
    const list = [ev('Conni - Das Musical'), ev('Conni - Das Musical', 'Conni – Musical'), ev('Pumuckl')], r = markPieces(p, order.map(i => list[i]), '2026-12-24');
    assert.deepEqual(order.map((o, n) => [o, r[n].firstSeen, r[n].baseline]).sort((a, b) => a[0] - b[0]), [[0, '2026-12-23', true], [1, '2026-12-23', true], [2, '2026-12-24', false]]);
  }
  assert.deepEqual(markPieces({}, [ev('Pumuckl')], '2026-12-24', true), [{ firstSeen: '2026-12-24', baseline: true }]);
});
t('Neu: nach über 400 Tagen Pause wieder neu', () => { const p = { x: [{ v: 'a', c: 'b', f: '2025-01-01', l: '2025-06-01' }], y: [{ v: 'a', c: 'b', f: '2025-01-01', l: '2026-12-01' }] }; assert.deepEqual(Object.keys(prunePieces(p, '2026-12-24')), ['y']); });
// --- in-muenchen lesen ---
t('in-muenchen: Datum der Karte, auch ohne Jahr und über den Jahreswechsel', () => {
  assert.deepEqual(parseWhen('So, 24.1.2027 15:00–16:30 Uhr', '2026-12-24'), { start: '2027-01-24 15:00:00', end: '2027-01-24 16:30:00', allDay: false });
  assert.equal(parseWhen('Do, 24.12. 10:00 Uhr', '2026-12-24').start, '2026-12-24 10:00:00'); assert.equal(parseWhen('Do, 7.1. 10:00 Uhr', '2026-12-28').start, '2027-01-07 10:00:00'); assert.equal(parseWhen('', '2026-12-24'), null);
});
t('in-muenchen: Alter aus Ziffern und Wörtern, sonst unbekannt', () => { assert.equal(ageFrom('für Kinder ab fünf Jahren').min, 5); assert.deepEqual(ageFrom('Kinder zwischen 7 und 13 Jahren'), { min: 7, max: 13, text: '7–13 J.' }); assert.equal(ageFrom('Tageskasse ab 30 Minuten vor Beginn'), null); });
t('in-muenchen: Karte und alle Termine der Detailseite', () => {
  const card = '<div class="teaser-item cover"><a href="https://www.in-muenchen.de/events/werbung.html" class="title">Werbung</a></div><div class="teaser-item medium"><span class="event-genre__tag">Figurentheater</span><a href="https://www.in-muenchen.de/events/peppa.html" class="title" target="_blank">Peppa &amp; Co</a><b class="date__when">So, 27.12. 11:00 Uhr</b><a class="location__link" href="https://www.in-muenchen.de/locations/zelt.html" target="_blank">Zelt</a><div class="price">12 €</div><span>3 Termine</span></div>';
  const [c, ...rest] = parseList(card, '2026-12-24'); assert.equal(rest.length, 0); assert.equal(c.title, 'Peppa & Co'); assert.equal(c.count, 3); assert.equal(c.venue.name, 'Zelt');
  const ld = (d, x = {}) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'ChildrensEvent', startDate: d, location: { name: 'Zelt', address: { streetAddress: 'Weg 1', postalCode: '81243', addressLocality: M } }, ...x })}</script>`;
  const d = parseDetail(ld('2026-12-27T11:00:00+01:00') + ld('2026-12-28T16:30:00+01:00', { offers: { availability: 'SoldOut' } }) + ld('2027-01-02T11:00:00+01:00', { eventStatus: 'https://schema.org/EventCancelled' }) + '<script type="application/ld+json">{kaputt</script>');
  assert.deepEqual(d.dates.map(x => [x.start, x.soldOut, x.cancelled]), [['2026-12-27 11:00:00', false, false], ['2026-12-28 16:30:00', true, false], ['2027-01-02 11:00:00', false, true]]);
  const e = toEvent(c, d.dates[1]); assert.equal(e.venue.address, 'Weg 1'); assert.deepEqual(e.categories, ['Theater']); assert.equal(e.cost, '12 €');
});
t('in-muenchen: Kursreihen heraus, einzelne Workshops und Theaterreihen bleiben', () => {
  assert.equal(isCourse({ title: 'Kreativer Kindertanz', genre: 'Kindertanz', count: 24 }), true); assert.equal(isCourse({ title: 'Selbstbehauptungskurs', genre: 'Workshop', count: 5 }), true); assert.equal(isCourse({ title: 'Babykonzert', genre: 'Kinderkonzert', count: 1 }), true);
  assert.equal(isCourse({ title: 'Manga-Workshop', genre: 'Zeichenworkshop', count: 1 }), false); assert.equal(isCourse({ title: 'Das Sams', genre: 'Tanztheater', count: 30 }), false);
});

// --- events.json prüfen ---
const file = process.argv[2] || new URL('../../events.json', import.meta.url);
if (fs.existsSync(file)) {
  const txt = fs.readFileSync(file, 'utf8'); const d = JSON.parse(txt);
  t('events.json: keine E-Mail-Adressen', () => assert.equal(/[\w.+-]+@[\w-]+\.[\w.]+/.test(txt), false));
  t('events.json: Schlüssel eindeutig', () => assert.equal(new Set(d.events.map(e => e.key)).size, d.events.length));
  t('events.json: keine vergangenen Events', () => { const bad = d.events.filter(e => (e.ongoing ? e.until : e.start.slice(0, 10)) < d.today); assert.equal(bad.length, 0, bad.slice(0, 3).map(e => e.title).join(', ')); });
  t('events.json: Pflichtfelder und gültige Links', () => {
    for (const e of d.events) {
      assert.ok(e.title && e.start && e.venue !== undefined && e.art, 'Pflichtfeld fehlt bei ' + e.title);
      assert.ok(/^https?:\/\//.test(e.url || ''), 'Link fehlt bei ' + e.title);
      assert.ok(e.lat > 40 && e.lat < 55 && e.lon > 5 && e.lon < 16, 'Koordinaten falsch bei ' + e.title);
    }
  });
  t('events.json: keine Doppelten (gleicher Titel, Ort und Beginn)', () => {
    const by = new Map(); for (const e of d.events) { const k = `${coreTitle(e.title)}|${e.start}`; (by.get(k) || by.set(k, []).get(k)).push(e); }
    const pl = e => ({ name: e.venue, city: e.city, lat: e.lat, lon: e.lon, approx: e.approx }), bad = [];
    for (const l of by.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (sameVenue(pl(l[i]), pl(l[j]))) bad.push(`${l[i].title} (${l[i].venue} / ${l[j].venue})`);
    assert.equal(bad.length, 0, bad.slice(0, 3).join(', '));
  });
  if (d.pieces) t('events.json: „Neu“ gilt je Stück – kein Stück ist an einem Ort zugleich neu und bekannt', () => {
    const by = new Map(), bad = []; for (const e of d.events) { const k = `${coreTitle(e.title)}|${e.venue}|${e.city}`, v = `${e.firstSeen}|${e.baseline}`; if (by.has(k) && by.get(k) !== v) bad.push(e.title); by.set(k, v); }
    assert.equal(bad.length, 0, bad.slice(0, 3).join(', '));
  });
  t('events.json: nach Datum sortiert', () => { for (let i = 1; i < d.events.length; i++) assert.ok(d.events[i - 1].start <= d.events[i].start, d.events[i].title); });
  t('events.json: alle in der Region', () => { const bad = d.events.filter(e => !e.stale && !inRegion(e.city, e.driveMin)); assert.equal(bad.length, 0, bad.slice(0, 3).map(e => e.title + ' (' + e.city + ')').join(', ')); });
}
console.log(fails ? `\n${fails} Prüfung(en) fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(fails ? 1 : 0);
