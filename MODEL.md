# Modellbeschreibung (v1.7)

**Aktuelles Modell:** Die folgenden Abschnitte zu Finanzen, Handelsbeziehungen und Krisenfinanzierung bleiben gültig. Die Beschreibung des früheren Makro-/Klimakerns wird durch die Abschnitte ab v1.5 ersetzt; v1.7 erweitert das Regionsschema und ersetzt das frühere Sicherheitsmodell.

## Daten

Ausgangswelt: Q4 2023. Modelldaten sind fest eingebunden. Die gezeichneten Länder werden zu 19 Wirtschaftsregionen aggregiert (USA, Kanada, Mexiko, Brasilien, übriges Lateinamerika, EU, UK, Russland, übriges Europa, Ukraine, Nahost/Nordafrika, Subsahara-Afrika, China, Indien, Japan, Südkorea, Südostasien, übriges Asien, Australien/Ozeanien). Die Gesamtsumme umfasst die erfassten Länder; fehlende Beobachtungen und nicht erfasste Kleinstaaten können zu Abweichungen von offiziellen Weltaggregaten führen.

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
- Jede Anleihe ist zugleich Forderung einer der 19 Regionen und eines von fünf Gläubigertypen. Die Neuemissionen nutzen eine heimische Präferenz und ausländische Wirtschafts-/Risikogewichte. Tilgungen und Zinsen werden anteilig an die gepoolten Gläubiger verteilt. Summe Forderungen = Summe Verbindlichkeiten; gezahlte = empfangene Zinsen. Nominalschuldänderung = Defizit + Änderung Liquiditätsreserve (bis auf Rundung). Kein willkürlicher Schuldendeckel.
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

- 171 undirektionale Beziehungen (Vertrauen und Abkommen) plus 342 gerichtete Zusatzimportzölle (0–50 Prozentpunkte, zusätzlich zum allgemeinen Importzoll). Das Vertrauen beginnt mit deterministisch variierenden synthetischen Werten; keine empirische geopolitische Kalibrierung.
- Effektiver Importzoll = allgemeiner regionaler Zoll (bei aktivem Abkommen × 0,15) + bilateraler Zusatz. Globale Handelsfriktion bleibt bestehen. Das weltweite Importbudget wird um den gravitationsgewichteten Faktor exp(−(Zoll+Friktion)/90) reduziert. Die Lieferantenanteile werden zusätzlich mit exp(−Zoll/35) gewichtet; höherer Zoll bewirkt Handelsschrumpfung **und** Umlenkung zu anderen Lieferanten. Export = Import des Partners.
- Autonome Handelsakteure prüfen jährlich begrenzte Aktionen: Gegenzölle bei materieller Exportexposition, Zollabbau bei Inflations-/Wachstumsanreizen, selektiven Protektionismus nur bei schwacher Konjunktur und Importkonkurrenz, Handelsabkommen bei beidseitigem Nutzen. Vorschläge nutzen einen expliziten kurzfristigen kontrafaktischen Handelslauf. Bewertung: Wachstumseffekt, Inflation, Zolleinnahmen, Importkonkurrenz und Mindestvertrauen. Kein LLM, keine laufenden außenpolitischen Daten. Je Region maximal eine autonome Maßnahme je vier Quartale; der Partner kann ablehnen. Individuelle Zölle und manuell gesperrte Beziehungen bleiben separat steuerbar.
- Neue Handelsabkommen setzen beide Zusatzzölle auf null und reduzieren den allgemeinen bilateralen Zoll um 85 %. Eine Erhöhung des Zusatzes beendet das Abkommen. Vertrauen sinkt bei Konflikten, erholt sich bei offenem Handel. Manuelle Handelsmodi sind von der Fiskal-/Zinsautonomie getrennt. Der Nutzer kann die eigene Richtung fixieren oder wieder automatisieren.
- Zolleinnahmen = realer Importwert × Importzoll × eigener Preisindex, als nominaler Jahresfluss bzw. ein Viertel pro Quartal. Der Basis-Steuerregler enthält den Referenzzollanteil (bei Neu-/Migrationsstart); sonstige Einnahmen = Basisquote minus Referenzzollquote. Tatsächliche Zolleinnahmen werden hinzugefügt, damit sie nicht doppelt gezählt werden. Im Budget werden reale letzte Quartalsflüsse annualisiert; Handelsansicht zeigt die aktuellen Modellraten bei geltender Politik. Die nominalen Dollar sind Modellwährung ohne Wechselkurse.
- Speichermigration: neue Beziehungen starten beim aktuellen Weltzustand; Zollreferenz wird dort gesetzt, kein rückwirkender Handelspfad. Historien und Finanzbestände bleiben erhalten.

