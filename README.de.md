# Home Assistant Larder

<img src="assets/icon.svg" width="96" align="right" alt="Icon">

🇩🇪 Deutsch · [🇬🇧 English](README.md)

**Larder weiß, was in Kühlschrank, Gefrierschrank, Vorratsschrank und Haushalt liegt.** Es erinnert dich, bevor etwas abläuft, hält die Einkaufsliste aktuell und hilft, weniger wegzuwerfen – mit eigenem Dashboard in Home Assistant, gemacht fürs Handy. Spezialdosen brauchst du nicht.

▶ **[Online ausprobieren](#online-ausprobieren)** · [Installation](#installation) · [Dokumentation](#dokumentation)

<p align="center">
<img src="docs/images/dashboard-start-de.png" width="250" alt="Startseite (Demo-Daten)">
<img src="docs/images/dashboard-containers-de.png" width="250" alt="Vorrat als Kacheln">
<img src="docs/images/dashboard-cards-de.png" width="250" alt="Karten mit allen Details">
</p>

## Was Larder kann

- 📥 **Einräumen** per Strichcode, Kassenbon, Foto oder von Hand – jedes Produkt kommt an seinen Platz
- ⏰ **Sehen, was bald abläuft** – auf der Startseite und als Push aufs Handy
- 🥫 **Vorrat im Blick** – wie viel ist noch da, wo liegt es, wie lange reicht es
- 🛒 **Einkaufen** nach den Abteilungen deines Ladens, auch ohne Netz; Abgehaktes liegt gleich im Vorrat
- 🍳 **Kochen und planen** – Rezepte, die zum Vorrat passen, Kochmodus und Wochenplan
- 🧻 **Haushalt** – Klopapier, Batterien, Filterwechsel, Medikamente, Gutscheine, Geräte mit Garantie
- 🥡 **Dosen wiederfinden** – mit QR-Code oder NFC-Tag, z. B. Zwilling Fresh & Save (optional)
- 🗣 **Per Sprache** fragen und buchen: *Haben wir noch Milch?*

**[Alle Funktionen →](docs/de/features.md)**

## Online ausprobieren

<img src="docs/images/demo-qr.png" width="110" align="right" alt="QR-Code zur Online-Demo">

Das echte Dashboard mit Beispieldaten, ohne Installation und ohne Home Assistant. Gespeichert wird nichts.

- ▶ **[Demo starten](https://yan14.github.io/ha-larder/?lang=de)**
- 🧭 **[Demo mit kurzer Tour](https://yan14.github.io/ha-larder/?lang=de&tour=1)** – zeigt dir das Wichtigste Schritt für Schritt

Am Computer? Der QR-Code öffnet die Demo auf dem Handy.

## Installation

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=yan14&repository=ha-larder&category=integration)

1. **Einstellungen → Marketplace** (vor Home Assistant 2026.11: **HACS**), nach **Larder** suchen und herunterladen.
2. Home Assistant neu starten, falls es danach fragt.
3. **Einstellungen → Geräte & Dienste → Integration hinzufügen → Larder**.

Larder taucht nicht auf, oder du kommst von „Zwilling Food Storage“? Siehe [Installation im Detail](docs/de/installation.md).

## Erste Schritte

Das Dashboard **Larder** steht sofort in der Seitenleiste. **🚀 Los geht's** auf der Startseite führt dich durch:

1. **Bereiche prüfen** – was ist Kühlschrank, Gefrierschrank, Vorrat?
2. **Einkaufsliste wählen**, wenn du eine in Home Assistant hast.
3. **📥 Einkauf einräumen** – Strichcodes scannen, das MHD wird vorgeschlagen.
4. **🔔 Benachrichtigungen** – jeden Tag eine Push mit dem, was bald abläuft.

Ausführlich: [Erste Schritte](docs/de/installation.md#erste-schritte).

## Was ist neu?

> **7.45:** **👥 Mehrere Personen** – Larder zeigt, wer etwas eingelagert hat, und erinnert auf Wunsch nur diese Person (standardmäßig aus).
>
> **7.44:** **🏷 Etikett gleich mitdrucken** – mit einem Etikettendrucker in Home Assistant bekommt jeder neue Beutel sein Etikett (standardmäßig aus).
>
> **7.43:** **🛠 Reklamationen und Kontakte** – am Gerät steht, was gemeldet ist, wann du nachfragen willst und wie du Hersteller und Laden erreichst.

Alle Versionen: [Changelog](CHANGELOG.md) (englisch).

## Dokumentation

| Seite | Darum geht es |
|---|---|
| [Installation und erste Schritte](docs/de/installation.md) | Sonderfälle, Umstieg, Einrichtung im Detail |
| [**Gut zu wissen**](docs/de/gut-zu-wissen.md) | wo finde ich was, Schnellzugriff, wer darf was |
| [Alle Funktionen](docs/de/features.md) | die ganze Liste nach Themen |
| [Einräumen](docs/de/putting-away.md) | Strichcode, Kassenbon, Foto, von Hand |
| [Vorrat: Beutel und Packungen](docs/de/stock.md) | Bestand, Entnehmen, Angebrochenes, Gewichte, Gruppen, Rückrufe, Notvorrat |
| [Dosen](docs/de/containers.md) | anlegen, befüllen, Vorkochen, Nährwerte |
| [Bereiche und Fächer](docs/de/areas.md) | Lagerart, wofür ein Bereich da ist, Genuss / Hobby |
| [Inventur](docs/de/stocktake.md) | zählen, Pause, zu zweit, Inhaltsliste drucken |
| [MHD-Schätzung](docs/de/best-before.md) | woher das MHD kommt, sicher lagern, weniger wegwerfen |
| [Einkaufen](docs/de/shopping.md) | Einkaufsliste, im Laden, Angebote, Nachkaufen |
| [Rezepte und Kochen](docs/de/recipes.md) | Rezeptbuch, Kochmodus, Ideen aus Resten |
| [Wochenplan](docs/de/meal-plan.md) | planen, auftauen, Saisonkalender |
| [Haushalt](docs/de/household.md) | Klopapier & Co., Batterien, Wechsel, Medikamente, Gutscheine |
| [Geräte und Garantien](docs/de/appliances.md) | Kaufdatum, Garantie, Beleg, Anleitung, Erinnerung |
| [Benachrichtigungen](docs/de/notifications.md) | tägliche Zusammenfassung, Berichte, alle Blueprints |
| [Per Sprache](docs/de/voice.md) | Assist, Voice PE, Alexa |
| [Scannen](docs/de/scanning.md) | Strichcodes, QR-Codes, Etiketten, NFC-Tags |
| [Dashboard, Statistik und Daten](docs/de/dashboard.md) | Seiten, Karten, Journal, Export und Import |
| [Für Automationen](docs/de/automations.md) | Aktionen, Ereignisse, Beispiele |
| [Einstellungen und Referenz](docs/de/reference.md) | Einstellungen, Entitäten, Aktionen, Ereignisse |
| [Probleme lösen](docs/de/troubleshooting.md) | Meldungen, Fehler melden, wo deine Daten liegen |

## Gut zu wissen

- **KI ist optional.** Kassenbon, Fotos und Rezeptideen brauchen eine [KI in Home Assistant](docs/de/best-before.md#ki-optional), alles andere geht ohne.
- **Sprachen:** Deutsch, Englisch, Französisch, Niederländisch.
- **Entstanden** ist Larder als Ersatz für die Zwilling-App, die Ende 2026 eingestellt wird ([die Geschichte](docs/de/features.md#warum-dieses-projekt)). Früher hieß es *Zwilling Food Storage*.
- **Fehler gefunden oder eine Idee?** Gern als [Issue](https://github.com/yan14/ha-larder/issues). Mitentwickeln: [CONTRIBUTING](CONTRIBUTING.md) (englisch).

## Ähnliche Projekte

- [Grocy](https://github.com/iamkarlson/grocy): die Home-Assistant-Integration für den selbst gehosteten Grocy-Server (Bestand, MHD, Einkaufslisten, Aufgaben). Wer umsteigt: Larder [übernimmt den Bestand aus Grocy](docs/de/dashboard.md#aus-grocy-übernehmen).
- [Fridge Assistant](https://github.com/MaxGramser/fridge_assistant): Inventar für Kühlschrank, Gefrierschrank und Vorrat mit Strichcode, KI-Haltbarkeit und gedruckten Etiketten.
