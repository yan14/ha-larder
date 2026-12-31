# Für Automationen

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/automations.md)

Aktionen, Ereignisse und Beispiele für eigene Automationen und andere Erweiterungen. Alle Aktionen auf einen Blick: [Referenz](reference.md#dienste-und-ereignisse).

<!-- toc -->
- **[Buchen aus Automationen](#buchen-aus-automationen)**
- **[Für alle Orte](#für-alle-orte)**
- **[Wochenplan und Kalender](#wochenplan-und-kalender)**
- **[Für Erweiterungen](#für-erweiterungen)**
<!-- /toc -->

## Buchen aus Automationen

Larder bucht auch ohne Dashboard – aus Automationen, Skripten, mit einem NFC-Tag, einem Knopf oder per Sprachassistent. Alles landet im [Journal](dashboard.md#journal) (als *Automatik*, mit der Person, wenn eine es ausgelöst hat) und lässt sich dort rückgängig machen.

| Aktion | Was sie tut |
|---|---|
| `larder.take` | Ein Produkt entnehmen (`product`, oder `device_id` für einen bestimmten Eintrag; `amount`, `outcome`: verbraucht/weggeworfen) – angebrochene zuerst, dann das früheste MHD; auch eine Gruppe (*Milch*). Seit 7.15 grammgenau mit `grams` (0,1-Schritte), seit 7.23 in jedem Ort und auch aus Behältern (aus *Genuss / Hobby* nur Administratoren): zuerst aus der angebrochenen Packung, dann wird die nächste angebrochen |
| `larder.set_weight` | Leergewicht, Gewicht mit Inhalt, Inhalt (zwei reichen) und den Rest einer angebrochenen Packung setzen (`left`, `fill` in %, `weighed`), siehe [Füllstand und Gewichte](stock.md#füllstand-und-gewichte) (seit 7.15) |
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

<a id="für-alle-bereiche"></a>

## Für alle Orte

Seit 7.23 gibt es die Schnittstelle auch für Lebensmittel und Haushalt. Wer nichts angibt, bekommt genau das Bisherige.

- **`larder.get_barcodes`** (seit 7.31, in `features`): `{count, barcodes: [{ean, brand, name, pack_grams, aromas: [], in_stock, packs, list}]}` – auch Produkte, die gerade nicht da sind. `list` ist `own` oder `imported`.
- **`scope`** bei `larder.get_stock` und `larder.get_history`: `leisure` (Standard, *Genuss / Hobby*), `food`, `household` oder `all` (alles, auch die Hausapotheke; Gutscheine nie). Die Antworten haben dieselben Felder, dazu `scope` je Produkt bzw. Entnahme und `kind` je Packung. Der Verlauf nennt mit `why` den [Grund](dashboard.md#journal) und bei *Gekocht* mit `note` das Gericht. Nur für Administratoren und Automationen.
- **`empty: true`** bei `larder.get_stock` (seit 7.40, `features` nennt `empty_containers`) liefert zusätzlich die Liste `empty`: die leeren Behälter in den Orten des `scope`, je mit `device_id`, `name`, `area_id`, `area` und `compartment` – mögliche Ziele für `larder.transfer`. Ein Ort für Lebensmittel und Haushalt zählt bei beiden, Behälter ohne Ort kommen nur mit `all`. `product` filtert diese Liste nicht.
- **`larder.take` mit `grams`** nimmt aus jeder Packung mit bekannter Größe und jedem Behälter in Gramm oder ml – das Katzenfutter aus dem Automaten, 18 g Kaffeebohnen. Gibt es ein Produkt in *Genuss / Hobby* und in der Küche, kommt es wie bisher aus *Genuss / Hobby*.
- **Ereignis `larder_inventory_changed`** meldet jede Änderung außerhalb von *Genuss / Hobby*, mit denselben Feldern wie `larder_stock_changed` und `scope`. Es ist aus: **Konfigurieren → Erweitert → Ereignis bei jeder Änderung am Vorrat**. Für *einen* Behälter oder Packung ist der [Geräte-Auslöser](reference.md#geräte-auslöser) einfacher.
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

## Wochenplan und Kalender

**📅 Wochenplan als To-do-Liste:** `todo.larder_meal_plan` zeigt die geplanten Mahlzeiten ab heute (fällig: ihr Tag). **Abhaken = gekocht** – die Zutaten werden entnommen; Umbenennen, Verschieben auf einen anderen Tag und Löschen gehen auch, ein neuer Eintrag ist eine Notiz (*Mittag: Reste*). Damit steht der Plan in der Home-Assistant-App, in Widgets und bei Assist.

**🗓 Eigener Kalender:** `calendar.larder` zeigt MHD, Auftauen und den Wochenplan – ohne Einrichtung, live aus Larder. Er ist da, solange unter *Hinweise & Benachrichtigungen* kein Kalender gewählt ist; der Schalter **Eigener Larder-Kalender** dort schaltet ihn dauerhaft an oder aus. Ein gewählter Kalender bekommt seine Termine weiter wie bisher ([MHD im Kalender](notifications.md#mhd-im-kalender)).

## Für Erweiterungen

🍷 `larder.get_stock` liefert den Vorrat der Orte *Genuss / Hobby* (z. B. für einen Shisha-Mix-Planer): pro Produkt und Marke die Packungen, Gramm (ml bei Flüssigem: Packungen × Größe pro Stück, Behälter ihre Menge) und unter `areas` die Menge je Ort mit Name des Orts, Fächern und Geräte-IDs. Optional `product` (unscharf wie die Suche) und `area_id`. Nur für Administratoren – Automationen und andere Integrationen (ohne Person) dürfen; gebucht wird nichts. Andere Orte kommen nur mit `scope` vor, siehe [Für alle Orte](#für-alle-bereiche).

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
- **`larder.transfer`** (seit 7.39.1, `features` nennt `transfer`) bucht eine Teilmenge in einen Behälter um: `source` und `target` sind Geräte-IDs, `amount` ist die Menge in der Einheit der Quelle (g oder ml), dazu wahlweise `note` und `user_id`. Das Ziel ist leer oder enthält dasselbe Produkt in derselben Einheit. Sonst, oder wenn zu wenig da ist, schlägt die Aktion fehl und nichts ändert sich (`portion_source`, `portion_target`, `not_enough`, `weights_need_net`). Antwort: `product`, `amount`, `unit`, `source` (`device_id`, `left`, `emptied`), `target` (`device_id`, `amount`, `new`), `undo_id` und `undo_action`. Es zählt nicht als Verbrauch: In `larder.get_history` steht nichts davon, und `larder_stock_changed` meldet beide Seiten mit `reason: moved` und derselben `undo_id`.
- **`larder.undo`** nimmt die Buchung mit ihrer `undo_id` zurück, solange sich an der Packung seitdem nichts geändert hat (bis zu 30 Tage).
- **`larder.get_history`** liefert die Entnahmen aus *Genuss / Hobby*, das Neueste zuerst, bis zu zwei Jahre zurück (der erste Start mit 7.16 übernimmt die letzten 30 Tage aus dem Journal): `ts`, `product`, `brand`, `outcome`, `packs`, `grams`, `note`, `area`, `undo_id`. Ohne `product` alle; mit `since` ab einem Tag. Zurückgenommene Buchungen fehlen.
- **Seit 7.19** führt Larder das Log für alle Orte (zwei Jahre, höchstens 20 000 Einträge) – die Grundlage für Prognose und Ausgaben. Ohne `scope` antwortet `larder.get_history` weiterhin nur mit *Genuss / Hobby*.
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
