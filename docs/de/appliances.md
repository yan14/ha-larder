# Geräte und Garantien

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/appliances.md)

Waschmaschine, Bohrer, Handy: Seit 7.34 merkt sich Larder, wann du ein Gerät gekauft hast, wie lange die Garantie läuft und wo der Beleg liegt – und erinnert dich, bevor sie endet.

**So geht's:** **Mehr → 🛡 Geräte & Garantien → ＋ Gerät**. Name, Kaufdatum und Garantie reichen, alles andere steht unter *Mehr Angaben* und kann später dazukommen.

<!-- toc -->
- **[Was du eintragen kannst](#was-du-eintragen-kannst)**
- **[Erinnerung vor dem Ende](#erinnerung-vor-dem-ende)**
- **[Liste für die Versicherung](#liste-für-die-versicherung)**
- **[Für eigene Automationen](#für-eigene-automationen)**
- **[Wo die Daten liegen](#wo-die-daten-liegen)**
<!-- /toc -->

## Was du eintragen kannst

| Angabe | Gut zu wissen |
|---|---|
| Garantie | 1, 2, 3, 5 oder 10 Jahre ab Kauf oder bis zu einem Datum. Was wirklich gilt, steht in deinen Unterlagen: Larder rechnet nur. |
| Erinnern | 7 bis 90 Tage vorher oder nie, je Gerät. Ohne Änderung 30 Tage. |
| Marke, Modell, Seriennummer, Laden, Preis | praktisch bei einer Reklamation |
| Raum | jeder Bereich aus Home Assistant |
| Beleg liegt in | z. B. *Ordner Garantie* |
| Link zur Anleitung | öffnet sich mit einem Tipp. Dateien speichert Larder nicht. |
| 🧾 Kassenbon, 🏷 Typenschild | je ein Foto, groß genug zum Lesen. Kassenbons verblassen, das Foto nicht. |

Alle im Haushalt können Geräte sehen, eintragen und löschen, auch ohne Administrator-Rechte. Das gilt auch für Preis, Seriennummer und Kassenbon.

## Erinnerung vor dem Ende

- **Startseite:** Unter *Zu tun* steht zum Beispiel *🛡 Waschmaschine: Garantie endet in 16 Tagen*. Ein Tipp öffnet das Gerät.
- **Kalender:** `calendar.larder` zeigt den Tag, an dem die Garantie endet.
- **Nachricht aufs Handy:** Der Blueprint schickt an gewählten Wochentagen eine Push, aber nur, wenn etwas endet.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fwarranty_reminder.yaml)

## Liste für die Versicherung

**Als CSV speichern** unten auf der Seite liefert alle Geräte mit Kaufdatum, Preis und Seriennummer. Die Fotos sind nicht dabei.

## Für eigene Automationen

`larder.get_appliances` liefert `count`, `appliances`, `summary` und `speech`. Ohne Angaben kommen die Geräte, deren Garantie bald endet; mit `days` die der nächsten Tage; mit `only_ending: false` alle. Preis, Seriennummer und Fotos sind nie dabei.

## Wo die Daten liegen

Nur in deinem Home Assistant: `.storage/larder.appliances` und die Fotos im Ordner `larder_appliance_photos` neben der `configuration.yaml`. Beides ist im Home-Assistant-Backup enthalten. Ein Gerät ist kein Vorrat, es legt deshalb keine Entitäten an und macht den Start nicht langsamer.

Nicht gebraucht? **Einstellungen → Larder → Konfigurieren → Funktionen → Geräte und Garantien** blendet alles aus, die Daten bleiben.
