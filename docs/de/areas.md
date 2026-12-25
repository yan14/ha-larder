# Bereiche und Fächer

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/areas.md)

Larder nutzt die Bereiche von Home Assistant. Wichtig sind zwei Dinge: die **Lagerart** (Kühlschrank, Gefrierschrank, Vorrat) und **wofür** ein Bereich da ist. Beides steht unter **Mehr → 📍 Bereiche bearbeiten**.

<!-- toc -->
- **[Bereiche und Labels](#bereiche-und-labels)**
- **[Lebensmittel, Haushalt oder Apotheke](#lebensmittel-haushalt-oder-apotheke)**
- **[Genuss / Hobby](#genuss--hobby)**
- **[Bilder von Bereichen und Fächern](#bilder-von-bereichen-und-fächern)**
- **[Vorlage für das Bereichs-Label](#vorlage-für-das-bereichs-label)**
<!-- /toc -->

## Bereiche und Labels

Jede Dose gehört zu einem **Bereich** von Home Assistant (dem Bereich ihres Geräts). Der Bereich sagt der Schätzung, wo das Essen lagert, und gruppiert das Dashboard. Ändern kannst du ihn direkt auf der Karte der Dose im Dashboard.

**Bereiche im Dashboard verwalten** (Administratoren): auf der Seite **Bereiche** legt **＋** einen neuen Bereich an, **✏️** schaltet ins Bearbeiten. Dann stehen dort alle Bereiche von Home Assistant; antippen, um einen umzubenennen, seine **Lagerart** zu wählen oder sein **Larder-Label** `Larder: …` zu ändern (andere Labels des Bereichs bleiben). Der Bearbeiten-Modus zeigt je Bereich, als was Larder ihn **erkannt** hat (*❄️ Kühlschrank*, *🥶 Gefrierschrank*, *🗄️ Vorrat* … oder *❓ Lagerart nicht erkannt*); im Dialog wählst du unter **Lagerart** *Automatisch* oder selbst Kühlschrank, 0-°C-Fach, Gefrierschrank oder Vorrat (ungekühlt). Die Wahl gilt wie ein Label `Storage: …` – nur ein Temperatursensor des Bereichs zählt mehr – und bestimmt das geschätzte MHD, was zuerst verbraucht wird und wohin **🧊 Einfrieren** legt. Aus *Nutzung* wurde **Für** (Lebensmittel, Haushalt, Apotheke). **Neues Label …** legt gleich ein Label `Larder: <Name>` an; die Grenzen aus der Vorlage unten trägst du in Home Assistant in seine Beschreibung ein. **In Home Assistant öffnen** führt zur Seite des Bereichs (Bild, Etage, Löschen). Bereiche mit Larder-Label erscheinen auch, solange noch keine Dose darin steht.

**Welche Bereiche das Dashboard anbietet.** Bei vielen Bereichen wird die Auswahl lang. Gib den Bereichen, die du für Vorräte nutzt, eine **Beschriftung** (ein Label), deren Name `Larder` ist oder mit `Larder:` beginnt (Einstellungen → Bereiche, Beschriftungen & Zonen → Bereich öffnen → Beschriftungen). Das Dashboard bietet dann nur diese Bereiche an, im Auswahlfeld und im Hinzufügen-Dialog. Der aktuelle Bereich einer Dose bleibt immer in ihrer Liste. Hat kein Bereich ein solches Label, werden alle Bereiche gezeigt.

**Empfohlen:** ein Label pro Art von Lagerort, benannt z. B. `Larder: Gefrierschrank`, `Larder: Kühlschrank`, `Larder: 0 °C`, `Larder: Vorrat` (die Lagerart steht zusätzlich in der Vorlage unten), mit der Vorlage unten in der Beschreibung. Ein Label pro Bereich reicht. In ein einfaches Label `Larder` gehören keine Grenzen: Das teilen sich alle Vorrats-Bereiche.

## Lebensmittel, Haushalt oder Apotheke

Ein Bereich kann für Lebensmittel, für Haushaltsartikel oder für beides genutzt werden. Gesteuert wird das über ein **zusätzliches** Label neben dem Lagerart-Label:

| Labels des Bereichs | Angeboten für |
|---|---|
| kein Larder-Label | nicht angeboten (wie bisher, sobald irgendein Bereich ein Larder-Label hat) |
| `Larder` oder ein Lagerart-Label wie `Larder: Gefrierschrank` | alles (Lebensmittel, Haushalt, Apotheke) |
| zusätzlich `Larder: Haushalt` (oder `Larder: Household`) | nur Haushalt |
| zusätzlich `Larder: Lebensmittel` (oder `Larder: Food`) | nur Lebensmittel |
| zusätzlich `Larder: Apotheke` (oder `Larder: Pharmacy`) | nur Medikamente |
| zusätzlich `Larder: Genuss` (oder `Larder: Hobby`, `Larder: Leisure`), seit 7.8.1 | alles, aber **ausgeblendet** (Genuss / Hobby) |

## Genuss / Hobby

**Genuss / Hobby** (seit 7.8.1) ist für besondere Vorräte wie Tabak (Shisha, Zigarren), den Weinkeller oder Spirituosen (Rum, Whisky, Craft Beer). Was in so einem Bereich liegt, ist **standardmäßig ausgeblendet**: nicht in Vorrat, Übersichten, *läuft bald ab*, Erinnerungen, Kalender, Karten, Rezepten und Sprachantworten. Wer es sehen darf, findet es auf dem eigenen Reiter **🍷 Genuss** (Lager, Bereiche, Fächer, Vorrat). Wer das darf, stellst du beim Bereich unter **Genuss / Hobby sehen** ein: **nur Administratoren** (Standard) oder **alle im Haushalt** – nur dann antwortet auch die Sprachsteuerung dazu (Satelliten wissen nicht, wer spricht). Ausgeblendet wird pro Bereich: Rotwein zum Kochen in der Vorratskammer bleibt ganz normal sichtbar und zählt für Rezepte. Ein MHD braucht es dort nicht: Die Datenpflege fragt für Genuss-Bereiche nicht nach MHD oder Haltbarkeits-Art (seit 7.12). Hinweis: Home Assistant kennt keine Rechte pro Entität – in den Entwicklerwerkzeugen sind die Entitäten weiter für alle lesbar; Larder blendet sie nur in seinen eigenen Ansichten aus. Eine eigene Einkaufsliste für alles daraus: Einstellung **Einkaufsliste für Genuss / Hobby** (seit 7.13, [Einkaufsliste](shopping.md#einkaufsliste-einrichten)); einzelne Produkte bekommen ihre Liste wie jedes Produkt über **Einkaufsliste** auf der Karte. Beim Einräumen von Packungen mit Gramm: Anzahl × Inhalt einer Packung, z. B. **2 × 200 Gramm** – so kennt Larder die Größe pro Stück und zeigt die Gramm im Vorrat.

Die Labels für **Für** (Nutzung) haben keine Beschreibung; Temperatur und max. Lagerzeit bleiben im Lagerart-Label (Vorlage unten). Die Nutzung stellst du im Dashboard ein: **Bereiche → ✏️ →** Bereich antippen **→ Für**. Larder legt das Label an, wenn es gebraucht wird.

> **Nutzung nicht zugeordnet?** Dann wird jeder Larder-Bereich für Lebensmittel und Haushalt angeboten, Haushaltsartikeln also auch der Gefrierschrank. **Nutzung automatisch zuordnen** (beim Bearbeiten der Bereiche, oder der Reparaturhinweis) ordnet die eindeutigen zu: Gefrierschrank, Kühlschrank und 0-Grad-Fach → Lebensmittel; Bad, Hauswirtschaftsraum, Waschküche → Haushalt. Es werden nur Labels hinzugefügt; bestehende Labels und Beschreibungen bleiben.

<p align="center">
<img src="../images/dashboard-household-areas-de.png" width="250" alt="Bereiche für Haushaltsartikel">
<img src="../images/dashboard-area-scope-de.png" width="250" alt="Bereich bearbeiten: Lagerart und Nutzung">
</p>

## Bilder von Bereichen und Fächern

Seit 7.8 zeigt Larder das **Bild eines Bereichs** aus Home Assistant (Einstellungen → Bereiche → Bereich bearbeiten → Bild) auf der Bereichs-Kachel, in der Zeile und neben dem Bereichs-Filter – z. B. deinen Gefrierschrank als Foto. Larder speichert dafür nichts selbst.

**Fächer** gibt es nur in Larder, deshalb haben sie ein eigenes Foto: Fach öffnen (Seite **Fächer** oder 🏷 an einer Fach-Überschrift) → **📷 Foto vom Fach** (Administratoren). Das Foto wird im Browser verkleinert und in Home Assistant gespeichert (`larder_place_photos`) – es geht nicht ins Internet und hängt nicht am Schalter *Produktbilder*. Es steht auf der Fach-Kachel, im Fach-Dialog und klein auf den Fach-Vorschlägen beim Einräumen, Befüllen und Verschieben – so siehst du auf einen Blick, welche Schublade gemeint ist. *Foto entfernen* nimmt es wieder weg.

## Vorlage für das Bereichs-Label

Die Beschreibung eines `Larder: …`-Labels kann einer festen Vorlage folgen. Larder liest sie dann genau aus (die KI bekommt weiterhin den ganzen Text). Die Vorlage ist englisch, damit sie in jeder Sprache gleich aussieht:

```text
Storage: freezer
Temperature: -18 °C
Max storage: 18 months
Notes: meat and fish
```

Am übersichtlichsten ist eine Angabe pro Zeile; die Angaben dürfen aber auch hintereinander in einer Zeile stehen (`Storage: freezer Temperature: -18 °C Max storage: 18 months`) oder mit `;` getrennt sein. Groß-/Kleinschreibung ist egal, jede Angabe ist optional. Deutsche Schlüssel gehen auch: `Lagerort`, `Temperatur`, `Max. Lagerzeit`, `Hinweis`.

| Schlüssel | Werte | Wirkung |
|---|---|---|
| `Storage` | `fridge`, `0 °C compartment`, `freezer`, `freezer compartment`, `pantry`, `cellar` … (auch deutsch: Kühlschrank, Gefrierfach, Vorrat …) | Lagerort für die Tabelle, gewinnt gegen den Bereichsnamen (ein Temperatursensor am Bereich hat weiter Vorrang). |
| `Temperature` | z. B. `-18 °C`, `4 °C` | Ordnet den Bereich wie bisher über die Temperatur ein. |
| `Max storage` | Zahl mit `days`, `weeks`, `months` oder `years` (`Tage`, `Wochen`, `Monate`, `Jahre`); eine Zahl allein sind Tage | Obergrenze für Tabellen- und KI-Schätzungen in diesem Bereich. Gemerkte Schätzungen werden ebenfalls begrenzt, deine eigenen Korrekturen nicht. Der Tipp nennt die Begrenzung. Bei mehreren Labels gilt die kürzeste Grenze. |
| `Notes` | beliebiger Text | Nur ein Hinweis für die KI. |

Ein Temperatursensor, den du dem Bereich in seinen Einstellungen zuweist, wird ebenfalls genutzt (die Tabelle zuerst, die KI bekommt seinen Wert).
