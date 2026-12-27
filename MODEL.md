# Modellbeschreibung (v1.0)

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

Zins, Schuldenquote, Steuerquote, Primärausgaben, Energiemix, Ressourcenprofile, Emissionen, Sektoranteile und Modellkoeffizienten sind illustrativ. Keine vollständig kalibrierten realen Daten. V1 bildet keine Wechselkurse, Unternehmen, detaillierte mikroökonomische Entscheidungen, politischen Akteure oder expliziten Finanzmärkte ab.

## Dynamik

Zeitschritt ein Quartal. Reales Jahres-BIP in konstanten 2023-US-Dollar wird mit annualisierter Wachstumsrate fortgeschrieben. Wachstumsziel hängt von Konvergenz, Startwachstum, Produktivität, Fiskalimpuls, Zinslücke, Handelsbilanz, Energiepreis, Klima und hoher Verschuldung ab. Der wirksame Zinssatz bewegt sich pro Quartal mit 28 % Anpassung zum beschlossenen Zinssatz; Wachstum passt mit 30 %, Inflation mit 27 % an Zielwerte an. Inflation hängt von Nachfrage, Leitzinsabweichung, Zöllen, Handelsfriktion und globalen Energie- und Nahrungsmittelpreisänderungen ab.

Bilateraler Handel: jährliches Importbudget eines Ziels = BIP × Offenheit × exp(−(Zoll+globale Friktion)/90) × begrenzter Nachfragefaktor. Das Budget wird proportional zu Gewichten aus Quadratwurzel des Lieferanten-BIP, Produktions-/Ressourcenprofil, inverser geografischer Entfernung und Wettbewerbsfähigkeit auf alle anderen Regionen verteilt. Summierte Exporte = summierte Importe, bis auf Rundungsfehler.

Staatsfinanzen: primärer Haushaltssaldo = Einnahmenquote − Primärausgabenquote − Investitionsförderung − Energiewendeaufwand. Zinskosten hängen von wirksamem Leitzins und Schuldenquote ab. Schuldenquote wird mit dem Modellbudget und nominalem Wachstum fortgeschrieben.

Globales Energiepreisziel folgt dem Verhältnis von fossiler Nachfrage zu Förderkapazität (Potenz 0,78) plus CO₂-Kosten. Nahrungsmittelpreisziel folgt Bevölkerung relativ zur Agrarproduktivität, reduziert um Klimaschäden. Beide Preise haben Anpassungsverzögerungen. Saubere Energie wächst in Abhängigkeit von Investitionsaufwand, CO₂-Preis und Energiepreis. Emissionen hängen vom realen BIP, dem fossilen Anteil und der Produktivität ab.

Die Erwärmung wird aus kumulierten zusätzlichen Emissionen approximiert: Start 1,45 °C, +0,00045 °C je Gt CO₂. Keine vollständige Klimadynamik (keine expliziten Senken, Aerosole oder Feedbacks). Daher nur als Lernmodell interpretieren.

Alle Modellwerte sind deterministisch. Bei gleichen Anfangsbedingungen und Entscheidungen erhält man denselben Verlauf. Die konkreten Formeln, Parameter und Grenzen stehen vollständig in model.js.

## Speicherung

IndexedDB mit LocalStorage-Fallback. Offline-Fortschritt für die zuletzt aktive Welt; standardmäßig 24 reale Stunden je Quartal, maximal 40 Quartale pro Abwesenheit. Inaktive Alternativen entwickeln sich nur gezielt. Bis zu 8 Zeitlinien, 481 Historienpunkte je Welt (Startwert erhalten). Exporte enthalten vollständige lokale Spielstände.
