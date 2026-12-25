# Gut zu wissen

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/good-to-know.md)

Kurze Antworten auf die häufigsten Fragen und die Regeln, nach denen Larder überall arbeitet. Die Details stehen auf den verlinkten Seiten.

<!-- toc -->
- **[Wo ist was?](#wo-ist-was)**
- **[Einlagern: überall dieselben Regeln](#einlagern-überall-dieselben-regeln)**: [Nachtragen: zuletzt eingeräumt](#nachtragen-zuletzt-eingeräumt)
- **[Entnehmen](#entnehmen)**
- **[Umräumen](#umräumen)**
- **[Unbekannte Produkte](#unbekannte-produkte)**
- **[Einkaufsliste: kurz erklärt](#einkaufsliste-kurz-erklärt)**
- **[Nachkaufen: was wann?](#nachkaufen-was-wann)**
- **[Packungen mit mehreren Stück](#packungen-mit-mehreren-stück)**
- **[Weniger wegwerfen](#weniger-wegwerfen)**
- **[MHD](#mhd)**
- **[QR-Codes und NFC-Tags](#qr-codes-und-nfc-tags)**
- **[Scannen: welche Codes Larder versteht](#scannen-welche-codes-larder-versteht)**
- **[Schnellzugriff](#schnellzugriff)**
- **[Larder per Sprache](#larder-per-sprache)**
- **[Für Automationen](#für-automationen)**: [Für Erweiterungen](#für-erweiterungen) · [Für alle Bereiche](#für-alle-bereiche) · [Wochenplan und Kalender](#wochenplan-und-kalender)
- **[Sicher lagern: Verbrauchsdatum, aufgetaut, nicht wieder einfrieren](#sicher-lagern-verbrauchsdatum-aufgetaut-nicht-wieder-einfrieren)**
- **[Funktionen ausblenden](#funktionen-ausblenden)**
- **[Wer darf was?](#wer-darf-was)**: [Haustiere](#haustiere)
- **[Lebensmittel, Haushalt, Apotheke, Gutscheine](#lebensmittel-haushalt-apotheke-gutscheine)**
- **[Benachrichtigungen: welcher Blueprint wofür?](#benachrichtigungen-welcher-blueprint-wofür)**
- **[Sprachen](#sprachen)**
- **[Bedienbarkeit](#bedienbarkeit)**
- **[Verbindung weg, Neustart, alte Daten](#verbindung-weg-neustart-alte-daten)**
- **[Probleme lösen und Fehler melden](#probleme-lösen-und-fehler-melden)**
- **[Zurück an die Community](#zurück-an-die-community)**
- **[Deine Daten](#deine-daten)**
<!-- /toc -->

## Wo ist was?

✨ braucht eine [KI](best-before.md#ki-optional) (für Nicht-Administratoren seit 6.38 mit [*KI für alle im Haushalt*](best-before.md#wer-die-ki-nutzen-darf)), 🔑 nur Administratoren – für alle anderen sind diese Knöpfe ausgeblendet (seit 6.35).

| Ich möchte … | Dort |
|---|---|
| sehen, was bald abläuft | **Start** (Kacheln oben), die [tägliche Zusammenfassung](kitchen.md#tägliche-zusammenfassung) oder die Karte [Larder](dashboard.md#karte-für-deine-dashboards) |
| ein Produkt finden | **🔍** oben auf jeder Seite: jeder Ort mit Anzahl und MHD |
| irgendetwas scannen | **📷** oben auf jeder Seite (Home Assistant App): Strichcode, Dosen-Code oder Fach-Etikett |
| den Einkauf einräumen | **📥 Einkauf einräumen** (Startseite, Vorrat, Einkaufen, Mehr): **📷 Scannen**, **🧾 Kassenbon oder Rechnung** oder **✍️ Von Hand** – oder beim Einkaufen im **🛒 Einkaufsmodus** abhaken |
| einen Kassenbon oder eine Rechnung lesen | **📥 Einkauf einräumen → 🧾 Kassenbon oder Rechnung** (Startseite, Vorrat, Einkaufen, Mehr) – erst Foto oder PDF wählen, dann prüfen |
| etwas auf die Einkaufsliste setzen | **🛒 Einkaufen → Auf die Liste …** oder ein Chip **Schnell dazu**; eine Liste aus dem Chat einfach dort einfügen ([kurz erklärt](#einkaufsliste-kurz-erklärt)) |
| eine Online-Bestellung vorbereiten | **🛒 Einkaufen → ⋯ Mehr → 📦 Bestellung vorbereiten** ([Online-Bestellung](kitchen.md#online-bestellung)) |
| sehen, was ich kochen kann | **📖 Rezepte**, Sortierung **Passt zum Vorrat**; **✨ KI-Ideen aus deinen Resten** mit KI |
| sehen, was diese Woche weg muss | **Mehr → ♻️ Retten diese Woche** |
| Dosen oder Packungen an einen anderen Ort bringen | **☑ Auswählen → 📍 Umräumen**, eine leere Dose auch über **Nur umräumen** im Befüll-Dialog ([Umräumen](#umräumen)) |
| Produkte gruppieren (Milch), Inhalt je Stück, Grundpreis €/kg, Menge pro Klick | Produktansicht (Produktname in **Mehr → 🗃️ Bestand**) ([Gruppen und Inhalt](containers.md#gruppen-inhalt-und-grundpreis)) |
| sehen, was noch an Angaben fehlt | **Mehr → 🧹 Datenpflege**: je Produkt, was fehlt, alles in einem Dialog |
| sehen, was mit einem Produkt passiert ist | **📜 Verlauf** – in der Bestands-Ansicht, im Strichcode-Dialog oder **📜 Verlauf von …** auf einer Karte |
| den Bestand mit Mindestbestand und Preisen sehen | **Mehr → 🗃️ Bestand** |
| zählen, was wirklich da ist | **Mehr → 📋 Inventur** oder **📋 Inventur starten** in einem Fach |
| einem Fach einen Tag geben oder ein Etikett drucken | neuen Tag direkt am Fach scannen oder **Mehr → 🏷 Fächer & Tags** |
| sehen, was angebrochen ist und wie lange es noch hält | **Start → 🔓 Angebrochen** (*seit … angebrochen*), die Karte zeigt *nach dem Öffnen … haltbar* ([Angebrochene Packungen](containers.md#angebrochene-packungen)); wöchentlich per [Angebrochenes](kitchen.md#angebrochenes) |
| eintragen, wie viel noch drin ist, oder eine Packung wiegen (Leergewicht, Waage, Mindestmenge in Gramm) | **⚖ Gewicht** auf der Karte ([Füllstand und Gewichte](containers.md#füllstand-und-gewichte)) |
| das MHD fotografieren statt tippen | beim Einräumen **Preis/MHD → 📷** ✨ |
| eine eigene Haltbarkeit für ein Produkt festlegen | **Mehr → 🧠 Haltbarkeiten (gelernt)** 🔑 oder in der Produktansicht; alle Wege: [Gemerkte Schätzungen](best-before.md#gemerkte-schätzungen-verwalten) |
| wissen, was aufgetaut ist und nicht wieder eingefroren werden darf | Karte und Startseite zeigen **aufgetaut** ([Sicher lagern](#sicher-lagern-verbrauchsdatum-aufgetaut-nicht-wieder-einfrieren)) |
| Reste einlagern (auch ohne Rezept) | **Start → 🥡 Reste einlagern** oder **Mehr → 🥡 Reste einlagern**: eintragen, was übrig ist, dann eine leere Dose, **🛍 In einen Beutel** oder **📦 In eine Box (ohne Etikett)** – Inhalt *Gulasch (Rest vom …)* und das kurze Reste-MHD sind vorbelegt; nach **🍳 Gekocht** fragt Larder von selbst |
| mehrere Sachen auf einmal auf die Liste setzen | eine Liste (eine Zeile pro Produkt) ins Feld **Auf die Liste …** einfügen ([kurz erklärt](#einkaufsliste-kurz-erklärt)) |
| im Laden erinnert werden, was noch fehlt | Blueprint **Erinnerung im Laden** unter **Mehr → 🔔 Benachrichtigungen → Weitere Blueprints** ([Gemeinsam einkaufen](kitchen.md#gemeinsam-einkaufen)) |
| Preise in verschiedenen Läden vergleichen | **🛒 Einkaufen → 📍 Wo bist du?** und **🏪 Preise je Laden** in der Produktansicht ([Einkaufsliste](kitchen.md#einkaufsliste)) |
| jede Woche Milch auf die Liste | **🛒 Einkaufen → ⋯ Mehr → 🔁 Wiederkehrend** ([Wiederkehrende Einkäufe](kitchen.md#wiederkehrende-einkäufe)) |
| die Woche ohne KI nach Regeln füllen (Montag vegetarisch, Freitag Fisch) | **Rezepte → Wochenplan → 🧩 Woche füllen** ([Woche füllen nach Regeln](kitchen.md#woche-füllen-nach-regeln)) |
| sehen, was gerade Saison hat | **Mehr → 🌱 Saisonkalender**; 🌱 in Einkaufsliste und Rezeptbuch ([Saisonkalender](kitchen.md#saisonkalender)) |
| Kundenkarte und Gutscheine an der Kasse zeigen | **🛒 Einkaufen → 💳 Kasse**; Karten unter **Mehr → 💳 Kundenkarten** ([An der Kasse](kitchen.md#an-der-kasse)) |
| etwas nicht bekommen | im Einkaufsmodus **⏭** neben dem Eintrag: nächstes Mal oder anderer Laden ([An der Kasse](kitchen.md#an-der-kasse)) |
| die Einkaufsliste an jemanden ohne Home Assistant schicken | **🛒 Einkaufen → ⋯ Mehr → 📤 Liste teilen** ([An der Kasse](kitchen.md#an-der-kasse)) |
| Portionen umrechnen, Nährwerte pro Portion, Ernährung und Allergene | im Rezept **👥 − 4 Personen +**; Ernährung beim Bearbeiten, Allergene in den Einstellungen ([Rezeptbuch](kitchen.md#rezeptbuch), [Allergene](containers.md#allergene-im-haushalt)) |
| bei Rückrufen gewarnt werden | automatisch auf der Startseite; Push über **Bald leer, Rückrufe, Wechsel** ([Rückrufwarnungen](containers.md#rückrufwarnungen)) |
| sehen, was lange unberührt herumliegt | **Mehr → 🧹 Datenpflege → Lange unberührt** ([Datenpflege](dashboard.md#datenpflege)) |
| mit einem NFC-Tag am Kühlschrank gleich einräumen | einen neuen Tag scannen und als **Schnellzugriff** zuordnen ([Schnellzugriff](#schnellzugriff)) |
| gewarnt werden, wenn Kühl- oder Gefrierschrank zu warm ist | Temperatursensor in den Bereichseinstellungen zuweisen; Warnung auf der Startseite ([Einstellungen](reference.md#einstellungen)) |
| Produkte zu Open Food Facts beitragen | **Mehr → 🗃️ Bestand →** Produkt → **🌍 An Open Food Facts senden** 🔑 (Konto in den Einstellungen) ([Zurück an die Community](#zurück-an-die-community)) |
| Larder in einem eigenen Home-Assistant-Dashboard zeigen (fertiges Dashboard, Karten, Badges, Knöpfe auf der Kachel) | [Ein ganzes Dashboard mit einem Klick](dashboard.md#ein-ganzes-dashboard-mit-einem-klick), [Karten](dashboard.md#karte-für-deine-dashboards) |
| Automationen bauen (z. B. Licht rot, wenn etwas abläuft) | Sensoren von Larder ([Übersichts-Sensoren](reference.md#übersichts-sensoren)), Aktionen und Ereignisse ([Für Automationen](#für-automationen)) |
| Wein, Tabak oder Hobby-Vorrat getrennt und ausgeblendet führen (ohne MHD) | **Mehr → Bereiche bearbeiten** → Bereich → **Für: Genuss / Hobby**; dann Reiter **🍷 Genuss** ([Genuss / Hobby](containers.md#genuss--hobby)) |
| sehen, wie viel wir retten (Quote, Serie *🔥 nichts weggeworfen*) | **Mehr → 📊 Statistik**, ganz oben ([Statistik](dashboard.md#statistik)) |
| Angebote für das, was wir brauchen | Einstellungen → Konfigurieren → **Angebote, Coupons und Kassenbons** (Sensoren einer Prospekt-Integration); 🏷 auf der Einkaufsliste ([Angebote](kitchen.md#angebote)) |
| Rezepte aus Mealie nutzen | **📖 Rezepte → 🥘 Mealie** (mit der Mealie-Integration) ([Mealie](kitchen.md#mealie-und-rezepte-aus-anderen-apps)) |
| mit einem Tag oder QR-Code ein Stück entnehmen (Klopapier) | Blueprint **Per Tag oder QR-Code entnehmen** unter **Mehr → 🔔 Benachrichtigungen → Weitere Blueprints** ([So geht's](scanning.md#ein-stück-per-tag-entnehmen)) |
| eine Buchung rückgängig machen | **↩ Rückgängig** in der Meldung direkt danach (2 Minuten) oder **Mehr → 📒 Journal** 🔑 ([Journal](dashboard.md#journal)) |
| Larder ausprobieren, ohne es zu installieren | die [Online-Demo](https://yan14.github.io/ha-larder/?lang=de&tour=1) mit kurzer Einführung |
| eine Fehlermeldung oder Protokoll-Warnung verstehen, einen Fehler melden | [Probleme lösen und Fehler melden](#probleme-lösen-und-fehler-melden) |
| Bereiche (mit ihrer Lagerart), Abteilungen (auch eigene), Größen, Export, Import aus Grocy, Einstellungen ändern | **Mehr → Einrichtung** 🔑 |

Alles, was früher im Menü ⋮ war, steht seit 5.0 unter **Mehr**; auf der Seite **Vorrat** ordnet **Gruppiert nach** nach Bereich, Fach oder Kategorie.

## Einlagern: überall dieselben Regeln

Egal wie ein Produkt hereinkommt – **📥 Einkauf einräumen** (Scannen, Kassenbon oder Rechnung, von Hand), Abhaken im **Einkaufsmodus**, **Eingekauft – in den Vorrat?** auf der Startseite, **＋ Neue Packung hinzufügen** im Strichcode-Dialog oder ein Chip **zuletzt verwendet** unter ＋ –, Larder macht dasselbe:

1. Ein **bekanntes** Produkt kommt an seinen **üblichen Ort** (wo das meiste davon liegt). Es **zählt zu einem Eintrag ohne MHD** dort dazu; sonst entsteht ein neuer Eintrag.
2. **Preis und MHD** lassen sich gleich eintragen (**Preis/MHD**, 📷 liest das MHD vom Foto). Eine Packung mit eigenem MHD bekommt einen **eigenen Eintrag**, damit die älteste zuerst verbraucht wird.
3. Der **Preis** kommt in den Preisverlauf des Produkts.
4. Der passende Eintrag auf der **Einkaufsliste wird abgehakt**, und *Eingekauft – in den Vorrat?* bietet ihn nicht noch einmal an.
5. **＋1** legt eine weitere Packung desselben Produkts dazu, ohne erneut zu scannen; Preis und MHD gelten dann für alle.
6. Seit 6.1 wird das **MHD vorgeschlagen**: aus früheren Käufen genau dieses Produkts (*die Milch hatte beim letzten Einräumen noch 9 Tage*), sonst – nur bei frischen Lebensmitteln – aus der Haltbarkeitstabelle. Ein Vorschlag hat einen gestrichelten Rahmen; prüfen und bei Bedarf ändern. Ähnliche Produkte teilen sich nie ihre Daten (*Heinz Ketchup* und *Heinz Ketchup Zero* bleiben getrennt).

### Nachtragen: zuletzt eingeräumt

<p align="center"><img src="../images/dashboard-putlist-de.png" width="250" alt="Eben eingeräumt"></p>

Seit 6.1 (seit 6.18 als einzige Liste, mit Name und Art der neuen Produkte und **Später**) öffnen **Fertig** nach dem Einräumen und **Anlegen** nach einem Kassenbon **📝 Eben eingeräumt**: eine Liste mit **Preis**, **MHD**, **Bereich** und **Fach** jeder Zeile, alles änderbar, einmal **Speichern**. Gespeichert wird nur, was sich geändert hat; ein MHD für die neuen Packungen gibt ihnen einen eigenen Eintrag. **Mehr → 📝 Zuletzt eingeräumt** zeigt dieselbe Liste für die letzten 7 Tage (*Nur Unvollständiges* ist voreingestellt), damit du nichts einzeln suchen musst. Seit 7.23.1 gibt es bei der Art auch **Genuss / Hobby**: Zur Wahl stehen dann nur diese Bereiche, und nach einem MHD wird nicht gefragt.

**Ohne Strichcode** (Obst, Brot vom Bäcker) trägst du beim Scannen den Namen ins Feld **Name (Obst, Brot …)** ein. **✍️ Von Hand** fragt zuerst, was es ist: Einvakuumiertes vom Metzger wird ein **Beutel** und bekommt gleich seinen **NFC-Tag**; eine schon angelegte Lebensmittel-Packung wird auf ihrer Karte unter **Mehr → Umwandeln in … → Beutel** zum Beutel. Eine **Rechnung** als PDF (z. B. von REWE online) liest *Kassenbon oder Rechnung* genauso wie ein Foto vom Kassenbon – seit 6.18 auch lange, mehrseitige Rechnungen (bis 120 Positionen) und PDFs, die eine App ohne Dateityp schickt.

Nur **unbekannte** Produkte öffnen einen Dialog (siehe unten). Seit 6.13 bekommt dort **jedes Produkt seinen eigenen Platz** – vorgeschlagen aus Gruppe, Produkt oder Haltbarkeitstabelle (Butter → Kühlschrank), angebrochene Packungen zählen nicht mit ([Einräumen pro Produkt](containers.md#einräumen-pro-produkt-an-seinen-platz)). Details: [Bestand](containers.md#bestand), [Einkaufsmodus](kitchen.md#einkaufsmodus).

**Genuss / Hobby erkennen (seit 7.29):** Liegt eine Marke oder Sorte schon in einem [Genuss-Bereich](containers.md#genuss--hobby), schlägt Larder für ein neues Produkt diesen Bereich vor statt *Haushalt* – beim Einräumen, nach dem Scannen und bei **＋** (dort als Knopf **🎉 Gehört wohl zu Genuss / Hobby**). Es bleibt ein Vorschlag, und nur wer diese Bereiche sehen darf, bekommt ihn. Gibt es die Marke auch in der Küche, rät Larder nicht.

## Entnehmen

- **−1** nimmt eine Packung (Haushaltsartikel: ein Stück). Überall – auf der Karte, in der Fach-Ansicht, im Strichcode-Dialog und in einer Push – fragt es **Verbraucht** oder **🗑 Weggeworfen**.
- **Weggeworfen** zählt im Verlauf, in der [Statistik](dashboard.md#statistik), im Monatsbericht und bei *ca. X € weggeworfen*; verbraucht zählt als Verbrauch (für *reicht noch …* und *nach Verbrauch nachkaufen*).
- Die **letzte** Packung eines Eintrags entfernt den Eintrag; eine Dose wird **geleert** (sie behält ihren Code und lässt sich wieder befüllen), ein Beutel verschwindet.
- **Direkt auf der Startseite:** Unter jeder Kachel *bald verbrauchen* stehen **😋 Gegessen** (bei Abgelaufenem **🗑 Weggeworfen**) und, wenn es sich einfrieren lässt, **🧊 Einfrieren**. Auf der Karte einer Dose stehen **Gegessen** und **Weggeworfen** unten.
- **Gekocht:** *🍳 Gekocht* an einem Rezept oder im Wochenplan nimmt die Zutaten aus dem Vorrat (die Dose mit dem frühesten Datum zuerst) und bietet an, **Reste in eine leere Dose** zu füllen ([Rezeptbuch](kitchen.md#rezeptbuch)).
- **Anbrechen** (Packungen) markiert eine Packung als angebrochen, auf Wunsch an einem anderen Ort (z. B. im Kühlschrank), und verkürzt ihr MHD. **In Dose umfüllen** füllt eine Packung in eine leere Dose um – oder in eine **neue**, die gleich dort angelegt wird.

## Umräumen

Nur der Ort ändert sich – Inhalt, Menge und MHD bleiben, eine leere Dose bleibt leer:

- **Mehrere auf einmal:** **Vorrat → ☑ Auswählen** (oder lange auf eine Kachel drücken), Einträge antippen, **📍 Umräumen**, Bereich und Fach wählen. Die schon benutzten Fächer des Bereichs stehen als Chips darunter.
- **Eine leere Dose:** Antippen öffnet den Befüll-Dialog; unten steht **📍 Nur umräumen (bleibt leer)**.
- **Packungen teilen:** Auf der Karte einer Packung verschiebt **Verschieben** auch nur einen Teil (z. B. 2 von 6 in den Keller).
- Umräumen dürfen Administratoren, weil es den Bereich in Home Assistant ändert.

## Unbekannte Produkte

Einen Strichcode, den Larder noch nicht kennt, sucht es in Open Food Facts (Lebensmittel), Open Beauty Facts, Open Products Facts und Open Pet Food Facts. Unbekannte Produkte werden beim Einräumen, Einkaufen oder Scannen **gesammelt** und **am Ende gemeinsam** angelegt: Lebensmittel als **Packungen**, alles andere als **Haushaltsartikel**. Der Kassenbon markiert Haushaltswaren mit 🧻. Wurde ein Produkt umbenannt, merkt sich Larder seinen Strichcode; Packungen ohne Strichcode lassen sich mit **🔗 Mit Produkt im Vorrat verknüpfen** zuordnen.

## Einkaufsliste: kurz erklärt

Alles auf der Seite **🛒 Einkaufen** ([Einkaufsmodus](kitchen.md#einkaufsmodus)):

- **Liste aus dem Chat übernehmen:** Kopiere die Liste mit Zeilenumbrüchen (z. B. aus WhatsApp oder Notizen) und füge sie in **Auf die Liste …** ein (auf dem iPhone lange ins Feld drücken → *Einsetzen*). Mit mehr als einer Zeile öffnet sich eine Vorschau mit einem Eintrag je Zeile; wegklicken, was nicht drauf soll, dann **Auf die Liste**. Striche, Punkte und Nummern am Zeilenanfang fallen weg, Doppeltes kommt nicht auf die Liste, höchstens 50 Zeilen. Tippen mit der Eingabetaste setzt dagegen immer nur einen Eintrag.
- **Schnell dazu:** Die Chips unter dem Feld zeigen, was ihr oft kauft (in den letzten 60 Tagen eingeräumt) und was zuletzt gestrichen oder eingeräumt wurde – nie, was schon auf der Liste steht. Beim Tippen schlägt das Feld deine Produkte vor.
- **Menge und Notiz:** Eintrag antippen, z. B. **2×** und *laktosefrei*. **2×** legt beim Abhaken zwei Packungen in den Vorrat. Listen, die keine Beschreibung speichern können, bekommen die Notiz in Klammern hinter den Namen (*Milch (2× · fettarm)*); Larder erkennt das Produkt trotzdem.
- **Ähnliches bleibt getrennt:** *Milch* und *Fettarme Milch*, *Heinz Ketchup* und *Heinz Ketchup Zero* sind immer eigene Einträge.
- **Abhaken oder streichen:** **○ Abhaken** heißt gekauft – es kommt in den Vorrat (mit **Rückgängig** in der Meldung). **✕ Streichen** heißt nicht mehr nötig – es verschwindet von der Liste, nichts kommt in den Vorrat (auch mit **Rückgängig**). Hat ein Produkt einen Mindestbestand, kommt es wieder auf die Liste, sobald es knapp wird.
- **Summe:** oben *ca. 19,24 € offen · 5,37 € im Korb · 1 ohne Preis* – mit den Preisen des gewählten Ladens, sonst den zuletzt bezahlten.
- **Abteilungen:** Die Liste steht in der Reihenfolge deines Ladens (Nudeln & Reis, Konserven, Backen, Gewürze, Internationale Küche, Süßes & Snacks …). **Mehr → 🏪 Abteilungen** ändert die Reihenfolge und legt **eigene Abteilungen** an; auf der Karte eines Produkts wählst du seine Abteilung. **📍 Wo bist du?** filtert nach Laden, **＋ Geschäft** legt einen an.
- **Aktuell ohne Knopf:** Die Seite aktualisiert sich selbst, wenn jemand anderes etwas auf die Liste setzt. *Bestellung vorbereiten*, *Wiederkehrend*, *Vorlagen* und *Aktualisieren* stehen unter **⋯ Mehr**.
- **Gemeinsam einkaufen** (seit 6.20): **📣 Ich gehe einkaufen** fragt den Haushalt, ob noch etwas fehlt; **📋 Vorlagen** wie *Grillen* setzen mit einem Tipp alles auf die Liste; im Laden erinnert eine Push an das Offene ([so geht's](kitchen.md#gemeinsam-einkaufen)).

## Nachkaufen: was wann?

| Funktion | Wann es etwas auf die Liste setzt | Einrichten |
|---|---|---|
| **Beim Leeren auf die Einkaufsliste** | wenn eine Dose geleert wird | Schalter auf der Karte einer Dose |
| **Mindestbestand** | sobald weniger Packungen da sind als der Mindestbestand | Bestands-Ansicht oder Karte einer Packung |
| **⏳ Bald leer** | wenn ein Produkt mit Mindestbestand laut Prognose nur noch bis zum nächsten Einkauf reicht – auf der Startseite, auf Wunsch gleich auf die Liste | Einstellung *Bald leer: gleich auf die Einkaufsliste* |
| **🔁 Nach Verbrauch nachkaufen** | wenn es laut Verbrauch nicht bis zum nächsten Einkauf reicht – auch ohne Mindestbestand, einmal pro Einkauf | Bestands-Ansicht, je Produkt |
| **Wiederkehrende Einkäufe** | an festen Wochentagen oder alle n Tage (Brot, Wasser) | **⋯ Mehr → 🔁 Wiederkehrend** im Einkaufsmodus |
| **Bestellung vorbereiten** | auf Knopfdruck: was bis zur übernächsten Lieferung ausgeht, zum Kopieren oder auf die Liste | **⋯ Mehr → 📦 Bestellung vorbereiten** im Einkaufsmodus |
| **Wechsel** | was regelmäßig gewechselt oder geprüft wird (Wasserfilter, Entkalken, Rauchmelder) – auch ohne Vorrat, per Code oder Sensor | **Mehr → 🔋 Batterien, Akkus & Wechsel**, Karte eines Haushaltsartikels |

Jeder Listeneintrag von Larder merkt sich Produkt, Marke, Packung und Ort, damit Abhaken es [in den Vorrat](#einlagern-überall-dieselben-regeln) legt. Details: [Einkaufsliste](kitchen.md#einkaufsliste).

## Packungen mit mehreren Stück

Kinderriegel (5 Stück), Klopapier (8 Rollen), Wasser (6 Flaschen): gekauft wird die Packung, verbraucht das einzelne Stück. Dafür gibt es **Stück je Packung**. Larder zählt dann **Stück**, die Einkaufsliste rechnet in **Packungen**.

| Beispiel | Einrichten | Ergebnis |
|---|---|---|
| **Klopapier** (Haushaltsartikel) | Beim Anlegen *2 × 8 Rollen* eintragen (Packungen × Stück je Packung, Name des Stücks) | Bestand *16 Rollen · 2 Packungen* |
| **Kinderriegel** (Lebensmittel-Packung, seit 6.11) | Seit 6.16 beim Anlegen *2 × 5* (Packungen × **Stück je Packung**); auch beim Einräumen neuer Produkte und vom Kassenbon. Nachträglich: Karte → **Nährwerte** → **Stück je Packung** | Bestand *10 · 2 Packungen* |

- **−1 nimmt ein Stück** (einen Riegel, eine Rolle) – auf der Karte, beim Strichcode-Scan und in der Inventur, die ebenfalls Stück zählt. Soll ein Klick mehr nehmen, stellst du **➖ Menge pro Klick** in der Produktansicht ein.
- **Der Mindestbestand gilt in Stück.** *Mindestens eine Packung Kinderriegel* heißt also **Mindestbestand 5**, *mindestens zwei Packungen Klopapier* **16**.
- **Auf die Einkaufsliste kommen ganze Packungen**, aufgerundet: Bei 3 Riegeln und Minimum 5 steht dort *Kinderriegel (1 Packung)*.
- **Einräumen** per Strichcode (📥) legt eine ganze Packung dazu, also 5 Riegel bzw. 8 Rollen.
- **Preis** ist der Preis einer Packung; Grundpreis und Wert rechnen pro Stück weiter.

Details: [Haushaltsartikel](containers.md#haushaltsartikel) · [Gruppen, Inhalt und Grundpreis](containers.md#gruppen-inhalt-und-grundpreis).

## Weniger wegwerfen

- **🧊 Einfrieren statt wegwerfen:** Was im Kühlschrank in 2 Tagen abläuft und sich einfrieren lässt, bekommt **🧊 Einfrieren** – auf der Startseiten-Kachel, in der Push und in der Retten-Liste. Es wandert in den Gefrierschrank und bekommt das Tiefkühl-Datum.
- **♻️ Retten diese Woche:** **Mehr → ♻️ Retten diese Woche** (und auf Wunsch sonntags als Push) zeigt, was diese Woche weg muss und noch nicht eingeplant ist, mit **In den Wochenplan**.
- **Tiefkühl zuerst:** Eingefrorenes, dessen beste Qualität bald endet, kommt in Wochenvorschlag und Rezeptideen nach vorne (Einstellung *Tiefkühl vorziehen*).
- **Was ihr am meisten wegwerft:** steht in der [Statistik](dashboard.md#statistik), mit einem Tipp je Produkt.

## MHD

- **Aufgedruckt oder geschätzt:** Bei Packungen trägst du das aufgedruckte MHD ein (oder 📷 liest es vom Foto); bei Dosen und Beuteln [schätzt](best-before.md#mhd-schätzung) Larder es aus Inhalt und Lagerort (Tabelle, optional KI) – die Schätzung ersetzt nie ein Datum, das du eingetragen hast.
- **Angebrochen / Aufgetaut** verkürzen das MHD (verlängern nie); eine angebrochene Packung zeigt **🫙 angebrochen seit …**, damit klar ist, warum das Datum kürzer ist als aufgedruckt. Seit 7.24.2 gilt auch jede in Gramm oder Milliliter gezählte Packung als angebrochen, in der weniger als die volle Menge ist. Kennt Larder den Tag nicht, steht nur **🫙 angebrochen** da; das MHD bleibt dann, wie es ist. In Genuss-Bereichen setzt das Öffnen seit 7.25 nie ein geschätztes MHD, Larder merkt sich nur den Tag.
- **+1 Tag** verschiebt ein Datum von Hand; **MHD +2 Tage** in einer Push macht dasselbe aus der Benachrichtigung.
- Die Tage stehen in Worten: **morgen**, **in 3 Tagen**, **in 2 Monaten**, **seit gestern abgelaufen**.
- **Wo etwas lagert, zählt:** Die Schätzung richtet sich nach der **Lagerart** des Bereichs (Kühlschrank, 0-°C-Fach, Gefrierschrank, Vorrat). **Mehr → 📍 Bereiche bearbeiten** zeigt, als was Larder jeden Bereich erkannt hat, und lässt dich die Lagerart wählen, wenn nichts erkannt wurde.
- **Unbekanntes Produkt:** Kennt die Haltbarkeitstabelle ein Produkt nicht, steht es in der **Datenpflege**; dort (oder in der Produktansicht unter **🧭 Art für die Haltbarkeit**) wählst du, wie Larder es behandeln soll.
- **Vakuum:** Beim ersten Befüllen fragt Larder, ob ihr ein Vakuumiergerät habt; ohne Gerät sind neue Dosen nicht als vakuumiert vorbelegt (das MHD wäre sonst zu lang).

## QR-Codes und NFC-Tags

- **Dosen** tragen ihren eigenen QR-Code (oder den originalen Zwilling-Code) oder einen NFC-Tag; **Fächer** (eine Schublade, eine Box, ein Regal) bekommen einen eigenen Tag oder ein QR-Etikett, damit ein Scan zeigt, was dort liegt.
- **Leere Sticker lassen sich nicht scannen** – das Handy liest nur beschriebene Tags. Wähle **Neuen NFC-Tag beschreiben** / **✍ Neuen Sticker beschreiben**: Ein eigener Schritt öffnet das Fenster der App (**Nochmal beschreiben**, falls keins aufging).
- **Einen neuen, schon beschriebenen Tag** kannst du einfach scannen: Larder fragt, ob er für ein Fach, eine Dose, ein [Schnellzugriff](#schnellzugriff) ist oder ignoriert werden soll.
- **Tags mit einem Namen unter Einstellungen → Tags** gehören zu etwas anderem und werden nie angefasst.
- Details: [Scannen](scanning.md).

## Scannen: welche Codes Larder versteht

Ein Scan mit **📷** im Dashboard (Scanner der Home Assistant App) prüft der Reihe nach:

| Code | Wofür | So geht's |
|---|---|---|
| **Eigener QR-Code von Larder** | Dose, Beutel, Fach | Etikett drucken unter **Mehr → Drucken** ([Eigene QR-Codes](scanning.md#eigene-qr-codes)) |
| **Code eines Akkus oder eines Wechsels** | *Geladen oder leer?* bzw. *Heute gewechselt?* | im Bearbeiten-Dialog **📷 Code scannen** ([Akkus](containers.md#batterien--akkus), [Wechsel](containers.md#wechsel)) |
| **Strichcode (EAN/UPC)** auf gekaufter Ware | Produkt finden, entnehmen oder einräumen | einfach scannen – Open Food Facts & Co. kennen den Namen |
| **Zwilling-Code** auf Zwilling-Dosen | die Dose mit Typ und Größe | einfach scannen |

- **Der Code, den ein Gerät schon hat, zählt auch** – nichts aufkleben: der kleine **Data-Matrix-Code** mit Seriennummer auf einem Werkzeug-Akku (z. B. *Einhell Power X-Change: Art.-Nr. 45.113.99, Ser.-Nr. 4WUMFZX*), ein QR-Code oder Strichcode mit Seriennummer auf einem Gerät oder Filter. Larder vergleicht den ganzen Inhalt; ein Code gehört immer genau zu einem Akku oder Wechsel.
- **Formate**: Der Scanner der Home Assistant App (iPhone und Android) liest QR, **Data Matrix**, Aztec, PDF417 und die üblichen Strichcodes (EAN-8/13, UPC, Code 39/93/128, ITF). Sehr kleine Data-Matrix-Codes brauchen gutes Licht und etwas Abstand, bis das Bild scharf ist.
- **NFC-Tags** werden nicht mit 📷 gelesen, sondern einfach ans Handy gehalten; einen neuen Tag ordnet Larder beim ersten Scan zu – Dose, Fach, [Schnellzugriff](#schnellzugriff), Akku oder Wechsel. Der QR-Code eines Home-Assistant-Tags (*…/tag/…*) gilt als derselbe Tag.
- **Ohne App** (Kurzbefehl, anderer Scanner): Der [Scan-Webhook](scanning.md) versteht dieselben Codes und öffnet Akku oder Wechsel im Dashboard.

## Schnellzugriff

Seit 6.20 öffnen feste Links Larder direkt im richtigen Schritt – ein Tipp statt vier. **Mehr → 📲 Schnellzugriff** zeigt sie zum Kopieren:

| Öffnet | In der App | Im Browser |
|---|---|---|
| 📥 Einräumen, die Kamera startet | `homeassistant://navigate/larder?scan=putaway` | `https://<dein-ha>/larder?scan=putaway` |
| 📷 Scannen und entnehmen | `homeassistant://navigate/larder?scan=take` | `…/larder?scan=take` |
| ✍️ Von Hand hinzufügen | `homeassistant://navigate/larder?scan=add` | `…/larder?scan=add` |
| 🛒 Einkaufen | `homeassistant://navigate/larder?view=shopping` | `…/larder?view=shopping` |

- **iPhone:** In der App *Kurzbefehle* einen neuen Kurzbefehl mit der Aktion **URL öffnen** und dem Link aus der Spalte *In der App* anlegen. Dann als Widget auf den Home-Bildschirm, in das Kontrollzentrum oder auf die Aktionstaste legen.
- **Android:** Die Home-Assistant-App bringt Widgets und Schnelleinstellungs-Kacheln mit, die eine Seite von Home Assistant öffnen (*Einstellungen → Companion-App → Widgets* bzw. *Kacheln verwalten*); als Pfad `/larder?scan=putaway` eintragen.
- **NFC-Tag**, z. B. am Kühlschrank: einen neuen Tag scannen – Larder fragt, was er ist – und unter **📲 Als Schnellzugriff** wählen, was er öffnen soll. Ab dann bekommt das Handy, das ihn scannt, eine Push, die genau das öffnet (Ereignis `larder_shortcut_scanned` für eigene Automationen). Die Tags stehen unter **Mehr → 📲 Schnellzugriff** und lassen sich dort wieder entfernen.
- Ein Widget, das die Kamera **ohne** Home Assistant öffnet, gibt es nicht – Larder ist keine eigene App. Es öffnet immer Home Assistant, landet aber direkt im Scan.

<p align="center"><img src="../images/dashboard-quick-de.png" width="250" alt="Schnellzugriff"></p>

## Larder per Sprache

Seit 7.0 fragst und buchst du per Sprache – mit Assist in der Home-Assistant-App, an der Uhr, mit Voice PE oder einem KI-Assistenten. Alles Nötige steht im Dashboard unter **Mehr → 🗣 Per Sprache**: Beispielsätze, der Import mit einem Tipp und ein Feld zum Ausprobieren.

| Du sagst | Larder antwortet |
|---|---|
| *Haben wir noch Milch?* | *Ja, Milch: 3 – 2 in Küche, Kühlschrank und 1 in Keller. Das erste läuft in 2 Tagen ab.* |
| *Wo ist der Ketchup?* | *Ketchup: 2 in Keller, Regal und 1 in Küche, Tür (angebrochen).* |
| *Was läuft bald ab?* · *Was ist in Dose 3?* | dasselbe wie die tägliche Zusammenfassung · Inhalt und MHD |
| *Was koche ich heute?* | der Wochenplan von heute, sonst ein Rezept, das zum Vorrat passt, sonst was bald weg muss |
| *Wie viel haben wir diesen Monat gerettet?* / *Was ist unsere Serie?* | Rettungsquote des Monats und wie lange nichts weggeworfen wurde (seit 7.12) |
| *Wie viele Kalorien hat die Lasagne pro Portion?* | Energie und Eiweiß pro Portion eines Rezepts aus dem Buch (seit 7.12) |
| *Wie viel Mehl ist noch da?* | die Menge in g/ml – angebrochene Packungen mit dem Rest, *eine angebrochene Packung und eine volle* (seit 7.15, [Füllstand und Gewichte](containers.md#füllstand-und-gewichte)) |
| *Was ist im Angebot, das wir brauchen?* / *Ist Butter im Angebot?* | Angebote aus den Angebots-Sensoren für die Liste, Knappes und oft Gekauftes (seit 7.11) |
| *Was kann ich aus Mealie kochen?* | das Mealie-Rezept, das am meisten von dem verbraucht, was bald abläuft (seit 7.10, mit der Mealie-Integration) |
| *Was geht zur Neige?* · *Was steht auf der Einkaufsliste?* | unter Mindestbestand · die offenen Einträge |
| *Ich habe den Joghurt gegessen.* · *Der Salat ist schlecht.* | *Okay, Joghurt ist ausgebucht. Noch 2 da.* (verbraucht bzw. weggeworfen) |
| *Ich habe den Ketchup angebrochen.* | kürzt das MHD wie **Angebrochen** im Dashboard |
| *Butter auf die Einkaufsliste.* · *Fülle Dose 3 mit Chili.* | auf die passende Liste (mit Marke) · Dose befüllt, MHD geschätzt |
| *Nächster Schritt* · *Wie viel Mehl brauche ich?* · *Kochtimer 10 Minuten für Nudeln* | im [Kochmodus](kitchen.md#kochmodus) (seit 7.1) |
| *Ich habe 2 Joghurts gegessen* · *200 Gramm Mehl verbraucht* · *die Hälfte vom Chili* | Mengen und Zahlwörter (*zwei*, *Dose drei*); die halbe Dose bleibt, wie sie ist (seit 7.2) |
| *Ich habe Milch gekauft* · *Pack 2 Packungen Nudeln in den Keller* | eingeräumt wie mit **📥 Einräumen** – am üblichen Platz oder dem genannten, hakt die Einkaufsliste ab; Neues steht unter *Zuletzt eingeräumt* (seit 7.2) |
| *Was haben wir im Kühlschrank?* · *Was liegt im Keller Regal?* | Inhalt eines Bereichs oder Fachs, was zuerst abläuft zuerst (seit 7.2) |
| *Ich habe das Chili eingefroren* · *Ich habe das Hackfleisch zum Auftauen rausgenommen* | wie **🧊 Einfrieren** bzw. **Aufgetaut** im Dashboard (seit 7.2) |
| *Wie lange hält offene Sahne?* · *Wie lange hält Hackfleisch im Kühlschrank?* | aus der Haltbarkeitstabelle, ohne KI (seit 7.2) |
| *Mach das rückgängig* | nimmt deine letzte Buchung per Sprache der letzten 10 Minuten zurück – nur deine eigene (seit 7.2) |
| *Was ist hier?* · *Was läuft hier ab?* · *Leg die Butter hierher* | „hier“ ist der Bereich des Lautsprechers (Voice PE oder Satellit mit Bereich); Buchungen nehmen bevorzugt, was in diesem Bereich liegt (seit 7.5) |
| *Was gibt es morgen?* · *Was essen wir am Freitag?* · *Was ist diese Woche geplant?* | aus dem [Wochenplan](kitchen.md#wochenplan) (seit 7.6) |
| *Plane Lasagne für Freitag* · *Schieb das Curry auf morgen* | ein Rezept aus dem Rezeptbuch (oder einfach der Name) für den Tag; ist der Tag schon belegt, kommt es dazu und der Satellit fragt *Pizza streichen?* (seit 7.6) |
| *Wir haben gekocht* · *Ich habe die Lasagne gekocht* | wie **✓ Gekocht** am heutigen Gericht (seit 7.6) |
| *Füll die Woche* | wie [Woche füllen](kitchen.md#woche-füllen-nach-regeln) mit deinen Regeln, ohne Vorschau (seit 7.6) |
| *Was fehlt noch bei dm?* · *Was brauche ich für Freitag?* | die Einkaufsliste für einen Laden in seiner Reihenfolge; was die Gerichte des Tags brauchen und nicht da ist – auf Nachfrage auf die Einkaufsliste (seit 7.6) |
| *Milch ist im Wagen* | wie *Ich habe Milch gekauft*: abgehakt und eingeräumt (seit 7.6) |
| *Wasserfilter gewechselt* · *Batterien der Fernbedienung getauscht* · *Bohrer-Akku geladen* | wie im Dialog [Batterien, Akkus & Wechsel](containers.md#batterien--akkus) – die Batterien kommen aus dem Vorrat (seit 7.6) |
| *Welche Batterien braucht der Rauchmelder?* · *Haben wir AA-Batterien?* | Art, Anzahl und Vorrat; welche Geräte die Batterien brauchen (seit 7.6) |

**Rückfragen auf Voice PE und anderen Satelliten** (seit 7.5): Kann der Satellit ein Gespräch beginnen (Voice PE, ESPHome-Satelliten …), fragt Larder nach der Antwort direkt nach und hört auf *ja*/*nein* oder einen Namen:

- *Das war das letzte.* → **Auf die Einkaufsliste?** – *Ja* setzt es drauf.
- *Ich habe mehrere Ketchup.* → **Welches: Curry Ketchup oder Heinz Ketchup?** – *Heinz* bucht ihn (mit der genannten Menge).
- *Aus dem Vorrat passt Lasagne …* → **Für heute planen?** – *Ja* plant sie für heute.

Am Handy, an der Uhr und bei Alexa bleibt es bei einem Satz. KI-Assistenten bekommen die Frage ans Ende der Antwort und reden einfach weiter.

Nach einem Update mit neuen Sätzen den Blueprint **Larder per Sprache** neu importieren (beim Import *Überschreiben* wählen – die Automatisierung bleibt).

**Wie im Dashboard:** Larder bucht angebrochene Packungen zuerst, dann die mit dem frühesten MHD; eine Gruppe (*Milch*) zählt alle ihre Produkte. Passt ein Name zu mehreren Produkten (*Heinz Ketchup*, *Curry Ketchup*), fragt Larder nach, statt zu raten. Jede Buchung steht im [Journal](dashboard.md#journal) als *🗣 per Sprache* mit der Person und lässt sich dort rückgängig machen.

**Drei Wege:**

- **Assist** (eingebauter Sprachassistent): einmal den Blueprint **Larder per Sprache** importieren und eine Automatisierung daraus erstellen (Administratoren, **Mehr → 🗣 Per Sprache**). Er bringt die Sätze auf Deutsch, Englisch, Französisch und Niederländisch mit.

  [![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fvoice.yaml)
- **KI-Assistent:** Ein KI-Gesprächsagent (OpenAI, Anthropic, Google, Ollama …) mit der Steuerung über *Assist* kennt Larder ohne Einrichtung und versteht auch freie Formulierungen.
- **Alexa und andere Lautsprecher:** feste Fragen (*Was läuft bald ab?*, *Was koche ich heute?*, *Was geht zur Neige?*, *Was steht auf der Einkaufsliste?*) über den Skript-Blueprint **Larder antwortet auf einem Lautsprecher**: eine Alexa-Routine mit deinem Satz startet das Skript, das Echo sagt die Antwort (über Alexa Media Player oder jede TTS). Produktnamen kann eine Alexa-Routine nicht weitergeben – *Wo ist der Ketchup?* geht nur mit Assist oder einem eigenen Alexa-Skill.

  [![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fscript%2Flarder%2Fspeaker_answer.yaml)

Für eigene Automationen: die Aktion `larder.voice` (`intent`, `product`, `container`, `content`, `language`) gibt den Satz zum Vorlesen als `speech` zurück.

## Für Automationen

Seit 6.21 bucht Larder auch ohne Dashboard – aus Automationen, Skripten, mit einem NFC-Tag, einem Knopf oder per Sprachassistent. Alles landet im [Journal](dashboard.md#journal) (als *Automatik*, mit der Person, wenn eine es ausgelöst hat) und lässt sich dort rückgängig machen.

| Aktion | Was sie tut |
|---|---|
| `larder.take` | Ein Produkt entnehmen (`product`, oder `device_id` für einen bestimmten Eintrag; `amount`, `outcome`: verbraucht/weggeworfen) – angebrochene zuerst, dann das früheste MHD; auch eine Gruppe (*Milch*). Seit 7.15 grammgenau mit `grams` (0,1-Schritte), seit 7.23 in jedem Bereich und auch aus Dosen (aus *Genuss / Hobby* nur Administratoren): zuerst aus der angebrochenen Packung, dann wird die nächste angebrochen |
| `larder.set_weight` | Leergewicht, Gewicht mit Inhalt, Inhalt (zwei reichen) und den Rest einer angebrochenen Packung setzen (`left`, `fill` in %, `weighed`), siehe [Füllstand und Gewichte](containers.md#füllstand-und-gewichte) (seit 7.15) |
| `larder.add_stock` | Einlagern über `product` oder `code` (Strichcode, GS1 bringt das MHD mit), `packs`, optional `best_before`, `area_id`, `compartment`; ohne Ort an den üblichen Platz; der Eintrag auf der Einkaufsliste wird abgehakt |
| `larder.cooked` | Ein Rezept gekocht (`recipe`: Name oder Teil davon, `servings`): nimmt die Zutaten wie **Gekocht** im Dashboard; *nur prüfen* und Grundzutaten bleiben. Seit 7.23 mit `undo_id` für das ganze Gericht |
| `larder.add_missing_to_shopping_list` | Alles unter seinem Mindestbestand auf seine Einkaufsliste (`kind`: alles, Lebensmittel, Haushalt); was schon drauf steht, bleibt |

Alle geben eine Antwort zurück (z. B. `left`, `added`, `missing`), die du in der Automation weiterverwenden kannst. Beispiel – NFC-Tag am Milchregal:

```yaml
triggers:
  - trigger: tag
    tag_id: milch-nehmen
actions:
  - action: larder.take
    data:
      product: Milch
```


### Für Erweiterungen

🍷 `larder.get_stock` liefert den Vorrat der Bereiche *Genuss / Hobby* (z. B. für einen Shisha-Mix-Planer): pro Produkt und Marke die Packungen, Gramm (ml bei Flüssigem: Packungen × Größe pro Stück, Dosen ihre Menge) und unter `areas` die Menge je Bereich mit Bereichsname, Fächern und Geräte-IDs. Optional `product` (unscharf wie die Suche) und `area_id`. Nur für Administratoren – Automationen und andere Integrationen (ohne Person) dürfen; gebucht wird nichts. Andere Bereiche kommen nur mit `scope` vor, siehe [Für alle Bereiche](#für-alle-bereiche).

```yaml
actions:
  - action: larder.get_stock
    data:
      product: Al Fakher
    response_variable: lager
  # lager.products[0] → {"product": "Al Fakher Mint", "brand": "Al Fakher", "packs": 3, "grams": 600,
  #   "areas": [{"name": "Bar", "packs": 1, "grams": 200, …}, {"name": "Humidor", "packs": 2, "grams": 400, …}]}
```

Grammgenau buchen, was ein Mix verbraucht hat (seit 7.15; aus *Genuss / Hobby* nur Administratoren) – zuerst aus der angebrochenen Packung, dann wird die nächste angebrochen:

```yaml
actions:
  - action: larder.take
    data:
      product: Al Fakher Mint
      grams: 12.5
    response_variable: gebucht
  # gebucht → {"product": "Al Fakher Mint", "grams": 12.5, "left": 187.5, "unit": "g", "total_left": 587.5}
```

**Seit 7.16** ist die Schnittstelle vollständig genug für einen Planer, der Larder als Lager nutzt. Vorhandene Felder bleiben, wie sie sind; neue kommen nur dazu. `api_version` und `features` in den Antworten sagen, was diese Version kann.

- **`larder.get_stock`** liefert zusätzlich je Packung `brand`, `ean`, `package`, `pack_grams` (bzw. `pack_ml`: Inhalt einer vollen Packung als Zahl), `filled_at`, `use_by` (Verbrauchsdatum statt MHD) und `image`; je Produkt `pack_grams`, `min`, `min_amount`, `low`, `usage` (Verbrauch pro Woche, reicht noch … Tage), `unit_price`, `store_prices`, `price_history`, `group`, `list`, `step`, `pack_size` und `piece` – soweit bekannt. Seit 7.23.1 ist `pack_grams` immer die Größe der vollen Packung, auch bei Packungen, die in Gramm gezählt werden und schon angebrochen sind (Menge beim Einräumen); ist sie nicht bekannt, etwa bei Packungen von vor 7.23.1, fehlt das Feld, bis sie unter **⚖ Gewicht** eingetragen ist.
- **`larder.take`** nimmt mit `note` eine Notiz an (*Mix: Summer evening*). Die Antwort nennt mit `containers`, aus welchen Packungen wie viel kam, mit `emptied`, ob dabei eine Packung leer wurde, und mit `undo_id` die Buchung. Ist zu wenig da, wird wie bisher der Rest genommen und `short` sagt, was fehlte; mit `strict: true` wird dann nichts gebucht, und die Aktion schlägt fehl (`not_enough`).
- **`larder.undo`** nimmt die Buchung mit ihrer `undo_id` zurück, solange sich an der Packung seitdem nichts geändert hat (bis zu 30 Tage).
- **`larder.get_history`** liefert die Entnahmen aus *Genuss / Hobby*, das Neueste zuerst, bis zu zwei Jahre zurück (der erste Start mit 7.16 übernimmt die letzten 30 Tage aus dem Journal): `ts`, `product`, `brand`, `outcome`, `packs`, `grams`, `note`, `area`, `undo_id`. Ohne `product` alle; mit `since` ab einem Tag. Zurückgenommene Buchungen fehlen.
- **Seit 7.19** führt Larder das Log für alle Bereiche (zwei Jahre, höchstens 20 000 Einträge) – die Grundlage für Prognose und Ausgaben. Ohne `scope` antwortet `larder.get_history` weiterhin nur mit *Genuss / Hobby*.
- **Ereignis `larder_stock_changed`**: eine Meldung je Packung, sobald sich dort etwas ändert – nach `larder.take` sofort, sonst nach etwa zwei Sekunden. `reason` ist `take`, `put_away`, `opened`, `weighed`, `moved`, `removed`, `undo` oder `changed`; dazu `product`, `brand`, `device_id`, `area_id`, `area`, `packs_before`/`packs_after`, `grams_before`/`grams_after`, `outcome`, `note` und `undo_id`.

```yaml
actions:
  - action: larder.take
    data:
      product: Al Fakher Mint
      grams: 12.5
      note: "Mix: Summer evening"
      strict: true
    response_variable: gebucht
  # Mix verworfen? Dann zurück damit:
  - action: larder.undo
    data:
      undo_id: "{{ gebucht.undo_id }}"
  # Alle Entnahmen der letzten 30 Tage
  - action: larder.get_history
    data:
      since: "{{ (now() - timedelta(days=30)).isoformat() }}"
    response_variable: verlauf
```

Auf die Einkaufsliste setzen, wenn etwas zur Neige geht (seit 7.17):

```yaml
actions:
  - action: larder.add_to_shopping_list
    data:
      product: Al Fakher Mint
      brand: Al Fakher     # optional
      packs: 2             # oder grams: 400 – mit der Packungsgröße umgerechnet, aufgerundet
      note: Für Summer evening
    response_variable: liste
  # liste → {"list": "todo.genuss", "item": "Al Fakher Mint (Al Fakher, 200 g)", "added": true, "already": false, "updated": false, "packs": 2, …}
```

- **Welche Liste:** die eigene Liste des Produkts, sonst die für *Genuss / Hobby*, sonst die Standardliste. Kennt Larder das Produkt noch nicht, setzt `leisure: true` es auf die Genuss-Liste.
- **Nichts doppelt:** Steht es schon drauf, kommt `already: true`; ist mehr gewünscht als dort steht, steigt die Menge (`updated: true`). Derselbe Aufruf noch einmal ändert nichts. Eine andere `brand` ist ein eigener Eintrag.
- Produkte in *Genuss / Hobby* nur für Administratoren, Automationen und andere Integrationen dürfen es. Ist keine Liste eingestellt, kommt ein Fehler. `features` nennt `add_to_shopping_list`.

### Für alle Bereiche

Seit 7.23 gibt es die Schnittstelle auch für Lebensmittel und Haushalt. Wer nichts angibt, bekommt genau das Bisherige.

- **`larder.get_barcodes`** (seit 7.31, in `features`): `{count, barcodes: [{ean, brand, name, pack_grams, aromas: [], in_stock, packs, list}]}` – auch Produkte, die gerade nicht da sind. `list` ist `own` oder `imported`.
- **`scope`** bei `larder.get_stock` und `larder.get_history`: `leisure` (Standard, *Genuss / Hobby*), `food`, `household` oder `all` (alles, auch die Hausapotheke; Gutscheine nie). Die Antworten haben dieselben Felder, dazu `scope` je Produkt bzw. Entnahme und `kind` je Packung. Der Verlauf nennt mit `why` den [Grund](dashboard.md#journal) und bei *Gekocht* mit `note` das Gericht. Nur für Administratoren und Automationen.
- **`larder.take` mit `grams`** nimmt aus jeder Packung mit bekannter Größe und jeder Dose in Gramm oder ml – das Katzenfutter aus dem Automaten, 18 g Kaffeebohnen. Gibt es ein Produkt in *Genuss / Hobby* und in der Küche, kommt es wie bisher aus *Genuss / Hobby*.
- **Ereignis `larder_inventory_changed`** meldet jede Änderung außerhalb von *Genuss / Hobby*, mit denselben Feldern wie `larder_stock_changed` und `scope`. Es ist aus: **Konfigurieren → Erweitert → Ereignis bei jeder Bestandsänderung**. Für *eine* Dose oder Packung ist der [Geräte-Auslöser](reference.md#geräte-auslöser) einfacher.
- **Rückgängig aus der Push:** `larder.take`, `larder.cooked` und das Ereignis `larder_cooked` nennen mit `undo_action` einen fertigen Knopf. Er kommt in `data.actions` der Push, den Rest erledigt Larder. Zurücknehmen darf, wer gebucht hat, oder ein Administrator; `user_id` bei `larder.take` sagt, für wen eine Automation bucht. Danach kommt `larder_notification_action_done` mit `what: UNDO`, `undone` und, wenn es nicht ging, `reason` (`changed`, `not_allowed`, `already_undone`, `not_found`).

```yaml
# Nach „Gekocht“ eine Push mit ↩ Rückgängig
triggers:
  - trigger: event
    event_type: larder_cooked
conditions: "{{ trigger.event.data.undo_action is defined }}"
actions:
  - action: notify.mobile_app_dein_handy
    data:
      message: "{{ trigger.event.data.recipe }} gebucht."
      data:
        actions: "{{ [trigger.event.data.undo_action] }}"
```

**Ein Gerät bucht selbst:** Der Blueprint **Larder – an appliance takes its share** nimmt eine feste Menge, sobald ein Gerät fertig ist (Kaffeemaschine, Futterautomat, Spülmaschine), auf Wunsch mit Push und Rückgängig.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fappliance_take.yaml)

Beispiele:

```yaml
# Sensor: wie viele Kaffeebohnen sind da? (configuration.yaml)
template:
  - triggers:
      - trigger: time_pattern
        minutes: "/30"
      - trigger: homeassistant
        event: start
    actions:
      - action: larder.get_stock
        data:
          product: Kaffeebohnen
          scope: food
        response_variable: vorrat
    sensor:
      - name: Kaffeebohnen
        unit_of_measurement: g
        state: "{{ vorrat.products | map(attribute='grams') | select('number') | sum }}"
```

```yaml
# Einmal pro Woche: was verbraucht wurde, in eine Google-Tabelle
actions:
  - action: larder.get_history
    data:
      scope: all
      since: "{{ (now() - timedelta(days=7)).isoformat() }}"
    response_variable: verlauf
  - repeat:
      for_each: "{{ verlauf.entries }}"
      sequence:
        - action: google_sheets.append_sheet
          data:
            config_entry: DEINE_TABELLE
            worksheet: Larder
            data:
              Tag: "{{ repeat.item.ts[:10] }}"
              Produkt: "{{ repeat.item.product }}"
              Wie: "{{ repeat.item.outcome }}"
              Packungen: "{{ repeat.item.packs }}"
              Gramm: "{{ repeat.item.grams or '' }}"
              Grund: "{{ repeat.item.why or repeat.item.note or '' }}"
```

```yaml
# Für einen KI-Assistenten: Skript anlegen und für Assist freigeben
script:
  larder_stock:
    alias: Vorrat nachsehen
    description: Sagt, was im Vorrat ist. Ohne Produkt alles.
    fields:
      product:
        description: Name eines Produkts
        selector:
          text:
    sequence:
      - action: larder.get_stock
        data: "{{ dict(scope='all', product=product) if product | default('') else dict(scope='all') }}"
        response_variable: vorrat
      - variables:
          answer: "{{ {'products': vorrat.products | map(attribute='product') | list, 'packs': vorrat.products | map(attribute='packs') | list} }}"
      - stop: fertig
        response_variable: answer
```

### Wochenplan und Kalender

**📅 Wochenplan als To-do-Liste:** `todo.larder_meal_plan` zeigt die geplanten Mahlzeiten ab heute (fällig: ihr Tag). **Abhaken = gekocht** – die Zutaten werden entnommen; Umbenennen, Verschieben auf einen anderen Tag und Löschen gehen auch, ein neuer Eintrag ist eine Notiz (*Mittag: Reste*). Damit steht der Plan in der Home-Assistant-App, in Widgets und bei Assist.

**🗓 Eigener Kalender:** `calendar.larder` zeigt MHD, Auftauen und den Wochenplan – ohne Einrichtung, live aus Larder. Er ist da, solange unter *Hinweise & Benachrichtigungen* kein Kalender gewählt ist; der Schalter **Eigener Larder-Kalender** dort schaltet ihn dauerhaft an oder aus. Ein gewählter Kalender bekommt seine Termine weiter wie bisher ([MHD im Kalender](kitchen.md#mhd-im-kalender)).

## Sicher lagern: Verbrauchsdatum, aufgetaut, nicht wieder einfrieren

Seit 6.25:

- **Verbrauchsdatum statt MHD** für rohes Hackfleisch, Geflügel, Fleisch, Wild, rohe Bratwurst und rohen Fisch (laut Haltbarkeitstabelle): Die Karte zeigt **verbrauchen: morgen**, danach **⛔ nicht mehr essen** – kein „noch gut“, in der täglichen Zusammenfassung *nicht mehr essen*, und in der Push gibt es kein **MHD +2 Tage** und kein Einfrieren mehr, nur *Weggeworfen* und *Verbraucht*. Im Gefrierschrank gilt weiter die beste Qualität. In der **Produkt-Ansicht** stellst du unter **Datum** um: automatisch, Verbrauchsdatum oder MHD (z. B. für Rohschinken mit MHD).
- **🧊 Aufgetaut – bald essen:** Was du als aufgetaut markierst (Knopf *Aufgetaut*, Wochenplan, Push), merkt sich Larder mit dem Tag; die Startseite listet alles Aufgetaute mit bis wann.
- **Nicht wieder einfrieren:** Willst du etwas Aufgetautes, Rohes wieder einfrieren (🧊 *Einfrieren* auf der Startseite oder in der Rettungsliste, *Verschieben* in einen Gefrierbereich), fragt Larder nach: *erst garen, dann einfrieren*. Bei Gekochtem (Gerichte, Reste) nicht.
- **Reste beschriftet:** Nach *Gekocht* → *Reste einlagern* steht im Inhalt *Lasagne (Rest vom 5. Dez.)* – auch auf dem Etikett – und das Datum ist 3 Tage später (änderbar im Dialog).

## Funktionen ausblenden

Ihr braucht keine Hausapotheke oder keine Preise? Unter **Einstellungen → Larder → Konfigurieren → Funktionen** (seit 6.16) schaltest du **Hausapotheke, Gutscheine, Haushaltsartikel, Preise, Wochenplan, Rezepte, Produktbilder**, **wiederverwendbare Dosen** und **[Zweck und Grund](dashboard.md#journal)** (seit 7.22) einzeln aus. **Ohne Spezialdosen** (seit 6.28): *Wiederverwendbare Dosen* aus – auch direkt in *Los geht's* („Nein, nur Packungen“) – blendet leere Dosen, *Dose* beim Anlegen, Vorkochen und Behältergrößen aus; Packungen und Beutel bleiben. Dann verschwinden sie aus dem Dashboard – die Reiter oben im Vorrat, die Abschnitte der Startseite, die Arten beim Anlegen, Preisfelder, Kosten und Werte, die Rezeptseite (wenn Rezepte und Wochenplan aus sind) – und aus den Erinnerungen (MHD-Erinnerung, Auftauen, *Was gibt's heute?*). **Nichts wird gelöscht:** Einschalten, und alles ist wieder da.

## Wer darf was?

| | Alle im Haushalt | Nur Administratoren |
|---|---|---|
| Befüllen, leeren, −1, anbrechen, Packungen verschieben | ✓ | |
| Einkaufsliste: hinzufügen, abhaken, streichen, Menge und Notiz | ✓ | |
| Beutel, Packungen, Haushaltsartikel, Medikamente, Gutscheine anlegen | ✓ | |
| Dosen anlegen, einer Dose einen Tag geben | | ✓ |
| Fächer mit Tags verknüpfen, Etiketten drucken | ✓ | |
| Auswahl und Serien-Scan, Umräumen, gemerkte Schätzungen, Export und Import, Einstellungen | | ✓ |
| Lagerart der Bereiche, eigene Abteilungen, Einkaufsliste in den ersten Schritten wählen | | ✓ |
| Journal lesen / eine Buchung rückgängig machen | ✓ | ✓ (rückgängig) |
| KI-Funktionen (Rezeptideen, Kassenbon, Einkaufsfoto, MHD, Inhalt und Gutschein vom Foto) | ✓ mit [*KI für alle im Haushalt*](best-before.md#wer-die-ki-nutzen-darf) (seit 6.38) | ✓ (mit *AI Task*) |
| Rezepte ins Rezeptbuch (auch aus Foto, PDF oder Link), gelernte Haltbarkeiten | | ✓ |
| Benachrichtigungen: Testnachricht, Produkt beobachten / Blueprints importieren | ✓ (📨 *Admin fragen* für den Rest) | ✓ |
| Gutschein-Codes | | ✓ |

### Haustiere

Seit 7.24, standardmäßig aus: Unter **Einstellungen → Larder → Konfigurieren → Funktionen → Haustiere** einschalten. Dann gibt es neben Haushalt und Apotheke die Seite **🐾 Haustiere** für Futter, Streu und Leckerlis.

- **Nichts umbuchen:** Larder erkennt Haustiersachen am Namen (*Katzenfutter*, *Hundeleckerli*, *Katzenstreu*, bekannte Marken). Was schon als Haushaltsartikel da ist, wechselt von selbst auf die neue Seite.
- **Nicht erkannt oder falsch erkannt?** In der Produktansicht **🐾 Für Haustiere** an- oder abhaken. Über **＋ → 🐾 Für Haustiere** Angelegtes gehört immer dazu.
- **Als Lebensmittel eingeräumt?** Die Datenpflege schlägt vor, daraus einen Haushaltsartikel zu machen.
- **Verbrauch und Einkauf** laufen wie bei Haushaltsartikeln: *reicht noch … Tage*, Mindestbestand, Kosten pro Monat in der Statistik. Unter **Einkaufen** in den Einstellungen gibt es eine eigene Einkaufsliste; ohne sie gilt die Haushaltsliste.
- **Strichcodes** schlägt Larder auch bei Open Pet Food Facts nach.

Für Automationen bleiben es Haushaltsartikel. Schaltest du die Funktion aus, stehen sie wieder dort.

## Lebensmittel, Haushalt, Apotheke, Gutscheine

Der Umschalter oben auf der Seite **Vorrat** zeigt jeweils eine Seite. Bereiche gehören zu einer Seite (z. B. *Bad* → Haushalt) oder zu beiden; siehe [Lebensmittel, Haushalt oder Apotheke](containers.md#lebensmittel-haushalt-oder-apotheke). Haushaltsartikel und Medikamente haben eigene, längere Vorwarnungen und gehören nicht in die tägliche Zusammenfassung der Lebensmittel; Medikamente haben eine [eigene Erinnerung](kitchen.md#ablaufende-medikamente). *Gutscheine* erscheint erst, sobald es einen gibt.

## Benachrichtigungen: welcher Blueprint wofür?

Am schnellsten: **Mehr → Benachrichtigungen** – dort steht jeder Blueprint mit **Importieren**.

<p align="center"><img src="../images/dashboard-notify-de.png" width="250" alt="Benachrichtigungen"></p>

| Blueprint | Schickt |
|---|---|
| [Tägliche Zusammenfassung](kitchen.md#tägliche-zusammenfassung) | was bald abläuft, auf Wunsch eine Push je Eintrag mit den Knöpfen **Verbraucht · Weggeworfen · MHD +2 Tage · Auf die Liste** (und **🧊 Einfrieren** für Einfrierbares), Rezeptideen, Sprachausgabe |
| [Wochenrückblick](kitchen.md#wochenrückblick) | letzte Woche gegessen / weggeworfen (Wert), was nächste Woche abläuft, eine Rezeptidee |
| [Angebrochenes](kitchen.md#angebrochenes) | einmal pro Woche alles Angebrochene, das bald abläuft, mit „seit … angebrochen“ |
| [Liefertag](kitchen.md#online-bestellung) | am Liefertag deiner Online-Bestellung, mit **Einräumen** |
| [Einkauf gestartet](kitchen.md#gemeinsam-einkaufen) | *Yan ist bei Rewe – fehlt noch was?*, wenn jemand **📣 Ich gehe einkaufen** tippt (seit 6.20) |
| [Erinnerung im Laden](kitchen.md#gemeinsam-einkaufen) | beim Betreten der Zone eines Ladens, was dort noch offen ist (seit 6.20) |
| [Retten-Liste der Woche](kitchen.md#retten-liste-der-woche) | einmal pro Woche, was diese Woche weg muss und nicht eingeplant ist, mit **In den Wochenplan** |
| [Was gibt's heute?](kitchen.md#wochenplan) | am Nachmittag das heute geplante Gericht, was fehlt oder noch auftauen muss, mit **Gekocht** und **Morgen** (seit 6.14) |
| [Monatsbericht](kitchen.md#monatsbericht) | den Vormonat im Vergleich zum Monat davor |
| [Jahresrückblick](kitchen.md#jahresrückblick) | am 1. Januar das Vorjahr: gegessen, gerettet, weggeworfen |
| [Ablaufende Medikamente](kitchen.md#ablaufende-medikamente) | Medikamente, Haushaltsartikel mit Datum und Gutscheine an gewählten Wochentagen |
| [Bald leer und Rückrufe](kitchen.md#bald-leer-und-rückrufe) | bald leer, Rückrufwarnungen, Wechsel fällig |
| [Batterien & Akkus](containers.md#batterien--akkus) | wenn ein Gerät fast leere Batterien hat oder ein Akku geladen werden muss (seit 6.28) |
| [Inventur der Woche](containers.md#inventur) | samstags das Fach, das am längsten nicht geprüft wurde, mit **Inventur starten** (seit 6.26) |
| [Am Kühlschrank und an den Fächern](kitchen.md#am-kühlschrank-und-an-den-fächern) | eine Ansage, wenn die Kühlschranktür aufgeht und heute etwas abläuft; was in einem gescannten Fach liegt |
| [Kochtimer](kitchen.md#kochmodus) | eine Ansage oder Push, wenn ein Timer im Kochmodus abgelaufen ist |
| [Angebote, die ihr braucht](kitchen.md#angebote) | eine Push, wenn etwas von der Liste, Knappes oder oft Gekauftes im Angebot ist (seit 7.11) |
| [Per Tag oder QR-Code entnehmen](scanning.md#ein-stück-per-tag-entnehmen) | fragt auf dem Handy, das gescannt hat, *1× Klopapier entnehmen?* und bucht es aus (seit 7.13) |
| [Gerät bucht selbst](#für-alle-bereiche) | bucht eine feste Menge, sobald ein Gerät fertig ist, auf Wunsch mit Push und **↩ Rückgängig** (seit 7.23) |

**Mehr → 🔔 Benachrichtigungen** (seit 6.28) importiert jeden dieser Blueprints mit einem Tipp, zeigt den Namen deines Handys zum Eintragen und schickt eine Testnachricht. Daneben bekommt das scannende Handy nach einem NFC-Scan eine Benachrichtigung (Einstellung *NFC: Handy benachrichtigen*), und die [Übersichts-Sensoren](reference.md#übersichts-sensoren) gehen in eigenen Automationen.

## Sprachen

Larder richtet sich nach der Sprache deines Home-Assistant-Benutzers: **Deutsch**, **Englisch**, **Französisch** und **Niederländisch** (seit 6.0) – Dashboard, Karten, Einstellungen, Benachrichtigungen und Sprachausgabe, Berichte und die Haltbarkeitstabelle (Lebensmittel und Bereichsnamen wie *réfrigérateur* oder *koelkast* werden erkannt). Andere Sprachen fallen auf Englisch zurück. Seit 6.2 schickt das Dashboard beim Schätzen **deine** Sprache mit (aus deinem Home-Assistant-Profil): die Wörter deiner Sprache zählen zuerst (*pommes* sind für Franzosen Äpfel, für Deutsche Pommes) und der Tipp kommt in deiner Sprache. Benachrichtigungen, Sensoren und Automationen haben keinen Benutzer und nutzen die Systemsprache. Bei Deutsch und Englisch werden französische und niederländische Wörter gar nicht verwendet.

**Ein Wort für eine Sache** (seit 6.35): Eine geöffnete Packung heißt überall **angebrochen** (*🫙 angebrochen seit …*, *Angebrochenes*, *Als angebrochen markieren*), auf Englisch *opened*, auf Französisch *entamé*, auf Niederländisch *aangebroken*. „Offen“ steht nur noch für offene Einträge einer Liste.

Französisch und Niederländisch sind **Übersetzungen ohne Muttersprachler** (mit Hilfe einer KI erstellt und mit den Begriffen von Home Assistant abgeglichen). Manches klingt vielleicht hölzern. Korrekturen sind sehr willkommen – als [Issue](https://github.com/yan14/ha-larder/issues) oder Pull Request auf `translations/fr.json` / `nl.json` und die Texttabellen in `frontend/`.

Seit 6.33 ist jeder Text in allen vier Sprachen vorhanden – auch CSV-Export, Etiketten (*DDM*, *THT*), Notvorrat-Einkäufe und die Blueprint-Liste; ein Test prüft das bei jeder Änderung.

## Bedienbarkeit

Seit 6.33:

- **Vorlesen** (VoiceOver, TalkBack): Jeder Knopf und jedes Feld hat einen Namen, Dialoge melden sich mit ihrer Überschrift, **Escape** schließt sie (Tastatur am Tablet), und der Fokus springt danach zurück. Ein automatischer Test (axe-core) prüft Ansichten und Dialoge.
- **Große Schrift**: Mit der größten Systemschrift bleibt alles lesbar, nichts ragt über den Rand.
- **Daumen**: Kleine Knöpfe (Abhaken, Streichen, Gegessen/Weggeworfen, Chips) sind mindestens etwa 36 px groß, Textlinks haben eine größere Trefferfläche.
- **Kontrast**: Hinweise in Orange und Rot sind dunkler bzw. mit dunkler Schrift. Die Hauptfarbe (Hellblau) kommt aus deinem Home-Assistant-Design; wer mehr Kontrast möchte, wählt dort ein Design mit dunklerer Hauptfarbe.
- **Dunkles Design und Themes** (seit 6.36): Larder übernimmt die Farben deines Home-Assistant-Designs. Geprüft (Kontrast mit axe-core, alle Ansichten und alle Punkte unter *Mehr*) mit dem hellen und dem dunklen Standard-Design und drei beliebten Community-Themes im Stil von iOS Dark, Mushroom und Material You. Badges *bald* (Orange) und *abgelaufen* (Rot) haben feste Farben, damit sie in jedem Design lesbar sind; rote und orange Schrift wird zur Textfarbe hin gemischt. Weiß bleiben nur QR-Codes und Produktfotos.

<p align="center"><img src="../images/dashboard-dark-de.png" width="250" alt="Startseite im dunklen Design"> <img src="../images/dashboard-dark-stock-de.png" width="250" alt="Vorrat im dunklen Design"></p>

## Verbindung weg, Neustart, alte Daten

Seit 6.34:

- **Kein doppeltes Buchen**: Reißt die Verbindung ab, während du auf *Gegessen*, *Einräumen*, *Abhaken* oder *Gewechselt* tippst, bleibt der Dialog offen und sagt *Keine Verbindung zu Home Assistant – bitte gleich erneut tippen*. Tippst du nochmal, erkennt Larder dieselbe Buchung wieder: Kam die erste doch an, wird nichts doppelt gebucht.
- **Offline**: Ist das Handy ohne Netz, sagt Larder das sofort, statt still nichts zu tun. Kommt nach 20 Sekunden keine Antwort, gilt das ebenso als *keine Verbindung*. Nur in der Einkaufsliste geht das Abhaken weiter: [Ohne Verbindung](kitchen.md#ohne-verbindung).
- **Verständliche Fehler**: statt Fehlercodes ein Satz – *Das dürfen nur Administratoren*, *Eine Eingabe passt nicht*, *Details stehen im Home-Assistant-Protokoll*.
- **Alte oder kaputte Daten**: Ein Update von einer alten Version liest alles mit, was es kennt. Ist ein einzelner gespeicherter Eintrag kaputt, wird nur er übersprungen (mit einer Warnung im Protokoll) – Larder startet trotzdem, alles andere bleibt.
- **Geschwindigkeit**: Ein Messtest mit 120 Packungen bzw. 150 Dosen läuft bei jeder Änderung mit und schlägt an, wenn Larder spürbar langsamer würde.

## Probleme lösen und Fehler melden

**Meldungen im Dashboard.** *Keine Verbindung zu Home Assistant – bitte gleich erneut tippen*: einfach nochmal tippen, Larder bucht nichts doppelt ([Verbindung weg](#verbindung-weg-neustart-alte-daten)). *Das dürfen nur Administratoren*: die Aktion ist für dein Konto gesperrt ([Wer darf was?](#wer-darf-was)). *Details stehen im Home-Assistant-Protokoll*: unter Einstellungen → System → Protokolle nach *larder* suchen.

**Warnungen im Home-Assistant-Protokoll.** *Updating state for date.… (…LarderBestBefore) took 2.4 seconds. Please create a bug report* heißt: Home Assistant hat das Aktualisieren einer Entität als langsam gemessen. Deine Daten sind nicht betroffen, nur Home Assistant hing in dem Moment kurz. Kommt es einmal (z. B. direkt nach einem Neustart, wenn das System ausgelastet ist), kannst du es ignorieren; kommt es öfter, lege ein Issue an. Seit 7.14 schreibt Larder bei einer langsamen MHD-Entität zusätzlich eine eigene Zeile (*Attributes of date.… took … s (now: storage … ms, use_by … ms)*) – die bitte mitschicken.

**Diagnose herunterladen.** ⋮ am Eintrag einer Dose oder Packung unter Einstellungen → Geräte & Dienste → Larder → **Diagnose herunterladen** sammelt die Einstellungen, den Eintrag und seine Entitäten (ohne die geheime Webhook-ID und ohne gemerkte Schätzungen).

**Einen Fehler melden.** Auf [GitHub → Issues](https://github.com/yan14/ha-larder/issues): Larder-Version, was du getan hast, was passiert ist, die Zeilen aus dem Protokoll und – wenn es um einen Eintrag geht – die Diagnose.

## Zurück an die Community

Larder lebt von [Open Food Facts](https://world.openfoodfacts.org) und [Open Prices](https://prices.openfoodfacts.org). Seit 6.19 gibst du etwas zurück – nie automatisch, immer mit einem Tipp und nur als Administrator:

- **Einrichten:** Einstellungen → Larder → Konfigurieren → **Community**: Benutzername und Passwort deines (kostenlosen) Open-Food-Facts-Kontos; dasselbe Konto gilt für Open Prices. **Testserver** ist an – alles landet erst auf den Testservern (`world.openfoodfacts.net`, `prices.openfoodfacts.net`). Erst wenn du es dort ausprobiert hast, schaltest du ihn aus.
- **Produkt senden:** Im Produkt (Bestand → Produkt) steht **🌍 An Open Food Facts senden**, wenn es einen Strichcode hat. Name, Marke, Menge und Kategorie sind vorausgefüllt und änderbar, ein Foto der Vorderseite ist optional. Was in der Datenbank schon steht, wird nur ergänzt. Haushaltsartikel und Medikamente gehen an Open Products Facts.
- **Preise teilen:** Nach einem **Foto vom Kassenbon** steht in **📝 Eben eingeräumt** **🌍 Preise teilen**. Larder zeigt das Foto groß – prüfe es auf persönliche Daten (Kartennummer, Name, Adresse) und bestätige mit dem Häkchen. Den Laden suchst du einmal auf der Karte (OpenStreetMap); Larder merkt ihn sich für den nächsten Bon. Gesendet werden nur Produkte mit Strichcode und Preis, das Foto als Beleg.
- **Nie gesendet:** Rechnungen als PDF (z. B. REWE online) – sie enthalten deine Adresse. Larder schwärzt nichts automatisch; was auf dem Foto ist, wird öffentlich (freie Lizenz).

## Deine Daten

Alles liegt lokal in Home Assistant (`.storage/larder.*` und die Entitäten). Online geht Larder nur für: Strichcodes (Open Food Facts und seine Schwester-Datenbanken), Preisschätzungen ([Open Prices](https://prices.openfoodfacts.org)) und Rückrufwarnungen (lebensmittelwarnung.de); gesendet wird nur, was du selbst [an die Community](#zurück-an-die-community) gibst. Die **KI** ist optional und läuft über die Integration *AI Task* von Home Assistant mit dem Anbieter, den du gewählt hast: Rezeptideen bekommen Inhalte, Mengen, Resttage und Lagerorte; Fotos (Rezept, Kassenbon, MHD, Gutschein) werden einmal geschickt und gleich wieder gelöscht. **Mehr → 📦 Export und Import** exportiert Bestand und Verlauf als CSV und sichert die gemerkten Schätzungen.
