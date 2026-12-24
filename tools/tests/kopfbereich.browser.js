// Bedientest des Desktop-Kopfbereichs. Läuft in der geöffneten Seite (Breite über 600 px), gibt die Fehlerliste zurück.
// Beispiel: node ~/.claude/tools/shot.mjs index.html /tmp/x.png 1280 800 "$(cat tools/tests/kopfbereich.browser.js)"
showApp(); setView('both');
const wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 40 && !EV.data; i++) await wait(100);
const $ = s => document.querySelector(s), errs = []; let n = 0;
const ok = (name, cond, info) => { n++; if (!cond) errs.push(name + (info !== undefined ? ' → ' + JSON.stringify(info) : '')); };
const count = () => +$('#visibleCount').textContent.split('/')[0];
const pins = () => markers.filter(m => m && map.hasLayer(m)).length;
const type = t => { $('#dhQuery').value = t; $('#dhQuery').dispatchEvent(new Event('input')); };
const tile = g => $(`.dh-tile[data-cat="${g}"]`);
const on = () => [...document.querySelectorAll('#dhTiles .dh-tile.on')].map(b => b.dataset.cat).join();
const chips = () => [...document.querySelectorAll('#dhChips button')].map(b => b.dataset.off).join();
const total = DATA.filter(p => !deletedNames.has(p.name)).length, by = f => DATA.filter(p => !deletedNames.has(p.name) && f(p)).length;

ok('Start zeigt alle Orte', count() === total && on() === 'alle', [count(), on()]);
const sw = $('#dhSwitch .map-switch'), swA = sw.querySelector('a').getBoundingClientRect(), swOn = sw.querySelector('.on').getBoundingClientRect();
ok('Umschalter: Kinder aktiv, Link zur anderen Karte', sw.querySelector('.on').textContent.trim() === 'Kinder' && sw.querySelector('a').href === 'https://cbayer76.github.io/erwachsenen-ausflugsziele-karte/' && sw.querySelector('a').textContent.trim() === 'Erwachsene');
ok('Umschalter: Erwachsene links, Kinder rechts, groß genug', swA.height >= 38 && swOn.height >= 38 && swA.left < swOn.left, [swA.left, swOn.left, swA.height]);
ok('Umschalter ganz links und nichts überlappt', sw.getBoundingClientRect().left < 20 && [...document.querySelectorAll('.dh-row > *')].filter(e => e.id !== 'dhBrand').every((e, i, l) => { const r = e.getBoundingClientRect(); return r.right <= innerWidth && l.slice(i + 1).every(f => { const s = f.getBoundingClientRect(); return r.right <= s.left + 1 || s.right <= r.left + 1 || r.bottom <= s.top + 1 || s.bottom <= r.top + 1; }); }));
ok('10 Symbole', document.querySelectorAll('#dhTiles .dh-tile').length === 10);
ok('jedes Symbol gezeichnet', [...document.querySelectorAll('#dhTiles .dh-tile svg')].every(s => s.children.length));
for (const g of Object.keys(GROUPS)) { tile(g).click(); ok('nur ' + g, count() === by(p => p.group === g) && on() === g, [count(), on()]); tile(g).click(); ok('zweiter Klick hebt auf: ' + g, count() === total && on() === 'alle'); }
tile('Hotel').click(); tile('Camping').click();
ok('zwei Kategorien', count() === by(p => p.group === 'Hotel' || p.group === 'Camping') && on() === 'Hotel,Camping', on());
ok('Zurücksetzen sichtbar', getComputedStyle($('#resetFilters')).visibility === 'visible');
$('#resetFilters').click();
ok('Zurücksetzen wirkt und verschwindet', count() === total && getComputedStyle($('#resetFilters')).visibility === 'hidden');

type('Boulderwelt'); ok('Namenssuche', count() === by(p => p.name.toLowerCase().includes('boulderwelt')) && count() > 0 && chips() === 'q', [count(), chips()]);
type('Hotel'); ok('Kategoriesuche', count() === by(p => p.group === 'Hotel') && aiParsed && !searchTerm, count());
type('unter 100 km'); const near = by(p => p.driveKm != null && p.driveKm <= 100); ok('Entfernungssuche', count() === near, [count(), near]);
tile('Sport').click(); ok('Suche und Kategorie gelten zusammen', count() === by(p => p.group === 'Sport' && p.driveKm != null && p.driveKm <= 100), count());
await wait(60); ok('Karte passt zur Liste', pins() <= count() && pins() > 0, [pins(), count()]);
$('#dhChips [data-off=q]').click(); ok('✕ löscht nur die Suche', $('#dhQuery').value === '' && on() === 'Sport' && count() === by(p => p.group === 'Sport'));
$('#resetFilters').click();
type('zzqxqx'); ok('kein Treffer wird erklärt', count() === 0 && /Keine Orte/.test($('#dhNote').textContent) && $('#dhStatus').offsetHeight > 0);
$('#resetFilters').click(); ok('Zurücksetzen leert das Suchfeld', $('#dhQuery').value === '' && count() === total && $('#dhStatus').offsetHeight === 0);

