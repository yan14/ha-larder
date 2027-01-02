<a id="bereiche-und-fächer"></a>

# Orte und Fächer

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/areas.md)

Ein **Ort** in Larder ist das, was Home Assistant einen **Bereich** nennt: Küche, Kühlschrank, Keller. Wichtig sind zwei Dinge: die **Lagerung** (Kühlschrank, Gefrierschrank, Vorrat) und **wofür** ein Ort da ist. Beides steht unter **Mehr → 📍 Orte bearbeiten**.

<!-- toc -->
- **[Orte und Labels](#orte-und-labels)**
- **[Lebensmittel, Haushalt oder Apotheke](#lebensmittel-haushalt-oder-apotheke)**
- **[Genuss / Hobby](#genuss--hobby)**
- **[Bilder von Orten und Fächern](#bilder-von-orten-und-fächern)**
- **[Vorlage für das Orts-Label](#vorlage-für-das-orts-label)**
<!-- /toc -->

<a id="bereiche-und-labels"></a>

## Orte und Labels

Jeder Behälter gehört zu einem **Ort** (dem Bereich seines Geräts in Home Assistant). Der Ort sagt der Schätzung, wo das Essen lagert, und gruppiert das Dashboard. Ändern kannst du ihn direkt auf der Karte des Behälters im Dashboard.

**Orte im Dashboard verwalten** (Administratoren): auf der Seite **Orte** legt **＋** einen neuen Ort an, **✏️** schaltet ins Bearbeiten. Dann stehen dort alle Orte von Home Assistant; antippen, um einen umzubenennen, seine **Lagerung** zu wählen oder seine **Art** (das Label `Larder: …`) zu ändern (andere Labels des Orts bleiben). Der Bearbeiten-Modus zeigt je Ort, als was Larder ihn **erkannt** hat (*❄️ Kühlschrank*, *🥶 Gefrierschrank*, *🗄️ Vorrat* … oder *❓ Lagerung nicht erkannt*); im Dialog wählst du unter **Lagerung** *Automatisch* oder selbst Kühlschrank, 0-°C-Fach, Gefrierschrank oder Vorrat (ungekühlt). Die Wahl gilt wie ein Label `Storage: …` – nur ein Temperatursensor des Orts zählt mehr – und bestimmt das geschätzte MHD, was zuerst verbraucht wird und wohin **🧊 Einfrieren** legt. Aus *Nutzung* wurde **Für** (Lebensmittel, Haushalt, Apotheke). **Eigene Art …** legt gleich ein Label `Larder: <Name>` an; die Grenzen aus der Vorlage unten trägst du in Home Assistant in seine Beschreibung ein. **In Home Assistant öffnen** führt zur Seite des Orts (Bild, Etage, Löschen). Orte mit Larder-Label erscheinen auch, solange noch kein Behälter darin steht.

**Welche Orte das Dashboard anbietet.** Bei vielen Orten wird die Auswahl lang. Gib den Orten, die du für Vorräte nutzt, eine **Beschriftung** (ein Label), deren Name `Larder` ist oder mit `Larder:` beginnt (Einstellungen → Bereiche, Beschriftungen & Zonen → Bereich öffnen → Beschriftungen). Das Dashboard bietet dann nur diese Orte an, im Auswahlfeld und im Hinzufügen-Dialog. Der aktuelle Ort eines Behälters bleibt immer in seiner Liste. Hat kein Ort ein solches Label, werden alle Orte gezeigt.

**Empfohlen:** ein Label pro Art von Lagerort, benannt z. B. `Larder: Gefrierschrank`, `Larder: Kühlschrank`, `Larder: 0 °C`, `Larder: Vorrat` (die Lagerung steht zusätzlich in der Vorlage unten), mit der Vorlage unten in der Beschreibung. Ein Label pro Ort reicht. In ein einfaches Label `Larder` gehören keine Grenzen: Das teilen sich alle Vorrats-Orte.

## Lebensmittel, Haushalt oder Apotheke

Ein Ort kann für Lebensmittel, für Haushaltsartikel oder für beides genutzt werden. Gesteuert wird das über ein **zusätzliches** Label neben dem Lager-Label:

| Labels des Orts | Angeboten für |
|---|---|
| kein Larder-Label | nicht angeboten (wie bisher, sobald irgendein Ort ein Larder-Label hat) |
| `Larder` oder ein Lager-Label wie `Larder: Gefrierschrank` | alles (Lebensmittel, Haushalt, Apotheke) |
| zusätzlich `Larder: Haushalt` (oder `Larder: Household`) | nur Haushalt |
| zusätzlich `Larder: Lebensmittel` (oder `Larder: Food`) | nur Lebensmittel |
| zusätzlich `Larder: Apotheke` (oder `Larder: Pharmacy`) | nur Medikamente |
| zusätzlich `Larder: Genuss` (oder `Larder: Hobby`, `Larder: Leisure`), seit 7.8.1 | alles, aber **ausgeblendet** (Genuss / Hobby) |

## Genuss / Hobby

**Genuss / Hobby** (seit 7.8.1) ist für besondere Vorräte wie Tabak (Shisha, Zigarren), den Weinkeller oder Spirituosen (Rum, Whisky, Craft Beer). Was in so einem Ort liegt, ist **standardmäßig ausgeblendet**: nicht in Vorrat, Übersichten, *läuft bald ab*, Erinnerungen, Kalender, Karten, Rezepten und Sprachantworten. Wer es sehen darf, findet es auf dem eigenen Reiter **🍷 Genuss** (Lager, Orte, Fächer, Vorrat). Wer das darf, stellst du beim Ort unter **Genuss / Hobby sehen** ein: **nur Administratoren** (Standard) oder **alle im Haushalt** – nur dann antwortet auch die Sprachsteuerung dazu (Satelliten wissen nicht, wer spricht). Ausgeblendet wird pro Ort: Rotwein zum Kochen in der Vorratskammer bleibt ganz normal sichtbar und zählt für Rezepte. Ein MHD braucht es dort nicht: Die Datenpflege fragt für Genuss-Orte nicht nach MHD oder Haltbarkeits-Art (seit 7.12). Hinweis: Home Assistant kennt keine Rechte pro Entität – in den Entwicklerwerkzeugen sind die Entitäten weiter für alle lesbar; Larder blendet sie nur in seinen eigenen Ansichten aus. Eine eigene Einkaufsliste für alles daraus: Einstellung **Einkaufsliste für Genuss / Hobby** (seit 7.13, [Einkaufsliste](shopping.md#einkaufsliste-einrichten)); einzelne Produkte bekommen ihre Liste wie jedes Produkt über **Einkaufsliste** auf der Karte. Beim Einräumen von Packungen mit Gramm: Anzahl × Inhalt einer Packung, z. B. **2 × 200 Gramm** – so kennt Larder die Größe pro Stück und zeigt die Gramm im Vorrat.

Die Labels für **Für** (Nutzung) haben keine Beschreibung; Temperatur und max. Lagerzeit bleiben im Lager-Label (Vorlage unten). Die Nutzung stellst du im Dashboard ein: **Orte → ✏️ →** Ort antippen **→ Für**. Larder legt das Label an, wenn es gebraucht wird.

> **Nutzung nicht zugeordnet?** Dann wird jeder Larder-Ort für Lebensmittel und Haushalt angeboten, Haushaltsartikeln also auch der Gefrierschrank. **Nutzung automatisch zuordnen** (beim Bearbeiten der Orte, oder der Reparaturhinweis) ordnet die eindeutigen zu: Gefrierschrank, Kühlschrank und 0-Grad-Fach → Lebensmittel; Bad, Hauswirtschaftsraum, Waschküche → Haushalt. Es werden nur Labels hinzugefügt; bestehende Labels und Beschreibungen bleiben.

<p align="center">
<img src="../images/dashboard-household-areas-de.png" width="250" alt="Orte für Haushaltsartikel">
<img src="../images/dashboard-area-scope-de.png" width="250" alt="Ort bearbeiten: Lagerung und Nutzung">
</p>

<a id="bilder-von-bereichen-und-fächern"></a>

## Bilder von Orten und Fächern

Seit 7.8 zeigt Larder das **Bild eines Orts** aus Home Assistant (Einstellungen → Bereiche → Bereich bearbeiten → Bild) auf der Orts-Kachel, in der Zeile und neben dem Orts-Filter – z. B. deinen Gefrierschrank als Foto. Larder speichert dafür nichts selbst.

**Fächer** gibt es nur in Larder, deshalb haben sie ein eigenes Foto: Fach öffnen (Seite **Fächer** oder 🏷 an einer Fach-Überschrift) → **📷 Foto vom Fach** (Administratoren). Das Foto wird im Browser verkleinert und in Home Assistant gespeichert (`larder_place_photos`) – es geht nicht ins Internet und hängt nicht am Schalter *Produktbilder*. Es steht auf der Fach-Kachel, im Fach-Dialog und klein auf den Fach-Vorschlägen beim Einräumen, Befüllen und Verschieben – so siehst du auf einen Blick, welche Schublade gemeint ist. *Foto entfernen* nimmt es wieder weg.

<a id="vorlage-für-das-bereichs-label"></a>

## Vorlage für das Orts-Label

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
| `Storage` | `fridge`, `0 °C compartment`, `freezer`, `freezer compartment`, `pantry`, `cellar` … (auch deutsch: Kühlschrank, Gefrierfach, Vorrat …) | Lagerort für die Tabelle, gewinnt gegen den Namen des Orts (ein Temperatursensor am Ort hat weiter Vorrang). |
| `Temperature` | z. B. `-18 °C`, `4 °C` | Ordnet den Ort wie bisher über die Temperatur ein. |
| `Max storage` | Zahl mit `days`, `weeks`, `months` oder `years` (`Tage`, `Wochen`, `Monate`, `Jahre`); eine Zahl allein sind Tage | Obergrenze für Tabellen- und KI-Schätzungen in diesem Ort. Gemerkte Haltbarkeiten werden ebenfalls begrenzt, deine eigenen Korrekturen nicht. Der Tipp nennt die Begrenzung. Bei mehreren Labels gilt die kürzeste Grenze. |
| `Notes` | beliebiger Text | Nur ein Hinweis für die KI. |

Ein Temperatursensor, den du dem Ort in seinen Einstellungen zuweist, wird ebenfalls genutzt (die Tabelle zuerst, die KI bekommt seinen Wert).
