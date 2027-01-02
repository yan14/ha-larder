# Alle Funktionen

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/features.md)

<!-- toc -->
- **[📥 Einräumen](#-einräumen)**
- **[⏰ Sehen, was bald abläuft](#-sehen-was-bald-abläuft)**
- **[🥫 Vorrat im Blick](#-vorrat-im-blick)**
- **[🛒 Einkaufen](#-einkaufen)**
- **[🍳 Kochen und planen](#-kochen-und-planen)**
- **[🧻 Haushalt, Batterien, Apotheke, Gutscheine](#-haushalt-batterien-apotheke-gutscheine)**
- **[🥡 Behälter, Beutel und Fächer](#-behälter-beutel-und-fächer)**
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

Mehr: [Einlagern](putting-away.md#einlagern-überall-dieselben-regeln)

## ⏰ Sehen, was bald abläuft

- **🔔 Bescheid sagen, wenn es knapp wird**: [Push für einzelne Produkte](notifications.md#ein-einzelnes-produkt)
- auf der Startseite (Kästen frei sortierbar) und in der täglichen Push
- Larder [schätzt das MHD](best-before.md#mhd-schätzung) aus einer Haltbarkeitstabelle (optional ✨), auch vom Foto ✨; eigene Haltbarkeit pro Produkt 🔑
- [das MHD ist kein Wegwerfdatum](best-before.md#das-mhd-ist-kein-wegwerfdatum): bei geschlossenen Dosen, Gläsern und Trockenem sagt Larder, worauf du achten solltest
- [Angebrochenes](stock.md#angebrochene-packungen): wie lange etwas nach dem Öffnen hält
- [sicher lagern](best-before.md#sicher-lagern-verbrauchsdatum-aufgetaut-nicht-wieder-einfrieren): Verbrauchsdatum für rohes Fleisch und Fisch, *aufgetaut – nicht wieder einfrieren*
- *Einfrieren statt wegwerfen* und mehr zum [Wegwerfen vermeiden](best-before.md#weniger-wegwerfen)
- [Rückrufwarnungen](stock.md#rückrufwarnungen)

## 🥫 Vorrat im Blick

- [Produkte](stock.md#bestand) über alle Orte zusammengezählt, mit Mindestbestand und *auffüllen bis*, *reicht noch …*, Preisen und Grundpreis
- Gruppen wie *Milch*
- [eigene Felder](stock.md#eigene-felder) wie *Bio* oder *Herkunft*, auch als Filter
- [Inventur](stocktake.md#inventur), auch im Wochenrhythmus, und Inhaltsliste zum Ausdrucken
- lange unberührte Packungen in der Datenpflege
- Produkte an Open Food Facts melden 🔑
- [Genuss / Hobby](areas.md#genuss--hobby): ein eigener, ausgeblendeter Ort für Wein, Tabak oder Spirituosen

## 🛒 Einkaufen

- eine [Liste](shopping.md#einkaufsliste-einrichten) nach den Abteilungen deines Ladens; Abhaken legt es gleich in den Vorrat
- *2 Butter* eintippen, 🛒 Schon im Wagen, und [immer in diesem Laden kaufen](shopping.md#einkaufsmodus)
- [abhaken ohne Netz](shopping.md#ohne-verbindung): wird nachgeholt, sobald die Verbindung wieder da ist
- mehrere Zeilen auf einmal einfügen, Vorlagen wie *Grillen*, [wiederkehrende Einkäufe](shopping.md#wiederkehrende-einkäufe)
- Preise je Laden und [Angebote](shopping.md#angebote) aus Prospekt-Integrationen
- Erinnerung, sobald du im Laden bist; [gemeinsam einkaufen](shopping.md#gemeinsam-einkaufen)
- [Online-Bestellung](shopping.md#online-bestellung) vorbereiten, [Notvorrat](stock.md#notvorrat) prüfen
- **🧳 [Urlaub](stock.md#urlaub)**: was vorher weg muss, Ruhe währenddessen, Einkauf für die ersten Tage

## 🍳 Kochen und planen

- [Rezeptbuch](recipes.md#rezeptbuch) mit *Passt zum Vorrat* und Ersatz aus dem Vorrat
- [Rezepte bis 30 Minuten](recipes.md#rezeptbuch), und was eine fehlende Zutat ersetzt
- [Küchengeräte](recipes.md#gekocht-küchengeräte-und-mengen) vom Backofen bis zum Smoker, dazu Töpfe und Formen: Larder zeigt, was ein Rezept braucht
- [Kerntemperatur mit Thermometer, Backform umrechnen, eigener Ersatz](recipes.md#kerntemperatur-backform-und-eigene-fassungen)
- [Rezept als QR-Code oder Link teilen](recipes.md#suchen-text-teilen-und-drucken), auch für Leute ohne Larder; [alle Rezepte exportieren](recipes.md#mealie-und-rezepte-aus-anderen-apps) 🔑
- Rezepte aus Foto ✨, PDF ✨ oder Link, Ideen aus Resten ✨
- [Kochmodus](recipes.md#kochmodus) Schritt für Schritt mit Timern, auch per Sprache, und [Küchen-Ansicht](recipes.md#küchen-ansicht) fürs Wandtablet
- [Zutaten zur Wahl](recipes.md#rezeptbuch) wie *Schinken | Käse | Salami*
- Portionen umrechnen, Nährwerte pro Portion, Ernährung und Allergene
- [Wochenplan](meal-plan.md#wochenplan) mit Einkaufsliste, Kosten, Auftau-Erinnerung und [wann du anfangen musst](meal-plan.md#rechtzeitig-anfangen)
- *Gekocht* nimmt die Zutaten aus dem Vorrat, Reste kommen in einen Behälter

## 🧻 Haushalt, Batterien, Apotheke, Gutscheine

- [Haushaltsartikel](household.md#haushaltsartikel) wie Klopapier in Stück und Packungen
- [Wechsel](household.md#wechsel): Wasserfilter, Entkalken, Rauchmelder – nach Kalender, Code-Scan oder Sensor
- [Batterien](household.md#batterien--akkus) der Geräte in Home Assistant, Akkus mit Lade-Erinnerung
- Medikamente und Gutscheine mit Ablaufdatum
- [Haustiere](gut-zu-wissen.md#unsere-tiere): Unverträglichkeiten beim Futter, wie lange es reicht und was es kostet
- [Geräte und Garantien](appliances.md) mit Beleg, Anleitung, Wartung und Erinnerung vor dem Ende; Kassenbon und Typenschild liest die KI; [mit Home Assistant verknüpfbar](appliances.md#mit-home-assistant-verknüpfen); [Reklamationen und Kontakte](appliances.md#wenn-etwas-kaputtgeht)
- [verleihen](containers.md#verleihen): welcher Behälter oder welches Gerät bei wem ist, mit Erinnerung
- [mehrere Personen](gut-zu-wissen.md#mehrere-personen): wer etwas eingelagert hat, und Erinnerungen nur an die Person, die es betrifft

<a id="-dosen-beutel-und-fächer"></a>

## 🥡 Behälter, Beutel und Fächer

- [wiederverwendbare Behälter und Beutel](stock.md#beutel-und-packungen), auch Vakuumbeutel vom Metzger
- [neue Behälter und Beutel mit einem Scan](containers.md#neue-dose-in-einem-schritt) anlegen, befüllen und verbinden
- [eigene QR-Codes](scanning.md#eigene-qr-codes) und Etiketten, auf Wunsch [gleich nach dem Einlagern gedruckt](scanning.md#etikett-gleich-mitdrucken), [NFC-Tags](scanning.md#nfc-tags), die originalen Zwilling-Codes
- Fach-Tags für Schubladen
- alles [mit einem Scan](scanning.md#scannen-in-der-app) wiederfinden

## 🗣 Per Sprache

- *Haben wir noch Milch?*, *Wo ist der Ketchup?*, *Was läuft bald ab?*
- *Ich habe den Joghurt gegessen*, *Butter auf die Einkaufsliste*
- mit Assist (Deutsch, Englisch, Französisch, Niederländisch), mit jedem KI-Assistenten ohne Einrichtung und mit festen Fragen auf Alexa
- Buchungen stehen im Journal und lassen sich rückgängig machen

Mehr: [Larder per Sprache](voice.md#larder-per-sprache)

## 🔔 Benachrichtigungen und Automationen

- **⏰ [Tägliche Erinnerung ohne Blueprint](notifications.md#ohne-blueprint)**: Handy und Uhrzeit wählen, fertig
- [Blueprints](notifications.md#benachrichtigungen-welcher-blueprint-wofür) für tägliche Zusammenfassung, Meldungen, Rückblicke, was bald endet, Morgenansage, Kühlschranktür und mehr
- Feste Links für Widget, Kurzbefehl und NFC-Tag (Tag am Kühlschrank → Einräumen)
- [Zu warm oder Stromausfall](notifications.md#zu-warm-und-stromausfall): was bleiben kann, was heute weg muss und was in den Müll gehört
- eigener Kalender, Sensoren und Karten
- Aktionen [für eigene Automationen](automations.md#für-automationen)

## 📊 Überblick und Daten

- [Statistik](dashboard.md#statistik) mit Ziel für den Wegwerf-Anteil, Rettungsquote und Serie *🔥 nichts weggeworfen*
- [Preise vergleichen](stock.md#preise-vergleichen): Kurve, billiger oder teurer als früher, kleinere Packungen, *Guter Preis?*
- [Journal](dashboard.md#journal) aller Buchungen mit *Rückgängig*
- Datenpflege, Export und [Import aus Grocy](dashboard.md#aus-grocy-übernehmen) 🔑
- [Diagnose](dashboard.md#diagnose) 🔑: wie schnell Larder startet und antwortet

## Sprachen

Deutsch, Englisch, [Französisch und Niederländisch](gut-zu-wissen.md#sprachen). Französisch und Niederländisch sind ohne Muttersprachler übersetzt – Korrekturen sind willkommen.

## Warum dieses Projekt?

Alles begann mit dem Kauf der Zwilling Fresh & Save Family Box. Dabei fiel mir der QR-Code auf den Deckeln auf, der jede Box mit dem Verwaltungssystem in der Zwilling-App verknüpft. Dann musste ich feststellen, dass die App und ihre Funktionen zum 31.12.2026 eingestellt werden.

Ein Ersatz musste her, und da ich Home Assistant ohnehin im Einsatz habe, lag es nahe, dort eine Integration zu bauen.

Dann kam eine zweite Idee: Auch gewöhnliche Boxen sollten einen QR-Code bekommen. Den muss man aber umständlich ausdrucken, und weil ich noch einige NFC-Aufkleber herumliegen hatte, war die Idee der NFC-Tag-Integration geboren.