## Version 1.5 · Struktur, politische Dynamik und Sicherheit

### Beobachtete Strukturinformationen
Zusätzliche WDI-Startindikatoren (2023): Altersanteile 0–14 (SP.POP.0014.TO.ZS) und 65+ (SP.POP.65UP.TO.ZS), Fertilität (SP.DYN.TFRT.IN), Lebenserwartung (SP.DYN.LE00.IN), Erwerbsbeteiligung (SL.TLF.CACT.ZS), Bruttokapitalbildung (NE.GDI.TOTL.ZS), Exportquote (NE.EXP.GNFS.ZS), Internet (IT.NET.USER.ZS), Elektrizitätszugang (EG.ELC.ACCS.ZS), Forschungsaufwand (GB.XPD.RSDV.GD.ZS), Schulbesuch (SE.SEC.ENRR) und Militärausgaben (MS.MIL.XPND.GD.ZS). Die Datei structure-data.js enthält regionale Werte und den verwendbaren Datenanteil (coverage, 0–1). Bevölkerungs- oder BIP-Gewichtung; bei geringer Abdeckung synthetische Startschätzungen. Governance, Rechtsordnung, Handelszugang und Klimaexposition sind ausdrücklich illustrative, nicht beobachtete Indizes. Das Modell erzeugt keine Vorhersagen für 2100 oder später.

### Demografie und Produktion
21 Alterskohorten in Fünfjahresgruppen (100+ offen). Ein Vierteljahr lässt Überlebende anteilig altern. Die synthetische Sterbetafel wird an die Lebenserwartung angepasst. Geburten folgen der Fertilität und Zahl der Frauen in modelliertem reproduktivem Alter; Fertilität und Lebenserwartung passen sich über Jahrzehnte an soziale, institutionelle, gesundheitliche und wirtschaftliche Bedingungen an. Migration wird noch nicht berücksichtigt. Die Zahl der Erwerbstätigen folgt Alter, Beteiligung und struktureller Arbeitslosigkeit.

Reales BIP = A × K^0,33 × (H × L)^0,67 × Klima × Auslastung.
A ist die anfangs kalibrierte Technologie, K der reale produktive Kapitalstock, H der Humankapitalindex, L die modellierten Erwerbstätigen. Kapital verschleißt und wächst durch Investitionen, die von Standort, Zinsniveau, Infrastruktur und finanzieller Stabilität abhängen. Technologie hängt von Innovation, Bildung, Institutionen und Diffusion in Richtung einer regional zugänglichen Technologiefrontier ab. Der Standort bleibt fest, die öffentlichen Leistungsbestände sind dynamisch. Es gibt keinen BIP- oder Bevölkerungsdeckel. Die Wachstumsbeiträge nutzen Logarithmen der Faktoren, auf die tatsächliche annualisierte Wachstumsrate skaliert; ihre Summe entspricht dieser Rate.

Handel hat nun eine kapazitätsbeschränkte Lieferseite, basierend auf historischen Exportquoten und infrastrukturellen Faktoren; aggregierte Regionen erhalten einen Abzug für den internen Handel. Nachfrage wird über fünf Iterationen auf verfügbare Anbieter verteilt. Jeder Export ist ein Import anderswo; nicht bedienbare Importnachfrage wird nicht als Handel gezählt. Sicherheitskonflikte und Spannungen verändern Handelsgewichte. Der Klimakern verwendet einen abklingenden Kohlenstoffbestand mit logarithmischer Erwärmung und thermischer Verzögerung (illustrativ, nicht kalibriert).

### Staatliche Leistungen
Acht getrennte Primärausgabenbereiche: Soziales, Rente, Gesundheit, Bildung, Forschung, Infrastruktur, Verteidigung, Verwaltung. Bedarf in % des BIP ist eine Modellgröße, abhängig von Alter, Armut, geographischem Zugang, Institutionen und Sicherheitslage. Deckung = geplante Ausgaben / Bedarf. Der Zustand folgt der Deckung mit abnehmendem Grenznutzen und sektorspezifischen Anpassungszeiten von 5 bis 46 Jahren. Soziales und Renten wirken auf Wohlfahrt, Nachfrage und Ungleichheit; Gesundheit auf Lebenserwartung und Erwerbstätigkeit; Bildung auf Arbeitsproduktivität; Forschung auf Innovation; Infrastruktur auf Investition, Handel und Klimaverwundbarkeit; Verwaltung auf Steuereffizienz und Wachstum; Verteidigung auf abstrakte Konfliktrisiken und wirtschaftliche Schadensanfälligkeit. Automatische Budgets orientieren sich an Bedarf und politischen Prioritäten; manuelle Gewichte werden nicht überschrieben. Das Ändern eines Gewichts schaltet auf manuelle Verteilung um.

