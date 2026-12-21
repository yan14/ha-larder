# Home Assistant Larder

<img src="assets/icon.svg" width="96" align="right" alt="Icon">

🇩🇪 Deutsch · [🇬🇧 English](README.md)

**Larder weiß, was in Kühlschrank, Gefrierschrank, Vorratsschrank und Haushalt liegt.** Es erinnert dich, bevor etwas abläuft, hält die Einkaufsliste aktuell und hilft, weniger wegzuwerfen. Eingeräumt wird per Strichcode, Kassenbon, Foto oder von Hand – **Spezialdosen brauchst du nicht**. Wer wiederverwendbare Dosen hat (z. B. Zwilling Fresh & Save), gibt ihnen einen QR-Code oder NFC-Tag und findet jede mit einem Scan wieder.

Eine Integration für Home Assistant, mit eigenem Dashboard in der Seitenleiste – gemacht fürs Handy. Früher *Zwilling Food Storage*.

<p align="center">
<img src="docs/images/dashboard-start-de.png" width="250" alt="Startseite (Demo-Daten)">
<img src="docs/images/dashboard-containers-de.png" width="250" alt="Vorrat als Kacheln">
<img src="docs/images/dashboard-cards-de.png" width="250" alt="Karten mit allen Details">
</p>

### Online ausprobieren

<img src="docs/images/demo-qr.png" width="110" align="right" alt="QR-Code zur Online-Demo">

Noch unentschlossen? **[Larder online ausprobieren](https://yan14.github.io/ha-larder/?lang=de)** (oder **[mit kurzer Tour](https://yan14.github.io/ha-larder/?lang=de&tour=1)** in fünf Schritten) – ohne Installation und ohne Home Assistant, im Browser oder per QR-Code am Handy. Die Demo ist das echte Dashboard mit Beispieldaten: alle Seiten, Dialoge und Einträge unter *Mehr* lassen sich öffnen, oben stellst du Sprache (Deutsch, Englisch, Französisch, Niederländisch) und Design (hell, dunkel und drei bekannte Themes) um. Gespeichert wird nichts; **↺ Zurücksetzen** fängt neu an. Was nur in Home Assistant geht (Dateien herunterladen, Einstellungen, Scanner, KI), sagt dir ein Hinweis.

## Installation

Larder ist im Standardkatalog von HACS, das seit Home Assistant 2026.11 als **Marketplace** fest eingebaut ist.

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=yan14&repository=ha-larder&category=integration)

1. **Einstellungen → Marketplace**, nach **Larder** suchen und herunterladen (oder den Knopf oben nutzen).
2. Home Assistant neu starten, falls es danach fragt.
3. Einrichten unter **Einstellungen → Geräte & Dienste → Integration hinzufügen → Larder** (siehe unten).

<details>
<summary>Home Assistant vor 2026.11 (klassisches HACS)</summary>

1. **HACS** öffnen, nach **Larder** suchen und herunterladen.
2. Home Assistant neu starten.

</details>

<details>
<summary>Notlösung: als benutzerdefiniertes Repository hinzufügen</summary>

Nur nötig, wenn Larder in der Suche noch nicht auftaucht (etwa kurz nach der Aufnahme in den Katalog).

1. **Einstellungen → Marketplace** → **Über Link hinzufügen** (klassisches HACS: Drei-Punkte-Menü → **Benutzerdefinierte Repositories**)
2. URL: `https://github.com/yan14/ha-larder`, Kategorie **Integration**
3. „Larder“ herunterladen (für ein eigenes Repository braucht es eine GitHub-Verbindung; Home Assistant zeigt dafür einen Code, den du bei GitHub eingibst).

</details>

> **Du kommst vom alten „Zwilling Food Storage“ (bis 0.10)?** Larder ist eine neue Integration (Domain `larder`). Entferne die alte Integration, füge Larder hinzu und lege deine Dosen neu an.

## Erste Schritte

