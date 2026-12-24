# Dosen, Beutel, Packungen und Haushaltsartikel

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/containers.md)

<!-- toc -->
- **[Dose anlegen](#dose-anlegen)**: [Im Dashboard (empfohlen)](#im-dashboard-empfohlen) · [Über die Integration](#über-die-integration) · [Dose umbenennen](#dose-umbenennen)
- **[Beutel und Packungen](#beutel-und-packungen)**: [Bestand](#bestand) · [Einräumen: pro Produkt an seinen Platz](#einräumen-pro-produkt-an-seinen-platz) · [Produktbilder](#produktbilder) · [Gruppen, Inhalt und Grundpreis](#gruppen-inhalt-und-grundpreis) · [Rückrufwarnungen](#rückrufwarnungen) · [Inventur](#inventur)
- **[Haushaltsartikel](#haushaltsartikel)**: [Batterien & Akkus](#batterien--akkus) · [Wechsel](#wechsel)
- **[Medikamente (Apotheke)](#medikamente-apotheke)**
- **[Gutscheine](#gutscheine)**
- **[Bereiche und Labels](#bereiche-und-labels)**: [Bilder von Bereichen und Fächern](#bilder-von-bereichen-und-fächern) · [Lebensmittel, Haushalt oder Apotheke](#lebensmittel-haushalt-oder-apotheke) · [Vorlage für das Bereichs-Label](#vorlage-für-das-bereichs-label)
- **[Dosen befüllen](#dosen-befüllen)**: [Behältergrößen](#behältergrößen) · [Vorkochen](#vorkochen) · [Nährwerte](#nährwerte) · [Allergene im Haushalt](#allergene-im-haushalt) · [Mehrere Inhalte in einer Dose](#mehrere-inhalte-in-einer-dose) · [Eigene Mischungen](#eigene-mischungen)
<!-- /toc -->

## Dose anlegen

Es gibt vier Wege. Für die beiden NFC-Wege brauchst du die Home Assistant App auf einem Handy mit NFC:

| Weg | Wofür |
|---|---|
| **Neuen QR-Code erstellen** | Dosen ohne Code; Larder erzeugt eine ID und einen [QR-Code zum Ausdrucken](scanning.md#eigene-qr-codes) |
| **Zwilling-QR-Code einlesen** | Originale Zwilling-Dosen |
| **Neuen NFC-Tag beschreiben** | Leerer NFC-Sticker; Larder legt Dose und Tag an und beschreibt ihn |
| **NFC-Tag scannen** | Schon beschriebener Tag; Larder legt die Dose an und verknüpft ihn |

### Im Dashboard (empfohlen)

**＋** auf der Seite **Vorrat** des Dashboards bietet alle vier Wege:

<p align="center"><img src="../images/add-dialog-de.png" width="560" alt="Dialog Dose hinzufügen"></p>

- **Neuen QR-Code erstellen** erzeugt eine neue eindeutige ID. Danach die Karte (oder das Gerät) öffnen und den QR-Code ausdrucken.
- **Zwilling-QR-Code einlesen** braucht den Inhalt des originalen Codes oder nur die ID. Kommst du von [📷 in der App](scanning.md#scannen-in-der-app) oder vom iOS-Kurzbefehl, ist das Feld schon ausgefüllt.
- **Neuen NFC-Tag beschreiben** erscheint nur in der App auf einem Handy, das Tags beschreiben kann. Bei **NFC-Tag scannen** hältst du das Handy an den Tag. Details unter [NFC-Tags](scanning.md#nfc-tags).
- Name und Bereich sind optional. Beides lässt sich später ändern (den Bereich direkt auf der Karte).
- **Vakuum**, **Beim Leeren auf die Einkaufsliste** (sobald eine Einkaufsliste gewählt ist) und **Variabler Lagerort** mit **Nach dem Leeren zurück in** lassen sich gleich mit setzen; ändern kannst du sie später auf der Karte.

### Über die Integration

Seit 4.7 legt **Integration hinzufügen** (Einstellungen → Geräte & Dienste → „Larder“) nur den Haupteintrag **Larder** an: keine Dose, keine Fragen, das Dashboard ist sofort da. Der Haupteintrag trägt die Einstellungen (**Konfigurieren**); bestehende Installationen bekommen ihn automatisch. Wer die Integration erneut hinzufügt, bekommt die beiden QR-Wege für eine Dose; alles andere, auch NFC-Tags, geht im Dashboard einfacher.

**Neuen QR Code erstellen**

Für Dosen ohne (lesbaren) Zwilling-Code. Die Integration erzeugt eine neue, eindeutige ID im Format `HA-XXXXXXXX` (8 Zeichen ohne die leicht verwechselbaren 0/O und 1/I). Das Präfix `HA-` hält sie klar von den Zwilling-IDs getrennt (z. B. `34OL`), eine Überschneidung ist damit ausgeschlossen. Du kannst optional einen Namen vergeben. Den QR-Code findest du danach als Bild am Gerät (siehe [Eigene QR-Codes](scanning.md#eigene-qr-codes)).

**Zwilling QR Code einlesen**

Für vorhandene Zwilling-Dosen. Dort den Inhalt des QR-Codes einfügen, z. B.

```
zwilling://zwillingapp/food-storage/in/?tc=42ML30&s=m&cc=34OL
```

Es reicht auch nur die ID (`cc`, hier `34OL`). Optional kannst du einen Namen vergeben. Jede Dose lässt sich nur einmal anlegen.

Home Assistant bietet im Dialog keine Kamera zum Scannen. Einfacher: die erste Dose mit **Neuen QR Code erstellen** anlegen und die Zwilling-Codes danach mit [📷 in der App](scanning.md#scannen-in-der-app) scannen. Unter iOS geht auch der [Kurzbefehl](scanning.md#ios-kurzbefehl-für-die-originalen-zwilling-codes).

### Dose umbenennen

Einstellungen → Geräte & Dienste → **Larder** → Eintrag der Dose → Mehr → **Neu konfigurieren**. Die ID bleibt, gedruckte QR-Codes und NFC-Tags gelten weiter.

## Beutel und Packungen

Nicht alles steckt in einer wiederverwendbaren Dose. **＋** auf der Seite **Vorrat** fragt, was du anlegen möchtest:

| Art | Eigener Code (QR/NFC) | Nach dem Leeren | Typisch für |
|---|---|---|---|
| **Dose** | QR-Code oder NFC-Tag | bleibt und wird wieder befüllt | Boxen, Gläser |
| **Beutel** | NFC-Sticker oder QR-Code | verschwindet (bleibt in Verlauf und Statistik) | Vakuumbeutel mit Hackfleisch oder Wild, Gefrierbeutel |
| **Packung** | keiner – der Strichcode der Packung genügt | verschwindet; mit Anzahl wird sie um eins weniger | Konserven, Gläser und Packungen im Vorrat |

<p align="center">
<img src="../images/dashboard-add-de.png" width="250" alt="Was möchtest du anlegen?">
<img src="../images/dashboard-bags-de.png" width="250" alt="Beutel anlegen">
<img src="../images/dashboard-packs-de.png" width="250" alt="Packungen anlegen">
</p>

Beutel und Packungen kann jeder im Haushalt anlegen, Dosen nur Administratoren.

**Beutel.** Bereich wählen (z. B. den Gefrierschrank) und pro Inhalt eine Zeile eintragen; **×** legt mehrere Beutel mit demselben Inhalt an (4 × Hackfleisch, je 500 g). **Vakuumiert** ist vorbelegt, das MHD wird [geschätzt](best-before.md#mhd-schätzung), wenn du keins einträgst. Die Beutel heißen „Beutel 1“, „Beutel 2“ … Danach kennzeichnest du jeden Beutel:

- **📡 NFC-Sticker** führt der Reihe nach durch die neuen Beutel: **✍ Sticker beschreiben** in der Home Assistant App beschreibt einen leeren Sticker, oder du scannst einfach einen schon beschriebenen; **Überspringen** lässt einen Beutel ohne Sticker.
- **🖨 Etiketten** öffnet den [Etikettenbogen](scanning.md#etikettenbogen) für genau diese Beutel.

Ein Beutel funktioniert wie eine Dose (scannen, Portion entnehmen, **Geöffnet**, **Aufgetaut**, Rezepte, Wochenplan). Beim Leeren werden der Beutel und seine Entitäten entfernt und sein NFC-Tag gelöst, damit sich nichts ansammelt. Der Tag selbst bleibt unter Einstellungen → Tags (diese Liste gehört Home Assistant); lösche ihn dort bei Bedarf. Wird ein alter Sticker oder ein altes Etikett versehentlich gescannt, sagt Larder, wann dieser Beutel geleert wurde, statt etwas anderes zu öffnen. Codes werden nie doppelt vergeben; ein Sticker, der überlebt hat, lässt sich für einen neuen Beutel wieder beschreiben oder scannen.

**Packungen.** Pro Produkt eine Zeile mit der **Anzahl** und dem aufgedruckten MHD; **📷 Strichcode scannen** (Home Assistant App) trägt Name, Marke und [Nährwerte](#nährwerte) aus Open Food Facts ein. Packungen haben keinen Code und nur wenige Entitäten (Inhalt, Fach, Menge, Einheit, MHD, Resttage, Leeren), so bleiben auch viele davon schlank. Sie tauchen überall auf, wo Dosen auftauchen: läuft bald ab, [tägliche Zusammenfassung](kitchen.md#tägliche-zusammenfassung), [Rezepte](kitchen.md#rezepte), [Statistik](dashboard.md#statistik), der Filter **Packungen** auf der Seite **Vorrat** (📦 auf der Kachel).

**📷 Kassenbon** (mit eingerichteter [KI](best-before.md#ki-optional)) liest ein Foto deines Kassenbons – seit 6.1 auch eine **Rechnung oder Bestellbestätigung** einer Online-Bestellung oder eines Lieferdienstes (z. B. REWE online), als **PDF** (auch mehrseitig) oder Screenshot; Liefergebühren, Pfand und Rabatte bleiben weg: Die Lebensmittel mit Anzahl erscheinen als Zeilen, Haushaltswaren mit 🧻 markiert (neue werden Haushaltsartikel, seit 5.0), Pfand und Summen bleiben weg, der Preis einer Packung kommt ins Preisfeld. Prüfen, MHD ergänzen (oder leer lassen) und **Anlegen** drücken. Produkte, die schon im Vorrat sind, kommen an ihren **üblichen Ort** und zählen zu einer Packung dort dazu, wie im Einkaufsmodus (seit 4.11.1); **Bereich** und optionales **Fach** im Dialog gelten nur für neue Produkte. Seit 4.12 hakt der Kassenbon auch die passenden Einträge auf den Einkaufslisten ab, damit nichts doppelt dazukommt. Seit 6.7 erreichst du ihn überall über **📥 Einkauf einräumen → 🧾 Kassenbon oder Rechnung**: erst **📷 Foto vom Kassenbon** oder **📄 PDF-Rechnung** wählen, dann öffnet sich die Liste gleich mit den gelesenen Produkten – ohne leere Zeile vorweg. **Seit 6.13** kennt die KI dabei deine Produktnamen: Eine Kassen-Abkürzung wird einem Produkt nur zugeordnet, wenn es eindeutig dasselbe ist (*Heinz Toma.Ket* → *Heinz Ketchup*, Zeilen mit verschiedenen Preisen bleiben getrennt). Jede Zeile zeigt, was gelesen und erkannt wurde (*🧾 Heinz Toma.Ket → Heinz Ketchup · ✓ bekannt*), und bekommt ihren **eigenen Platz** wie beim [Einräumen](#einräumen-pro-produkt-an-seinen-platz); bekannte Produkte gehen an ihren Ort, verschobene werden am gewählten Platz angelegt.

**Fach-Vorschläge:** Überall, wo du ein Fach einträgst (Beutel und Packungen anlegen, Verschieben, Karte, Befüll-Dialog), erscheinen die im gewählten Bereich schon benutzten Fächer als Chips unter dem Feld, die häufigsten zuerst; antippen statt tippen. Tippen filtert die Chips, und früher eingetragene Fächer merkt sich das Gerät, auch wenn dort gerade nichts liegt.

- **−1** auf der Karte entnimmt eine Packung; die letzte entfernt den Eintrag.
- **Verschieben / aufteilen** bringt einen Teil oder alle Packungen eines Eintrags in einen anderen Bereich und ein anderes Fach (z. B. 2 von 5 Ketchup nach *Vorrat · Schrank*). Liegt dort schon dieselbe Ware mit demselben MHD, werden die Packungen zusammengelegt; sonst entsteht ein neuer Eintrag mit denselben Daten.
- **Mindestbestand** auf der Karte (z. B. mindestens 4 Ketchup) gilt für das Produkt, also für alle Packungen mit diesem Inhalt an allen Orten, und bleibt gemerkt, auch wenn die letzte Packung weg ist. Sobald weniger da ist, kommt das Produkt auf die [Einkaufsliste](kitchen.md#einkaufsliste) (mit Marke und Packung, nicht doppelt).
- **In Dose umfüllen** öffnet eine Packung: leere Dose wählen – oder **＋ Neue Dose anlegen** (Administratoren, seit 5.3.1), die gleich angelegt und befüllt wird –, Inhalt und Nährwerte wandern hinein, und das MHD wird für die geöffnete Ware neu geschätzt (höchstens das aufgedruckte Datum).

<p align="center">
<img src="../images/dashboard-pack-de.png" width="250" alt="Karte einer Packung">
<img src="../images/dashboard-transfer-de.png" width="250" alt="In Dose umfüllen">
</p>

### Bestand

<p align="center">
<img src="../images/dashboard-stock-de.png" width="250" alt="Vorrat">
<img src="../images/dashboard-move-de.png" width="250" alt="Move">
</p>

**Mehr → 🗃️ Bestand** (seit 6.29 auch **🗃️ Bestand** oben auf der Seite *Vorrat*, zurück mit **📦 Einträge**) zeigt alle Packungen nach Produkt, über alle Orte zusammengezählt, mit Marke, Packung und wo sie liegen (Antippen eines Orts öffnet die Packung). Den **Mindestbestand** jedes Produkts stellst du direkt dort ein; was darunter liegt, ist mit *zu wenig* oder *keine mehr da* markiert. Produkte mit Mindestbestand bleiben in der Liste, auch wenn keins mehr da ist. **👁 Produkt beobachten** (seit 6.28) gibt einem Produkt, das gerade gar nicht da ist, einen Mindestbestand (*immer mindestens 2 Packungen Kaffee*) – es kommt sofort auf die Einkaufsliste; auf der Haushalts-Seite gilt es als Haushaltsartikel. **Ältestes zuerst:** Die Orte eines Produkts sind nach MHD sortiert, das früheste steht beim Produkt, und die Karte einer Packung warnt, wenn dieselbe Ware woanders mit früherem MHD liegt.

**Wie lange es reicht.** Jede entnommene Packung (−1, Leeren, Inventur) wird gezählt; Umlagern und Anbrechen nicht. Daraus zeigen die Bestands-Ansicht und die Karte einer Packung **reicht noch ca. 6 Wochen · aus 4 Entnahmen in 6 Monaten**. Die Prognose schaut auf die letzten 90 Tage und weitet sich auf 180 oder 365 Tage, wenn es weniger als 3 Entnahmen gibt; jüngere Entnahmen zählen mehr. Darunter setzt **Vorschlag: mindestens 2** den Mindestbestand auf das, was du in der *Vorrat: Tage bis zum nächsten Einkauf* (Einstellung, Standard 7 Tage) verbrauchst – per Antippen, von selbst ändert sich nichts.

**Nach Menge (seit 7.19).** Kennt Larder die Packungsgröße, rechnet es in Gramm oder Milliliter: *ca. 450 g pro Woche · reicht noch ca. 2 Wochen*. So zählen auch 250 g aus einer angebrochenen Packung, nicht erst die leere. Das gilt ab drei Entnahmen mit bekannter Menge und wirkt auf *wird knapp*, *nach Verbrauch nachkaufen*, die Bestellung und den Vorschlag für den Mindestbestand (*mindestens 2 (ca. 900 g)*). Produkte ohne Größe werden wie bisher in Packungen gezählt.

**Preise und Wert.** Eine Packung kann einen **Preis** haben (eine Packung): im Packungs-Dialog, auf der Karte oder vom **📷 Kassenbon** gelesen. Larder merkt ihn sich je Produkt. Seit 6.1 lässt er sich auch nachträglich in der **Produktansicht** ändern (💶 *Preis pro Packung*, optional mit Laden) – für alle Packungen genau dieses Produkts; die Datenpflege *Ohne Preis* öffnet sie direkt. Ohne eigenen Preis bekommen Packungen mit Strichcode eine Schätzung von [Open Prices](https://prices.openfoodfacts.org) (Open Food Facts, ODbL): den Median des letzten Jahres in Euro, markiert mit *(Open Prices)*. Die Karte einer Packung und die Bestands-Ansicht zeigen den Preis je Packung, den Wert jedes Produkts und den **Gesamtwert**; Statistik und Monatsbericht ergänzen **ca. X € weggeworfen**. Seit 4.11 zeigt die Bestands-Ansicht einen **Preisverlauf**, sobald ein Produkt verschiedene eigene Preise hatte (*1,79 € → 1,99 € → 2,49 €*).

**Strichcode scannen.** Den Strichcode einer Packung mit **📷** (Startseite, Seite **Vorrat**) oder **📷 Strichcode** in der Bestands-Ansicht scannen (Home Assistant App). Larder zeigt alle Orte, an denen das Produkt liegt, mit Anzahl und MHD, angebrochene und **das älteste zuerst**. Jeder Ort bietet, für eine Packung:

- **Verbraucht**: −1 (Haushaltsartikel: ein Stück); die letzte Packung eines Eintrags leert ihn.
- **Weggeworfen**: −1, kommt als weggeworfen in den Verlauf und die [Statistik](dashboard.md#statistik), mit Wert.
- **Anbrechen**: bricht die Packung an, auf Wunsch an einen anderen Ort (z. B. in den Kühlschrank), siehe [angebrochene Packungen](#angebrochene-packungen).
- **Umräumen**: stellt sie an einen anderen Ort, ohne sie anzubrechen.
- **In Dose umfüllen** (Lebensmittel-Packungen, seit 5.3.1): füllt die Packung in eine leere Dose um – oder **＋ Neue Dose anlegen** (Administratoren) legt eine an und füllt gleich um.
- Ein Tipp auf den **Ort** (oder **Details**) öffnet die Karte dieser Packung mit MHD, Preis und allem anderen.

**＋ Neue Packung hinzufügen** legt eine weitere Packung desselben Produkts an, vorbelegt mit Name, Marke, Strichcode, Preis und dem Ort, an dem das meiste davon liegt. Ist das Produkt nicht im Vorrat, lässt es sich gleich als Packung anlegen. Hast du das Produkt umbenannt, merkt sich Larder den Strichcode; Packungen ohne Strichcode verknüpfst du mit **🔗 Mit Produkt im Vorrat verknüpfen**.

<p align="center"><img src="../images/dashboard-code-de.png" width="250" alt="Entnehmen per Strichcode"></p>

**Einräumen nach dem Einkauf.** **📥 Einräumen** (Startseite, Bestands-Ansicht oder Mehr) öffnet den Strichcode-Scanner der App und lässt ihn offen: die gekauften Produkte nacheinander scannen. Ein Produkt, das schon im Vorrat ist, wird eine Packung mehr an seinem gewohnten Ort (wo das meiste davon liegt), mit Marke, Strichcode und Preis; der Scanner bestätigt es sofort (*Ketchup → Keller · Regal*). Sie kommt zu einem Eintrag dort ohne MHD, sonst entsteht ein neuer Eintrag; **Preis/MHD** daneben trägt Preis und aufgedrucktes Datum gleich ein (eine Packung mit eigenem Datum bekommt einen eigenen Eintrag); **📷** dort liest das aufgedruckte MHD vom Foto (Administratoren mit AI Task, seit 5.1). **＋1** legt eine weitere Packung desselben Produkts dazu, ohne erneut zu scannen; Preis und MHD gelten dann für alle. Der passende Eintrag auf der Einkaufsliste wird abgehakt (seit 5.0). Haushaltsartikel bekommen eine ganze Packung (Stück je Packung). Unbekannte Strichcodes sammelt Larder mit dem Namen aus den Produktdatenbanken, am Ende legst du sie gesammelt an (**Als Packungen anlegen** / **als Haushaltsartikel**). Einträge dieser Produkte unter *Eingekauft – in den Vorrat?* sind damit erledigt. Ohne Kamera der App (z. B. im Browser) den Strichcode eintippen und **Hinzufügen** drücken. Seit 6.9.1 fragt **📥 Einkauf einräumen → ✍️ Von Hand** zuerst, was es ist (Packung, **Beutel**, Haushaltsartikel, Medikament): Einvakuumiertes vom Metzger wird so ein Beutel und bekommt nach dem Anlegen gleich seinen **NFC-Tag**. Eine schon angelegte Lebensmittel-Packung wird auf ihrer Karte unter **Mehr → Umwandeln in … → Beutel** zum Beutel und kann dann einen Tag bekommen. Seit 6.8 geht Ware ohne Strichcode (Obst, Brot vom Bäcker) über das Feld **Name (Obst, Brot …)** – Bekanntes kommt an seinen Platz, Neues wird wie unbekannte Strichcodes am Ende angelegt.

<p align="center"><img src="../images/dashboard-putaway-de.png" width="250" alt="Einräumen nach dem Einkauf"></p>

#### Angebrochene Packungen

**Anbrechen** auf der Karte einer Packung (Ketchup, Marmelade, H-Milch …) fragt, wohin die angebrochene Packung kommt, z. B. in die Kühlschranktür. Bei mehreren wird eine als eigener Eintrag abgetrennt. Sie ist als **🔓 angebrochen** markiert, und ihr MHD wird die Haltbarkeit **nach dem Öffnen** am neuen Ort – aus der eingebauten Tabelle mit Werten von USDA FoodKeeper (z. B. Ketchup 6 Monate im Kühlschrank, Mayonnaise 2 Monate, Senf 1 Jahr), sonst von der KI, ausdrücklich nach *nach dem Öffnen* gefragt, sonst *Haltbarkeit nach dem Öffnen* aus den Einstellungen – höchstens das aufgedruckte Datum. Der Knopf **Geöffnet** auf der Karte einer Dose arbeitet genauso und zeigt, woher der Wert kommt. Angebrochene Packungen kommen beim Strichcode-Scan und in der Bestands-Ansicht zuerst. Seit 5.6 merkt sich auch **Geöffnet** auf jeder Karte den Tag des Öffnens (einmal), die Startseite zeigt alles Angebrochene unter **🔓 Angebrochen**, und die MHD-Erinnerung sagt, wie lange etwas schon angebrochen ist (*Mayonnaise (Kühlschrank, seit 7 Wochen angebrochen): in 7 Tagen*; `opened` und `opened_days` in der Antwort von `larder.get_expiring`).

<p align="center"><img src="../images/dashboard-open-de.png" width="250" alt="Packung anbrechen"></p>

#### Füllstand und Gewichte

**⚖ Gewicht** auf der Karte einer Packung oder Dose (und im Strichcode-Dialog) zeigt, wie viel noch drin ist, und nimmt drei Gewichte (seit 7.15):

- **Wie viel ist noch drin?** Ein Antippen von **voll**, **¾**, **½** oder **¼** reicht – oder den **Rest** in Gramm eintragen oder die angebrochene Packung wiegen (**Jetzt gewogen, mit Packung**: Rest = gewogen − Leergewicht). Die Packung gilt dann als angebrochen, die Karte zeigt *🔓 Angebrochen am … · noch ≈ 600 g (60 %)*. Bei Dosen und Packungen in g/ml ist die Menge selbst der Rest. Seit 7.23.1 kannst du alles auf einmal eintragen, auch bei Packungen, die in Gramm gezählt werden: *Jetzt gewogen* bestimmt den Rest, *Gewicht mit Inhalt* und *Inhalt einer vollen Packung* gelten für die volle Packung. Liegt ein neues Gewicht bei einer geschlossenen Packung weit unter ihrer Größe, fragt Larder, ob das der Rest ist.
- **➖ Menge entnehmen** (seit 7.25, eigener Knopf daneben): *10 g* aus einer 200-g-Packung eintippen, Larder rechnet den Rest aus. Zählt als verbraucht oder weggeworfen; die erste Entnahme bricht die Packung an.
- **Drei Gewichte:** **Leergewicht** (Packung, Dose), **Gewicht mit Inhalt** und **Inhalt einer vollen Packung**. Zwei reichen, der dritte wird berechnet (*berechnet*). Wer einen dritten Wert einträgt, ersetzt den ältesten. Das Leergewicht merkt sich Larder für die nächste Packung des Produkts, bei Larder-Dosen für genau diese Dose (*gemerkt*). Der Inhalt kommt sonst aus der Packungsgröße (*Packungsangabe*). Bei Flüssigem zählt 1 ml als 1 g (Schätzwert).
- **Waage:** Ein beliebiger Sensor mit Gewicht (g, kg, lb, oz – z. B. eine ESPHome-Wägezelle unter dem Mehlbehälter) wird mit der Packung oder Dose verknüpft. Der Füllstand folgt ihm: Sensorwert − Leergewicht.
- **Mindestmenge:** *unter 300 g → Einkaufsliste*, zusätzlich zum Mindestbestand in Packungen (auch in der Produktansicht). Darunter kommt das Produkt auf seine Einkaufsliste, und `larder_running_low` wird ausgelöst (`reason: amount`, `amount`, `min_amount`) – einmal, bis wieder genug da ist.

Der Vorrat zählt angebrochene Packungen mit dem Rest (*≈ 1,6 kg*). **Gekocht** nimmt die Menge, die das Rezept braucht, aus der angebrochenen Packung oder Dose und bricht die nächste an, wenn eine nicht reicht. Der Kochdialog zeigt *⚖ nimmt 250 g, bleibt 750 g*. Löffel, Tassen und Stück rechnet Larder pro Zutat um (*2 EL Mehl ≈ 20 g*, *2 Zwiebeln ≈ 160 g*): zuerst dein Wert in der Produktansicht (**Löffel und Stück in Gramm**), dann eine kleine Tabelle. Per Sprache: *Wie viel Mehl ist noch da?* → *Von Mehl sind noch etwa 1,6 kg da – eine angebrochene Packung und eine volle.*

ESPHome-Beispiel (Wägezelle mit HX711, Ausgabe in Gramm):

```yaml
sensor:
  - platform: hx711
    name: "Mehl-Waage"
    dout_pin: GPIO4
    clk_pin: GPIO5
    unit_of_measurement: g
    update_interval: 10s
    filters:
      - calibrate_linear:
          - 120000 -> 0
          - 545000 -> 1000
```

**Bald leer.** Reicht ein Produkt mit Mindestbestand laut Prognose nur noch die *Tage bis zum nächsten Einkauf*, steht es auf der Startseite unter **⏳ Bald leer** – bevor der Mindestbestand unterschritten ist. **🛒 Einkaufsliste** setzt es auf die Liste, **✕** blendet es eine Woche aus. Mit der Einstellung *Bald leer: gleich auf die Einkaufsliste* kommt es sofort auf die Liste. Für eine Push-Nachricht gibt es den Blueprint [Bald leer und Rückrufe](kitchen.md#bald-leer-und-rückrufe) (Ereignis `larder_running_low`).

**Nach Verbrauch nachkaufen** (5.2). **🔁 Nach Verbrauch nachkaufen** neben einem Produkt in der Bestands-Ansicht setzt es auf seine Einkaufsliste, sobald es laut Verbrauch nicht mehr bis zum nächsten Einkauf reicht – auch ohne Mindestbestand und bevor einer erreicht ist. Einmal pro Einkauf: solange es auf der Liste steht (oder innerhalb der Vorlaufzeit schon eingetragen wurde), kommt es nicht noch einmal dazu. Für eigene Benachrichtigungen gibt es das Ereignis `larder_auto_reorder`.

**Von der Einkaufsliste zurück in den Vorrat.** Hakst du auf der Einkaufsliste etwas ab, das Larder dort eingetragen hat (Mindestbestand oder geleerte Dose), fragt die Startseite **🛒 Eingekauft – in den Vorrat?**. **In den Vorrat** legt ein Produkt, das schon im Vorrat ist, gleich an seinen üblichen Ort (ein Tipp, seit 5.0); nur ein neues Produkt öffnet den Packungs-Dialog mit Inhalt, Marke, Anzahl und Ort. **✕** verwirft den Hinweis.

### Einräumen: pro Produkt an seinen Platz

Seit 6.13 landet beim Einräumen nicht mehr alles an einem Ort:

- **Erst alles scannen.** Jeder Scan zeigt im Scanner und im Dialog kurz, was passiert ist (*✓ Butter → Kühlschrank · 7 gescannt*, *✓ Neu: Senf – Ort am Ende*, zweimal gescannt = 2 Stück) – auch auf Tablets ohne Vibration.
- **Am Ende: Fertig.** Seit 6.18 kommen neue Produkte gleich an ihren vorgeschlagenen Platz (auch mit *Fertig* geht nichts mehr verloren) – die TK-Ware ist in einer Minute im Gefrierschrank. Danach folgt **eine Liste** für alles Eingeräumte: bei neuen Produkten **Name** und **Art** (Lebensmittel, Haushalt, Medikament), bei allen **MHD** (mit 💡 Vorschlag aus dem letzten Kauf und 📷 zum Abfotografieren), **Preis**, **Bereich** und **Fach**. Keine Zeit? **Später** – die Startseite erinnert mit *📝 7 eingeräumt ohne MHD – jetzt ergänzen*.
- **MHD mitscannen** (seit 6.18): Trägt eine Packung einen der neuen **2D-Codes nach GS1** (DataMatrix oder QR-Code mit GS1 Digital Link), übernimmt Larder das MHD beim Scannen gleich mit (*✓ Erbsen → Gefrierschrank · 📅 2027-06-30*). Normale Strichcodes (EAN) enthalten kein Datum.
- **📸 Foto vom Einkauf** (seit 6.24, mit einer KI-Aufgabe, die Bilder liest): Einkauf auf den Tisch, ein oder mehrere Fotos – unter **📥 Einkauf einräumen → 📸 Foto** oder im Scan-Dialog mit **📸 Foto vom Einkauf**. Die KI erkennt die Produkte mit Anzahl, auch Obst, Gemüse und Brot ohne Strichcode, und nimmt den Namen eines deiner Produkte nur, wenn es eindeutig dasselbe ist. Nach der Prüfung (nächster Punkt) läuft es wie ein Scan: bekannte Produkte kommen an ihren Platz, schon Gescanntes wird mitgezählt statt doppelt; was die KI nicht sicher erkennt, ist als unsicher markiert. Das Foto geht nur an deinen KI-Dienst und wird nicht gespeichert. Sind die Ziffern unter einem Strichcode gut lesbar, nimmt Larder sie wie einen Scan – genau dieses Produkt (seit 7.6.1, nur mit gültiger Prüfziffer). Klappt es nicht, steht der Grund da (z. B. *nur Administratoren*, *Foto zu groß*, die Meldung der KI). Fotos werden vor dem Hochladen verkleinert. Seit 7.12 liest die KI auch das aufgedruckte **MHD**, wenn es auf dem Foto gut lesbar ist – seit 7.19.2 als 📸 Vorschlag zum Vergleichen statt gleich an der Packung. Unleserliches wird nie geraten; dann bleibt es beim Schätzwert oder 📷 am Datumsfeld.
- **Foto erst prüfen, dann einräumen** (seit 7.21): Nach dem Lesen steht alles in einer Liste mit Häkchen; gebucht, abgehakt und gelernt wird erst mit **📥 … einräumen**. **Verwerfen** oder Schließen lässt alles, wie es war.
  - Name, Anzahl und MHD lassen sich in der Zeile ändern. Unsicheres steht oben und ist nicht angehakt; **Vielleicht:** nennt bis zu drei deiner Produkte, **📷 Strichcode** (Home Assistant App) scannt genau für diese Zeile, 🗑 entfernt, was kein Produkt ist.
  - Das **Foto bleibt darüber sichtbar**: 🔍 zeigt das Produkt im Foto, ein Tipp auf eine Markierung die Zeile, **＋** vergrößert. Die Markierungen schätzt die KI, sie können danebenliegen. Das Foto bleibt nur im geöffneten Dialog.
  - **Einkaufsliste:** Jede Zeile sagt, ob das Produkt auf der Liste steht (oder kürzlich abgehakt wurde); darunter steht, was noch auf der Liste, aber nicht auf dem Foto ist. Die KI bekommt die Liste, damit sie Etiketten besser liest.
  - **Korrekturen merken:** Änderst du einen Namen, nimmt Larder ihn beim nächsten Mal, wenn die KI genau das Gleiche liest – auch beim Kassenbon (dort zählt die gedruckte Zeile). Was zweimal entfernt wurde, ist nicht mehr angehakt. **Mehr → 📸 Foto-Erkennung** zeigt alles Gemerkte zum Löschen.
  - Wer es wie früher möchte: **Mehr → 📸 Foto-Erkennung → Sicher Erkanntes sofort einräumen** (Administratoren, gilt für alle).
- **MHD nur mit deinem Tipp** (seit 7.19.2): 💡 (letzter Kauf oder Tabelle) und 📸 (auf dem Foto gelesen) stehen neben dem Datumsfeld und gelten erst, wenn du **… übernehmen** antippst – **Speichern** allein trägt kein vorgeschlagenes Datum ein. Vom Foto kommt ein Datum nur, wenn die KI auch den Aufdruck wörtlich lesen konnte und beides zusammenpasst; vergleiche es trotzdem mit der Packung. Aus übernommenen Schätzungen lernt Larder nichts. Liegt ein Produkt im Kühlschrank, zählt ein früherer Kauf mit mehr als 120 Tagen nicht (*Milchreis* trocken und als fertiger Becher).
- **Der passende Bereich** (seit 7.19.2): Beim Anlegen von Packungen ist der zuletzt benutzte Bereich nur noch ein Startwert. Kennt Larder das Produkt, seine Gruppe oder seine Lagerart, gilt das; Klopapier & Co. kommen dorthin, wo deine Haushaltsartikel liegen, nie in Kühl- oder Gefrierschrank. Einen Bereich, den du selbst wählst, ändert Larder nicht. **🧻 … als Haushaltsartikel anlegen** wechselt mit einem Tipp die Art.
- **Zeile korrigieren** (seit 7.19.1, in dieser Liste und unter *Zuletzt eingeräumt*, für alle im Haushalt): **−1** nimmt eine Packung zurück, **✏️** ändert den Namen (kennt Larder das neue Produkt, kommt es gleich an seinen Platz), **🗑** löscht die Zeile. Gelöschtes zählt nicht als Verbrauch, nicht als weggeworfen und nicht als Ausgabe; ein dadurch abgehakter Eintrag der Einkaufsliste ist wieder offen. **↩ Rückgängig** steht direkt daneben, etwa zwei Minuten lang. Ältere Packungen desselben Produkts bleiben unberührt.
- **Woher der Vorschlag kommt** (steht unter der Zeile):
  1. **Gruppe zuerst:** wo die meisten Produkte der [Gruppe](#gruppen-inhalt-und-grundpreis) liegen – die Gruppe schlägt das Produkt (1× Preiselbeeren im Kühlschrank, 4× im Vorratsschrank → Vorratsschrank),
  2. wo das Produkt selbst meistens liegt,
  3. wo es zuletzt lag,
  4. **laut Haltbarkeitstabelle:** Butter → Bereich mit Lagerart Kühlschrank, Mehl → Vorratsschrank, TK-Ware → Gefrierschrank, mit dem dort meistgenutzten Fach.
  **Angebrochene Packungen zählen nicht mit** – ein offenes Glas im Kühlschrank sagt nichts darüber, wo ein geschlossenes hingehört. Auch bekannte Produkte, die du scannst, gehen so an ihren Platz.
- **Haushaltsartikel erkannt:** Deo, Mundspülung, Klopapier & Co. werden als Haushaltsartikel vorgeschlagen (auch alles aus Open Beauty Facts / Open Products Facts). Schon als Packung angelegt? Die **Datenpflege** bietet **In Haushaltsartikel umwandeln** an.
- **Fach-Feld:** **✕** leert es in einem Tipp; wechselst du den Bereich, bleibt das Fach nur, wenn es dort schon benutzt wird.

### Produktbilder

Seit 6.24 zeigen Bestand, Produkt und Einkaufsliste ein kleines Bild vom Produkt: das Bild der Vorderseite aus Open Food Facts (beim Scannen eines Strichcodes; nur die Adresse wird gespeichert) oder ein **📷 Eigenes Foto** in der Produkt-Ansicht. Eigene Fotos verkleinert das Dashboard vor dem Hochladen auf etwa 320 Pixel (ein paar KB); **Foto entfernen** löscht es wieder. Wer keine Bilder will oder Platz sparen möchte: *Einstellungen → Funktionen → Produktbilder* aus – dann gibt es keine Bilder mehr, und eigene Fotos werden gelöscht.

### Gruppen, Inhalt und Grundpreis

Seit 6.11 in der **Produktansicht** (Produktname in der Bestands-Ansicht antippen):

- **📦 Gehört zu** (Administratoren): Du ordnest Produkte von Hand einer Gruppe zu, z. B. *Vollmilch* und *Fettarme Milch* der Gruppe *Milch*. Die Produkte bleiben getrennt – Larder legt nie etwas zusammen und gruppiert nichts von selbst. Seit 6.12 steht die Gruppe im **Bestand** alphabetisch einsortiert (*📦 Preiselbeeren* unter P), die Produkte der Gruppe direkt darunter eingerückt; die Gruppe hat einen **eigenen Mindestbestand** (*mindestens 2 Milch, egal welche*) und setzt dann den Gruppennamen auf die Einkaufsliste – nicht, wenn schon ein Produkt der Gruppe dort steht. Ein Rezept mit *Milch* nimmt jedes Produkt der Gruppe; nennt eine Zeile ein Produkt selbst (*Vollmilch*), gilt nur dieses. Ein Produkt, das genau wie die Gruppe heißt, gehört automatisch dazu. **Vorschläge:** Die **🧹 Datenpflege** schlägt Gruppen für Produkte mit demselben Grundwort vor (*Vollmilch* und *Fettarme Milch* → *Milch*?) – **Zur Gruppe …** gruppiert, **Nein** blendet den Vorschlag dauerhaft aus; von selbst wird nichts gruppiert.
- **📦 Gruppen** (seit 7.20, Knopf im **Bestand**): alle Gruppen mit ihren Produkten auf einer Seite. Administratoren ändern, alle anderen sehen sie.
  - ✏️ benennt um (in den Namen einer vorhandenen Gruppe: beide werden eine), ✕ nimmt ein Produkt heraus, **＋ Produkt** fügt eins hinzu. Kursive Produkte sind gerade nicht im Bestand.
  - 🗑 **löst die Gruppe auf** – die Produkte bleiben. Hat die Gruppe einen Mindestbestand, fragt Larder vorher, denn der fällt mit weg. **↩ Rückgängig** bringt alles zurück (bis zum Neustart von Home Assistant).
  - **✨ Vorschläge**: gleiche Grundwörter wie in der Datenpflege, aber alle. **✨ Mit KI suchen** findet auch Gruppen, die man am Namen nicht erkennt (*Penne*, *Fusilli* → *Nudeln*); die KI bekommt nur Produktnamen, Genuss / Hobby nur von dessen Reiter aus. Vor **Übernehmen** kannst du Häkchen und Namen ändern; Abgehaktes schlägt Larder für diese Gruppe nicht mehr vor.
  - **Abgelehnte Vorschläge** stehen unten und lassen sich einzeln oder alle wieder vorschlagen.
  - **☑ Auswählen** im Bestand: mehrere Produkte anhaken, dann **📦 In Gruppe …** oder **Aus Gruppe nehmen**.
- **🔍 Suche im Bestand** (seit 6.12): filtert nach Name, Marke und Gruppe; ein Treffer in einer Gruppe zeigt die Gruppe mit an. Daneben schaltet **▦ Spalten / ☰ Liste** (seit 6.14.1) auf großen Bildschirmen auf mehrere Spalten um; eine Gruppe bleibt dabei ein umrandeter Block über die ganze Breite.
- **⚖️ Inhalt je Stück**: was eine gezählte Packung enthält (500 g, 1 l, 6 Stück). Leer liest Larder es aus der Packungsgröße (Open Food Facts, z. B. *500 g* oder *6 x 0,33 l*). Damit zeigt die Bestands-Ansicht **≈ 1 kg** gesamt, der Preis den **Grundpreis** (*1,99 € · 3,98 €/kg*), *Preise je Laden* ebenso (*Aldi 1,79 = 3,58 €/kg*), und das Rezeptbuch warnt **⚠ nur 300 g da (500 g gebraucht)**, wenn eine Zutatenzeile mit g/kg/ml/l beginnt und zu wenig da ist.
- **➖ Menge pro Klick**: so viel nimmt **−1** (z. B. 2 Scheiben Toast, bei Dosen in Gramm auch *−100 g*). Der Knopf zeigt dann **−2** bzw. **−100 g**. *Gekocht* und *Ersetzt* nehmen weiterhin eins.
- **Stück je Packung** gibt es seit 6.11 auch für Lebensmittel-Packungen (eine Kiste = 6 Flaschen): Larder zählt dann Stück (−1 und Mindestbestand in Stück), die Einkaufsliste rechnet in Packungen (*Wasser (2 Packungen)*), Einräumen legt eine ganze Packung an. Seit 6.16 gibt es das Feld auch beim Anlegen (*2 × 5*) und beim Einräumen neuer Produkte; aus Open Food Facts wird es nur vorbelegt, wenn die Packungsgröße eindeutig Stück nennt (*5 x 21 g*). Beispiele: [Packungen mit mehreren Stück](gut-zu-wissen.md#packungen-mit-mehreren-stück).

### Rückrufwarnungen

<p align="center"><img src="../images/dashboard-alerts-de.png" width="250" alt="Rückrufwarnung und Bald leer"></p>

Alle 6 Stunden holt Larder die öffentlichen Rückrufe von [lebensmittelwarnung.de](https://www.lebensmittelwarnung.de) (Portal der Bundesländer und des BVL) der letzten 30 Tage und gleicht sie mit Dosen, Beuteln und Packungen ab. Ein Treffer braucht den **Strichcode**, oder **Marke und ein Wort des Inhalts**, oder – ohne Marke – **alle Wörter** eines mehrteiligen Inhalts. Die Warnung steht dann ganz oben auf der Startseite: Produkt, Grund, wo es im Vorrat liegt und woran Larder es erkannt hat, mit Link zur Originalmeldung. **Gelesen** blendet sie dauerhaft aus. Auch die Karte des Eintrags zeigt den Hinweis.

**Haushaltsartikel (seit 4.1):** Sobald es Haushaltsartikel gibt, holt Larder zusätzlich den Feed aller Produkttypen (Kosmetik, Bedarfsgegenstände, Baby- und Kinderprodukte, Mittel zum Tätowieren) und gleicht Haushaltsartikel mit diesen Meldungen ab. Lebensmittel werden weiter nur mit Lebensmittel-Meldungen verglichen.

Ein Treffer ist ein Hinweis, keine Gewissheit: Charge und MHD stehen in der Originalmeldung, bitte dort prüfen. Abgerufen wird nur der öffentliche Feed, Larder sendet keine Daten. Ausschalten oder auf ein Bundesland beschränken in den [Einstellungen](reference.md#einstellungen); als Push mit dem Blueprint [Bald leer und Rückrufe](kitchen.md#bald-leer-und-rückrufe) (Ereignis `larder_recall`).

### Inventur

**Mehr → 📋 Inventur** (für alle im Haushalt) geht einen Bereich oder ein Fach darin durch, **📋 Inventur starten** oben in der [Fach-Ansicht](scanning.md#fächer) genau dieses Fach – am Ende landest du wieder dort. Beide zeigen seit 7.25 dieselbe Zeile, ein Fach lässt sich also auch ohne Inventur in Ordnung bringen:

- **− Zahl ＋** – so viel ist wirklich da; bei Dosen, Packungen in Gramm und angebrochenen Packungen die Restmenge in g oder ml. Gebucht wird erst, wenn du sagst, was war.
- **Weniger da?** **Verbraucht**, **🗑 Weggeworfen** oder **✗ War nie da** (falsch gezählt). Nur die ersten beiden zählen als Verbrauch und in der Statistik. Mit **Was fehlt, ist …** legst du das für die ganze Inventur fest.
- **Mehr da?** **✓ Gefunden**, oder **📅 Anderes MHD / Preis**: Dann wird daraus eine eigene Packung. Beides zählt als eingeräumt, aber nicht als frisch gekauft, die gelernte Haltbarkeit bleibt also richtig.
- **✓** (nur Inventur) – stimmt. Ein Tipp auf *✓ stimmt* nimmt den Haken wieder weg.
- **Das MHD** steht in der Zeile, Abgelaufenes ist markiert; antippen ändert es, auch per **📷**.
- **⋯** – alles Weitere: **➖ Menge entnehmen**, **↔ Woanders**, **⚖ Gewicht**, **Öffnen**, **🗑 Weg**.

Über der Liste:

- **📷 Scannen** (Home Assistant App) zählt: dreimal scannen sind drei Stück, die Zeile zeigt *2 von 3 gezählt*, und **Nur 2 da** übernimmt das. Der Scanner bleibt offen; was eine Antwort braucht, fragt Larder danach: Liegt das Produkt laut Larder woanders, kannst du es **hierher umbuchen** oder **zusätzlich eintragen**, Unbekanntes legst du gleich an. QR-Codes und NFC-Tags haken ab.
- **☑ Auswählen** lagert mehrere Einträge auf einmal um, von jedem auch nur einen Teil. Dosen lagern nur Administratoren um.
- **＋ Fehlt hier** trägt ein, was da ist, aber nicht in Larder steht: ein bekanntes Produkt (Marke, Größe, Strichcode und Preis kommen mit) oder ein neues.

Jede Buchung lässt sich in der Meldung mit **↩ Rückgängig** zurücknehmen. **🏷 Fach-Tag** gibt dem Fach einen eigenen [NFC-Tag oder ein QR-Etikett](scanning.md#fächer): Später scannen öffnet das Fach, um etwas zu entnehmen oder die Inventur zu starten.

**Abschließen (seit 7.26)**

- **Fertig** fragt zuerst nach allem, was nicht geprüft wurde – für alle auf einmal oder einzeln: *ist doch da*, *verbraucht*, *weggeworfen*, *war nie da*, *liegt woanders* oder *offen lassen*. Nur halb Gezähltes (*2 von 3 da*) wird mit dieser Zahl gebucht.
- Dann kommt die **Zusammenfassung**: jede Abweichung mit *erwartet → gezählt*, wer sie gebucht hat und dem Wert, wenn der Preis bekannt ist.
- **↩ Ganze Inventur rückgängig** nimmt alle Buchungen zurück. Was inzwischen anders ist, bleibt und wird genannt; geänderte MHDs bleiben. Das geht auch später unter **Letzte Inventuren** (die letzten fünf, 30 Tage lang), für alle, die mitgezählt haben, und für Administratoren.

**Pause und zu zweit (seit 7.26).** Home Assistant merkt sich die offene Inventur: **⏸ Pause** oder einfach die Seite verlassen und später weitermachen, auch auf einem anderen Gerät. Öffnen zwei Personen dasselbe Fach, zählen sie gemeinsam; jede sieht sofort, was die andere abgehakt hat (*✓ stimmt · Anna*). Solange eine Inventur offen ist, erinnert die Startseite daran. Unberührt verschwindet sie nach 30 Tagen.

**Alle Fächer (seit 7.26)** stehen unter **Mehr → 📋 Inventur** mit der Zahl der Einträge und dem Tag der letzten Prüfung, **fällige** zuerst (nie oder seit vier Wochen nicht geprüft). Antippen startet die Inventur. Genuss-Fächer sehen dort nur die, die sie sehen dürfen; als *Inventur der Woche* werden sie nie vorgeschlagen.

<p align="center"><img src="../images/dashboard-stocktake-de.png" width="250" alt="Inventur"></p>

**Inventur im Rhythmus (seit 6.26).** **Fertig** merkt sich pro Fach, wann es geprüft wurde. Jede Woche ist ein Fach dran: das, das am längsten nicht geprüft wurde (nie geprüfte zuerst; in den letzten vier Wochen geprüfte nie). Die Startseite zeigt *📋 Inventur der Woche: Gefriertruhe · Schublade 2 (vor 42 Tagen geprüft)* – antippen startet genau diese Inventur, **Diese Woche nicht** blendet die Zeile bis Montag aus. Samstags um 10 Uhr kommt das Ereignis `larder_stocktake_due`; der Blueprint **Larder – stocktake of the week** macht daraus eine Push, deren Knopf die Inventur des Fachs öffnet. `larder.get_stocktake_due` liefert das fällige Fach für eigene Automationen.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fstocktake_due.yaml)

**Inhaltsliste drucken (seit 6.26).** **📄 Liste drucken** im Fach-Dialog oder **Mehr → 📄 Inhaltsliste drucken** (ein Fach, ein ganzer Bereich oder alles) öffnet eine A4-Seite mit Inhalt, Menge und MHD, je Fach eine Tabelle mit ein paar leeren Zeilen und einer ✓-Spalte. Ausgedruckt an der Gefriertruhe trägt man Neues bis zum nächsten Druck von Hand ein. **🖨 Drucken** im Browser druckt oder speichert als PDF.

## Haushaltsartikel

Seit 4.0 verwaltet Larder auch Dinge ohne Haltbarkeitsdatum: Klopapier, Küchenrolle, Waschmittel, Spülmaschinentabs, Batterien, Zahnpasta. **＋ → 🧻 Haushaltsartikel** legt sie an, von Hand oder mit **📷 Strichcode scannen** (siehe unten).

- **Kategorien (seit 6.13 erweitert).** Larder ordnet nach Wort und Marke zu: 🧻 Papier (Klopapier, Hakle, Zewa), 🤧 Taschentücher (Tempo), 🪥 Zahnpflege (Zahnpasta, Listerine, Odol), 🧴 Körperpflege (Deo, Nivea, Rexona), 🧽 Putzen & Spülen (Fairy, Somat, Finish), 🧺 Waschen (Persil, Lenor), 🔋 Batterien, 🧰 Werkzeug & Bürobedarf (Klebeband, Tesa, Schrauben, Stifte); der Rest ist 🏷️ Sonstiges. Haushaltsartikel und Medikamente werden **✅ aufgebraucht**, nicht gegessen.
- **Stück und Packungen.** Pro Produkt eine Zeile mit der Anzahl **Packungen**, den **Stück je Packung** und einem Namen für das Stück (z. B. 2 × 8 *Rollen*). Larder zählt **Stück**: **−1** entnimmt eine Rolle, die Inventur zählt Rollen, und auch der **Mindestbestand gilt in Stück**. Bestands-Ansicht und Karte zeigen beides, z. B. *12 Rollen · 1,5 Packungen*.
- **Einkaufsliste in Packungen.** Sinkt der Bestand unter das Minimum, kommt die nötige Anzahl Packungen (aufgerundet) auf die Einkaufsliste: *Klopapier (Zewa, 2 Packungen)*. Abgehakt erscheint es auf der Startseite unter **Eingekauft** und öffnet den Haushalts-Dialog mit der Packungsgröße.
- **Datum optional (seit 4.4).** Haushaltsartikel brauchen kein Datum, können aber eins haben (z. B. Sonnencreme, Batterien): **Ablaufdatum (optional)** auf der Karte oder im Anlegen-Dialog. Mit Datum erscheinen sie unter *läuft bald ab* im Haushalts-Abschnitt der Startseite, mit der längeren Vorwarnung wie bei [Medikamenten](#medikamente-apotheke). **Haltbar nach dem Öffnen (Monate)** auf der Karte ist das Tiegel-Symbol (*12M*): **Anbrechen** setzt das Datum dann auf höchstens diese Frist. Haushaltsartikel tauchen nicht in der täglichen Zusammenfassung, bei Rezepten oder in der Lebensmittel-Statistik auf; *reicht noch …*, *bald leer*, Preise und Wert funktionieren wie bei Packungen.
- **Strichcode.** Kennt Open Food Facts einen Strichcode nicht, fragt Larder auch die Schwester-Datenbanken **Open Beauty Facts**, **Open Products Facts** und **Open Pet Food Facts**. Ein dort gefundenes Produkt wird als Haushaltsartikel angeboten.
- **Umwandeln.** Eine Packung, die eigentlich ein Haushaltsartikel ist (oder umgekehrt), wandelst du mit **→ Haushaltsartikel** / **→ Lebensmittel-Packung** unten auf ihrer Karte um. Automatisch wird nichts umgewandelt.
- **Regelmäßig wechseln (seit 4.6).** Für Verbrauchsmaterial wie Wasserfilter, Staubsaugerbeutel oder Zahnbürstenköpfe legt **Wechseln alle (Wochen)** auf der Karte ein Intervall fest – seit 6.31 auch gleich beim Anlegen (**🔁 Wechseln alle**, in Wochen oder Monaten) und mit allem Weiteren unter [Wechsel](#wechsel). Die Karte zeigt, wann es fällig ist; **🔁 Gewechselt** entnimmt ein Stück und startet das Intervall neu. Ab einer Woche vorher steht es im Haushalts-Abschnitt der Startseite unter **🔁 Bald wechseln**, mit demselben Knopf. Am Fälligkeitstag wird einmal das Ereignis `larder_replace_due` ausgelöst (auch im [Blueprint für Bald leer und Rückrufe](kitchen.md#bald-leer-und-rückrufe)).
- **Box mit Code, z. B. für Hygieneartikel.** Haushaltsartikel kommen nicht in eine Dose, sondern in ein **Fach**: Binden und Tampons z. B. im Bereich *Bad* mit dem Fach *Hygienebox*. In der Fach-Ansicht (**Vorrat → Bereiche → Bad → Hygienebox**) verknüpft **🏷 Fach-Tag** einen NFC-Sticker oder druckt einen QR-Code für die Box ([Fächer](scanning.md#fächer)). Ein Scan an der Box zeigt alles, was darin liegt, **−1** nimmt ein Stück; Mindestbestand und Einkaufsliste laufen wie gewohnt. Mehrere Produkte in einer Box gehen, und das Etikett bleibt gültig, auch wenn sich der Inhalt ändert.
- **Statistik** (seit 4.1): Verbrauch und Ausgaben je Monat, je Produkt und gesamt, auf der Haushalts-Seite der [Statistik](dashboard.md#statistik). **Rückrufwarnungen** für Kosmetik und Bedarfsgegenstände, siehe [Rückrufwarnungen](#rückrufwarnungen). **Eine eigene Einkaufsliste**, siehe [Einkaufsliste](kitchen.md#einkaufsliste).

**Lebensmittel | Haushalt.** Die Seiten **Vorrat**, **Bereiche**, **Kategorien** und die **Bestands-Ansicht** haben oben einen Umschalter und zeigen jeweils eine Seite; das Gerät merkt sich die Wahl. Die **Startseite** zeigt beides in zwei Abschnitten: *Lebensmittel* (läuft bald ab, bald leer, eingekauft, mal wieder, Auftauen, Wochenplan) und *Haushalt* (läuft bald ab, bald wechseln, bald leer, eingekauft).

<p align="center">
<img src="../images/dashboard-household-de.png" width="250" alt="Haushaltsartikel auf der Seite Vorrat">
<img src="../images/dashboard-household-add-de.png" width="250" alt="Haushaltsartikel anlegen">
<img src="../images/dashboard-household-stock-de.png" width="250" alt="Vorrat an Haushaltsartikeln">
</p>

### Batterien & Akkus

Seit 6.22 unter **Mehr → 🔋 Batterien, Akkus & Wechsel** (wenn Haushaltsartikel eingeschaltet sind):

- **Vorrat nach Typ:** Batterien legst du als Haushaltsartikel an. Den Typ erkennt Larder am Namen (*Varta AA 8er*, *Mignon*, *CR 2032*, *9V-Block*); falsch erkannt oder ohne Typ im Namen stellst du ihn am Produkt ein. Pro Typ siehst du, wie viele Stück da sind, aus welchen Produkten und in wie vielen Geräten er steckt. **Mindestens** pro Typ: darunter kommt *Batterien AA* einmal auf die Haushalts-Einkaufsliste.
- **Geräte mit Batterie:** Larder nutzt die Batterie-Sensoren, die Home Assistant schon hat (Zigbee, Z-Wave, Bluetooth …). Pro Gerät stellst du **Typ und Anzahl** einmal ein; kennt eine andere Integration sie (z. B. *Battery Notes*), werden sie übernommen (*erkannt*). Unter **Hinweis unter** (Standard 20 %) steht das Gerät oben, rot, und auf der Startseite erscheint **🔋 2 Geräte brauchen Batterien**. **🔋 Gewechselt** nimmt die Batterien aus dem Vorrat und merkt sich das Datum; fehlen welche, stehen sie auf der Einkaufsliste. Für eine Push gibt es seit 6.28 den Blueprint **Larder – batteries & rechargeables** (Ereignisse `larder_battery_low` und `larder_charge_due` mit fertigem Titel, Text und Link), Aktion `larder.battery_replaced` für Automationen.
- **Akkus:** Kamera-Akkus, Akkuschrauber, Eneloops – mit **Laden alle … Tage**. Ist das Laden fällig, zeigt die Startseite **🔌 1 Akku laden**; **⚡ Geladen** merkt sich das Datum und zählt die Ladezyklen. Ereignis `larder_charge_due`, Aktion `larder.charged` (Name des Akkus) – z. B. für einen NFC-Tag an der Ladestation.
- **Stand eintragen** (seit 6.24): Im Bearbeiten-Dialog (✏️) eines Akkus stehen **Zuletzt geladen** (Datum) und **Zustand** (geladen/leer) – für Akkus, die du mit ihrem echten Stand anlegst.
- **Akku-Boxen** (seit 6.23): Ein Akku-Eintrag kann einen **Typ** und eine **Stückzahl** haben – *Box 1: 12 × AA*. Er ist *geladen* oder *🪫 leer*: **🪫 Leer** nach dem Benutzen, **⚡ Geladen** nach dem Laden. Unter *Vorrat nach Typ* steht dann z. B. *12 Akkus (8 geladen)*.
- **NFC-Tag für einen Akku** (seit 6.23): Einen neuen Tag scannen – Larder fragt, wofür er ist – und unter **🔌 Als Akku** einen Akku wählen oder neu anlegen (*Akkuschrauber*, *Box 1*). Ab dann bekommt das Handy, das ihn scannt, eine Push *🔌 Akkuschrauber – Geladen?* mit **⚡ Geladen** und **🪫 Leer**; ein Tipp auf die Push öffnet *Batterien & Akkus*. Ereignis `larder_rechargeable_scanned`. **✕ 🏷** am Akku entfernt den Tag wieder.

- **Code des Akkus selbst** (seit 6.31): Im Bearbeiten-Dialog (✏️) liest **📷 Code scannen** einen Code, den der Akku schon hat – z. B. den kleinen Data-Matrix-Code mit der Seriennummer auf einem Werkzeug-Akku (Einhell Power X-Change, Bosch, Makita …). Ein Scan im Dashboard öffnet dann gleich *Geladen oder leer?*. Welche Codes gehen: [Scannen: welche Codes Larder versteht](gut-zu-wissen.md#scannen-welche-codes-larder-versteht).

### Wechsel

Seit 6.31 im selben Dialog, der jetzt **Mehr → 🔋 Batterien, Akkus & Wechsel** heißt: alles, was regelmäßig gewechselt, getauscht oder geprüft werden muss – **auch ohne Vorrat**.

- **＋ Wechsel**: *Wasserfilter*, *Kaffeemaschine entkalken*, *Rauchmelder testen*, *Klimaanlage Filter*. **Alle … Wochen oder Monate** und **Zuletzt gewechselt**. Gibt es ein gleichnamiges Produkt im Vorrat, nimmt **🔁 Gewechselt** ein Stück davon; sonst merkt es sich nur das Datum.
- **Verlauf**: Jeder Wechsel wird mit Datum und wer es war gespeichert; die Zeile zeigt z. B. *5× gewechselt, im Schnitt alle 49 Tage*.
- **Code oder NFC-Tag** am Gerät oder am Filtergehäuse: **📷 Code scannen** im Bearbeiten-Dialog übernimmt einen QR-Code, Strichcode oder den Code, den das Gerät schon hat. Ein Scan im Dashboard fragt dann **Heute gewechselt?** – ein Tipp, fertig. Einen neuen NFC-Tag ordnest du wie bei Akkus zu (Tag scannen → **🔌 Als Akku oder 🔁 Wechsel**); das Handy bekommt dann eine Push mit **🔁 Gewechselt** (Ereignis `larder_change_scanned`).
- **Sensor statt Kalender**: Ein Sensor aus Home Assistant macht den Wechsel fällig, wenn ein Wert erreicht ist – **bei höchstens** 5 (*Filter-Rest in %* beim Saugroboter), **ab** einem Wert, oder **alle** 2000 seit dem letzten Wechsel (*Wasserzähler in l*, *Tassenzähler*). Das Intervall bleibt als Rückfall, falls der Sensor ausfällt; ein Wechsel ohne Intervall geht auch.
- **Erinnerung**: Ab einer Woche vorher steht es auf der Startseite unter **🔁 Bald wechseln**. Am Fälligkeitstag (bzw. wenn der Sensor den Wert erreicht) kommt einmal das Ereignis `larder_replace_due` – der Blueprint **Larder – batteries, rechargeables & changes** schickt daraus eine Push mit **🔁 Gewechselt** direkt in der Benachrichtigung.

<p align="center"><img src="../images/dashboard-batteries-de.png" width="250" alt="Batterien, Akkus & Wechsel"></p>

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fbattery_alerts.yaml)

## Medikamente (Apotheke)

Seit 4.4 haben Medikamente einen eigenen Bereich, **Apotheke** (💊), neben Lebensmitteln und Haushalt. **＋ → 💊 Medikament** legt sie mit **Verfallsdatum**, Anzahl (Packungen) und Preis an.

- **Längere Vorwarnung.** Medikamente gelten früher als *läuft bald ab* als Lebensmittel: standardmäßig **60 Tage** vor dem Verfallsdatum (Einstellung *„Läuft bald ab“ für Medikamente, Haushalt und Gutscheine*). Sie stehen dann auf der Startseite im Abschnitt **💊 Apotheke**, nicht in der täglichen Zusammenfassung, bei Rezepten oder in der Lebensmittel-Statistik.
- **Eigene Orte und Liste.** Bereiche mit dem Label `Larder: Apotheke` (oder `Larder: Pharmacy`), z. B. der Arzneischrank oder der Verbandskasten im Auto, werden nur für Medikamente angeboten, siehe [Lebensmittel, Haushalt oder Apotheke](#lebensmittel-haushalt-oder-apotheke). Eine eigene Standard-Einkaufsliste (*Einkaufsliste für Medikamente*), z. B. *Apotheke*.
- **Nach dem Öffnen.** **Anbrechen** auf der Karte (oder im Strichcode-Dialog) markiert eine Packung als angebrochen. Steht auf ihrer Karte *Haltbar nach dem Öffnen (Monate)*, wird das Verfallsdatum der kürzere Wert aus aufgedrucktem Datum und dieser Frist, z. B. Augentropfen 1 Monat.
- **Kategorien:** Schmerz & Fieber, Erkältung, Magen & Darm, Wunde & Verband, Allergie, Vitamine & Mineralstoffe, Sonstige.
- Mindestbestand, *bald leer*, Umräumen und Inventur funktionieren wie bei Packungen. Rückrufwarnungen von lebensmittelwarnung.de decken Medikamente nicht ab, deshalb wird dort nichts abgeglichen.

## Gutscheine

Seit 4.8 verwaltet Larder **Gutscheine**, damit keiner verfällt. **＋ → 🎟️ Gutschein** legt einen an: **Laden oder Name**, **Wert**, **gültig bis**, Ort (Bereich und Fach, z. B. *Arbeitszimmer · Schreibtischschublade*) und optional der **Code**. Mit eingerichteter KI-Aufgabe füllt **📷 Vom Foto lesen** das aus einem Foto des Gutscheins aus (seit 4.9; bitte prüfen, den Code nur für Administratoren).

- **Eigene Seite.** Sobald es einen Gutschein gibt, hat der Umschalter auf der Seite **Vorrat** zusätzlich **🎟️ Gutscheine**; über den Kacheln steht, wie viele es sind, welcher Wert offen ist und was in den letzten 12 Monaten verfallen oder eingelöst wurde.
- **Erinnerung.** Gutscheine warnen so früh wie Medikamente (standardmäßig 60 Tage, Einstellung *„Läuft bald ab“ für Medikamente, Haushalt und Gutscheine*): Die Startseite hat einen Abschnitt **🎟️ Gutscheine**, und die [Medikamenten-Erinnerung](kitchen.md#ablaufende-medikamente) nennt sie mit (*„der Gutschein Thalia über 25 Euro“*), im Blueprint abschaltbar.
- **Einlösen.** Antippen öffnet den Gutschein: **Teilweise einlösen** senkt den Restwert (*15 € von 25 € übrig*), **Ganz eingelöst** entfernt ihn, **Verfallen** entfernt ihn als verloren (sein Wert zählt als verfallen). **Bearbeiten** ändert Wert, Datum und Code.
- **Der Code** steht nie im Zustand der Entität (den könnte jeder Benutzer lesen): Nur Administratoren tragen ihn ein und sehen ihn (**Code anzeigen**).
- Gutscheine dürfen in jedem Bereich liegen und gehören nicht zu Einkaufslisten, Bestand, Rezepten, Rückrufwarnungen, Notvorrat oder Statistik.

<p align="center">
<img src="../images/dashboard-vouchers-de.png" width="250" alt="Gutscheine">
<img src="../images/dashboard-voucher-de.png" width="250" alt="Ein Gutschein">
</p>

## Bereiche und Labels

Jede Dose gehört zu einem **Bereich** von Home Assistant (dem Bereich ihres Geräts). Der Bereich sagt der Schätzung, wo das Essen lagert, und gruppiert das Dashboard. Ändern kannst du ihn direkt auf der Karte der Dose im Dashboard.

**Bereiche im Dashboard verwalten** (Administratoren): auf der Seite **Bereiche** legt **＋** einen neuen Bereich an, **✏️** schaltet ins Bearbeiten. Dann stehen dort alle Bereiche von Home Assistant; antippen, um einen umzubenennen, seine **Lagerart** zu wählen oder sein **Larder-Label** `Larder: …` zu ändern (andere Labels des Bereichs bleiben). Seit 6.7 zeigt der Bearbeiten-Modus je Bereich, als was Larder ihn **erkannt** hat (*❄️ Kühlschrank*, *🥶 Gefrierschrank*, *🗄️ Vorrat* … oder *❓ Lagerart nicht erkannt*); im Dialog wählst du unter **Lagerart** *Automatisch* oder selbst Kühlschrank, 0-°C-Fach, Gefrierschrank oder Vorrat (ungekühlt). Die Wahl gilt wie ein Label `Storage: …` – nur ein Temperatursensor des Bereichs zählt mehr – und bestimmt das geschätzte MHD, was zuerst verbraucht wird und wohin **🧊 Einfrieren** legt. Aus *Nutzung* wurde **Für** (Lebensmittel, Haushalt, Apotheke). **Neues Label …** legt gleich ein Label `Larder: <Name>` an; die Grenzen aus der Vorlage unten trägst du in Home Assistant in seine Beschreibung ein. **In Home Assistant öffnen** führt zur Seite des Bereichs (Bild, Etage, Löschen). Bereiche mit Larder-Label erscheinen auch, solange noch keine Dose darin steht.

**Welche Bereiche das Dashboard anbietet.** Bei vielen Bereichen wird die Auswahl lang. Gib den Bereichen, die du für Vorräte nutzt, eine **Beschriftung** (ein Label), deren Name `Larder` ist oder mit `Larder:` beginnt (Einstellungen → Bereiche, Beschriftungen & Zonen → Bereich öffnen → Beschriftungen). Das Dashboard bietet dann nur diese Bereiche an, im Auswahlfeld und im Hinzufügen-Dialog. Der aktuelle Bereich einer Dose bleibt immer in ihrer Liste. Hat kein Bereich ein solches Label, werden alle Bereiche gezeigt.

**Empfohlen:** ein Label pro Art von Lagerort, benannt z. B. `Larder: Gefrierschrank`, `Larder: Kühlschrank`, `Larder: 0 °C`, `Larder: Vorrat` (die Lagerart steht zusätzlich in der Vorlage unten), mit der Vorlage unten in der Beschreibung. Ein Label pro Bereich reicht. In ein einfaches Label `Larder` gehören keine Grenzen: Das teilen sich alle Vorrats-Bereiche.

### Bilder von Bereichen und Fächern

Seit 7.8 zeigt Larder das **Bild eines Bereichs** aus Home Assistant (Einstellungen → Bereiche → Bereich bearbeiten → Bild) auf der Bereichs-Kachel, in der Zeile und neben dem Bereichs-Filter – z. B. deinen Gefrierschrank als Foto. Larder speichert dafür nichts selbst.

**Fächer** gibt es nur in Larder, deshalb haben sie ein eigenes Foto: Fach öffnen (Seite **Fächer** oder 🏷 an einer Fach-Überschrift) → **📷 Foto vom Fach** (Administratoren). Das Foto wird im Browser verkleinert und in Home Assistant gespeichert (`larder_place_photos`) – es geht nicht ins Internet und hängt nicht am Schalter *Produktbilder*. Es steht auf der Fach-Kachel, im Fach-Dialog und klein auf den Fach-Vorschlägen beim Einräumen, Befüllen und Verschieben – so siehst du auf einen Blick, welche Schublade gemeint ist. *Foto entfernen* nimmt es wieder weg.

### Lebensmittel, Haushalt oder Apotheke

Ein Bereich kann für Lebensmittel, für Haushaltsartikel oder für beides genutzt werden. Gesteuert wird das über ein **zusätzliches** Label neben dem Lagerart-Label:

| Labels des Bereichs | Angeboten für |
|---|---|
| kein Larder-Label | nicht angeboten (wie bisher, sobald irgendein Bereich ein Larder-Label hat) |
| `Larder` oder ein Lagerart-Label wie `Larder: Gefrierschrank` | alles (Lebensmittel, Haushalt, Apotheke) |
| zusätzlich `Larder: Haushalt` (oder `Larder: Household`) | nur Haushalt |
| zusätzlich `Larder: Lebensmittel` (oder `Larder: Food`) | nur Lebensmittel |
| zusätzlich `Larder: Apotheke` (oder `Larder: Pharmacy`), seit 4.4 | nur Medikamente |
| zusätzlich `Larder: Genuss` (oder `Larder: Hobby`, `Larder: Leisure`), seit 7.8.1 | alles, aber **ausgeblendet** (Genuss / Hobby) |

#### Genuss / Hobby

**Genuss / Hobby** (seit 7.8.1) ist für besondere Vorräte wie Tabak (Shisha, Zigarren), den Weinkeller oder Spirituosen (Rum, Whisky, Craft Beer). Was in so einem Bereich liegt, ist **standardmäßig ausgeblendet**: nicht in Vorrat, Übersichten, *läuft bald ab*, Erinnerungen, Kalender, Karten, Rezepten und Sprachantworten. Wer es sehen darf, findet es auf dem eigenen Reiter **🍷 Genuss** (Lager, Bereiche, Fächer, Vorrat). Wer das darf, stellst du beim Bereich unter **Genuss / Hobby sehen** ein: **nur Administratoren** (Standard) oder **alle im Haushalt** – nur dann antwortet auch die Sprachsteuerung dazu (Satelliten wissen nicht, wer spricht). Ausgeblendet wird pro Bereich: Rotwein zum Kochen in der Vorratskammer bleibt ganz normal sichtbar und zählt für Rezepte. Ein MHD braucht es dort nicht: Die Datenpflege fragt für Genuss-Bereiche nicht nach MHD oder Haltbarkeits-Art (seit 7.12). Hinweis: Home Assistant kennt keine Rechte pro Entität – in den Entwicklerwerkzeugen sind die Entitäten weiter für alle lesbar; Larder blendet sie nur in seinen eigenen Ansichten aus. Eine eigene Einkaufsliste für alles daraus: Einstellung **Einkaufsliste für Genuss / Hobby** (seit 7.13, [Einkaufsliste](kitchen.md#einkaufsliste)); einzelne Produkte bekommen ihre Liste wie jedes Produkt über **Einkaufsliste** auf der Karte. Beim Einräumen von Packungen mit Gramm: Anzahl × Inhalt einer Packung, z. B. **2 × 200 Gramm** – so kennt Larder die Größe pro Stück und zeigt die Gramm im Vorrat.

Die Labels für **Für** (Nutzung) haben keine Beschreibung; Temperatur und max. Lagerzeit bleiben im Lagerart-Label (Vorlage unten). Die Nutzung stellst du im Dashboard ein: **Bereiche → ✏️ →** Bereich antippen **→ Für**. Larder legt das Label an, wenn es gebraucht wird.

> **Umstieg auf 4.0 (Breaking Change).** Solange du die Nutzung nicht zuordnest, wird jeder Larder-Bereich für Lebensmittel und Haushalt angeboten: Es verschwindet nichts, aber Haushaltsartikeln würde auch der Gefrierschrank angeboten. Nach dem Update schlägt ein Reparaturhinweis **Larder 4.0: Bereiche für Lebensmittel und Haushalt zuordnen** (und beim Bearbeiten der Bereiche der Knopf **Nutzung automatisch zuordnen**) die eindeutigen vor: Gefrierschrank, Kühlschrank und 0-Grad-Fach → Lebensmittel; Bad, Hauswirtschaftsraum, Waschküche → Haushalt. Es werden **nur Labels hinzugefügt**; bestehende Labels und ihre Beschreibungen bleiben unverändert. Alles andere bleibt *Lebensmittel und Haushalt*, bis du es änderst.

<p align="center">
<img src="../images/dashboard-household-areas-de.png" width="250" alt="Bereiche für Haushaltsartikel">
<img src="../images/dashboard-area-scope-de.png" width="250" alt="Bereich bearbeiten: Lagerart und Nutzung">
</p>

### Vorlage für das Bereichs-Label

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

## Dosen befüllen

<p align="center"><img src="../images/fill-dialog-de.png" width="560" alt="Dialog Dose befüllen"></p>

Eine leere Dose zeigt den Button **Befüllen**. Er öffnet einen kleinen Dialog: **Inhalt** (mit Vorschlägen aus früheren Eingaben, neueste zuerst, danach deine gemerkten Schätzungen), **Menge und Einheit** (optional), **Vakuum**, **Eingelagert am** (seit 6.8 nur das Datum, vorbelegt mit heute), optional ein **MHD** und **MHD automatisch schätzen** (nur wenn die Schätzung aktiv und das MHD leer ist; ein Hinweis sagt: *leer lassen – Larder schätzt*). Seit 6.8 fragt der Dialog beim ersten Mal **Hast du ein Vakuumiergerät?** – *Nein* schaltet die Vorbelegung aus und nimmt leeren Dosen den Haken; der Knopf **Strichcode** (früher *EAN*) scannt gekaufte Ware. **Speichern** setzt alles und schätzt das MHD.

**Gekaufte Ware:** In der Home Assistant App scannt der Knopf **EAN** neben dem Inhalt den Strichcode auf der Packung und trägt den Produktnamen aus [Open Food Facts](https://de.openfoodfacts.org) ein (freie Produktdatenbank, braucht Internet). Marke, Packungsgröße, EAN und die [Nährwerte](#nährwerte) werden mit übernommen. Das MHD steht auf der Packung; trag es im Dialog ein. Nichts gefunden oder offline: Inhalt wie gewohnt eintippen.

**Inhalt per Foto:** Mit eingerichteter [KI](best-before.md#ki-optional) macht **📷** neben dem Inhalt ein Foto vom Essen (oder nimmt eins aus der Galerie) und trägt ein, was die KI erkennt, z. B. „Gulasch mit Kartoffeln“. Kurz prüfen und ggf. korrigieren.

### Behältergrößen

<p align="center"><img src="../images/dashboard-sizes-de.png" width="250" alt="Behältergrößen"></p>

Eine Dose kann eine **Größe** haben (Feld **Größe** auf ihrer Karte, freier Text wie `1 l` oder `500 ml`). Sie steht auf Kachel und Karte.

- **Feste Größe** (Standard): Die Größe gehört zur Dose.
- **variabel**: für Deckel, die auf Behälter verschiedener Größe passen (z. B. Zwilling, wo der Code auf dem Deckel sitzt). Die Größe wird bei jeder Befüllung im Befüll-Dialog gewählt; vorgeschlagen wird die zuletzt benutzte Größe dieses Deckels.
- **Lose Behälter:** Unter **Mehr → 📏 Behältergrößen** trägst du ein, wie viele Behälter je Größe du für die variablen Deckel hast, z. B. 4 × 1 l, 2 × 2 l.
- **Freie Behälter:** Die Seite Vorrat zeigt *Leere Dosen: 3 × 1 l, 1 × 0,5 l* (bis 6.7 *Frei: …*): leere Dosen mit fester Größe plus die losen Behälter, die gerade nicht mit einem variablen Deckel befüllt sind. Antippen öffnet die Größen.

### Vorkochen

<p align="center"><img src="../images/dashboard-batch-de.png" width="250" alt="Vorkochen"></p>

**Mehr → 🍲 Vorkochen** (Administratoren) teilt ein Gericht auf mehrere leere Dosen auf: **Gericht** und **Menge insgesamt** (Portionen, ml, g oder Stück) eintragen und die Dosen anhaken. Bei Millilitern wählt **Passende vorschlagen** nach Größe die wenigsten Dosen, die die Menge fassen; variable Deckel bekommen eine Größe aus den freien losen Behältern. Die Menge wird aufgeteilt (bei Millilitern so viel, wie jede Dose fasst, sonst gleichmäßig), dann öffnet sich das gewohnte Befüllen für alle, mit der Menge je Dose. Danach bietet Larder an, die Etiketten zu drucken.

### Nährwerte

<p align="center"><img src="../images/dashboard-nutrition-de.png" width="250" alt="Nährwerte auf der Karte"></p>

Die Karte einer gefüllten Dose hat einen aufklappbaren Bereich **Nährwerte**: **Marke**, **Packung**, **kcal pro 100 g**, **kcal pro Portion**, **Nutri-Score** (A–E), **EAN**, **Allergene** und **Nährwerte** als Freitext (Fett, Kohlenhydrate, Zucker, Eiweiß, Salz …). Nach einem Strichcode-Scan kommen sie aus Open Food Facts (als Quelle angezeigt, Daten unter der ODbL); sonst trägst du sie selbst ein, z. B. bei Selbstgekochtem. Jedes Feld lässt sich ändern.

- Die **kcal** stehen auch auf der Kachel und in der Liste (pro Portion, wenn bekannt, sonst pro 100 g).
- Die Angaben gehören zum Inhalt: **Behälter leeren** löscht sie, ebenso ein Befüllen mit anderem Inhalt ohne Scan. Sie kommen in den [Verlauf](dashboard.md#export-und-import) und in die Bestands-CSV.
- Für Automationen sind sie Attribute der Entität **Inhalt**: `brand`, `package`, `ean`, `kcal_100g`, `kcal_portion`, `nutri_score`, `allergens`, `nutrients`, `source` (und `allergen_warning`, siehe unten).

### Allergene im Haushalt

In den [Einstellungen](reference.md#einstellungen) wählst du die Allergene, auf die ihr achtet (die 14 Hauptallergene, z. B. Gluten, Milch, Schalenfrüchte). Dosen, deren **Allergene** (aus Open Food Facts oder selbst eingetragen) oder deren **Inhalt** dazu passen („Haselnusscreme“ → Schalenfrüchte, „Milchreis“ → Milch), bekommen ein **⚠** mit dem Allergen auf der Kachel, in der Liste, auf der Karte und in der [Lovelace-Karte](dashboard.md#karte-für-deine-dashboards). [Rezeptideen](kitchen.md#rezeptideen) lassen solche Dosen weg (außer du hast sie selbst gewählt), und die KI wird angewiesen, diese Allergene bei weiteren Zutaten zu meiden. Die erkannten Allergene stehen im Attribut `allergen_warning` der Entität **Inhalt**.

> Nur ein Hinweis, keine Garantie: Die Erkennung hängt davon ab, was eingetragen ist.

Nach dem Speichern bietet ein kurzer Hinweis **🖨 Etikett** für genau die eben befüllte(n) Dose(n) an (praktisch für Gefrierbeutel und Beutel); er öffnet den [Etikettenbogen](scanning.md#etikettenbogen) mit deinem letzten Format und Design.

Der Dialog öffnet sich auch von selbst direkt nach dem Anlegen einer neuen Dose im Dashboard (auch nach dem Beschreiben eines NFC-Tags), sodass du sie gleich befüllen kannst. Ebenso nach einem Scan (📷 in der App, eigener QR-Code, NFC-Tag, Kurzbefehl), wenn die Dose leer ist; eine Dose mit Inhalt öffnet ihre Karte.

**Dosen, die umziehen:** Manche Dosen stehen immer am selben Ort, andere (z. B. Vakuumdosen) mal im Kühlschrank, mal im 0-Grad-Fach. Schalte bei solchen Dosen auf der Karte **Variabler Lagerort** ein. Dann fragt der Befüll-Dialog auch nach dem **Bereich** (Administratoren), damit die Schätzung den richtigen Ort nimmt, und **Behälter leeren** stellt die Dose zurück in den Bereich unter **Nach dem Leeren zurück in** (z. B. den Vorratsraum, in dem die leeren Dosen stehen). Dosen ohne den Schalter behalten ihren Bereich, und der Dialog fragt nicht. Bei variablen Dosen fragt der Dialog auch nach dem **Fach**; kommt die Dose nach dem Leeren zurück, wird das Fach geleert.

**Mehrere Dosen auf einmal:** Die leeren Dosen auswählen (oder nacheinander scannen) und **Befüllen (n)** drücken: Derselbe Dialog befüllt alle, siehe [Mehrere Dosen auswählen](dashboard.md#mehrere-dosen-auswählen).

### Mehrere Inhalte in einer Dose

In einer Dose kann Verschiedenes liegen, z. B. unterschiedliche Wurst. Trenne die Inhalte mit Komma: `Salami, Kochschinken, Leberwurst` (Semikolon geht auch; `1,5 kg` bleibt ein Inhalt).

- Die **Schätzung** schlägt jeden Inhalt einzeln nach und nimmt das **kürzeste** MHD; der Tipp sagt, welcher Inhalt es bestimmt („Lachs“ bestimmt das MHD). Kennt die Tabelle einen der Inhalte nicht, zählt das als kein Treffer (im Modus *Tabelle, sonst KI* antwortet dann die KI für den Inhalt, der zuerst verdirbt).
- Die **Einkaufsliste** bekommt jeden Inhalt als eigenen Eintrag.
- Die **Kategorie** bleibt, wenn alle Inhalte von derselben Art sind (Wurst), sonst ist sie **Gemischt**.

Es gibt ein MHD pro Dose: Was darin liegt, wird zusammen verbraucht oder weggeworfen.

### Eigene Mischungen

Seit 7.22: Müsli, Gewürz- oder Backmischungen aus dem Vorrat in eine Dose. Unter **Rezepte → 🥣 Mischungen** legen Administratoren eine Mischung an, mit Zutaten in Prozent oder Gramm (es zählt das Verhältnis); mischen darf jeder im Haushalt.

- **Mischen:** Menge eintippen (*800 g*), Larder zeigt für jede Zutat, was nötig und was da ist. Dann die Dose wählen: eine leere, oder eine mit dem Rest derselben Mischung zum Auffüllen. Genommen wird zuerst aus angebrochenen Packungen, dann nach dem nächsten MHD.
- **Fehlt etwas,** wird nichts entnommen. **So viel wie möglich** mischt auf Wunsch die Menge, für die der Vorrat reicht, im gleichen Verhältnis.
- **Die Dose bekommt** das früheste MHD der Zutaten (und des alten Rests), deren Allergene, die Nährwerte pro 100 g und den Preis. Nährwerte und Preis stehen nur da, wenn sie für die Zutaten bekannt sind. Allergene kommen aus den Angaben der Packungen – fehlt dort etwas, fehlt es auch in der Mischung.
- **↩ Rückgängig** nimmt die ganze Mischung zurück, solange an den Einträgen seitdem nichts geändert wurde.
- **Nochmal mischen:** Ist weniger als ein Fünftel der letzten Menge übrig, erinnert die Startseite daran.

Larder nimmt nur Packungen, deren Größe bekannt ist (*500 g*), und Dosen, die in Gramm oder Milliliter gezählt werden; 1 ml zählt als 1 g. Die Zutaten zählen in der Statistik nicht als gegessen, im Journal stehen sie als *umgefüllt* mit dem Namen der Mischung. Für *Genuss / Hobby* gibt es das nicht.
