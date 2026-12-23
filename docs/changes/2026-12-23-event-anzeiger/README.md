# Event-Anzeiger (23.12.2026)

Neue Ansicht „📅 Events“ in der Kinderkarte: Veranstaltungen für Kinder unter 10 Jahren, ohne eigene Eingabe, aus festen Quellen gesammelt.

## Was neu ist
- Ansicht **Events** (Agenda nach Wochen, Version 2): Zeitraum (7 Tage / 4 Wochen / 3 Monate), Stadt, Alter, Kostenlos, Nur neue, Art-Chips; aktive Filter als Chip mit ✕; „Laufende Angebote“ eingeklappt; mehrere Vorstellungen am selben Tag in einer Zeile.
- Schalter **Events auf Karte**: ein 📅-Pin je Veranstaltungsort, Popup mit den nächsten Terminen.
- Knopf **Benachrichtigungen** (Web Push, iPhone nur als Home-Bildschirm-App) + `sw.js`.
- Datenbau `tools/events/` (siehe `SOURCES.md`): Quellen-Caches → `build-events.mjs` → `events.json` → `check-events.mjs`.

## Erster Lauf (Basis, nichts als „neu“ markiert)
1665 Roh-Termine aus 9 Quellen → 1007 Events. Ausgefiltert: 224 Kurse/Eltern-Angebote, 7 ab 10 J., 111 außerhalb der Region, 172 Doppelte.
Region: bis 60 Min Fahrzeit ab Schwabach + Bamberg, Bayreuth, München.

## Vergleich
Unverändert bis auf die gewollten Zusätze in der Kopfzeile (Chip „Events auf Karte“, Knopf „Events“, Knopf „Benachrichtigungen“):
`ev-start-desktop-vergleich.png`, `ev-liste-desktop-vergleich.png`, `ev-tabelle-desktop-vergleich.png`, `ev-start-mobil-vergleich.png`, `ev-filtermenu-mobil-vergleich.png`.
Neue Ansicht: `ev-events-desktop.png`, `ev-filter-desktop.png`, `ev-map-desktop.png`, `ev-noevents.png` (Fehlerzustand), `ev-events-mobil.png` (nur Kontrolle, Mobil ist nicht eigens beauftragt).

## Offen
- Wöchentlicher Lauf (Mo 07:00) noch nicht eingerichtet; Push noch ohne registrierte Geräte.
- Keine englische Fassung.
