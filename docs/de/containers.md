<a id="dosen"></a>

# Behälter

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/containers.md)

Behälter, die du immer wieder befüllst: anlegen, befüllen, Reste und Vorkochen.

<!-- toc -->
- **[Behälter anlegen](#behälter-anlegen)**: [Neuer Behälter in einem Schritt](#neuer-behälter-in-einem-schritt) · [Im Dashboard (empfohlen)](#im-dashboard-empfohlen) · [Über die Integration](#über-die-integration) · [Behälter umbenennen](#behälter-umbenennen)
- **[Behälter befüllen](#behälter-befüllen)**: [Mehrere Inhalte in einem Behälter](#mehrere-inhalte-in-einem-behälter) · [Vorkochen](#vorkochen) · [Behältergrößen](#behältergrößen) · [Nährwerte](#nährwerte) · [Allergene im Haushalt](#allergene-im-haushalt) · [Eigene Mischungen](#eigene-mischungen)
- **[Verleihen](#verleihen)**
- **[Umgezogen](#umgezogen)**
<!-- /toc -->

<a id="dose-anlegen"></a>

## Behälter anlegen

<a id="neue-dose-in-einem-schritt"></a>

### Neuer Behälter in einem Schritt

<p align="center"><img src="../images/dashboard-vessel-de.png" width="250" alt="Dialog Neue Behälter"></p>

Seit 7.48 geht alles in einem Dialog: anlegen, Tag oder Code verbinden, befüllen. Pflicht ist nur, **was hineinkommt**. Behälter legen Administratoren an, Beutel alle.

1. **Öffnen:** einen Tag oder QR-Code scannen, den Larder noch nicht kennt, und **🥡 Neuer Behälter** wählen. Oder **＋** auf der Seite **Vorrat** **→ Behälter**. Oder **🥡 Reste einlagern → Neuer Behälter**.
2. **Eintragen:** Inhalt (auch per Strichcode oder 📷 Foto), Menge, MHD (leer = Larder schätzt), Ort und Fach. Die benutzten Fächer des Orts stehen zum Antippen darunter.
3. **Mehr:** Name, **Leergewicht** (zum späteren [Wiegen](stock.md)), Vakuum, *Steht mal hier, mal dort* (Variabler Lagerort), Einkaufsliste und der Code auf dem Behälter, z. B. von Zwilling.
4. **Anlegen.** Wird die Seite vorher neu geladen, bleibt das Eingetragene erhalten.

| Kennzeichnung | So geht es |
|---|---|
| Beschriebener NFC-Sticker | ans Handy halten, solange der Dialog offen ist |
| Leerer NFC-Sticker | **✍ Leeren Sticker beschreiben** (nur in der App auf einem Handy, das Tags beschreiben kann); beschrieben wird nach dem Anlegen |
| Zwilling-QR-Code | mit 📷 scannen oder den Inhalt des Codes unter **Mehr** eintragen |
| Eigener QR-Code | nichts tun; nach dem Anlegen **🖨 Etikett** antippen |

### Im Dashboard (empfohlen)

- **Leer anlegen** legt einen Behälter ohne Inhalt an, z. B. wenn du viele neue Behälter aufnimmst.
- Name und Ort lassen sich später ändern (den Ort direkt auf der Karte), ebenso Vakuum, Einkaufsliste und Variabler Lagerort.
- Mehrere Beutel auf einmal: **＋ → Beutel** ([Beutel und Packungen](stock.md)); auch dort lässt sich der Sticker gleich verbinden.

### Über die Integration

**Integration hinzufügen** (Einstellungen → Geräte & Dienste → „Larder“) legt nur den Haupteintrag **Larder** an: keinen Behälter, keine Fragen, das Dashboard ist sofort da. Der Haupteintrag trägt die Einstellungen (**Konfigurieren**); bestehende Installationen bekommen ihn automatisch. Wer die Integration erneut hinzufügt, bekommt die beiden QR-Wege für einen Behälter; alles andere, auch NFC-Tags, geht im Dashboard einfacher.

**Neuen QR Code erstellen**

Für Behälter ohne (lesbaren) Zwilling-Code. Die Integration erzeugt eine neue, eindeutige ID im Format `HA-XXXXXXXX` (8 Zeichen ohne die leicht verwechselbaren 0/O und 1/I). Das Präfix `HA-` hält sie klar von den Zwilling-IDs getrennt (z. B. `34OL`), eine Überschneidung ist damit ausgeschlossen. Du kannst optional einen Namen vergeben. Den QR-Code findest du danach als Bild am Gerät (siehe [Eigene QR-Codes](scanning.md#eigene-qr-codes)).

**Zwilling QR Code einlesen**

Für vorhandene Zwilling-Behälter. Dort den Inhalt des QR-Codes einfügen, z. B.

```
zwilling://zwillingapp/food-storage/in/?tc=42ML30&s=m&cc=34OL
```

Es reicht auch nur die ID (`cc`, hier `34OL`). Optional kannst du einen Namen vergeben. Jeder Behälter lässt sich nur einmal anlegen.

Home Assistant bietet im Dialog keine Kamera zum Scannen. Einfacher: den ersten Behälter mit **Neuen QR Code erstellen** anlegen und die Zwilling-Codes danach mit [📷 in der App](scanning.md#scannen-in-der-app) scannen. Unter iOS geht auch der [Kurzbefehl](scanning.md#ios-kurzbefehl-für-die-originalen-zwilling-codes).

<a id="dose-umbenennen"></a>

### Behälter umbenennen

Einstellungen → Geräte & Dienste → **Larder** → Eintrag des Behälters → Mehr → **Neu konfigurieren**. Die ID bleibt, gedruckte QR-Codes und NFC-Tags gelten weiter.

<a id="dosen-befüllen"></a>

## Behälter befüllen

<p align="center"><img src="../images/fill-dialog-de.png" width="560" alt="Dialog Behälter befüllen"></p>

Ein leerer Behälter zeigt den Button **Befüllen**. Er öffnet einen kleinen Dialog: **Inhalt** (mit Vorschlägen aus früheren Eingaben, neueste zuerst, danach deine gemerkten Haltbarkeiten), **Menge und Einheit** (optional), **Vakuum**, **Eingelagert am** (nur das Datum, vorbelegt mit heute), optional ein **MHD** und **MHD automatisch schätzen** (nur wenn die Schätzung aktiv und das MHD leer ist; ein Hinweis sagt: *leer lassen – Larder schätzt*). Beim ersten Mal fragt der Dialog **Hast du ein Vakuumiergerät?** – *Nein* schaltet die Vorbelegung aus und nimmt leeren Behältern den Haken; der Knopf **Strichcode** scannt gekaufte Ware. Kennt Larder das **Leergewicht** des Behälters noch nicht, fragt es danach (freiwillig, seit 7.48). **Speichern** setzt alles und schätzt das MHD.

**Gekaufte Ware:** In der Home Assistant App scannt der Knopf **Strichcode** neben dem Inhalt den Strichcode auf der Packung und trägt den Produktnamen aus [Open Food Facts](https://de.openfoodfacts.org) ein (freie Produktdatenbank, braucht Internet). Marke, Packungsgröße, EAN und die [Nährwerte](#nährwerte) werden mit übernommen. Das MHD steht auf der Packung; trag es im Dialog ein. Nichts gefunden oder offline: Inhalt wie gewohnt eintippen.

**Inhalt per Foto:** Mit eingerichteter [KI](best-before.md#ki-optional) macht **📷** neben dem Inhalt ein Foto vom Essen (oder nimmt eins aus der Galerie) und trägt ein, was die KI erkennt, z. B. „Gulasch mit Kartoffeln“. Kurz prüfen und ggf. korrigieren.

<a id="mehrere-inhalte-in-einer-dose"></a>

### Mehrere Inhalte in einem Behälter

In einem Behälter kann Verschiedenes liegen, z. B. unterschiedliche Wurst. Trenne die Inhalte mit Komma: `Salami, Kochschinken, Leberwurst` (Semikolon geht auch; `1,5 kg` bleibt ein Inhalt).

- Die **Schätzung** schlägt jeden Inhalt einzeln nach und nimmt das **kürzeste** MHD; der Tipp sagt, welcher Inhalt es bestimmt („Lachs“ bestimmt das MHD). Kennt die Tabelle einen der Inhalte nicht, zählt das als kein Treffer (im Modus *Tabelle, sonst KI* antwortet dann die KI für den Inhalt, der zuerst verdirbt).
- Die **Einkaufsliste** bekommt jeden Inhalt als eigenen Eintrag.
- Die **Kategorie** bleibt, wenn alle Inhalte von derselben Art sind (Wurst), sonst ist sie **Gemischt**.

Es gibt ein MHD pro Behälter: Was darin liegt, wird zusammen verbraucht oder weggeworfen.

### Vorkochen

<p align="center"><img src="../images/dashboard-batch-de.png" width="250" alt="Vorkochen"></p>

**Mehr → 🍲 Vorkochen** (Administratoren) teilt ein Gericht auf mehrere leere Behälter auf: **Gericht** und **Menge insgesamt** (Portionen, ml, g oder Stück) eintragen und die Behälter anhaken. Bei Millilitern wählt **Passende vorschlagen** nach Größe die wenigsten Behälter, die die Menge fassen; variable Deckel bekommen eine Größe aus den freien losen Behältern. Die Menge wird aufgeteilt (bei Millilitern so viel, wie jeder Behälter fasst, sonst gleichmäßig), dann öffnet sich das gewohnte Befüllen für alle, mit der Menge je Behälter. Danach bietet Larder an, die Etiketten zu drucken. Seit 7.62 geht das auch mit **Portionen** (gerechnet mit 400 ml je Portion) und Gramm, und der größere Behälter bekommt mehr.

### Behältergrößen

<p align="center"><img src="../images/dashboard-sizes-de.png" width="250" alt="Behältergrößen"></p>

Ein Behälter kann eine **Größe** haben (Feld **Größe** auf seiner Karte, freier Text wie `1 l` oder `500 ml`). Sie steht auf Kachel und Karte.

- **Feste Größe** (Standard): Die Größe gehört zum Behälter.
- **variabel**: für Deckel, die auf Behälter verschiedener Größe passen (z. B. Zwilling, wo der Code auf dem Deckel sitzt). Die Größe wird bei jeder Befüllung im Befüll-Dialog gewählt; vorgeschlagen wird die zuletzt benutzte Größe dieses Deckels.
- **Lose Behälter:** Unter **Mehr → 📏 Behältergrößen** trägst du ein, wie viele Behälter je Größe du für die variablen Deckel hast, z. B. 4 × 1 l, 2 × 2 l.
- **Freie Behälter:** Die Seite Vorrat zeigt *Leere Behälter: 3 × 1 l, 1 × 0,5 l*: leere Behälter mit fester Größe plus die losen Behälter, die gerade nicht mit einem variablen Deckel befüllt sind. Antippen öffnet die Größen.

### Nährwerte

<p align="center"><img src="../images/dashboard-nutrition-de.png" width="250" alt="Nährwerte auf der Karte"></p>

Die Karte eines gefüllten Behälters hat einen aufklappbaren Abschnitt **Nährwerte**: **Marke**, **Packung**, **kcal pro 100 g**, **kcal pro Portion**, **Nutri-Score** (A–E), **EAN**, **Allergene** und **Nährwerte** als Freitext (Fett, Kohlenhydrate, Zucker, Eiweiß, Salz …). Nach einem Strichcode-Scan kommen sie aus Open Food Facts (als Quelle angezeigt, Daten unter der ODbL); sonst trägst du sie selbst ein, z. B. bei Selbstgekochtem. Jedes Feld lässt sich ändern.

- Die **kcal** stehen auch auf der Kachel und in der Liste (pro Portion, wenn bekannt, sonst pro 100 g).
- Die Angaben gehören zum Inhalt: **Behälter leeren** löscht sie, ebenso ein Befüllen mit anderem Inhalt ohne Scan. Sie kommen in den [Verlauf](dashboard.md#export-und-import) und in die Bestands-CSV.
- Für Automationen sind sie Attribute der Entität **Inhalt**: `brand`, `package`, `ean`, `kcal_100g`, `kcal_portion`, `nutri_score`, `allergens`, `nutrients`, `source` (und `allergen_warning`, siehe unten).

### Allergene im Haushalt

In den [Einstellungen](reference.md#einstellungen) wählst du die Allergene, auf die ihr achtet (die 14 Hauptallergene, z. B. Gluten, Milch, Schalenfrüchte). Behälter, deren **Allergene** (aus Open Food Facts oder selbst eingetragen) oder deren **Inhalt** dazu passen („Haselnusscreme“ → Schalenfrüchte, „Milchreis“ → Milch), bekommen ein **⚠** mit dem Allergen auf der Kachel, in der Liste, auf der Karte und in der [Lovelace-Karte](dashboard.md#karte-für-deine-dashboards). [Rezeptideen](recipes.md#rezeptideen) lassen solche Behälter weg (außer du hast sie selbst gewählt), und die KI wird angewiesen, diese Allergene bei weiteren Zutaten zu meiden. Die erkannten Allergene stehen im Attribut `allergen_warning` der Entität **Inhalt**.

> Nur ein Hinweis, keine Garantie: Die Erkennung hängt davon ab, was eingetragen ist.

Nach dem Speichern bietet ein kurzer Hinweis **🖨 Etikett** für genau die eben befüllten Behälter(n) an (praktisch für Gefrierbeutel und Beutel); er öffnet den [Etikettenbogen](scanning.md#etikettenbogen) mit deinem letzten Format und Design.

Einen neuen Behälter befüllst du gleich beim [Anlegen](#neue-dose-in-einem-schritt). Der Dialog öffnet sich von selbst nach einem Scan (📷 in der App, eigener QR-Code, NFC-Tag, Kurzbefehl), wenn der Behälter leer ist; einen Behälter mit Inhalt öffnet seine Karte.

**Behälter, die umziehen:** Manche Behälter stehen immer am selben Ort, andere (z. B. Vakuumbehälter) mal im Kühlschrank, mal im 0-Grad-Fach. Schalte bei solchen Behältern auf der Karte **Variabler Lagerort** ein. Der Befüll-Dialog fragt nach **Ort** (Administratoren) und **Fach**, seit 7.48 bei jedem Behälter, damit die Schätzung den richtigen Ort nimmt. **Behälter leeren** stellt einen Behälter mit dem Schalter zurück in den Ort unter **Nach dem Leeren zurück in** (z. B. den Vorratsraum, in dem die leeren Behälter stehen). Behälter ohne den Schalter bleiben, wo sie sind. Kommt der Behälter nach dem Leeren zurück, wird das Fach geleert.

**Mehrere Behälter auf einmal:** Die leeren Behälter auswählen (oder nacheinander scannen) und **Befüllen (n)** drücken: Derselbe Dialog befüllt alle, siehe [Mehrere Behälter auswählen](dashboard.md#mehrere-dosen-auswählen).

### Eigene Mischungen

Seit 7.22: Müsli, Gewürz- oder Backmischungen aus dem Vorrat in einen Behälter. Unter **Rezepte → 🥣 Mischungen** legen Administratoren eine Mischung an, mit Zutaten in Prozent oder Gramm (es zählt das Verhältnis); mischen darf jeder im Haushalt.

- **Mischen:** Menge eintippen (*800 g*), Larder zeigt für jede Zutat, was nötig und was da ist. Dann den Behälter wählen: einen leeren, oder einen mit dem Rest derselben Mischung zum Auffüllen. Genommen wird zuerst aus angebrochenen Packungen, dann nach dem nächsten MHD.
- **Fehlt etwas,** wird nichts entnommen. **So viel wie möglich** mischt auf Wunsch die Menge, für die der Vorrat reicht, im gleichen Verhältnis.
- **Der Behälter bekommt** das früheste MHD der Zutaten (und des alten Rests), deren Allergene, die Nährwerte pro 100 g und den Preis. Nährwerte und Preis stehen nur da, wenn sie für die Zutaten bekannt sind. Allergene kommen aus den Angaben der Packungen – fehlt dort etwas, fehlt es auch in der Mischung.
- **↩ Rückgängig** nimmt die ganze Mischung zurück, solange an den Einträgen seitdem nichts geändert wurde.
- **Nochmal mischen:** Ist weniger als ein Fünftel der letzten Menge übrig, erinnert die Startseite daran.

Larder nimmt nur Packungen, deren Größe bekannt ist (*500 g*), und Behälter, die in Gramm oder Milliliter gezählt werden; 1 ml zählt als 1 g. Die Zutaten zählen in der Statistik nicht als gegessen, im Journal stehen sie als *umgefüllt* mit dem Namen der Mischung. Für *Genuss / Hobby* gibt es das nicht.

## Verleihen

<p align="center"><img src="../images/dashboard-lent-de.png" width="250" alt="Verliehener Behälter"></p>

Seit 7.60 merkt sich Larder, was bei anderen ist: *Behälter 5 ist bei Oma.*

- **Verleihen:** **🤝 Verleihen** auf der Karte eines Behälters oder auf der Seite eines [Geräts](appliances.md). Unter **Mehr → 🤝 Verliehen** geht es für alles, auch für leere Behälter. Du trägst ein, an wen und seit wann, auf Wunsch auch *Zurück bis*. Alle im Haushalt dürfen das.
- **Sehen:** An der Kachel steht *🤝 bei Oma*, die Suche findet auch *Oma*, und **Mehr → 🤝 Verliehen** zeigt alles auf einen Blick.
- **Zurück:** Antippen und **✓ Wieder da**, oder den Behälter scannen (NFC oder QR-Code). Ein leerer ist damit sofort zurück. War etwas darin, fragt Larder: **✓ Leer zurück** bucht den Inhalt als gegessen, **✓ Zurück mit Inhalt** lässt ihn stehen. Wer einen verliehenen leeren Behälter neu befüllt, holt ihn damit auch zurück.
- **Kein Vorrat:** Solange etwas weg ist, zählt der Inhalt nicht als Vorrat. Er kommt nicht in Rezeptvorschläge, MHD-Erinnerungen, Übersichten und Inventur. [Rückrufwarnungen](stock.md#rückrufwarnungen) bleiben.
- **Erinnerung:** Ab dem Tag *Zurück bis* steht es auf der Startseite unter *Zu tun*. `calendar.larder` zeigt den Tag, und einen Tag später kommt einmal das Ereignis [`larder_lent_overdue`](reference.md#dienste-und-ereignisse), zum Beispiel für eine Nachricht aufs Handy:

```yaml
triggers:
  - trigger: event
    event_type: larder_lent_overdue
actions:
  - action: notify.mobile_app_dein_handy
    data:
      title: "{{ trigger.event.data.title }}"
      message: "{{ trigger.event.data.message }}"
```

Packungen und Beutel verleiht man nicht: Was du verschenkst, entnimmst du einfach.

## Umgezogen

Diese Themen haben eine eigene Seite. Alte Links führen hierher.

- <a id="beutel-und-packungen"></a>[Beutel und Packungen](stock.md#beutel-und-packungen)
- <a id="bestand"></a>[Produkte](stock.md#bestand)
- <a id="angebrochene-packungen"></a>[Angebrochene Packungen](stock.md#angebrochene-packungen)
- <a id="füllstand-und-gewichte"></a>[Füllstand und Gewichte](stock.md#füllstand-und-gewichte)
- <a id="einräumen-pro-produkt-an-seinen-platz"></a>[Einräumen: pro Produkt an seinen Platz](putting-away.md#einräumen-pro-produkt-an-seinen-platz)
- <a id="produktbilder"></a>[Produktbilder](stock.md#produktbilder)
- <a id="gruppen-inhalt-und-grundpreis"></a>[Gruppen, Inhalt und Grundpreis](stock.md#gruppen-inhalt-und-grundpreis)
- <a id="rückrufwarnungen"></a>[Rückrufwarnungen](stock.md#rückrufwarnungen)
- <a id="inventur"></a>[Inventur](stocktake.md#inventur)
- <a id="haushaltsartikel"></a>[Haushaltsartikel](household.md#haushaltsartikel)
- <a id="batterien--akkus"></a>[Batterien & Akkus](household.md#batterien--akkus)
- <a id="wechsel"></a>[Wechsel](household.md#wechsel)
- <a id="medikamente-apotheke"></a>[Medikamente (Apotheke)](household.md#medikamente-apotheke)
- <a id="gutscheine"></a>[Gutscheine](household.md#gutscheine)
- <a id="bereiche-und-labels"></a>[Orte und Labels](areas.md#bereiche-und-labels)
- <a id="bilder-von-bereichen-und-fächern"></a>[Bilder von Orten und Fächern](areas.md#bilder-von-bereichen-und-fächern)
- <a id="lebensmittel-haushalt-oder-apotheke"></a>[Lebensmittel, Haushalt oder Apotheke](areas.md#lebensmittel-haushalt-oder-apotheke)
- <a id="genuss--hobby"></a>[Genuss / Hobby](areas.md#genuss--hobby)
- <a id="vorlage-für-das-bereichs-label"></a>[Vorlage für das Orts-Label](areas.md#vorlage-für-das-bereichs-label)