### Politik und Sicherheit
Politische Unterstützung, Stabilität und Unruhe reagieren verzögert auf materielle Lage, Leistungen, Inflation, Arbeitslosigkeit und Konflikt. Autonome Regionen evaluieren alle vier Jahre stilisierte Regierungskurse (Sozialer Ausgleich, Wirtschaft/Investitionen, Sicherheit/Stabilität, ausgewogen). Keine echten Parteien, Wahlprognosen oder individuellen Wähler. Die Regierung bewertet zudem Unterversorgung bei der Wahl der Fiskalpolitik. Sicherheit nutzt abstrakte bilaterale Spannungen, Handelsvertrauen, Zölle, Vermittlung und Verteidigungsfähigkeit. Extreme Spannungen können in Konflikte umschlagen; Schäden an Wirtschaft und öffentlichen Beständen, zusätzliche demografische Belastung und Handelshemmnisse folgen. Vermittlung und Zeit können Konflikte abbauen. Das frühere Modell stellte Russland/Ukraine 2023 als auslaufende aggregierte Belastung dar. Seit v1.7 hat die Ukraine eine eigene Region und ein dynamisches Konfliktverhältnis mit Russland. Keine taktische oder territoriale Simulation.

### Alte Spielstände
Alte Welten behalten Datum, BIP, Bevölkerung, Schulden, Anleihen, Finanzhistorie und manuelle Einstellungen. Alte Altersteilwerte werden aus dem Startprofil rekonstruiert, nicht rückwirkend simuliert. Früher aufgelaufene unrealistische Extremwerte bleiben im Altstand bestehen; Systeme können mit „Einstellungen → Neue Welt (2023)“ parallel neu begonnen werden. Alte Handelsreferenzen werden zum Migrationsdatum neu gesetzt. Fremdwährungen, Migration, Kapitalverkehr, feinere Ländergrenzen und vollständig kalibrierte Sozial-/Politiksysteme folgen ggf. später.

## Version 1.6 · Politik als eigenes dynamisches System

Die v1.5-Prioritäten und ihr vereinfachter Vierjahreswechsel werden durch das folgende System ersetzt. Geopolitik, Anleihemärkte und Demografie bleiben kompatibel.

### Gesellschaft und politische Präferenzen

Fünf **stilisiert disjunkte** Gruppen der Bevölkerung ab 15 Jahren (junge Erwachsene, übrige Erwerbsbevölkerung, finanziell gefährdete Haushalte, Unternehmens-/Kapitalinteressen, ältere Erwachsene) werden aus Alterskohorten, Einkommen, Arbeitslosigkeit, Ungleichheit und Humankapital abgeleitet und auf 100 % normiert. Das Alter 15+ ist aus dem Kohortenmodell übernommen und ist kein reales Wahlalter. Die Gruppenanteile und Meinungen sind keine Beobachtungen oder individuellen Wählerdaten. Gruppenspezifische Interessen an Beschäftigung, Lebenshaltungskosten, sozialer Absicherung, Rente, Bildung/Innovation, Investitionsumfeld, Klima, Sicherheit, Rechtsstaat und Schuldentragfähigkeit werden durch aktuelle Modellwerte belastet. Die Zufriedenheit folgt diesen gewichteten Problemen zeitverzögert. Die aggregierte Zufriedenheit ist von der politischen Legitimität und von Stimmenanteilen zu unterscheiden.