const menu = $('#dhMenu'); $('#dhMenu summary').click(); await wait(20);
const need = ['mapBoundsLabel', 'otherLabel', 'eventsMapLabel', 'evPushBtn', 'exportJson', 'exportCsv', 'realAiKeyBtn', 'statsBar'];
ok('Menü enthält alle alten Funktionen', menu.open && need.every(id => menu.contains(document.getElementById(id)) && document.getElementById(id).offsetHeight > 0), need.filter(id => !menu.contains(document.getElementById(id))));
ok('Wechsel nicht mehr im Menü', !menu.querySelector('.map-switch'));
const r = $('.dh-panel').getBoundingClientRect(); ok('Menü liegt im Fenster', r.right <= innerWidth && r.bottom <= innerHeight && r.left >= 0);
ok('Menü liegt über der Karte', $('.dh-panel').contains(document.elementFromPoint(r.left + 20, r.bottom - 12)));
$('#mapBoundsToggle').click(); map.setZoom(10, { animate: false }); await wait(300);
ok('Kartenausschnitt wirkt', count() < total && chips().includes('bounds'), [count(), chips()]);
$('#dhChips [data-off=bounds]').click(); ok('Kartenausschnitt per ✕ aus', count() === total && !$('#mapBoundsToggle').checked);
$('#eventsMapToggle').click(); ok('Events auf Karte', map.hasLayer(evLayer) && chips() === 'events'); $('#dhChips [data-off=events]').click(); ok('Events auf Karte aus', !map.hasLayer(evLayer) && !chips());
menu.open = true; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); ok('Esc schließt Menü', !menu.open);
menu.open = true; tile('alle').click(); ok('Klick daneben schließt Menü', !menu.open);

// KI: Dienst wird nachgestellt, es geht keine Anfrage hinaus
const realFetch = window.fetch, oldKey = getApiKey(); let sent = 0;
setApiKey(''); type('Was passt bei Regen?'); $('#dhQuery').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
$('#dhAsk').click(); ok('ohne Key: Hinweis', /API-Key/.test($('#realAiFeedback').textContent) && $('#realAiFeedback').offsetHeight > 0);
window.fetch = async () => { sent++; return { ok: true, json: async () => ({ content: [{ text: '[0,1,2]' }] }) }; };
setApiKey('test'); $('#dhAsk').click(); await wait(80);
ok('KI-Antwort filtert', sent === 1 && count() === 3 && chips() === 'ai' && $('#dhQuery').value === 'Was passt bei Regen?', [sent, count(), chips(), $('#dhQuery').value]);
setView('events'); ok('Events ohne KI-Frage im Suchfeld', $('#dhQuery').value === '' && !searchTerm); setView('both'); ok('KI-Antwort bleibt', count() === 3 && $('#dhQuery').value === 'Was passt bei Regen?', [count(), $('#dhQuery').value]);
type('Tier'); ok('Weitertippen beendet KI-Antwort', !externalAiNames && sent === 1 && !chips().includes('ai'));
window.fetch = realFetch; setApiKey(oldKey); type('');

setView('events'); ok('Events: keine Kategorien, kein KI-Knopf', !$('.dh-cats').offsetHeight && !$('#dhAsk').offsetHeight);
type('zauber'); const evs = evUpcoming().filter(evMatches).length; ok('Event-Suche', evs > 0 && evs < evUpcoming().length && /zauber/i.test($('.ev-active').textContent), evs);
$('.ev-active [data-clear=search]').click(); ok('Event-Suche per ✕ leer', $('#dhQuery').value === '' && !searchTerm);
type('hotel'); setView('both'); ok('Suche gilt nach Ansichtswechsel weiter', $('#dhQuery').value === 'hotel' && count() === by(p => p.group === 'Hotel'), count());
setView('table'); ok('Tabelle: Kategorien da', $('.dh-cats').offsetHeight > 0); type(''); setView('both');
ok('kein waagrechtes Scrollen', document.documentElement.scrollWidth <= innerWidth);
return errs.length ? { fehler: errs } : `${n} Prüfungen bestanden`;
