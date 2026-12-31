# Inventur

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/stocktake.md)

Zählen, was wirklich da ist, Bereich für Bereich. Gebucht wird erst am Ende.

<!-- toc -->
- **[So zählst du](#so-zählst-du)**
- **[Abschließen](#abschließen)**
- **[Pause und zu zweit](#pause-und-zu-zweit)**
- **[Alle Fächer](#alle-fächer)**
- **[Inventur im Rhythmus](#inventur-im-rhythmus)**
- **[Inhaltsliste drucken](#inhaltsliste-drucken)**
<!-- /toc -->

## So zählst du

**Mehr → 📋 Inventur** (für alle im Haushalt) geht einen Bereich oder ein Fach darin durch, **📋 Inventur starten** oben in der [Fach-Ansicht](scanning.md#fächer) genau dieses Fach – am Ende landest du wieder dort. Beide zeigen seit 7.25 dieselbe Zeile, ein Fach lässt sich also auch ohne Inventur in Ordnung bringen:

- **− Zahl ＋** – so viel ist wirklich da; bei Dosen, Packungen in Gramm und angebrochenen Packungen die Restmenge in g oder ml. Gebucht wird erst, wenn du sagst, was war.
- **Weniger da?** **Verbraucht**, **🗑 Weggeworfen** oder **✗ War nie da** (falsch gezählt). Nur die ersten beiden zählen als Verbrauch und in der Statistik. Mit **Was fehlt, ist …** legst du das für die ganze Inventur fest.
- **Mehr da?** **✓ Gefunden**, oder **📅 Anderes MHD / Preis**: Dann wird daraus eine eigene Packung. Beides zählt als eingeräumt, aber nicht als frisch gekauft, die gelernte Haltbarkeit bleibt also richtig.
- **✓** (nur Inventur) – stimmt. Ein Tipp auf *✓ stimmt* nimmt den Haken wieder weg.
- **Das MHD** steht in der Zeile, Abgelaufenes ist markiert; antippen ändert es, auch per **📷**.
- **⋯** – alles Weitere: **➖ Menge entnehmen**, **↔ Woanders**, **⚖ Gewicht**, **Öffnen**, **🗑 Weg**.

Über der Liste:

- **📷 Scannen** (Home Assistant App) zählt: dreimal scannen sind drei Stück, die Zeile zeigt *2 von 3 gezählt*, und **Nur 2 da** übernimmt das. Der Scanner bleibt offen; was eine Antwort braucht, fragt Larder danach: Liegt das Produkt laut Larder woanders, kannst du es **hierher umbuchen** oder **zusätzlich eintragen**, Unbekanntes legst du gleich an. QR-Codes und NFC-Tags haken ab.
- **☑ Auswählen** lagert mehrere Einträge auf einmal um, von jedem auch nur einen Teil. Seit 7.56 lagern alle im Haushalt auch Dosen um.
- **＋ Fehlt hier** trägt ein, was da ist, aber nicht in Larder steht: ein bekanntes Produkt (Marke, Größe, Strichcode und Preis kommen mit) oder ein neues.

Jede Buchung lässt sich in der Meldung mit **↩ Rückgängig** zurücknehmen. **🏷 Fach-Tag** gibt dem Fach einen eigenen [NFC-Tag oder ein QR-Etikett](scanning.md#fächer): Später scannen öffnet das Fach, um etwas zu entnehmen oder die Inventur zu starten.

## Abschließen

- **Fertig** fragt zuerst nach allem, was nicht geprüft wurde – für alle auf einmal oder einzeln: *ist doch da*, *verbraucht*, *weggeworfen*, *war nie da*, *liegt woanders* oder *offen lassen*. Nur halb Gezähltes (*2 von 3 da*) wird mit dieser Zahl gebucht.
- Dann kommt die **Zusammenfassung**: jede Abweichung mit *erwartet → gezählt*, wer sie gebucht hat und dem Wert, wenn der Preis bekannt ist.
- **↩ Ganze Inventur rückgängig** nimmt alle Buchungen zurück. Was inzwischen anders ist, bleibt und wird genannt; geänderte MHDs bleiben. Das geht auch später unter **Letzte Inventuren** (die letzten fünf, 30 Tage lang), für alle, die mitgezählt haben, und für Administratoren.

## Pause und zu zweit

Home Assistant merkt sich die offene Inventur: **⏸ Pause** oder einfach die Seite verlassen und später weitermachen, auch auf einem anderen Gerät. Öffnen zwei Personen dasselbe Fach, zählen sie gemeinsam; jede sieht sofort, was die andere abgehakt hat (*✓ stimmt · Anna*). Solange eine Inventur offen ist, erinnert die Startseite daran. Unberührt verschwindet sie nach 30 Tagen.

## Alle Fächer

Alle Fächer stehen unter **Mehr → 📋 Inventur** mit der Zahl der Einträge und dem Tag der letzten Prüfung, **fällige** zuerst (nie oder seit vier Wochen nicht geprüft). Antippen startet die Inventur. Genuss-Fächer sehen dort nur die, die sie sehen dürfen; als *Inventur der Woche* werden sie nie vorgeschlagen.

<p align="center"><img src="../images/dashboard-stocktake-de.png" width="250" alt="Inventur"></p>

## Inventur im Rhythmus

**Fertig** merkt sich pro Fach, wann es geprüft wurde. Jede Woche ist ein Fach dran: das, das am längsten nicht geprüft wurde (nie geprüfte zuerst; in den letzten vier Wochen geprüfte nie). Die Startseite zeigt *📋 Inventur der Woche: Gefriertruhe · Schublade 2 (vor 42 Tagen geprüft)* – antippen startet genau diese Inventur, **Diese Woche nicht** blendet die Zeile bis Montag aus. Samstags um 10 Uhr kommt das Ereignis `larder_stocktake_due`; der Blueprint **Larder – stocktake of the week** macht daraus eine Push, deren Knopf die Inventur des Fachs öffnet. `larder.get_stocktake_due` liefert das fällige Fach für eigene Automationen.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fstocktake_due.yaml)

## Inhaltsliste drucken

**📄 Liste drucken** im Fach-Dialog oder **Mehr → 📄 Inhaltsliste drucken** (ein Fach, ein ganzer Bereich oder alles) öffnet eine A4-Seite mit Inhalt, Menge und MHD, je Fach eine Tabelle mit ein paar leeren Zeilen und einer ✓-Spalte. Ausgedruckt an der Gefriertruhe trägt man Neues bis zum nächsten Druck von Hand ein. **🖨 Drucken** im Browser druckt oder speichert als PDF.
