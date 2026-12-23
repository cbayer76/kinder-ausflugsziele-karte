# Quellen des Event-Anzeigers (Kinderkarte)

Diese Datei ist die Arbeitsanweisung für den wöchentlichen Lauf (montags 7:00) und für jeden Abruf von Hand.

## Ziel

Kommende Events für Kinder unter 10 Jahren aus der Region: alles bis 1 Std. Fahrzeit ab Schwabach, dazu Bamberg, Bayreuth und München. Zeitraum: heute bis heute + 92 Tage. Erlaubt sind Theater, Figurentheater, Musical, Zirkus, Konzert, Lesung, Kino, Museum/Führung für Familien, Fest und Markt, Freizeitpark-Aktionen und Mitmach-Angebote. **Keine** Kurse oder Kursreihen, keine Eltern- oder Babyangebote, nichts erst ab 10 Jahren.

## Regeln für jeden Abruf

- Nur die unten genannten Seiten, höflich: höchstens 1 Abruf alle 5 Sekunden je Seite. Bei Fehler 403 oder 429 sofort aufhören und die Quelle als unvollständig speichern (`"complete": false`).
- Die robots.txt jeder Quelle achten. Keine Sperren umgehen.
- **Nichts erfinden.** Was nicht auf der Seite steht, bleibt `null` bzw. leer.
- Nur Fakten übernehmen (Titel, Datum, Uhrzeit, Ort, Alter, Preis, Status, Link). Keine Beschreibungstexte, keine Bilder.
- Ausverkauft und abgesagt kennzeichnen (`soldOut`, `cancelled`).
- Reine Schul- und Kitavorstellungen weglassen.

## Ausgabeformat je Quelle

Datei `tools/events/cache/<id>.json`:

```json
{ "fetchedAt": "2026-12-23T08:00:00Z", "complete": true, "events": [
  { "source": "<id>", "sourceId": "<eindeutig in der Quelle oder leer>",
    "title": "Der Räuber Hotzenplotz",
    "start": "2026-12-31 16:00:00", "end": null, "allDay": false,
    "venue": { "name": "Schwabacher Marionettenbühne", "address": "Seminarstraße 2", "zip": "91126", "city": "Schwabach" },
    "categories": ["Theater"], "tags": ["Marionettentheater"],
    "cost": "7 €", "age": { "min": 4, "max": null, "text": "ab 4 J." },
    "sourceUrl": "https://…/spielplan/", "organizerUrl": "https://…/stueck/…",
    "soldOut": false, "cancelled": false }
] }
```

`categories` möglichst aus: Theater, Konzerte, Literatur, Filme, Museen, Führungen, Feste, Märkte, Freizeitparks, Sport, Kinder, Sonstiges. Zeiten in Ortszeit (Europe/Berlin).

## Quellen

| id | Quelle | Seite | Art des Abrufs |
|---|---|---|---|
| frankenkids | frankenkids.de | Schnittstelle `/wp-json/tribe/events/v1/events` | Skript `node tools/events/fetch-frankenkids.mjs` (12 s Pause je Seite) |
| curt | curt.de, Familie | https://www.curt.de/termine/84/ | Seite lesen |
| frankentourismus | Frankentourismus Familienland | https://www.frankentourismus.de/familienland/veranstaltungen/ | Seite lesen, „weitere anzeigen“ |
| mummpitz | Theater Mummpitz Nürnberg | https://www.theater-mummpitz.de/spielplan/ | Seite lesen |
| pfuetze | Theater Pfütze Nürnberg | https://www.theater-pfuetze.de/programm/spielplan | Seite lesen |
| marionetten | Schwabacher Marionettenbühne | https://schwabacher-marionetten.de/spielplan/ | Seite lesen; Alter auf den Stückseiten; Preis 7 € (Seite Preise) |
| muenchen | muenchen.de Familie/Kinder | https://www.muenchen.de/veranstaltungen/event/familie-kinder | Seite lesen (enthält Circus Krone) |
| in-muenchen | in-muenchen.de Kinderprogramm | https://www.in-muenchen.de/themes/kinderprogramm | Seite lesen, Seiten 1–4 |
| mtfk | Münchner Theater für Kinder | https://www.mtfk.de/spielplan | Seite lesen |

Ergänzungen (Quelle B, wenn Zeit bleibt): Staatstheater Nürnberg, Schauspiel Erlangen, Theater Ansbach, ETA Hoffmann Theater Bamberg, Brandenburger Kulturstadl und Studiobühne Bayreuth, Gärtnerplatztheater Familienvorstellungen, Münchner Marionettentheater, Kindertheaterreihe Nürnberg.

**Gesperrt, nicht verwenden:** Stadttheater Fürth (sperrt ClaudeBot), Eventim, Reservix, rausgegangen, meinestadt.de, mamilade.

## Danach

1. `node tools/events/build-events.mjs` – filtert, entfernt Doppelte, berechnet Fahrzeit und Region, markiert Neues, schreibt `events.json`.
2. `node tools/events/check-events.mjs` – Prüfungen; bei Fehler nichts veröffentlichen.
3. Nur `events.json` committen und pushen (ausdrücklich erlaubt). Vorher prüfen, dass keine E-Mail-Adresse im Diff steht.
4. Push-Nachricht mit der Zahl und den Titeln der neuen Events senden.
