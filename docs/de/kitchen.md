# Rezepte, Zusammenfassung, Wochenplan und Einkauf

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/kitchen.md)

<!-- toc -->
- **[Rezepte](#rezepte)**: [Rezeptideen](#rezeptideen) · [Rezeptbuch](#rezeptbuch) · [Fotos, Sterne und Ordnung](#fotos-sterne-und-ordnung) · [Suchen, Text, teilen und drucken](#suchen-text-teilen-und-drucken) · [Mealie und Rezepte aus anderen Apps](#mealie-und-rezepte-aus-anderen-apps) · [Gekocht, Küchengeräte und Mengen](#gekocht-küchengeräte-und-mengen) · [Kochmodus](#kochmodus) · [Küchen-Ansicht](#küchen-ansicht)
- **[Tägliche Zusammenfassung](#tägliche-zusammenfassung)**: [Monatsbericht](#monatsbericht) · [Jahresrückblick](#jahresrückblick) · [Wochenrückblick](#wochenrückblick) · [Angebrochenes](#angebrochenes) · [Retten-Liste der Woche](#retten-liste-der-woche) · [Ablaufende Medikamente](#ablaufende-medikamente) · [Am Kühlschrank und an den Fächern](#am-kühlschrank-und-an-den-fächern) · [Bald leer und Rückrufe](#bald-leer-und-rückrufe)
- **[Wochenplan](#wochenplan)**: [Wochenvorschlag](#wochenvorschlag) · [Woche füllen nach Regeln](#woche-füllen-nach-regeln) · [Saisonkalender](#saisonkalender)
- **[Einkaufsliste](#einkaufsliste)**: [Abteilungen im Laden](#abteilungen-im-laden) · [Einkaufsmodus](#einkaufsmodus) · [Ohne Verbindung](#ohne-verbindung) · [An der Kasse](#an-der-kasse) · [Angebote](#angebote) · [Online-Bestellung](#online-bestellung) · [Gemeinsam einkaufen](#gemeinsam-einkaufen) · [Wiederkehrende Einkäufe](#wiederkehrende-einkäufe)
- **[Notvorrat](#notvorrat)**
- **[MHD im Kalender](#mhd-im-kalender)**
<!-- /toc -->

## Rezepte

Alle Rezeptfunktionen nutzen die Home-Assistant-Integration **AI Task** (dieselbe wie für die [KI-Schätzung](best-before.md#ki-optional)); der Schätzmodus spielt keine Rolle. Je nach Anbieter kann jede Anfrage einen kleinen Betrag kosten, und ohne Knopfdruck oder Automation wird nichts gesendet.

### Rezeptideen

Die KI schlägt Gerichte vor, die aufbrauchen, was bald abläuft.

**Im Dashboard** (Administratoren, mit [*KI für alle im Haushalt*](best-before.md#wer-die-ki-nutzen-darf) alle): auf der Seite **Rezepte** auf **✨ Aus Resten** tippen. Darüber wählst du den Zeitraum (die Vorgabe kommt aus **Konfigurieren** → *Zeitraum für Rezeptideen*, ab Werk 3 Tage; eine feste Zahl von Tagen; oder **Alle Dosen**, dann zählen auch Dosen ohne MHD) und optional die Zahl der Personen. Du bekommst bis zu drei Rezepte mit den verwendeten Dosen, zusätzlichen Zutaten (nur gängige Vorräte), Dauer und kurzen Schritten und kannst gelungene ins [Rezeptbuch](#rezeptbuch) **speichern**. Abgelaufene Dosen und Dosen ohne Inhalt werden nie verwendet.

**In Automationen:** Der Service `larder.suggest_recipes` liefert dasselbe.

```yaml
action: larder.suggest_recipes
data:
  days: 3        # Dosen, die innerhalb von 3 Tagen ablaufen (weglassen = Zeitraum aus den Einstellungen)
  # all_containers: true   # kein Zeitraum: alle befüllten Dosen
  # containers: [device_id, …]   # genau diese Dosen
  servings: 2    # optional, Standard 2 Personen
  max_recipes: 3 # 1 bis 5
response_variable: ideas
# ideas.recipes (title, minutes, uses, extra_ingredients, steps), ideas.summary (Text),
# ideas.ingredients (die verwendeten Dosen), ideas.count
```

**In der täglichen Benachrichtigung:** Das [Blueprint](#tägliche-zusammenfassung) hat den Schalter **Add recipe ideas** („Rezeptideen anhängen“). Die Rezepte werden an die Nachricht angehängt; fällt die KI aus, kommt die normale Nachricht trotzdem. Importiere das Blueprint neu, um den Schalter zu bekommen.

An den gewählten KI-Dienst gehen nur Inhalt, Menge mit Einheit, Resttage und Lagerort (Bereichsname), nie Dosennamen, IDs oder anderes. Die Vorschläge sind Ideen eines Sprachmodells, keine getesteten Rezepte: Prüfe, ob das Essen noch bedenkenlos genießbar ist, besonders bei Aufgetautem oder Älterem.

**Aus gewählten Dosen:** Dosen auswählen und **✨ Rezeptideen** drücken, siehe [Mehrere Dosen auswählen](dashboard.md#mehrere-dosen-auswählen). In Automationen dient dazu `containers` mit den Geräte-IDs.

### Rezeptbuch

Die Seite **Rezepte** ist dein eigenes Rezeptbuch (liegt in Home Assistant unter `.storage/larder.recipes`). Alle dürfen es lesen, Administratoren legen Rezepte an (**＋**), ändern und löschen sie. Sortierung nach neueste oder Name; Antippen zeigt Zutaten und Schritte.

**Rezept aus Foto oder Datei** (📷 *Foto / PDF*, Administratoren; seit 6.17 mit der Wahl **📷 Foto** oder **📄 PDF**): Fotografiere ein Rezept aus einem Kochbuch oder von einer Karte, wähle bis zu vier Fotos (z. B. zwei Seiten) oder ein PDF. Die KI liest das Rezept, übersetzt es bei Bedarf in deine Sprache und öffnet es zum **Prüfen**; gespeichert wird erst, wenn du auf *Speichern* tippst. Dafür muss die gewählte KI-Aufgabe Anhänge unterstützen (z. B. Anthropic, OpenAI, Google). Fotos werden vor dem Hochladen verkleinert, liegen nur während des Lesens kurz im Medienordner von Home Assistant (`media/larder/recipe_photos`) und werden danach gelöscht. Gesendet wird nur das Foto bzw. die Datei, an den KI-Dienst, den du gewählt hast.

**Kochen mit dem Vorrat** (seit 6.4):

- **🍳 Gekocht** an einem Rezept aus dem Buch zeigt, was Larder aus dem Vorrat nimmt – je Zutat die Dose oder Packung mit dem frühesten MHD (Salz, Pfeffer, Wasser und Öl gelten als immer da). Auswahl ändern oder *nicht aus dem Vorrat* wählen, dann **Aus dem Vorrat nehmen**: eine Packung weniger, eine Portion einer Dose mit mehreren, sonst wird die Dose als gegessen geleert. *Gekocht* im Wochenplan macht dasselbe.
- Danach bietet **🥡 Reste einlagern?** die leeren Dosen an; ein Tipp öffnet den Füll-Dialog mit dem Gericht als Inhalt und geschätztem MHD. Seit 6.35 geht das auch ohne Rezept – **🥡 Reste einlagern** auf der Startseite und unter **Mehr**, wahlweise in eine Dose, einen Beutel oder eine Box ohne Etikett.
- Die Sortierung **Passt zum Vorrat** stellt die Rezepte nach vorne, deren Zutaten da sind – ganz ohne KI – mit *✓ 3/4 da · 1 läuft bald ab · fehlt: Sahne*.

**Portionen und Kosten** (seit 6.14): Hat ein Rezept **Portionen** (beim Bearbeiten eintragen; Foto- und Link-Rezepte bringen sie mit), zeigt es **👥 − 4 Personen ＋**. Die Zutaten werden umgerechnet (500 g Hack für 4 → 250 g für 2), *Gekocht* prüft die umgerechneten Mengen (*⚠ nur 500 g da (1000 g gebraucht)*) und nimmt entsprechend viele Packungen (1000 g bei 500-g-Packungen = 2). Dazu steht **💶 ca. 1,40 € pro Portion · 5,60 € gesamt** aus den Preisen im Vorrat: anteilig, wenn Menge und [Inhalt je Stück](containers.md#gruppen-inhalt-und-grundpreis) bekannt sind, sonst stückweise oder eine Packung; *n ohne Preis* zählt, was keinen Preis hat.

**Rezepte zusammensetzen, prüfen, Nährwerte** (seit 6.15):

- **Rezept im Rezept:** Nennt eine Zutatenzeile ein anderes Rezept aus dem Buch (*Pizzateig*, *2 Pizzateig*), gelten dessen Zutaten – für Vorratsprüfung, Fehlliste, *Gekocht*, Kosten und die Einkaufsliste der Woche, umgerechnet mit Anzahl und Portionen. Im Rezept stehen sie unter **📖 Pizzateig**.
- **🔍 Nur prüfen:** Im *Gekocht*-Dialog markieren Administratoren eine Zutat als *nur prüfen* (Öl, Gewürze): Sie zählt für *Passt zum Vorrat* und die Fehlliste, wird aber nicht ausgebucht. Die Markierung bleibt beim Bearbeiten des Rezepts.
- **🍎 Nährwerte pro Portion:** Haben die Zutaten im Vorrat Nährwerte (Open Food Facts), zeigt das Rezept Energie, Eiweiß, Fett und Kohlenhydrate pro Portion – gerechnet aus Menge (g/ml) oder Stückzahl × Inhalt je Stück; *(unvollständig)*, wenn Zutaten ohne Nährwerte oder Menge dabei sind.

**Ernährung** (seit 6.15.1): Rezepte bekommen beim Bearbeiten Häkchen für **🌱 vegan, 🥕 vegetarisch, 🌾 glutenfrei, 🥛 laktosefrei, ✡️ koscher, ☪️ halal**; über dem Rezeptbuch filtern Chips danach (vegan zählt auch als vegetarisch und laktosefrei). Mit **Ernährung im Haushalt** in den [Einstellungen](reference.md#einstellungen) halten sich Rezeptideen und Wochenvorschlag der KI daran; Rezepte aus dem Buch werden dann nur vorgeschlagen, wenn sie passend markiert sind.

**Rezept aus einem Link** (🔗, Administratoren, seit 6.0): Füge die Adresse einer Rezeptseite ein. Die meisten Rezeptseiten enthalten das Rezept maschinenlesbar (schema.org *Recipe*); Larder liest daraus Titel, Portionen, Zeit, Zutaten und Schritte – ganz ohne KI – und öffnet es zum Prüfen, der Link zur Quelle bleibt erhalten. Zutaten, die du im Bestand hast, bekommen ein ✓. Seit 6.16.1 liest Larder auch Rezeptdaten als *Microdata* und fehlerhaft geschriebene Rezeptdaten. Hat eine Seite gar keine Rezeptdaten und ist eine [KI-Aufgabe](best-before.md#ki-optional) eingerichtet, liest die KI das Rezept aus dem sichtbaren Text der Seite (*Von der KI gelesen – bitte prüfen*); ohne KI wird nichts erraten. Manche Seiten lassen keine automatischen Besucher herein (Schutz vor Bots) – das sagt Larder dann so; nimm in dem Fall 📷 mit einem Screenshot.

**🌐 Nach … übersetzen** (Administratoren, seit 7.20, mit *AI Task*): Ein Rezept in einer anderen Sprache übersetzt die KI in die **Systemsprache** von Home Assistant – im geöffneten Rezept oder schon im Prüf-Dialog nach dem Import. Ist das Rezept klar in dieser Sprache, fehlt der Knopf. Mengen, Temperaturen und Einheiten wie *cup* oder *°F* bleiben stehen; stimmen die Zahlen einer Zeile danach nicht, behält Larder die Originalzeile und sagt es. Foto, Sterne, Notizen, Tags und Verlauf bleiben. **Original ansehen** zeigt den alten Text, **↩ Original wiederherstellen** holt ihn zurück. Rezepte vom Foto kamen schon bisher in der Systemsprache an.

### Fotos, Sterne und Ordnung

Seit 7.7 hat das Rezeptbuch mehr Ordnung:

- **📷 Foto am Rezept** (Administratoren, unter *Bearbeiten*): Ein eigenes Foto wird im Browser verkleinert und in Home Assistant gespeichert (`larder_recipe_photos`) – es geht nicht ins Internet. Ein Rezept aus einem Link bringt das Bild der Rezeptseite mit (nur die Adresse; dein Browser lädt es von dort, ohne zu verraten, von wo). Beim Foto-Import wird das erste Foto zum Rezeptfoto. Das Foto steht im Rezeptbuch, im Kochmodus und in der Küchen-Ansicht; *Foto entfernen* nimmt beides weg. Der Schalter *Produktbilder* betrifft Rezeptfotos nicht.
- **⭐ Bewertung und ♥ Favorit:** Im geöffneten Rezept vergibt jeder im Haushalt 1–5 Sterne (noch einmal auf denselben Stern nimmt sie zurück) und ♥. Die Sortierung **Beste zuerst** zeigt Favoriten, dann die meisten Sterne.
- **📚 Kochbücher:** Chips über dem Rezeptbuch – *Alle*, *♥ Favoriten* und deine Kochbücher. **＋ Kochbuch** (Administratoren) legt eines an: **Selbst auswählen** (Häkchen an Rezepten) oder **Nach Filter**, das sich selbst füllt (Tags, eine Zutat, mindestens n Sterne, nur Favoriten, Ernährung). *✎ Kochbuch bearbeiten* erscheint, wenn eines gewählt ist. Gelöschte Rezepte verschwinden aus den Kochbüchern; die Rezepte selbst bleiben beim Löschen eines Kochbuchs.
- **🏷 Tags verwalten** (Administratoren): alle Tags mit Anzahl; **Umbenennen** (ein vorhandener Name führt beide zusammen, z. B. *Nudeln* → *Pasta*), **Löschen** und **Tag mehreren Rezepten geben**. Kochbücher mit dem Tag im Filter ziehen mit.
- **Abschnitte bei den Zutaten:** Eine kurze Zeile mit Doppelpunkt ohne Zahl (*Für den Teig:*, *Belag:*) ist eine Überschrift – fett im Rezept, nicht im Vorrats-Check, nicht auf der Einkaufsliste, nicht in Kosten und Nährwerten; beim Umrechnen der Portionen bleibt sie an ihrem Platz. Link- und Foto-Import übernehmen solche Abschnitte.

### Suchen, Text, teilen und drucken

Seit 7.9:

- **🔍 Rezepte suchen:** Das Feld über dem Rezeptbuch filtert nach Titel, Zutaten, Tags und Zubereitung – es verzeiht Tippfehler und Endungen (*Lasange* findet *Lasagne*, *Kartoffel* findet *Kartoffeln*) und wirkt zusammen mit Kochbuch, Ernährung und Sortierung. Die 🔍-Suche oben findet Rezepte auch (unter **📖 Rezepte**); ein Tipp öffnet das Rezept.
- **📋 Rezept aus Text** (Administratoren): Text aus WhatsApp, einer Mail oder einer Webseite einfügen → **Aufteilen**. Larder erkennt den Titel (erste Zeile), *Zutaten* / *Zubereitung*, Aufzählungen, nummerierte Schritte, *Für 4 Personen* und *30 Min.*, auch ohne Überschriften; Abschnitte wie *Für den Teig:* bleiben. Danach öffnet sich das Rezept zum Prüfen. Mit eingerichteter KI räumt **✨ Mit KI aufräumen** unordentlichen Text auf.
- **📤 Teilen:** im geöffneten Rezept – Titel, Personen (so wie gerade umgerechnet), Zutaten, Schritte und Quelle als Text, über das Teilen-Menü oder zum Kopieren; für alle, auch ohne Home Assistant.
- **🖨 Drucken:** im geöffneten Rezept eine saubere Druckseite (Foto, Zutaten in der gewählten Personenzahl, Schritte) – dort **Drucken** oder **Als PDF sichern**; optional ein **QR-Code**, der das Rezept in Larder öffnet. Ist ein Kochbuch gewählt, druckt **🖨 „Name“ drucken** das ganze Kochbuch, ein Rezept pro Seite.

### Mealie und Rezepte aus anderen Apps

Seit 7.10. Larder spricht nie selbst mit Mealie, sondern nur über die offizielle [Mealie-Integration](https://www.home-assistant.io/integrations/mealie/) von Home Assistant. Ohne sie bleibt alles hier unsichtbar.

- **🥘 Mealie** im Rezeptbuch (Administratoren): sucht in Mealie (leer = alle) und zeigt bei jedem Treffer den Vorratscheck: *✓ 3/5 da*, *⚠ fehlt: Sahne*, *⏳ bald weg: Reis*. **Übernehmen** legt das Rezept mit Zutaten, Schritten, Personen, Zeit, Tags und Link zur Originalseite ins Rezeptbuch (Quelle *Mealie*). Ein zweites Mal öffnet es das schon übernommene Rezept.
- **🥘 Ideen aus Mealie** (für alle, auf der Rezeptseite): **Ideen laden** zeigt Mealie-Rezepte, die verbrauchen, was bald abläuft – das, was am meisten rettet, zuerst, ohne KI. Per Sprache: *Was kann ich aus Mealie kochen?* In der [täglichen Zusammenfassung](#tägliche-zusammenfassung) schaltet *Add recipe ideas from Mealie* die Ideen dazu (Aktion `larder.mealie_ideas`).
- **Mealie-Essensplan im Wochenplan** (Einstellung unter *Rezepte & Wochenplan*, aus als Standard): Der Mealie-Essensplan der nächsten zwei Wochen erscheint im [Wochenplan](#wochenplan) mit dem Zeichen *Mealie*, mit fehlenden Zutaten, Auftau-Erinnerung und **✓ Gekocht** wie jedes Gericht. Was du in Larder planst, kommt auch in den Mealie-Essensplan (ein Rezept aus Mealie als Rezept, alles andere als Notiz). Löschst du einen Eintrag in Larder, wird er auch in Mealie gelöscht und kommt nicht wieder. Ein in Mealie gelöschter Eintrag verschwindet aus Larder, solange er nicht gekocht ist.
- **📚 Rezepte importieren** (**Mehr → Einrichtung**, Administratoren): Export-Dateien aus **Paprika** (`.paprikarecipes`), **Mealie** und **Tandoor** (Export-`.zip` oder `.json`) und **Cooklang** (`.cook`, auch mehrere in einem `.zip`). Die Vorschau zeigt, wie viele Rezepte drin sind und welche es schon gibt (gleicher Titel). **Rezepte, die es schon gibt, überspringen** ist an. Wie der Grocy-Import einmalig: Nichts geht online, nichts wird zusammengelegt, Bilder bleiben draußen. Paprika-Sterne kommen mit.

### Gekocht, Küchengeräte und Mengen

Seit 7.8:

- **Wie oft gekocht:** Das Rezept zeigt *🍳 7× gekocht · zuletzt vor 3 Wochen*, geöffnet die Liste **Gekocht** mit Datum, wer und Portionen. Es zählt jedes *🍳 Gekocht* im Rezeptbuch (auch ohne genommene Zutaten), *✓ Gekocht* im Wochenplan, *Wir haben gekocht* per Sprache und die Aktion `larder.cooked`. Danach fragt der Reste-Dialog **Wie war's?** – Sterne, ♥ und **📷 Foto vom Teller** (jeder im Haushalt); die Teller-Fotos stehen in der Liste. Sortierung **Am häufigsten gekocht** und **Lange nicht gekocht**.
- **💶 Was es wirklich gekostet hat** (seit 7.19): Nach *Gekocht* steht in der Liste **Gekocht**, was die gebuchten Mengen gekostet haben, gesamt und pro Portion, und oben der Schnitt aller Male. *Mindestens …* heißt: Eine Zutat hatte keinen Preis oder wurde nicht gebucht. *ca.* heißt: Ein Preis ist nur ein Durchschnitt aus Open Prices.
- **📝 Notizen** (seit 7.18, jeder im Haushalt): eine Notiz am Rezept (*mit Reis statt Nudeln*), immer oben im geöffneten Rezept, und eine zu jedem Kochen (*nächstes Mal weniger Salz*) – gefragt bei **Wie war's?**, später änderbar in der Liste **Gekocht**. Der Kochmodus zeigt beim ersten Schritt die Notiz zum Rezept und die letzte vom Kochen; die Rezeptsuche findet beide.
- **🔌 Küchengeräte** (Administratoren, über dem Rezeptbuch): Haken an Backofen, Heißluftfritteuse, Thermomix, Schnellkochtopf, Mikrowelle, Grill, Slow Cooker, Mixer, Küchenmaschine, Sous-vide und eigene Geräte. Was ein Rezept braucht, erkennt Larder aus den Schritten (*Im Backofen bei 180 °C* → Backofen); im Bearbeiten-Dialog lässt es sich ändern. Fehlt etwas, steht *⚠ Fehlt: Thermomix* am Rezept, und es fällt aus **Woche füllen** und den Ideen aus dem Rezeptbuch; die KI bekommt die Liste. Solange nichts angehakt ist, fällt nichts weg.
- **Zutaten im Schritt:** Der Kochmodus zeigt unter jedem Schritt die Zutaten, die er nennt, mit der umgerechneten Menge (*Mehl und Eier verrühren* → *200 g Mehl*, *2 Eier*).
- **Brüche:** Stück, Löffel und Tassen als *½*, *¼*, *1½*, Gramm und Milliliter als Dezimalzahl – auch nach dem Umrechnen und im Kochmodus. Der Knopf **½ Brüche / 0,5 Dezimal** über dem Rezeptbuch schaltet um (merkt sich das Gerät).
- **Woche füllen und Ideen** nehmen Favoriten und gut bewertete Rezepte zuerst, Rezepte, die lange nicht gekocht wurden, bekommen einen Bonus, mit 1–2 Sternen bewertete kommen zuletzt. Neue Regel pro Wochentag: **♥ Favorit** (♥ oder ab 4 Sternen).

### Kochmodus

Seit 7.1 kochst du ein Rezept aus dem Buch Schritt für Schritt: **👩‍🍳 Kochen starten** am Rezept (mit den gewählten Personen).

- **Groß und wach:** ein Schritt auf einmal in großer Schrift, **‹ Zurück** / **Weiter ›** (oder die Pfeiltasten), der Bildschirm bleibt an, solange der Kochmodus offen ist. Die Zutaten für deine Portionen klappen darunter auf.
- **Timer aus den Schritten:** *Nudeln 10 Minuten kochen* bekommt **⏱ 10 Minuten**; **＋ Timer** stellt einen eigenen ein (*4 Minuten · Soße*). Mehrere laufen gleichzeitig, mit Namen und Restzeit oben. Ist einer fertig, klingelt und vibriert das Gerät; der Blueprint **Kochtimer** sagt es auf einem Lautsprecher an oder schickt einen Push (unter **Mehr → 🔔 Benachrichtigungen → Weitere Blueprints**).
- **🔥 Vorheizen** (seit 7.17): Nennt ein Schritt Gerät und Temperatur (*Backofen auf 180 °C Umluft vorheizen*), zeigt er **🔥 180 °C vorheizen · Umluft**. Dafür wählt ein Administrator unter **Rezepte → 🔌 Küchengeräte → 🔥 Vorheizen aus dem Kochmodus** je Gerät ein Skript; es bekommt `temperature` (°C), `mode` (`fan`, `top_bottom`, `grill` oder leer), `equipment`, `recipe` und `step`. Ohne Skript kein Knopf, und nur dein Tipp startet es. Beispiel unter der Liste.
- **Nach dem Kochen** (seit 7.17): Der Blueprint **Larder – after cooking** erinnert einige Zeit nach *Gekocht*, z. B. an die Spülmaschine, oder startet eine eigene Aktion.
- **Überall derselbe Stand:** Kochmodus und Timer laufen in Home Assistant, nicht im Browser. Handy, Küchentablet und Sprachassistent zeigen und bewegen denselben Schritt; **Ausblenden** lässt ihn weiterlaufen (*👩‍🍳 Weiter kochen* auf der Startseite), **⏹ Beenden** stoppt ihn mit den Timern.
- **Per Sprache** (mit dem Blueprint [Larder per Sprache](gut-zu-wissen.md#larder-per-sprache)): *Nächster Schritt*, *Einen Schritt zurück*, *Lies den Schritt noch mal vor*, *Wie viel Mehl brauche ich?* (die Menge für deine Portionen), *Kochtimer 10 Minuten für Nudeln*, *Wie lange laufen die Kochtimer?*. Home Assistants eigene Timer („Timer 10 Minuten“) bleiben davon unberührt.
- **✓ Gekocht** am letzten Schritt öffnet den gewohnten *Gekocht*-Dialog.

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

Blueprint **Larder – after cooking**:

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fafter_cooking.yaml)

**Ersatz aus dem Vorrat** (seit 7.1): Fehlt im *Gekocht*-Dialog eine Zutat, bietet Larder an, was stattdessen da ist – zuerst das, was bald abläuft: *Fehlt – stattdessen da: Crème fraîche*. Grundlage ist eine eigene Tabelle (Sahne ↔ Crème fraîche, Schmand, saure Sahne · Butter ↔ Margarine · frische ↔ Trockenhefe mit *1 Würfel = 2 Päckchen* · Zwiebel ↔ Schalotte · Parmesan ↔ Grana Padano · Brühen · Nudeln, Reis …), ohne KI. Gebucht wird nur, was du auswählst.

**Einheiten** (seit 7.1): Rezepte mit Cups, Unzen, Pfund, Sticks oder °F (oft aus englischen Rezept-Links) zeigt Larder in g, ml und °C – Mehl, Zucker, Butter und Co. mit ihrem Gewicht pro Cup, Flüssigkeiten in ml; das Original steht in Klammern daneben (*125 g Mehl (1 cup flour)*, *175 °C (350 °F)*). Beim Umrechnen der Personen wird gerundet wie beim Kochen: 1,33 Eier → 1 Ei, 237 ml → 250 ml, Löffel auf halbe.

### Küchen-Ansicht

Für ein Tablet an der Wand (seit 7.1): **Mehr → 🖥 Küchen-Ansicht** oder die Adresse des Dashboards mit `?view=kitchen&kiosk=1` (ohne Kopfzeile und Leiste – z. B. im Fully Kiosk Browser). Große Kacheln: **Heute** und **Morgen** aus dem Wochenplan (mit *👩‍🍳 Kochen starten* und was fehlt), **Läuft bald ab**, **Auftauen**, der laufende **Kochmodus** mit seinen Timern und die offenen Einträge der **Einkaufsliste**. Die Ansicht aktualisiert sich selbst (Daten live, Wochenplan alle 5 Minuten, nach Mitternacht der neue Tag). Stellt die Sprachsteuerung gerade eine **Rückfrage** (*Auf die Einkaufsliste?*, *Heinz oder Curry?*), steht sie seit 7.13 ganz oben mit großen Knöpfen – Antippen wirkt wie die gesprochene Antwort, ein Satellit sagt dann das Ergebnis. Die Kachel verschwindet mit der Frage (nach etwa 90 Sekunden).

## Tägliche Zusammenfassung

Das mitgelieferte Blueprint schickt eine **tägliche Zusammenfassung** dessen, was bald abläuft. Läuft nichts ab, kommt nichts. Abgelaufene Dosen werden mit ihrem Dosennamen und dem Hinweis **sollte geleert werden** genannt, damit du weißt, welche du ausräumen musst. Dosen, die für ein [geplantes Gericht](#wochenplan) aufgetaut werden müssen, kommen zuerst, mit dem Knopf **Aufgetaut**. Für diesen Knopf das Blueprint neu importieren.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fexpiry_notification.yaml)

| Option | Wirkung |
|---|---|
| **Push notification** | Eine oder mehrere notify-Aktionen, durch Komma getrennt (`notify.mobile_app_dein_iphone, notify.mobile_app_partner`), oder eine notify-Gruppe. Leer lassen für nur Sprache. |
| **Buttons in the push** | **Rezepte** öffnet die Rezeptseite des Dashboards, **Dashboard** öffnet Larder. Antippen der Benachrichtigung selbst öffnet ebenfalls das Dashboard. |
| **One push per entry with buttons** (5.2) | Statt einer Zusammenfassung eine Push je ablaufendem Eintrag (höchstens die gewählte Zahl, der Rest wird in einer letzten Push gezählt) mit den Knöpfen **Verbraucht · Weggeworfen · MHD +2 Tage · Auf die Liste**. Antippen erledigt es sofort, ohne die App zu öffnen: eine Packung weniger, eine Dose geleert (mit der Antwort im Verlauf), das MHD zwei Tage später oder das Produkt auf seiner Einkaufsliste. Android zeigt die ersten drei Knöpfe. |
| **Voice output** | notify-Aktionen, die die Zusammenfassung vorlesen, z. B. `notify.alexa_media_kueche` (Alexa Media Player) oder eine Gruppe von Lautsprechern. Der Sprechtext ist zum Zuhören gemacht: „Heute läuft Lachs ab. Morgen läuft Gouda ab. Pizza in Dose 3 ist abgelaufen und sollte geleert werden.“ (höchstens sechs Dosen, der Rest wird gezählt). Mit Rezeptideen kommt „Idee: …“ dazu. |
| **Voice options** | Zusatzdaten für die Sprachausgabe. Alexa Media Player braucht den Typ, z. B. `type: announce` (mit Gong) oder `type: tts`. |
| **Speak only when someone is home** | Personen, Gruppen oder Zonen; ist niemand zu Hause, entfällt die Sprachausgabe. Der Push kommt immer. |
| **Time** und **Motion sensors** | Ohne Bewegungsmelder kommt die Zusammenfassung zur Uhrzeit. Mit Bewegungsmeldern (z. B. Küche) kommt sie bei der **ersten Bewegung nach dieser Uhrzeit**, einmal am Tag, und spätestens zur **Latest time**, falls niemand vorbeikam. |
| **Days ahead**, **Include expired**, **Add recipe ideas** | Wie viele Tage im Voraus, ob schon Abgelaufenes mitkommt, und ob die KI Rezeptideen dazuschreibt. Rezeptideen brauchen die Integration *AI Task*; fällt die KI aus, kommt die Nachricht trotzdem. |

**Am einfachsten:** **Mehr → 🔔 Benachrichtigungen** im Dashboard zeigt den Namen deines Handys zum Eintragen (`notify.mobile_app_…`), schickt eine Testnachricht und importiert jeden Blueprint mit einem Tipp. Blueprints importieren dürfen nur Administratoren; alle anderen sehen seit 6.38 oben, was sie selbst tun können (Testnachricht, 👁 Produkt beobachten), und neben jedem Blueprint **📨 Admin fragen** – das schickt (Teilen-Menü des Handys) oder kopiert eine fertige Nachricht mit Import-Link und dem eigenen Handy. Die Namen der Optionen sind englisch (mit deutschem Zusatz bei den wichtigsten), die Nachrichten kommen in der Sprache von Home Assistant.

**Ohne Blueprint:** Der Service `larder.get_expiring` liefert dieselben Daten für eigene Automationen:

```yaml
action: larder.get_expiring
data:
  days: 3               # Dosen, die innerhalb von 3 Tagen ablaufen (Standard: „Läuft bald ab“ aus den Einstellungen)
  include_expired: true
response_variable: result
# result.count, result.expired, result.summary (Text mit Aufzählung für den Push),
# result.speech (Sätze zum Vorlesen), result.labels (Texte der Knöpfe),
# result.items (name, content, quantity, unit, area, best_before, days_left, status,
#   line: der Text eines Eintrags, actions: seine Knöpfe für eine Push)
```

Die Knöpfe gehen auch in eigenen Automationen: `result.items[i].actions` in `data.actions` einer Push an die Home Assistant App. Larder hört auf das Ereignis `mobile_app_notification_action` mit den Aktionen `LARDER_EATEN_<ID>`, `LARDER_THROWN_<ID>`, `LARDER_PLUS2_<ID>` und `LARDER_SHOP_<ID>` und löst danach `larder_notification_action_done` aus. Seit 7.23 gehört *Gegessen* oder *Weggeworfen* der Person, deren Handy es war, und das Ereignis bringt mit `undo_action` einen Knopf **↩ Rückgängig** für die nächste Push mit.

Auch `larder.suggest_recipes` liefert `speech` („Idee: …“). Für eigene Dashboards gibt es außerdem den Sensor **Tage bis MHD** an jeder Dose.

**Kurzfassung (seit 5.8).** Die Blueprints *tägliche Zusammenfassung*, *Wochenrückblick*, *Monatsbericht*, *Angebrochenes* und *ablaufende Medikamente* haben die Option **Short version**: eine kurze Zeile pro Eintrag, nur was und wann (*• Lachs: morgen*), ohne Dose, Menge und Ort. Die Dienste liefern sie als `summary_short` (Einträge von `get_expiring` als `line_short`).

**Gefrierschrank (seit 5.8).** Eingefroren bleibt Essen sicher; das Datum einer Dose im Gefrierschrank ist das Ende der **besten Qualität**. Danach schreibt die Zusammenfassung *beste Qualität seit 10 Tagen vorbei, bald verbrauchen* statt *abgelaufen, sollte geleert werden* (Einträge tragen `frozen: true`), und das Dashboard zeigt *Qualität ↓* in Orange statt Rot.

### Monatsbericht

Ein zweiter Blueprint schickt am gewählten Tag einen **Monatsbericht** für den Vormonat: befüllte und geleerte Dosen, gegessen und weggeworfen, der Anteil Weggeworfenes im Vergleich zum Vormonat was am häufigsten weggeworfen wurde und – bei Packungen mit Preis – ca. wie viel Euro. Als Push (Antippen öffnet die Statistik) und optional als Sprachausgabe. Für einen Monat ohne Bewegung wird nichts geschickt. Derselbe Bericht steht oben in der [Statistik](dashboard.md#statistik) und kommt vom Dienst `larder.get_monthly_report` (`month`: `JJJJ-MM`, Standard: Vormonat).

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmonthly_report.yaml)

### Jahresrückblick

<p align="center"><img src="../images/dashboard-year-de.png" width="250" alt="Jahresrückblick"></p>

Seit 6.17 schickt ein Blueprint am **1. Januar** den **Jahresrückblick** für das Vorjahr: gegessen, **gerettet** (in den letzten Tagen vor dem Datum gegessen, gekocht oder eingefroren) und weggeworfen – mit Anzahl und Wert –, was am meisten gegessen und weggeworfen wurde und der Anteil Weggeworfenes im Vergleich zum Vorjahr. Als Push und optional als Sprachausgabe. Derselbe Rückblick steht in der [Statistik](dashboard.md#statistik) unter dem Zeitraum **📅 Jahresrückblick** und kommt von der Aktion `larder.get_year_review` (`year` optional; ohne: im Januar das Vorjahr, sonst das laufende Jahr). Monatsbericht und Wochenrückblick nennen seit 6.17 auch, was gerettet wurde und wie der Monat zum **🎯 Ziel** steht (Einstellung *Ziel: weggeworfen unter … %*).

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fyear_review.yaml)

### Wochenrückblick

Seit 5.2 schickt ein Blueprint einen **Wochenrückblick** am gewählten Tag zur gewählten Zeit (Standard Sonntag 18:00): gegessen und weggeworfen in den letzten 7 Tagen, ungefähr wie viel das Weggeworfene wert war, was in den nächsten 7 Tagen abläuft und optional eine Rezeptidee dazu (AI Task). Als Push und optional als Sprachausgabe. Der Dienst `larder.get_weekly_review` liefert dasselbe (`eaten`, `thrown`, `thrown_value`, `thrown_items`, `expiring`, `title`, `summary`, `speech`).

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fweekly_review.yaml)

### Angebrochenes

Seit 5.7 schickt der Blueprint **Larder – opened items** einmal pro Woche (Standard Samstag 10:00) eine Push mit allem **Angebrochenen**, das in den nächsten Tagen (Standard 7) verbraucht werden muss: wie lange es schon angebrochen ist und wann es abläuft, z. B. *Mayonnaise (1 Stück, seit 8 Wochen angebrochen, Kühlschrank): in 5 Tagen*. Geschlossenes bleibt draußen (dafür gibt es die tägliche Zusammenfassung); läuft nichts Angebrochenes ab, kommt nichts.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fopened_reminder.yaml)

### Retten-Liste der Woche

Seit 6.5 schickt der Blueprint **Larder – rescue list of the week** einmal pro Woche (Standard Sonntag 17:00) eine kurze Push mit allem, was diese Woche weg muss und noch nicht eingeplant ist: was in 7 Tagen abläuft und Eingefrorenes in den letzten Wochen seiner besten Qualität ([Tiefkühl zuerst](#wochenvorschlag)). Der Knopf **In den Wochenplan** öffnet den Wochenvorschlag. **Mehr → ♻️ Retten diese Woche** zeigt dieselbe Liste im Dashboard, mit **🧊 Einfrieren** für das, was sich einfrieren lässt. Der Dienst `larder.get_rescue_list` liefert `count`, `items`, `title`, `summary`, `summary_short`, `button` und `url`.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Frescue_list.yaml)

**Einfrieren statt wegwerfen** (seit 6.5): Was im Kühlschrank in 2 Tagen abläuft und sich einfrieren lässt (die Tabelle hat einen Gefrier-Wert), bekommt in der Push je Eintrag der täglichen Zusammenfassung und in der Retten-Liste den Knopf **🧊 Einfrieren**. Ein Tipp stellt es in den Gefrierschrank-Bereich und gibt ihm das Gefrier-MHD der Tabelle, ab heute gerechnet.

### Ablaufende Medikamente

Medikamente und Haushaltsartikel mit Datum (z. B. Sonnencreme) warnen viel früher als Lebensmittel (standardmäßig 60 Tage) und stehen deshalb nicht in der täglichen Zusammenfassung. Ein eigener Blueprint erinnert an den gewählten Wochentagen (z. B. jeden Montag um 9:00): Push an ein oder mehrere Handys und optional als Ansage auf Alexa (Alexa Media Player, z. B. `notify.alexa_media_kitchen` mit `type: announce`). Abgelaufene werden mit *entsorgen* genannt. Seit 4.8 nennt er auch [Gutscheine](containers.md#gutscheine), die bald ablaufen, mit ihrem Wert (Schalter *Include vouchers*; abgelaufene Gutscheine nie). Ist nichts fällig, kommt nichts; von Hand ausgeführt kommt die Nachricht trotzdem, als Test.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmedicine_reminder.yaml)

Für eigene Automationen: `larder.get_expiring_medicines` (optional `days`, `include_expired`, `include_vouchers`) liefert `count`, `expired`, `items`, `summary` und `speech`.

### Am Kühlschrank und an den Fächern

Zwei weitere Blueprints (5.3): **Kühlschranktür-Erinnerung** – geht die Kühlschranktür auf (Kontaktsensor) und läuft heute etwas ab oder ist abgelaufen, sagt ein Lautsprecher *Bitte zuerst aufbrauchen: Lachs, Gouda* (optional nur für einen Bereich, höchstens alle paar Stunden). **Sagen, was im Fach liegt** – wird der NFC-Tag oder das QR-Etikett eines [Fachs](scanning.md#fächer) gescannt, sagt ein Lautsprecher, was darin liegt (*Gefrierschrank · Schublade 2: Lachs, Erbsen*); optional nur für bestimmte Fächer.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Ffridge_door.yaml) [![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fcompartment_announce.yaml)

### Bald leer und Rückrufe

Ein dritter Blueprint schickt einen Push, wenn ein Produkt [bald leer](containers.md#bestand) ist und wenn eine [Rückrufwarnung](containers.md#rückrufwarnungen) zu etwas im Vorrat passt; beides lässt sich einzeln ein- und ausschalten. Seit 4.6 erinnert er auf Wunsch auch, wenn ein Haushaltsartikel [gewechselt werden sollte](containers.md#haushaltsartikel) (Ereignis `larder_replace_due` mit `name`, `due`, `weeks`, `title`, `message`; seit 6.31 auch `key`, `months`, `due_by` und `url` – und mit dem Knopf **🔁 Gewechselt** in der Push, siehe [Wechsel](containers.md#wechsel)). Antippen öffnet die Startseite von Larder. Die Ereignisse `larder_running_low` (`name`, `count`, `min`, `lasts_days`, `message`) und `larder_recall` (`title`, `reason`, `link`, `products`, `places`, `message`) gehen auch für eigene Automationen. Von Hand ausgeführt, schickt die Automation eine Test-Benachrichtigung.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fstock_alerts.yaml)

## Wochenplan

**Für einen Wochentag planen (seit 6.29).** Beim Einplanen stehen über dem Datum **Heute · Morgen · Mi 9. · Do 10. …** zum Antippen; unter **📅 Woche** zeigt **Noch frei** die Tage der nächsten Woche ohne Gericht – ein Tipp plant dort etwas ein.

<p align="center"><img src="../images/dashboard-plan-de.png" width="250" alt="Wochenplan"></p>

Ein Gericht für einen Tag einplanen: **📅 Einplanen** an einer Rezeptidee oder einem Rezept aus dem Buch (auch für Nicht-Administratoren). Der Dialog fragt das Gericht, den Tag (vorbelegt: morgen) und die **Dosen**, die dafür gebraucht werden; Dosen, deren Inhalt im Rezept vorkommt, sind schon angehakt.

- Die **Startseite** zeigt, was in den nächsten sieben Tagen geplant ist, die **Rezeptseite** alle Pläne (✕ nimmt einen heraus).
- Mit einem **Kalender für den Wochenplan** in den [Einstellungen](reference.md#einstellungen) wird jeder Plan zusätzlich ein ganztägiger Termin „🍽 Spaghetti Bolognese“; wird der Plan gelöscht, verschwindet auch der Termin.
- **✓ Gekocht** an einem Plan nimmt aus jeder seiner Dosen eine Portion (wenn sie mehr als eine hat) oder leert sie als gegessen und nimmt den Plan aus der Liste.
- **Fehlende Zutaten:** Der Dialog übernimmt auch die Zutaten des Rezepts. Was in keiner deiner Dosen steckt, steht am Plan; **🛒 n fehlen → Einkaufsliste** setzt es auf die [Einkaufsliste](#einkaufsliste) (was dort schon offen ist, kommt nicht doppelt).

**Mahlzeiten, Einträge ohne Rezept, Kosten** (seit 6.14):

- **Mahlzeiten:** Jeder Eintrag gehört zu einer Mahlzeit (Frühstück, Mittag, Abend – die Liste stellst du in den [Einstellungen](reference.md#einstellungen) unter *Mahlzeiten im Wochenplan* ein; ältere Einträge sind *Abend*). Der Wochenplan sortiert danach.
- **📝 Einträge ohne Rezept:** **＋ Eintrag** nimmt eine Notiz (*Reste*, *auswärts essen*) oder Produkte aus dem Vorrat (*Tiefkühlpizza*) auf; *Gekocht* nimmt die Produkte heraus wie Zutaten.
- **Für wie viele Personen:** beim Einplanen eines Rezepts mit Portionen; Zutaten, Kosten und Einkaufsliste rechnen damit.
- **Kosten:** an jedem Gericht *ca. 5,60 €*, oben **Diese Woche ca. 38 € · 2 ohne Preis** (die nächsten 7 Tage).
- **🛒 Einkaufsliste für die Woche:** sammelt die fehlenden Zutaten aller Gerichte der nächsten 7 Tage, lässt weg, was im Vorrat ist, fasst gleiche zusammen (*Sahne (300 ml)*, *Eier (3×)*) und setzt sie auf die Liste – nichts doppelt. Zusammengefasst wird nur dieselbe Zutat, ähnliche bleiben getrennt.
- **→ Morgen** verschiebt ein Gericht um einen Tag (mit Kalendertermin).
- **🥗 Die Woche im Überblick** (seit 7.12) unter den Plänen: Energie und Eiweiß pro Portion der Gerichte der nächsten 7 Tage zusammen und im Schnitt, der Anteil Gemüse und Obst an den Zutaten und die Fleisch-, Fisch- und vegetarischen Tage. Die Nährwerte kommen von den Produkten im Vorrat (wie beim [Rezept](#rezeptbuch)); fehlen sie bei einem Gericht, steht *unvollständig* dabei. Hinweise wie *4× Fleisch diese Woche*, *noch kein Fisch*, *wenig Gemüse* oder *Freitag ist Fischtag – geplant: Gulasch* (aus den [Regeln](#woche-füllen-nach-regeln)). Zur Orientierung, kein Ernährungs-Tracker. Per Sprache: *Wie viele Kalorien hat die Lasagne pro Portion?*
- **🍽 Was gibt's heute?** Der Blueprint schickt am Nachmittag (Standard 16:00) eine Push-Nachricht mit den heutigen Gerichten, was fehlt und was noch auftauen muss, mit **✓ Gekocht** und **→ Morgen** für das Abendessen. Dahinter steckt die Aktion `larder.get_meal_today`.

  [![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmeal_today.yaml)

**Anleitung zu geplanten Gerichten** (seit 6.15.1): Ein Tipp auf den Namen eines geplanten Gerichts öffnet das Rezept – aus dem Buch direkt, sonst Zutaten und Schritte, wie sie die KI vorgeschlagen hat (auch aus dem Wochenvorschlag). Administratoren übernehmen es mit **📖 Ins Rezeptbuch**.

**🖨 Drucken** (seit 6.17) im Reiter *Woche* öffnet den Wochenplan als Tabelle zum Ausdrucken (A4 quer, auch schwarz-weiß gut lesbar): je Tag der nächsten 7 Tage eine Spalte, die Mahlzeiten als Zeilen, je Gericht die Personen und was noch auftauen muss; auf Wunsch darunter die Einkaufsliste der Woche. Die Seite öffnet sich im Browser – dort drucken oder als PDF sichern.

**Als To-do-Liste** (seit 6.21): `todo.larder_meal_plan` zeigt den Plan in der Home-Assistant-App; abhaken = gekocht, siehe [Für Automationen](gut-zu-wissen.md#für-automationen).

**Auftau-Erinnerung.** Steht eine Dose, die ein geplantes Gericht braucht, im **Gefrierschrank** (nach Name oder Label des Bereichs), erinnert Larder rechtzeitig daran, sie in den Kühlschrank zu stellen, standardmäßig am Vortag (Einstellung **Auftauen: Tage vorher**, 0–3):

- auf der Startseite unter **🧊 Zum Auftauen in den Kühlschrank**, mit dem Knopf **✓ Aufgetaut**,
- in der [täglichen Zusammenfassung](#tägliche-zusammenfassung) als erste Zeilen („🧊 Bolognese-Sauce (Dose 4) für Spaghetti Bolognese, morgen“) und in der Sprachausgabe; die Push-Nachricht bekommt den Knopf **Aufgetaut**. Dafür wird die Zusammenfassung auch geschickt, wenn nichts abläuft.

**Aufgetaut** wirkt wie der Knopf **Aufgetaut** auf der Karte (kürzt das MHD) und stellt [variable Dosen](containers.md#dosen-befüllen) in den Kühlschrank, wenn es genau einen Kühlschrank-Bereich gibt.

### Wochenvorschlag

<p align="center"><img src="../images/dashboard-week-de.png" width="250" alt="Wochenvorschlag"></p>

**🪄 Woche vorschlagen** auf der Rezeptseite schlägt Gerichte für die nächsten Tage vor (Einstellung *Wochenplan-Vorschlag: Tage*, Standard 5), die zuerst die Dosen verbrauchen, die bald ablaufen. Tage, für die schon etwas geplant ist, werden übersprungen, schon eingeplante Dosen bleiben außen vor. Woher die Gerichte kommen, ist eine Einstellung wie bei der MHD-Schätzung: *nur Rezeptbuch*, *nur KI*, *Rezeptbuch, sonst KI* (Standard) oder *Rezeptbuch und KI zusammen*. Ein Rezept aus dem Buch passt, wenn eine seiner Zutatenzeilen den Inhalt einer Dose nennt. Je Tag siehst du das Gericht und die Dosen, die es verbraucht; **↻ Anderes** tauscht das Gericht, **Entfernen** nimmt den Tag heraus, **Übernehmen** schreibt alles in den Wochenplan (mit Auftau-Erinnerung und fehlenden Zutaten wie gewohnt).

**Tiefkühl zuerst** (seit 6.2): Eingefrorenes bleibt sicher, aber seine beste Qualität endet. Dosen im Gefrierschrank in den letzten Wochen ihrer besten Qualität (Einstellung *Tiefkühl vorziehen: Wochen vor Ende der besten Qualität*, Standard 6, 0 = aus) werden mit eingeplant – nach dem, was im Kühlschrank innerhalb einer Woche abläuft, vor lange Haltbarem – und mit 🧊 gezeigt. Eingefrorenes, das noch lange gut ist, wird nicht vorgeschlagen, damit nichts wahllos aufgetaut wird. Die Rezeptideen bekommen dieselben Dosen, markiert als *eingefroren, bald verwenden*. Übernimmst du einen Tag, kommt am Vortag die gewohnte Auftau-Erinnerung.

### Woche füllen nach Regeln

Seit 7.4 (Block 89) füllt **🧩 Woche füllen** (Rezepte → Wochenplan) die freien Tage der nächsten Woche **aus deinen eigenen Rezepten – ganz ohne KI**. Regeln je Wochentag: **🥕 vegetarisch**, **🌱 vegan**, **🐟 Fisch**, **🥩 Fleisch**, **⚡ schnell** (höchstens 30 Minuten) oder ein eigener **#Tag**. Fisch und Fleisch erkennt Larder an den Zutaten (*Rinderhack*, *Lachsfilet*; *Fleischtomaten* oder ein Schuss *Fischsauce* zählen nicht), ein Rezept ohne beides gilt als vegetarisch; die Häkchen bei *Ernährung* gelten auch. **Eigene Tags** (*Pasta*, *Kinder*, *Gäste*) gibst du einem Rezept beim Bearbeiten im Feld **Tags**. Dazu:

- **Zuerst aufbrauchen, was abläuft:** Rezepte, die bald Ablaufendes verbrauchen, kommen an einen Tag, an dem es noch gut ist.
- **Keine Wiederholung innerhalb von … Tagen** (Standard 14, 0 = aus) – auch Gerichte, die schon im Plan stehen oder kürzlich dran waren, zählen.
- **Saisonales bevorzugen** – Rezepte mit Zutaten aus dem [Saisonkalender](#saisonkalender).
- **Mahlzeit**, wenn du mehrere hast (Standard die letzte, meist Abendessen).

Tage mit Regel werden zuerst gefüllt (*Freitag Fisch* bekommt das Fischrezept, auch wenn es am Dienstag auch gepasst hätte). Die **Vorschau** zeigt je Tag das Gericht mit Auswahl (bis zu fünf Alternativen oder *frei lassen*), was es verbraucht und was davon Saison hat; Tage ohne passendes Rezept stehen mit Grund darunter. **n Tage übernehmen** plant sie ein. Die Regeln werden gespeichert.

### Saisonkalender

Seit 7.4 kennt Larder, wann Obst und Gemüse aus der Region (**Deutschland, Österreich, Schweiz**) Saison hat – frisch vom Feld oder aus dem Lager, angelehnt an die Saisonkalender der Verbraucherzentralen und des BZfE. **Mehr → 🌱 Saisonkalender** zeigt *Jetzt im Dezember: Grünkohl, Rosenkohl, …* und die ganze Liste; **Monate** ändert sie, **＋ Eigener Eintrag** fügt etwas hinzu (z. B. *Topinambur*), **Entfernen** nimmt etwas heraus, und alles lässt sich auf die Liste von Larder zurücksetzen. Was gerade Saison hat, steht in der **Einkaufsliste** mit *🌱 Saison*, im **Rezeptbuch** mit *🌱 Saison: Kürbis*, die **KI-Rezeptideen** bekommen die Liste als Vorschlag für frische Zutaten, und **Woche füllen** bevorzugt solche Rezepte. Verarbeitetes zählt nicht (*Apfelsaft*, *Tomatenmark*).

## Einkaufsliste

**Mal wieder …?** Die Startseite schlägt vor, was du in den letzten 90 Tagen mindestens dreimal gegessen hast, aber gerade in keiner Dose und keiner Packung ist („Bolognese, 4× gegessen …“). **🛒 Einkaufsliste** setzt es auf die Liste, **✕** blendet den Vorschlag 30 Tage aus.

Unter Einstellungen → Geräte & Dienste → **Larder** → **Konfigurieren** kannst du eine **To-do-Liste** von Home Assistant wählen, z. B. die eingebaute *Einkaufsliste*, Todoist oder Bring!. Jede Dose hat dann ein Häkchen **Beim Leeren auf die Einkaufsliste** (der Schalter `Einkaufsliste`, standardmäßig aus). Drückst du bei einer Dose mit gesetztem Häkchen **Behälter leeren**, wird ihr Inhalt auf die Liste gesetzt, z. B. „Basmati“.

- **Marke und Packung:** Sind sie bekannt (z. B. nach einem [Strichcode-Scan](containers.md#dosen-befüllen)), kommen sie mit auf die Liste: „Haferflocken (Kölln, 500 g)“. Ein offenes „Haferflocken“ gilt als derselbe Eintrag und kommt nicht doppelt. Abschaltbar in den Einstellungen; bei mehreren Inhalten („Salami, Leberwurst“) kommen nur die Namen.
- Nicht alles gehört auf die Liste: Reste wie „Pizza-Reste“ lässt du einfach ohne Häkchen, sie werden nie eingetragen. Die Einstellung gehört zur Dose und bleibt beim Leeren erhalten. So wird Reis immer nachgekauft und Pizza nie.
- Steht ein Eintrag schon offen auf der Liste, wird er nicht doppelt angelegt. Bereits abgehakte Einträge zählen nicht, du kannst dasselbe also erneut einkaufen.
- Ohne gewählte Liste passiert nichts, und das Häkchen ist ausgeblendet. Ist die Liste nicht erreichbar, wird die Dose trotzdem geleert.
- Geplant: auch abgelaufene Dosen einzutragen.

**Mehrere Listen (seit 4.1).** Alles, was Larder auf eine Liste setzt (geleerte Dosen, Mindestbestand, bald leer, Zutaten aus dem Wochenplan, *Mal wieder …?*, 🛒), kommt auf eine dieser Listen:

| Welche Liste | Wo einstellen | Wofür |
|---|---|---|
| **Einkaufsliste (Lebensmittel)** | Konfigurieren | Lebensmittel und Haushaltsartikel ohne eigene Liste |
| **Einkaufsliste für Haushaltsartikel** | Konfigurieren (optional) | Haushaltsartikel; leer = die Lebensmittel-Liste |
| **Einkaufsliste für Medikamente** (seit 4.4) | Konfigurieren (optional) | Medikamente; leer = die Lebensmittel-Liste |
| **Einkaufsliste für Genuss / Hobby** (seit 7.13) | Konfigurieren (optional) | was in einem [Genuss-Bereich](containers.md#genuss--hobby) liegt oder zuletzt lag; leer = die Liste wie bisher. Auf **🛒 Einkaufen** sehen sie nur, wer Genuss-Bereiche sehen darf |
| **Liste je Produkt** | auf der Karte (**Einkaufsliste**) oder im Anlegen-Dialog | dieses Produkt, z. B. *Metzger* für Leberkäse oder *Apotheke* für Pflaster; gemerkt nach Produktname, die nächste Packung landet also auch dort. **Standardliste** stellt zurück |

*Eingekauft – in den Vorrat?* beobachtet jede Liste, auf die Larder geschrieben hat, und *Marke und Packung mit auf die Einkaufsliste* gilt für alle. Wird eine gewählte Liste aus Home Assistant entfernt, nimmt das Produkt wieder die Standardliste.

### Abteilungen im Laden

Seit 4.7 gehört jedes Produkt zu einer **Abteilung**: 🥦 Obst & Gemüse, 🥖 Brot & Backwaren, 🥩 Fleisch, Wurst & Fisch, 🧀 Kühlregal, 🫙 Öl, Soßen & Trockenware, 🍝 Nudeln & Reis, 🥫 Konserven, 🧁 Backen (Mehl, Zucker …), 🧂 Gewürze, 🌏 Internationale Küche (Asia, Osteuropa, Türkei …), ☕ Frühstück & Kaffee, 🍫 Süßes & Snacks, 🥤 Getränke, 🧊 Tiefkühl, 🧴 Drogerie & Haushalt, 💊 Apotheke, 🛒 Sonstiges (die sechs nach Trockenware und *Süßes & Snacks* gibt es seit 6.9; in einer schon gespeicherten Reihenfolge stehen sie hinter ihrer alten Nachbar-Abteilung). Larder schlägt sie nach Art, Zeile der Haltbarkeitstabelle und Stichwörtern vor (Haushaltsartikel → Drogerie, Medikamente → Apotheke, *TK-* → Tiefkühl, Wasser und Saft → Getränke, Mehl und Zucker → Backen, Kokosmilch und Pelmeni → Internationale Küche); **Abteilung** auf der Karte eines Produkts überschreibt das, gemerkt nach Produktname, **Automatisch** stellt zurück.

Der [Einkaufsmodus](#einkaufsmodus) zeigt alle Listen nach Abteilungen in deiner Reihenfolge – so folgt er deinem Weg durch den Laden; selbst eingetippte Einträge werden nach ihrem Namen mit einsortiert. Die Reihenfolge stellst du einmal unter **Mehr → 🏪 Abteilungen** (Administratoren) mit ↑ und ↓ ein. Seit 6.9 legst du dort auch **eigene Abteilungen** an (z. B. *Bio-Ecke*), benennst sie mit ✏️ um oder löschst sie mit ✕; sie stehen dann in der Reihenfolge, bei den Läden und in der Auswahl **Abteilung** auf der Karte. Wird eine gelöscht, bekommen ihre Produkte wieder den Vorschlag. Auf der To-do-Liste selbst kommen neue Einträge einfach ans Ende (bis 5.3.3 hat Larder sie hinter ihre Abteilung geschoben; das brauchte einen Zugriff auf die Liste über die öffentlichen Aktionen von Home Assistant hinaus und entfällt deshalb).

### Einkaufsmodus

Die Seite **🛒 Einkaufen** *ist* der Einkaufsmodus – es gibt keinen eigenen Schalter. **🛒 Einkaufen** in der Leiste unten (seit 5.0, mit der Zahl der offenen Einträge) zeigt alle Listen, auf die Larder schreibt, nach [Abteilungen](#abteilungen-im-laden) in deiner Reihenfolge. **Abhaken** erledigt zweierlei: Der Eintrag wird auf seiner To-do-Liste abgehakt und kommt **gleich in den Vorrat**, an seinen üblichen Ort, mit Marke, Packung und Preis, soweit bekannt, und so vielen Packungen, wie Larder bestellt hat (*→ Vorratskammer · Regal (+2)*). Was Larder noch nicht kennt (*unbekannt – unten anlegen*), wird gesammelt: **＋ n neue Artikel anlegen** öffnet den Packungs-Dialog mit den Namen, Haushaltswaren (laut Produktdatenbanken) getrennt als Haushaltsartikel. *Eingekauft – in den Vorrat?* bietet sie nicht noch einmal an. Seit 6.10 stehen unter **Auf die Liste …** Chips **Schnell dazu** mit dem, was ihr oft kauft oder zuletzt gestrichen oder eingeräumt habt (ohne was schon auf der Liste steht); beim Tippen schlägt das Feld deine Produkte vor. Eine eingefügte Liste (z. B. aus einem Chat) wird **ein Eintrag je Zeile**, mit Vorschau zum Weghaken. Antippen eines Eintrags öffnet **Menge und Notiz** (*2×*, *laktosefrei*); *2×* legt beim Abhaken zwei Packungen in den Vorrat. Listen, die keine Beschreibung speichern, bekommen die Notiz in Klammern hinter den Namen – ähnliche Produkte wie *Milch* und *Fettarme Milch* bleiben immer getrennt. Oben steht die **Summe**: *ca. 19,24 € offen · 5,37 € im Korb · 1 ohne Preis* (mit den Preisen des gewählten Ladens, sonst den zuletzt bezahlten). Seit 6.9.3 streicht **✕** rechts neben einem Eintrag ihn von seiner Liste, ohne dass etwas in den Vorrat kommt (z. B. wenn du es doch nicht brauchst); **Rückgängig** in der Meldung setzt ihn wieder drauf. Hat das Produkt einen Mindestbestand, kommt es wieder auf die Liste, sobald es knapp wird. Seit 6.9 aktualisiert sich die Seite selbst, sobald sich eine Liste woanders ändert; **Bestellung vorbereiten**, **Wiederkehrend** und **Aktualisieren** stehen unter **⋯ Mehr**. Seit 6.7 sagt nach dem Abhaken eine kurze Meldung, wohin es kam (*Milch → Vorratskammer · Regal*), mit **Rückgängig**: Der Eintrag ist wieder offen und die Packung wieder aus dem Vorrat. Oben setzt **Auf die Liste …** etwas direkt auf die Einkaufsliste (seine eigene Liste, sonst die Standardliste; nichts doppelt). Seit 6.29 steht die Liste oben: der Erklärsatz kommt nur bei den ersten drei Besuchen, **🏪 Laden · gemeinsam einkaufen · Vorlagen** ist eine eingeklappte Zeile, und Unbekanntes wird zu Hause beim Einräumen angelegt statt im Laden.

**Nach Laden (seit 5.9).** **📍 Wo bist du?** oben: *Überall* oder einer deiner Läden (**＋ Geschäft** legt einen an; die Wahl merkt sich das Gerät). In einem Laden zeigt die Seite, was du dort schon gekauft hast, und alles ohne bekannten Laden; was du bisher nur woanders gekauft hast, steht zugeklappt am Ende (*Woanders gekauft – bisher nicht bei Aldi*). **🏪 Abteilungen bei …** gibt dem Laden eine eigene Reihenfolge der Abteilungen (zurück mit *Allgemeine Reihenfolge*). Bei *Überall* steht unter jedem Eintrag der günstigste Laden (*💶 Aldi*). Wo ein Produkt gekauft wurde, kommt vom **Preis**: der Laden vom [Kassenbon](gut-zu-wissen.md#einlagern-überall-dieselben-regeln) (die KI liest ihn aus dem Kopf des Bons, du kannst ihn vor dem Anlegen korrigieren) oder der Preis, den du im Einkaufsmodus bei gewähltem Laden einträgst. Bestands- und Produktansicht zeigen **🏪 Preise je Laden**, den günstigsten zuerst, und der Preisverlauf nennt den Laden.

**Reihenfolge lernen (seit 7.18).** Ist ein Laden gewählt, merkt sich Larder, in welcher Reihenfolge du die Abteilungen abhakst (nur die Abteilungen, die letzten 8 Einkäufe). Sind sich mindestens drei Einkäufe einig, dass eine andere Reihenfolge besser passt, fragt die Seite: *🧭 Bei Rewe hakst du anders ab … Übernehmen?* Ohne dein Ja ändert sich nichts, ein Nein vergisst die Einkäufe. Von Hand sortieren geht weiter unter **🏪 Abteilungen bei …**; danach lernt Larder neu.

**Für welches Gericht (seit 7.18).** Einträge aus dem Wochenplan zeigen, wofür sie sind: *🍽 für Lasagne (Mi), Suppe (Fr)* – auch in der Antwort von `larder.get_shopping_list` (`for`). Verschiebst du ein Gericht, stimmt der Tag sofort. Löschst du es, verschwindet, was nur dafür auf der Liste stand; brauchen es noch andere Gerichte, sinkt die Menge. Schon Gekauftes, von dir geänderte Einträge und alles, was vorher auf der Liste stand, bleiben unberührt. Drückst du **🛒 Einkaufsliste für die Woche** noch einmal, passt Larder die Menge seiner Einträge an neue Gerichte an.

**Im Laden scannen, Preis und MHD beim Abhaken, Einräumen** (seit 4.11):
- **📷 Scannen** (Home-Assistant-App): den Strichcode im Laden scannen. Der passende Eintrag auf der Liste wird abgehakt und kommt in den Vorrat; ein bekanntes Produkt, das nicht auf der Liste steht, kommt trotzdem in den Vorrat (*Gescannt, nicht auf der Liste*); ein unbekanntes wird mit seinem Namen aus Open Food Facts gesammelt.
- **€ / MHD** neben einem abgehakten Eintrag: **Preis** (kommt in den Preisverlauf) und **MHD** eintragen. Ist die Packung zu einem Eintrag mit weiteren Packungen dazugekommen, bekommt sie einen eigenen, damit die anderen ihr Datum behalten.
- **📥 Einräumen** öffnet die drei Wege zum Einräumen, darunter **🧾 Kassenbon oder Rechnung**; liest stattdessen einen Kassenbon (siehe [Packungen](containers.md#beutel-und-packungen)).

### Ohne Verbindung

Kein Netz im Laden? Seit 7.32 bleibt die Einkaufsliste sichtbar und du hakst weiter ab:

- Abgehaktes zeigt **⏳**, oben steht, wie viele Häkchen warten. Nochmal antippen nimmt den Haken zurück.
- Die Häkchen bleiben auf dem Gerät gespeichert, auch wenn du die Seite schließt. Sobald die Verbindung wieder da ist, holt Larder sie nach – oder du tippst auf **Jetzt senden**.
- **Nichts wird doppelt gebucht.** Hat jemand anderes den Eintrag inzwischen abgehakt, passiert nichts weiter.
- Was nicht klappt, nennt Larder unter **Beim Nachholen aufgefallen**: Der Eintrag stand nicht mehr auf der Liste, Larder kennt das Produkt noch nicht, oder die Liste ließ sich nicht ändern. Es bleibt stehen, bis du es bestätigst.

**Grenze:** Larder muss schon offen sein, bevor das Netz weg ist – ohne Verbindung lädt Home Assistant selbst nicht. Öffne die Einkaufsliste also vor dem Laden. Alles andere (hinzufügen, streichen, scannen) braucht weiter eine Verbindung.

### An der Kasse

Seit 7.3 (Block 88) hilft Larder auch im Laden selbst.

**💳 Kundenkarten** (**Mehr → 💳 Kundenkarten** oder im Einkaufsmodus unter **⋯ Mehr**): Name, Laden, Nummer und Strichcode-Art – **EAN-13** (13 Ziffern; fehlt die Prüfziffer, rechnet Larder sie aus), **Code 128** (Ziffern und Buchstaben) oder **QR-Code**. Den Strichcode zeichnet Larder selbst, kein fremder Dienst sieht die Nummer. Statt einer Nummer geht auch das **Bild einer anderen Integration**: Liefert z. B. [ha-lidl](https://github.com/FaserF/ha-lidl) oder [ha-rewe](https://github.com/FaserF/ha-rewe) den QR-Code deiner Kundenkarte als Bild-Entität, wählst du sie aus – die Karte ist dann immer aktuell. Optional die **Zone** des Ladens: Bist du dort, zeigt die Kasse diese Karte. Die Karten gelten für den ganzen Haushalt. Online-Kundenprogramme (Kaufland Card, Lidl Plus, Payback …) haben keine offizielle Schnittstelle; Larder liest deshalb nur, was eine solche Integration in Home Assistant bereitstellt.

**💳 Kasse** in der Leiste des Einkaufsmodus öffnet die **Kassen-Ansicht**: die Karte des gewählten Ladens groß als Strichcode und alle **gültigen Gutscheine** dieses Ladens, der zuerst ablaufende vorne – zum Wischen. **✓ Eingelöst** oder ein **Teilbetrag** bucht den Gutschein direkt dort. Den Code eines Gutscheins sehen nur Administratoren (wie bisher), dann auch als Strichcode. Tipp: Bildschirm hell stellen.

**⏭ Nicht bekommen** neben einem Eintrag: **Beim nächsten Einkauf** lässt ihn auf der Liste und blendet ihn für heute aus (*Nicht bekommen – nächstes Mal*, mit **Zurückholen**); **In einem anderen Laden holen** merkt sich den Laden – dort steht er auf der Liste, anderswo unter *Woanders*. Fehlt ein Produkt in einem Laden öfter (zweimal in 90 Tagen), steht dabei *⚠ fehlt hier oft (2×) – dm?*.

**Summe und Kassenbon:** Die Summe oben nennt jetzt auch, **was keinen Preis hat** (antippen). Larder merkt sich die erwartete Summe des Ladens für den Tag; liest du danach den [Kassenbon](gut-zu-wissen.md#einlagern-überall-dieselben-regeln), steht oben *🧾 Bon: 23,40 € · erwartet ca. 21,80 € (+1,60 €)*.

**📤 Liste teilen** (**⋯ Mehr**): die offenen Einträge nach Abteilungen, mit Menge und Notiz, als Text – über **📤 Teilen** an WhatsApp, Nachrichten oder Mail, oder **📋 Kopieren**. Für jemanden ohne Home Assistant.

### Angebote

Seit 7.11. Larder holt selbst keine Prospekte ab. Es liest nur Sensoren anderer Integrationen, die du in den Einstellungen unter **Angebote, Coupons und Kassenbons** wählst – z. B. das *Angebote*-Attribut von ha-rewe oder ha-lidl oder einen eigenen [REST-Sensor](https://www.home-assistant.io/integrations/sensor.rest/). Gelesen wird die erste Liste in den Attributen: Titel, Preis, Normalpreis, Kategorie, gültig bis, Marke (deutsche und englische Namen wie `title`, `name`, `price`, `regular_price`, `old_price`, `valid_until`). Ist ein Sensor nicht verfügbar, gibt es einfach keine Angebote.

- **Auf der Einkaufsliste:** Ein Eintrag mit passendem Angebot zeigt *🏷 bei Lidl 0,99 € statt 1,49 €* (das günstigste). Larder vergleicht vorsichtig Wort für Wort: *Butter* passt zu *Kerrygold Süßrahmbutter*, *Milch* nicht zu *Milchschokolade*. **✕** daneben sagt „passt nicht“ – dieses Angebot kommt für das Produkt 30 Tage nicht wieder. **🏷 Nur Angebote** zeigt nur die Einträge mit Angebot.
- **🏷 Angebote für euch:** unter der Liste die Angebote für Produkte unter dem Mindestbestand und für oft Gekauftes (mindestens zweimal in 60 Tagen eingeräumt), mit **＋ Liste**.
- **Push:** Der Blueprint **Larder – offers we need** schickt einmal am Tag eine Push, wenn etwas davon im Angebot ist – jedes Produkt höchstens einmal pro Woche: *Butter: 🏷 bei REWE 1,79 € statt 2,49 € – nur noch 1 da*. Hält ein Produkt lange (MHD mindestens zwei Monate) und wird es regelmäßig verbraucht, steht dabei *Vorrat lohnt sich: 7 reichen bei eurem Verbrauch etwa 3 Monate*. Für eigene Automationen: Aktion `larder.get_offers`.
- **Per Sprache:** *Was ist diese Woche im Angebot, das wir brauchen?* und *Ist Butter im Angebot?*
- **Coupons** (Coupon-Sensoren, z. B. ha-lidl): stehen in der Kassen-Ansicht des Ladens mit *✓ aktiviert* oder *nicht aktiviert – in der App aktivieren*.
- **Neuer Kassenbon** (Kassenbon-Sensoren, z. B. der letzte Einkauf von ha-lidl): Ändert sich der Sensor, fragt eine Benachrichtigung *Lidl-Einkauf 23,40 € – jetzt einräumen?* mit Link zu **📥 Einräumen**; Automationen bekommen das Ereignis `larder_receipt_detected` (entity_id, shop, total).

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Foffer_alerts.yaml)

### Online-Bestellung

Seit 6.6 hilft **Einkaufen → 📦 Bestellung vorbereiten** bei einer Online-Bestellung (REWE, Lieferdienste): **Liefertag** eintragen, Larder listet, was bis zur übernächsten Lieferung ausgeht (nach Verbrauch, Liefertag + Vorlauf aus den Einstellungen) und was unter dem Mindestbestand ist, mit Anzahl – *8× Milch · reicht noch 2 Tage*. **📋 Kopieren** legt die Liste in die Zwischenablage für die App des Ladens, **🛒 Auf die Einkaufsliste** setzt sie dort drauf. **Liefertag merken** behält den Tag: Der Blueprint **Larder – delivery day** schickt dann morgens eine Push, deren Knopf **📥 Einräumen** öffnet – danach die Liste für Preis und MHD. Ist der Tag vorbei, wird er vergessen. Es wird weder E-Mail noch ein Konto beim Laden gelesen. Dienst `larder.get_delivery`.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fdelivery_day.yaml)

### Gemeinsam einkaufen

Seit 6.20, alles auf der Seite **🛒 Einkaufen**:

- **📋 Vorlagen** (unter **⋯ Mehr**): feste Sets wie *Grillen* oder *Pizza-Abend*, ein Eintrag pro Zeile; **Offene Einträge übernehmen** füllt die Vorlage aus der aktuellen Liste. Die Vorlagen stehen dann als Chips neben **📣 Ich gehe einkaufen** – ein Tipp setzt alles auf die Liste (jeden Eintrag auf seine eigene Liste), nur was noch nicht drauf steht.
- **📣 Ich gehe einkaufen** sagt dem Haushalt Bescheid: *Yan ist bei Rewe – fehlt noch was?* (mit dem gewählten Laden). Den Text bekommen alle, die der Blueprint **Larder – shopping started** fragt (eine Automation je Person; wer losgeht, wird nicht gefragt). Was die anderen dann auf die Liste setzen, erscheint bei dir sofort. Ereignis `larder_shopping_started` (Person, Laden, Zahl der offenen Einträge) für eigene Automationen.
- **🏁 Einkauf fertig** (seit 7.17) erscheint, sobald etwas abgehakt ist: Die Liste fängt neu an, und Automationen bekommen `larder_shopping_done` mit Laden, Anzahl und Summe ([Referenz](reference.md#dienste-und-ereignisse)). Gezählt wird, was auf diesem Gerät abgehakt wurde.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fshopping_started.yaml)

- **Erinnerung im Laden:** Der Blueprint **Larder – reminder at the store** schickt eine Push, sobald jemand die **Zone** eines Ladens betritt (*Einstellungen → Bereiche, Labels & Zonen → Zonen*): was dort noch offen ist, in der Reihenfolge der Abteilungen dieses Ladens; was du bisher nur woanders gekauft hast, fehlt. Ohne offene Einträge kommt nichts. Der Name des Ladens ist der der Zone oder ein eigener (wie unter **📍 Wo bist du?**). Keine zusätzlichen Sensoren – der Standort der Home-Assistant-App reicht. Dienst `larder.get_shopping_list`.

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fstore_reminder.yaml)

### Wiederkehrende Einkäufe

Was du regelmäßig kaufst, aber nicht zählst, kommt von selbst auf die Liste: **🔁 Wiederkehrend** auf der Einkaufen-Seite. Name, **Wochentage** (z. B. *Fr* für die Wasserkiste) oder **alle n Tage** (Milch alle 3 Tage) und optional eine Liste. Larder trägt es morgens um 8 Uhr ein, nie doppelt, solange noch einer offen ist.

<p align="center">
<img src="../images/dashboard-shopping-de.png" width="250" alt="Einkaufsmodus">
<img src="../images/dashboard-recurring-de.png" width="250" alt="Wiederkehrende Einkäufe">
</p>

## Notvorrat

**Mehr → 🛟 Notvorrat** vergleicht den Bestand mit dem Beispielvorrat des Bundesamts für Bevölkerungsschutz und Katastrophenhilfe (BBK) für 10 Tage: pro Person 20 l Getränke, 3,5 kg Getreide, Brot, Kartoffeln, Nudeln und Reis, 4 kg Gemüse und Hülsenfrüchte, 2,5 kg Obst und Nüsse, 2,6 kg Milch und Milchprodukte, 1,5 kg Fisch, Fleisch und Eier sowie 0,36 kg Fette und Öle. Darunter prüft er am Namen Kerzen oder Taschenlampe, Batterien, Radio, Klopapier, Seife, Verbandskasten, Schmerzmittel, Fieberthermometer und Desinfektionsmittel.

**🔄 Rotieren (seit 7.24):** Oben steht, was vom Notvorrat in den nächsten drei Monaten abläuft – *Thunfisch, bis 10. Januar*. **🍳** macht Rezeptideen damit, **🛒** setzt es wieder auf die Einkaufsliste. *Fehlt sonst im Notvorrat* heißt: Ohne diese Packung liegt die Gruppe unter der Empfehlung. Läuft etwas innerhalb eines Monats ab, erinnert auch die Startseite. Gezählt wird nur Haltbares: nichts aus Kühl- oder Gefrierschrank, nichts Angebrochenes, nichts Frisches. Für Automationen steht dasselbe im Attribut `rotate` von `sensor.larder_supply_days`.

- **Personen** und **Tage** sind Einstellungen (Standard 2 Personen, 10 Tage); die Mengen rechnen sich mit. Der Check lässt sich ausschalten.
- Gezählt wird, was eine Mengenangabe hat: eine Packungsgröße wie *500 g* oder *6 x 1,5 l* (mal Anzahl Packungen), Dosen in Gramm oder Millilitern, Portionen mit 300 g. Einträge ohne Menge stehen als *+ n ohne Mengenangabe* dabei, das Ergebnis ist also eine Untergrenze.
- Die Seite sagt, für wie viele Tage der Vorrat reicht (die schwächste Gruppe entscheidet), und bietet für jede Lücke **🛒**: *Mineralwasser*, *Gemüsekonserven*, *Kerzen* … kommen auf die Lebensmittel-, Haushalts- oder Apotheken-Liste.

<p align="center">
<img src="../images/dashboard-supply-de.png" width="250" alt="Notvorrat">
<img src="../images/dashboard-sections-de.png" width="250" alt="Abteilungen im Laden">
</p>

## MHD im Kalender

Unter Einstellungen → Geräte & Dienste → **Larder** → **Konfigurieren** kannst du einen vorhandenen **Kalender** wählen (Google, *Lokaler Kalender* …). Jede Dose bekommt dann einen Ganztags-Termin „MHD: Pizza“ am Tag des MHD. Der Termin wird angelegt, sobald ein Datum gesetzt ist, verschoben, wenn sich Datum oder Inhalt ändern, und gelöscht, wenn das Datum gelöscht, die Dose geleert oder entfernt oder ein anderer Kalender gewählt wird. Eigene Termine werden an einer Kennung in der Beschreibung erkannt, andere Termine werden nie angefasst.

**Aufräumen.** Bei jedem Start und beim Speichern der Einstellungen prüft Larder den ganzen Kalender, behält pro Dose genau einen Termin und entfernt Doppelte. Der Dienst `larder.rebuild_calendar` macht das auf Knopfdruck und entfernt zusätzlich Termine von Dosen, die es nicht mehr gibt. Mit `include_unmarked: true` werden außerdem Termine „MHD: …“ / „Best before: …“ ohne Larder-Kennung entfernt (für Kalender, die die Beschreibung verwerfen) und neu angelegt.

Der Kalender muss Termine anlegen **und** löschen können. Reine Lese-Kalender (z. B. ein iCal-Link) gehen nicht und werden beim Speichern der Einstellungen abgelehnt; die Integration *Lokaler Kalender* ist eine gute Wahl, wenn du keinen anderen hast. **CalDAV** (iCloud, Nextcloud …) geht seit 4.10.3 nicht mehr: Der CalDAV-Kalender von Home Assistant kann nur Termine anlegen, und Larder nutzt nur noch die Kalenderfunktionen von Home Assistant (vorher griff es auf die eigene Verbindung der CalDAV-Integration zu, was für den HACS-Standardkatalog nicht erlaubt ist). Früher geschriebene Termine bleiben in diesem Kalender; lösche sie dort bei Bedarf.
