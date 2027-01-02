# Dashboard, Statistik und Daten

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/dashboard.md)

<!-- toc -->
- **[Dashboard „Larder“](#dashboard-larder)**: [Mehrere Behälter auswählen](#mehrere-behälter-auswählen) · [Karte für deine Dashboards](#karte-für-deine-dashboards) · [Ein ganzes Dashboard mit einem Klick](#ein-ganzes-dashboard-mit-einem-klick) · [Badges und Kachel-Knöpfe](#badges-und-kachel-knöpfe) · [Journal](#journal) · [Datenpflege](#datenpflege) · [Produktverlauf](#produktverlauf) · [Diagnose](#diagnose)
- **[Statistik](#statistik)**
- **[Export und Import](#export-und-import)**: [Aus Grocy übernehmen](#aus-grocy-übernehmen)
<!-- /toc -->

## Dashboard „Larder“

Gleich nach dem Hinzufügen der Integration erscheint in der Seitenleiste der Eintrag **Larder**; solange noch nichts in Larder ist, zeigt die Startseite **🚀 Los geht's** mit drei Schritten (Orte zuordnen, Einkaufsliste wählen, das Erste hinzufügen), erledigte abgehakt. Seit 6.8 sagt ein Satz oben, was Larder macht, **So funktioniert's** erklärt Behälter, Beutel, Packung, Haushaltsartikel, Medikament und Gutschein, und die Einkaufsliste wählst du direkt im zweiten Schritt. Er braucht keine Konfiguration, passt sich an Theme und Sprache von Home Assistant an (Deutsch, Englisch, Französisch und Niederländisch) und aktualisiert sich selbst. *Die Screenshots zeigen Demo-Daten.*

<p align="center"><img src="../images/dashboard-getstarted-de.png" width="250" alt="Los geht's"></p>

Eine Leiste unten wechselt zwischen fünf Seiten: **Start · Vorrat · Einkaufen · Rezepte · Mehr** (seit 5.0; *Einkaufen* zeigt die Zahl der offenen Einträge auf den Einkaufslisten). Oben auf jeder Seite stehen **🔍 Suchen** und – in der Home Assistant App – **📷 Scannen**:

- **🔍 Suchen**: ein Produkt eintippen zeigt jeden Treffer mit Anzahl, Orten und MHD. Ein Produkt in Packungen öffnet dieselbe Ansicht wie nach dem Scannen seines Strichcodes (−1, anbrechen, verschieben, eine Packung mehr), einen Behälter oder ein Gutschein seine Karte. Ziffern eines Strichcodes suchen ihn wie ein Scan. Seit 6.29 findet die Suche auch Oberbegriffe: *Nudeln* zeigt Penne und Spaghetti, *Käse* Gouda und Emmentaler (über die Haltbarkeitstabelle und eigene Gruppen, mit „passt zu …“). Ohne Treffer bietet sie **＋ … einräumen** und **🛒 … auf die Liste**.
- **📷 Scannen** erkennt, was gescannt wurde: Strichcode → die Packungen dieses Produkts, QR-Code oder NFC eines Behälters → seine Karte, Fach-Etikett → die [Fach-Ansicht](scanning.md#fächer) (siehe [Scannen in der App](scanning.md#scannen-in-der-app)).

- **Start**: eine Begrüßung mit deinem Home-Assistant-Namen, darunter die **Schnellaktionen** 📥 Einkauf einräumen · 📤 Entnehmen (seit 7.54) · 🥡 Reste einlagern · 🍳 Rezeptidee (seit 6.7 ein einziger Knopf zum Einräumen mit drei Wegen darin: **📷 Scannen**, **🧾 Kassenbon oder Rechnung**, **✍️ Von Hand**; das 📷 oben bleibt zum Nachschauen und Entnehmen), Kacheln für alles, was bald verbraucht werden sollte (Abgelaufenes zuerst), und eine Abkürzung zum Vorrat. Darunter erscheinen Kästen nur, wenn es etwas zu tun gibt: eine [Rückrufwarnung](stock.md#rückrufwarnungen), **⏳ Bald leer**, **🛒 Eingekauft – in den Vorrat?** (ein Tipp legt bekannte Produkte an ihren üblichen Ort), **💡 Mal wieder …?** (oft gegessen, gerade nicht da), **🔓 Angebrochen** (was offen ist, seit wann und wie lange es noch hält, das Kürzeste zuerst; seit 5.6), **🧊 Auftauen** für ein [geplantes Gericht](meal-plan.md#wochenplan), die geplanten Gerichte, **🔁 Wechseln** bei Haushaltsartikeln, einmal im Monat **🧹 [Datenpflege](#datenpflege)** und eine kleine **📊 Monatskachel** (z. B. *November: 2 weggeworfen, ca. 4 €*, seit 5.5), die zur [Statistik](#statistik) führt. Seit 6.8 bleibt die Startseite kurz: Unter den Kacheln stehen die zwei dringendsten Kästen (z. B. *Auftauen*, *Bald leer*), alles andere – auch ruhige Abschnitte wie *Haushalt*, die Monatskachel und die Datenpflege – steckt eingeklappt in **n weitere Orte** (mit den Namen darin; das Gerät merkt sich, ob es offen ist). Unter jeder Kachel von *bald verbrauchen* stehen **😋 Gegessen** (bei Abgelaufenem **🗑 Weggeworfen**) und, wenn es sich einfrieren lässt, **🧊 Einfrieren**. Mit [Haushaltsartikeln](household.md#haushaltsartikel) bekommt die Seite dafür eigene Abschnitte. Hinweise (Garantie, Batterien, Inventur, *eingeräumt ohne MHD*, Erinnerung aufs Handy) stehen in einem Kasten **✅ Zu tun**.
  - **Alles Dringende in einer Liste** (seit 7.54): Lebensmittel, Haushalt, Medikamente, Gutscheine und Aufgetautes, das Dringendste zuerst; ab acht Einträgen zeigt sie sechs und **Alle anzeigen**.
  - **📤 Entnehmen** (seit 7.54): Produkt suchen, scannen oder aus *Läuft bald ab* antippen, dann **✅ Verbraucht**, **🗑 Weggeworfen** oder bei Packungen **⚖ Nur einen Teil**. Bei mehreren Orten oder Daten fragt Larder, welche Packung.
  - **⚙ Startseite anpassen** (seit 7.54, ganz unten): Kästen mit ▲ ▼ sortieren und je Kasten wählen: *Automatisch*, *Immer offen*, *Eingeklappt* oder *Aus*. Es gilt für dieses Gerät. Was bald weg muss, Rückrufe und Temperaturwarnungen stehen immer oben.
- **Vorrat** (4.0–4.5 *Lager*, bis 3.x *Dosen*): alles Eingelagerte mit einem Symbol für die Art des Essens, dem Inhalt, dem Namen des Behälters und den Resttagen.
  - **Suche** in Name, Inhalt und Ort; **Filter** nach *läuft bald ab*, *abgelaufen*, *befüllt*, *leer*, *Beutel* oder *Packungen*; **Sortierung** nach MHD, Ort, Ort und Fach, Alphabet oder Kategorie (Ort, Ort und Fach sowie Kategorie gruppiert; *Ort und Fach* zeigt genau, was in jedem Fach liegt). Über der Liste steht, wie viele Behälter angezeigt werden.
  - **⚙ Ansicht** (seit 7.54): Gruppierung, Sortierung, Filter, Kacheln oder Liste und **☑ Auswählen** stecken in einer Zeile, die nennt, was gerade gilt (*⚙ Ablaufdatum / MHD · Kacheln*). Antippen klappt sie auf. So beginnt die Liste gleich darunter.
  - Der Knopf darin wechselt zwischen **Kacheln**, **Liste** und **Karten mit allen Details**. Die Wahl merkt sich das Gerät.
  - Ein gefüllter Behälter öffnet beim Antippen seine Karte, ein leerer lässt sich gleich befüllen (siehe [Behälter befüllen](containers.md#dosen-befüllen)).
  - **＋** legt eine an (siehe [Im Dashboard](containers.md#im-dashboard-empfohlen)), **☑ Auswählen** oder **langes Drücken** auf eine Kachel (seit 5.5) startet die [Auswahl](#mehrere-dosen-auswählen).
  - **Gruppiert nach** in **⚙ Ansicht** wechselt **Liste · Orte · Fächer · Kategorien** (bis 4.12 eigene Seiten in der Leiste); alle vier haben den Umschalter **Lebensmittel | Haushalt | Apotheke** (siehe [Haushaltsartikel](household.md#haushaltsartikel)).
- **Orte**: eine Kachel pro Ort mit der Anzahl der Behälter und wie viele bald ablaufen; Antippen zeigt seine Behälter. Administratoren legen mit **＋** Orte an und benennen sie mit **✏️** um oder ändern ihre Lagerung (siehe [Orte und Labels](areas.md#bereiche-und-labels)).
- **Fächer** (seit 5.5): jedes Fach mit der Anzahl der Behälter und wie viele bald ablaufen, **🏷**, wenn es einen NFC-Tag hat; Antippen öffnet die [Fach-Ansicht](scanning.md#fächer) (Tag, Etikett, Inventur). **🏷 Fächer & Tags** verwaltet Tags und Etiketten für mehrere auf einmal.
- **Kategorien**: dasselbe für Arten von Lebensmitteln (Fisch, Fleisch, Milchprodukte, Vegan & Tofu, Soßen & Gewürze, Gerichte und Reste, Trockenware, …). Die Kategorie stammt aus der eingebauten Haltbarkeitstabelle und ist das Attribut `category` der Entität **Inhalt**. Behälter ohne Treffer stehen unter „Sonstiges“, Behälter mit [mehreren Inhalten](containers.md#mehrere-inhalte-in-einer-dose) verschiedener Art unter „Gemischt“, leere unter „Leer“.
- **Einkaufen**: der [Einkaufsmodus](shopping.md#einkaufsmodus).
- **Rezepte**: dein [Rezeptbuch](recipes.md#rezeptbuch) mit [Rezeptideen](recipes.md#rezeptideen) und Rezepten, die die KI von einem Foto liest. Der Reiter **📅 Woche** (seit 5.5) enthält den [Wochenplan](meal-plan.md#wochenplan) und den Wochenvorschlag; die nächsten Tage bleiben unter Rezepte in einer Zeile zum Aufklappen.

**Die Karte eines Behälters** (in der Kartenansicht oder nach dem Antippen) zeigt oben die häufigen Aktionen als große Knöpfe – **−1**, **Anbrechen** (Packungen), **Leeren / Aufgebraucht** und **Verschieben** –, darunter Inhalt, Menge, MHD und Ort; alles Seltene (Preis, Abteilung, Liste, Mindestbestand, Nährwerte, Wechselintervall, Umwandeln …) liegt unter **Mehr**. Bei Packungen fragt **−1** *Verbraucht* (Haushaltsartikel und Medikamente: *Aufgebraucht*) oder *🗑 Weggeworfen* (wie im Strichcode-Dialog), damit Weggeworfenes in Verlauf, Statistik und Wert landet. **🏷** neben dem Fach öffnet das [Fach](scanning.md#fächer), **📷** neben dem MHD liest es vom Foto, und **📦 …: Vorrat & Verlauf** öffnet die [Produktansicht](#produktverlauf). Im Einzelnen: **−1 bei Packungen** (seit 6.29) bucht sofort *Verbraucht*; die Meldung darunter bietet **↩ Rückgängig** und **🗑 War weggeworfen**. Rückgängig gibt es auch nach dem Anlegen und Einfrieren – jeweils für die eigene Buchung der letzten zwei Minuten, für alle Nutzer.

- Ort (Auswahlfeld; welche Orte angeboten werden, lässt sich mit einem Label eingrenzen, siehe [Orte und Labels](areas.md#bereiche-und-labels)), **Fach** (optional, z. B. „Schublade 2“ im Gefrierschrank; steht auf der Kachel, ist durchsuchbar und wird mit dem Ort sortiert), **Inhalt**, **Menge und Einheit** (**−1** entnimmt eine Portion, ein Stück oder eine Scheibe; bei der letzten fragt es, ob der Behälter geleert werden soll), **MHD** (mit Hinweis „abgelaufen“ oder „noch n Tage“, sobald es bald abläuft; **📷** liest das aufgedruckte Datum vom Foto, seit 5.1), **Eingelagert am** („Jetzt“ setzt die aktuelle Zeit),
- **+1 Tag** verschiebt das MHD um einen Tag, **Geöffnet** kürzt es auf die Haltbarkeit des Inhalts nach dem Öffnen (Werte von USDA FoodKeeper, z. B. Ketchup 6 Monate im Kühlschrank; sonst die KI, sonst die Einstellung, Standard 3 Tage) und zeigt, woher der Wert kommt, **Aufgetaut** macht dasselbe für Essen aus dem Gefrierfach (Standard 2 Tage, nicht wieder einfrieren). Beides verlängert nie ein Datum; ohne Datum wird eines gesetzt,
- **MHD schätzen** (wenn die [Schätzung](best-before.md#mhd-schätzung) aktiv ist, ein Inhalt eingetragen und das MHD leer ist),
- **Vakuum**, **Beim Leeren auf die Einkaufsliste** (sobald eine [Einkaufsliste](shopping.md#einkaufsliste-einrichten) gewählt ist), **Variabler Lagerort** mit **Nach dem Leeren zurück in** (siehe [Behälter befüllen](containers.md#dosen-befüllen)), der **NFC-Tag** eines Behälters (unter dem MHD: **NFC-Tag verknüpfen** für einen beschriebenen Tag, **✍ Neuen Sticker beschreiben** für einen leeren, oder lösen; siehe [NFC-Tags](scanning.md#nfc-tags)), und unter **Mehr** **In Home Assistant öffnen**. Seit 6.7 heißt die Karte nach ihrem **Inhalt** (*Lachs*, darunter klein *Behälter 1*; leer: *Leer · Behälter 1*), und unten stehen **Inhalt ist weg? 😋 Gegessen · 🗑 Weggeworfen** statt eines großen Knopfs *Behälter leeren* oben; die Antwort kommt in den **Verlauf** des Behälters (aufklappbare Liste unten auf der Karte, die letzten zehn Befüllungen).

**Mehr** hat seit 7.54 oben eine **Suche** (*Garantie* findet *Geräte & Garantien*), bei jedem Eintrag eine kurze Erklärung und einen Stern: **☆** antippen, und der Eintrag steht unter **★ Favoriten** ganz oben (auf diesem Gerät). Es sammelt alles Weitere in Abschnitten: *Alltag* (📥 Einkauf einräumen, 📝 Zuletzt eingeräumt, 📋 Inventur, Vorkochen, 💳 Kundenkarten, 🌱 Saisonkalender), *Drucken* (🖨 Etiketten, 📄 Inhaltsliste, 🗓 Wochenplan), *Haushalt* (🔋 Batterien, Akkus & Wechsel), *Überblick* (🗃️ Produkte, 📊 Statistik, 🧊 Gefrierschrank (erscheint, sobald etwas eingefroren ist) – alles Eingefrorene, am längsten zuerst, mit *eingefroren seit* und *beste Qualität bis* (seit 5.8), ♻️ Retten diese Woche, 🛟 Notvorrat, 🧹 Datenpflege) *Einrichtung* (für alle 📲 Widget, Kurzbefehl, NFC, 🔔 Benachrichtigungen, [🗣 Per Sprache](voice.md#larder-per-sprache), 🖥 Küchen-Ansicht und 🏷 Fächer & Tags; für Administratoren 🏷 Etikettendrucker einrichten, 📍 Orte bearbeiten, 🏪 Abteilungen, Behältergrößen, 📦 Export und Import, [🔖 Barcode-Liste](scanning.md#barcode-liste), [🔌 Küchengeräte](recipes.md#gekocht-küchengeräte-und-mengen), [⏱ Diagnose](#diagnose), 🧠 Haltbarkeiten (gelernt) – die [gemerkten Haltbarkeiten](best-before.md#gemerkte-haltbarkeiten-verwalten) – und die Einstellungen der Integration) und *Übernehmen* (Administratoren: 🔄 Aus Grocy übernehmen, 📚 Rezepte importieren). Alte Links wie `?view=areas` funktionieren weiter. Das ☰ links ist die Seitenleiste von Home Assistant.

<p>
<img src="../images/dashboard-more-de.png" width="250" alt="Mehr">
<img src="../images/dashboard-search-de.png" width="250" alt="Suchen">
<img src="../images/dashboard-areas-de.png" width="250" alt="Orte">
<img src="../images/dashboard-recipes-de.png" width="250" alt="Rezepte">
<img src="../images/dashboard-estimates-de.png" width="250" alt="Gemerkte Haltbarkeiten">
</p>

Das Dashboard ist für alle Nutzer sichtbar; nur **Administratoren** können Behälter hinzufügen, Orte ändern und die gemerkten Haltbarkeiten sehen (dieselbe Einschränkung wie in den Einstellungen). Alle anderen bekommen dort keine Knöpfe, die erst nach dem Tippen scheitern (seit 6.38 automatisch geprüft). Seit 7.63 steht dabei, was fehlt: **Mehr** nennt unten **🔒 Nur für Administratoren**, auch die Suche dort, und bei **＋** und **＋ Rezept** steht ein Satz dazu. Sie buchen, kaufen ein, legen Packungen, Beutel und Haushaltsartikel an, kochen nach Rezept und beobachten Produkte; die ✨-Knöpfe bekommen sie mit [*KI für alle im Haushalt*](best-before.md#wer-die-ki-nutzen-darf). Es ist kein klassisches Lovelace-Dashboard und lässt sich nicht mit dem Karten-Editor bearbeiten.

**Links ins Dashboard** (für Scans und Benachrichtigungen, auch für eigene Automationen): `/larder?open=<Geräte-ID>` öffnet einen Behälter (einen leeren mit dem Befüll-Dialog), `/larder?cc=<ID der Dose>` macht dasselbe über die ID des Behälters und zählt als Scan, `/larder?add=<Code>` öffnet den Hinzufügen-Dialog mit dem Code, `/larder?view=recipes` (oder `start`, `containers`, `areas`, `categories`) öffnet eine Seite.

<a id="mehrere-dosen-auswählen"></a>

### Mehrere Behälter auswählen

**☑ Auswählen** in der Zeile **⚙** auf der Seite **Vorrat** oder der Rezeptseite, oder langes Drücken auf eine Kachel, schaltet in die Auswahl: Behälter antippen wählt sie aus, **Alle** wählt alles Angezeigte. Die Leiste unten bietet dann

- **Befüllen (n)** (Administratoren): befüllt alle gewählten *leeren* Behälter auf einmal mit demselben Inhalt, Vakuum, Befüllt am und MHD, z. B. nach dem Vorkochen oder dem Einkauf. Die Menge gilt pro Behälter. Ist die Schätzung aktiv, bekommt jeder Behälter seine eigene.
- **📍 Umräumen** (seit 6.9.1, seit 7.56 für alle im Haushalt): setzt Ort und Fach aller gewählten Einträge – leere Behälter bleiben leer, Inhalt und MHD bleiben. Ein einzelner leerer Behälter geht auch über **📍 Nur umräumen (bleibt leer)** im Befüll-Dialog.
- **✨ Rezeptideen**: fragt die KI nach Rezepten mit genau den gewählten *befüllten* Behältern, egal wann sie ablaufen (abgelaufene bleiben trotzdem draußen).
- **🗑 Leeren (n)** (Administratoren): leert die gewählten gefüllten Behälter, nachdem es **Gegessen** oder **Weggeworfen** gefragt hat (für den Verlauf).
- **🖨 Etiketten**: ein [A4-Etikettenbogen](scanning.md#etikettenbogen) mit den QR-Codes der gewählten Behälter.
- **Fertig** beendet die Auswahl.

**Serien-Scan** (Administratoren): Während der Auswahl fügt **📡 Scannen** jeden gescannten Behälter hinzu. In der Home-Assistant-App erscheint oben ein Umschalter **📷 QR-Code | 📶 NFC**; antippen oder wischen wechselt jederzeit die Methode:

- **QR-Codes** in der Home-Assistant-App unter iOS und Android: Der Scanner der App öffnet sich und bleibt offen, du scannst einen Code nach dem anderen; jeder Treffer zeigt den Namen des Behälters und wie viele ausgewählt sind. Eigene QR-Codes und die originalen Zwilling-Codes funktionieren beide; eine noch nicht angelegter Behälter wird gemeldet. **Zu NFC wechseln** im Scanner (oder Schließen) wechselt zu NFC; der Serien-Scan läuft weiter.
- **NFC-Tags**, die mit einem Behälter verknüpft sind: **NFC** wählen (das schließt den QR-Scanner; solange die Kamera läuft, liest das iPhone keine NFC-Tags). Dann das Handy an einen Tag halten; das iPhone zeigt oben das Banner „In Home Assistant öffnen“, das antippen. Der Behälter wird ausgewählt, und du bleibst auf der Seite. Android liest den Tag direkt. Während ein Serien-Scan läuft, bekommt das Handy nach einem NFC-Scan keine Larder-Benachrichtigung.
- **⏹ Scan beenden** beendet den Serien-Scan. Danach listet ein Kasten **Inventur** die gefüllten Behälter, die *nicht* gescannt wurden (vielleicht schon gegessen, aber nicht geleert); **Diese auswählen** wählt sie aus, z. B. um sie mit **🗑 Leeren** zu leeren.

Danach alle auf einmal befüllen oder Rezeptideen holen. So geht eine Inventur der Gefriertruhe oder das Einräumen nach dem Einkauf schnell.

<p align="center"><img src="../images/dashboard-select-de.png" width="250" alt="Behälter auswählen"></p>


### Karte für deine Dashboards

Die Karte **Larder** zeigt auf jedem Dashboard die Behälter, die bald ablaufen, die dringendsten zuerst. Die Integration lädt sie selbst (keine Ressource nötig), sie steht in der Kartenauswahl; Antippen eines Behälters öffnet ihn im Larder-Dashboard.

```yaml
type: custom:larder-card
title: Läuft bald ab   # optional
days: 3                # optional, Standard: Einstellung „Läuft bald ab“
show_expired: true     # optional
limit: 8               # optional
area: kueche           # optional, Bereichs-ID
```

Die zweite Karte, **Larder: Vorrat**, zeigt, was unter dem [Mindestbestand](stock.md#bestand) ist (mit 🛒 für die Einkaufsliste), Eingekauftes, das noch nicht im Vorrat angelegt ist, und angebrochene Packungen. Antippen einer Zeile öffnet die Produktübersicht bzw. die Packung.

```yaml
type: custom:larder-stock-card
title: Vorrat         # optional
show_bought: true     # optional
show_opened: true     # optional
```

Seit 5.3 gibt es zwei weitere: **Larder: Einkaufen** zeigt die offenen Einträge je Einkaufsliste mit einem Knopf zum Einkaufsmodus, **Larder: Fach** was an einem Ort oder in einem Fach liegt (Ablaufendes zuerst, **−1** für Packungen) – z. B. auf einem Tablet am Kühlschrank.

```yaml
type: custom:larder-shopping-card
title: Einkaufen      # optional
```

```yaml
type: custom:larder-place-card
area: gefrierschrank  # Bereichs-ID
compartment: Schublade 2 # optional
title: Gefrierschrank # optional
```

Seit 7.16 gibt es drei weitere, auch gut lesbar auf einem Wandtablet: **Larder: Wochenplan** (sieben Tage mit Rezeptfotos, heute hervorgehoben, mit **✓ Gekocht**), **Larder: Heute gibt es** (das Gericht von heute groß mit Foto, Portionen, fehlenden Zutaten, **Kochmodus** und **✓ Gekocht**) und **Larder: Batterien & Wechsel** (was fällig ist, mit **✓**).

```yaml
type: custom:larder-week-card
days: 7               # optional, 1 bis 14
```

```yaml
type: custom:larder-today-card
```

```yaml
type: custom:larder-care-card
show_upcoming: 14     # optional: auch, was in 14 Tagen fällig wird
```

Seit 6.0 hat jede Karte einen **visuellen Editor**: in der Kartenauswahl oder mit *Bearbeiten* erscheinen die Optionen als Formular (Überschrift, Tage, Ort, Fach …); YAML geht weiterhin.

Für Automationen gibt es außerdem [Übersichts-Sensoren](reference.md#übersichts-sensoren) (abgelaufen, läuft bald ab, Vorratswert, offene Einkaufseinträge, Notvorrat).


Seit 6.37 verhalten sich die Karten wie das Dashboard: Reißt die Verbindung beim Tippen auf 🛒 oder −1 ab, steht auf der Karte *Keine Verbindung … bitte gleich erneut tippen* – nochmal tippen bucht nicht doppelt. Vorleser nennen jeden Knopf und jedes Feld beim Namen (*Ketchup auf die Einkaufsliste*), die Dialoge der Behälter-Karten (Befüllen, Neu, Rezepte) sind echte Dialoge mit Escape. Geprüft im hellen und dunklen Design und mit den Themes aus [Bedienbarkeit](gut-zu-wissen.md#bedienbarkeit).

### Ein ganzes Dashboard mit einem Klick

Seit 7.16 richtet Larder ein fertiges Dashboard ein: **Heute**, **Läuft bald ab**, **Einkaufen**, **Wochenplan**, **Batterien & Wechsel** und ein Abschnitt je Lagerort, dazu die Badges oben. Es hält sich selbst aktuell, auch wenn ein Lagerort dazukommt. *Genuss / Hobby* bleibt draußen.

**Home Assistant ab 2026.5:** Einstellungen → Dashboards → **Dashboard hinzufügen** → unter *Community-Dashboards* **Larder** wählen.

**Ältere Versionen, oder wenn du etwas weglassen willst:** ein leeres Dashboard anlegen, ⋮ → *Raw-Konfigurationseditor* und das einfügen:

```yaml
strategy:
  type: custom:larder
  # hide: [week, batteries]   # optional: today, expiring, shopping, week, batteries, areas, badges
  # areas: [kueche, keller]   # optional: nur diese Bereiche, in dieser Reihenfolge
```

### Badges und Kachel-Knöpfe

**Badges** (seit 7.16) stehen oben in einer Ansicht: *⏰ 3 laufen bald ab*, *🍽 Heute: Lasagne*, *🔋 2 fällig*. Antippen öffnet die passende Seite von Larder. Im Bearbeiten-Modus oben auf **Badge hinzufügen**, dann **Larder: …**; auf Wunsch verschwinden sie, wenn nichts ansteht.

**Knöpfe auf der Kachel-Karte** (seit 7.16): Eine Kachel mit einer Entität eines Behälters oder einer Packung (z. B. *Inhalt*) bekommt unter *Funktionen* → **Larder: Vorrat** die Knöpfe, die du auswählst: **−1**, **🍳** (alles verbraucht, fragt nach), **🧊** (einfrieren) und **＋1**. Sie buchen wie im Dashboard, mit denselben Rechten.

```yaml
type: tile
entity: text.packung_12_inhalt
features:
  - type: custom:larder-stock-feature
    buttons: [take, eaten, freeze, add]
```

### Journal

<p align="center"><img src="../images/dashboard-journal-de.png" width="250" alt="Journal"></p>

**Mehr → 📒 Journal** (seit 6.16) zeigt jede Buchung der letzten 30 Tage, die neueste zuerst: eingeräumt, entnommen, gegessen bzw. verbraucht, weggeworfen, gekocht, umgeräumt, angebrochen und umgefüllt – mit Menge, Ort (*Keller · Regal → Küche*), Person und Uhrzeit. Filter nach **Person**, **Ort** und **Art**. Erfasst wird alles, egal ob über das Dashboard, die Karte, die Geräteseite, eine Automation oder eine Aktion; ohne Person steht *Automatik* da. Gespeichert wird höchstens einmal pro Minute und beim Beenden von Home Assistant; nach einem Absturz stimmt der Vorrat, nur die letzte Minute des Journals kann fehlen.

**↩ Rückgängig** (Administratoren) stellt die Einträge einer Buchung wieder her, wie sie vorher waren – eine geleerte Packung kommt zurück, eine umgeräumte an ihren alten Platz. Das geht nur, solange sich am Eintrag seitdem nichts geändert hat (sonst zuerst die spätere Buchung rückgängig machen). Verbrauch und Verlauf der Buchung werden mit zurückgenommen; im Journal bleibt sie durchgestrichen stehen.

**🗒 Wofür und warum** (seit 7.22, freiwillig): Nach dem **Wegwerfen** stehen in der Meldung **verschimmelt**, **zu viel gekauft**, **vergessen** und **schmeckte nicht** – ein Tipp, fertig. Nach dem **Entnehmen** steht dort nur ein kleines **🗒 Wofür?** mit **zum Backen**, **verschenkt** und eigenem Text; die letzten eigenen Texte werden vorgeschlagen. Wer nichts antippt, muss nichts tun. Im Journal steht der Grund in der Zeile, **🗒** trägt ihn nach oder ändert ihn (die eigenen Buchungen, Administratoren alle). Die Statistik zeigt die häufigsten Gründe und gibt einen Hinweis, wenn beim selben Produkt derselbe Grund dreimal in vier Monaten vorkommt (*Brot: 4× zu viel gekauft – Kleiner kaufen?*); der Monatsbericht nennt beides. Aus: **Konfigurieren → Funktionen → Zweck und Grund**.

**Gekocht** schreibt seit 7.22 das Gericht dazu: *Mehl −250 g · Pfannkuchen*.

### Datenpflege

Einmal im Monat, solange etwas fehlt, zeigt die Startseite **🧹 Datenpflege** (✕ blendet es bis zum nächsten Monat aus; **Mehr → 🧹 Datenpflege** zeigt es jederzeit): angebrochene Packungen ohne Datum, Packungen ohne MHD, Produkte ohne Preis, Einträge ohne Ort oder Fach und oft verbrauchte Produkte ohne Mindestbestand. Seit 6.3 auch Lebensmittel, die die [Haltbarkeitstabelle](best-before.md#welche-zeile-zählt) nicht erkennt (antippen und die Art wählen, z. B. *Saft / Smoothie*), und die **Vorschläge aus eurem Verlauf** (*vor dem Datum weggeworfen* / *lange danach noch gegessen*, in den Schätzungen übernehmen). Seit 6.7 steht jedes Produkt nur noch **einmal** da, mit allem, was fehlt (*fehlt: MHD · Preis · Ort/Fach*); Antippen öffnet **einen Dialog** mit genau diesen Feldern (Preis, MHD, Ort und Fach, Mindestbestand, Art für die Haltbarkeit) und **Karte öffnen**. Leeres bleibt einfach offen. Mit vollständigen Daten werden Statistik, *reicht noch …*, Einkaufsvorschläge und der Vorratswert genauer. Angebrochene Packungen zeigen auf der Kachel **🫙 angebrochen seit 12.11.**, damit klar ist, warum das Datum kürzer ist als aufgedruckt.

**💤 Lange unberührt (seit 6.26).** Packungen, die seit mindestens einem halben Jahr eingelagert sind und von denen seitdem nie etwas genommen wurde (z. B. die Dose Kichererbsen, die seit über einem Jahr im Vorrat steht), stehen in einer eigenen Gruppe, die ältesten zuerst: **📅 Einplanen** legt sie in den Wochenplan, **✓ Verbraucht/verschenkt** trägt die Packung aus (nicht als weggeworfen), der Name öffnet die Karte. Packungen, die es vor 6.26 schon gab, zählen ab dem Update.

<p align="center"><img src="../images/dashboard-datacare-de.png" width="250" alt="Datenpflege"></p>

### Produktverlauf

**Produktansicht (seit 5.5).** Ein Produktname in der Produktübersicht, **📦 Produkt & Verlauf** im Strichcode-Dialog (auch über die 🔍 Suche) und **📦 …: Vorrat & Verlauf** auf einer Karte öffnen alles zu einem Produkt an einer Stelle: wie viele wo liegen (mit **−1** je Ort und Antippen für die Karte), **Mindestens**, **🔁 Nach Verbrauch nachkaufen**, Preis und Wert, darunter der Verlauf. Er zeigt, was mit einem **Produkt** über alle Behälter, Beutel und Packungen passiert ist – *Schinken war letzte Woche in Behälter 3 und ist diese Woche in Behälter 7*. Oben: wie oft im letzten Jahr, wie lange es im Schnitt gehalten hat, wie viel weggeworfen wurde (mit Wert, wenn der Preis bekannt ist), die Preise im Verlauf und ein Hinweis, z. B. *2 von 6 Mal weggeworfen – lieber kleinere Mengen kaufen oder einfrieren?*. Darunter jeder geleerte oder aufgebrauchte Eintrag mit Datum, gegessen oder weggeworfen, wo er lag und wie lange. Einträge mit gleichem Inhalt zählen als ein Produkt (Groß- und Kleinschreibung egal); ein umbenanntes Produkt beginnt einen eigenen Verlauf. Seit 7.22 steht oben auch, worin es gelandet ist: *🍳 Verwendet in: Pfannkuchen (4×), Pizza (2×)* – gezählt ab 7.22.

<p align="center"><img src="../images/dashboard-history-de.png" width="250" alt="Produktverlauf"></p>

Selten gebrauchte Werte stehen seit 7.63 zusammengeklappt unter **⚙ Selten gebraucht**: Tage nach dem Öffnen, eigene Lagerdauer, Gruppe und Inhalt je Stück. Was gesetzt ist, steht schon in der Zeile.

**Nichts gefunden?** Die 🔍 Suche bietet dann **Einräumen**, **Auf die Liste** und seit 7.63 **🏠 Immer zu Hause haben** an: Du gibst ein Minimum an, und Larder setzt das Produkt auf die Einkaufsliste, sobald weniger da ist.

**Zuletzt verwendet.** **＋** und die leere 🔍 Suche zeigen die zuletzt angelegten Produkte als Chips. Ein Tipp legt eine Packung an ihren üblichen Ort (wo sie jetzt liegt, sonst wo sie zuletzt lag), auch wenn keine mehr da ist; danach Preis und MHD wie beim Einräumen.

### Diagnose

**Mehr → ⏱ Diagnose** (Administratoren, seit 7.30) zeigt, wie lange Larder braucht – nützlich, wenn etwas langsam wirkt:

- **Start mit Home Assistant**: Sekunden für alle Einträge, dazu die letzten zehn Starts mit Version. Gemessen wird beim Neustart von Home Assistant, nicht beim Neuladen eines Eintrags.
- **Dashboard auf diesem Gerät**: wann die Dateien geladen waren, wann die Startseite sichtbar und wann alles da war.
- **Langsamste Anfragen**: im Mittel die Zeit, die Larder arbeitet, die es dabei auf anderes wartet, und die Zeit auf diesem Gerät (mit Verbindung). *Erste* ist die erste Anfrage nach dem Start, sie dauert meist länger. Fotos, Rezeptideen und neue Strichcodes warten auf die KI oder das Internet und stehen deshalb oft oben.
- **Daten**: Zahl der Einträge je Art, Umfang von Verlauf und Journal, Größe der gespeicherten Dateien.

**📋 Kopieren** legt einen kurzen Text in die Zwischenablage, z. B. für eine Fehlermeldung auf GitHub – ohne Namen von Produkten, Orten oder Personen. Larder sendet nichts davon irgendwohin.

## Statistik

<p align="center"><img src="../images/dashboard-stats-de.png" width="250" alt="Statistik"></p>

Ganz oben steht der **Bericht des Vormonats** (siehe [Monatsbericht](notifications.md#monatsbericht)).

**Mehr → 📊 Statistik** im Dashboard zeigt für die letzten 30 oder 90 Tage, ein Jahr oder alles:

- **Jetzt im Vorrat**: gefüllt, leer, läuft bald ab, abgelaufen (und gefüllt ohne MHD).
- **Geleert**: wie viel gegessen und weggeworfen wurde, den Anteil weggeworfen, den Wert des Weggeworfenen (bei Packungen mit Preis) und die durchschnittliche Lagerdauer, bis etwas gegessen wurde.
- **Am häufigsten weggeworfen**, **am häufigsten gegessen** (bei [mehreren Inhalten](containers.md#mehrere-inhalte-in-einer-dose) zählt jeder einzeln) und **weggeworfen nach Ort**.
- **🗑 Was ihr am meisten wegwerft** (seit 6.5): die Top 5 mit Anzahl, Wert und je einem Tipp – *Mindestbestand senken* (wenn es einen gibt), *die Hälfte gleich einfrieren* (wenn es sich einfrieren lässt), sonst *kleinere Packung kaufen*.
- **Letzte Monate** als Balken: gegessen (grün) und weggeworfen (rot).
- **🌍 CO₂** (seit 7.4): eine **Schätzung**, wie viel CO₂ mit dem Weggeworfenen verloren ging – *ca. 2,3 kg CO₂ mit 4 weggeworfenen Lebensmitteln*. Grundlage sind Durchschnittswerte je Lebensmittel oder Gruppe nach ifeu (2020), *Ökologische Fußabdrücke von Lebensmitteln und Gerichten in Deutschland* (vom Acker bis in den Laden, gerundet, z. B. Butter 9,0, Käse 5,7, Hähnchen 5,5, Milch 1,4, Gemüse 0,2 kg CO₂ je kg). Das Gewicht kommt aus der Packungsgröße × Anzahl oder der Menge im Behälter; fehlt beides, nimmt Larder ein typisches Gewicht und sagt, bei wie vielen.
- **🛟 Gerettet** (seit 6.17): was in den letzten Tagen vor dem Datum (Einstellung *läuft bald ab*) gegessen, gekocht oder mit **🧊 Einfrieren** eingefroren wurde – mit Wert, wo der Preis bekannt ist.
- **🎯 Ziel** (seit 6.17): mit *Ziel: weggeworfen unter … %* (**Einstellungen → Geräte & Dienste → Larder → Konfigurieren → Hinweise & Benachrichtigungen**, siehe [Einstellungen](reference.md#einstellungen)) der laufende Monat dagegen – sobald diesen Monat etwas gegessen oder weggeworfen wurde (*33 % weggeworfen – Ziel: unter 5 %*); dieselbe Zeile steht auf der Startseite, Monatsbericht und Wochenrückblick erwähnen es.
- **📈 Trends pro Kategorie** (seit 6.17): pro Kategorie der Haltbarkeitstabelle (Brot, Obst & Gemüse, Milchprodukte …), was in den letzten 3 Monaten weggeworfen wurde, verglichen mit den 3 davor (↑ mehr, ↓ weniger), mit einem Tipp (*Brot: kleiner kaufen oder die Hälfte einfrieren*).
- **🛟 Rettungsquote** (seit 7.12) ganz oben: wie viel diesen Monat verbraucht statt weggeworfen wurde (*Dezember: 93 % – 13 gegessen, 1 weggeworfen*), die Monate davor, die **Serie** *🔥 Seit 12 Tagen nichts weggeworfen* mit Rekord und die **🏅 Meilensteine** des Haushalts (10, 25, 50 … Sachen gerettet, 7, 14, 30 … Tage nichts weggeworfen, ein Monat mit mindestens 90 %) – ein neuer ist markiert, darunter der nächste. Keine Rangliste zwischen Personen; abschalten unter *Meilensteine* in den Hinweis-Einstellungen. Dasselbe steht im Wochen- und Monatsrückblick und im Sensor `sensor.larder_rescue_rate`.
- **📅 Jahresrückblick** (seit 6.17) als Zeitraum: gegessen, gerettet und weggeworfen (Anzahl und €), die meisten Produkte, der Anteil Weggeworfenes und das Vorjahr; das Jahr ist wählbar. Siehe [Jahresrückblick](notifications.md#jahresrückblick).

Die Zahlen kommen aus dem [Verlauf](#export-und-import), sie wachsen also, wenn du Behälter mit **Gegessen** oder **Weggeworfen** leerst. Ohne Angabe geleerte Behälter zählen als weggeworfen, wenn sie abgelaufen waren.

**Haushalt (seit 4.1):** Der Umschalter oben zeigt die Haushalts-Seite: was [Haushaltsartikel](household.md#haushaltsartikel) im Schnitt **pro Monat** kosten, die Ausgaben (ohne Preise: Stück) je Monat der letzten sechs Monate und je Produkt Verbrauch und Ausgaben pro Monat, z. B. *Klopapier: 8 Rollen · 4,00 €*. Gerechnet wird aus den entnommenen Stück (−1, Inventur, letztes Stück) mit Packungsgröße und Preis je Packung zu diesem Zeitpunkt; der Schnitt zählt ab dem ersten Monat mit Entnahmen. Produkte ohne bekannten Preis sind markiert.

<p align="center"><img src="../images/dashboard-household-stats-de.png" width="250" alt="Haushalts-Statistik"></p>

Für eigene Dashboards und Automationen liefert der Service `larder.get_statistics` dieselben Daten (`days` optional). Zum Beispiel als Template-Sensor:

```yaml
template:
  - triggers:
      - trigger: time_pattern
        hours: "/1"
    actions:
      - action: larder.get_statistics
        data:
          days: 30
        response_variable: stats
    sensor:
      - name: Larder weggeworfen (30 Tage)
        state: "{{ stats.waste_percent if stats.waste_percent is not none else 0 }}"
        unit_of_measurement: "%"
        attributes:
          gefuellt: "{{ stats.containers.filled }}"
          abgelaufen: "{{ stats.containers.expired }}"
```

**💶 Eingekauft im … (seit 7.19).** Der Wert dessen, was in den Vorrat kam: Lebensmittel und Haushalt, die Lebensmittel nach Abteilung mit dem Vormonat daneben, dazu die letzten sechs Monate als Balken und der Vormonat bis zum gleichen Tag. Der Preis ist der der Packung, sonst der gemerkte; trägst du ihn später nach, zählt er nachträglich. Einträge ohne Preis werden genannt, nicht geschätzt. Genuss / Hobby, Hausapotheke und Gutscheine zählen nicht mit. Gezählt wird ab 7.19 (beim Update kommen die letzten 30 Tage aus dem Journal dazu); auch ein Import oder das erste Erfassen deines Bestands zählt als eingekauft. Auch der Monatsbericht nennt die Summe.

**Monatsbudget (seit 7.19).** Unter **Einstellungen → Hinweise & Benachrichtigungen → Monatsbudget** trägst du einen Betrag für Lebensmittel und Haushalt ein (0 = keins). Die Startseite zeigt dann *💶 Budget: 312,00 € von 450,00 € (69 %)*. Bei 80 % und bei 100 % kommt je einmal im Monat das Ereignis `larder_budget`; der Blueprint **Larder – budget** macht daraus eine Push-Nachricht:

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fbudget.yaml)

**🔥 Kalorien** (seit 7.24): wie viele Kilokalorien im gewählten Zeitraum gegessen und weggeworfen wurden. Larder rechnet nur, wo Nährwerte **und** Menge bekannt sind (Gramm oder Milliliter mit kcal pro 100 g, Portionen mit kcal pro Portion), und schreibt dazu, auf wie vielen Entnahmen das beruht. Geschätzt wird nichts; die Zahl ist also eher zu niedrig. Nährwerte kommen beim Scannen des Strichcodes dazu. Aus: **Konfigurieren → Funktionen → Kalorien in der Statistik**.

## Export und Import

Im Dashboard **Mehr → 📦 Export und Import** (Administratoren):

- **📄 Vorrat als Tabelle (CSV)**: alle Behälter mit Name, ID, Ort, Fach, Inhalt, Menge, Einheit, Eingelagert am, MHD, Tage übrig, Status, Vakuum und den Nährwerten (Marke, Packung, EAN, kcal, Nutri-Score, Allergene, Nährwerte). [Eigene Felder](stock.md#eigene-felder) stehen als weitere Spalten am Ende. Auf Deutsch mit Semikolon, damit Excel sie direkt öffnet.
- **🕘 Verlauf (CSV)**: jede geleerte Befüllung mit Behälter, Inhalt, Menge, Eingelagert am, MHD, Geleert am, Tage gelagert, ob sie abgelaufen war und ob sie gegessen oder weggeworfen wurde. Ohne die Frage geleerte Behälter (Automation, Geräteseite) haben kein Ergebnis.
- **💾 Gemerkte Haltbarkeiten (Sicherung)**: alle [gemerkten MHD-Werte](best-before.md#gemerkte-haltbarkeiten-verwalten) als JSON-Datei.
- **Haltbarkeiten einlesen**: liest so eine Datei wieder ein, z. B. nach einer Neuinstallation oder auf einem zweiten Home Assistant. Eigene Korrekturen bleiben, wenn die Datei für dieselbe Kombination nur einen Tabellen- oder KI-Wert hat; mit **Vorhandene Schätzungen vorher löschen** ersetzt die Datei alles. Ungültige Einträge werden übersprungen und gezählt.
- **📤 Rezepte exportieren**: siehe [Rezepte aus anderen Apps](recipes.md#mealie-und-rezepte-aus-anderen-apps).

Die Downloads öffnen sich über einen Link, der fünf Minuten gilt, auch in der Home Assistant App.

### Aus Grocy übernehmen

Du kommst von [Grocy](https://grocy.info)? **Mehr → 🔄 Aus Grocy übernehmen** (Administratoren) übernimmt den Vorrat einmalig: Jeder Bestandseintrag wird eine [Packung](stock.md#beutel-und-packungen) mit Produktname, Menge, MHD, Strichcodes und *angebrochen*; Grocys *Tage nach dem Öffnen* werden zum [eigenen Wert](best-before.md#mhd-schätzung) des Produkts. Grocy hat keine Exportdatei, deshalb liest Larder Grocys eigene REST-API: Adresse (z. B. `http://192.168.1.20:9283`) und einen API-Schlüssel aus Grocy (*Einstellungen → API-Schlüssel verwalten*) eingeben. Der Schlüssel wird nur für die Abfrage verwendet und nicht gespeichert. Eine **Vorschau** zeigt, was gefunden wurde; Grocy-Orte mit dem Namen eines Home-Assistant-Orts werden zugeordnet, die übrigen wählst du. Produkte behalten ihre eigenen Namen – nichts wird mit ähnlichen Larder-Produkten zusammengelegt. Zweimal ausführen legt die Packungen doppelt an.

Für Fehlerberichte sammelt **Diagnose herunterladen** (⋮ am Eintrag eines Behälters unter Einstellungen → Geräte & Dienste → Larder) die Einstellungen, den Behälter und seine Entitäten. Die geheime Webhook-ID und die gemerkten Haltbarkeiten selbst sind nicht enthalten.
