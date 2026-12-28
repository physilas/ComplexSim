# Modellbeschreibung (v1.4)

## Daten

Ausgangswelt: Q4 2023. Modelldaten sind fest eingebunden. Die gezeichneten Länder werden zu 18 Wirtschaftsregionen aggregiert (USA, Kanada, Mexiko, Brasilien, übriges Lateinamerika, EU, UK, Russland, übriges Europa, Nahost/Nordafrika, Subsahara-Afrika, China, Indien, Japan, Südkorea, Südostasien, übriges Asien, Australien/Ozeanien). Die Gesamtsumme umfasst die erfassten Länder; fehlende Beobachtungen und nicht erfasste Kleinstaaten können zu Abweichungen von offiziellen Weltaggregaten führen.

### World Development Indicators, World Bank (Datenjahr 2023)

Direkt abgefragt über die World Bank API (`https://api.worldbank.org/v2/country/all/indicator/{INDICATOR}?date=2023&format=json&per_page=300`).

| Variable | Indicator |
| --- | --- |
| BIP (aktuelle USD) | NY.GDP.MKTP.CD |
| Bevölkerung | SP.POP.TOTL |
| Reales BIP-Wachstum | NY.GDP.MKTP.KD.ZG |
| CPI-Inflation | FP.CPI.TOTL.ZG |
| Arbeitslosenquote | SL.UEM.TOTL.ZS |
| Bevölkerungswachstum | SP.POP.GROW |
| Importquote | NE.IMP.GNFS.ZS |

BIP und Bevölkerung summiert, Raten BIP- oder bevölkerungsgewichtet. Fehlende Werte werden bei der Gewichtung übersprungen; Fallbacks bei vollständig fehlenden Regionen. Die Importquote regionaler Aggregate ist als vereinfachter Index um 23 % verringert (Intra-Region-Handel), auf 7,5–72 % begrenzt. Inflation beim Start auf −3 bis 25 % begrenzt. Keine Echtzeitdaten. GDP- und Bevölkerungswerte sind auf 0,01 Mrd. bzw. 0,001 Mio. gerundet.

Quelle: https://data.worldbank.org/ und https://datahelpdesk.worldbank.org/knowledgebase/articles/889392. Die Weltbank stellt WDI meist gemäß CC BY 4.0 bereit; einige zugrunde liegende Daten unterliegen zusätzlichen Quellbedingungen. Attribution: World Bank, World Development Indicators.

### Karte

Natural Earth Admin 0 Countries 1:110m, Public Domain. https://www.naturalearthdata.com/ – Polygonkoordinaten auf zwei Dezimalstellen gerundet; innere Ringe ignoriert. Visualisierung zu Modellregionen, keine Aussagen über politische Anerkennung.

### Modellannahmen

Zins, Schuldenquote, Steuerquote, Primärausgaben, Energiemix, Ressourcenprofile, Emissionen, Sektoranteile und Modellkoeffizienten sind illustrativ. Keine vollständig kalibrierten realen Daten. Keine Wechselkurse, Unternehmen oder detaillierte Mikroökonomie. Die Finanzmärkte sind seit v1.2 aggregiert modelliert.

## Dynamik

Zeitschritt ein Quartal. Reales Jahres-BIP in konstanten 2023-US-Dollar wird mit annualisierter Wachstumsrate fortgeschrieben. Wachstumsziel hängt von Konvergenz, Startwachstum, Produktivität, Fiskalimpuls, Zinslücke, Handelsbilanz, Energiepreis, Klima und hoher Verschuldung ab. Der wirksame Zinssatz bewegt sich pro Quartal mit 28 % Anpassung zum beschlossenen Zinssatz; Wachstum passt mit 30 %, Inflation mit 27 % an Zielwerte an. Inflation hängt von Nachfrage, Leitzinsabweichung, Zöllen, Handelsfriktion und globalen Energie- und Nahrungsmittelpreisänderungen ab.

