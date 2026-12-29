# World Systems Lab

Eine installierbare, deutschsprachige PWA zum Experimentieren mit der Weltwirtschaft. Keine externe Laufzeitabhängigkeit, kein Server, kein API-Key.

## Start

GitHub Pages: Settings → Pages → Build and deployment → Deploy from a branch → `main`, `/ (root)`, Save.

Auf iOS: URL in Safari öffnen → Teilen → Zum Home-Bildschirm. Nach dem ersten Laden ist die App auch offline verwendbar; die Daten bleiben lokal. Exportiere Spielstände für Backups.

Lokal: `python3 -m http.server 8000`, dann http://localhost:8000 öffnen.

## Spielweise

1. Untersuche die Weltwirtschaft und die 19 Regionen auf der interaktiven Karte.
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

## App-Updates

Die App prüft beim Start, beim Wiederöffnen und beim Wechsel zu einer Internetverbindung die **bereitgestellte** GitHub-Pages-Version per `version.json` (ohne Cache) und sucht nach einem neuen Service Worker. Ein verfügbares Update wird angezeigt und lässt sich über Einstellungen → App-Version laden. Der Spielstand wird vor der Aktualisierung gesichert und bleibt in derselben IndexedDB. Der Browser kann ein bereits vollständig vorbereitetes Update automatisch aktivieren, wenn keine App-Instanz mehr geöffnet ist.

Bei **jedem App-Release** vor dem Push die Version mit `node scripts/release.cjs 1.2.0 "Kurzbeschreibung"` erhöhen. Damit stimmen Asset-URLs, Cache, Service Worker und Versionsdatei überein. Das prüft veröffentlichte Releases, nicht unveröffentlichte Repository-Commits. Die App bleibt bis zur Aktivierung eines neuen Workers auf ihrem konsistenten installierten App-Shell-Cache.

## Tests

- `node tests/model.test.cjs` – Simulationsmodell und Bilanzidentität.
- `python tests/ui.test.py` – mobile Oberfläche, DOM-/Scrollstabilität, Tooltip, aktualisierte Spielstände und Offline-Reload; erfordert Python Playwright mit Chromium (optional `CHROMIUM_PATH`).

## Version 1.2
Neuer Arbeitsbereich **Finanzen**: Staatsbudget, Gewichte der Primärausgaben, feste Kupons, Laufzeiten, nominale Anleihenbestände, Gläubigerregionen/-typen, Zinsströme und modellierter direkter Haushaltsbesitz. Alte Spielstände werden beim Öffnen erweitert. Details und Annahmen in [MODEL.md](MODEL.md). Finanztests: `node tests/finance.test.cjs`.

## Version 1.3
Autonomer Acht-Quartals-Entscheidungsmotor, Finanzierungsstress, begrenzte Rettungskredite, Zentralbank-Notfinanzierung, Schuldenschnitte, Gläubigerverluste und Ansteckungsimpulse. Einzelne Regionen sind jederzeit manuell steuerbar. Tests: `node tests/government.test.cjs`.

## Version 1.4
Unter **Regionen → Bilateraler Handel**: 306 gerichtete Zollbeziehungen, 153 bilaterale Abkommen, autonome Verhandlungen, Gegenzölle, Handelsumlenkung, Zollbudget und Detailanalyse. Handelsmodus und manuelle Beziehungssteuerung unabhängig von der Fiskalpolitik. Tests: `node tests/trade.test.cjs`.

## Version 1.5
Neuer Produktionskern mit Kapitalstock, Technologie und Arbeitskräften aus 21 Alterskohorten; historische WDI-Strukturdaten, fixe Standortfaktoren und dynamische öffentliche Leistungen. Erweiterte Finanzansicht mit Bedarf, Deckung und Zustand aller Staatsausgaben. Neue regionale Ansichten Struktur & Bevölkerung und Politik & Sicherheit; autonome Regierungskurse und Budgetprioritäten, abstrakte Konfliktbelastung und Vermittlung. Neue Welt (2023) über Einstellungen, ohne alte Welten zu löschen. Regression: `node tests/structure.test.cjs` (200 und 448 Jahre, Buchhaltung, Demografie, Budgetwirkungen, Politik und Konflikte).

