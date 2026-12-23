# Event-Filter: Umkreis und mehrere Städte (23.12.2026)

- **Städte:** Mehrfachauswahl per Häkchen; je Stadt ein Chip mit ✕, zweiter Klick hebt auf. Liste schließt per Klick daneben oder Esc.
- **Umkreis:** 15 / 30 / 50 km **Luftlinie ab Schwabach** (Feld `distanceKm`).
- Beide Filter wirken zusammen (gewählte Stadt **und** im Umkreis) und gelten auch für die Event-Pins auf der Karte. Orte, Liste und Tabelle sind nicht betroffen.

Tests: `node tools/events/check-filter.mjs` (8 Prüfungen, Umkreis gegen unabhängig berechnete Entfernungen).

Bilder: `auswahl-desktop.png`, `auswahl-mobil.png` (neu); `*-vergleich.png` (vorher/nachher). Karte und Tabelle unverändert; die Kartenbilder weichen auch zwischen zwei Aufnahmen derselben Version minimal ab (Kartendarstellung).
