# World Systems Lab

Eine installierbare, deutschsprachige PWA zum Experimentieren mit der Weltwirtschaft. Keine externe Laufzeitabhängigkeit, kein Server, kein API-Key.

## Start

GitHub Pages: Settings → Pages → Build and deployment → Deploy from a branch → `main`, `/ (root)`, Save.

Auf iOS: URL in Safari öffnen → Teilen → Zum Home-Bildschirm. Nach dem ersten Laden ist die App auch offline verwendbar; die Daten bleiben lokal. Exportiere Spielstände für Backups.

Lokal: `python3 -m http.server 8000`, dann http://localhost:8000 öffnen.

## Spielweise

1. Untersuche die Weltwirtschaft und die 18 Regionen auf der interaktiven Karte.
2. Erzeuge eine alternative Zeitlinie (in der Seitenleiste oder im Labor).
3. Verändere globale Parameter oder nationale Politik.
4. Simuliere Quartale/Jahre, vergleiche alternative Zeitlinien.
5. Über die Einstellungen kannst du den Offline-Zeitmaßstab konfigurieren, Spielstände exportieren/importieren oder Welten verwalten.

## Modell

Siehe [MODEL.md](MODEL.md). Die Anwendung ist ein illustratives Bildungsspiel, keine kalibrierte Wirtschaftsprognose. Das Modell nutzt historische Startdaten von 2023 und didaktische Parameter.

## Dateien

- `data.js`: Weltbank-Startdaten und Natural-Earth-Kartengeometrie.
- `model.js`: Deterministische Quartalsschritte, Handelsnetz, Umwelt- und Makrodynamik.
- `app.js`: Benutzeroberfläche, Diagramme, Szenarien und lokale Persistenz.
- `style.css`, `index.html`: Responsive Darstellung.
- `manifest.webmanifest`, `sw.js`: Offline-fähige PWA.