## Version 1.6
Differenzierte Gesellschaftsgruppen (15+), dynamische Meinungsbilder, Modellwahlen und Koalitionen, zentralisierte/hybride/pluralistische Systeme, langsamer institutioneller Wandel und steuerbare Reformpolitik. Der autonome Wirtschaftsmotor gewichtet politische Zielkonflikte und erläutert verglichene Entscheidungen. Regierungskurs, Wirtschaftspolitik und Ausgabenverteilung sind unabhängig steuerbar. Regionale Karten-/Zeitreihenkennzahlen für politische Zufriedenheit, Spannungen, Wettbewerb und Rechtsstaat. Tests: `node tests/politics.test.cjs` sowie bestehende Langzeit- und PWA-Regression; politische Daten sind illustrative Modellannahmen.

## Version 1.7
Ukraine ist eine eigenständige 19. Region; die Karte und alle Gläubiger-, Handels- und Diplomatiematrizen wurden erweitert. **Regionen → Geopolitik** zeigt Bündnisse, Spannungen, Vertrauen, Sanktionen, Waffenruhe und Wiederaufbau. Wirtschaftliche Sanktionen begrenzen Handel und Anleihe-Neuemissionen; defensive Kooperation beeinflusst Sicherheitslage und Finanzbedarf. Zivile Hilfszusagen erzeugen tatsächliche, begrenzte Geldströme im Haushalt beider Regionen. Eigene Außenpolitik und einzelne bilaterale Maßnahmen sind steuerbar, andere Regierungen reagieren autonom. Für bestehende Spielstände wird vor der Aufteilung ein unveränderter Altstand gespeichert, exportierbar in den Einstellungen. Tests: `node tests/geopolitics.test.cjs`, `node tests/migration.test.cjs`. Konflikte sind ausschließlich abstrakte ökonomische und gesellschaftliche Szenarien; keine Militärsimulation.

## Version 1.8
**Regionen → Währungen**: historische Referenzkurse für Einzelwährungen, Modellwährungskörbe für aggregierte Regionen, bilaterale Kurse, nominale und reale effektive Wechselkurse, Devisenreserven, Kapitalströme und Währungsereignisse. Freie Kurse, gesteuertes Floating oder feste USD-Kursbindung, manuelle bzw. autonome Devisenpolitik, unabhängige Leitzinssteuerung, Kapitalverkehr und zusätzliche Devisengeschäfte. Wechselkurse beeinflussen Handelsgewichte, Importpreise, Anleihe-Neuemissionen und den USD-Wert bestehender Forderungen. Staatsfinanzen lassen sich in USD oder Landeswährung ansehen; internationale Transfers werden in einer gemeinsamen USD-Abrechnung saldiert. Bestehende Welten behalten lokale finanzielle Bestände und Datum, Währungshistorie beginnt am Migrationsquartal; der Originalzustand ist in den Einstellungen separat exportierbar. Fremdwährungsschulden, vollständige Zentralbank-/Privatsektorbilanzen und Migration bleiben spätere Erweiterungen. Tests: `node tests/currency.test.cjs` (200 Jahre, Kreislaufidentitäten, Zinsen, Kursbindung/Krise, Migration und Wechselkurse), außerdem bestehende Modell- und mobile PWA-Regressionen.

## Version 1.9
**Regionen → Struktur & Bevölkerung**: echte 2023-Alters- und Geschlechtsverteilungen (WDI, 0–79 in Fünfjahresgruppen, 80+ geschätzt aufgeteilt), 401 exakt alternde Quartalskohorten je Geschlecht, altersabhängige Fertilität und Sterblichkeit, Säuglingssterblichkeit, Geburten-/Sterberaten und Abhängigkeitsquotienten. Die Fertilität reagiert verzögert auf Einkommen, Bildung, freiwillige Familienplanung, Kinderüberleben, Alterssicherung, Familienförderung, Lebenshaltungskosten und Krisen. Familienpolitik verteilt einen steuerbaren Teil des bestehenden Sozialbudgets auf Familien, ohne den Etat zu erhöhen; autonome Anpassungen nach Alterung und Fertilität können separat abgeschaltet werden. Migration über alle 19 Regionen mit paarweise gleichen, alters- und geschlechtsspezifischen Zu-/Fortzügen, begrenzter Aufnahmefähigkeit und Humankapitaltransfer. Zuwanderungsoffenheit ist steuerbar. Karten, Demografie-Verläufe und Zerlegung des Fertilitätszielwertes machen die Ursachen transparent. Alte Spielstände behalten ihre Bevölkerung, Altersgruppen, Wirtschaft und Politik; die genauere Altersverteilung wird erst ab dem Migrationsquartal modelliert. Verhaltensparameter sind plausible, nicht statistisch geschätzte Modellannahmen; keine realen demografischen Prognosen. Direktinvestitionen folgen separat. Test: `node tests/demography.test.cjs` und weitere Modell-/PWA-Regressionen.