Fünf programmatische Ausrichtungen (sozial, wirtschaftsorientiert, sicherheitsorientiert, Nachhaltigkeit, ausgewogen) haben unterschiedliche Themen- und Sektorprioritäten. Ein deterministisches Softmax-Modell pro Gruppe kombiniert Themenpassung, stilisierte regionale Präferenzen, Amtszufriedenheit und Amtsdauer, ergibt ein normiertes Meinungsbild und wird mit den Gruppenanteilen aggregiert. Auch bei einer alten, beliebten Führung kann sich die politische Nachfrage ändern. Die regionale Kultur ändert sich allmählich; kein fixer Gewinner und keine erzwungene Rotation. In pluralistischen Systemen bilden 100 synthetische Parlamentssitze (größte Reste) die Voraussetzungen für einen Regierungswechsel und möglichst kleine frühe Mehrheiten unter Berücksichtigung programmatischer Nähe. Hybride Systeme weisen einen synthetischen Amtsbonus auf. In zentralisierten Systemen gibt es nur eine Führungsüberprüfung, keine modellierte Parlamentswahl. Intervalle: 4, 5 und 6 Jahre, anfänglich gestaffelt. Andauernde schwere Legitimations- und Unruhekrisen können eine vorzeitige Überprüfung auslösen. Keine realen Parteien, Umfragen, tatsächlichen Wahlergebnisse oder Wahlprognosen.

### Institutionen und Regierungsfähigkeit

Politischer Wettbewerb/Kontrolle, Rechtsstaatlichkeit und Integrität besitzen eigene langsame Zustände. Ihre regional unterschiedlichen Anfangswerte sind ausdrücklich **illustrativ** und keine gemessenen Demokratie- oder Korruptionsindizes. Die Systemkategorien pluralistisch, hybrid und zentralisiert folgen dem Wettbewerbsindex mit Hysterese; kein System ist auf ewig festgeschrieben. Institutioneller Schwerpunkt (autonom, Kontrolle stärken, Status quo, Exekutive zentralisieren) wirkt über Jahrzehnte. Die autonomen Reformen reagieren u.a. auf gesellschaftlichen und wirtschaftlichen Druck, Rechtsstaatlichkeit, Sicherheit und den Regierungskurs. Integrität beeinflusst die Steuererhebung und Effizienz der Staatsleistungen; Veränderungen der Rechtsstaatlichkeit und Unruhe beeinflussen Investitionen und technologische Entwicklung. Die Staatsleistungsfähigkeit aus v1.5 ist weiterhin ein eigener, haushaltsabhängiger Bestand. Breite und wenig kohärente Koalitionen bzw. Minderheiten schränken den Entscheidungsspielraum ein; eine konzentrierte Exekutive hat mehr Handlungsspielraum, bei geringer Kontrolle/Legitimität aber größere strukturelle Risiken.

### Regierung als Entscheidungsmotor

Der lokale 8-Quartals-Vergleich bewertet nun neben Inflation und Wachstum auch Ausgabendeckung, Beschäftigung, Steuerlast, Schuldentragfähigkeit, Investitionen, Energiewende, politische Interessen und Mehrheits-/Koalitionsfähigkeit. Steuer-/Ausgaben-, Investitions- und Übergangspakete bilden die Kandidaten; die Kandidatenbewertung verwendet Näherungsgleichungen, nicht den kompletten Weltsolver und keine Kenntnis der Zukunft. Die jeweils besten Alternativen, relative Zielfehler und die wichtigsten Prioritäten werden im Politikbereich angezeigt. Budgetautomatik verteilt Mittel anhand von Sektorbedarf, Koalitionsprioritäten und Problemdruck. Eine manuelle Ausrichtung kann bei weiterhin autonomer Fiskalpolitik verglichen werden; Budgetautomatik, Wirtschaftspolitik und Regierungskurs sind **unabhängige** Einstellungen. Effektive manuelle Haushaltsgewichte und Politikregler werden nicht überschrieben.

Alte Welten behalten Datum, Politikhebel, Finanzpositionen, Haushaltsgewichte und bestehende Kurs-/Sicherheitszustände. Neue Gruppen- und Institutionszustände werden beim Laden ab dem Migrationszeitpunkt ergänzt; keine rückwirkend erfundene politische Historie. Anfangssitze sind eine Startschätzung, historische Wahlergebnisse erscheinen erst nach Modellwahlen. Die politische Dynamik ist bewusst reduziert; keine individuellen Haushaltsbilanzen, realen Institutionen oder detaillierte Wahlkreise. Eine langfristige empirische Kalibrierung ist weiterhin offen.

## Version 1.7 – Geopolitische Beziehungen

