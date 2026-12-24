# Event-Daten: alle Termine, ehrliches „Neu“, sauberer Abgleich (24.12.2026)

Drei Korrekturen am Datenbau des Event-Anzeigers. Die Seite selbst (`index.html`) ist unverändert.

1. **Alle Termine je Reihe:** `tools/events/fetch-in-muenchen.mjs` liest bei in-muenchen.de die Detailseiten. Bisher kam je Reihe nur der nächste Termin an. Beispiel „Peppa feiert Weihnachten“: 1 → 8 Termine.
2. **„Neu“ je Stück und Ort statt je Termin:** `events.json` enthält dafür die Liste `pieces` mit allen bekannten Stücken.
3. **Doppelte nach Titel, Ort und Beginn:** Zusätze wie „(6+)“ zählen nicht, andere Schreibweisen desselben Hauses werden erkannt. Gleiche Stücke an verschiedenen Orten bleiben getrennt (z. B. zwei „Schneewittchen“ am 30.1. in München).

Dazu: Orte im Münchner Umland zählen weiter zu München, die Adresse zeigt jetzt den echten Ort. Veraltete Termine einer nicht erreichbaren Quelle fallen heraus.

| Vorher | Nachher (Testbau) |
|---|---|
| ![Vorher](peppa-vorher.png) | ![Nachher](peppa-nachher.png) |

Prüfen: `node tools/events/check-events.mjs` und `node tools/events/check-filter.mjs`. Regeln: `tools/events/SOURCES.md`.