1. **Integration hinzufügen** (siehe oben). Das Dashboard **Larder** steht sofort in der Seitenleiste; seine Startseite führt mit **🚀 Los geht's** durch die nächsten Schritte.
2. **Bereiche prüfen.** Larder nimmt deine Bereiche aus Home Assistant (Küche, Keller, Bad …) und erkennt Kühlschrank, Gefrierschrank und Vorrat am Namen – davon hängt die Haltbarkeit ab. Unter **Mehr → 📍 Bereiche bearbeiten** (oder **Bereiche** in *Los geht's*) siehst und änderst du die Lagerart und markierst Bereiche für Haushalt oder Apotheke ([Bereiche](docs/de/containers.md#bereiche-und-labels)).
3. **Den Einkauf einräumen:** **📥 Einkauf einräumen** → Strichcode scannen (Home Assistant App), Kassenbon oder Foto. Bekannte Produkte kommen an ihren üblichen Platz, das MHD wird vorgeschlagen ([so geht's](docs/de/gut-zu-wissen.md#einlagern-überall-dieselben-regeln)).
4. **Eine Erinnerung aufs Handy:** im Dashboard **Mehr → 🔔 Benachrichtigungen** (oder Schritt 4 in *Los geht's*) – dort steht der Name deines Handys zum Eintragen, eine Testnachricht und der Import mit einem Tipp. Oder direkt den Blueprint der täglichen Zusammenfassung importieren – dann kommt jeden Tag eine Push mit dem, was bald abläuft, mit Knöpfen wie *Verbraucht* oder *Einfrieren*.

   [![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fexpiry_notification.yaml)
5. **Später, wenn du magst:** wiederverwendbare Dosen mit [QR-Code](docs/de/scanning.md#eigene-qr-codes) oder [NFC-Tag](docs/de/scanning.md#nfc-tags), [Fächer](docs/de/scanning.md#fächer) für Schubladen und Boxen, [weitere Benachrichtigungen](docs/de/gut-zu-wissen.md#benachrichtigungen-welcher-blueprint-wofür), [welche Codes Larder versteht](docs/de/gut-zu-wissen.md#scannen-welche-codes-larder-versteht) (auch der Code auf einem Akku), die [Einstellungen](docs/de/reference.md#einstellungen) und ungenutzte [Funktionen ausblenden](docs/de/gut-zu-wissen.md#funktionen-ausblenden).

Fragen wie *wo ist was?* oder *was passiert beim Entnehmen?* beantwortet [Gut zu wissen](docs/de/gut-zu-wissen.md).

## Was Larder kann

- 🗣 **Per Sprache** (seit 7.0) – *Haben wir noch Milch?*, *Wo ist der Ketchup?*, *Was läuft bald ab?*, *Ich habe den Joghurt gegessen*, *Butter auf die Einkaufsliste* – mit Assist (Deutsch, Englisch, Französisch, Niederländisch), jedem KI-Assistenten ohne Einrichtung und feste Fragen auf Alexa; Buchungen stehen im Journal und lassen sich rückgängig machen. [Per Sprache](docs/de/gut-zu-wissen.md#larder-per-sprache)
- 📥 **Einräumen** – per Strichcode, Kassenbon ✨ oder PDF-Rechnung, Foto vom Einkauf ✨ oder von Hand; jedes Produkt kommt an seinen Platz, Preis und MHD gleich dazu, die Einkaufsliste wird abgehakt. [Mehr](docs/de/gut-zu-wissen.md#einlagern-überall-dieselben-regeln)
- ⏰ **Sehen, was bald abläuft** – auf der Startseite und in der täglichen Push; das MHD schätzt Larder aus einer Haltbarkeitstabelle (optional ✨), wie lange etwas nach dem Öffnen hält (🔓 Angebrochenes), eigene Haltbarkeit pro Produkt 🔑, MHD vom Foto ✨, Verbrauchsdatum für rohes Fleisch und Fisch, aufgetaut – nicht wieder einfrieren, *Einfrieren statt wegwerfen*, Rückrufwarnungen. [MHD-Schätzung](docs/de/best-before.md#mhd-schätzung) · [Weniger wegwerfen](docs/de/gut-zu-wissen.md#weniger-wegwerfen) · [Angebrochenes](docs/de/containers.md#angebrochene-packungen) · [Sicher lagern](docs/de/gut-zu-wissen.md#sicher-lagern-verbrauchsdatum-aufgetaut-nicht-wieder-einfrieren) · [Rückrufe](docs/de/containers.md#rückrufwarnungen)
- 🥫 **Vorrat im Blick** – alles zusammengezählt über alle Orte, Mindestbestand, *reicht noch …*, Preise und Grundpreis, Gruppen wie *Milch*, Inventur (auch im Wochenrhythmus), Inhaltsliste zum Ausdrucken, lange unberührte Packungen in der Datenpflege, Produkte an Open Food Facts melden 🔑, ein eigener, ausgeblendeter Bereich **Genuss / Hobby** für Wein, Tabak oder Spirituosen. [Bestand](docs/de/containers.md#bestand) · [Genuss / Hobby](docs/de/containers.md#genuss--hobby) · [Inventur](docs/de/containers.md#inventur)
- 🛒 **Einkaufen** – eine Liste nach den Abteilungen deines Ladens, Abhaken legt es gleich in den Vorrat, mehrere Zeilen auf einmal einfügen, Preise je Laden, Erinnerung, sobald du im Laden bist, wiederkehrende Einkäufe (jede Woche Milch), Vorlagen wie *Grillen*, gemeinsam einkaufen, Online-Bestellung vorbereiten, Notvorrat-Check, Angebote aus Prospekt-Integrationen für das, was ihr braucht. [Einkaufen](docs/de/kitchen.md#einkaufsliste) · [Angebote](docs/de/kitchen.md#angebote) · [Gemeinsam einkaufen](docs/de/kitchen.md#gemeinsam-einkaufen) · [Wiederkehrend](docs/de/kitchen.md#wiederkehrende-einkäufe)
- 🍳 **Kochen und planen** – Kochmodus Schritt für Schritt mit Timern (auch per Sprache) und Küchen-Ansicht fürs Wandtablet, Rezeptbuch mit *Passt zum Vorrat* und Ersatz aus dem Vorrat, Rezepte aus Foto ✨, PDF ✨ oder Link, Ideen aus Resten ✨, Portionen umrechnen, Nährwerte pro Portion, Ernährung und Allergene, Wochenplan mit Einkaufsliste, Kosten und Auftau-Erinnerung, Reste in eine Dose; *Gekocht* nimmt die Zutaten aus dem Vorrat. [Rezepte](docs/de/kitchen.md#rezepte) · [Wochenplan](docs/de/kitchen.md#wochenplan)
- 🧻 **Haushalt, Batterien, Apotheke, Gutscheine** – Klopapier & Co. in Stück und Packungen, Wechsel (Wasserfilter, Entkalken, Rauchmelder – nach Kalender, Code-Scan oder Sensor), Batterien der Geräte in Home Assistant, Akkus mit Lade-Erinnerung, Medikamente und Gutscheine mit Ablaufdatum. [Haushalt](docs/de/containers.md#haushaltsartikel) · [Batterien & Akkus](docs/de/containers.md#batterien--akkus) · [Wechsel](docs/de/containers.md#wechsel)
- 🥡 **Dosen, Beutel und Fächer (optional)** – eigene QR-Codes und Etiketten, NFC-Tags, die originalen Zwilling-Codes, Vakuumbeutel vom Metzger, Fach-Tags für Schubladen. [Dosen und Beutel](docs/de/containers.md#beutel-und-packungen) · [Scannen](docs/de/scanning.md#scannen-in-der-app)
- 🔔 **Benachrichtigungen und Automationen** – Blueprints für tägliche Zusammenfassung, Wochen- und Monatsbericht, Medikamente, Kühlschranktür; Aktionen für eigene Automationen, Schnellzugriff für Widgets und NFC-Tags (Tag am Kühlschrank → Einräumen), Warnung, wenn Kühl- oder Gefrierschrank zu warm ist, eigener Kalender, Sensoren und Karten. [Benachrichtigungen](docs/de/gut-zu-wissen.md#benachrichtigungen-welcher-blueprint-wofür) · [Für Automationen](docs/de/gut-zu-wissen.md#für-automationen)
- 📊 **Überblick** – Statistik mit Ziel für den Wegwerf-Anteil, Rettungsquote und Serie *🔥 nichts weggeworfen*, Journal aller Buchungen mit *Rückgängig*, Datenpflege, Export und Import aus Grocy 🔑. [Statistik](docs/de/dashboard.md#statistik) · [Journal](docs/de/dashboard.md#journal)

✨ braucht eine [KI in Home Assistant](docs/de/best-before.md#ki-optional) (ohne KI sind diese Knöpfe ausgeblendet; für Nicht-Administratoren seit 6.38 mit der Einstellung [*KI für alle im Haushalt*](docs/de/best-before.md#wer-die-ki-nutzen-darf)) · 🔑 nur für Administratoren (für andere ausgeblendet).

In Deutsch, Englisch, [Französisch und Niederländisch](docs/de/gut-zu-wissen.md#sprachen) (Französisch und Niederländisch ohne Muttersprachler übersetzt – Korrekturen willkommen).

## Dokumentation

| Seite | Lies sie, wenn du … |
|---|---|
| [Gut zu wissen](docs/de/gut-zu-wissen.md) | wissen willst, wo was ist und wie Einlagern, Entnehmen und Nachkaufen funktionieren – oder eine Fehlermeldung bzw. Protokoll-Warnung verstehen willst ([Probleme lösen](docs/de/gut-zu-wissen.md#probleme-lösen-und-fehler-melden)) |
| [Dosen, Beutel, Packungen und Haushalt](docs/de/containers.md) | Vorrat, Bestand, Inventur, Haushalt, Batterien, Medikamente, Gutscheine, Bereiche oder Dosen einrichtest |
| [Dashboard, Statistik und Daten](docs/de/dashboard.md) | das Dashboard, die Karten, Journal, Datenpflege oder Statistik genauer kennen willst |
| [MHD-Schätzung](docs/de/best-before.md) | verstehen willst, woher das MHD kommt (Tabelle, KI, gemerkte Werte) |
| [Rezepte, Benachrichtigungen, Wochenplan und Einkauf](docs/de/kitchen.md) | kochen, planen, einkaufen oder Benachrichtigungen einrichten willst |
| [Scannen](docs/de/scanning.md) | QR-Codes, Etiketten, NFC-Tags oder Fächer nutzt |
| [Einstellungen und Referenz](docs/de/reference.md) | Einstellungen, Reparaturhinweise, Entitäten, Aktionen und Ereignisse suchst |

## Was ist neu?

> **7.15:** **Füllstand und Gewichte** – wie viel noch drin ist (¾, ½, ¼ oder gewogen), Leergewicht + Gesamtgewicht → Inhalt, Waage-Sensoren, Mindestmenge in Gramm, *Gekocht* nimmt die Menge, *Wie viel Mehl ist noch da?* ([Füllstand und Gewichte](docs/de/containers.md#füllstand-und-gewichte)).
>
> **7.14:** **Schneller und leichter zu finden** – MHD-Entitäten aktualisieren schneller, neuer Abschnitt *Probleme lösen und Fehler melden*, mehr Zeilen in *Wo ist was?*, ein Wort für Angebrochenes in allen Sprachen ([Probleme lösen](docs/de/gut-zu-wissen.md#probleme-lösen-und-fehler-melden)).
>
> **7.13:** **Einstieg** – eine kurze Tour in der Online-Demo, Rückfragen der Sprachsteuerung mit großen Knöpfen in der Küchen-Ansicht, per NFC-Tag oder QR-Code ein Stück entnehmen (Blueprint mit Rückfrage am Handy), eine eigene Einkaufsliste für Genuss / Hobby und `larder.mark_opened` mit Produktnamen ([Ein Stück per Tag entnehmen](docs/de/scanning.md#ein-stück-per-tag-entnehmen)).







Alle Versionen stehen im [Changelog](CHANGELOG.md) (englisch).

## Warum dieses Projekt?

Alles begann mit dem Kauf der Zwilling Fresh & Save Family Box. Dabei fiel mir der QR-Code auf den Deckeln auf, der jede Box mit dem Verwaltungssystem in der Zwilling-App verknüpft. Dann musste ich feststellen, dass die App und ihre Funktionen zum 31.12.2026 eingestellt werden.

Ein Ersatz musste her, und da ich Home Assistant ohnehin im Einsatz habe, lag es nahe, dort eine Integration zu bauen.

Dann kam eine zweite Idee: Auch gewöhnliche Boxen sollten einen QR-Code bekommen. Den muss man aber umständlich ausdrucken, und weil ich noch einige NFC-Aufkleber herumliegen hatte, war die Idee der NFC-Tag-Integration geboren.

## Ähnliche Projekte

- [Grocy](https://github.com/iamkarlson/grocy): die Home-Assistant-Integration für den selbst gehosteten Grocy-Server (Bestand, MHD, Einkaufslisten, Aufgaben). Wer umsteigt: Larder [übernimmt den Bestand aus Grocy](docs/de/dashboard.md#aus-grocy-übernehmen).
- [Fridge Assistant](https://github.com/MaxGramser/fridge_assistant): Inventar für Kühlschrank, Gefrierschrank und Vorrat mit Strichcode, KI-Haltbarkeit und gedruckten Etiketten.

## Entwicklung

Releases entstehen automatisch: Ist `version` in `manifest.json` auf `main` neu, legt ein GitHub-Workflow den Tag `v<Version>` und einen Release an. Dessen Text ist der Abschnitt `## <Version>` aus [CHANGELOG.md](CHANGELOG.md) (zusammen mit dem Versions-Bump schreiben, ein Test prüft, dass er existiert), gefolgt vom automatisch erzeugten Vergleichslink.

```
pip install -r requirements_test.txt
pytest
ruff check .    # Linter, läuft auch in der CI

npm install
npm test        # Tests für das Frontend (jsdom)
```

Das Frontend liegt in `custom_components/larder/frontend/`: `larder-dashboard.js` (Seiten, Leiste, Mehr, Navigation), dazu ein Modul je Bereich (`larder-dashboard-*.js`, z. B. `-items` für Packungen und Bestand, `-putaway` fürs Einräumen, `-shopping`, `-batteries`, `-safety`, `-tidy`), die Texte in `larder-dashboard-strings.js`, das Stylesheet in `larder-dashboard-style.js`, `larder-panel.js` (Karten und Dialoge zum Anlegen und Befüllen) und `larder-card.js` (Lovelace-Karten). Das Backend in `custom_components/larder/` folgt derselben Aufteilung.

Die [Online-Demo](https://yan14.github.io/ha-larder/?lang=de) und die Screenshots stammen aus dem echten Code mit Demo-Daten (seit 6.39 nach jedem Release automatisch veröffentlicht, Workflow `pages.yml`). Lokal: Repository per `python -m http.server` bereitstellen und `docs/demo/dashboard.html?lang=de&view=containers` öffnen (Optionen in der Datei, z. B. `&theme=dark`, `ios`, `mushroom`, `material`; mit `&width=390` oder `&bar=0` ohne Demo-Leiste für Screenshots), für die Dialoge `docs/demo/index.html?lang=de&dialog=scan`.
