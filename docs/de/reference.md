# Einstellungen, Reparaturhinweise und Referenz

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/reference.md)

<!-- toc -->
- **[Einstellungen](#einstellungen)**
- **[Reparaturhinweise](#reparaturhinweise)**
- **[Referenz](#referenz)**: [Entitäten](#entitäten) · [Übersichts-Sensoren](#übersichts-sensoren) · [Dienste und Ereignisse](#dienste-und-ereignisse) · [Geräte-Auslöser](#geräte-auslöser) · [Webhook-Schnittstelle](#webhook-schnittstelle)
<!-- /toc -->

## Einstellungen

**Dort, wo man sie braucht** (seit 7.55, Administratoren): **⚙** neben *Das sollte bald weg* und in **⚙ Ansicht** auf der Seite *Vorrat* (ab wann etwas bald abläuft), **⚙ Ziel und Budget** in der Statistik, **⚙ Einkaufslisten** unter *Einkaufen → ⋯ Mehr*. Es sind dieselben Einstellungen wie hier, sie wirken sofort und ohne Neustart.

Einstellungen → Geräte & Dienste → **Larder** → **Konfigurieren** beim Haupteintrag **Larder** (die Einstellungen gelten für alle Behälter). Seit 6.7 ist das Formular in Abschnitte geteilt – **Haltbarkeit (MHD)**, **Einkaufen**, **Rezepte & Wochenplan**, **Hinweise & Benachrichtigungen**, **Notvorrat**, **Funktionen** (seit 6.16), **Community** (seit 6.19), **Angebote, Coupons und Kassenbons** (seit 7.11) und **Erweitert** (die KI-Aufgabe, *KI für alle im Haushalt*); die letzten sieben sind zugeklappt:

| Einstellung | Standard | Wirkung |
|---|---|---|
| MHD-Schätzung | Nur Tabelle | Aus, nur Tabelle, Tabelle sonst KI, nur KI, siehe [MHD-Schätzung](best-before.md#mhd-schätzung) |
| KI-Aufgabe | Standard von HA | Welche *AI-Task*-Entität genutzt wird, nur nötig bei mehreren |
| Haltbarkeit nach dem Öffnen | 3 Tage | Gilt für **Geöffnet** / **Anbrechen** nur, wenn weder die Tabelle (Werte nach dem Öffnen von USDA FoodKeeper) noch die KI den Inhalt an diesem Ort kennt |
| Haltbarkeit nach dem Auftauen | 2 Tage | Dasselbe für den Button **Aufgetaut** |
| Zeitraum für Rezeptideen | 3 Tage | Behälter, die in so vielen Tagen ablaufen, gehen in die [Rezeptideen](recipes.md#rezeptideen) (0 = nur heute) |
| „Läuft bald ab“ ab | 3 Tage | Ab wann ein Behälter als „läuft bald ab“ gilt: Hinweis und Filter in den Dashboards, `status` des Sensors, Vorgabe von `larder.get_expiring` |
| „Läuft bald ab“ für Medikamente, Haushalt und Gutscheine | 60 Tage | Dasselbe für [Medikamente](household.md#medikamente-apotheke), Haushaltsartikel mit Datum und [Gutscheine](household.md#gutscheine); sie stehen nur auf der Startseite |
| Vakuum-Vorbelegung | an | Vorbelegung des Schalters **Vakuum** bei neuen Behältern |
| NFC: Handy benachrichtigen | an | Benachrichtigung auf dem scannenden Handy nach einem [NFC-Scan](scanning.md#nfc-tags) |
| Reparaturhinweise | an | Hinweise unter Einstellungen → System → Reparaturen, siehe [Reparaturhinweise](#reparaturhinweise) |
| Temperaturwarnung | an | Warnung, wenn ein Gefrier- oder Kühlschrank mit Temperatursensor zu lange zu warm ist, siehe [Reparaturhinweise](#reparaturhinweise) |
| Kalender | keiner | [MHD im Kalender](notifications.md#mhd-im-kalender) |
| Eigener Larder-Kalender | an, solange kein Kalender gewählt ist | `calendar.larder` mit MHD, Auftauen und Wochenplan (seit 6.21), siehe [Für Automationen](automations.md#für-automationen) |
| Einkaufsliste (Lebensmittel) | keine | Standardliste für alles, was Larder auf eine [Einkaufsliste](shopping.md#einkaufsliste-einrichten) setzt |
| Einkaufsliste für Haushaltsartikel | keine | Standardliste für [Haushaltsartikel](household.md#haushaltsartikel); leer = die Lebensmittel-Liste |
| Einkaufsliste für Medikamente | keine | Standardliste für [Medikamente](household.md#medikamente-apotheke); leer = die Lebensmittel-Liste |
| Marke und Packung mit auf die Einkaufsliste | an | „Haferflocken (Kölln, 500 g)“ statt „Haferflocken“, siehe [Einkaufsliste](shopping.md#einkaufsliste-einrichten) |
| Allergene im Haushalt | keine | Warnung an Behältern und keine solchen Behälter in Rezeptideen, siehe [Allergene im Haushalt](containers.md#allergene-im-haushalt) |
| Kalender für den Wochenplan | keiner | Geplante Gerichte als ganztägige Termine, siehe [Wochenplan](meal-plan.md#wochenplan) |
| Mahlzeiten im Wochenplan | Frühstück, Mittag, Abend | Mahlzeiten eines Tages, mit Komma getrennt (seit 6.14), siehe [Wochenplan](meal-plan.md#wochenplan) |
| Ernährung im Haushalt | keine | Vegan, vegetarisch, glutenfrei, laktosefrei, koscher, halal – KI-Rezepte und Wochenvorschlag halten sich daran (seit 6.15.1), siehe [Rezeptbuch](recipes.md#rezeptbuch) |
| Auftauen: Tage vorher | 1 | Auftau-Erinnerung für Behälter im Gefrierschrank, siehe [Wochenplan](meal-plan.md#wochenplan) |
| Rechtzeitig anfangen | an | Erinnert an geplante Gerichte mit langer Wartezeit (seit 7.50), siehe [Rechtzeitig anfangen](meal-plan.md#rechtzeitig-anfangen) |
| Vorrat: Tage bis zum nächsten Einkauf | 7 Tage | Für wie viele Tage Verbrauch der vorgeschlagene Mindestbestand reicht und ab wann ein Produkt *bald leer* ist, siehe [Vorrat](stock.md#bestand) |
| Bald leer: gleich auf die Einkaufsliste | aus | Produkte, die bald leer sind, kommen sofort auf die Einkaufsliste, siehe [Vorrat](stock.md#bestand) |
| Ziel: weggeworfen unter … % | 0 (kein Ziel) | Monatsziel für den Anteil Weggeworfenes (seit 6.17): Startseite, Statistik, Monatsbericht und Wochenrückblick zeigen den Stand, siehe [Statistik](dashboard.md#statistik) |
| Monatsbudget | 0 (keins) | Budget pro Monat für Lebensmittel und Haushalt (seit 7.19), siehe [Statistik](dashboard.md#statistik) |
| Rückrufwarnungen (lebensmittelwarnung.de) | an | Öffentliche Rückrufe mit dem Vorrat abgleichen, siehe [Rückrufwarnungen](stock.md#rückrufwarnungen) |
| Rückrufwarnungen: nur für dieses Bundesland | alle | Nur Warnungen, die dieses Bundesland betreffen |
| Wochenplan-Vorschlag: Quelle | Rezeptbuch, sonst KI | Woher die Gerichte des [Wochenvorschlags](meal-plan.md#wochenvorschlag) kommen |
| Wochenplan-Vorschlag: Tage | 5 | Für wie viele Tage der Vorschlag gilt |
| Tiefkühl vorziehen: Wochen vor Ende der besten Qualität | 6 | Eingefrorenes so kurz vor Ende der besten Qualität wird zuerst eingeplant ([Wochenvorschlag](meal-plan.md#wochenvorschlag)); 0 = aus |
| Notvorrat-Check | an | **Mehr → 🛟 Notvorrat**, siehe [Notvorrat](stock.md#notvorrat) |
| Personen im Haushalt (Notvorrat) | 2 | Für so viele Personen rechnet der Notvorrat |
| Tage Notvorrat | 10 | Das BBK empfiehlt 10 Tage |
| Funktionen: Hausapotheke, Gutscheine, Haushaltsartikel, Preise, Wochenplan, Rezepte, Produktbilder (seit 6.24), Zweck und Grund (seit 7.22), Kalorien in der Statistik, Haustiere (seit 7.24) und [Geräte und Garantien](appliances.md) (seit 7.34) | alle an, nur Haustiere aus | Seit 6.16: Was aus ist, verschwindet aus dem Dashboard (Reiter, Kacheln, Anlegen, Mehr) und aus den Erinnerungen; die Daten bleiben und sind beim Einschalten wieder da, siehe [Funktionen ausblenden](gut-zu-wissen.md#funktionen-ausblenden) |
| Community: Benutzername, Passwort | leer | Open-Food-Facts-Konto (gilt auch für Open Prices), seit 6.19, siehe [Zurück an die Community](troubleshooting.md#zurück-an-die-community) |
| Community: Testserver | an | Alles geht an die Testserver von Open Food Facts und Open Prices, nicht in die echten Datenbanken |
| Einkaufsliste für Genuss / Hobby (Einkaufen) | leer | Produkte aus [Orten für Genuss / Hobby](areas.md#genuss--hobby) kommen auf diese Liste (seit 7.13) |
| Einkaufsliste Haustiere (Einkaufen) | leer | Futter und Streu kommen auf diese Liste, wenn [Haustiere](gut-zu-wissen.md#haustiere) an ist; leer = Haushaltsliste (seit 7.24) |
| Mealie-Essensplan im Wochenplan (Rezepte & Wochenplan) | aus | Mit der Mealie-Integration erscheint der Mealie-Essensplan im Wochenplan, siehe [Mealie](recipes.md#mealie-und-rezepte-aus-anderen-apps) (seit 7.10) |
| Meilensteine | an | Meilensteine für den Haushalt in der Statistik (*50 Sachen gerettet*), siehe [Statistik](dashboard.md#statistik) (seit 7.12) |
| Angebots-, Coupon- und Kassenbon-Sensoren (Angebote, Coupons und Kassenbons) | leer | Sensoren einer Prospekt- oder Laden-Integration, siehe [Angebote](shopping.md#angebote) (seit 7.11) |
| KI für alle im Haushalt (Erweitert) | aus | Auch Nicht-Administratoren bekommen die ✨-Knöpfe, siehe [Wer die KI nutzen darf](best-before.md#wer-die-ki-nutzen-darf) (seit 6.38) |
| Ereignis bei jeder Änderung am Vorrat (Erweitert) | aus | Löst `larder_inventory_changed` für Lebensmittel, Haushalt und Hausapotheke aus, siehe [Für alle Orte](automations.md#für-alle-bereiche) (seit 7.23) |

Die Reihenfolge der [Abteilungen](shopping.md#abteilungen-im-laden) stellst du im Dashboard unter **Mehr → 🏪 Abteilungen** ein.

Der Dialog zeigt außerdem die **Webhook-URL** für den [iOS-Kurzbefehl](scanning.md#ios-kurzbefehl-für-die-originalen-zwilling-codes).

## Reparaturhinweise

Larder zeigt unter **Einstellungen → System → Reparaturen** Hinweise, wenn Behälter Aufmerksamkeit brauchen. Es gibt einen Hinweis pro Art (mit bis zu zehn Behältern), nicht einen pro Behälter:

| Hinweis | Wann |
|---|---|
| **Behälter ohne Ort** | Ein Behälter hat keinen Ort, die Schätzung weiß also nicht, wo das Essen lagert. |
| **Gefüllte Behälter ohne MHD** | Ein Behälter hat einen Inhalt, aber kein MHD. Sie taucht dann weder in der täglichen Zusammenfassung noch im Kalender auf. |
| **Behälter seit über 7 Tagen abgelaufen** | Zeit, sie zu leeren. |
| **Larder 4.0: Orte für Lebensmittel und Haushalt zuordnen** | Nach dem Update auf 4.0, solange Larder für mindestens einen Ort eine Nutzung vorschlagen kann (siehe [Lebensmittel oder Haushalt](areas.md#lebensmittel-haushalt-oder-apotheke)). **Beheben** fügt die vorgeschlagenen Labels hinzu. |

Ein Hinweis verschwindet von selbst, sobald kein Behälter mehr betroffen ist (geprüft bei jeder Änderung und einmal täglich). In den [Einstellungen](#einstellungen) lassen sich die Hinweise abschalten („Reparaturhinweise“).

**Beheben** öffnet einen Dialog direkt in den Reparaturen:

- **ohne Ort**: ein Ortsfeld pro Behälter, Speichern weist sie zu,
- **ohne MHD**: schätzt das MHD für alle (was die Schätzung nicht kennt, bleibt im Hinweis),
- **lange abgelaufen**: Behälter ankreuzen und leeren; sie kommen als weggeworfen in den Verlauf.

**Mehr erfahren** öffnet das Larder-Dashboard: einen Behälter direkt, mehrere auf der Seite **Vorrat**, gefiltert auf genau diese (`/larder?problem=noarea`, `nodate` oder `longexpired`).

**Temperaturwarnung.** Hat ein Ort einen **Temperatursensor** (Einstellungen → Bereiche → Bereich → Temperatursensor) und ist er nach Name oder Label ein Gefrierschrank, Kühlschrank oder 0-°C-Fach, warnt Larder, wenn er zu lange zu warm ist: Gefrierschrank über −12 °C für 30 Minuten, Kühlschrank über 8 °C bzw. 0-°C-Fach über 6 °C für 60 Minuten. Der Reparaturhinweis nennt die gefüllten Behälter dort; das Ereignis `larder_temperature_warning` (`area_id`, `area`, `temperature`, `limit`, `containers`) ist für eigene Push-Nachrichten oder eine Sirene, `larder_temperature_ok` folgt, wenn es wieder kalt ist (1 °C unter der Grenze). Seit 7.40 nennen beide Ereignisse auch `language`. Fällt nur der Sensor aus, kommt kein `larder_temperature_ok` mehr. Abschalten mit der Einstellung **Temperaturwarnung**. Was dann mit den Lebensmitteln zu tun ist: [Zu warm und Stromausfall](notifications.md#zu-warm-und-stromausfall).

## Referenz

### Entitäten

Pro Behälter entsteht ein Gerät (eindeutig über die ID, den Parameter `cc` eines Zwilling-QR-Codes) mit:

| Entität | Typ | Zweck |
| --- | --- | --- |
| **Befüllt am** | `datetime` | Wann wurde der Behälter befüllt? |
| **MHD** | `date` | Mindesthaltbarkeitsdatum |
| **Inhalt** | `text` | Was ist im Behälter? Attribute: `category` und, falls bekannt, die [Nährwerte](containers.md#nährwerte) (`kcal_100g`, `kcal_portion`, `nutri_score`, `allergens`, `nutrients`, `brand`, `package`, `ean`) Seit 7.15 auch die [Gewichte](stock.md#füllstand-und-gewichte): `tare_grams`, `gross_grams`, `net_grams`, `weights_source` (je Wert `entered`, `calculated`, `remembered`, `package` …), `left_grams` und `fill_level` (%). |
| **Fach** | `text` | Optionaler Platz im Ort, z. B. „Schublade 2“. Bleibt beim Leeren; wird geleert, wenn ein variabler Behälter an seinen Lagerort zurückkommt |
| **Behälter leeren** | `button` | Setzt den Behälter komplett zurück: **Inhalt** wird leer, **MHD** und **Befüllt am** werden gelöscht. **Vakuum** bleibt bewusst erhalten, es ist eine Eigenschaft des Behälters und nicht des Inhalts |
| **Menge** | `number` | Wie viel im Behälter ist, z. B. 4 (0 = nicht angegeben). Wird von **Behälter leeren** zurückgesetzt |
| **Einheit** | `select` | Einheit der Menge: Portionen (Standard), Stück, Scheiben, Gramm oder Milliliter. Wird von **Behälter leeren** auf Portionen zurückgesetzt. Beides steht im Dashboard, im Befüll-Dialog, im Ergebnis von `get_expiring` und fließt in die Rezeptideen ein. Tipp: *Portionen* für fertige Gerichte (Chili, Suppe), *Stück* oder *Scheiben* für Zählbares (Eier, Schinken) |
| **Vakuum** | `switch` | Ist der Behälter vakuumiert? Bei neuen Behältern standardmäßig an; die Vorbelegung änderst du unter **Konfigurieren**, wenn die meisten deiner Boxen nicht vakuumiert sind. Wird für die Schätzung verwendet |
| **Einkaufsliste** | `switch` | Soll der Inhalt beim Leeren des Behälters auf deine Einkaufsliste? Standardmäßig aus, pro Behälter einstellbar und bleibt bei **Behälter leeren** erhalten. Wirkt erst, wenn unter **Konfigurieren** eine Liste gewählt ist, siehe [Einkaufsliste](shopping.md#einkaufsliste-einrichten) |
| **Variabler Lagerort** | `switch` | Für Behälter, die mal hier, mal dort stehen (heute Kühlschrank, morgen 0-Grad-Fach). Standardmäßig aus. Ist er an, fragt der Befüll-Dialog nach dem Ort, und **Behälter leeren** stellt den Behälter zurück in den **Lagerort nach dem Leeren**. Bleibt bei **Behälter leeren** erhalten |
| **Lagerort nach dem Leeren** | `select` | Ort, in den ein variabler Behälter beim Leeren zurückkommt (oder *bleibt, wo er ist*). Wirkt nur, wenn **Variabler Lagerort** an ist. Die Orts-ID steht im Attribut `area_id`, Umbenennen des Orts schadet also nicht |
| **Tage bis MHD** | `sensor` | Verbleibende Tage bis zum MHD (negativ = abgelaufen). Das Attribut `status` ist `ok`, `soon` (3 Tage oder weniger, siehe [Einstellungen](#einstellungen)), `expired` oder `none` |
| **QR-Code** | `image` | QR-Code des Behälters als Bild: Scannen mit der Kamera-App öffnet den Behälter im Larder-Dashboard, siehe [Eigene QR-Codes](scanning.md#eigene-qr-codes) |

[Beutel](stock.md#beutel-und-packungen) haben dieselben Entitäten außer **Einkaufsliste**, **Variabler Lagerort** und **Lagerort nach dem Leeren**; [Packungen](stock.md#beutel-und-packungen) haben nur **Inhalt**, **Fach**, **MHD**, **Menge**, **Einheit**, **Tage bis MHD** und **Behälter leeren**. [Haushaltsartikel](household.md#haushaltsartikel) haben die Entitäten einer Packung (die Entität **MHD** bleibt leer und wird im Dashboard ausgeblendet), dazu an **Inhalt** die Attribute `pack_size` (Stück je Packung) und `piece` (Name eines Stücks) und Kategorien, die mit `hh_` beginnen. [Medikamente](household.md#medikamente-apotheke) haben die Entitäten einer Packung, Kategorien beginnen mit `md_`. Haushaltsartikel und Medikamente können das Attribut `pao` haben (Monate nach dem Öffnen). Das Attribut `kind` von **Inhalt** ist `container`, `bag`, `pack`, `household` oder `medicine`. **Behälter leeren** entfernt bei einem Beutel, einer Packung oder einem Haushaltsartikel das Gerät.

Die Werte bleiben über Neustarts erhalten. „Behälter leeren“ ist eine normale Button-Entität, lässt sich also auf Dashboards und in Automationen über `button.press` verwenden.

**Einzelnes Feld leeren:** Die Datums-Entitäten von Home Assistant lassen sich im Entitäts-Dialog selbst nicht leeren (der Button „Löschen“ im Datumsfeld bewirkt dort nichts). Nutze stattdessen eines davon: das Feld im Dashboard leeren, **Behälter leeren** für alles zusammen, oder die Services `larder.clear_best_before` bzw. `larder.clear_filled_at` (z. B. in den Entwicklerwerkzeugen oder in einer Automation).

### Übersichts-Sensoren

Seit 5.3 hat der Haupteintrag **Larder** sieben Sensoren für eigene Automationen und Dashboards (sie aktualisieren sich kurz nach einer Änderung und alle 10 Minuten):

| Sensor | Wert |
|---|---|
| `sensor.larder_expired` | Lebensmittel mit abgelaufenem MHD (Attribut `items`: ihre Inhalte) |
| `sensor.larder_expiring_soon` | Lebensmittel, die bald ablaufen (Attribut `items`) |
| `sensor.larder_stock_value` | Wert der Packungen im Vorrat, in der Währung von Home Assistant (Attribute: wie viele Produkte einen Preis haben) |
| `sensor.larder_shopping_open` | Offene Einträge auf den Einkaufslisten von Larder (Attribut `lists`) |
| `sensor.larder_rescue_rate` | Rettungsquote dieses Monats in % (verbraucht statt weggeworfen), Attribute: gegessen, weggeworfen, gerettet, Serie, Rekord, Meilensteine (seit 7.12) |
| `sensor.larder_spending_month` | Wert dessen, was diesen Monat in den Vorrat kam (seit 7.19), Attribute: Lebensmittel, Haushalt, Vormonat, ohne Preis, Budget, Rest und Prozent |
| `sensor.larder_supply_days` | Für wie viele Tage der [Notvorrat](stock.md#notvorrat) reicht (wenn der Check an ist) |
| `sensor.larder_meal_today` | Das Gericht von heute (bei mehreren die letzte Mahlzeit); Attribute: `meal`, `recipe_id`, `servings`, `missing` (fehlende Zutaten), `thaw`, `dishes` (seit 7.16) |
| `image.larder_meal_today` | Das Foto dazu, z. B. für eine Bild-Karte oder ein Wandtablet (seit 7.16) |
| `binary_sensor.larder_expires_today` | Etwas hat heute seinen letzten Tag (Attribut `items`, seit 7.16) |
| `binary_sensor.larder_change_due` | Eine Batterie ist schwach, ein Akku zu laden oder etwas zu wechseln (Attribut `items`, seit 7.16) |

Beispiel: ein rotes Licht am Kühlschrank, solange `sensor.larder_expired` über 0 ist.

Seit 6.21 außerdem: `todo.larder_meal_plan` (der Wochenplan als To-do-Liste, abhaken = gekocht) und `calendar.larder` (eigener Kalender), siehe [Für Automationen](automations.md#für-automationen).

### Dienste und Ereignisse

| Dienst | Wirkung |
|---|---|
| `larder.estimate_best_before` | MHD eines Behälters schätzen, siehe [Benutzen](best-before.md#benutzen) |
| `larder.clear_best_before` / `larder.clear_filled_at` | Ein einzelnes Datum leeren |
| `larder.mark_opened` / `larder.mark_thawed` | MHD nach dem Öffnen oder Auftauen kürzen (`days` optional). `mark_opened` seit 7.13 auch mit `product` statt Ziel (optional Ort oder Gerät): öffnet die geschlossene Packung, die zuerst abläuft, und antwortet mit Produkt, Ort, Gerät, MHD-Entität und neuem MHD (`already_open`, wenn schon eine offen ist) |
| `larder.get_expiring` | Liste, was bald abläuft, mit fertigem Text, siehe [Tägliche Zusammenfassung](notifications.md#tägliche-zusammenfassung). Während eines [Urlaubs](stock.md#urlaub) zusätzlich `away` mit `start` und `back` (seit 7.64) |
| `larder.get_expiring_medicines` | Dasselbe für Medikamente, Haushaltsartikel mit Datum und Gutscheine, siehe [Ablaufende Medikamente](notifications.md#ablaufende-medikamente) |
| `larder.suggest_recipes` | [Rezeptideen](recipes.md#rezeptideen) aus dem, was bald abläuft, aus allen oder aus gewählten Behältern |
| `larder.get_statistics` | Gegessen / weggeworfen, häufigste Inhalte, Lagerdauer und aktueller Vorrat, siehe [Statistik](dashboard.md#statistik) |
| `larder.get_weekly_review` | Die letzten 7 Tage und was in den nächsten 7 abläuft, mit Text und Sprachtext, siehe [Wochenrückblick](notifications.md#wochenrückblick) |
| `larder.get_year_review` | Jahresrückblick (gegessen, gerettet, weggeworfen mit Wert, Top-Produkte, Vorjahr) mit Text und Sprachtext, siehe [Jahresrückblick](notifications.md#jahresrückblick) |
| `larder.get_stocktake_due` | Das Fach, das am längsten nicht geprüft wurde, mit Link zur Inventur, siehe [Inventur](stocktake.md#inventur) (seit 6.26) |
| `larder.get_shopping_list` | Offene Einträge (für einen Laden in seiner Reihenfolge) mit Titel, Text und Link, siehe [Gemeinsam einkaufen](shopping.md#gemeinsam-einkaufen) (seit 6.20) |
| `larder.get_monthly_report` | Bericht eines Monats (befüllt, geleert, gegessen, weggeworfen, Vergleich zum Vormonat) mit Text und Sprachtext, siehe [Monatsbericht](notifications.md#monatsbericht) |
| `larder.rebuild_calendar` | [Kalender](notifications.md#mhd-im-kalender) aufräumen |
| `larder.take` / `larder.add_stock` | Entnehmen und einlagern aus Automationen (seit 6.21), siehe [Für Automationen](automations.md#für-automationen) |
| `larder.cooked` | Ein Rezept gekocht – Zutaten entnehmen (seit 6.21); seit 7.15 die Menge aus der angebrochenen Packung oder dem Behälter |
| `larder.set_weight` | Leergewicht (`tare`), Gewicht mit Inhalt (`gross`), Inhalt (`net`) – zwei reichen, der dritte wird berechnet – und der Rest einer angebrochenen Packung (`left` in g/ml, `fill` in %, `weighed` = gewogen mit Packung); über `product` (optional `area_id`) oder `device_id`. Antwort mit allen Gewichten (seit 7.15), siehe [Füllstand und Gewichte](stock.md#füllstand-und-gewichte) |
| `larder.get_offers` | Angebote aus den Angebots-Sensoren für Produkte auf der Liste, knappe und oft gekaufte, mit `summary`, `speech` und Vorrats-Tipp; `only_new` für eine Push pro Woche, `product` für ein Produkt (seit 7.11), siehe [Angebote](shopping.md#angebote) |
| `larder.mealie_ideas` | Mealie-Rezepte, die verbrauchen, was bald abläuft – ohne KI, mit `summary` und `speech` (seit 7.10), siehe [Mealie](recipes.md#mealie-und-rezepte-aus-anderen-apps) |
| `larder.get_barcodes` | Eigene [Barcode-Liste](scanning.md#barcode-liste) mit Marke, Name, `pack_grams`, `aromas` und `in_stock`, auch für Aufgebrauchtes; optional nur ein `ean`; nur für Administratoren, Automationen und Integrationen dürfen (seit 7.31) |
| `larder.get_appliances` | Geräte, deren Garantie bald endet (oder alle), mit fertigem Text, siehe [Geräte und Garantien](appliances.md) |
| `larder.get_stock` | Vorrat der Orte *Genuss / Hobby* mit Marke, Gramm und Menge je Ort, nur für Administratoren (seit 7.9); seit 7.13 mit `containers` je Ort (`device_id`, `date_entity_id`, MHD, geöffnet, Menge), seit 7.15 mit `tare_grams`, `gross_grams`, `net_grams`, `weights_source`, `left_grams` und `fill_level`, seit 7.15.1 mit `opened_on` (Tag des Anbrechens) und `price`, `price_source`, `store` (Preis pro Packung; das Produkt trägt `price` und `price_source`); Gramm zählen angebrochene Packungen mit dem Rest, siehe [Für Automationen](automations.md#für-automationen); seit 7.16 mit `pack_grams`, Strichcode, Einräumdatum, Mindestbestand, Verbrauch und Preisen, siehe [Für Erweiterungen](automations.md#für-erweiterungen); seit 7.23 mit `scope` auch Lebensmittel und Haushalt, [Für alle Orte](automations.md#für-alle-bereiche) |
| `larder.get_history` | Was aus *Genuss / Hobby* entnommen wurde, mit Gramm, Notiz und `undo_id`; optional `product`, `area_id`, `since`, `limit`; nur für Administratoren (seit 7.16), siehe [Für Erweiterungen](automations.md#für-erweiterungen); seit 7.23 mit `scope` auch Lebensmittel und Haushalt, [Für alle Orte](automations.md#für-alle-bereiche) |
| `larder.transfer` | Eine Teilmenge in g oder ml in einen Behälter umbuchen, ohne Verbrauch (seit 7.39.1) |
| `larder.undo` | Eine Buchung mit ihrer `undo_id` zurücknehmen, nur für Administratoren (seit 7.16) |
| `larder.voice` | Eine gesprochene Frage beantworten oder Buchung ausführen, gibt `speech` zurück (seit 7.0); mit `satellite`/`device_id` Rückfragen auf dem Satelliten und „hier“ (seit 7.5, Rückfrage auch als `ask`); `day` für den Wochenplan (seit 7.6), siehe [Larder per Sprache](voice.md#larder-per-sprache) |
| `larder.add_missing_to_shopping_list` | Alles unter Mindestbestand auf die Einkaufsliste (seit 6.21) |
| `larder.add_to_shopping_list` | Ein Produkt auf die passende Einkaufsliste (seit 7.17), siehe [Für Erweiterungen](automations.md#für-erweiterungen) |
| `larder.battery_replaced` / `larder.charged` | Batterien eines Geräts gewechselt / Akku geladen (seit 6.22), siehe [Batterien & Akkus](household.md#batterien--akkus) |

Die Einträge von `larder.get_expiring` tragen `kind` (`container`, `bag`, `pack`). Wird der Sticker eines schon geleerten Beutels gescannt, kommt `larder_dose_scanned` mit `retired: true` und einer `message` statt `cc` und `device_id`.

`larder_stock_changed` (seit 7.16) meldet jede Änderung in einem Ort *Genuss / Hobby*, siehe [Für Erweiterungen](automations.md#für-erweiterungen). `larder_inventory_changed` (seit 7.23, standardmäßig aus) meldet dasselbe für alle anderen Orte, siehe [Für alle Orte](automations.md#für-alle-bereiche).

Das Ereignis `larder_dose_scanned` (`cc`, `device_id`, `name`, `scanned_by`) wird ausgelöst, wenn ein verknüpfter [NFC-Tag](scanning.md#nfc-tags) oder einer [deiner QR-Codes](scanning.md#eigene-qr-codes) gescannt wird (dann mit `source: qr`). `larder_temperature_warning` und `larder_temperature_ok` gehören zur [Temperaturwarnung](#reparaturhinweise), `larder_compartment_scanned` zu den [Fächern](scanning.md#fächer), `larder_running_low`, `larder_recall` und `larder_replace_due` zu [Bald leer und Rückrufe](notifications.md#bald-leer-und-rückrufe); seit 7.15 kommt `larder_running_low` auch unter der [Mindestmenge](stock.md#füllstand-und-gewichte) (`reason: amount`, `amount`, `unit`, `min_amount`). `larder_auto_reorder` (`name`, `item`, `lasts_days`) wird ausgelöst, wenn ein Produkt [nach Verbrauch](stock.md#bestand) auf die Liste kommt, `larder_notification_action_done` nach einem Knopf in einer [Push](notifications.md#tägliche-zusammenfassung). Seit 6.20: `larder_shopping_started` (`user_id`, `user`, `store`, `open`, `title`, `message`, `url`) bei **📣 Ich gehe einkaufen** ([Gemeinsam einkaufen](shopping.md#gemeinsam-einkaufen)), `larder_shortcut_scanned` (`tag_id`, `action`, `url`, `scanned_by`) beim Scan eines [NFC-Tags mit Kurzbefehl](gut-zu-wissen.md#schnellzugriff). Seit 6.22: `larder_battery_low` (`device_id`, `name`, `level`, `type`, `count`, `in_stock`) und `larder_charge_due` (`id`, `name`, `last`, `overdue_days`, `cycles`), siehe [Batterien & Akkus](household.md#batterien--akkus). Seit 6.26: `larder_stocktake_due` (`area_id`, `compartment`, `place`, `count`, `last_checked`, `days`, `url`, `title`, `message`, `button`), siehe [Inventur](stocktake.md#inventur). Seit 6.28 tragen `larder_battery_low` und `larder_charge_due` zusätzlich `title`, `message` und `url` (für den Blueprint *Batterien & Akkus*). Seit 6.31: `larder_change_scanned` (`key`, `name`, `last`, `scanned_by`) beim Scan des Tags eines [Wechsels](household.md#wechsel); `larder_replace_due` trägt zusätzlich `key`, `months`, `due_by` (`date` oder `sensor`) und `url`.

Seit 7.17, für Automationen mit dem Auslöser *Ereignis*:

| Ereignis | Wann | Inhalt |
|---|---|---|
| `larder_cooked` | nach *Gekocht* (Rezept, Wochenplan, Sprache, `larder.cooked`) | `recipe`, `recipe_id`, `servings`, `who`, `user_id`, `emptied`, `undo_id`, `undo_action` (seit 7.23) |
| `larder_put_away` | etwas kam neu in den Vorrat (je Eintrag; nicht beim Umräumen und Rückgängig machen) | `product`, `brand`, `count`, `kind`, `area`, `area_id`, `compartment`, `best_before`, `device_id`, `name`, `who`, `user_id`, `leisure` (Ort *Genuss / Hobby*); seit 7.47 stimmt `best_before` auch bei neuen Packungen, dazu `title` und `recent` (alles, was seit der letzten Pause von zwei Minuten dazukam) |
| `larder_label_print` | nach dem Einlagern soll ein Etikett gedruckt werden, nur mit der Funktion [Etikett gleich mitdrucken](scanning.md#etikett-gleich-mitdrucken) | `print_id`, `image_url`, `width`, `height`, `product`, `best_before_text`, `stored_text`, `place`, `qr`, `reason` … |
| `larder_low_alert` (seit 7.55) | ein Produkt mit **🔔 Bescheid sagen** wird knapp | `name`, `count`, `min`, `lasts_days`, `phones`, `title`, `message` |
| `larder_lent_overdue` (seit 7.60) | etwas [Verliehenes](containers.md#verleihen) ist einen Tag nach *Zurück bis* noch nicht wieder da (einmal, um 8 Uhr) | `kind` (`container` oder `appliance`), `name`, `content`, `to`, `since`, `until`, `days_late`, `device_id` oder `appliance_id`, `title`, `message` |
| `larder_shopping_done` | **🏁 Einkauf fertig** auf der Seite Einkaufen | `store`, `count`, `total` (soweit Preise bekannt sind), `open`, `who`, `user_id`; seit 7.47 `title`, `message`, `button`, `url` |
| `larder_budget` | 80 % oder 100 % des Monatsbudgets sind erreicht (je einmal im Monat, seit 7.19) | `level` (80 oder 100), `amount`, `spent`, `left`, `percent`, `month`; seit 7.47 `title`, `message`, `url` |

### Geräte-Auslöser

Seit 7.17 geht das ohne Vorlagen: in einer Automation **Auslöser → Gerät** und den Behälter, den Beutel oder die Packung wählen.

- **Auslöser:** *Läuft in den gewählten Tagen ab* (geprüft täglich um 8 Uhr; rückt das Datum plötzlich näher, etwa durchs Anbrechen, zählt die nächste Prüfung), *Wurde geleert oder aufgebraucht*, *Wurde befüllt* (nur Behälter), *Wurde angebrochen*. Umräumen und Rückgängig machen lösen nicht aus. *Geleert*, *befüllt* und *angebrochen* kommen ein paar Sekunden nach der Buchung.
- **Bedingungen:** *Ist leer* (nur Behälter), *Läuft in höchstens den gewählten Tagen ab* (auch schon abgelaufen), *Ist im Gefrierschrank*.
- In den Aktionen stehen `trigger.product`, `trigger.area` und `trigger.compartment`, beim Ablaufen `trigger.product`, `trigger.days_left` und `trigger.best_before`.

Beutel und Packungen verschwinden, wenn sie leer sind – eine Automation dafür gilt nur für diese eine Packung. Für Behälter bleibt sie dauerhaft.

### Webhook-Schnittstelle

Der Webhook ist ein normaler Home-Assistant-Webhook und akzeptiert `POST` (und `GET`).

Anfrage, eine der folgenden Formen:

```
POST /api/webhook/<ID>   {"code": "zwilling://zwillingapp/food-storage/in/?tc=42ML30&s=m&cc=34OL"}
POST /api/webhook/<ID>   {"cc": "34OL"}
POST /api/webhook/<ID>   zwilling://zwillingapp/food-storage/in/?tc=42ML30&s=m&cc=34OL   (Klartext)
GET  /api/webhook/<ID>?code=34OL
```

Antwort (`200`, JSON):

```json
{
  "known": true,
  "cc": "34OL",
  "name": "Dose 34OL",
  "device_id": "0a1b2c…",
  "path": "/larder?open=0a1b2c…",
  "app_url": "homeassistant://navigate/larder?open=0a1b2c…",
  "device_path": "/config/devices/device/0a1b2c…",
  "device_app_url": "homeassistant://navigate/config/devices/device/0a1b2c…"
}
```

Bei bekanntem Behälter öffnen `path` und `app_url` das Dashboard bei diesem Behälter (einen leeren Behälter bekommt gleich den Befüll-Dialog); `device_path` und `device_app_url` zeigen stattdessen auf die Geräteseite. Bei unbekanntem Behälter ist `known` gleich `false`, `path` und `app_url` zeigen auf das Dashboard mit dem Hinzufügen-Dialog (`/larder?add=<ID>`). Enthält die Anfrage keine gültige ID, antwortet der Webhook mit `400` und `{"error": "invalid_code"}`. Der Webhook liest nur und ändert keine Werte.

Für den Code eines schon geleerten [Beutels](stock.md#beutel-und-packungen) lautet die Antwort `{"known": false, "retired": true, "message": "Beutel 3 (Rehgulasch) wurde am … geleert."}` mit `path` und `app_url` des Dashboards.