Bilateraler Handel: jährliches Importbudget eines Ziels = BIP × Offenheit × exp(−(Zoll+globale Friktion)/90) × begrenzter Nachfragefaktor. Das Budget wird proportional zu Gewichten aus Quadratwurzel des Lieferanten-BIP, Produktions-/Ressourcenprofil, inverser geografischer Entfernung und Wettbewerbsfähigkeit auf alle anderen Regionen verteilt. Summierte Exporte = summierte Importe, bis auf Rundungsfehler.

## Staatsfinanzen (v1.2)

Bestände und Flüsse in nominalen Modell-Mrd.-USD (kein Wechselkursmodell). Nominales Jahres-BIP = reales BIP × Preisindex/100. Einnahmen und Ausgaben pro Quartal basieren auf dem nominalen Jahres-BIP zu Quartalsbeginn / 4. In der UI werden diese Flüsse annualisiert, Bestände sind Stichtagswerte.

- Primärausgaben werden mit relativen Gewichten auf Sozialleistungen, Gesundheit, Bildung/Forschung, Infrastruktur, Verteidigung und Verwaltung/Sonstiges verteilt. Investitionsförderung und Energiewende sind zusätzliche Ausgaben. Bildung, Gesundheit, Infrastruktur und Sozialleistungen verändern Produktivitäts-/Nachfrageimpulse mit abnehmenden Grenzerträgen.
- Startbestand aus bisheriger Schuldenquote, 28 gleich große Fälligkeitskohorten und modellierter Kupon. Neuemissionen: 15 % mit 1, 35 % mit 3 und 50 % mit 7 Jahren Laufzeit; feste Kupons, leicht laufzeitabhängig. Fällige Anleihen werden abgelöst; Nettoüberschüsse tilgen vorzeitig oder erhöhen die Liquiditätsreserve. Kuponzahlungen basieren auf dem **Anfangsbestand**. Der Marktzins beeinflusst nur neu ausgegebene Anleihen. Die Gläubigerbestände werden je Emittent über Laufzeiten gepoolt; keine individuellen Wertpapierkurse.
- Jede Anleihe ist zugleich Forderung einer der 18 Regionen und eines von fünf Gläubigertypen. Die Neuemissionen nutzen eine heimische Präferenz und ausländische Wirtschafts-/Risikogewichte. Tilgungen und Zinsen werden anteilig an die gepoolten Gläubiger verteilt. Summe Forderungen = Summe Verbindlichkeiten; gezahlte = empfangene Zinsen. Nominalschuldänderung = Defizit + Änderung Liquiditätsreserve (bis auf Rundung). Kein willkürlicher Schuldendeckel.
- Haushaltsbesitz: reine Modellschätzung über Direktbestand aller Anleihen relativ zum nominalen BIP der Gläubigerregion; angenommener typischer Direktbestand mindestens 60 % des Jahres-BIP pro Kopf, modellierte Beteiligung maximal 65 % der gesamten Bevölkerung. Indirekter Besitz über Fonds und Versicherungen ist nicht enthalten. Die Verteilung ist **nicht** aus realen Investorendaten kalibriert.
- Alte Spielstände: Finanzbestände entstehen zum aktuellen Simulationszeitpunkt aus der gespeicherten Schuldenquote, ohne rückwirkende Erfindung von Gläubigerverläufen. Bisherige Historien bleiben erhalten; neue Finanzzeitreihen starten ab dem nächsten Quartal. Initiale Haushaltsflüsse sind Schätzungen.
- Gläubigervermögen ist kein vollständiges Haushalts-/Bankenbilanzmodell. Siehe die Finanzierungsmechanik in v1.3 unten.


Globales Energiepreisziel folgt dem Verhältnis von fossiler Nachfrage zu Förderkapazität (Potenz 0,78) plus CO₂-Kosten. Nahrungsmittelpreisziel folgt Bevölkerung relativ zur Agrarproduktivität, reduziert um Klimaschäden. Beide Preise haben Anpassungsverzögerungen. Saubere Energie wächst in Abhängigkeit von Investitionsaufwand, CO₂-Preis und Energiepreis. Emissionen hängen vom realen BIP, dem fossilen Anteil und der Produktivität ab.

