// Bedientest der Event-Filter am Desktop (Breite über 600 px), gibt die Fehlerliste zurück.
// Beispiel: node ~/.claude/tools/shot.mjs index.html /tmp/x.png 1280 800 "$(cat tools/tests/event-filter.browser.js)"
showApp(); setView('events');
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 40 && !EV.data; i++) await wait(100);
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], errs = []; let n = 0;
const ok = (name, cond, info) => { n++; if (!cond) errs.push(name + (info !== undefined ? ' → ' + JSON.stringify(info) : '')); };
const all = evUpcoming(), by = f => all.filter(f).length;
const count = () => +$('.dh-ev-count').textContent.split('/')[0].replace(/\D/g, '');
const tile = a => $$('.dh-ev-tiles .dh-tile').find(b => b.dataset.art === a);
const on = () => $$('.dh-ev-tiles .dh-tile.on').map(b => b.dataset.art).join();
const chips = () => $$('#dhEv [data-clear]').map(b => b.dataset.clear).join();
const pick = (id, v) => { const s = $('#' + id); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); };
const type = t => { $('#dhQuery').value = t; $('#dhQuery').dispatchEvent(new Event('input')); };
const reset = () => $('#dhEv [data-ev=reset]').click();
const arts = [...new Set(all.map(e => e.art))];

ok('Start: alle Events, Alle gewählt', count() === all.length && on() === '' && tile('').classList.contains('on') && !chips() && !$('#dhEv [data-ev=reset]'), [count(), all.length]);
ok('ein Symbol je Art plus Alle', $$('.dh-ev-tiles .dh-tile').length === arts.length + 1 && arts.every(tile));
ok('jede Art hat ein eigenes Symbol', arts.every(a => EV_ART[a]) && new Set($$('.dh-ev-tiles svg').map(s => s.innerHTML)).size === arts.length + 1, arts.filter(a => !EV_ART[a]));
ok('Filter nur einmal auf der Seite', $$('#evDays').length === 1 && !$('#evWrap .ev-filters'));
for (const a of arts) {
  tile(a).click(); ok('nur ' + a, count() === by(e => e.art === a) && on() === a, [count(), on()]);
  ok('Hinweis mit Name und Anzahl: ' + a, tile(a).title.startsWith(`${a}: ${by(e => e.art === a).toLocaleString('de-DE')} Events`), tile(a).title);
  tile(a).click(); ok('zweiter Klick hebt auf: ' + a, count() === all.length && tile('').classList.contains('on'));
}
tile('Theater').click(); tile('Kino').click(); ok('zwei Arten', count() === by(e => e.art === 'Theater' || e.art === 'Kino'));
tile('').click(); ok('Alle hebt die Arten auf', count() === all.length);

const [sat, sun] = evWeekend(), day = e => e.start.slice(0, 10);
pick('evDays', 'we'); ok('Wochenende', count() === by(e => day(e) <= sun && (e.until || e.end || e.start).slice(0, 10) >= sat) && count() > 0 && chips() === 'days', [count(), chips()]);
ok('Auswahl hervorgehoben', $('#evDays').closest('.ev-ctl').classList.contains('on') && $('#evDays').value === 'we');
pick('evDays', '7'); ok('7 Tage', count() === by(e => day(e) <= evAddDays(evToday(), 7)) && EV.f.days === 7);
$('#dhEv [data-clear=days]').click(); ok('Zeitraum per ✕', count() === all.length && $('#evDays').value === '92');
pick('evRadius', '15'); ok('Umkreis', count() === by(e => e.distanceKm != null && e.distanceKm <= 15) && chips() === 'radius'); $('#dhEv [data-clear=radius]').click();
const fits = e => !e.age || e.age.min == null || (e.age.min <= 5 && (e.age.max == null || e.age.max >= 5));
pick('evAge', '5'); ok('Alter', count() === by(fits) && chips() === 'age', [count(), by(fits)]);
tile('Theater').click(); ok('Alter und Art zusammen', count() === by(e => fits(e) && e.art === 'Theater')); reset();
ok('Zurücksetzen', count() === all.length && !chips() && !$('#dhEv [data-ev=reset]'));
$('#dhEv [data-ev=free]').click(); ok('Kostenlos', count() === by(e => e.free === true) && $('#dhEv [data-ev=free]').classList.contains('active'));
$('#dhEv [data-ev=free]').click(); ok('Kostenlos: zweiter Klick', count() === all.length);
$('#dhEv [data-ev=new]').click(); ok('Nur neue', count() === by(evIsNew)); $('#dhEv [data-ev=new]').click();

$('#evCities summary').click(); await wait(20);
const city = c => $$('#evCities [data-city]').find(x => x.dataset.city === c);
const box = $('.ev-multi-list').getBoundingClientRect();
ok('Städteliste liegt frei im Fenster', box.right <= innerWidth && box.bottom <= innerHeight && $('.ev-multi-list').contains(document.elementFromPoint(box.left + 30, box.top + 20)), [box.right, box.bottom]);
city('Nürnberg').click(); ok('Liste bleibt offen', $('#evCities').open); city('Schwabach').click();
ok('zwei Städte', count() === by(e => ['Nürnberg', 'Schwabach'].includes(e.city)) && /2 Städte/.test($('#evCities summary').textContent), count());
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); ok('Esc schließt Städteliste', !$('#evCities').open);
$('#evCities').open = true; document.body.click(); ok('Klick daneben schließt Städteliste', !$('#evCities').open); reset();

tile('Kino').focus(); tile('Kino').click(); ok('Fokus bleibt auf dem Symbol', document.activeElement === tile('Kino')); tile('Kino').click();
type('zauber'); ok('Suche', count() === by(e => /zauber/i.test(`${e.title} ${e.venue} ${e.city}`)) && chips() === 'search');
reset(); ok('Zurücksetzen leert auch die Suche', $('#dhQuery').value === '' && !searchTerm && count() === all.length);
type('zzqxqx'); ok('kein Treffer wird erklärt', count() === 0 && /Keine Events/.test($('#evWrap').textContent)); reset();

tile('Theater').click(); setView('both'); ok('Karte: Event-Filter weg, Orte da', !$('#dhEv').offsetHeight && $('.dh-cats').offsetHeight > 0 && $('#dhTiles .on').dataset.cat === 'alle');
setView('events'); ok('Event-Filter gemerkt', on() === 'Theater' && $('#dhEv').offsetHeight > 0 && !$('.dh-cats').offsetHeight); reset();
$('#eventsPane').scrollTop = 2000; await wait(50);
ok('Filter bleiben beim Scrollen sichtbar', $('#dhEv').getBoundingClientRect().top >= 0 && $('#eventsPane').scrollTop > 500); $('#eventsPane').scrollTop = 0;
ok('Texte passen in die Symbole', $$('.dh-ev-tiles .dh-tile').every(b => b.scrollWidth <= b.clientWidth + 1), $$('.dh-ev-tiles .dh-tile').filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.dataset.art));
ok('kein waagrechtes Scrollen', document.documentElement.scrollWidth <= innerWidth);
return errs.length ? { fehler: errs } : `${n} Prüfungen bestanden`;
