# Event-Filter als Symbolleiste (Desktop)

Freigegeben: Entwurf 1 von 5. Gilt ab 601 px Breite, die Handy-Ansicht ist unverändert.

- **Symbolleiste:** „Alle“ und die elf Arten mit Kurznamen, in fester Reihenfolge. Voller Name und Anzahl stehen im Hinweis beim Draufzeigen. Neue, unbekannte Arten hängen sich mit neutralem Symbol hinten an.
- **Filterzeile:** Zeitraum, Städte, Umkreis, Alter, Kostenlos, Nur neue, rechts die Anzahl und „Filter zurücksetzen“ (nur bei aktivem Filter).
- **Chips mit ✕:** Zeitraum, Städte, Umkreis, Alter und Suche. Arten, „Kostenlos“ und „Nur neue“ hebt der zweite Klick auf.
- Der Filterbereich liegt im Kopf und bleibt beim Scrollen sichtbar.

## Neu: „Dieses Wochenende“
Samstag und Sonntag der laufenden Woche, am Sonntag das laufende Wochenende. Laufende und mehrtägige Angebote zählen mit, wenn sie an einem der beiden Tage stattfinden.

## Prüfung
- `tools/tests/event-filter.browser.js`: 64 Prüfungen, `tools/tests/kopfbereich.browser.js`: 56 Prüfungen, beide bei 700, 1280 und 1920 px Breite bestanden.
- `tools/events/check-filter.mjs`: 10 Prüfungen, neu dabei das Wochenende mit Kalenderwerten von Hand.
- Handy (375 px): pixelgleich. Kartenansicht am Desktop: Abweichung nur im Kartenbild.

Symbole: Lucide (ISC-Lizenz), Figurentheater: Tabler (MIT-Lizenz).