Die Erwärmung wird aus kumulierten zusätzlichen Emissionen approximiert: Start 1,45 °C, +0,00045 °C je Gt CO₂. Keine vollständige Klimadynamik (keine expliziten Senken, Aerosole oder Feedbacks). Daher nur als Lernmodell interpretieren.

Alle Modellwerte sind deterministisch. Bei gleichen Anfangsbedingungen und Entscheidungen erhält man denselben Verlauf. Die konkreten Formeln, Parameter und Grenzen stehen vollständig in model.js.

## Speicherung

IndexedDB mit LocalStorage-Fallback. Offline-Fortschritt für die zuletzt aktive Welt; standardmäßig 24 reale Stunden je Quartal, maximal 40 Quartale pro Abwesenheit. Inaktive Alternativen entwickeln sich nur gezielt. Bis zu 8 Zeitlinien, 481 Historienpunkte je Welt (Startwert erhalten). Exporte enthalten vollständige lokale Spielstände.


## Autonome Politik und Finanzkrisen (v1.3)

- Jede Region kann autonom oder manuell gesteuert werden. Standard: autonom; ein manueller Eingriff in die Politikregler schaltet nur diese Region auf manuell. Der Nutzer kann erneut Autonomie aktivieren. Der Regler für die Verteilung der Primärausgaben bleibt separat unter Nutzerkontrolle.
- Alle 4 Quartale (bei hoher Anspannung alle 2) bewertet ein deterministischer, lokaler MPC-ähnlicher Controller bis zu 12 Maßnahmenbündel über acht Quartale, einschließlich Nichtstun. Reduziertes Prognosemodell für Wachstum, Inflation, Arbeitslosigkeit, Schulden und laufenden Durchschnittskupon; kein rekursiver Weltlauf und keine KI-API. Kostenfunktion gewichtet Inflation, Beschäftigung, Wachstum, Schuldendienst, Haushaltsstabilität, Abweichung von Startpolitik und Politikwechsel. Bei hoher Anspannung wird Haushaltsstabilität wichtiger. Politische Stellschrauben werden nur begrenzt verändert. Die interne Projektion ist keine Garantie.
- Finanzierungsstress 0–100 % folgt Zinslast / Einnahmen, laufendem Defizit, Refinanzierungsbedarf, Schuldenquote relativ zu Nominalwachstum, vorherigen Gläubigerverlusten und Notfinanzierung. Neuemissionen enthalten eine mit Stress steigende Risikoprämie; normale Marktkapazität reduziert sich mit Stress. Mindestlaufzeiten und feste Kupons gelten weiterhin.
- Bei Finanzierungslücke können relativ stabile Regionen bei ausreichender Kapazität begrenzte Darlehen über ihre öffentlichen Institutionen vergeben (2,5 % Festzins, 10 Jahre). Die Empfängerregion muss autonom sein; zwölf Quartale Reformprogramm mit stärkerer Fiskalpriorität. Die Darlehen verteilen sich proportional zu begrenzter Kreditkapazität (max. 0,5 % des nominalen Jahres-BIP je Quartal). Keine vollständige Bilanz der internationalen Rettungsinstitutionen; Finanzierung aus stilisiertem öffentlichem Anlegervermögen. Jede Forderung wird in der Gläubigermatrix verbucht.
- Bei anhaltender hoher Anspannung und unzureichender Refinanzierung kann eine Umschuldung mit 14–55 % Nominalabschlag, verlängerten Fälligkeiten und sinkenden Kupons erfolgen; keine Zwangsbegrenzung der Schuldenquote. Zwölf Quartale Mindestabstand. Verluste werden im selben Umfang auf Gläubiger verteilt. Im nächsten Quartal belasten sie die betroffenen Regionen (Nachfrage/Wachstum und Finanzierungsstress). Bei verbleibender Lücke explizite heimische Zentralbank-Notfinanzierung; erhöht im Folgequartal den Inflationsdruck. Es gibt keine Garantie für Erholung.
- Buchhaltung: Schlussbestand = Anfangsbestand + Emissionen − Tilgungen − Schuldenschnitt. Schuldenschnitt = entsprechende Verluste aller Gläubiger. Rettungs- und Notkredite sind Teil der Emissionen. Zinsströme und Verluste werden getrennt ausgewiesen. Finanzierungsstress und Krisenmechanik sind synthetische Lernmodelle, nicht empirisch kalibriert.
- Alte Spielstände: keine rückwirkenden Entscheidungen; neue autonome Politik ab Migration. Erste Finanzkrisenprüfung beim nächsten Quartal.


