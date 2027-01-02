# Vorrat: Beutel und Packungen

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/stock.md)

Alles, was nicht in einem Behälter steckt. Kurz: **＋** auf der Seite **Vorrat** legt an, **−1** nimmt eine Packung heraus, **Mehr → 🗃️ Produkte** zeigt alles nach Produkt.

<!-- toc -->
- **[Beutel und Packungen](#beutel-und-packungen)**
- **[Produkte](#produkte)**
- **[Preise vergleichen](#preise-vergleichen)**
- **[Entnehmen](#entnehmen)**
- **[Angebrochene Packungen](#angebrochene-packungen)**
- **[Füllstand und Gewichte](#füllstand-und-gewichte)**
- **[Packungen mit mehreren Stück](#packungen-mit-mehreren-stück)**
- **[Gruppen, Inhalt und Grundpreis](#gruppen-inhalt-und-grundpreis)**
- **[Eigene Felder](#eigene-felder)**
- **[Umräumen](#umräumen)**
- **[Produktbilder](#produktbilder)**
- **[Rückrufwarnungen](#rückrufwarnungen)**
- **[Notvorrat](#notvorrat)**
- **[Urlaub](#urlaub)**
<!-- /toc -->

## Beutel und Packungen

Nicht alles steckt in einem wiederverwendbaren Behälter. **＋** auf der Seite **Vorrat** fragt, was du anlegen möchtest:

| Art | Eigener Code (QR/NFC) | Nach dem Leeren | Typisch für |
|---|---|---|---|
| **Behälter** | QR-Code oder NFC-Tag | bleibt und wird wieder befüllt | Boxen, Gläser |
| **Beutel** | NFC-Sticker oder QR-Code | verschwindet (bleibt in Verlauf und Statistik) | Vakuumbeutel mit Hackfleisch oder Wild, Gefrierbeutel |
| **Packung** | keiner – der Strichcode der Packung genügt | verschwindet; mit Anzahl wird sie um eins weniger | Konserven, Gläser und Packungen im Vorrat |

<p align="center">
<img src="../images/dashboard-add-de.png" width="250" alt="Was möchtest du anlegen?">
<img src="../images/dashboard-bags-de.png" width="250" alt="Beutel anlegen">
<img src="../images/dashboard-packs-de.png" width="250" alt="Packungen anlegen">
</p>

Beutel und Packungen kann jeder im Haushalt anlegen, Behälter nur Administratoren.

**Beutel.** Ort wählen (z. B. den Gefrierschrank) und pro Inhalt eine Zeile eintragen; **×** legt mehrere Beutel mit demselben Inhalt an (4 × Hackfleisch, je 500 g). **Vakuumiert** ist vorbelegt, das MHD wird [geschätzt](best-before.md#mhd-schätzung), wenn du keins einträgst. Die Beutel heißen „Beutel 1“, „Beutel 2“ … Danach kennzeichnest du jeden Beutel:

Den ersten Sticker kannst du seit 7.48 schon im Dialog verbinden oder beschreiben lassen. Sonst danach:

- **📡 NFC-Sticker** führt der Reihe nach durch die neuen Beutel: **✍ Sticker beschreiben** in der Home Assistant App beschreibt einen leeren Sticker, oder du scannst einfach einen schon beschriebenen; **Überspringen** lässt einen Beutel ohne Sticker.
- **🖨 Etiketten** öffnet den [Etikettenbogen](scanning.md#etikettenbogen) für genau diese Beutel.

Ein Beutel funktioniert wie ein Behälter (scannen, Portion entnehmen, **Geöffnet**, **Aufgetaut**, Rezepte, Wochenplan). Beim Leeren werden der Beutel und seine Entitäten entfernt und sein NFC-Tag gelöst, damit sich nichts ansammelt. Der Tag selbst bleibt unter Einstellungen → Tags (diese Liste gehört Home Assistant); lösche ihn dort bei Bedarf. Wird ein alter Sticker oder ein altes Etikett versehentlich gescannt, sagt Larder, wann dieser Beutel geleert wurde, statt etwas anderes zu öffnen. Codes werden nie doppelt vergeben; ein Sticker, der überlebt hat, lässt sich für einen neuen Beutel wieder beschreiben oder scannen.

**Packungen.** Pro Produkt eine Zeile mit der **Anzahl** und dem aufgedruckten MHD; **📷 Strichcode scannen** (Home Assistant App) trägt Name, Marke und [Nährwerte](containers.md#nährwerte) aus Open Food Facts ein. Packungen haben keinen Code und nur wenige Entitäten (Inhalt, Fach, Menge, Einheit, MHD, Resttage, Leeren), so bleiben auch viele davon schlank. Sie tauchen überall auf, wo Behälter auftauchen: läuft bald ab, [tägliche Zusammenfassung](notifications.md#tägliche-zusammenfassung), [Rezepte](recipes.md#rezepte), [Statistik](dashboard.md#statistik), der Filter **Packungen** auf der Seite **Vorrat** (📦 auf der Kachel).

**Fach-Vorschläge:** Überall, wo du ein Fach einträgst (Beutel und Packungen anlegen, Verschieben, Karte, Befüll-Dialog), erscheinen die im gewählten Ort schon benutzten Fächer als Chips unter dem Feld, die häufigsten zuerst; antippen statt tippen. Tippen filtert die Chips, und früher eingetragene Fächer merkt sich das Gerät, auch wenn dort gerade nichts liegt.

- **−1** auf der Karte entnimmt eine Packung; die letzte entfernt den Eintrag.
- **Verschieben / aufteilen** bringt einen Teil oder alle Packungen eines Eintrags in einen anderen Ort und ein anderes Fach (z. B. 2 von 5 Ketchup nach *Vorrat · Schrank*). Liegt dort schon dieselbe Ware mit demselben MHD, werden die Packungen zusammengelegt; sonst entsteht ein neuer Eintrag mit denselben Daten.
- **Mindestbestand** auf der Karte (z. B. mindestens 4 Ketchup) gilt für das Produkt, also für alle Packungen mit diesem Inhalt an allen Orten, und bleibt gemerkt, auch wenn die letzte Packung weg ist. Sobald weniger da ist, kommt das Produkt auf die [Einkaufsliste](shopping.md#einkaufsliste-einrichten) (mit Marke und Packung, nicht doppelt).
- **In Behälter umfüllen** öffnet eine Packung: leeren Behälter wählen – oder **＋ Neuen Behälter anlegen** (Administratoren), der gleich angelegt und befüllt wird –, Inhalt und Nährwerte wandern hinein, und das MHD wird für die geöffnete Ware neu geschätzt (höchstens das aufgedruckte Datum).
- **⚖️ Nur eine Teilmenge** (seit 7.39.1, im selben Dialog): bucht eine Menge in g oder ml um, z. B. 20 g Tabak in den Behälter im Fach *Reisetasche* oder 300 g Mehl ins Glas. Das geht auch aus Behältern und Beuteln, die in g oder ml gezählt werden.
  - Das Ziel ist ein leerer Behälter oder einer mit demselben Produkt; die Mengen werden addiert, vom MHD zählt das frühere.
  - Die Gesamtmenge bleibt gleich, es zählt nicht als Verbrauch. Im Journal steht **ein** Eintrag, den du rückgängig machen kannst.
  - Fehlt der Knopf, kennt Larder die Menge nicht: Trage sie unter [⚖ Gewicht](#füllstand-und-gewichte) ein.

<p align="center">
<img src="../images/dashboard-pack-de.png" width="250" alt="Karte einer Packung">
<img src="../images/dashboard-transfer-de.png" width="250" alt="In Behälter umfüllen">
</p>

<a id="bestand"></a>

## Produkte

<p align="center">
<img src="../images/dashboard-stock-de.png" width="250" alt="Vorrat">
<img src="../images/dashboard-move-de.png" width="250" alt="Move">
</p>

**Mehr → 🗃️ Produkte** (auch **🗃️ Produkte** oben auf der Seite *Vorrat*, zurück mit **📦 Einträge**) zeigt alle Packungen nach Produkt, über alle Orte zusammengezählt, mit Marke, Packung und wo sie liegen (Antippen eines Orts öffnet die Packung). Den **Mindestbestand** jedes Produkts stellst du direkt dort ein; was darunter liegt, ist mit *zu wenig* oder *keine mehr da* markiert. Produkte mit Mindestbestand bleiben in der Liste, auch wenn keins mehr da ist. **👁 Produkt beobachten** gibt einem Produkt, das gerade gar nicht da ist, einen Mindestbestand (*immer mindestens 2 Packungen Kaffee*) – es kommt sofort auf die Einkaufsliste; auf der Haushalts-Seite gilt es als Haushaltsartikel. **Ältestes zuerst:** Die Orte eines Produkts sind nach MHD sortiert, das früheste steht beim Produkt, und die Karte einer Packung warnt, wenn dieselbe Ware woanders mit früherem MHD liegt.

**Wie lange es reicht.** Jede entnommene Packung (−1, Leeren, Inventur) wird gezählt; Umlagern und Anbrechen nicht. Daraus zeigen die Produktübersicht und die Karte einer Packung **reicht noch ca. 6 Wochen · aus 4 Entnahmen in 6 Monaten**. Die Prognose schaut auf die letzten 90 Tage und weitet sich auf 180 oder 365 Tage, wenn es weniger als 3 Entnahmen gibt; jüngere Entnahmen zählen mehr. Darunter setzt **Vorschlag: mindestens 2** den Mindestbestand auf das, was du in der *Vorrat: Tage bis zum nächsten Einkauf* (Einstellung, Standard 7 Tage) verbrauchst – per Antippen, von selbst ändert sich nichts.

**Nach Menge (seit 7.19).** Kennt Larder die Packungsgröße, rechnet es in Gramm oder Milliliter: *ca. 450 g pro Woche · reicht noch ca. 2 Wochen*. So zählen auch 250 g aus einer angebrochenen Packung, nicht erst die leere. Das gilt ab drei Entnahmen mit bekannter Menge und wirkt auf *wird knapp*, *nach Verbrauch nachkaufen*, die Bestellung und den Vorschlag für den Mindestbestand (*mindestens 2 (ca. 900 g)*). Produkte ohne Größe werden wie bisher in Packungen gezählt.

**Mindestbestand setzen:** in der Produktübersicht, auf der Karte einer Packung und seit 7.55 mit **🎯 Mindestbestand** nach dem Suchen oder Scannen und an einem Eintrag der Einkaufsliste (Namen antippen).

**Auffüllen bis (seit 7.59).** Neben dem Mindestbestand kannst du ein Ziel eintragen: *mindestens 2, auffüllen bis 6*. Ist nur noch eine Milch da, steht *Milch (5×)* auf der Einkaufsliste. Bei Packungen mit mehreren Stück rechnet Larder in Packungen, Gruppen haben ihr eigenes Ziel. Ohne Ziel wird wie bisher nur bis zum Mindestbestand nachgekauft.

**Bald leer.** Reicht ein Produkt mit Mindestbestand laut Prognose nur noch die *Tage bis zum nächsten Einkauf*, steht es auf der Startseite unter **⏳ Bald leer** – bevor der Mindestbestand unterschritten ist. **🛒 Einkaufsliste** setzt es auf die Liste, **✕** blendet es eine Woche aus. Mit der Einstellung *Bald leer: gleich auf die Einkaufsliste* kommt es sofort auf die Liste. Für eine Push-Nachricht gibt es **🔔 Bescheid sagen** [am einzelnen Produkt](notifications.md#ein-einzelnes-produkt) und den Blueprint [Bald leer und Rückrufe](notifications.md#bald-leer-und-rückrufe) (Ereignis `larder_running_low`).

**Nach Verbrauch nachkaufen**. **🔁 Nach Verbrauch nachkaufen** neben einem Produkt in der Produktübersicht setzt es auf seine Einkaufsliste, sobald es laut Verbrauch nicht mehr bis zum nächsten Einkauf reicht – auch ohne Mindestbestand und bevor einer erreicht ist. Einmal pro Einkauf: solange es auf der Liste steht (oder innerhalb der Vorlaufzeit schon eingetragen wurde), kommt es nicht noch einmal dazu. Für eigene Benachrichtigungen gibt es das Ereignis `larder_auto_reorder`.

**Preise und Wert.** Eine Packung kann einen **Preis** haben (eine Packung): im Packungs-Dialog, auf der Karte oder vom **📷 Kassenbon** gelesen. Larder merkt ihn sich je Produkt. Er lässt sich auch nachträglich in der **Produktansicht** ändern (💶 *Preis pro Packung*, optional mit Laden) – für alle Packungen genau dieses Produkts; die Datenpflege *Ohne Preis* öffnet sie direkt. Ohne eigenen Preis bekommen Packungen mit Strichcode eine Schätzung von [Open Prices](https://prices.openfoodfacts.org) (Open Food Facts, ODbL): den Median des letzten Jahres in Euro, markiert mit *(Open Prices)*. Die Karte einer Packung und die Produktübersicht zeigen den Preis je Packung, den Wert jedes Produkts und den **Gesamtwert**; Statistik und Monatsbericht ergänzen **ca. X € weggeworfen**. Die Produktübersicht zeigt einen **Preisverlauf**, sobald ein Produkt verschiedene eigene Preise hatte (*1,79 € → 1,99 € → 2,49 €*). Seit 7.36 bleibt jeder bezahlte Preis mit Laden und Packungsgröße über Jahre gespeichert, siehe [Preise vergleichen](#preise-vergleichen).

**Strichcode scannen.** Den Strichcode einer Packung mit **📷** (Startseite, Seite **Vorrat**) oder **📷 Strichcode** in der Produktübersicht scannen (Home Assistant App). Larder zeigt alle Orte, an denen das Produkt liegt, mit Anzahl und MHD, angebrochene und **das älteste zuerst**. Jeder Ort bietet, für eine Packung:

- **Verbraucht**: −1 (Haushaltsartikel: ein Stück); die letzte Packung eines Eintrags leert ihn.
- **Weggeworfen**: −1, kommt als weggeworfen in den Verlauf und die [Statistik](dashboard.md#statistik), mit Wert.
- **Anbrechen**: bricht die Packung an, auf Wunsch an einen anderen Ort (z. B. in den Kühlschrank), siehe [angebrochene Packungen](#angebrochene-packungen).
- **Umräumen**: stellt sie an einen anderen Ort, ohne sie anzubrechen.
- **In Behälter umfüllen** (Lebensmittel-Packungen): füllt die Packung in einen leeren Behälter um – oder **＋ Neuen Behälter anlegen** (Administratoren) legt eine an und füllt gleich um.
- Ein Tipp auf den **Ort** (oder **Details**) öffnet die Karte dieser Packung mit MHD, Preis und allem anderen.

**＋ Neue Packung hinzufügen** legt eine weitere Packung desselben Produkts an, vorbelegt mit Name, Marke, Strichcode, Preis und dem Ort, an dem das meiste davon liegt. Ist das Produkt nicht im Vorrat, lässt es sich gleich als Packung anlegen. Hast du das Produkt umbenannt, merkt sich Larder den Strichcode; Packungen ohne Strichcode verknüpfst du mit **🔗 Mit Produkt im Vorrat verknüpfen**.

<p align="center"><img src="../images/dashboard-code-de.png" width="250" alt="Entnehmen per Strichcode"></p>

## Preise vergleichen

Seit 7.41, solange die Funktion *Preise* an ist. Larder vergleicht nur eure eigenen Preise; die Schätzungen von Open Prices zählen nie mit.

- **Produktansicht:** eine Kurve der Preise, darunter alle mit Tag, Laden und Packung. Dazu der Vergleich mit früher, etwa *📉 12 % billiger als vor einem Jahr*, mit beiden Preisen und dem Tag. Gibt es keinen Preis von vor einem Jahr, nennt Larder den Tag des ältesten.
- **🔍 Weniger drin:** Die Packung wurde kleiner, der Preis blieb etwa gleich oder stieg, im selben Laden und im letzten Jahr. Ist mehr als ein Drittel weniger drin, gilt es als andere Größe.
- **💶 Guter Preis?** in der Produktansicht und auf der Einkaufsliste (Eintrag antippen): Preis eintippen, bei einer anderen Packung auch die Größe. Die Antwort ist *Bester Preis bisher*, *Guter Preis*, *Üblicher Preis* oder *Teurer als sonst*. Passende [Angebote](shopping.md#angebote) bekommen dieselbe Einschätzung.
- **💶 Preise im Vergleich** in der [Statistik](dashboard.md#statistik): was am meisten teurer und billiger wurde, kleinere Packungen und euer **üblicher Monatseinkauf** heute und früher, auch je Laden. Zum Monatseinkauf gehört, was ihr im letzten Jahr an mindestens drei Tagen gekauft habt.

**So rechnet Larder**

- Verglichen wird je kg, Liter oder Stück, wenn beide Packungsgrößen bekannt sind, sonst je Packung. Preise von vor 7.36 haben keine Größe; das steht dann dabei.
- *Guter Preis* heißt mindestens 5 % unter eurem üblichen Preis (dem mittleren der letzten zwei Jahre), *teurer als sonst* mehr als 5 % darüber. Ein Urteil gibt es ab drei Preisen oder drei Einkäufen.
- Zwei Preise werden ab vier Wochen Abstand verglichen, möglichst im selben Laden.
- Läden werden nur mit Produkten verglichen, deren Preis ihr auch aus einem anderen Laden kennt (mindestens drei).
- Fehlende Preise nennt Larder beim Namen und schätzt sie nicht. *Genuss / Hobby*, Hausapotheke und Gutscheine kommen in der Statistik nicht vor.

## Entnehmen

- **−1** nimmt eine Packung (Haushaltsartikel: ein Stück). Überall – auf der Karte, in der Fach-Ansicht, im Strichcode-Dialog und in einer Push – fragt es **Verbraucht** oder **🗑 Weggeworfen**.
- **Weggeworfen** zählt im Verlauf, in der [Statistik](dashboard.md#statistik), im Monatsbericht und bei *ca. X € weggeworfen*; verbraucht zählt als Verbrauch (für *reicht noch …* und *nach Verbrauch nachkaufen*).
- Die **letzte** Packung eines Eintrags entfernt den Eintrag; ein Behälter wird **geleert** (er behält seinen Code und lässt sich wieder befüllen), ein Beutel verschwindet.
- **Direkt auf der Startseite:** Unter jeder Kachel *bald verbrauchen* stehen **😋 Gegessen** (bei Abgelaufenem **🗑 Weggeworfen**) und, wenn es sich einfrieren lässt, **🧊 Einfrieren**. Auf der Karte eines Behälters stehen **Gegessen** und **Weggeworfen** unten.
- **Gekocht:** *🍳 Gekocht* an einem Rezept oder im Wochenplan nimmt die Zutaten aus dem Vorrat (den Behälter mit dem frühesten Datum zuerst) und bietet an, **Reste in einen leeren Behälter** zu füllen ([Rezeptbuch](recipes.md#rezeptbuch)).
- **Anbrechen** (Packungen) markiert eine Packung als angebrochen, auf Wunsch an einem anderen Ort (z. B. im Kühlschrank), und verkürzt ihr MHD. **In Behälter umfüllen** füllt eine Packung in einen leeren Behälter um – oder in einen **neuen**, der gleich dort angelegt wird.

## Angebrochene Packungen

**Anbrechen** auf der Karte einer Packung (Ketchup, Marmelade, H-Milch …) fragt, wohin die angebrochene Packung kommt, z. B. in die Kühlschranktür. Bei mehreren wird eine als eigener Eintrag abgetrennt. Sie ist als **🔓 angebrochen** markiert, und ihr MHD wird die Haltbarkeit **nach dem Öffnen** am neuen Ort – aus der eingebauten Tabelle mit Werten von USDA FoodKeeper (z. B. Ketchup 6 Monate im Kühlschrank, Mayonnaise 2 Monate, Senf 1 Jahr), sonst von der KI, ausdrücklich nach *nach dem Öffnen* gefragt, sonst *Haltbarkeit nach dem Öffnen* aus den Einstellungen – höchstens das aufgedruckte Datum. Der Knopf **Geöffnet** auf der Karte eines Behälters arbeitet genauso und zeigt, woher der Wert kommt. Angebrochene Packungen kommen beim Strichcode-Scan und in der Produktübersicht zuerst. Auch **Geöffnet** merkt sich auf jeder Karte den Tag des Öffnens (einmal), die Startseite zeigt alles Angebrochene unter **🔓 Angebrochen**, und die MHD-Erinnerung sagt, wie lange etwas schon angebrochen ist (*Mayonnaise (Kühlschrank, seit 7 Wochen angebrochen): in 7 Tagen*; `opened` und `opened_days` in der Antwort von `larder.get_expiring`).

<p align="center"><img src="../images/dashboard-open-de.png" width="250" alt="Packung anbrechen"></p>

## Füllstand und Gewichte

**⚖ Gewicht** auf der Karte einer Packung oder eines Behälters (und im Strichcode-Dialog) zeigt, wie viel noch drin ist, und nimmt drei Gewichte (seit 7.15):

- **Wie viel ist noch drin?** Ein Antippen von **voll**, **¾**, **½** oder **¼** reicht – oder den **Rest** in Gramm eintragen oder die angebrochene Packung wiegen (**Jetzt gewogen, mit Packung**: Rest = gewogen − Leergewicht). Die Packung gilt dann als angebrochen, die Karte zeigt *🔓 Angebrochen am … · noch ≈ 600 g (60 %)*. Bei Behältern und Packungen in g/ml ist die Menge selbst der Rest. Seit 7.23.1 kannst du alles auf einmal eintragen, auch bei Packungen, die in Gramm gezählt werden: *Jetzt gewogen* bestimmt den Rest, *Gewicht mit Inhalt* und *Inhalt einer vollen Packung* gelten für die volle Packung. Liegt ein neues Gewicht bei einer geschlossenen Packung weit unter ihrer Größe, fragt Larder, ob das der Rest ist.
- **➖ Menge entnehmen** (seit 7.25, eigener Knopf daneben): *10 g* aus einer 200-g-Packung eintippen, Larder rechnet den Rest aus. Zählt als verbraucht oder weggeworfen; die erste Entnahme bricht die Packung an.
- **Drei Gewichte:** **Leergewicht** (Packung, Behälter), **Gewicht mit Inhalt** und **Inhalt einer vollen Packung**. Zwei reichen, der dritte wird berechnet (*berechnet*). Wer einen dritten Wert einträgt, ersetzt den ältesten. Das Leergewicht merkt sich Larder für die nächste Packung des Produkts, bei Larder-Behältern für genau diesen Behälter (*gemerkt*). Der Inhalt kommt sonst aus der Packungsgröße (*Packungsangabe*). Bei Flüssigem zählt 1 ml als 1 g (Schätzwert).
- **Waage:** Ein beliebiger Sensor mit Gewicht (g, kg, lb, oz – z. B. eine ESPHome-Wägezelle unter dem Mehlbehälter) wird mit der Packung oder dem Behälter verknüpft. Der Füllstand folgt ihm: Sensorwert − Leergewicht.
- **Mindestmenge:** *unter 300 g → Einkaufsliste*, zusätzlich zum Mindestbestand in Packungen (auch in der Produktansicht). Darunter kommt das Produkt auf seine Einkaufsliste, und `larder_running_low` wird ausgelöst (`reason: amount`, `amount`, `min_amount`) – einmal, bis wieder genug da ist.

Der Vorrat zählt angebrochene Packungen mit dem Rest (*≈ 1,6 kg*). **Gekocht** nimmt die Menge, die das Rezept braucht, aus der angebrochenen Packung oder dem Behälter und bricht die nächste an, wenn eine nicht reicht. Der Kochdialog zeigt *⚖ nimmt 250 g, bleibt 750 g*. Löffel, Tassen und Stück rechnet Larder pro Zutat um (*2 EL Mehl ≈ 20 g*, *2 Zwiebeln ≈ 160 g*): zuerst dein Wert in der Produktansicht (**Löffel und Stück in Gramm**), dann eine kleine Tabelle. Per Sprache: *Wie viel Mehl ist noch da?* → *Von Mehl sind noch etwa 1,6 kg da – eine angebrochene Packung und eine volle.*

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

## Packungen mit mehreren Stück

Kinderriegel (5 Stück), Klopapier (8 Rollen), Wasser (6 Flaschen): gekauft wird die Packung, verbraucht das einzelne Stück. Dafür gibt es **Stück je Packung**. Larder zählt dann **Stück**, die Einkaufsliste rechnet in **Packungen**.

| Beispiel | Einrichten | Ergebnis |
|---|---|---|
| **Klopapier** (Haushaltsartikel) | Beim Anlegen *2 × 8 Rollen* eintragen (Packungen × Stück je Packung, Name des Stücks) | Produkte *16 Rollen · 2 Packungen* |
| **Kinderriegel** (Lebensmittel-Packung) | Beim Anlegen *2 × 5* (Packungen × **Stück je Packung**); auch beim Einräumen neuer Produkte und vom Kassenbon. Nachträglich: Karte → **Nährwerte** → **Stück je Packung** | Produkte *10 · 2 Packungen* |

- **−1 nimmt ein Stück** (einen Riegel, eine Rolle) – auf der Karte, beim Strichcode-Scan und in der Inventur, die ebenfalls Stück zählt. Soll ein Klick mehr nehmen, stellst du **➖ Menge pro Klick** in der Produktansicht ein.
- **Der Mindestbestand gilt in Stück.** *Mindestens eine Packung Kinderriegel* heißt also **Mindestbestand 5**, *mindestens zwei Packungen Klopapier* **16**.
- **Auf die Einkaufsliste kommen ganze Packungen**, aufgerundet: Bei 3 Riegeln und Minimum 5 steht dort *Kinderriegel (1 Packung)*.
- **Einräumen** per Strichcode (📥) legt eine ganze Packung dazu, also 5 Riegel bzw. 8 Rollen.
- **Preis** ist der Preis einer Packung; Grundpreis und Wert rechnen pro Stück weiter.

Details: [Haushaltsartikel](household.md#haushaltsartikel) · [Gruppen, Inhalt und Grundpreis](#gruppen-inhalt-und-grundpreis).

## Gruppen, Inhalt und Grundpreis

In der **Produktansicht** (Produktname in der Produktübersicht antippen):

- **📦 Gehört zu** (Administratoren): Du ordnest Produkte von Hand einer Gruppe zu, z. B. *Vollmilch* und *Fettarme Milch* der Gruppe *Milch*. Die Produkte bleiben getrennt – Larder legt nie etwas zusammen und gruppiert nichts von selbst. Die Gruppe steht unter **Produkte** alphabetisch einsortiert (*📦 Preiselbeeren* unter P), die Produkte der Gruppe direkt darunter eingerückt; die Gruppe hat einen **eigenen Mindestbestand** (*mindestens 2 Milch, egal welche*) und setzt dann den Gruppennamen auf die Einkaufsliste – nicht, wenn schon ein Produkt der Gruppe dort steht. Ein Rezept mit *Milch* nimmt jedes Produkt der Gruppe; nennt eine Zeile ein Produkt selbst (*Vollmilch*), gilt nur dieses. Ein Produkt, das genau wie die Gruppe heißt, gehört automatisch dazu. **Vorschläge:** Die **🧹 Datenpflege** schlägt Gruppen für Produkte mit demselben Grundwort vor (*Vollmilch* und *Fettarme Milch* → *Milch*?) – **Zur Gruppe …** gruppiert, **Nein** blendet den Vorschlag dauerhaft aus; von selbst wird nichts gruppiert.
- **📦 Gruppen** (seit 7.20, Knopf unter **Produkte**): alle Gruppen mit ihren Produkten auf einer Seite. Administratoren ändern, alle anderen sehen sie.
  - ✏️ benennt um (in den Namen einer vorhandenen Gruppe: beide werden eine), ✕ nimmt ein Produkt heraus, **＋ Produkt** fügt eins hinzu. Kursive Produkte sind gerade nicht im Vorrat.
  - 🗑 **löst die Gruppe auf** – die Produkte bleiben. Hat die Gruppe einen Mindestbestand, fragt Larder vorher, denn der fällt mit weg. **↩ Rückgängig** bringt alles zurück (bis zum Neustart von Home Assistant).
  - **✨ Vorschläge**: gleiche Grundwörter wie in der Datenpflege, aber alle. **✨ Mit KI suchen** findet auch Gruppen, die man am Namen nicht erkennt (*Penne*, *Fusilli* → *Nudeln*); die KI bekommt nur Produktnamen, Genuss / Hobby nur von dessen Reiter aus. Vor **Übernehmen** kannst du Häkchen und Namen ändern; Abgehaktes schlägt Larder für diese Gruppe nicht mehr vor.
  - **Abgelehnte Vorschläge** stehen unten und lassen sich einzeln oder alle wieder vorschlagen.
  - **☑ Auswählen** im Vorrat: mehrere Produkte anhaken, dann **📦 In Gruppe …** oder **Aus Gruppe nehmen**.
- **🔍 Suche im Vorrat**: filtert nach Name, Marke und Gruppe; ein Treffer in einer Gruppe zeigt die Gruppe mit an. Daneben schaltet **▦ Spalten / ☰ Liste** auf großen Bildschirmen auf mehrere Spalten um; eine Gruppe bleibt dabei ein umrandeter Block über die ganze Breite.
- **⚖️ Inhalt je Stück**: was eine gezählte Packung enthält (500 g, 1 l, 6 Stück). Leer liest Larder es aus der Packungsgröße (Open Food Facts, z. B. *500 g* oder *6 x 0,33 l*). Damit zeigt die Produktübersicht **≈ 1 kg** gesamt, der Preis den **Grundpreis** (*1,99 € · 3,98 €/kg*), *Preise je Laden* ebenso (*Aldi 1,79 = 3,58 €/kg*), und das Rezeptbuch warnt **⚠ nur 300 g da (500 g gebraucht)**, wenn eine Zutatenzeile mit g/kg/ml/l beginnt und zu wenig da ist.
- **➖ Menge pro Klick**: so viel nimmt **−1** (z. B. 2 Scheiben Toast, bei Behältern in Gramm auch *−100 g*). Der Knopf zeigt dann **−2** bzw. **−100 g**. *Gekocht* und *Ersetzt* nehmen weiterhin eins.
- **Stück je Packung** gibt es auch für Lebensmittel-Packungen (eine Kiste = 6 Flaschen): Larder zählt dann Stück (−1 und Mindestbestand in Stück), die Einkaufsliste rechnet in Packungen (*Wasser (2 Packungen)*), Einräumen legt eine ganze Packung an. Das Feld gibt es auch beim Anlegen (*2 × 5*) und beim Einräumen neuer Produkte; aus Open Food Facts wird es nur vorbelegt, wenn die Packungsgröße eindeutig Stück nennt (*5 x 21 g*). Beispiele: [Packungen mit mehreren Stück](#packungen-mit-mehreren-stück).

## Eigene Felder

Seit 7.38: eigene Angaben zu Produkten, z. B. *Bio*, *Herkunft* oder *Für Gäste*. Ohne eigene Felder ist davon nichts zu sehen.

1. **Festlegen** (Administratoren): **Mehr → 🏷️ Eigene Felder → ＋ Neues Feld**. Es gibt *Ja / Nein*, *Auswahl* (mit deinen Vorgaben) und *Text*. Die Art steht danach fest, Name, Reihenfolge und Auswahl kannst du ändern.
2. **Ausfüllen** (alle im Haushalt): Produkt antippen, unten unter **Eigene Felder**. Jede Angabe wird sofort gespeichert und steht oben auf der Karte.
3. **Finden**: Unter **Produkte** erscheint unter der Suche je Feld ein Filter, auch für *ohne Angabe*. Mehrere Filter gelten zusammen. Die Suchfelder finden Produkte ebenfalls darüber: *Bio*, *Italien*.

- Die Angaben gehören zum **Produkt**, nicht zur einzelnen Packung: Kaufst du es wieder, sind sie noch da. Ein Produkt mit anderem Namen ist ein anderes Produkt.
- Benennst du eine Auswahl um, ziehen die Produkte mit. Löschst du ein Feld oder eine Auswahl, die noch benutzt wird, fragt Larder vorher nach.
- Der [Vorrat als Tabelle](dashboard.md#export-und-import) bekommt am Ende je Feld eine Spalte.
- **Sichern und einlesen** (auf derselben Seite) speichert Felder und Angaben als Datei und liest sie wieder ein, auch in einem anderen Home Assistant. Gleiche Namen gehören zusammen; deine Angaben bleiben, außer du setzt das Häkchen zum Überschreiben.
- Höchstens 20 Felder. Aktionen, Ereignisse und Antworten für andere Integrationen enthalten sie nicht.

## Umräumen

Nur der Ort ändert sich – Inhalt, Menge und MHD bleiben, ein leerer Behälter bleibt leer:

- **Mehrere auf einmal:** **Vorrat → ☑ Auswählen** (oder lange auf eine Kachel drücken), Einträge antippen, **📍 Umräumen**, Ort und Fach wählen. Die schon benutzten Fächer des Orts stehen als Chips darunter.
- **Einen leeren Behälter:** Antippen öffnet den Befüll-Dialog; unten steht **📍 Nur umräumen (bleibt leer)**.
- **Packungen teilen:** Auf der Karte einer Packung verschiebt **Verschieben** auch nur einen Teil (z. B. 2 von 6 in den Keller).
- Umräumen darf jeder im Haushalt (Behälter seit 7.56); Gutscheine räumen nur Administratoren um.

## Produktbilder

Produktübersicht, Produkt und Einkaufsliste zeigen ein kleines Bild vom Produkt: das Bild der Vorderseite aus Open Food Facts (beim Scannen eines Strichcodes; nur die Adresse wird gespeichert) oder ein **📷 Eigenes Foto** in der Produkt-Ansicht. Eigene Fotos verkleinert das Dashboard vor dem Hochladen auf etwa 320 Pixel (ein paar KB); **Foto entfernen** löscht es wieder. Wer keine Bilder will oder Platz sparen möchte: *Einstellungen → Funktionen → Produktbilder* aus – dann gibt es keine Bilder mehr, und eigene Fotos werden gelöscht.

## Rückrufwarnungen

<p align="center"><img src="../images/dashboard-alerts-de.png" width="250" alt="Rückrufwarnung und Bald leer"></p>

Alle 6 Stunden holt Larder die öffentlichen Rückrufe von [lebensmittelwarnung.de](https://www.lebensmittelwarnung.de) (Portal der Bundesländer und des BVL) der letzten 30 Tage und gleicht sie mit Behältern, Beuteln und Packungen ab. Ein Treffer braucht den **Strichcode**, oder **Marke und ein Wort des Inhalts**, oder – ohne Marke – **alle Wörter** eines mehrteiligen Inhalts. Die Warnung steht dann ganz oben auf der Startseite: Produkt, Grund, wo es im Vorrat liegt und woran Larder es erkannt hat, mit Link zur Originalmeldung. **Gelesen** blendet sie dauerhaft aus. Auch die Karte des Eintrags zeigt den Hinweis.

**Haushaltsartikel:** Sobald es Haushaltsartikel gibt, holt Larder zusätzlich den Feed aller Produkttypen (Kosmetik, Bedarfsgegenstände, Baby- und Kinderprodukte, Mittel zum Tätowieren) und gleicht Haushaltsartikel mit diesen Meldungen ab. Lebensmittel werden weiter nur mit Lebensmittel-Meldungen verglichen.

Ein Treffer ist ein Hinweis, keine Gewissheit: Charge und MHD stehen in der Originalmeldung, bitte dort prüfen. Abgerufen wird nur der öffentliche Feed, Larder sendet keine Daten. Ausschalten oder auf ein Bundesland beschränken in den [Einstellungen](reference.md#einstellungen); als Push mit dem Blueprint [Bald leer und Rückrufe](notifications.md#bald-leer-und-rückrufe) (Ereignis `larder_recall`).

## Notvorrat

**Mehr → 🛟 Notvorrat** vergleicht den Vorrat mit dem Beispielvorrat des Bundesamts für Bevölkerungsschutz und Katastrophenhilfe (BBK) für 10 Tage: pro Person 20 l Getränke, 3,5 kg Getreide, Brot, Kartoffeln, Nudeln und Reis, 4 kg Gemüse und Hülsenfrüchte, 2,5 kg Obst und Nüsse, 2,6 kg Milch und Milchprodukte, 1,5 kg Fisch, Fleisch und Eier sowie 0,36 kg Fette und Öle. Darunter prüft er am Namen Kerzen oder Taschenlampe, Batterien, Radio, Klopapier, Seife, Verbandskasten, Schmerzmittel, Fieberthermometer und Desinfektionsmittel.

**🔄 Rotieren (seit 7.24):** Oben steht, was vom Notvorrat in den nächsten drei Monaten abläuft – *Thunfisch, bis 10. Januar*. **🍳** macht Rezeptideen damit, **🛒** setzt es wieder auf die Einkaufsliste. *Fehlt sonst im Notvorrat* heißt: Ohne diese Packung liegt die Gruppe unter der Empfehlung. Läuft etwas innerhalb eines Monats ab, erinnert auch die Startseite. Gezählt wird nur Haltbares: nichts aus Kühl- oder Gefrierschrank, nichts Angebrochenes, nichts Frisches. Für Automationen steht dasselbe im Attribut `rotate` von `sensor.larder_supply_days`.

- **Personen** und **Tage** sind Einstellungen (Standard 2 Personen, 10 Tage); die Mengen rechnen sich mit. Der Check lässt sich ausschalten.
- Gezählt wird, was eine Mengenangabe hat: eine Packungsgröße wie *500 g* oder *6 x 1,5 l* (mal Anzahl Packungen), Behälter in Gramm oder Millilitern, Portionen mit 300 g. Einträge ohne Menge stehen als *+ n ohne Mengenangabe* dabei, das Ergebnis ist also eine Untergrenze.
- Die Seite sagt, für wie viele Tage der Vorrat reicht (die schwächste Gruppe entscheidet), und bietet für jede Lücke **🛒**: *Mineralwasser*, *Gemüsekonserven*, *Kerzen* … kommen auf die Lebensmittel-, Haushalts- oder Apotheken-Liste.

<p align="center">
<img src="../images/dashboard-supply-de.png" width="250" alt="Notvorrat">
<img src="../images/dashboard-sections-de.png" width="250" alt="Abteilungen im Laden">
</p>

## Urlaub

<p align="center"><img src="../images/dashboard-holiday-de.png" width="250" alt="Was vor dem Urlaub weg muss"></p>

Seit 7.64 passt sich Larder an, wenn niemand zu Hause ist. Unter **Mehr → 🧳 Urlaub** trägst du **Weg ab** und **Zurück am** ein. Alle im Haushalt dürfen das. Ohne Zeitraum ändert sich nichts.

- **Vorher:** Die Liste zeigt, was abläuft, bevor ihr zurück seid, jeweils mit **😋 Verbraucht**, **🧊 Einfrieren** (wenn es sich eignet) und **🧳 Mitnehmen**. Darunter stehen Rezepte aus deinem Rezeptbuch, die am meisten davon aufbrauchen. Ab sieben Tagen vorher steht es auch auf der Startseite unter *Zu tun*.
- **Währenddessen** warten: die tägliche Erinnerung, *Wird knapp*, regelmäßige Einkäufe, *automatisch nachkaufen*, *Wechseln* und die Inventur-Erinnerung. [Rückrufwarnungen](#rückrufwarnungen) und [„zu warm“](notifications.md#zu-warm-und-stromausfall) meldet Larder weiter.
- **Danach:** **Abgelaufen** zeigt, was weg muss. **Für die ersten Tage** nennt, was ihr immer braucht (beim Zeitraum einzutragen, zum Beispiel *Milch, Brot*), was abgelaufen ist und regelmäßig gebraucht wird und was knapp ist. Ein Tipp setzt alles Angehakte auf die Einkaufsliste. Das geht auch schon unterwegs, kurz vor der Rückkehr.
- **Verbrauch:** Die Tage zählen nicht mit, damit *reicht noch … Tage* danach stimmt. Auch einen vergangenen Urlaub kannst du dafür nachtragen.

Früher zurück? **🏠 Wir sind wieder da** beendet den Urlaub, und was gewartet hat, kommt gleich.

**Mit Blueprint:** Die Blueprints für ablaufende Lebensmittel, Medikamente, Angebrochenes, *Läuft bald aus* und den Morgen-Überblick warten ebenfalls. Importiere sie dafür einmal neu (**Einstellungen → Automationen & Szenen → Blueprints → ⋮ → Blueprint erneut importieren**). In eigenen Automationen hilft das Feld `away` in der Antwort von `larder.get_expiring`: Es ist nur da, solange ihr weg seid.
