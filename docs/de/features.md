# Alle Funktionen

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/features.md)

<!-- toc -->
- **[📥 Einräumen](#-einräumen)**
- **[⏰ Sehen, was bald abläuft](#-sehen-was-bald-abläuft)**
- **[🥫 Vorrat im Blick](#-vorrat-im-blick)**
- **[🛒 Einkaufen](#-einkaufen)**
- **[🍳 Kochen und planen](#-kochen-und-planen)**
- **[🧻 Haushalt, Batterien, Apotheke, Gutscheine](#-haushalt-batterien-apotheke-gutscheine)**
- **[🥡 Dosen, Beutel und Fächer](#-dosen-beutel-und-fächer)**
- **[🗣 Per Sprache](#-per-sprache)**
- **[🔔 Benachrichtigungen und Automationen](#-benachrichtigungen-und-automationen)**
- **[📊 Überblick und Daten](#-überblick-und-daten)**
- **[Sprachen](#sprachen)**
- **[Warum dieses Projekt?](#warum-dieses-projekt)**
<!-- /toc -->

✨ braucht eine [KI in Home Assistant](best-before.md#ki-optional); ohne KI sind diese Knöpfe ausgeblendet. Nicht-Administratoren sehen sie, wenn [*KI für alle im Haushalt*](best-before.md#wer-die-ki-nutzen-darf) eingeschaltet ist.
🔑 nur für Administratoren, für andere ausgeblendet.

Was du nicht brauchst, kannst du [ausblenden](gut-zu-wissen.md#funktionen-ausblenden).

## 📥 Einräumen

- per Strichcode, Kassenbon ✨, PDF-Rechnung ✨, Foto vom Einkauf ✨ oder von Hand
- jedes Produkt kommt an seinen üblichen Platz, Preis und MHD gleich dazu
- die Einkaufsliste wird dabei abgehakt
- eigene [Barcode-Liste](scanning.md#barcode-liste) 🔑: erkennt Produkte auch ohne Internet und merkt sich Größe, Leergewicht und Platz

Mehr: [Einlagern](gut-zu-wissen.md#einlagern-überall-dieselben-regeln)

## ⏰ Sehen, was bald abläuft

- auf der Startseite und in der täglichen Push
- Larder [schätzt das MHD](best-before.md#mhd-schätzung) aus einer Haltbarkeitstabelle (optional ✨), auch vom Foto ✨; eigene Haltbarkeit pro Produkt 🔑
- [das MHD ist kein Wegwerfdatum](best-before.md#das-mhd-ist-kein-wegwerfdatum): bei geschlossenen Dosen, Gläsern und Trockenem sagt Larder, worauf du achten solltest
- [Angebrochenes](containers.md#angebrochene-packungen): wie lange etwas nach dem Öffnen hält
- [sicher lagern](gut-zu-wissen.md#sicher-lagern-verbrauchsdatum-aufgetaut-nicht-wieder-einfrieren): Verbrauchsdatum für rohes Fleisch und Fisch, *aufgetaut – nicht wieder einfrieren*
- *Einfrieren statt wegwerfen* und mehr zum [Wegwerfen vermeiden](gut-zu-wissen.md#weniger-wegwerfen)
- [Rückrufwarnungen](containers.md#rückrufwarnungen)

## 🥫 Vorrat im Blick

- [Bestand](containers.md#bestand) über alle Orte zusammengezählt, mit Mindestbestand, *reicht noch …*, Preisen und Grundpreis
- Gruppen wie *Milch*
- [Inventur](containers.md#inventur), auch im Wochenrhythmus, und Inhaltsliste zum Ausdrucken
- lange unberührte Packungen in der Datenpflege
- Produkte an Open Food Facts melden 🔑
- [Genuss / Hobby](containers.md#genuss--hobby): ein eigener, ausgeblendeter Bereich für Wein, Tabak oder Spirituosen

## 🛒 Einkaufen

- eine [Liste](kitchen.md#einkaufsliste) nach den Abteilungen deines Ladens; Abhaken legt es gleich in den Vorrat
- [abhaken ohne Netz](kitchen.md#ohne-verbindung): wird nachgeholt, sobald die Verbindung wieder da ist
- mehrere Zeilen auf einmal einfügen, Vorlagen wie *Grillen*, [wiederkehrende Einkäufe](kitchen.md#wiederkehrende-einkäufe)
- Preise je Laden und [Angebote](kitchen.md#angebote) aus Prospekt-Integrationen
- Erinnerung, sobald du im Laden bist; [gemeinsam einkaufen](kitchen.md#gemeinsam-einkaufen)
- [Online-Bestellung](kitchen.md#online-bestellung) vorbereiten, [Notvorrat](kitchen.md#notvorrat) prüfen

## 🍳 Kochen und planen

- [Rezeptbuch](kitchen.md#rezeptbuch) mit *Passt zum Vorrat* und Ersatz aus dem Vorrat
- Rezepte aus Foto ✨, PDF ✨ oder Link, Ideen aus Resten ✨
- [Kochmodus](kitchen.md#kochmodus) Schritt für Schritt mit Timern, auch per Sprache, und [Küchen-Ansicht](kitchen.md#küchen-ansicht) fürs Wandtablet
- Portionen umrechnen, Nährwerte pro Portion, Ernährung und Allergene
- [Wochenplan](kitchen.md#wochenplan) mit Einkaufsliste, Kosten und Auftau-Erinnerung
- *Gekocht* nimmt die Zutaten aus dem Vorrat, Reste kommen in eine Dose

## 🧻 Haushalt, Batterien, Apotheke, Gutscheine

- [Haushaltsartikel](containers.md#haushaltsartikel) wie Klopapier in Stück und Packungen
- [Wechsel](containers.md#wechsel): Wasserfilter, Entkalken, Rauchmelder – nach Kalender, Code-Scan oder Sensor
- [Batterien](containers.md#batterien--akkus) der Geräte in Home Assistant, Akkus mit Lade-Erinnerung
- Medikamente und Gutscheine mit Ablaufdatum
- [Geräte und Garantien](appliances.md) mit Beleg, Anleitung und Erinnerung vor dem Ende

## 🥡 Dosen, Beutel und Fächer

- [wiederverwendbare Dosen und Beutel](containers.md#beutel-und-packungen), auch Vakuumbeutel vom Metzger
- [eigene QR-Codes](scanning.md#eigene-qr-codes) und Etiketten, [NFC-Tags](scanning.md#nfc-tags), die originalen Zwilling-Codes
- Fach-Tags für Schubladen
- alles [mit einem Scan](scanning.md#scannen-in-der-app) wiederfinden

## 🗣 Per Sprache

- *Haben wir noch Milch?*, *Wo ist der Ketchup?*, *Was läuft bald ab?*
- *Ich habe den Joghurt gegessen*, *Butter auf die Einkaufsliste*
- mit Assist (Deutsch, Englisch, Französisch, Niederländisch), mit jedem KI-Assistenten ohne Einrichtung und mit festen Fragen auf Alexa
- Buchungen stehen im Journal und lassen sich rückgängig machen

Mehr: [Larder per Sprache](gut-zu-wissen.md#larder-per-sprache)

## 🔔 Benachrichtigungen und Automationen

- [Blueprints](gut-zu-wissen.md#benachrichtigungen-welcher-blueprint-wofür) für tägliche Zusammenfassung, Wochen- und Monatsbericht, Medikamente, Kühlschranktür und mehr
- Schnellzugriff für Widgets und NFC-Tags (Tag am Kühlschrank → Einräumen)
- Warnung, wenn Kühl- oder Gefrierschrank zu warm ist
- eigener Kalender, Sensoren und Karten
- Aktionen [für eigene Automationen](gut-zu-wissen.md#für-automationen)

## 📊 Überblick und Daten

- [Statistik](dashboard.md#statistik) mit Ziel für den Wegwerf-Anteil, Rettungsquote und Serie *🔥 nichts weggeworfen*
- [Journal](dashboard.md#journal) aller Buchungen mit *Rückgängig*
- Datenpflege, Export und [Import aus Grocy](dashboard.md#aus-grocy-übernehmen) 🔑
- [Diagnose](dashboard.md#diagnose) 🔑: wie schnell Larder startet und antwortet

## Sprachen

Deutsch, Englisch, [Französisch und Niederländisch](gut-zu-wissen.md#sprachen). Französisch und Niederländisch sind ohne Muttersprachler übersetzt – Korrekturen sind willkommen.

## Warum dieses Projekt?

Alles begann mit dem Kauf der Zwilling Fresh & Save Family Box. Dabei fiel mir der QR-Code auf den Deckeln auf, der jede Box mit dem Verwaltungssystem in der Zwilling-App verknüpft. Dann musste ich feststellen, dass die App und ihre Funktionen zum 31.12.2026 eingestellt werden.

Ein Ersatz musste her, und da ich Home Assistant ohnehin im Einsatz habe, lag es nahe, dort eine Integration zu bauen.

Dann kam eine zweite Idee: Auch gewöhnliche Boxen sollten einen QR-Code bekommen. Den muss man aber umständlich ausdrucken, und weil ich noch einige NFC-Aufkleber herumliegen hatte, war die Idee der NFC-Tag-Integration geboren.
