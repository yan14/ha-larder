# Wochenplan

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/meal-plan.md)

Planen, was es wann gibt – Larder sagt, was fehlt und was rechtzeitig auftauen muss.

<!-- toc -->
- **[Planen](#planen)**: [Für einen Wochentag planen](#für-einen-wochentag-planen) · [Mahlzeiten, Einträge ohne Rezept, Kosten](#mahlzeiten-einträge-ohne-rezept-kosten) · [Auftau-Erinnerung](#auftau-erinnerung) · [Rechtzeitig anfangen](#rechtzeitig-anfangen)
- **[Wochenvorschlag](#wochenvorschlag)**
- **[Woche füllen nach Regeln](#woche-füllen-nach-regeln)**
- **[Saisonkalender](#saisonkalender)**
<!-- /toc -->

## Planen

Ein Gericht für einen Tag einplanen: **📅 Einplanen** an einer Rezeptidee oder einem Rezept aus dem Buch (auch für Nicht-Administratoren). Der Dialog fragt das Gericht, den Tag (vorbelegt: morgen) und die **Behälter**, die dafür gebraucht werden; Behälter, deren Inhalt im Rezept vorkommt, sind schon angehakt.

<p align="center"><img src="../images/dashboard-plan-de.png" width="250" alt="Wochenplan"></p>

- Die **Startseite** zeigt, was in den nächsten sieben Tagen geplant ist, die **Rezeptseite** alle Pläne (✕ nimmt einen heraus).
- Mit einem **Kalender für den Wochenplan** in den [Einstellungen](reference.md#einstellungen) wird jeder Plan zusätzlich ein ganztägiger Termin „🍽 Spaghetti Bolognese“; wird der Plan gelöscht, verschwindet auch der Termin.
- **✓ Gekocht** an einem Plan nimmt aus jedem seiner Behälter eine Portion (wenn er mehr als eine hat) oder leert ihn als gegessen und nimmt den Plan aus der Liste.
- **⚠ MHD im Blick** (seit 7.62): Beim Einplanen steht an jedem Eintrag, ob sein MHD vorbei ist oder bis zu dem Tag abläuft, und auch im Wochenplan. Gefrorenes bekommt kein Zeichen.
- **Fehlende Zutaten:** Der Dialog übernimmt auch die Zutaten des Rezepts. Was in keinem deiner Behälter steckt, steht am Plan; **🛒 n fehlen → Einkaufsliste** setzt es auf die [Einkaufsliste](shopping.md#einkaufsliste-einrichten) (was dort schon offen ist, kommt nicht doppelt).

### Für einen Wochentag planen

Beim Einplanen stehen über dem Datum **Heute · Morgen · Mi 9. · Do 10. …** zum Antippen; unter **📅 Woche** zeigt **Noch frei** die Tage der nächsten Woche ohne Gericht – ein Tipp plant dort etwas ein.

### Mahlzeiten, Einträge ohne Rezept, Kosten

- **Mahlzeiten:** Jeder Eintrag gehört zu einer Mahlzeit (Frühstück, Mittag, Abend – die Liste stellst du in den [Einstellungen](reference.md#einstellungen) unter *Mahlzeiten im Wochenplan* ein; ältere Einträge sind *Abend*). Der Wochenplan sortiert danach.
- **📝 Einträge ohne Rezept:** **＋ Eintrag** nimmt eine Notiz (*Reste*, *auswärts essen*) oder Produkte aus dem Vorrat (*Tiefkühlpizza*) auf; *Gekocht* nimmt die Produkte heraus wie Zutaten.
- **Für wie viele Personen:** beim Einplanen eines Rezepts mit Portionen; Zutaten, Kosten und Einkaufsliste rechnen damit.
- **Kosten:** an jedem Gericht *ca. 5,60 €*, oben **Diese Woche ca. 38 € · 2 ohne Preis** (die nächsten 7 Tage).
- **🛒 Einkaufsliste für die Woche:** sammelt die fehlenden Zutaten aller Gerichte der nächsten 7 Tage, lässt weg, was im Vorrat ist, fasst gleiche zusammen (*Sahne (300 ml)*, *Eier (3×)*) und setzt sie auf die Liste – nichts doppelt. Zusammengefasst wird nur dieselbe Zutat, ähnliche bleiben getrennt.
- **Ein Vorrat für alle Gerichte (seit 7.59):** Brauchen zwei geplante Gerichte dieselbe Sahne, zählt sie nur einmal, zuerst für das frühere Gericht. Beim anderen steht *⚠ Reicht nicht für alle Gerichte: 100 ml Sahne (auch für Lasagne, Mi)*, und die Einkaufsliste bekommt, was wirklich fehlt. Gerechnet wird mit g und ml, mit Stück bei bekannter Stückzahl und mit Packungen (*2 Dosen Tomaten*). Kennt Larder die Menge nicht, gilt eine Zutat wie bisher als da. Am Vorrat selbst ändert sich nichts.
- **→ Morgen** verschiebt ein Gericht um einen Tag (mit Kalendertermin), **📅 Anderer Tag** (seit 7.55, im Reiter *Woche*) auf jeden Tag der nächsten zwei Wochen.
- **🥗 Die Woche im Überblick** (seit 7.12) unter den Plänen: Energie und Eiweiß pro Portion der Gerichte der nächsten 7 Tage zusammen und im Schnitt, der Anteil Gemüse und Obst an den Zutaten und die Fleisch-, Fisch- und vegetarischen Tage. Die Nährwerte kommen von den Produkten im Vorrat (wie beim [Rezept](recipes.md#rezeptbuch)); fehlen sie bei einem Gericht, steht *unvollständig* dabei. Hinweise wie *4× Fleisch diese Woche*, *noch kein Fisch*, *wenig Gemüse* oder *Freitag ist Fischtag – geplant: Gulasch* (aus den [Regeln](#woche-füllen-nach-regeln)). Zur Orientierung, kein Ernährungs-Tracker. Per Sprache: *Wie viele Kalorien hat die Lasagne pro Portion?*
- **🍽 Was gibt's heute?** Der Blueprint schickt am Nachmittag (Standard 16:00) eine Push-Nachricht mit den heutigen Gerichten, was fehlt und was noch auftauen muss, mit **✓ Gekocht** und **→ Morgen** für das Abendessen. Dahinter steckt die Aktion `larder.get_meal_today`.

  [![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmeal_today.yaml)

**Anleitung zu geplanten Gerichten**: Ein Tipp auf den Namen eines geplanten Gerichts öffnet das Rezept – aus dem Buch direkt, sonst Zutaten und Schritte, wie sie die KI vorgeschlagen hat (auch aus dem Wochenvorschlag). Administratoren übernehmen es mit **📖 Ins Rezeptbuch**.

**🖨 Drucken** im Reiter *Woche* öffnet den Wochenplan als Tabelle zum Ausdrucken (A4 quer, auch schwarz-weiß gut lesbar): je Tag der nächsten 7 Tage eine Spalte, die Mahlzeiten als Zeilen, je Gericht die Personen und was noch auftauen muss; auf Wunsch darunter die Einkaufsliste der Woche. Die Seite öffnet sich im Browser – dort drucken oder als PDF sichern.

**Als To-do-Liste**: `todo.larder_meal_plan` zeigt den Plan in der Home-Assistant-App; abhaken = gekocht, siehe [Für Automationen](automations.md#für-automationen).

### Auftau-Erinnerung

Steht ein Behälter, den ein geplantes Gericht braucht, im **Gefrierschrank** (nach Name oder Label des Orts), erinnert Larder rechtzeitig daran, ihn in den Kühlschrank zu stellen, standardmäßig am Vortag (Einstellung **Auftauen: Tage vorher**, 0–3):

- auf der Startseite unter **🧊 Zum Auftauen in den Kühlschrank**, mit dem Knopf **✓ Aufgetaut**,
- in der [täglichen Zusammenfassung](notifications.md#tägliche-zusammenfassung) als erste Zeilen („🧊 Bolognese-Sauce (Behälter 4) für Spaghetti Bolognese, morgen“) und in der Sprachausgabe; die Push-Nachricht bekommt den Knopf **Aufgetaut**. Dafür wird die Zusammenfassung auch geschickt, wenn nichts abläuft.

**Aufgetaut** wirkt wie der Knopf **Aufgetaut** auf der Karte (kürzt das MHD) und stellt [variable Behälter](containers.md#dosen-befüllen) in den Kühlschrank, wenn es genau einen Kühlschrank-Ort gibt.

### Rechtzeitig anfangen

Seit 7.50 achtet Larder auf lange Wartezeiten in den Schritten: *über Nacht marinieren*, *den Teig 24 Stunden ruhen lassen*, *12 Stunden smoken* (ab vier Stunden, in allen vier Sprachen). Ein geplantes Gericht damit steht rechtzeitig vorher, meist am Vortag,

- auf der Startseite unter **⏳ Rechtzeitig anfangen**, mit dem Knopf **✓ Angefangen**,
- in der [täglichen Zusammenfassung](notifications.md#tägliche-zusammenfassung), mit dem Knopf **Angefangen** im Push. Damit sie dafür auch kommt, wenn nichts abläuft, den Blueprint einmal neu importieren.

**⏰ Fertig um …** (seit 7.55, im geöffneten Rezept unter **⋯ Mehr**) sagt auch ohne Einplanen, wann du anfangen musst.

**🕕 Essen um …** im Reiter *Woche* gilt für alle Gerichte einer Mahlzeit. Larder rechnet zurück und sagt für jedes, wann du anfangen musst, damit alles zusammen fertig ist (*15:00 · Braten*, *17:20 · Knödel*). Auch *Was gibt's heute?* nennt es.

- Es ist eine **Schätzung** aus der Gesamtzeit im Rezept. Ist sie kürzer als die Wartezeiten in den Schritten, zählt Larder beides zusammen; *über Nacht* zählt als 12 Stunden.
- Ohne Gesamtzeit im Rezept rechnet Larder keine Uhrzeit aus, ohne lange Wartezeit erinnert es nicht.
- Abschalten: **Einstellungen → Larder → Konfigurieren → Rezepte & Wochenplan → Rechtzeitig anfangen**.

## Wochenvorschlag

<p align="center"><img src="../images/dashboard-week-de.png" width="250" alt="Wochenvorschlag"></p>

**🪄 Woche vorschlagen** auf der Rezeptseite schlägt Gerichte für die nächsten Tage vor (Einstellung *Wochenplan-Vorschlag: Tage*, Standard 5), die zuerst die Behälter verbrauchen, die bald ablaufen. Tage, für die schon etwas geplant ist, werden übersprungen, schon eingeplante Behälter bleiben außen vor. Woher die Gerichte kommen, ist eine Einstellung wie bei der MHD-Schätzung: *nur Rezeptbuch*, *nur KI*, *Rezeptbuch, sonst KI* (Standard) oder *Rezeptbuch und KI zusammen*. Ein Rezept aus dem Buch passt, wenn eine seiner Zutatenzeilen den Inhalt eines Behälters nennt. Je Tag siehst du das Gericht und die Behälter, die es verbraucht; **↻ Anderes** tauscht das Gericht, **Entfernen** nimmt den Tag heraus, **Übernehmen** schreibt alles in den Wochenplan (mit Auftau-Erinnerung und fehlenden Zutaten wie gewohnt).

**Tiefkühl zuerst**: Eingefrorenes bleibt sicher, aber seine beste Qualität endet. Behälter im Gefrierschrank in den letzten Wochen ihrer besten Qualität (Einstellung *Tiefkühl vorziehen: Wochen vor Ende der besten Qualität*, Standard 6, 0 = aus) werden mit eingeplant – nach dem, was im Kühlschrank innerhalb einer Woche abläuft, vor lange Haltbarem – und mit 🧊 gezeigt. Eingefrorenes, das noch lange gut ist, wird nicht vorgeschlagen, damit nichts wahllos aufgetaut wird. Die Rezeptideen bekommen dieselben Behälter, markiert als *eingefroren, bald verwenden*. Übernimmst du einen Tag, kommt am Vortag die gewohnte Auftau-Erinnerung.

## Woche füllen nach Regeln

Seit 7.4 (Block 89) füllt **🧩 Woche füllen** (Rezepte → Wochenplan) die freien Tage der nächsten Woche **aus deinen eigenen Rezepten – ganz ohne KI**. Regeln je Wochentag: **🥕 vegetarisch**, **🌱 vegan**, **🐟 Fisch**, **🥩 Fleisch**, **⚡ schnell** (höchstens 30 Minuten) oder ein eigener **#Tag**. Fisch und Fleisch erkennt Larder an den Zutaten (*Rinderhack*, *Lachsfilet*; *Fleischtomaten* oder ein Schuss *Fischsauce* zählen nicht), ein Rezept ohne beides gilt als vegetarisch; die Häkchen bei *Ernährung* gelten auch. **Eigene Tags** (*Pasta*, *Kinder*, *Gäste*) gibst du einem Rezept beim Bearbeiten im Feld **Tags**. Dazu:

- **Zuerst aufbrauchen, was abläuft:** Rezepte, die bald Ablaufendes verbrauchen, kommen an einen Tag, an dem es noch gut ist.
- **Keine Wiederholung innerhalb von … Tagen** (Standard 14, 0 = aus) – auch Gerichte, die schon im Plan stehen oder kürzlich dran waren, zählen.
- **Saisonales bevorzugen** – Rezepte mit Zutaten aus dem [Saisonkalender](#saisonkalender).
- **Mahlzeit**, wenn du mehrere hast (Standard die letzte, meist Abendessen).

Tage mit Regel werden zuerst gefüllt (*Freitag Fisch* bekommt das Fischrezept, auch wenn es am Dienstag auch gepasst hätte). Die **Vorschau** zeigt je Tag das Gericht mit Auswahl (bis zu fünf Alternativen oder *frei lassen*), was es verbraucht und was davon Saison hat; Tage ohne passendes Rezept stehen mit Grund darunter. **n Tage übernehmen** plant sie ein. Die Regeln werden gespeichert.

## Saisonkalender

Seit 7.4 kennt Larder, wann Obst und Gemüse aus der Region (**Deutschland, Österreich, Schweiz**) Saison hat – frisch vom Feld oder aus dem Lager, angelehnt an die Saisonkalender der Verbraucherzentralen und des BZfE. **Mehr → 🌱 Saisonkalender** zeigt *Jetzt im Dezember: Grünkohl, Rosenkohl, …* und die ganze Liste; **Monate** ändert sie, **＋ Eigener Eintrag** fügt etwas hinzu (z. B. *Topinambur*), **Entfernen** nimmt etwas heraus, und alles lässt sich auf die Liste von Larder zurücksetzen. Was gerade Saison hat, steht in der **Einkaufsliste** mit *🌱 Saison*, im **Rezeptbuch** mit *🌱 Saison: Kürbis*, die **KI-Rezeptideen** bekommen die Liste als Vorschlag für frische Zutaten, und **Woche füllen** bevorzugt solche Rezepte. Verarbeitetes zählt nicht (*Apfelsaft*, *Tomatenmark*).
