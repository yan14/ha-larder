# Installation und erste Schritte

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/installation.md)

<!-- toc -->
- **[Installieren](#installieren)**: [Home Assistant vor 2026.11](#home-assistant-vor-202611) · [Benutzerdefiniertes Repository](#benutzerdefiniertes-repository) · [Umstieg von „Zwilling Food Storage“](#umstieg-von-zwilling-food-storage) · [Aktualisieren](#aktualisieren)
- **[Erste Schritte](#erste-schritte)**
<!-- /toc -->

## Installieren

Larder ist im Standardkatalog von HACS. Seit Home Assistant 2026.11 ist HACS als **Marketplace** fest eingebaut; du brauchst dafür ein Administrator-Konto.

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=yan14&repository=ha-larder&category=integration)

1. **Einstellungen → Marketplace**, nach **Larder** suchen und herunterladen (oder den Knopf oben nutzen).
2. Home Assistant neu starten, falls es danach fragt.
3. Einrichten unter **Einstellungen → Geräte & Dienste → Integration hinzufügen → Larder**.

### Home Assistant vor 2026.11

1. **HACS** öffnen, nach **Larder** suchen und herunterladen.
2. Home Assistant neu starten.
3. Einrichten wie oben.

### Benutzerdefiniertes Repository

Nur nötig, wenn Larder in der Suche noch nicht auftaucht (etwa kurz nach der Aufnahme in den Katalog).

1. **Einstellungen → Marketplace** → **Über Link hinzufügen** (klassisches HACS: Drei-Punkte-Menü → **Benutzerdefinierte Repositories**)
2. URL: `https://github.com/yan14/ha-larder`, Kategorie **Integration**
3. „Larder“ herunterladen (für ein eigenes Repository braucht es eine GitHub-Verbindung; Home Assistant zeigt dafür einen Code, den du bei GitHub eingibst).

### Umstieg von „Zwilling Food Storage“

Gilt bis Version 0.10. Larder ist eine neue Integration (Domain `larder`). Entferne die alte Integration, füge Larder hinzu und lege deine Dosen neu an.

### Aktualisieren

Neue Versionen erscheinen in Home Assistant unter **Einstellungen**. Nach dem Aktualisieren Home Assistant neu starten. Was sich geändert hat, steht im [Changelog](../../CHANGELOG.md) (englisch).

## Erste Schritte

1. **Integration hinzufügen** ([so geht's](#installieren)). Das Dashboard **Larder** steht sofort in der Seitenleiste; seine Startseite führt mit **🚀 Los geht's** durch die nächsten Schritte.
2. **Bereiche prüfen.** Larder nimmt deine Bereiche aus Home Assistant (Küche, Keller, Bad …) und erkennt Kühlschrank, Gefrierschrank und Vorrat am Namen – davon hängt die Haltbarkeit ab. Unter **Mehr → 📍 Bereiche bearbeiten** (oder **Bereiche** in *Los geht's*) siehst und änderst du die Lagerart und markierst Bereiche für Haushalt oder Apotheke ([Bereiche](containers.md#bereiche-und-labels)).
3. **Den Einkauf einräumen:** **📥 Einkauf einräumen** → Strichcode scannen (Home Assistant App), Kassenbon oder Foto. Bekannte Produkte kommen an ihren üblichen Platz, das MHD wird vorgeschlagen ([so geht's](gut-zu-wissen.md#einlagern-überall-dieselben-regeln)).
4. **Eine Erinnerung aufs Handy:** im Dashboard **Mehr → 🔔 Benachrichtigungen** (oder Schritt 4 in *Los geht's*) – dort steht der Name deines Handys zum Eintragen, eine Testnachricht und der Import mit einem Tipp. Oder direkt den Blueprint der täglichen Zusammenfassung importieren – dann kommt jeden Tag eine Push mit dem, was bald abläuft, mit Knöpfen wie *Verbraucht* oder *Einfrieren*.

   [![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fexpiry_notification.yaml)
5. **Später, wenn du magst:** wiederverwendbare Dosen mit [QR-Code](scanning.md#eigene-qr-codes) oder [NFC-Tag](scanning.md#nfc-tags), [Fächer](scanning.md#fächer) für Schubladen und Boxen, [weitere Benachrichtigungen](gut-zu-wissen.md#benachrichtigungen-welcher-blueprint-wofür), [welche Codes Larder versteht](gut-zu-wissen.md#scannen-welche-codes-larder-versteht) (auch der Code auf einem Akku), die [Einstellungen](reference.md#einstellungen) und ungenutzte [Funktionen ausblenden](gut-zu-wissen.md#funktionen-ausblenden).

Fragen wie *wo ist was?* oder *was passiert beim Entnehmen?* beantwortet [Gut zu wissen](gut-zu-wissen.md).
