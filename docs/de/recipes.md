# Rezepte und Kochen

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/recipes.md)

Dein Rezeptbuch, der Kochmodus und Ideen aus dem, was da ist. Rezeptbuch, Vorratscheck und Kochmodus gehen ohne KI.

<!-- toc -->
- **[Rezepte](#rezepte)**
- **[Rezeptbuch](#rezeptbuch)**
- **[Kochmodus](#kochmodus)**
- **[Gekocht, Küchengeräte und Mengen](#gekocht-küchengeräte-und-mengen)**
- **[Kerntemperatur, Backform und eigene Fassungen](#kerntemperatur-backform-und-eigene-fassungen)**
- **[Rezeptideen](#rezeptideen)**
- **[Fotos, Sterne und Ordnung](#fotos-sterne-und-ordnung)**
- **[Suchen, Text, teilen und drucken](#suchen-text-teilen-und-drucken)**
- **[Mealie und Rezepte aus anderen Apps](#mealie-und-rezepte-aus-anderen-apps)**
- **[Küchen-Ansicht](#küchen-ansicht)**
<!-- /toc -->

## Rezepte

Alle Rezeptfunktionen nutzen die Home-Assistant-Integration **AI Task** (dieselbe wie für die [KI-Schätzung](best-before.md#ki-optional)); der Schätzmodus spielt keine Rolle. Je nach Anbieter kann jede Anfrage einen kleinen Betrag kosten, und ohne Knopfdruck oder Automation wird nichts gesendet.

## Rezeptbuch

Die Seite **Rezepte** ist dein eigenes Rezeptbuch (liegt in Home Assistant unter `.storage/larder.recipes`). Alle dürfen es lesen, Administratoren legen Rezepte an (**＋**), ändern und löschen sie. Sortierung nach neueste oder Name; Antippen zeigt Zutaten und Schritte.

**Rezept aus Foto oder Datei** (**＋ Rezept → 📷 Foto / PDF**, Administratoren; mit der Wahl **📷 Foto** oder **📄 PDF**): Fotografiere ein Rezept aus einem Kochbuch oder von einer Karte, wähle bis zu vier Fotos (z. B. zwei Seiten) oder ein PDF. Die KI liest das Rezept, übersetzt es bei Bedarf in deine Sprache und öffnet es zum **Prüfen**; gespeichert wird erst, wenn du auf *Speichern* tippst. Dafür muss die gewählte KI-Aufgabe Anhänge unterstützen (z. B. Anthropic, OpenAI, Google). Fotos werden vor dem Hochladen verkleinert, liegen nur während des Lesens kurz im Medienordner von Home Assistant (`media/larder/recipe_photos`) und werden danach gelöscht. Gesendet wird nur das Foto bzw. die Datei, an den KI-Dienst, den du gewählt hast.

**Kochen mit dem Vorrat**:

- **🍳 Gekocht** an einem Rezept aus dem Buch zeigt, was Larder aus dem Vorrat nimmt – je Zutat den Behälter oder die Packung mit dem frühesten MHD (Salz, Pfeffer, Wasser und Öl gelten als immer da). Auswahl ändern oder *nicht aus dem Vorrat* wählen, dann **Aus dem Vorrat nehmen**: eine Packung weniger, eine Portion eines Behälters mit mehreren, sonst wird der Behälter als gegessen geleert. *Gekocht* im Wochenplan macht dasselbe.
- Danach bietet **🥡 Reste einlagern?** die leeren Behälter an; ein Tipp öffnet den Füll-Dialog mit dem Gericht als Inhalt und geschätztem MHD. Das geht auch ohne Rezept – **🥡 Reste einlagern** auf der Startseite und unter **Mehr**, wahlweise in einen Behälter, einen Beutel oder eine Box ohne Etikett.
- **✅ Passt zum Vorrat** (seit 7.54 ein Knopf über dem Rezeptbuch, auch als Sortierung in der Zeile **⚙**) stellt die Rezepte nach vorne, deren Zutaten da sind – ganz ohne KI – mit *✓ 3/4 da · 1 läuft bald ab · fehlt: Sahne*.
  Seit 7.62 steht darunter, **was da ist** (*Da: Eier, Milch*), und was davon nur noch mit abgelaufenem MHD da ist. Rezepte, von denen nichts im Vorrat ist oder für die ein Gerät fehlt, sind unter **Andere Rezepte** zugeklappt. Gekochte Eier zählen nicht als Eier für einen Kuchen.
- **⏱ Nach Zeit filtern** (seit 7.62): Der Knopf **bis 30 Min.** steht neben *Passt zum Vorrat*, andere Zeiten (15 bis 90 Minuten) in der Zeile **⚙** bei *Alle Geräte & Formen*. Es zählt die Gesamtzeit; Rezepte ohne Zeit werden genannt, aber nicht gezeigt.

**Portionen und Kosten**: Hat ein Rezept **Portionen** (beim Bearbeiten eintragen; Foto- und Link-Rezepte bringen sie mit), zeigt es **👥 − 4 Personen ＋**. Die Zutaten werden umgerechnet (500 g Hack für 4 → 250 g für 2), *Gekocht* prüft die umgerechneten Mengen (*⚠ nur 500 g da (1000 g gebraucht)*) und nimmt entsprechend viele Packungen (1000 g bei 500-g-Packungen = 2). Dazu steht **💶 ca. 1,40 € pro Portion · 5,60 € gesamt** aus den Preisen im Vorrat: anteilig, wenn Menge und [Inhalt je Stück](stock.md#gruppen-inhalt-und-grundpreis) bekannt sind, sonst stückweise oder eine Packung; *n ohne Preis* zählt, was keinen Preis hat.

**Rezepte zusammensetzen, prüfen, Nährwerte**:

- **Rezept im Rezept:** Nennt eine Zutatenzeile ein anderes Rezept aus dem Buch (*Pizzateig*, *2 Pizzateig*), gelten dessen Zutaten – für Vorratsprüfung, Fehlliste, *Gekocht*, Kosten und die Einkaufsliste der Woche, umgerechnet mit Anzahl und Portionen. Im Rezept stehen sie unter **📖 Pizzateig**.
- **Zutaten zur Wahl (seit 7.59):** Schreib die Möglichkeiten in eine Zeile, *100 g Schinken | Käse | Salami*. Die Menge gilt für alle, oder jede hat ihre eigene (*1 Dose Thunfisch | 150 g Pilze*). *Eine von: Schinken, Käse, Salami* geht auch. Im Rezept, beim Einplanen und bei *Gekocht* wählst du mit einem Tipp; ohne Wahl nimmt Larder, was da ist (✓). Vorratsprüfung, Kosten, Kochmodus und Einkaufsliste richten sich danach. Das Rezept selbst bleibt, wie es ist, auch beim Teilen und Drucken.
- **🔍 Nur prüfen:** Im *Gekocht*-Dialog markieren Administratoren eine Zutat als *nur prüfen* (Öl, Gewürze): Sie zählt für *Passt zum Vorrat* und die Fehlliste, wird aber nicht ausgebucht. Die Markierung bleibt beim Bearbeiten des Rezepts.
- **🍎 Nährwerte pro Portion:** Haben die Zutaten im Vorrat Nährwerte (Open Food Facts), zeigt das Rezept Energie, Eiweiß, Fett und Kohlenhydrate pro Portion – gerechnet aus Menge (g/ml) oder Stückzahl × Inhalt je Stück; *(unvollständig)*, wenn Zutaten ohne Nährwerte oder Menge dabei sind.

**Ernährung**: Rezepte bekommen beim Bearbeiten Häkchen für **🌱 vegan, 🥕 vegetarisch, 🌾 glutenfrei, 🥛 laktosefrei, ✡️ koscher, ☪️ halal**; über dem Rezeptbuch filtern Chips danach (vegan zählt auch als vegetarisch und laktosefrei). Mit **Ernährung im Haushalt** in den [Einstellungen](reference.md#einstellungen) halten sich Rezeptideen und Wochenvorschlag der KI daran; Rezepte aus dem Buch werden dann nur vorgeschlagen, wenn sie passend markiert sind.

**Rezept aus einem Link** (🔗, Administratoren): Füge die Adresse einer Rezeptseite ein. Die meisten Rezeptseiten enthalten das Rezept maschinenlesbar (schema.org *Recipe*); Larder liest daraus Titel, Portionen, Gesamt- und Arbeitszeit (seit 7.50), Zutaten und Schritte – ganz ohne KI – und öffnet es zum Prüfen, der Link zur Quelle bleibt erhalten. Zutaten, die du im Vorrat hast, bekommen ein ✓. Larder liest auch Rezeptdaten als *Microdata* und fehlerhaft geschriebene Rezeptdaten. Hat eine Seite gar keine Rezeptdaten und ist eine [KI-Aufgabe](best-before.md#ki-optional) eingerichtet, liest die KI das Rezept aus dem sichtbaren Text der Seite (*Von der KI gelesen – bitte prüfen*); ohne KI wird nichts erraten. Manche Seiten lassen keine automatischen Besucher herein (Schutz vor Bots) – das sagt Larder dann so; nimm in dem Fall 📷 mit einem Screenshot.

**🌐 Nach … übersetzen** (Administratoren, seit 7.20, mit *AI Task*): Ein Rezept in einer anderen Sprache übersetzt die KI in die **Systemsprache** von Home Assistant – im geöffneten Rezept oder schon im Prüf-Dialog nach dem Import. Ist das Rezept klar in dieser Sprache, fehlt der Knopf. Mengen, Temperaturen und Einheiten wie *cup* oder *°F* bleiben stehen; stimmen die Zahlen einer Zeile danach nicht, behält Larder die Originalzeile und sagt es. Foto, Sterne, Notizen, Tags und Verlauf bleiben. **Original ansehen** zeigt den alten Text, **↩ Original wiederherstellen** holt ihn zurück. Rezepte vom Foto kamen schon bisher in der Systemsprache an.

## Kochmodus

Seit 7.1 kochst du ein Rezept aus dem Buch Schritt für Schritt: **👩‍🍳 Kochen starten** am Rezept (mit den gewählten Personen).

- **Groß und wach:** ein Schritt auf einmal in großer Schrift, **‹ Zurück** / **Weiter ›** (oder die Pfeiltasten), der Bildschirm bleibt an, solange der Kochmodus offen ist. Die Zutaten für deine Portionen klappen darunter auf.
- **Timer aus den Schritten:** *Nudeln 10 Minuten kochen* bekommt **⏱ 10 Minuten**, *12 Stunden smoken* **⏱ 12 Stunden** (bis 24 Stunden, seit 7.49); **＋ Timer** stellt einen eigenen ein (*4 Minuten · Soße*). Mehrere laufen gleichzeitig, mit Namen und Restzeit oben. Ist einer fertig, klingelt und vibriert das Gerät; der Blueprint **Kochtimer** sagt es auf einem Lautsprecher an oder schickt einen Push (unter **Mehr → 🔔 Benachrichtigungen → Weitere Blueprints**). Startet Home Assistant neu, laufen Kochmodus und Timer weiter; ist einer inzwischen abgelaufen, meldet Larder ihn gleich nach dem Start (seit 7.49).
- **Bereitstellen** (seit 7.49): Beim ersten Schritt steht, was du brauchst: Geräte, Töpfe und Formen, ein Kerntemperatur-Thermometer.
- **🔥 Vorheizen** (seit 7.17): Nennt ein Schritt Gerät und Temperatur (*Backofen auf 180 °C Umluft vorheizen*), zeigt er **🔥 180 °C vorheizen · Umluft**. Dafür wählt ein Administrator unter **Rezepte → 🔌 Küchengeräte → 🔥 Vorheizen aus dem Kochmodus** je Gerät ein Skript; es bekommt `temperature` (°C), `mode` (`fan`, `top_bottom`, `grill` oder leer), `equipment`, `recipe` und `step`. Es geht bis 300 °C, beim Grill bis 350 °C, beim Pizzaofen bis 500 °C (seit 7.49). Ohne Skript kein Knopf, und nur dein Tipp startet es. Beispiel unter der Liste.
- **Nach dem Kochen** (seit 7.17): Der Blueprint **Larder – after cooking** erinnert einige Zeit nach *Gekocht*, z. B. an die Spülmaschine, oder startet eine eigene Aktion.
- **Überall derselbe Stand:** Kochmodus und Timer laufen in Home Assistant, nicht im Browser. Handy, Küchentablet und Sprachassistent zeigen und bewegen denselben Schritt; **Später weiter** lässt ihn weiterlaufen (*👩‍🍳 Weiter kochen* auf der Startseite), **⏹ Kochen beenden** stoppt ihn mit den Timern.
- **Mehrere Gerichte gleichzeitig** (seit 7.50, bis sechs): **＋ Gericht** oben im Kochmodus oder **Kochen starten** bei einem zweiten Rezept und dann **＋ Dazu kochen**. Oben wechselst du zwischen Braten, Knödeln und Rotkohl; alle Timer stehen mit dem Namen ihres Gerichts zusammen. Jedes Gericht hat eigene Portionen und ein eigenes **✓ Gekocht**; **Gericht beenden** lässt die anderen weiterlaufen. *Neu anfangen* ersetzt, was gerade läuft.
- **Abhaken** (seit 7.50): Zutaten und **📋 Alle Schritte** haben Kästchen, auf allen Geräten gleich. Ein Tipp auf einen Schritt springt dorthin. Mit dem Ende des Gerichts sind die Haken weg.
- **Per Sprache** (mit dem Blueprint [Larder per Sprache](voice.md#larder-per-sprache)): *Nächster Schritt*, *Einen Schritt zurück*, *Lies den Schritt noch mal vor*, *Wie viel Mehl brauche ich?* (die Menge für deine Portionen), *Kochtimer 10 Minuten für Nudeln*, *Wie lange laufen die Kochtimer?*. Bei mehreren Gerichten sagt die Antwort dazu, welches gemeint ist; *Nächster Schritt beim Rotkohl* wählt eins aus (seit 7.50, dafür den Blueprint neu importieren). Home Assistants eigene Timer („Timer 10 Minuten“) bleiben davon unberührt.
- **✓ Gekocht** am letzten Schritt öffnet den gewohnten *Gekocht*-Dialog.
  Läuft noch ein Timer dieses Gerichts, fragt Larder vorher nach (seit 7.62).
- **Personen aus dem Wochenplan** (seit 7.62): Ist das Gericht heute für sechs geplant, startet der Kochmodus mit sechs, und *Gekocht* rechnet damit. Was du am Rezept einstellst, geht vor.
- **Restzeit auf jeder Seite** (seit 7.62): *👩‍🍳 Weiter kochen: Lasagne · ⏱ 12:30* zeigt den Timer, der als Nächstes abläuft.

```yaml
# Beispiel – die Aktion hängt von der Integration deines Backofens ab
script:
  backofen_vorheizen:
    sequence:
      - action: climate.set_temperature
        target:
          entity_id: climate.backofen
        data:
          temperature: "{{ temperature }}"
      - action: notify.notify
        data:
          message: "🔥 {{ recipe }}: Backofen heizt auf {{ temperature }} °C"
```

Blueprint **Larder – cooking timer**:

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fcooking_timer.yaml)

Blueprint **Larder – after cooking**:

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fafter_cooking.yaml)

**Ersatz aus dem Vorrat** (seit 7.1): Fehlt im *Gekocht*-Dialog eine Zutat, bietet Larder an, was stattdessen da ist – zuerst das, was bald abläuft: *Fehlt – stattdessen da: Crème fraîche*. Grundlage ist eine eigene Tabelle (Sahne ↔ Crème fraîche, Schmand, saure Sahne · Butter ↔ Margarine · frische ↔ Trockenhefe mit *1 Würfel = 2 Päckchen* · Zwiebel ↔ Schalotte · Parmesan ↔ Grana Padano · Brühen · Nudeln, Reis …), ohne KI. Gebucht wird nur, was du auswählst.

**Einheiten** (seit 7.1): Rezepte mit Cups, Unzen, Pfund, Sticks oder °F (oft aus englischen Rezept-Links) zeigt Larder in g, ml und °C – Mehl, Zucker, Butter und Co. mit ihrem Gewicht pro Cup, Flüssigkeiten in ml; das Original steht in Klammern daneben (*125 g Mehl (1 cup flour)*, *175 °C (350 °F)*). Beim Umrechnen der Personen wird gerundet wie beim Kochen: 1,33 Eier → 1 Ei, 237 ml → 250 ml, Löffel auf halbe.

## Gekocht, Küchengeräte und Mengen

Seit 7.8:

- **Wie oft gekocht:** Das Rezept zeigt *🍳 7× gekocht · zuletzt vor 3 Wochen*, geöffnet die Liste **Gekocht** mit Datum, wer und Portionen. Es zählt jedes *🍳 Gekocht* im Rezeptbuch (auch ohne genommene Zutaten), *✓ Gekocht* im Wochenplan, *Wir haben gekocht* per Sprache und die Aktion `larder.cooked`. Danach fragt der Reste-Dialog **Wie war's?** – Sterne, ♥ und **📷 Foto vom Teller** (jeder im Haushalt); die Teller-Fotos stehen in der Liste. Sortierung **Am häufigsten gekocht** und **Lange nicht gekocht**.
- **💶 Was es wirklich gekostet hat** (seit 7.19): Nach *Gekocht* steht in der Liste **Gekocht**, was die gebuchten Mengen gekostet haben, gesamt und pro Portion, und oben der Schnitt aller Male. *Mindestens …* heißt: Eine Zutat hatte keinen Preis oder wurde nicht gebucht. *ca.* heißt: Ein Preis ist nur ein Durchschnitt aus Open Prices.
- **📝 Notizen** (seit 7.18, jeder im Haushalt): eine Notiz am Rezept (*mit Reis statt Nudeln*), immer oben im geöffneten Rezept, und eine zu jedem Kochen (*nächstes Mal weniger Salz*) – gefragt bei **Wie war's?**, später änderbar in der Liste **Gekocht**. Der Kochmodus zeigt beim ersten Schritt die Notiz zum Rezept und die letzte vom Kochen; die Rezeptsuche findet beide.
- **🔌 Küchengeräte** (Administratoren, über dem Rezeptbuch): Haken an das, was ihr habt, drinnen (Backofen, Heißluftfritteuse, Thermomix, Dampfgarer, Waffeleisen …) und draußen (Grill, Smoker, Pizzaofen, Feuerschale), dazu eigene Geräte. Auch unter **Mehr → 🔌 Küchengeräte**. Was ein Rezept braucht, erkennt Larder aus den Schritten (*Im Backofen bei 180 °C* → Backofen); im Bearbeiten-Dialog lässt es sich ändern. Fehlt etwas, steht *⚠ Fehlt: Thermomix* am Rezept, und es fällt aus **Woche füllen** und den Ideen aus dem Rezeptbuch; die KI bekommt die Liste. Solange nichts angehakt ist, fällt nichts weg. Kommen mit einem Update neue Geräte dazu, fragt Larder einmal danach; bis dahin gelten sie nicht als fehlend.
- **🍳 Töpfe, Pfannen & Formen** (seit 7.49, im selben Dialog): Dutch Oven, Bräter, Wok, Grillpfanne, Gusseisenpfanne, Auflaufform, Springform, Pizzastein, Tajine und eigene. Sie sind nur ein Hinweis: Das Rezept bleibt im Wochenplan und in den Ideen, auch wenn etwas fehlt.
- **Nach Gerät filtern** (seit 7.49): Die Auswahl **Alle Geräte & Formen** über dem Rezeptbuch zeigt nur Rezepte für den Smoker, den Wok …
- **⏲ Arbeitszeit** (seit 7.50): Neben der Gesamtzeit hat ein Rezept ein Feld *davon Arbeitszeit*. Das Rezept zeigt *13 Std. · 45 Min. Arbeit*, und die Sortierung **Wenig Arbeit** stellt nach vorne, was wenig Arbeit macht. Larder übernimmt beides aus Links, Fotos und den Dateien anderer Apps, wenn es dort steht.
- **Zutaten im Schritt:** Der Kochmodus zeigt unter jedem Schritt die Zutaten, die er nennt, mit der umgerechneten Menge (*Mehl und Eier verrühren* → *200 g Mehl*, *2 Eier*).
- **Mengen: ½ oder 0,5:** Stück, Löffel und Tassen als *½*, *¼*, *1½*, Gramm und Milliliter als Dezimalzahl – auch nach dem Umrechnen und im Kochmodus. Der Knopf **Mengen: ½ oder 0,5** in der Zeile **⚙** über dem Rezeptbuch schaltet um (merkt sich das Gerät).
- **Woche füllen und Ideen** nehmen Favoriten und gut bewertete Rezepte zuerst, Rezepte, die lange nicht gekocht wurden, bekommen einen Bonus, mit 1–2 Sternen bewertete kommen zuletzt. Neue Regel pro Wochentag: **♥ Favorit** (♥ oder ab 4 Sternen).

**🛒 Was fehlt?** (seit 7.53, im geöffneten Rezept) zeigt die Zutaten, die nicht im Vorrat sind, und setzt die angehakten auf die Einkaufsliste. Hat etwas im Vorrat das Zeug zum Ersatz, steht es daneben und ist nicht vorgehakt.

## Kerntemperatur, Backform und eigene Fassungen

Seit 7.51:

- **🌡 Kerntemperatur im Kochmodus:** Geht es um Fleisch, Geflügel oder Fisch, zeigt der Schritt, was das Rezept nennt, und darunter die sicheren Werte mit Quelle. Liegt das Rezept darunter, warnt Larder. Seit 7.62 lässt sich das Thermometer bei jedem Gericht verbinden, auch bei Brot oder Auflauf.
- **Thermometer verbinden:** Wähle je Gericht einen Temperatur-Sensor aus Home Assistant und ein Ziel. Oben steht dann *62 °C → 68 °C · noch 6 °C*; ist das Ziel erreicht, klingelt es, und der Blueprint **Kochtimer** sagt es an. Meldet sich der Sensor länger als fünf Minuten nicht, sagt Larder das auch. Larder liest den Sensor nur und schaltet nie ein Gerät.
- **🍰 Backform umrechnen** (im Rezept unter **⋯ Mehr**): von der Form im Rezept auf deine, rund, eckig, Kasten oder Blech. Gerechnet wird nach der Fläche; kennst du beide Höhen, nach dem Volumen. Die Größe im Rezept (*Springform (26 cm)*, *9 x 13 inch pan*) erkennt Larder selbst. Zutaten, *Gekocht*, Kochmodus und Druck folgen. Die Backzeit rechnet Larder nicht um, sie ändert sich aber: Mach die Stäbchenprobe. Der Wochenplan rechnet weiter nach Personen.
- **↔ Eigener Ersatz** (Administratoren; seit 7.55 auch unter **Mehr → ↔ Eigener Ersatz**): *Statt Sahne nehmen wir Hafersahne, gleiche Menge*, für alle Rezepte oder nur für eines. Er kommt vor der eingebauten Tabelle und erscheint bei *Gekocht*, bei fehlenden Zutaten im Wochenplan, bei *Passt zum Vorrat* und im Kochmodus. Gebucht wird weiter nur, was du auswählst.
- **Vorschläge für fehlende Zutaten** (seit 7.62): Fehlt ein Ei, steht bei *Gekocht*, *Was fehlt?* und im Kochmodus *Stattdessen: Apfelmus (zum Backen: 60 g je Ei)*. Das gibt es für Ei, Buttermilch, Backpulver, Sahne, Schmand, Butter, Milch, Stärke, Paniermehl und Weißwein. Es sind übliche Küchenregeln; bei Allergien bitte selbst prüfen. In **↔ Eigener Ersatz** übernimmt ein Tipp den Vorschlag.
- **⧉ Kopieren** (Administratoren): eine Kopie zum Verändern, mit Text, Notiz und Foto. Sterne und Verlauf bleiben beim Original.
- **🕘 Frühere Fassungen:** Larder behält die letzten fünf Fassungen eines Rezepts, mit Datum und Name. **↩ Zurückholen** tauscht den Text zurück; die jetzige Fassung bleibt dabei erhalten.

| | Sicherer Wert | Quelle |
|---|---|---|
| Geflügel | 74 °C | USDA |
| Hackfleisch, Bratwurst | 71 °C | USDA |
| Rind, Kalb, Schwein, Lamm am Stück | 63 °C und 3 Minuten ruhen | USDA |
| | oder 70 °C, 2 Minuten halten | BfR |
| Wild, Kaninchen | 71 °C | USDA |
| Fisch | 63 °C | USDA |
| Reste aufwärmen | 74 °C | USDA |

Die Werte sind Richtwerte und keine Garantie. Das BfR empfiehlt für alle Sorten 70 °C, zwei Minuten lang, überall im Inneren. Miss an der dicksten Stelle, nicht am Knochen. Für Kinder, Schwangere, Ältere und Kranke besser ganz durchgaren. Quellen: [USDA FSIS](https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/safe-temperature-chart), [BfR](https://www.bfr.bund.de/cm/350/verbrauchertipps-schutz-vor-lebensmittelbedingten-infektionen-mit-campylobacter.pdf).

## Rezeptideen

Die KI schlägt Gerichte vor, die aufbrauchen, was bald abläuft.

**Im Dashboard** (Administratoren, mit [*KI für alle im Haushalt*](best-before.md#wer-die-ki-nutzen-darf) alle): auf der Seite **Rezepte** auf **✨ Aus Resten** tippen. Darüber wählst du den Zeitraum (die Vorgabe kommt aus **Konfigurieren** → *Zeitraum für Rezeptideen*, ab Werk 3 Tage; eine feste Zahl von Tagen; oder **Alle Behälter**, dann zählen auch Behälter ohne MHD) und optional die Zahl der Personen. Du bekommst bis zu drei Rezepte mit den verwendeten Behältern, zusätzlichen Zutaten (nur gängige Vorräte), Dauer und kurzen Schritten und kannst gelungene ins [Rezeptbuch](#rezeptbuch) **speichern**. Abgelaufene Behälter und Behälter ohne Inhalt werden nie verwendet.

**In Automationen:** Der Service `larder.suggest_recipes` liefert dasselbe.

```yaml
action: larder.suggest_recipes
data:
  days: 3        # Behälter, die innerhalb von 3 Tagen ablaufen (weglassen = Zeitraum aus den Einstellungen)
  # all_containers: true   # kein Zeitraum: alle befüllten Behälter
  # containers: [device_id, …]   # genau diese Behälter
  servings: 2    # optional, Standard 2 Personen
  max_recipes: 3 # 1 bis 5
response_variable: ideas
# ideas.recipes (title, minutes, uses, extra_ingredients, steps), ideas.summary (Text),
# ideas.ingredients (die verwendeten Behälter), ideas.count
```

**In der täglichen Benachrichtigung:** Das [Blueprint](notifications.md#tägliche-zusammenfassung) hat den Schalter **Add recipe ideas** („Rezeptideen anhängen“). Die Rezepte werden an die Nachricht angehängt; fällt die KI aus, kommt die normale Nachricht trotzdem. Importiere das Blueprint neu, um den Schalter zu bekommen.

An den gewählten KI-Dienst gehen nur Inhalt, Menge mit Einheit, Resttage und Lagerort (Name des Orts), nie Behälternamen, IDs oder anderes. Die Vorschläge sind Ideen eines Sprachmodells, keine getesteten Rezepte: Prüfe, ob das Essen noch bedenkenlos genießbar ist, besonders bei Aufgetautem oder Älterem.

**Aus gewählten Behältern:** Behälter auswählen und **✨ Rezeptideen** drücken, siehe [Mehrere Behälter auswählen](dashboard.md#mehrere-dosen-auswählen). In Automationen dient dazu `containers` mit den Geräte-IDs.

## Fotos, Sterne und Ordnung

Seit 7.7 hat das Rezeptbuch mehr Ordnung:

- **📷 Foto am Rezept** (Administratoren, unter *Bearbeiten*): Ein eigenes Foto wird im Browser verkleinert und in Home Assistant gespeichert (`larder_recipe_photos`) – es geht nicht ins Internet. Ein Rezept aus einem Link bringt das Bild der Rezeptseite mit (nur die Adresse; dein Browser lädt es von dort, ohne zu verraten, von wo). Beim Foto-Import wird das erste Foto zum Rezeptfoto. Das Foto steht im Rezeptbuch, im Kochmodus und in der Küchen-Ansicht; *Foto entfernen* nimmt beides weg. Der Schalter *Produktbilder* betrifft Rezeptfotos nicht.
- **⭐ Bewertung und ♥ Favorit:** Im geöffneten Rezept vergibt jeder im Haushalt 1–5 Sterne (noch einmal auf denselben Stern nimmt sie zurück) und ♥. Die Sortierung **Beste zuerst** zeigt Favoriten, dann die meisten Sterne.
- **📚 Kochbücher:** Chips über dem Rezeptbuch – *Alle*, *♥ Favoriten* und deine Kochbücher. **＋ Kochbuch** (Administratoren) legt eines an: **Selbst auswählen** (Häkchen an Rezepten) oder **Nach Filter**, das sich selbst füllt (Tags, eine Zutat, mindestens n Sterne, nur Favoriten, Ernährung). *✎ Kochbuch bearbeiten* erscheint, wenn eines gewählt ist. Gelöschte Rezepte verschwinden aus den Kochbüchern; die Rezepte selbst bleiben beim Löschen eines Kochbuchs.
- **🏷 Tags verwalten** (Administratoren): alle Tags mit Anzahl; **Umbenennen** (ein vorhandener Name führt beide zusammen, z. B. *Nudeln* → *Pasta*), **Löschen** und **Tag mehreren Rezepten geben**. Kochbücher mit dem Tag im Filter ziehen mit.
- **Abschnitte bei den Zutaten:** Eine kurze Zeile mit Doppelpunkt ohne Zahl (*Für den Teig:*, *Belag:*) ist eine Überschrift – fett im Rezept, nicht im Vorrats-Check, nicht auf der Einkaufsliste, nicht in Kosten und Nährwerten; beim Umrechnen der Portionen bleibt sie an ihrem Platz. Link- und Foto-Import übernehmen solche Abschnitte.

## Suchen, Text, teilen und drucken

Seit 7.9:

- **🔍 Rezepte suchen:** Das Feld über dem Rezeptbuch filtert nach Titel, Zutaten, Tags und Zubereitung – es verzeiht Tippfehler und Endungen (*Lasange* findet *Lasagne*, *Kartoffel* findet *Kartoffeln*) und wirkt zusammen mit Kochbuch, Ernährung und Sortierung. Die 🔍-Suche oben findet Rezepte auch (unter **📖 Rezepte**); ein Tipp öffnet das Rezept.
- **📋 Rezept aus Text** (Administratoren): Text aus WhatsApp, einer Mail oder einer Webseite einfügen → **Aufteilen**. Larder erkennt den Titel (erste Zeile), *Zutaten* / *Zubereitung*, Aufzählungen, nummerierte Schritte, *Für 4 Personen* und *30 Min.*, auch ohne Überschriften; Abschnitte wie *Für den Teig:* bleiben. Danach öffnet sich das Rezept zum Prüfen. Mit eingerichteter KI räumt **✨ Mit KI aufräumen** unordentlichen Text auf. Seit 7.58 geht auch alles in einer Zeile: *Pfannkuchen: 250 g Mehl, 3 Eier, 500 ml Milch. Verrühren und ausbacken.*
- **📤 Teilen:** im geöffneten Rezept, so wie es gerade umgerechnet ist.
  - **🔳 QR-Code und Link** (seit 7.52): Das ganze Rezept steckt im Code und im Link: Titel, Zutaten, Schritte, Personen, Zeiten und Quelle. Wer ihn mit der Handykamera scannt, sieht das Rezept auf einer einfachen Seite, auch ohne Larder. Es wird nichts hochgeladen; der Teil des Links hinter `#` bleibt im Browser. Foto, Notizen, Sterne und Verlauf sind nicht dabei. Sehr lange Rezepte gibt es nur als Link.
  - **📋 Text:** über das Teilen-Menü oder zum Kopieren.
- **Ein geteiltes Rezept übernehmen** (Administratoren): den QR-Code mit **📷** oben in Larder scannen, oder den Link unter **🔗 Link** oder **📋 Text** einfügen. Es öffnet sich der übliche Dialog zum Prüfen; gespeichert wird erst mit **Speichern**.
- **🖨 Drucken:** im geöffneten Rezept eine saubere Druckseite (Foto, Zutaten in der gewählten Personenzahl, Schritte) – dort **Drucken** oder **Als PDF sichern**; optional ein **QR-Code**, der das Rezept in Larder öffnet, und ein großer (62 mm) mit dem ganzen Rezept für alle. Ist ein Kochbuch gewählt, druckt **🖨 „Name“ drucken** das ganze Kochbuch, ein Rezept pro Seite.

## Mealie und Rezepte aus anderen Apps

Seit 7.10. Larder spricht nie selbst mit Mealie, sondern nur über die offizielle [Mealie-Integration](https://www.home-assistant.io/integrations/mealie/) von Home Assistant. Ohne sie bleibt alles hier unsichtbar.

- **🥘 Mealie** im Rezeptbuch (Administratoren): sucht in Mealie (leer = alle) und zeigt bei jedem Treffer den Vorratscheck: *✓ 3/5 da*, *⚠ fehlt: Sahne*, *⏳ bald weg: Reis*. **Übernehmen** legt das Rezept mit Zutaten, Schritten, Personen, Zeit, Tags und Link zur Originalseite ins Rezeptbuch (Quelle *Mealie*). Ein zweites Mal öffnet es das schon übernommene Rezept.
- **🥘 Ideen aus Mealie** (für alle, auf der Rezeptseite): **Ideen laden** zeigt Mealie-Rezepte, die verbrauchen, was bald abläuft – das, was am meisten rettet, zuerst, ohne KI. Per Sprache: *Was kann ich aus Mealie kochen?* In der [täglichen Zusammenfassung](notifications.md#tägliche-zusammenfassung) schaltet *Add recipe ideas from Mealie* die Ideen dazu (Aktion `larder.mealie_ideas`).
- **Mealie-Essensplan im Wochenplan** (Einstellung unter *Rezepte & Wochenplan*, aus als Standard): Der Mealie-Essensplan der nächsten zwei Wochen erscheint im [Wochenplan](meal-plan.md#wochenplan) mit dem Zeichen *Mealie*, mit fehlenden Zutaten, Auftau-Erinnerung und **✓ Gekocht** wie jedes Gericht. Was du in Larder planst, kommt auch in den Mealie-Essensplan (ein Rezept aus Mealie als Rezept, alles andere als Notiz). Löschst du einen Eintrag in Larder, wird er auch in Mealie gelöscht und kommt nicht wieder. Ein in Mealie gelöschter Eintrag verschwindet aus Larder, solange er nicht gekocht ist.
- **📚 Rezepte importieren** (**Mehr → Übernehmen**, Administratoren): Export-Dateien aus **Paprika** (`.paprikarecipes`), **Mealie** und **Tandoor** (Export-`.zip` oder `.json`) und **Cooklang** (`.cook`, auch mehrere in einem `.zip`). Die Vorschau zeigt, wie viele Rezepte drin sind und welche es schon gibt (gleicher Titel). **Rezepte, die es schon gibt, überspringen** ist an. Wie der Grocy-Import einmalig: Nichts geht online, nichts wird zusammengelegt, Bilder bleiben draußen. Paprika-Sterne kommen mit.
- **📤 Rezepte exportieren** (seit 7.52, **Mehr → 📦 Export und Import** oder neben *Kochbuch drucken*, Administratoren): alle Rezepte, ein Kochbuch oder ausgewählte als eine Zip-Datei mit Fotos, im offenen Format [schema.org](https://schema.org/Recipe). Mealie und Tandoor lesen sie beim Import als *Nextcloud Cookbook*. Mit **Auch Notizen, Sterne und Verlauf** ist es deine Sicherung: Larder liest unter **📚 Rezepte importieren** alles wieder ein, auch Kochbücher und eigenen Ersatz. Zum Weitergeben besser ohne, denn im Verlauf stehen Namen.

## Küchen-Ansicht

Für ein Tablet an der Wand (seit 7.1): **Mehr → 🖥 Küchen-Ansicht** oder die Adresse des Dashboards mit `?view=kitchen&kiosk=1` (ohne Kopfzeile und Leiste – z. B. im Fully Kiosk Browser). Große Kacheln: **Heute** und **Morgen** aus dem Wochenplan (mit *👩‍🍳 Kochen starten* und was fehlt), **Läuft bald ab**, **Auftauen**, der laufende **Kochmodus** mit seinen Timern und die offenen Einträge der **Einkaufsliste**. Die Ansicht aktualisiert sich selbst (Daten live, Wochenplan alle 5 Minuten, nach Mitternacht der neue Tag). Stellt die Sprachsteuerung gerade eine **Rückfrage** (*Auf die Einkaufsliste?*, *Heinz oder Curry?*), steht sie seit 7.13 ganz oben mit großen Knöpfen – Antippen wirkt wie die gesprochene Antwort, ein Satellit sagt dann das Ergebnis. Die Kachel verschwindet mit der Frage (nach etwa 90 Sekunden).
