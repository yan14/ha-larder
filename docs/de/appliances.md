# Geräte und Garantien

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/appliances.md)

Waschmaschine, Bohrer, Handy: Seit 7.34 merkt sich Larder, wann du ein Gerät gekauft hast, wie lange die Garantie läuft und wo der Beleg liegt – und erinnert dich, bevor sie endet.

**So geht's:** **Mehr → 🛡 Geräte & Garantien → ＋ Gerät**. Name, Kaufdatum und Garantie reichen, alles andere steht unter *Mehr Angaben* und kann später dazukommen.

<!-- toc -->
- **[Was du eintragen kannst](#was-du-eintragen-kannst)**
- **[Kassenbon und Typenschild lesen lassen](#kassenbon-und-typenschild-lesen-lassen)**
- **[Mit Home Assistant verknüpfen](#mit-home-assistant-verknüpfen)**
- **[Wenn etwas kaputtgeht](#wenn-etwas-kaputtgeht)**: [Kontakte von Hersteller und Laden](#kontakte-von-hersteller-und-laden) · [Ein Beleg für mehrere Geräte](#ein-beleg-für-mehrere-geräte)
- **[Wartung am Gerät](#wartung-am-gerät)**
- **[Geräte finden](#geräte-finden)**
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

## Kassenbon und Typenschild lesen lassen

Mit einer KI in Home Assistant (**AI Task**) stehen beim Hinzufügen und Bearbeiten oben **🧾 Beleg lesen** und **🏷 Typenschild lesen**:

- Der Beleg liefert Kaufdatum, Laden und Preis, oft auch Marke und Modell. Eine Rechnung als PDF geht auch.
- Das Typenschild liefert Marke, Modell und Seriennummer.
- Gefüllt werden nur leere Felder. Liest die KI etwas anderes, als schon dasteht, nennt Larder es, ändert aber nichts.
- **Bitte prüfen:** Gespeichert wird erst mit *Speichern*. Vor allem lange Seriennummern liest eine KI nicht immer richtig.
- Ein neues Foto wird mit dem Gerät gespeichert, ein PDF nicht. Ist schon ein Foto da, wird dieses gelesen.

Das Foto geht nur beim Antippen an die KI, die du in Home Assistant eingerichtet hast. Ohne KI fehlen die Knöpfe. Wer im Haushalt sie nutzen darf, regelt die Einstellung *KI für alle im Haushalt*.

## Mit Home Assistant verknüpfen

NAS, Kamera, Saugroboter: Manche Geräte kennt Home Assistant schon. Seit 7.39 kannst du beides verbinden – freiwillig und jederzeit wieder lösbar.

- **Neu anlegen:** **🔎 Aus Home Assistant hinzufügen** zeigt Geräte, die hier noch fehlen. Antippen füllt das Formular aus, Kaufdatum und Garantie trägst du ein. Dienste, Add-ons und Larders eigene Geräte stehen nicht in der Liste.
- **Vorhandenes verknüpfen:** beim Bearbeiten **🔗 Mit Home Assistant verknüpfen**. Larder füllt nur leere Felder: Name, Marke, Modell und Raum, die Seriennummer nur, wenn Home Assistant sie kennt.
- **Mehrere Geräte, ein Kauf:** z. B. ein NAS und seine Volumes über **🔗 Weiteres Gerät verknüpfen**. Festplatten haben oft eine eigene Garantie, dann lege sie besser einzeln an.
- **Hinspringen:** Am Gerät führt der Name zur Geräteseite in Home Assistant (nur Administratoren). Einen Weg zurück gibt es nicht: Larder darf fremde Geräteseiten nicht ergänzen.
- **Gerät verschwunden?** Garantie und Fotos bleiben. In der Liste steht **🔗 Verknüpfung prüfen**, am Gerät wählst du das neue aus.

Das Gerät in Home Assistant wird dabei nie verändert.

## Wenn etwas kaputtgeht

Seit 7.43, an jedem Gerät:

- **🛠 Reklamation:** was kaputt ist, bei wem und wann gemeldet, Vorgangsnummer. Danach *eingeschickt* und *erledigt* mit Ergebnis (repariert, ersetzt, Geld zurück, abgelehnt). Erledigtes bleibt als Verlauf.
- **Nachfragen am** ist freiwillig. An dem Tag steht es auf der Startseite, vorher nicht.
- **Ersetzt?** Trag die neue Seriennummer ein, die alte bleibt bei der Reklamation. Ob eine neue Garantie beginnt, steht in deinen Unterlagen: Larder fragt nur nach dem Datum.
- **📋 Text für die Reklamation** enthält Gerät, Seriennummer, Kaufdatum und was nicht geht. Du kannst ihn ändern, kopieren oder als E-Mail öffnen. Gesendet wird nichts von selbst.

### Kontakte von Hersteller und Laden

Support-Seite, Telefon, E-Mail, Adresse, Öffnungszeiten: einmal je Marke oder Laden eintragen, dann stehen sie an allen Geräten davon. Ein Tipp ruft an, schreibt, öffnet die Seite oder die Karte (OpenStreetMap, dabei geht die Adresse dorthin).

- **🧾 Vom Beleg lesen** ✨ übernimmt, was vom Laden auf dem gespeicherten Kassenbon steht. Bitte vergleichen, gespeichert wird erst mit *Speichern*.
- Alle Felder leeren entfernt den Kontakt.

> **Larder bringt keine Nummern mit** und lässt auch die KI keine nennen: Sie veralten, und falsche Support-Nummern sind eine verbreitete Betrugsmasche. Nimm sie von der Rechnung, aus der Anleitung oder von der Seite des Herstellers.

### Ein Beleg für mehrere Geräte

Zwei Geräte auf einer Rechnung? **🧾 Beleg eines anderen Geräts nehmen** zeigt dasselbe Foto auch hier. Es ist nur einmal gespeichert und wird erst gelöscht, wenn es kein Gerät mehr nutzt. Fehlen Kaufdatum oder Laden, kommen sie mit.

## Wartung am Gerät

Filter wechseln, entkalken, Trommel reinigen: Unter **🔁 Wartung** steht am Gerät, was wann dran ist.

- **＋ Wartung** legt etwas Neues an oder ordnet einen vorhandenen Wechsel zu.
- **✓ Erledigt** startet den Abstand neu und nimmt, falls vorhanden, ein Stück aus dem Vorrat (z. B. den Filter).
- **✕** zeigt es hier nicht mehr an, der Wechsel selbst bleibt.

Es sind dieselben Einträge wie unter **Mehr → 🔋 Batterien, Akkus & Wechsel**, mit denselben [Erinnerungen](household.md#wechsel). Dort stellst du auch Sensor, Code und Abstand ein. Löschst du das Gerät, bleiben seine Wechsel erhalten.

## Geräte finden

Die 🔍 Suche oben findet Geräte nach Name, Marke, Modell, Seriennummer, Raum, Laden, Notiz und dem verknüpften Gerät.

## Erinnerung vor dem Ende

- **Startseite:** Unter *Zu tun* steht zum Beispiel *🛡 Waschmaschine: Garantie endet in 16 Tagen*. Ein Tipp öffnet das Gerät.
- **Kalender:** `calendar.larder` zeigt den Tag, an dem die Garantie endet.
- **Nachricht aufs Handy:** Der Blueprint schickt an gewählten Wochentagen eine Push, aber nur, wenn etwas endet.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fwarranty_reminder.yaml)

## Liste für die Versicherung

**Als CSV speichern** unten auf der Seite liefert alle Geräte mit Kaufdatum, Preis und Seriennummer. Die Fotos sind nicht dabei.

## Für eigene Automationen

`larder.get_appliances` liefert `count`, `appliances`, `summary` und `speech`. Ohne Angaben kommen die Geräte, deren Garantie bald endet; mit `days` die der nächsten Tage; mit `only_ending: false` alle. Preis, Seriennummer, Fotos, Verknüpfungen, Kontakte und Reklamationen sind nie dabei.

## Wo die Daten liegen

Nur in deinem Home Assistant: `.storage/larder.appliances` und die Fotos im Ordner `larder_appliance_photos` neben der `configuration.yaml`. Beides ist im Home-Assistant-Backup enthalten. Ein Gerät ist kein Vorrat, es legt deshalb keine Entitäten an und macht den Start nicht langsamer.

Nicht gebraucht? **Einstellungen → Larder → Konfigurieren → Funktionen → Geräte und Garantien** blendet alles aus, die Daten bleiben.
