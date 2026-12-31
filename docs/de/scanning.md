# Scannen

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/scanning.md)

<!-- toc -->
- **[Scannen in der App](#scannen-in-der-app)**
- **[Barcode-Liste](#barcode-liste)**
- **[Eigene QR-Codes](#eigene-qr-codes)**: [Etikettenbogen](#etikettenbogen) · [Etikett gleich mitdrucken](#etikett-gleich-mitdrucken)
- **[NFC-Tags](#nfc-tags)**: [Ein Stück per Tag entnehmen](#ein-stück-per-tag-entnehmen) · [Fächer](#fächer)
- **[iOS-Kurzbefehl für die originalen Zwilling-Codes](#ios-kurzbefehl-für-die-originalen-zwilling-codes)**: [1. Webhook-URL herausfinden](#1-webhook-url-herausfinden) · [2. Kurzbefehl anlegen (einmalig)](#2-kurzbefehl-anlegen-einmalig) · [3. Benutzen](#3-benutzen)
- **[QR-Codes und NFC-Tags kurz erklärt](#qr-codes-und-nfc-tags-kurz-erklärt)**
- **[Scannen: welche Codes Larder versteht](#scannen-welche-codes-larder-versteht)**
<!-- /toc -->

Es gibt vier Wege, von einem Behälter zu seinem Eintrag im Dashboard zu kommen. Sie lassen sich beliebig mischen. Für eine Inventur wählt der [Serien-Scan](dashboard.md#mehrere-dosen-auswählen) viele Behälter nacheinander aus.

## Scannen in der App

In der Home Assistant App (**iOS und Android**) hat das Dashboard **einen 📷-Knopf** oben auf jeder Seite (seit 5.0; dazu eine Schnellaktion auf der Startseite). Er öffnet den Scanner der App und erkennt, was gescannt wurde – **beide Arten von Behälter-Codes** (eigene und die originalen Zwilling-Codes), Strichcodes gekaufter Produkte und Fach-Etiketten:

- **Strichcode eines Produkts (EAN):** die Packungen dieses Produkts mit jedem Ort (−1, anbrechen, verschieben, eine Packung mehr).
- **Fach-Etikett:** die [Fach-Ansicht](#fächer).

- **Bekannter Behälter:** seine Karte öffnet sich, einen leeren Behälter gleich mit dem Befüllen-Dialog. Das Ereignis `larder_dose_scanned` wird wie bei jedem Scan ausgelöst.
- **Noch nicht angelegter Zwilling-Code** (Administratoren): der Dialog **[Neue Behälter](containers.md#neue-dose-in-einem-schritt)** öffnet sich, der Code ist schon verbunden.
- **Alles andere:** der Scanner meldet „Kein Larder-Code“ und bleibt für den nächsten Versuch offen.

Der Knopf erscheint nur in der App auf einem Gerät mit Kamera, nicht im Browser am PC. Außerhalb der App nimmst du für eigene Codes die Kamera-App und für Zwilling-Codes den [iOS-Kurzbefehl](#ios-kurzbefehl-für-die-originalen-zwilling-codes).

## Barcode-Liste

**Mehr → 🔖 Barcode-Liste** (Administratoren, seit 7.31): Larder merkt sich zu jedem Barcode das Produkt. Nach dem Scannen gilt der Reihe nach:

1. deine **eigene Liste** (eingetragen, bestätigt oder beim Einräumen gelernt)
2. eine **importierte Liste**
3. **Open Food Facts** wie bisher

Die ersten beiden gehen auch ohne Internet. Ein Treffer ist immer ein Vorschlag, den du vor dem Speichern ändern kannst; im Vorrat wird nichts umbenannt.

**Nachgekauft?** Der Barcode merkt sich Inhalt und Leergewicht der *vollen* Packung, ob in Gramm oder Stück gezählt wird, die Art, den Ort und das Fach. Beim nächsten Einräumen steht alles wieder da (*💾 gemerkt: 200 g · leer 35 g*), auch wenn nichts mehr im Vorrat war. 200 g und 1 kg desselben Produkts behalten ihre eigenen Werte. Es zählt immer der neueste Wert. Öffnungsdatum, Rest, MHD und Preis gehören zur einzelnen Packung und werden nicht gemerkt. Produkte ohne Barcode erkennt Larder am Namen.

**Füllen:** Neue Packungen kommen beim Einräumen von selbst dazu. Nach dem Update übernimmt ein Knopf einmalig alle Barcodes aus dem Vorrat. Tragen zwei verschiedene Produkte im Vorrat denselben Barcode, nennt die Liste sie.

**Datei einlesen** nimmt CSV oder JSON:

```csv
ean,brand,name,pack_grams,aromas
4000000000006,Beispielmarke,Beispiel Minze,200,"mint,lemon"
```

`ean` und `name` sind Pflicht, `pack_grams` ist der Inhalt der vollen Packung. Die **Vorschau** zeigt, was neu ist, was schon bekannt ist und was widerspricht – bei Widersprüchen entscheidest du je Barcode. Ungültige Barcodes (Prüfziffer) und doppelte werden genannt und nicht übernommen. Spalten, die Larder nicht kennt (wie `aromas`), bleiben erhalten und stehen beim **Speichern als CSV** wieder in der Datei. Larder liefert keine Liste mit und lädt keine herunter.

## Eigene QR-Codes

Jeder Behälter hat die Bild-Entität **QR-Code**. Drucke sie aus und klebe sie auf den Behälter (Gerät des Behälters oder Entität **QR-Code** öffnen, Bild speichern oder drucken; der Inhalt steht auch im Attribut `qr_content`).

Scannen mit der Kamera-App funktioniert **wie ein NFC-Tag**: Die Home-Assistant-App öffnet das Dashboard **Larder** bei diesem Behälter, einen leeren gleich mit dem Befüll-Dialog, und für deine Automationen wird das Ereignis `larder_dose_scanned` ausgelöst (mit `source: qr`). Der Code enthält die ID des Behälters (`homeassistant://navigate/larder?cc=<ID>`), nicht die Geräte-ID, und bleibt deshalb gültig, wenn du den Behälter löschst und neu anlegst. Hast du mehrere Home-Assistant-Server in der App, fragt sie, welcher gemeint ist.

Dieselben Codes funktionieren im [Serien-Scan](dashboard.md#mehrere-dosen-auswählen) des Dashboards.

> Vor Version 2.0 gedruckte Codes öffnen weiterhin die Geräteseite des Behälters. Druck sie neu aus, um das neue Verhalten zu bekommen.

### Etikettenbogen

<p align="center"><img src="../images/dashboard-labels-de.png" width="250" alt="Etiketten drucken"></p>

Viele Etiketten auf einmal drucken: im Dashboard **Mehr → 🖨 Etiketten drucken** (alle Behälter) oder Behälter auswählen und **🖨 Etiketten**. Dann wählst du

- das **Format**: einen A4-Bogen mit 3 × 8 (70 × 36 mm), 3 × 7 (70 × 42,3 mm) oder 2 × 4 (105 × 74 mm) Etiketten, wie es sie von Avery Zweckform, Herma und anderen gibt, oder einen **Etikettendrucker** (62 × 29 mm wie Brother DK-11209, 54 × 25 mm wie Dymo 11352, 89 × 36 mm wie Dymo 99012; ein Etikett pro Seite),
- **Schon benutzte Etiketten überspringen** (nur A4), um auf einem angebrochenen Bogen weiterzumachen,
- **was aufs Etikett kommt**, mindestens eins von: **QR-Code**, **Name des Behälters**, **Inhalt**, **MHD**, **Nährwerte** (kcal, Nutri-Score, Allergene, aus den [Nährwerten](containers.md#nährwerte) des Behälters). Ohne QR-Code steht der Text größer in der Mitte, schön für Behälter mit [NFC-Tag](#nfc-tags). Die Schrift wird so groß wie möglich gesetzt und bricht in eine zweite Zeile um statt abgeschnitten zu werden. Nur der Inhalt passt für Behälter, in denen immer dasselbe ist (Zucker, Reis); das MHD ist für Etiketten gedacht, die nicht dauerhaft bleiben (z. B. Gefrierbeutel); nur mit dem Namen bleibt das Etikett gültig, wenn sich der Inhalt ändert,
- das **Design**: schlicht, Rahmen, eingekerbte Ecken oder **Handschrift** (Glas-Etikett mit Handschrift-Font [Kalam](https://fonts.google.com/specimen/Kalam), SIL Open Font License). die **Schriftfarbe** (Schwarz, Dunkelblau, Dunkelgrün, Dunkelrot oder Braun; QR-Code und Rahmen bleiben schwarz) oder **invertiert** (Tafel-Look: schwarzes Etikett mit weißer Schrift und weißem Rahmen, der QR-Code auf einem weißen Feld, damit er sicher lesbar ist; braucht viel Tinte, und ein normaler Drucker kann kein Weiß auf schwarzes Papier drucken),
- **Larder-Symbol in der Mitte des QR-Codes** (höchste Fehlerkorrektur; auf sehr kleinen Etiketten weggelassen, weil es dort das Scannen unsicher macht),
- **Schnittlinien**, für normales Papier.

**PDF erstellen** erzeugt einen Link, dann **PDF öffnen** antippen. In der Home Assistant App öffnet es sich im Browser, von dort druckst oder teilst du es. Mit **100 %** drucken (nicht „an Seite anpassen“), damit die Codes auf die Etiketten treffen. Der Link gilt fünf Minuten. Deine Auswahl merkt sich das Gerät.

### Etikett gleich mitdrucken

Seit 7.44, **standardmäßig aus**. Mit einem Etikettendrucker in Home Assistant druckt Larder nach dem Einlagern ein Etikett: Name, MHD oder Verbrauchsdatum, Tag des Einlagerns, Platz und QR-Code.

<p align="center"><img src="../images/label-62x29-de.png" width="350" alt="Fertiges Etikett mit QR-Code, Name, MHD, Einlagerdatum und Platz"></p>

**Einrichten**

1. **Einstellungen → Geräte & Dienste → Larder → Konfigurieren → Funktionen → Etikett gleich mitdrucken** einschalten.
2. Den Blueprint **Larder – print label** importieren und bei *Print* die Aktion deines Druckers eintragen (Beispiele unten).
3. **Mehr → 🏷 Etikettendrucker einrichten** (Administratoren): *jedes Mal fragen* oder *sofort drucken*, wofür (von Anfang an Behälter und Beutel), an welchen Orten und die Größe. **Testetikett drucken** probiert alles aus.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fprint_label.yaml)

**Gut zu wissen**

- **Gefragt** wird auf den Geräten der Person, die eingelagert hat. Wer zuerst antwortet, druckt. Ein zweiter Tipp auf einem anderen Gerät druckt nichts.
- **Sofort drucken** gilt für höchstens 10 neue Einträge auf einmal. Bei mehr, zum Beispiel nach einem Import, fragt Larder.
- **Nochmal drucken:** **🏷 Etikett drucken** auf der Karte eines Eintrags und in der Fach-Ansicht.
- Umräumen, Entnehmen und Rückgängig drucken nichts. Kommt etwas zu einem Eintrag dazu, den es schon gibt, wird auch nicht neu gedruckt.
- **Druckt der Drucker nicht**, ist trotzdem alles eingelagert. Larder sagt es, sobald der Blueprint einen Fehler meldet oder eine Minute lang keine Antwort kommt.
- **Ausgeschaltet** gibt es nichts davon: keine Frage, keinen Knopf, kein Ereignis. Der [Etikettenbogen](#etikettenbogen) bleibt.

**Beispiele für den Drucker.** Larder kennt keine Drucker, es liefert ein fertiges Bild in Schwarz-Weiß. Wie die Aktion genau heißt, steht in der Anleitung deiner Drucker-Integration. Die Beispiele folgen deren Anleitungen, sind aber nicht mit echten Druckern getestet.

[Niimbot](https://github.com/eigger/hass-niimbot) (Größe 50 × 30, 40 × 30 oder 40 × 12 mm):

```yaml
- action: niimbot.print
  target:
    device_id: DEIN_GERÄT
  data:
    width: "{{ width }}"
    height: "{{ height }}"
    payload:
      - type: dlimg
        url: "{{ image_url }}"
        x: 0
        y: 0
        xsize: "{{ width }}"
        ysize: "{{ height }}"
```

[ESC/POS-Bondrucker](https://github.com/cognitivegears/ha-escpos-thermal-printer) (dort *Allow local image URLs* einschalten, sonst lehnt die Integration Adressen aus dem Heimnetz ab):

```yaml
- action: escpos_printer.print_image
  data:
    image: "{{ image_url }}"
    dither: threshold
```

Ein eigener Dienst, zum Beispiel für Brother QL, über einen Webhook (Adresse und Felder nach dessen Anleitung):

```yaml
# configuration.yaml
rest_command:
  print_label:
    url: "http://192.168.1.20:8013/print"
    method: post
    content_type: application/json
    payload: '{"image": "{{ image_url }}", "width": {{ width }}, "height": {{ height }}}'
```

```yaml
- action: rest_command.print_label
  data:
    image_url: "{{ image_url }}"
    width: "{{ width }}"
    height: "{{ height }}"
```

**Für eigene Automationen:** Das Ereignis `larder_label_print` kommt je Etikett einmal, mit `image_url` (gilt eine Stunde, ohne Anmeldung), `width`, `height`, `size`, `product`, `best_before_text`, `stored_text`, `place`, `qr`, `kind`, `device_id`, `reason` (`put_away`, `again`, `test`) und `print_id`. Wer fertig ist, kann mit dem Ereignis `larder_label_printed` antworten: `print_id`, dazu `ok: false` und `error`, wenn es nicht ging.

## NFC-Tags

Statt einen QR-Code zu drucken, kannst du einen NFC-Tag auf den Behälter kleben. Dafür werden die **Tags** von Home Assistant genutzt: Jeder Scan löst ein `tag_scanned`-Ereignis aus, und die Integration merkt sich, welcher Tag zu welchem Behälter gehört. Tags mit einem Namen unter Einstellungen → Tags (für etwas anderes genutzt) werden ignoriert.

**Sticker beschreiben** (5.3.1). Überall, wo Larder einen neuen Sticker beschreibt – im Dialog *Neuer Behälter* und beim Anlegen von Beuteln, **✍ Neuen Sticker beschreiben** auf der Karte eines Behälters ohne Tag, **✍ Sticker beschreiben** in einem Fach, NFC für mehrere Beutel –, kommt ein eigener Schritt: **📡 Jetzt beschreiben** öffnet das Fenster der App, **📡 Nochmal beschreiben**, falls keins aufging, **Fertig** geht weiter. Einen leeren Sticker kann man nicht *scannen* (das Handy liest nur beschriebene Tags); deshalb gibt es einen eigenen Knopf zum Beschreiben.

**Neuer Tag? Einfach scannen** (5.3). Ein Tag, den Larder noch nicht kennt, fragt **📡 Neuer NFC-Tag – wofür ist er?**: seit 7.48 zuerst **🥡 Neuer Behälter** (Administratoren) und **🛍 Neuer Beutel**, beides [in einem Schritt](containers.md#neue-dose-in-einem-schritt) angelegt, befüllt und verbunden; sonst für ein **Fach** (Ort und Fach, mit den benutzten Fächern als Vorschlag), für einen **vorhandenen Behälter** (Administratoren), seit 6.23 **🔌 Als Akku** (siehe [Batterien & Akkus](household.md#batterien--akkus)), seit 6.20 **📲 Als Kurzbefehl** (öffnet Einräumen, Entnehmen, Hinzufügen oder Einkaufen, siehe [Widget, Kurzbefehl, NFC](gut-zu-wissen.md#schnellzugriff)) oder **Ignorieren** (nie wieder fragen). Ist das Dashboard offen, erscheint die Frage dort, sonst bekommt das scannende Handy eine Benachrichtigung, die sie öffnet (Einstellung *NFC: Handy benachrichtigen*). Dazu wird das Ereignis `larder_unknown_tag` (`tag_id`, `scanned_by`) ausgelöst.

**Der schnellste Weg:** Beschriebenen Sticker ans Handy halten und **🥡 Neuer Behälter** wählen. Ist der Sticker noch leer (nur in der Home-Assistant-App): **＋** auf der Seite **Vorrat** **→ Behälter**, Inhalt eintragen, **✍ Leeren Sticker beschreiben** antippen, **Anlegen**. Larder legt den Behälter an, verknüpft den neuen Tag, und danach öffnet die App das Beschreiben. Der Knopf erscheint nur auf einem Handy, das NFC-Tags beschreiben kann.

Hast du schon einen mit der Home-Assistant-App beschriebenen Tag (Einstellungen → Companion-App → NFC, oder Einstellungen → Tags), verknüpfst du ihn stattdessen:

1. **Mit einem Behälter verknüpfen** im Dashboard (Administratoren): Auf der Karte **NFC-Tag verknüpfen** drücken und das Handy an den Tag halten. Für einen neuen Behälter den Tag einfach scannen (siehe oben).
2. **Später scannen.** Ist das Dashboard offen, öffnet es den Behälter (einen leeren mit dem Befüll-Dialog). Sonst bekommt das scannende Handy (Companion-App) eine Benachrichtigung, deren Antippen das Dashboard bei diesem Behälter öffnet. Das iPhone zeigt nach dem Lesen eines Tags ein eigenes Banner, das zuerst angetippt wird.

Für eigene Automationen löst ein verknüpfter Scan das Ereignis `larder_dose_scanned` aus (`cc`, `device_id`, `name`, `scanned_by`). Die Benachrichtigung lässt sich in den Einstellungen abschalten („NFC: Handy benachrichtigen“). Ein Behälter hat höchstens einen Tag, und ein Tag gehört zu genau einem Behälter.

### Ein Stück per Tag entnehmen

Seit 7.13: Der Blueprint **Larder – take one by NFC tag or QR code** nimmt mit einem Scan ein Stück heraus, z. B. eine Rolle Klopapier. Lege unter *Einstellungen → Tags* einen Tag an (auf einen NFC-Sticker schreiben oder als QR-Code drucken) und wähle ihn im Blueprint mit Produkt und Menge. Beim Scan fragt **das Handy, das gescannt hat**, *1× Klopapier entnehmen?* – **Ja** bucht es mit `larder.take` aus und meldet *Klopapier entnommen – noch 7 da*, **Nein** oder keine Antwort tut nichts. Ohne Rückfrage wird gleich entnommen. Die Texte stellst du im Blueprint auf Deutsch. Seit 7.23 hat die Bestätigung einen Knopf **↩ Rückgängig** (für die Person, die gescannt hat, und Administratoren), und im Journal steht, wer es war. **Wichtig:** Bis 7.22 blieb der Blueprint nach dem Scan mit einem Fehler stehen. Bitte einmal neu importieren (*Überschreiben*), die Automatisierung bleibt.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Ftag_take.yaml)

### Fächer

**Wohin damit?** (seit 6.2) Legst du Beutel oder Packungen an oder füllst einen Behälter mit wechselndem Platz, schlägt Larder das Fach vor, sobald der Inhalt eingetragen ist: wo genau dieses Produkt schon liegt, sonst wo es zuletzt lag, sonst – im gewählten Ort – das Fach mit dem wenigsten darin. Ein Hinweis unter dem Feld sagt, warum; ein selbst eingetipptes Fach wird nie ersetzt. Ähnliche Produkte zählen nie (*Heinz Ketchup* ist nicht *Heinz Ketchup Zero*).

<p align="center"><img src="../images/dashboard-place-de.png" width="250" alt="Fach"></p>

Ein **Fach** (Ort mit Fach, z. B. *Keller · Regal oben*, oder ein ganzer Ort) kann einen eigenen NFC-Tag oder ein QR-Etikett bekommen. Scannen öffnet das Fach: alles, was dort liegt, das älteste MHD zuerst, in jeder Zeile mit **− Zahl ＋**, MHD und **⋯** für alles Weitere, dazu **📷 Scannen**, **☑ Auswählen**, **＋ Fehlt hier** und **📋 Inventur starten** genau für dieses Fach (seit 7.25, siehe [Inventur](stocktake.md#inventur)).

- **Einrichten:** Am einfachsten einen neuen Tag am Fach scannen (siehe *Neuer Tag? Einfach scannen* oben). Sonst das Fach öffnen – **Mehr → 🏷 Fächer & Tags** listet alle Fächer mit Tag-Status, **🏷** neben dem Fach auf einer Karte oder neben jeder Überschrift im Vorrat (sortiert nach *Ort und Fach*) öffnet es direkt. Oben in der Fach-Ansicht verknüpft **📡 NFC-Tag** einen schon beschriebenen Tag (Handy daran halten) oder **✍ Sticker beschreiben** verknüpft sofort und lässt die App einen leeren Sticker beschreiben; **🖨 Etikett** druckt ein QR-Etikett für das Fach; in *Fächer & Tags* kannst du mehrere Fächer ankreuzen und ihre Etiketten auf einmal drucken. Das kann jeder im Haushalt.
- **Scannen:** Ist das Dashboard offen, zeigt es das Fach sofort; sonst bekommt das scannende Handy eine Benachrichtigung, die es öffnet (Einstellung *NFC: Handy benachrichtigen*). Ein QR-Etikett scannst du mit **📷** im Dashboard oder mit der Handykamera.
- Das Ereignis `larder_compartment_scanned` (`area_id`, `compartment`, `name`, `items`, `source`) ist für eigene Automationen.
- Der Tag hängt am Namen des Fachs: Benennst du das Fach der Einträge um, verknüpfe den Tag neu.

## iOS-Kurzbefehl für die originalen Zwilling-Codes

Dieser Weg ist für die **aufgedruckten Zwilling-QR-Codes** gedacht, wenn du sie scannen willst, **ohne vorher die Home Assistant App zu öffnen** (z. B. vom Home-Bildschirm oder über die Aktionstaste). In der App macht [📷](#scannen-in-der-app) dasselbe ohne Einrichtung. Für selbst erstellte Codes brauchst du ihn nicht, dort scannst du einfach mit der Kamera-App.

Unter **Android** gibt es dafür keine eingebaute Entsprechung; nimm dort [📷 in der App](#scannen-in-der-app).

Der QR-Code enthält einen Link mit dem Schema `zwilling://`, der zur eingestellten Zwilling-App gehört. Die **Kamera-App ist dafür ungeeignet**: Sie will den Link in der Zwilling-App öffnen und liefert den Text nicht zum Kopieren. Der Kurzbefehl liest dagegen nur den Text aus und öffnet den Link nicht.

### 1. Webhook-URL herausfinden

Einstellungen → Geräte & Dienste → **Larder** → bei einem Behälter **Konfigurieren**. Der Dialog zeigt die Webhook-URL, die nach dem Muster `https://<deine-HA-URL>/api/webhook/<lange-geheime-ID>` aufgebaut ist. Die URL gilt für alle Behälter, du brauchst sie nur einmal. Das Konfigurieren-Fenster kannst du danach mit „Senden“ schließen, es ändert nichts.

Die lange ID ist der Zugriffsschutz, behandle die URL also wie ein Passwort. Welche Adresse vorne steht (intern oder extern), richtet sich nach deiner Home-Assistant-Konfiguration. Unterwegs funktioniert der Kurzbefehl nur mit einer von außen erreichbaren Adresse.

### 2. Kurzbefehl anlegen (einmalig)

App **Kurzbefehle** → neuer Kurzbefehl mit diesen Aktionen, in dieser Reihenfolge:

1. **„QR-/Barcode scannen“** (*Scan QR/Bar Code*)
2. **„Inhalt von URL abrufen“** (*Get Contents of URL*):
   - URL: deine Webhook-URL aus Schritt 1
   - „Mehr anzeigen“ antippen, Methode **POST**, Anfragetext **JSON**
   - „Neues Feld hinzufügen“: Typ **Text**, Schlüssel `code`, Wert: das Ergebnis aus Aktion 1 (die Variable „QR-/Barcode“ aus der Variablenleiste wählen)
3. **„Wörterbuchwert abrufen“** (*Get Dictionary Value*, in der Suche nach „Wörterbuch“ suchen): Schlüssel `app_url`, aus „Inhalt von URL“. Nicht zu verwechseln mit „Gespeicherten Inhalt abrufen“, das ist eine andere Aktion.
4. **„URLs öffnen“** (*Open URLs*): öffnet den Wert aus Aktion 3

<p align="center"><img src="../images/ios-shortcut.png" width="360" alt="Der fertige Kurzbefehl (Beispiel-URL)"></p>

Der Screenshot zeigt den fertigen Kurzbefehl. Ersetze `ha.example.org` und `DEINE-WEBHOOK-ID` durch deine eigene Adresse und die ID aus Schritt 1.

Namen vergeben, z. B. „Behälter scannen“. Über das Teilen-Symbol lässt er sich zum Home-Bildschirm hinzufügen oder auf die Aktionstaste legen. Beim ersten Lauf fragt iOS nach dem Kamerazugriff und ob der Kurzbefehl die URL aufrufen darf.

### 3. Benutzen

Kurzbefehl starten, QR-Code auf dem Behälter scannen. Die Home-Assistant-App öffnet sich dann:

- **Behälter bekannt:** im Dashboard „Larder“ mit der Karte des Behälters. Ein leerer Behälter öffnet gleich den Dialog **Befüllen** (siehe [Behälter befüllen](containers.md#dosen-befüllen)).
- **Behälter neu:** im Dashboard „Larder“. Dort öffnet sich der Dialog **[Neue Behälter](containers.md#neue-dose-in-einem-schritt)** mit bereits verbundenem Code. Eintragen, was hineinkommt, und **Anlegen** tippen. Das geht nur mit einem Administrator-Konto, andere Nutzer sehen einen Hinweis mit dem gescannten Code.

Hast du mehrere Home-Assistant-Server in der App, fragt sie beim Öffnen, welcher gemeint ist.

## QR-Codes und NFC-Tags kurz erklärt

- **Behälter** tragen ihren eigenen QR-Code (oder den originalen Zwilling-Code) oder einen NFC-Tag; **Fächer** (eine Schublade, eine Box, ein Regal) bekommen einen eigenen Tag oder ein QR-Etikett, damit ein Scan zeigt, was dort liegt.
- **Leere Sticker lassen sich nicht scannen** – das Handy liest nur beschriebene Tags. Wähle **✍ Leeren Sticker beschreiben** / **✍ Neuen Sticker beschreiben**: Ein eigener Schritt öffnet das Fenster der App (**Nochmal beschreiben**, falls keins aufging).
- **Einen neuen, schon beschriebenen Tag** kannst du einfach scannen: Larder fragt, ob er für ein Fach, einen Behälter, einen [Kurzbefehl](gut-zu-wissen.md#schnellzugriff) ist oder ignoriert werden soll.
- **Tags mit einem Namen unter Einstellungen → Tags** gehören zu etwas anderem und werden nie angefasst.
- Details: [Scannen](scanning.md).

## Scannen: welche Codes Larder versteht

Ein Scan mit **📷** im Dashboard (Scanner der Home Assistant App) prüft der Reihe nach:

| Code | Wofür | So geht's |
|---|---|---|
| **Eigener QR-Code von Larder** | Behälter, Beutel, Fach | Etikett drucken unter **Mehr → Drucken** ([Eigene QR-Codes](#eigene-qr-codes)) |
| **Code eines Akkus oder eines Wechsels** | *Geladen oder leer?* bzw. *Heute gewechselt?* | im Bearbeiten-Dialog **📷 Code scannen** ([Akkus](household.md#batterien--akkus), [Wechsel](household.md#wechsel)) |
| **Strichcode (EAN/UPC)** auf gekaufter Ware | Produkt finden, entnehmen oder einräumen | einfach scannen – Open Food Facts & Co. kennen den Namen |
| **Zwilling-Code** auf Zwilling-Behältern | den Behälter mit Typ und Größe | einfach scannen |

- **Der Code, den ein Gerät schon hat, zählt auch** – nichts aufkleben: der kleine **Data-Matrix-Code** mit Seriennummer auf einem Werkzeug-Akku (z. B. *Einhell Power X-Change: Art.-Nr. 45.113.99, Ser.-Nr. 4WUMFZX*), ein QR-Code oder Strichcode mit Seriennummer auf einem Gerät oder Filter. Larder vergleicht den ganzen Inhalt; ein Code gehört immer genau zu einem Akku oder Wechsel.
- **Formate**: Der Scanner der Home Assistant App (iPhone und Android) liest QR, **Data Matrix**, Aztec, PDF417 und die üblichen Strichcodes (EAN-8/13, UPC, Code 39/93/128, ITF). Sehr kleine Data-Matrix-Codes brauchen gutes Licht und etwas Abstand, bis das Bild scharf ist.
- **NFC-Tags** werden nicht mit 📷 gelesen, sondern einfach ans Handy gehalten; einen neuen Tag ordnet Larder beim ersten Scan zu – Behälter, Fach, [Widget, Kurzbefehl, NFC](gut-zu-wissen.md#schnellzugriff), Akku oder Wechsel. Der QR-Code eines Home-Assistant-Tags (*…/tag/…*) gilt als derselbe Tag.
- **Ohne App** (Kurzbefehl, anderer Scanner): Der [Scan-Webhook](scanning.md) versteht dieselben Codes und öffnet Akku oder Wechsel im Dashboard.
