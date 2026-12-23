# Kopfbereich als Symbolleiste (Desktop)

Freigegeben: Entwurf 5 von 5. Gilt ab 601 px Breite, die Handy-Ansicht ist unverändert.

- **Zeile 1:** Titel, ein Suchfeld mit „KI fragen“, Ansichten (Karte, Liste, Tabelle, Events), Menü „⋯“.
- **Zeile 2:** Kategorien als Symbole in den Pin-Farben, Anzahl der Orte, „Filter zurücksetzen“ (nur bei aktivem Filter).
- **Zeile 3:** nur bei Bedarf: aktive Suche und Karten-Optionen als Chip mit ✕, Hinweise.
- **Menü „⋯“:** Kartenausschnitt, Erwachsenen-Orte, Events auf Karte, Wechsel zur Erwachsenenkarte, Benachrichtigungen, JSON, CSV, API-Key, Datenstand.

## Verhalten
- Suchfeld: Steckt der Text in einem Ortsnamen, wird nach Namen gesucht, sonst nach Kategorie, Entfernung, Land oder Stichwort. Bei Events sucht es Titel, Veranstaltungsort und Stadt.
- Die KI wird nur per Klick auf „KI fragen“ aufgerufen, nie beim Tippen oder mit Enter.
- Kategorie und Suche gelten am Desktop zusammen (vorher war die Kategorie bei der freien Suche wirkungslos).
- Wird die letzte gewählte Kategorie abgewählt, gilt wieder „Alle“.
- In der Event-Ansicht entfallen die Kategorien, weil sie dort nicht wirken.

## Prüfung
- `tools/tests/kopfbereich.browser.js`: 53 Prüfungen, bestanden bei 700, 1280 und 1920 px Breite.
- Wechsel breit → schmal → breit: alle Elemente kehren an ihren Platz zurück, Suche und Filter bleiben.
- Handy (375 px): Start, Events und unterer Teil des Filterbereichs pixelgleich. Der obere Teil weicht nur so ab wie zwei Aufnahmen der alten Version untereinander.
- Eine echte KI-Anfrage wurde nicht gesendet, der Dienst ist im Test nachgestellt.

Symbole: Lucide (ISC-Lizenz), Spielplatz selbst gezeichnet.
