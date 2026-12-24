// Prüft die Filter der Event-Ansicht (Städte, Umkreis) aus index.html gegen unabhängig gezählte Werte.
// Aufruf: node tools/events/check-filter.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const events = JSON.parse(fs.readFileSync(new URL('../../events.json', import.meta.url), 'utf8')).events;
const grab = n => { const i = html.indexOf(`function ${n}(`), l = html.slice(i, html.indexOf('\n', i)); return l.endsWith('}') ? l : html.slice(i, html.indexOf('\n}', i) + 2); };
const src = grab('evMatches');
const run = (f, list = events) => {
  const EV = { f: { days: 9999, cities: new Set(), radius: 0, arts: new Set(), age: '', free: false, onlyNew: false, ...f } };
  const match = new Function('EV', 'evAddDays', 'evToday', 'evIsNew', 'searchTerm', `${src}; return evMatches;`)(EV, () => '9999-12-31', () => '', () => false, '');
  return list.filter(match);
};
// unabhängige Entfernung Luftlinie (Kugel-Kosinussatz statt gespeichertem Wert)
const rad = x => x * Math.PI / 180, km = e => 6371 * Math.acos(Math.min(1, Math.sin(rad(49.3346915)) * Math.sin(rad(e.lat)) + Math.cos(rad(49.3346915)) * Math.cos(rad(e.lat)) * Math.cos(rad(e.lon - 11.0294139))));
const ids = l => l.map(e => e.key).sort();
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok  ', name); };
t('ohne Filter: alle Events', () => assert.equal(run({}).length, events.length));
t('eine Stadt', () => assert.deepEqual(ids(run({ cities: new Set(['Schwabach']) })), ids(events.filter(e => e.city === 'Schwabach'))));
t('mehrere Städte = Summe der einzelnen', () => {
  const [a, b, ab] = [['Schwabach'], ['München'], ['Schwabach', 'München']].map(c => run({ cities: new Set(c) }).length);
  assert.ok(a > 0 && b > 0); assert.equal(ab, a + b);
});
for (const r of [15, 30, 50]) t(`Umkreis ${r} km stimmt mit eigener Berechnung (±0,2 km am Rand)`, () => {
  const got = new Set(ids(run({ radius: r })));
  for (const e of events) { const d = km(e); if (Math.abs(d - r) > 0.2) assert.equal(got.has(e.key), d < r, `${e.title}: ${d.toFixed(2)} km`); }
  assert.ok(got.size > 0);
});
t('Stadt und Umkreis zusammen: München in 15 km = 0', () => assert.equal(run({ cities: new Set(['München']), radius: 15 }).length, 0));
t('fehlende Entfernung fällt nur bei aktivem Umkreis heraus', () => {
  const x = [{ start: '2027-01-01', city: 'X', distanceKm: null }];
  assert.equal(run({ radius: 15 }, x).length, 0); assert.equal(run({}, x).length, 1);
});
// Wochenende: Funktionen aus index.html, erwartete Werte von Hand aus dem Kalender 2026/2027
const we = new Function('evToday', `${['evDate', 'evAddDays', 'evWeekend'].map(grab).join('\n')}; return evWeekend;`)(() => { throw new Error('Datum fehlt'); });
t('Wochenende je Wochentag', () => {
  for (const [day, sat, sun] of [['2026-12-21', '2026-12-26', '2026-12-27'], ['2026-12-25', '2026-12-26', '2026-12-27'], ['2026-12-26', '2026-12-26', '2026-12-27'], ['2026-12-27', '2026-12-26', '2026-12-27'], ['2026-12-28', '2027-01-02', '2027-01-03'], ['2027-03-26', '2027-03-27', '2027-03-28']])
    assert.deepEqual(we(day), [sat, sun], day);
});
t('Filter Wochenende: nur Samstag und Sonntag, Mehrtägiges zählt mit', () => {
  const x = [{ start: '2026-12-25T10:00' }, { start: '2026-12-26T10:00' }, { start: '2026-12-27T18:00' }, { start: '2026-12-28T10:00' }, { start: '2026-12-01', until: '2027-01-10', ongoing: true }, { start: '2026-12-01', until: '2026-12-25', ongoing: true }, { start: '2026-12-25T20:00', end: '2026-12-26T01:00' }];
  const match = new Function('EV', 'evAddDays', 'evToday', 'evIsNew', 'searchTerm', 'evWeekend', `${src}; return evMatches;`)({ f: { days: 'we', cities: new Set(), radius: 0, arts: new Set(), age: '', free: false, onlyNew: false } }, null, null, null, '', () => we('2026-12-24'));
  assert.deepEqual(x.map(match), [false, true, true, false, true, false, true]);
});
console.log(`\n${n} Filter-Prüfungen bestanden`);