### Daten und Regionen
Die Ukraine wird aus „Übriges Europa“ ausgegliedert. Historische WDI-Werte 2023 (API oben) für BIP, Bevölkerung, Altersstruktur, Fertilität, Lebenserwartung, Investitionen, Außenhandel, Internetzugang und Militärausgaben stammen aus der World Bank. Das reale Ausgangs-BIP beträgt 181,22 Mrd. Modell-$, die Bevölkerung 37,733 Mio.; die bisherigen Gesamtwerte für Europa bleiben erhalten. Arbeitslosigkeit (16 %) und Erwerbsbeteiligung (57 %) sind mangels verfügbarer 2023-Beobachtung Modellannahmen. Steuern, Schulden, Zinsniveau, Ausgabenniveau, institutionelle Qualität und Standortindizes sind ebenfalls illustrative Annahmen; die sektorale Aufteilung ist stilisiert.

### Diplomatie, Sicherheit und Ökonomie
- 171 ungerichtete Beziehungen: Vertrauen, Spannungen, Sicherheits- bzw. Kooperationspakt, reguläre Beziehung/Krise/Konflikt/Waffenruhe, Vermittlungs- und Verhandlungsfortschritt.
- 342 gerichtete Beziehungen mit Sanktionen (Index 0–100) und ziviler Hilfszusage (0–1 % des eigenen jährlichen nominalen BIP). Die Regierung prüft ihre Maßnahmen jährlich, sofern weder eine manuelle Einzelmaßnahme noch manuelle Außenpolitik gewählt ist. Andere Regionen können Vorschläge ablehnen; kein Pakt ohne Zustimmung.
- Sanktionen und Konflikte reduzieren die bilateralen Gewichtungen im Güterhandel und bei **neuen** Anleiheemissionen. Bestehende Anleihen bleiben bestehen. Die Maße erhöhen weder automatisch Zollsätze noch Staatseinnahmen. Finanzielle Isolation belastet Finanzierung, Investitionen und Auslastung.
- Defensivabkommen verbessern die modellierte Sicherheitslage und erzeugen bis zu 0,65 zusätzliche BIP-Prozentpunkte Verteidigungsbedarf. Ungenügende Versorgung senkt langfristig Verteidigungsfähigkeit. Keine konkreten Truppen, Waffen, Angriffshandlungen, Gebietsänderungen oder taktischen Entscheidungen.
- Der 2023 beginnende Modellzustand enthält den Konflikt Russland/Ukraine und stilisierte internationale Beziehungen/Sanktionen; Indizes und Pakte sind keine tatsächliche Mitgliederliste, Messwerte oder Prognose. Auch neue Konflikte entstehen nur als abstrakte Zustände aus dauerhaft außergewöhnlich hohen Spannungen. Belastungen treffen Kapital, Gesundheit, öffentliche Dienste, Wirtschaft und Handel; Verhandlungsfortschritt und Waffenruhe hängen von Vermittlung, Zeit und politisch-ökonomischem Druck ab.
- Hilfsströme sind begrenzte **zivile Zuschüsse**, keine Kredite. Die maximale gesamte Geberleistung liegt bei 0,8 % des eigenen BIP/Jahr und sinkt bei Finanzstress; Empfängerbedarf und Hilfszusagen begrenzen den Betrag weiter. Ein Zuschuss ist beim Geber eine Ausgabe, beim Empfänger eine Einnahme und gleich hohe zweckgebundene Wiederaufbauausgabe. Quartalswerte, global saldiert, werden exakt abgeglichen. Die reale Kaufkraft der Zuschüsse unterstützt Kapitalstock, Infrastruktur, Gesundheit und Erholung; kein zusätzlicher direkter Militärnutzen. 
- Auf der Karte und in regionalen Diagrammen stehen Konfliktbelastung, finanzielle Isolation und Wiederaufbaubedarf zur Verfügung. Zeitverläufe und geopolitische Endogenität sind didaktisch modelliert, nicht empirisch kalibriert.

### Migration
Das bisherige 18-Regionen-Schema wird in derselben Indexreihenfolge erweitert. BIP, Bevölkerung, Kapital, Finanzbestände, Gläubigerforderungen und Flüsse werden anhand der historischen ukrainischen BIP-/Bevölkerungsanteile des früheren Europaaggregats aufgeteilt. Die Produktionsfunktion wird dabei algebraisch konsistent gehalten. Die regionalen Finanz- und Politikzustände werden nicht rückwirkend rekonstruiert, sondern als Ausgangszustand übernommen; die neue Ukraine beginnt autonom. Vergleichbare Zeitreihen für Ukraine und übriges Europa beginnen erst am Aufteilungsquartal. Alte globale Historien, Zeit, andere Regionen und Nutzereinstellungen bleiben erhalten. Der ursprüngliche Spielstand ist in Einstellungen als Altstand exportierbar; bei einem unlesbaren Stand unterbleibt das automatische Überschreiben.
