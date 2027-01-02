# Benachrichtigungen

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/notifications.md)

Am schnellsten: **Mehr → 🔔 Benachrichtigungen**, Handy wählen, **⏰ Tägliche Erinnerung** einschalten, fertig ([mehr dazu](#ohne-blueprint)). Alle anderen Nachrichten richtest du dort mit wenigen Tipps ein. Auch ein einzelnes Produkt geht ohne Blueprint: [Bescheid sagen, wenn es knapp wird](#ein-einzelnes-produkt).

<!-- toc -->
- **[Benachrichtigungen: welcher Blueprint wofür?](#benachrichtigungen-welcher-blueprint-wofür)**
- **[Drei für fast alles](#drei-für-fast-alles)**
- **[Tägliche Zusammenfassung](#tägliche-zusammenfassung)**: [Ohne Blueprint](#ohne-blueprint) · [Mit Blueprint](#mit-blueprint) · [Nur an die Person, die es betrifft](#nur-an-die-person-die-es-betrifft)
- **[Bald leer und Rückrufe](#bald-leer-und-rückrufe)**: [Ein einzelnes Produkt](#ein-einzelnes-produkt)
- **[Angebrochenes](#angebrochenes)**
- **[Retten-Liste der Woche](#retten-liste-der-woche)**
- **[Ablaufende Medikamente](#ablaufende-medikamente)**
- **[Am Kühlschrank und an den Fächern](#am-kühlschrank-und-an-den-fächern)**
- **[Einkauf, Einräumen, Tür und Morgen](#einkauf-einräumen-tür-und-morgen)**
- **[Zu warm und Stromausfall](#zu-warm-und-stromausfall)**
- **[Wochenrückblick](#wochenrückblick)**
- **[Monatsbericht](#monatsbericht)**
- **[Jahresrückblick](#jahresrückblick)**
- **[MHD im Kalender](#mhd-im-kalender)**
<!-- /toc -->

## Benachrichtigungen: welcher Blueprint wofür?

<p align="center"><img src="../images/dashboard-notify-de.png" width="250" alt="Benachrichtigungen"></p>

| Blueprint | Schickt |
|---|---|
| [Tägliche Zusammenfassung](#tägliche-zusammenfassung) (einfache Form seit 7.63 [ohne Blueprint](#ohne-blueprint)) | was bald abläuft, auf Wunsch eine Push je Eintrag mit den Knöpfen **Verbraucht · Weggeworfen · MHD +2 Tage · Auf die Liste** (und **🧊 Einfrieren** für Einfrierbares), Rezeptideen, Sprachausgabe |
| **[Meldungen](#drei-für-fast-alles)** | alles, was Larder von selbst meldet: bald leer, Rückrufe, Batterien, Akkus, Wechsel, Budget, Inventur, zu warm; ein Schalter je Thema (seit 7.47) |
| **[Was bald endet](#drei-für-fast-alles)** | Medikamente, Gutscheine, Garantien und auf Wunsch Angebrochenes in einer Nachricht (seit 7.47) |
| **[Rückblicke](#drei-für-fast-alles)** | Woche, Monat und Jahr (seit 7.47) |
| [Wochenrückblick](#wochenrückblick) | letzte Woche gegessen / weggeworfen (Wert), was nächste Woche abläuft, eine Rezeptidee |
| [Angebrochenes](#angebrochenes) | einmal pro Woche alles Angebrochene, das bald abläuft, mit „seit … angebrochen“ |
| [Liefertag](shopping.md#online-bestellung) | am Liefertag deiner Online-Bestellung, mit **Einräumen** |
| [Einkauf gestartet](shopping.md#gemeinsam-einkaufen) | *Yan ist bei Rewe – fehlt noch was?*, wenn jemand **📣 Ich gehe einkaufen** tippt |
| [Erinnerung im Laden](shopping.md#gemeinsam-einkaufen) | beim Betreten der Zone eines Ladens, was dort noch offen ist |
| [Retten-Liste der Woche](#retten-liste-der-woche) | einmal pro Woche, was diese Woche weg muss und nicht eingeplant ist, mit **In den Wochenplan** |
| [Was gibt's heute?](meal-plan.md#wochenplan) | am Nachmittag das heute geplante Gericht, was fehlt oder noch auftauen muss, mit **Gekocht** und **Morgen** |
| [Monatsbericht](#monatsbericht) | den Vormonat im Vergleich zum Monat davor |
| [Jahresrückblick](#jahresrückblick) | am 1. Januar das Vorjahr: gegessen, gerettet, weggeworfen |
| [Ablaufende Medikamente](#ablaufende-medikamente) | Medikamente, Haushaltsartikel mit Datum und Gutscheine an gewählten Wochentagen |
| [Bald leer und Rückrufe](#bald-leer-und-rückrufe) | bald leer, Rückrufwarnungen, Wechsel fällig |
| [Batterien & Akkus](household.md#batterien--akkus) | wenn ein Gerät fast leere Batterien hat oder ein Akku geladen werden muss |
| [Inventur der Woche](stocktake.md#inventur) | samstags das Fach, das am längsten nicht geprüft wurde, mit **Inventur starten** |
| [Am Kühlschrank und an den Fächern](#am-kühlschrank-und-an-den-fächern) | eine Ansage, wenn die Kühlschranktür aufgeht und heute etwas abläuft; was in einem gescannten Fach liegt |
| [Zu warm und Stromausfall](#zu-warm-und-stromausfall) | wenn Gefrier- oder Kühlschrank zu warm ist und wenn es wieder kalt ist (seit 7.40) |
| [Kochtimer](recipes.md#kochmodus) | eine Ansage oder Push, wenn ein Timer im Kochmodus abgelaufen ist |
| [Angebote, die ihr braucht](shopping.md#angebote) | eine Push, wenn etwas von der Liste, Knappes oder oft Gekauftes im Angebot ist (seit 7.11) |
| [Per Tag oder QR-Code entnehmen](scanning.md#ein-stück-per-tag-entnehmen) | fragt auf dem Handy, das gescannt hat, *1× Klopapier entnehmen?* und bucht es aus (seit 7.13) |
| [Gerät bucht selbst](automations.md#für-alle-bereiche) | bucht eine feste Menge, sobald ein Gerät fertig ist, auf Wunsch mit Push und **↩ Rückgängig** (seit 7.23) |
| [Geräte und Garantien](appliances.md) | Geräte, deren Garantie bald endet, an gewählten Wochentagen (seit 7.34) |
| [Monatsbudget](dashboard.md#statistik) | wenn die Ausgaben des Monats sich dem Budget nähern oder es überschreiten (seit 7.19) |
| [Nach dem Kochen](recipes.md#kochmodus) | einige Zeit nach *Gekocht* eine Erinnerung (Spülmaschine) oder eine eigene Aktion (seit 7.17) |
| [Morgenansage](#einkauf-einräumen-tür-und-morgen) | ein Lautsprecher sagt, was es heute gibt, was fehlt oder auftauen muss und was abläuft (seit 7.47) |
| [Einkauf fertig](#einkauf-einräumen-tür-und-morgen) | *Anna war bei Rewe: 12 Artikel. Noch offen: 3.*, mit **Einräumen** (seit 7.47) |
| [Eingeräumt](#einkauf-einräumen-tür-und-morgen) | eine Nachricht über alles Neue, auf Wunsch nur für einen Ort oder nur ohne MHD (seit 7.47) |
| [Tür zu lange offen](#einkauf-einräumen-tür-und-morgen) | wenn die Kühlschranktür offen steht, auf Wunsch mit Temperatur (seit 7.47) |
| [Etikett drucken](scanning.md#etikett-gleich-mitdrucken) | keine Nachricht: gibt neue Etiketten an deinen Etikettendrucker (seit 7.44) |

Daneben bekommt das scannende Handy nach einem NFC-Scan eine Benachrichtigung (Einstellung *NFC: Handy benachrichtigen*), und die [Übersichts-Sensoren](reference.md#übersichts-sensoren) gehen in eigenen Automationen.

## Drei für fast alles

Seit 7.47 brauchst du für die meisten Benachrichtigungen nur noch vier Automationen: die tägliche Zusammenfassung und diese drei. Einmal importieren, Handy eintragen, fertig. Was du nicht willst, schaltest du ab.

| Blueprint | Enthält | Ersetzt |
|---|---|---|
| **Larder – alerts** (Meldungen) | bald leer, Rückrufe, Batterien, Akkus, Wechsel, Monatsbudget, Inventur der Woche, zu warm | [Bald leer und Rückrufe](#bald-leer-und-rückrufe), Batterien & Akkus, Budget, Inventur, [Zu warm](#zu-warm-und-stromausfall) |
| **Larder – what ends soon** (Was bald endet) | Medikamente und Haushalt, Gutscheine, Garantien, auf Wunsch Angebrochenes; an den gewählten Wochentagen | [Ablaufende Medikamente](#ablaufende-medikamente), Garantien |
| **Larder – reviews** (Rückblicke) | Woche (gewählter Tag), Monat (am Ersten), Jahr (1. Januar), auf Wunsch mit Rezeptidee und Sprachausgabe | [Wochenrückblick](#wochenrückblick), [Monatsbericht](#monatsbericht), [Jahresrückblick](#jahresrückblick) |

[![Meldungen importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Falerts.yaml) [![Was bald endet importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fending_soon.yaml) [![Rückblicke importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Freviews.yaml)

**Du nutzt schon die einzelnen?** Dann musst du nichts tun, sie laufen unverändert weiter. Willst du wechseln, schalte die alten Automationen aus, sonst kommt manches doppelt. Einzelne Blueprints lohnen sich noch, wenn Themen an verschiedene Handys gehen sollen, für eigene Texte und für die Ansage bei *zu warm*. Von Hand ausgeführt, schicken alle drei eine Nachricht zum Testen.

## Tägliche Zusammenfassung

### Ohne Blueprint

Seit 7.63, für alle im Haushalt, auch ohne Administratorrechte:

1. **Mehr → 🔔 Benachrichtigungen** öffnen und dein Handy wählen.
2. Bei **⏰ Tägliche Erinnerung** den Haken setzen und die Uhrzeit wählen. Sie ist sofort gespeichert.
3. **🧪 Jetzt probieren** schickt die Nachricht gleich.

Sie nennt, was bald abläuft, was abgelaufen ist und was aufgetaut werden muss, mit Knöpfen zu den Rezepten und zum Dashboard. Gibt es nichts zu sagen, kommt nichts. Wie viele Tage im Voraus gilt, steht in den Einstellungen unter *Läuft bald ab*. War Home Assistant zur gewählten Zeit aus, kommt die Nachricht bis zu drei Stunden später nach.

Im eingetragenen [Urlaub](stock.md#urlaub) wartet sie. Zum Ausschalten nimmst du den Haken wieder weg. Jedes Handy hat seine eigene Uhrzeit, höchstens zehn.

Habt ihr schon eine Automation aus dem Blueprint unten, nennt Larder sie hier, damit die Nachricht nicht doppelt kommt. Ob sie dein Handy erreicht, kann Larder nicht sehen.

### Mit Blueprint

Der Blueprint kann mehr: Lautsprecher, Bewegungsmelder, Rezeptideen, eine Push je Eintrag mit Knöpfen oder nur an die Person, die es betrifft. Das mitgelieferte Blueprint schickt eine **tägliche Zusammenfassung** dessen, was bald abläuft. Läuft nichts ab, kommt nichts. Abgelaufene Behälter werden mit ihrem Namen und dem Hinweis **sollte geleert werden** genannt, damit du weißt, welche du ausräumen musst. Geschlossene Konserven und Trockenes heißen dagegen *oft noch gut – prüfen* ([warum](best-before.md#das-mhd-ist-kein-wegwerfdatum)). Behälter, die für ein [geplantes Gericht](meal-plan.md#wochenplan) aufgetaut werden müssen, kommen zuerst, mit dem Knopf **Aufgetaut**. Für diesen Knopf das Blueprint neu importieren.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fexpiry_notification.yaml)

| Option | Wirkung |
|---|---|
| **Push notification** | Eine oder mehrere notify-Aktionen, durch Komma getrennt (`notify.mobile_app_dein_iphone, notify.mobile_app_partner`), oder eine notify-Gruppe. Leer lassen für nur Sprache. |
| **Buttons in the push** | **Rezepte** öffnet die Rezeptseite des Dashboards, **Dashboard** öffnet Larder. Antippen der Benachrichtigung selbst öffnet ebenfalls das Dashboard. |
| **One push per entry with buttons** | Statt einer Zusammenfassung eine Push je ablaufendem Eintrag (höchstens die gewählte Zahl, der Rest wird in einer letzten Push gezählt) mit den Knöpfen **Verbraucht · Weggeworfen · MHD +2 Tage · Auf die Liste**. Antippen erledigt es sofort, ohne die App zu öffnen: eine Packung weniger, ein Behälter geleert (mit der Antwort im Verlauf), das MHD zwei Tage später oder das Produkt auf seiner Einkaufsliste. Android zeigt die ersten drei Knöpfe. |
| **Voice output** | notify-Aktionen, die die Zusammenfassung vorlesen, z. B. `notify.alexa_media_kueche` (Alexa Media Player) oder eine Gruppe von Lautsprechern. Der Sprechtext ist zum Zuhören gemacht: „Heute läuft Lachs ab. Morgen läuft Gouda ab. Pizza in Behälter 3 ist abgelaufen und sollte geleert werden.“ (höchstens sechs Behälter, der Rest wird gezählt). Mit Rezeptideen kommt „Idee: …“ dazu. |
| **Voice options** | Zusatzdaten für die Sprachausgabe. Alexa Media Player braucht den Typ, z. B. `type: announce` (mit Gong) oder `type: tts`. |
| **Speak only when someone is home** | Personen, Gruppen oder Zonen; ist niemand zu Hause, entfällt die Sprachausgabe. Der Push kommt immer. |
| **Time** und **Motion sensors** | Ohne Bewegungsmelder kommt die Zusammenfassung zur Uhrzeit. Mit Bewegungsmeldern (z. B. Küche) kommt sie bei der **ersten Bewegung nach dieser Uhrzeit**, einmal am Tag, und spätestens zur **Latest time**, falls niemand vorbeikam. |
| **Days ahead**, **Include expired**, **Add recipe ideas** | Wie viele Tage im Voraus, ob schon Abgelaufenes mitkommt, und ob die KI Rezeptideen dazuschreibt. Rezeptideen brauchen die Integration *AI Task*; fällt die KI aus, kommt die Nachricht trotzdem. |

**Einrichten:** **Mehr → 🔔 Benachrichtigungen** im Dashboard zeigt unter **Weitere Nachrichten** den Namen deines Handys zum Eintragen (`notify.mobile_app_…`), schickt eine Testnachricht und importiert jeden Blueprint mit einem Tipp. Blueprints importieren dürfen nur Administratoren; alle anderen sehen oben, was sie selbst tun können (tägliche Erinnerung, Testnachricht, 👁 Produkt beobachten), und neben jedem Blueprint **📨 Admin fragen** – das schickt (Teilen-Menü des Handys) oder kopiert eine fertige Nachricht mit Import-Link und dem eigenen Handy. Die Namen der Optionen sind englisch (mit deutschem Zusatz bei den wichtigsten), die Nachrichten kommen in der Sprache von Home Assistant.

**Eigene Automation:** Der Service `larder.get_expiring` liefert dieselben Daten für eigene Automationen:

```yaml
action: larder.get_expiring
data:
  days: 3               # Behälter, die innerhalb von 3 Tagen ablaufen (Standard: „Läuft bald ab“ aus den Einstellungen)
  include_expired: true
response_variable: result
# result.count, result.expired, result.summary (Text mit Aufzählung für den Push),
# result.speech (Sätze zum Vorlesen), result.labels (Texte der Knöpfe), result.thaw, result.start (seit 7.50: rechtzeitig anfangen),
# result.items (name, content, quantity, unit, area, best_before, days_left, status,
#   line: der Text eines Eintrags, actions: seine Knöpfe für eine Push)
```

Die Knöpfe gehen auch in eigenen Automationen: `result.items[i].actions` in `data.actions` einer Push an die Home Assistant App. Larder hört auf das Ereignis `mobile_app_notification_action` mit den Aktionen `LARDER_EATEN_<ID>`, `LARDER_THROWN_<ID>`, `LARDER_PLUS2_<ID>` und `LARDER_SHOP_<ID>` und löst danach `larder_notification_action_done` aus. Seit 7.23 gehört *Gegessen* oder *Weggeworfen* der Person, deren Handy es war, und das Ereignis bringt mit `undo_action` einen Knopf **↩ Rückgängig** für die nächste Push mit.

Auch `larder.suggest_recipes` liefert `speech` („Idee: …“). Für eigene Dashboards gibt es außerdem den Sensor **Tage bis MHD** an jedem Behälter.

**Kurzfassung.** Die Blueprints *tägliche Zusammenfassung*, *Wochenrückblick*, *Monatsbericht*, *Angebrochenes* und *ablaufende Medikamente* haben die Option **Short version**: eine kurze Zeile pro Eintrag, nur was und wann (*• Lachs: morgen*), ohne Behälter, Menge und Ort. Die Dienste liefern sie als `summary_short` (Einträge von `get_expiring` als `line_short`).

**Gefrierschrank.** Eingefroren bleibt Essen sicher; das Datum eines Behälters im Gefrierschrank ist das Ende der **besten Qualität**. Danach schreibt die Zusammenfassung *beste Qualität seit 10 Tagen vorbei, bald verbrauchen* statt *abgelaufen, sollte geleert werden* (Einträge tragen `frozen: true`), und das Dashboard zeigt *Qualität ↓* in Orange statt Rot.

### Nur an die Person, die es betrifft

Seit 7.45, mit der Funktion [Mehrere Personen](gut-zu-wissen.md#mehrere-personen): Schalte im Blueprint *tägliche Zusammenfassung* oder *Angebrochenes* **Only the person it concerns** ein (dafür den Blueprint einmal neu importieren).

- Was **bekannt** ist, geht nur an das Handy der Person, die es eingelagert hat. Haben es zwei eingelagert, hören beide davon.
- Was **unbekannt** ist, geht wie bisher an alle unter *Push notification*. Dasselbe gilt, wenn eine Person kein Handy hat: Es geht nichts verloren.
- **Welches Handy?** Larder nimmt das Handy, das in Home Assistant bei der Person als Tracker eingetragen ist und die App hat. Unter **Mehr → 👥 Personen** wählst du ein anderes.
- Auftau-Erinnerung, Rezeptideen und Sprachausgabe bleiben für alle.

Für eigene Automationen: `larder.get_expiring` mit `targets` (Liste von notify-Aktionen) liefert zusätzlich `pushes`, je Handy mit `target`, `everyone`, `count`, `items`, `summary` und `summary_short`.

## Bald leer und Rückrufe

Der Blueprint schickt einen Push, wenn ein Produkt [bald leer](stock.md#bestand) ist und wenn eine [Rückrufwarnung](stock.md#rückrufwarnungen) zu etwas im Vorrat passt; beides lässt sich einzeln ein- und ausschalten. Er erinnert auf Wunsch auch, wenn ein Haushaltsartikel [gewechselt werden sollte](household.md#haushaltsartikel) (Ereignis `larder_replace_due` mit `name`, `due`, `weeks`, `title`, `message`, `key`, `months`, `due_by`, `url` – und mit dem Knopf **🔁 Gewechselt** in der Push, siehe [Wechsel](household.md#wechsel)). Antippen öffnet die Startseite von Larder. Die Ereignisse `larder_running_low` (`name`, `count`, `min`, `lasts_days`, `message`) und `larder_recall` (`title`, `reason`, `link`, `products`, `places`, `message`) gehen auch für eigene Automationen. Von Hand ausgeführt, schickt die Automation eine Test-Benachrichtigung.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fstock_alerts.yaml)

### Ein einzelnes Produkt

**🔔 Bescheid sagen, wenn es knapp wird** (seit 7.55): Öffne ein Produkt (🔍 Suchen → antippen → **📦 Produkt & Verlauf**, oder den Namen in der Produktübersicht) und hake dein Handy an. Larder schickt die Push selbst, ohne Automatisierung und ohne Administrator:

- wenn weniger als der Mindestbestand da ist; ohne Mindestbestand, wenn nur noch eins da ist,
- oder wenn es laut Verbrauch höchstens noch die *Tage bis zum nächsten Einkauf* reicht.

Sie kommt einmal und erst wieder, wenn zwischendurch genug da war. **Mehr → 🔔 Benachrichtigungen → Einzelne Produkte** zeigt, was gewählt ist. Wer auch *Bald leer* aus dem Blueprint **Meldungen** bekommt, hört von einem solchen Produkt unter Umständen zweimal. Für Automatisierungen gibt es das Ereignis `larder_low_alert`.

## Angebrochenes

Der Blueprint **Larder – opened items** schickt einmal pro Woche (Standard Samstag 10:00) eine Push mit allem **Angebrochenen**, das in den nächsten Tagen (Standard 7) verbraucht werden muss: wie lange es schon angebrochen ist und wann es abläuft, z. B. *Mayonnaise (1 Stück, seit 8 Wochen angebrochen, Kühlschrank): in 5 Tagen*. Geschlossenes bleibt draußen (dafür gibt es die tägliche Zusammenfassung); läuft nichts Angebrochenes ab, kommt nichts.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fopened_reminder.yaml)

## Retten-Liste der Woche

Der Blueprint **Larder – rescue list of the week** schickt einmal pro Woche (Standard Sonntag 17:00) eine kurze Push mit allem, was diese Woche weg muss und noch nicht eingeplant ist: was in 7 Tagen abläuft und Eingefrorenes in den letzten Wochen seiner besten Qualität ([Tiefkühl zuerst](meal-plan.md#wochenvorschlag)). Der Knopf **In den Wochenplan** öffnet den Wochenvorschlag. **Mehr → ♻️ Retten diese Woche** zeigt dieselbe Liste im Dashboard, mit **🧊 Einfrieren** für das, was sich einfrieren lässt. Der Dienst `larder.get_rescue_list` liefert `count`, `items`, `title`, `summary`, `summary_short`, `button` und `url`.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Frescue_list.yaml)

**Einfrieren statt wegwerfen**: Was im Kühlschrank in 2 Tagen abläuft und sich einfrieren lässt (die Tabelle hat einen Gefrier-Wert), bekommt in der Push je Eintrag der täglichen Zusammenfassung und in der Retten-Liste den Knopf **🧊 Einfrieren**. Ein Tipp stellt es in den Gefrierschrank-Ort und gibt ihm das Gefrier-MHD der Tabelle, ab heute gerechnet.

## Ablaufende Medikamente

Medikamente und Haushaltsartikel mit Datum (z. B. Sonnencreme) warnen viel früher als Lebensmittel (standardmäßig 60 Tage) und stehen deshalb nicht in der täglichen Zusammenfassung. Ein eigener Blueprint erinnert an den gewählten Wochentagen (z. B. jeden Montag um 9:00): Push an ein oder mehrere Handys und optional als Ansage auf Alexa (Alexa Media Player, z. B. `notify.alexa_media_kitchen` mit `type: announce`). Abgelaufene werden mit *entsorgen* genannt. Er nennt auch [Gutscheine](household.md#gutscheine), die bald ablaufen, mit ihrem Wert (Schalter *Include vouchers*; abgelaufene Gutscheine nie). Ist nichts fällig, kommt nichts; von Hand ausgeführt kommt die Nachricht trotzdem, als Test.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmedicine_reminder.yaml)

Für eigene Automationen: `larder.get_expiring_medicines` (optional `days`, `include_expired`, `include_vouchers`, seit 7.47 `include_medicines`) liefert `count`, `expired`, `items`, `summary` und `speech`.

## Am Kühlschrank und an den Fächern

Zwei Blueprints: **Kühlschranktür-Erinnerung** – geht die Kühlschranktür auf (Kontaktsensor) und läuft heute etwas ab oder ist abgelaufen, sagt ein Lautsprecher *Bitte zuerst aufbrauchen: Lachs, Gouda* (optional nur für einen Ort, höchstens alle paar Stunden). **Sagen, was im Fach liegt** – wird der NFC-Tag oder das QR-Etikett eines [Fachs](scanning.md#fächer) gescannt, sagt ein Lautsprecher, was darin liegt (*Gefrierschrank · Schublade 2: Lachs, Erbsen*); optional nur für bestimmte Fächer.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Ffridge_door.yaml) [![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fcompartment_announce.yaml)

## Einkauf, Einräumen, Tür und Morgen

Vier Blueprints, alle seit 7.47:

- **Einkauf fertig** (`shopping_done`): Tippt jemand **🏁 Einkauf fertig**, kommt *Anna war bei Rewe: 12 Artikel, 34,50 €. Noch offen: 3.* mit dem Knopf **Einräumen**. Trage bei *Not when this person was shopping* ein, wem das Handy gehört, dann bekommst du deinen eigenen Einkauf nicht gemeldet. Eigene Aktionen gehen auch.
- **Eingeräumt** (`put_away`): zwei Minuten nach dem letzten Stück eine Nachricht über alles Neue, nicht eine je Packung. Auf Wunsch nur für bestimmte Orte oder nur, was noch kein MHD hat. *Genuss / Hobby* ist erst dabei, wenn du es einschaltest.
- **Tür zu lange offen** (`door_open`): Push oder Ansage, wenn der Türkontakt länger als die gewählte Zeit offen meldet, mit der Temperatur, wenn du einen Sensor wählst. Höchstens dreimal, bis die Tür zu ist.
- **Morgenansage** (`morning_briefing`): *Guten Morgen. Heute gibt es Lasagne. Dafür fehlt noch Käse. Heute läuft Lachs ab.* An den gewählten Tagen und nur, wenn jemand zu Hause ist. Gibt es nichts zu sagen, bleibt es still.

[![Einkauf fertig importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fshopping_done.yaml) [![Eingeräumt importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fput_away.yaml) [![Tür zu lange offen importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fdoor_open.yaml) [![Morgenansage importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmorning_briefing.yaml)

## Zu warm und Stromausfall

Seit 7.40. Du brauchst nur einen Temperatursensor im Gefrier- oder Kühlschrank, eingetragen unter *Einstellungen → Bereiche → Bereich → Temperatursensor*. Ohne Sensor ändert sich nichts.

- **Startseite:** Ist ein Ort zu lange zu warm, steht er ganz oben, mit Temperatur und Dauer. Die Grenzen stehen unter [Temperaturwarnung](reference.md#reparaturhinweise).
- **Was jetzt tun?** zeigt alles, was dort liegt: *Besser wegwerfen*, *Heute kochen oder verbrauchen*, *Kann bleiben*. Ankreuzen und wegwerfen oder umräumen geht für mehrere auf einmal, gebucht wird erst nach einer Rückfrage. Das Wegwerfen lässt sich rückgängig machen.
- **Wieder kalt?** Der Hinweis bleibt mit der höchsten Temperatur stehen, bis du **Erledigt** tippst, höchstens 14 Tage.
- **Nach einem Stromausfall** war Home Assistant meist selbst aus. Fehlen mehr als 30 Minuten, fragt Larder, ob der Strom weg war, und zeigt die Temperatur vorher und danach. Wurde Home Assistant ordentlich beendet (Neustart, Update), fragt Larder erst ab zwei Stunden.
- **Sensor stumm:** Meldet ein Sensor eine Stunde lang *nicht verfügbar* oder zwölf Stunden lang gar nichts, sagt Larder das. Es nimmt nicht an, dass es kalt ist.
- **Push:** Der Blueprint meldet *zu warm* und *wieder kalt*, auf Wunsch auch bei stumm geschaltetem Handy.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Ftemperature_alert.yaml)

**Wonach Larder bewertet.** Wo sich die Quellen unterscheiden, gilt die strengere:

| Ort | Regel |
|---|---|
| Kühlschrank | Leicht Verderbliches, das über 2 Stunden zu warm war (über 7 °C, im 0-°C-Fach über 5 °C): besser wegwerfen. Hartkäse, Butter, Senf, Marmelade, ganzes Obst und Gemüse können bleiben. |
| Gefrierschrank bis −5 °C | noch durchgefroren, kann bleiben |
| bis 0 °C | angetaut, bald verbrauchen; angetautes Speiseeis wegwerfen |
| darüber | rohes Fleisch und Fisch heute durchgaren, danach darf es wieder einfrieren; alles andere heute verbrauchen |
| über 2 Stunden wärmer als 4 °C | Fleisch, Fisch, Milchprodukte und Fertiges: besser wegwerfen; Gemüse nach 6 Stunden |

Was Larder nicht kennt, wird streng bewertet. Bei Arzneimitteln rät es, in der Apotheke nachzufragen.

> **Das ist ein Hinweis, keine Entwarnung.** Der Sensor misst die Luft, nicht das Essen. Riecht, klebt oder sieht etwas anders aus: wegwerfen, nicht probieren. Im Zweifel wegwerfen.

Quellen (Stand 27.12.2026): [foodsafety.gov](https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage) (USDA, FDA, CDC), [CDC](https://www.cdc.gov/food-safety/foods/keep-food-safe-after-emergency.html), [BfR](https://www.bfr.bund.de/fragen-und-antworten/thema/korrektes-kuehlen-von-lebensmitteln-im-privathaushalt/).

## Wochenrückblick

Der Blueprint schickt einen **Wochenrückblick** am gewählten Tag zur gewählten Zeit (Standard Sonntag 18:00): gegessen und weggeworfen in den letzten 7 Tagen, ungefähr wie viel das Weggeworfene wert war, was in den nächsten 7 Tagen abläuft und optional eine Rezeptidee dazu (AI Task). Als Push und optional als Sprachausgabe. Der Dienst `larder.get_weekly_review` liefert dasselbe (`eaten`, `thrown`, `thrown_value`, `thrown_items`, `expiring`, `title`, `summary`, `speech`).

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fweekly_review.yaml)

## Monatsbericht

Der Blueprint schickt am gewählten Tag einen **Monatsbericht** für den Vormonat: befüllte und geleerte Behälter, gegessen und weggeworfen, der Anteil Weggeworfenes im Vergleich zum Vormonat, was am häufigsten weggeworfen wurde und – bei Packungen mit Preis – ca. wie viel Euro. Als Push (Antippen öffnet die Statistik) und optional als Sprachausgabe. Für einen Monat ohne Bewegung wird nichts geschickt. Derselbe Bericht steht oben in der [Statistik](dashboard.md#statistik) und kommt vom Dienst `larder.get_monthly_report` (`month`: `JJJJ-MM`, Standard: Vormonat).

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmonthly_report.yaml)

## Jahresrückblick

<p align="center"><img src="../images/dashboard-year-de.png" width="250" alt="Jahresrückblick"></p>

Der Blueprint schickt am **1. Januar** den **Jahresrückblick** für das Vorjahr: gegessen, **gerettet** (in den letzten Tagen vor dem Datum gegessen, gekocht oder eingefroren) und weggeworfen – mit Anzahl und Wert –, was am meisten gegessen und weggeworfen wurde und der Anteil Weggeworfenes im Vergleich zum Vorjahr. Als Push und optional als Sprachausgabe. Derselbe Rückblick steht in der [Statistik](dashboard.md#statistik) unter dem Zeitraum **📅 Jahresrückblick** und kommt von der Aktion `larder.get_year_review` (`year` optional; ohne: im Januar das Vorjahr, sonst das laufende Jahr). Monatsbericht und Wochenrückblick nennen auch, was gerettet wurde und wie der Monat zum **🎯 Ziel** steht (Einstellung *Ziel: weggeworfen unter … %*).

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fyear_review.yaml)

## MHD im Kalender

Unter Einstellungen → Geräte & Dienste → **Larder** → **Konfigurieren** kannst du einen vorhandenen **Kalender** wählen (Google, *Lokaler Kalender* …). Jeder Behälter bekommt dann einen Ganztags-Termin „MHD: Pizza“ am Tag des MHD. Der Termin wird angelegt, sobald ein Datum gesetzt ist, verschoben, wenn sich Datum oder Inhalt ändern, und gelöscht, wenn das Datum gelöscht, der Behälter geleert oder entfernt oder ein anderer Kalender gewählt wird. Eigene Termine werden an einer Kennung in der Beschreibung erkannt, andere Termine werden nie angefasst.

**Aufräumen.** Bei jedem Start und beim Speichern der Einstellungen prüft Larder den ganzen Kalender, behält pro Behälter genau einen Termin und entfernt Doppelte. Der Dienst `larder.rebuild_calendar` macht das auf Knopfdruck und entfernt zusätzlich Termine von Behältern, die es nicht mehr gibt. Mit `include_unmarked: true` werden außerdem Termine „MHD: …“ / „Best before: …“ ohne Larder-Kennung entfernt (für Kalender, die die Beschreibung verwerfen) und neu angelegt.

Der Kalender muss Termine anlegen **und** löschen können. Reine Lese-Kalender (z. B. ein iCal-Link) gehen nicht und werden beim Speichern der Einstellungen abgelehnt; die Integration *Lokaler Kalender* ist eine gute Wahl, wenn du keinen anderen hast. **CalDAV** (iCloud, Nextcloud …) geht nicht: Der CalDAV-Kalender von Home Assistant kann nur Termine anlegen. Termine aus der Zeit vor 4.10.3 bleiben dort stehen; lösche sie bei Bedarf.