## Bilaterale Handelspolitik (v1.4)

- 153 undirektionale Beziehungen (Vertrauen und Abkommen) plus 306 gerichtete Zusatzimportzölle (0–50 Prozentpunkte, zusätzlich zum allgemeinen Importzoll). Das Vertrauen beginnt mit deterministisch variierenden synthetischen Werten; keine empirische geopolitische Kalibrierung.
- Effektiver Importzoll = allgemeiner regionaler Zoll (bei aktivem Abkommen × 0,15) + bilateraler Zusatz. Globale Handelsfriktion bleibt bestehen. Das weltweite Importbudget wird um den gravitationsgewichteten Faktor exp(−(Zoll+Friktion)/90) reduziert. Die Lieferantenanteile werden zusätzlich mit exp(−Zoll/35) gewichtet; höherer Zoll bewirkt Handelsschrumpfung **und** Umlenkung zu anderen Lieferanten. Export = Import des Partners.
- Autonome Handelsakteure prüfen jährlich begrenzte Aktionen: Gegenzölle bei materieller Exportexposition, Zollabbau bei Inflations-/Wachstumsanreizen, selektiven Protektionismus nur bei schwacher Konjunktur und Importkonkurrenz, Handelsabkommen bei beidseitigem Nutzen. Vorschläge nutzen einen expliziten kurzfristigen kontrafaktischen Handelslauf. Bewertung: Wachstumseffekt, Inflation, Zolleinnahmen, Importkonkurrenz und Mindestvertrauen. Kein LLM, keine laufenden außenpolitischen Daten. Je Region maximal eine autonome Maßnahme je vier Quartale; der Partner kann ablehnen. Individuelle Zölle und manuell gesperrte Beziehungen bleiben separat steuerbar.
- Neue Handelsabkommen setzen beide Zusatzzölle auf null und reduzieren den allgemeinen bilateralen Zoll um 85 %. Eine Erhöhung des Zusatzes beendet das Abkommen. Vertrauen sinkt bei Konflikten, erholt sich bei offenem Handel. Manuelle Handelsmodi sind von der Fiskal-/Zinsautonomie getrennt. Der Nutzer kann die eigene Richtung fixieren oder wieder automatisieren.
- Zolleinnahmen = realer Importwert × Importzoll × eigener Preisindex, als nominaler Jahresfluss bzw. ein Viertel pro Quartal. Der Basis-Steuerregler enthält den Referenzzollanteil (bei Neu-/Migrationsstart); sonstige Einnahmen = Basisquote minus Referenzzollquote. Tatsächliche Zolleinnahmen werden hinzugefügt, damit sie nicht doppelt gezählt werden. Im Budget werden reale letzte Quartalsflüsse annualisiert; Handelsansicht zeigt die aktuellen Modellraten bei geltender Politik. Die nominalen Dollar sind Modellwährung ohne Wechselkurse.
- Speichermigration: neue Beziehungen starten beim aktuellen Weltzustand; Zollreferenz wird dort gesetzt, kein rückwirkender Handelspfad. Historien und Finanzbestände bleiben erhalten.
