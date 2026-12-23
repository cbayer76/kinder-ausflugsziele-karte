// Tests der Regeln + Prüfung von events.json. Exit-Code ≠ 0 → nichts veröffentlichen.
// usage: node check-events.mjs [pfad/zu/events.json]
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { eventKey, isCourseOrAdult, ageFits, artOf, priceInfo, isOngoing, inRegion, inWindow, isNew } from './lib.mjs';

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
  assert.equal(artOf({ title: 'Vorlesespaß', categories: ['Literatur'] }), 'Lesung');
});
t('Preis: kostenlos erkannt, leer bleibt unbekannt', () => { assert.deepEqual(priceInfo('Eintritt frei'), { price: 'kostenlos', free: true }); assert.deepEqual(priceInfo(''), { price: null, free: null }); assert.equal(priceInfo('ab 9 €').free, false); });
t('Dauerangebot: ganztägig oder ≥ 5 Std.', () => { assert.equal(isOngoing({ allDay: true, start: '2027-01-10 00:00:00' }), true); assert.equal(isOngoing({ start: '2027-01-10 15:00:00', end: '2027-01-10 16:00:00' }), false); });
t('Region: ≤ 60 Min oder Bamberg/Bayreuth/München', () => { assert.equal(inRegion('Ansbach', 45), true); assert.equal(inRegion('Hof', 95), false); assert.equal(inRegion('München', 104), true); assert.equal(inRegion('Bayreuth', 70), true); });
t('Neu: nur innerhalb 7 Tagen, nie beim ersten Lauf', () => { assert.equal(isNew('2027-01-04', '2027-01-06', false), true); assert.equal(isNew('2026-12-21', '2027-01-06', false), false); assert.equal(isNew('2027-01-04', '2027-01-06', true), false); });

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
  t('events.json: nach Datum sortiert', () => { for (let i = 1; i < d.events.length; i++) assert.ok(d.events[i - 1].start <= d.events[i].start, d.events[i].title); });
  t('events.json: alle in der Region', () => { const bad = d.events.filter(e => !e.stale && !inRegion(e.city, e.driveMin)); assert.equal(bad.length, 0, bad.slice(0, 3).map(e => e.title + ' (' + e.city + ')').join(', ')); });
}
console.log(fails ? `\n${fails} Prüfung(en) fehlgeschlagen` : '\nAlle Prüfungen bestanden');
process.exit(fails ? 1 : 0);
