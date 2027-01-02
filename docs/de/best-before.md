# MHD-Schätzung

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/best-before.md)

<!-- toc -->
- **[Die Tabelle](#die-tabelle)**: [Das MHD ist kein Wegwerfdatum](#das-mhd-ist-kein-wegwerfdatum) · [Welche Zeile zählt](#welche-zeile-zählt)
- **[KI (optional)](#ki-optional)**: [Wer die KI nutzen darf](#wer-die-ki-nutzen-darf)
- **[Benutzen](#benutzen)**
- **[Gemerkte Haltbarkeiten verwalten](#gemerkte-haltbarkeiten-verwalten)**
- **[MHD kurz erklärt](#mhd-kurz-erklärt)**
- **[Weniger wegwerfen](#weniger-wegwerfen)**
- **[Sicher lagern: Verbrauchsdatum, aufgetaut, nicht wieder einfrieren](#sicher-lagern-verbrauchsdatum-aufgetaut-nicht-wieder-einfrieren)**
<!-- /toc -->

Die Integration kann dir ein Mindesthaltbarkeitsdatum vorschlagen. Es gibt zwei Quellen, und du entscheidest, welche genutzt wird (Einstellungen → Geräte & Dienste → **Larder** → **Konfigurieren**):

| Modus | Was passiert |
|---|---|
| **Aus** | Keine Schätzung, der Button ist ausgeblendet. |
| **Nur Tabelle** (Standard) | Eine eingebaute Haltbarkeits-Tabelle. Funktioniert offline, braucht keinen KI-Dienst und kostet nichts. |
| **Tabelle, sonst KI** | Zuerst die Tabelle. Hat sie zum Inhalt keinen Eintrag oder kann den Ort nicht einordnen, wird die KI gefragt. |
| **Nur KI** | Immer die KI (braucht die Integration *AI Task*, siehe unten). |

Von dir korrigierte Werte haben immer Vorrang (siehe „Merken“).

## Die Tabelle

Über 70 Einträge für gängige Lebensmittel: Gerichte und Reste, Suppen, rohes Fleisch, Fisch, Wurst, Milchprodukte, Käse, Eier, Obst und Gemüse, Brot und Kuchen, Nudeln, Reis, Mehl, Nüsse, Kaffee, Tee, Gewürze und mehr. Zu jedem Eintrag kennt sie die Haltbarkeit im **Kühlschrank**, im **0-Grad-Fach**, im **Gefrierschrank** und im **Vorrat**. Gehört ein Lebensmittel nicht an einen Ort (z. B. Salat in den Gefrierschrank oder rohes Fleisch in den Vorrat), sagt sie das und denkt sich **kein** Datum aus.

So wird ein Behälter zugeordnet:

- **Inhalt:** über Stichwörter auf Deutsch und Englisch, z. B. „Tomatensuppe“, „Penne“, „leftover chicken curry“. Der genaueste Treffer gewinnt („gekochte Eier“ schlägt „Eier“), die Reihenfolge der Wörter ist egal („Eier gekocht“ = „gekochte Eier“), und bei zusammengesetzten Wörtern zählt das Grundwort („Butterkekse“ sind Kekse, „Lachsfilet“ ist Fisch). Wird die Tabelle verbessert, werden gemerkte Tabellenwerte beim nächsten Gebrauch neu berechnet; deine eigenen Korrekturen bleiben. Bereits gesetzte MHDs an den Behältern ändern sich nicht: bei Bedarf neu schätzen (mit *Überschreiben*).
- **Lagerort:** aus dem Ort. Zuerst ein Temperatursensor am Ort, dann die Zeile `Storage` oder `Temperature` im [Orts-Label](areas.md#vorlage-für-das-bereichs-label), dann eine Temperatur im Label oder im Name des Ortsn (z. B. „ca. -18 °C“), dann Wörter wie *Kühlschrank*, *0-Grad-Fach*, *Gefrierschrank*, *Gefrierfach* (etwas weniger kalt, daher kürzer), *Vorrat*, *Keller*. Kann sie den Ort nicht einordnen, sagt sie es, statt zu raten.
- **Vakuum** verlängert die Zeit (rund +30 % gekühlt, +50 % im Gefrierschrank und im Vorrat). Leicht verderbliche Speisen im Kühlschrank (Hack, Fisch, Wurst, Reste, Weichkäse, …) bekommen **keinen** Bonus, denn Vakuum macht sie nicht sicherer.

**Nach dem Öffnen (seit 5.5).** Für gekaufte Produkte kennt die Tabelle auch, wie lange sie **angebrochen** halten, nach dem **USDA FoodKeeper** (*refrigerated after opening* / *pantry after opening*; bei einer Spanne der untere Wert): Ketchup, Chili- und Cocktailsoße 6 Monate im Kühlschrank (1 Monat im Vorrat), Senf 1 Jahr, Mayonnaise 2 Monate, Sojasoße 1 Monat, Worcestershiresoße 1 Jahr, Grillsoße 4 Monate, scharfe Soße 6 Monate, Dressing aus der Flasche 1 Monat, Meerrettich 3 Monate, Hoisin- und Austernsoße 3 Monate, Oliven 2 Wochen, Gewürzgurken 1 Monat, Marmelade 6 Monate, Erdnussbutter 3 Monate, Fischkonserven 3 Tage, Milch, Saft, Joghurt und Weichkäse 1 Woche, Hartkäse 3 Wochen, Aufschnitt 3 Tage. **Geöffnet** auf einer Karte und **Anbrechen** bei einer Packung nehmen diese Werte für den Ort (ab heute, nie länger als das aufgedruckte MHD); der Tipp nennt die Quelle. Ohne Wert wird die KI ausdrücklich nach der Zeit *nach dem Öffnen* gefragt (Modus Tabelle + KI oder KI), erst danach gilt *Haltbarkeit nach dem Öffnen* aus den Einstellungen. Produkte, die angebrochen kalt gehören (z. B. Mayonnaise), bekommen im Vorrat kein Datum. Frisches und Reste nutzen die normalen Werte.

**Von der Packung (seit 5.7).** Viele Packungen drucken *nach dem Öffnen innerhalb von 4 Wochen verbrauchen*. In der [Produktansicht](dashboard.md#produktverlauf) speichert **🔓 Nach dem Öffnen verbrauchen innerhalb von … Tagen** das für **genau dieses Produkt** (z. B. nur *Heinz Ketchup Zero*, nie zugleich für *Heinz Ketchup*); **📷** lässt die KI es vom Foto des Etiketts lesen. **Geöffnet** und **Anbrechen** nehmen dann diesen Wert vor der Tabelle, der Tipp sagt *laut Packung*.

**Eigene Lagerdauer (seit 5.8).** Für Selbstgemachtes oder Eingemachtes (Omas Marmelade) hat die Produktansicht **📦 Eigene Lagerdauer (Tage)** für Kühlschrank, Gefrierschrank und Vorrat – auch für Dinge, die nur in Behältern liegen. Sie gilt für **genau dieses Produkt** an dieser Art von Ort (das 0-Grad-Fach nimmt den Kühlschrank-Wert), vor der Tabelle; der Tipp sagt *Eigene Lagerdauer*.

**Quellen (seit 5.6).** Jede Zeile nennt, woher ihre Werte kommen; Tipp und [gemerkte Haltbarkeiten](#gemerkte-haltbarkeiten-verwalten) zeigen es an: die **USDA-FSIS Cold Food Storage Chart** (Gerichte und Reste, Suppen, fertige Salate, Fleisch, Geflügel, Fisch, Aufschnitt, rohe Bratwurst, Speck, Eier), der **USDA FoodKeeper** (Milch, Joghurt, Sahne, Butter, Käse, Saft, Salat, Pilze, Soßen und Marmelade) und **Lagertabellen der US-Extension-Dienste auf USDA-Basis** (Beeren, Zitrusfrüchte, Äpfel, Kartoffeln und Zwiebeln, getrocknete Hülsenfrüchte, Wild). Seit 5.7 auch deutsche Verbraucherinfos: gekochter Reis 1 Tag im Kühlschrank (Verbraucherzentrale / DGE, wegen *Bacillus cereus*), Eier nach FSIS und Verbraucherzentrale (MHD 28 Tage nach dem Legen, einmal gekühlt gekühlt lassen). Bei einer Spanne gilt der untere Wert, z. B. Steak 3 Tage im Kühlschrank (FSIS: 3 bis 5) und 4 Monate eingefroren (4 bis 12). Zeilen ohne bestätigte Quelle (z. B. Brot, Kuchen, Nudeln, Kaffee, Gewürze) sagen das: *ohne bestätigte Quelle – vorsichtige Schätzung von Larder*. Das 0-Grad-Fach hat keine eigene Quelle und bekommt etwas mehr als der Kühlschrank.

**Dosen, Gläser, H-Milch und Trockenes (seit 7.29).** *Gehackte Tomaten*, *Kidneybohnen*, *Mais (Dose)*, *Apfelmus*, *H-Milch*, *Pilze getrocknet*, *Tütensuppe* und *Knäckebrot* haben eigene Zeilen. Larder erkennt sie am Namen (auch an *Dose*, *im Glas*, *H-*, *haltbar*, *getrocknet*) oder an der Kategorie aus Open Food Facts. Geschlossen im Vorrat: Gemüse, Fleisch und Suppen 2 Jahre, Tomaten und Obst 1 Jahr, H-Milch 90 Tage. Geöffnet im Kühlschrank: 3 bis 5 Tage. Umgefüllt in einen Behälter oder angebrochen schätzt Larder dafür im Vorratsschrank kein Datum – das hält nur in der geschlossenen Packung. Das aufgedruckte MHD geht immer vor; gesetzte Daten, eigene Werte und von Hand gewählte Zeilen bleiben.

**Geschlossen oder geöffnet (seit 7.33).** Eine geschlossene Packung, die keine Kühlung braucht (Dose, Marmelade, Ketchup, Senf, H-Milch, Limonade …), behält auch im Kühlschrank ihre lange Haltbarkeit. Sobald du sie als geöffnet markierst, gilt der kurze Wert. Lebensmittel, die es auch gekühlt zu kaufen gibt (z. B. Tortellini, Oliven), bleiben beim vorsichtigen Wert.

**Getränke (seit 7.33):**

| Getränk | geschlossen im Vorrat | geschlossen im Kühlschrank | geöffnet | Quelle |
|---|---|---|---|---|
| Pflanzendrink | 90 Tage | 7 Tage | 7 Tage | ÖKO-TEST, USDA FoodKeeper |
| Saft, Nektar | 180 Tage | 21 Tage | 7 Tage | Verbraucherzentrale, USDA FoodKeeper |
| Smoothie, frisch gepresster Saft | – | 7 Tage | 7 Tage | USDA FoodKeeper |
| Limonade, Cola, Schorle | 240 Tage | 240 Tage | 2 Tage | Clemson Extension, geöffnet USDA FoodKeeper |
| Mineralwasser | 2 Jahre | 2 Jahre | 3 Tage | Clemson Extension, geöffnet Schätzung von Larder |
| Bier, Radler | 180 Tage | 180 Tage | 1 Tag | Schätzung von Larder |

Säfte und Pflanzendrinks gibt es gekühlt und ungekühlt zu kaufen. Im Kühlschrank nimmt Larder deshalb den kurzen Wert der gekühlten Ware und sagt im Tipp dazu, dass sonst das aufgedruckte Datum gilt.

### Das MHD ist kein Wegwerfdatum

Seit 7.33 steht bei geschlossenen Dosen, Gläsern, Trockenem und haltbaren Getränken nach dem Datum **MHD … vorbei** statt *abgelaufen*, und der Dialog sagt, worauf du achten solltest:

- **Dosen und Gläser:** unbeschädigt oft noch Jahre gut. Nicht mehr essen bei gewölbtem Deckel, starken Knicken oder Dellen oder ungewohntem Aussehen und Geruch ([Verbraucherzentrale](https://www.verbraucherzentrale.de/wissen/lebensmittel/auswaehlen-zubereiten-aufbewahren/konserven-haltbarkeit-und-lagerung-58933)).
- **Trockenes:** ansehen und riechen (Motten, Schimmel, ranzig). Vollkorn hält kürzer; bei Eiernudeln zeigt Larder den Hinweis nicht (Stiftung Warentest).
- **Getränke:** ansehen, riechen, probieren (Arbeiterkammer Oberösterreich).

Den Hinweis gibt es **nie** bei Lebensmitteln mit Verbrauchsdatum, bei gekühlter Ware, geöffneten Packungen und umgefüllten Behältern. Die tägliche Zusammenfassung sagt dann „oft noch gut – prüfen“ statt „sollte geleert werden“.

Die Werte sind bewusst vorsichtig gewählt. Es sind Faustwerte für zu Hause, **keine Garantie für Lebensmittelsicherheit**. Bei gekauften Produkten ist das aufgedruckte MHD verlässlicher. Schreibe „gekocht“ oder „geöffnet“ in den Inhalt, wenn es darauf ankommt. Ein Wert passt nicht oder ein Lebensmittel fehlt? Die Einträge stehen in `custom_components/larder/shelf_life.py`; Issues und Pull Requests sind willkommen.

### Welche Zeile zählt

Seit 6.3 in dieser Reihenfolge: **deine Wahl** für genau dieses Produkt (Datenpflege *Unbekannt in der Haltbarkeitstabelle* oder **🧭 Art für die Haltbarkeit** in der Produktansicht) → die **Kategorien und Labels von Open Food Facts** eines gescannten Produkts (*Fleischersatz*, *Pflanzendrinks*, *Konfitüren* …; ein *vegan*-Label macht eine „Salami“ pflanzlich) → der **Name** (Stichwörter). Ähnliche Produkte teilen sich nie eine Wahl.

## KI (optional)

Der KI-Modus nutzt die Funktion **AI Task** von Home Assistant und arbeitet deshalb mit dem KI-Dienst, den du dort eingerichtet hast (zum Beispiel Anthropic, OpenAI, Google oder ein lokales Ollama).

1. Richte in Home Assistant einen KI-Dienst mit einer *AI Task* ein (Einstellungen → Geräte & Dienste). Dafür braucht es eine Home-Assistant-Version, die die Integration AI Task enthält.
2. Wähle in den Einstellungen **Tabelle, sonst KI** oder **Nur KI**. Das Feld „KI-Aufgabe“ brauchst du nur, wenn du mehrere eingerichtet hast.

Die KI bekommt den Namen des Orts und versteht deshalb „0-Grad-Fach“ oder „Gefrierschrank“ von selbst. Genauere Hinweise kannst du so mitgeben:

- **Temperatursensor am Ort:** In den Ortseinstellungen lässt sich ein Temperatursensor zuweisen. Hat er einen gültigen Wert, wird er mitgegeben (z. B. die echte Temperatur im Gefrierschrank). Auch die Tabelle nutzt ihn.
- **Label mit Beschreibung:** Weise dem Ort ein Label zu und schreibe einen Hinweis in seine Beschreibung, z. B. „ca. -18 °C, Fleisch und Fisch“, oder nutze die [Vorlage](areas.md#vorlage-für-das-bereichs-label). Name und Beschreibung werden mitgegeben.

Gesendet werden nur der Inhaltstext, der Name des Orts mit seinen Hinweisen, Vakuum Ja/Nein und das Befüll-Datum, und zwar an den KI-Dienst, den du gewählt hast. Je nach Anbieter kann das einen kleinen Betrag kosten. Im Modus „Nur Tabelle“ wird nichts gesendet.

### Wer die KI nutzen darf

Du entscheidest, wer im Haushalt die ✨-Knöpfe bekommt: Einstellungen → Geräte & Dienste → **Larder** → **Konfigurieren** → *Erweitert* → **KI für alle im Haushalt**.

- **Aus** (Standard, weil KI Geld kosten kann): Kassenbon und PDF-Rechnung, Foto vom Einkauf, MHD vom Foto, Inhalt vom Foto, Gutschein vom Foto, ✨ Ideen aus Resten und KI im Wochenplan-Vorschlag gibt es nur für Administratoren.
- **An:** dieselben Knöpfe für alle, die Larder nutzen – zum Beispiel für die Person, die meistens einkauft, aber kein Administrator ist.

Was das Rezeptbuch, die Einstellungen oder die gelernten Haltbarkeiten ändert (Rezept aus Foto, PDF oder Link, 🧠 Haltbarkeiten), bleibt in beiden Fällen bei den Administratoren 🔑. Die MHD-Schätzung beim Befüllen gilt für alle, wie sie eingestellt ist. Automationen und Skripte (etwa `larder.suggest_recipes`) dürfen die KI immer. Larder prüft die Einstellung auch im Hintergrund, nicht nur im Dashboard: Ohne sie lehnt Home Assistant die KI-Anfragen von Nicht-Administratoren ab.

## Benutzen

Stelle **Vakuum** pro Behälter ein und weise jeden Behälter einem **Ort** zu, der den Lagerort beschreibt, z. B. „Kühlschrank“, „0-Grad-Fach“, „Gefrierschrank“ oder „Vorratskammer“. Ohne Ort wird die Schätzung mit einem Hinweis abgelehnt.

Im Dashboard erscheint der Button **MHD schätzen**, sobald ein Inhalt eingetragen und das MHD leer ist. Er zeigt an, woher der Wert stammt: *Tabelle*, *KI* oder *Tabelle, von dir korrigiert* bzw. *KI, von dir korrigiert*, wenn du das Datum danach geändert hast. Den Service kannst du auch in Automationen, Skripten oder den Entwicklerwerkzeugen aufrufen:

```yaml
action: larder.estimate_best_before
target:
  entity_id: date.dose_34ol_best_before
data:
  apply: true       # false: nur den Vorschlag zurückgeben
  overwrite: false  # true: auch schätzen, wenn schon ein Datum gesetzt ist
response_variable: result
```

Das Ergebnis enthält `best_before`, `days`, `tip` (ein kurzer Lagertipp), `source` (`table`, `ai` oder `learned`), `basis` (bei der Tabelle: erkanntes Lebensmittel und Ort), `cached` und `applied`. Gezählt wird ab **Befüllt am** (oder ab heute, wenn das leer ist). **Ein bereits gesetztes MHD wird nie überschrieben**, außer du setzt `overwrite`.

**Merken.** Jedes Ergebnis wird für die Kombination *Inhalt + Ort + Vakuum* gespeichert und nicht erneut berechnet oder abgefragt. Änderst du ein vorgeschlagenes Datum danach selbst, merkt sich die Integration deinen Wert für dieselbe Kombination, und er gewinnt gegen Tabelle und KI. Die Daten liegen in `.storage/larder.estimator` von Home Assistant.

**Grenzen für KI-Werte.** Eine reine KI-Schätzung wird je Lagerort begrenzt (Kühlschrank 60 Tage, 0-°C-Fach 90 Tage, Gefrierschrank 18 Monate, Vorrat 3 Jahre, unbekannter Ort 1 Jahr); der Tipp nennt die Begrenzung. KI-Schätzungen, die du nie korrigiert hast, werden nach 12 Monaten neu abgefragt (ist die KI nicht erreichbar, gilt der alte Wert weiter). Tabellenwerte und deine eigenen Korrekturen werden durch diese Vorgaben nie begrenzt oder erneuert. Eine eigene Grenze pro Ort setzt du im [Orts-Label](areas.md#vorlage-für-das-bereichs-label) (`Max storage: 3 years`); sie gilt für Tabellen- und KI-Werte.

<a id="gemerkte-schätzungen-verwalten"></a>

## Gemerkte Haltbarkeiten verwalten

Administratoren öffnen die Liste im Dashboard über **Mehr → 🧠 Haltbarkeiten (gelernt)**. Sie listet alles, was für eine Kombination aus Inhalt, Ort und Vakuum gemerkt ist, samt Quelle (Tabelle, KI oder von dir korrigiert mit ursprünglicher Quelle). Dort kannst du

- **Tage und Tipp** eines Eintrags ändern (er gilt dann als von dir korrigiert),
- einen Eintrag **löschen**; die nächste Schätzung für diese Kombination wird dann neu berechnet (Tabelle oder KI),
- einen **eigenen Eintrag** für eine Kombination aus Inhalt, Ort und Vakuum hinzufügen.

**Vorschläge aus dem Verlauf.** Larder vergleicht die gemerkten Haltbarkeiten mit dem, was wirklich passiert ist (letzte 12 Monate, aus dem [Verlauf](dashboard.md#export-und-import)):

- mindestens zweimal **vor** dem MHD weggeworfen (und nie spät noch gegessen) → Vorschlag **kürzer**, so lange es wirklich gehalten hat (Median, abgerundet),
- mindestens zweimal **deutlich nach** dem MHD (2 Tage oder mehr) noch gegessen und nie vorher weggeworfen → Vorschlag **länger**, die kürzeste dieser Lagerzeiten, höchstens das Doppelte des bisherigen Werts.

Die Vorschläge stehen oben in der Liste mit **Übernehmen** oder **Ignorieren**; nichts wird von selbst geändert. Ein ignorierter Vorschlag kommt erst wieder, wenn sich der vorgeschlagene Wert ändert. Leerungen ohne Antwort (gegessen / weggeworfen) zählen nicht.

Die eingebaute Tabelle selbst wird hier nicht bearbeitet. Eigene und geänderte Einträge haben nur für genau diese Kombination Vorrang vor ihr.

**Update von 0.5:** War „Per KI schätzen“ an, wird daraus **Nur KI** (wie bisher); war es aus, wird es **Nur Tabelle**.

## MHD kurz erklärt

- **Aufgedruckt oder geschätzt:** Bei Packungen trägst du das aufgedruckte MHD ein (oder 📷 liest es vom Foto); bei Behältern und Beuteln [schätzt](#mhd-schätzung) Larder es aus Inhalt und Lagerort (Tabelle, optional KI) – die Schätzung ersetzt nie ein Datum, das du eingetragen hast.
- **Angebrochen / Aufgetaut** verkürzen das MHD (verlängern nie); eine angebrochene Packung zeigt **🫙 angebrochen seit …**, damit klar ist, warum das Datum kürzer ist als aufgedruckt. Seit 7.24.2 gilt auch jede in Gramm oder Milliliter gezählte Packung als angebrochen, in der weniger als die volle Menge ist. Kennt Larder den Tag nicht, steht nur **🫙 angebrochen** da; das MHD bleibt dann, wie es ist. In Genuss-Orten setzt das Öffnen seit 7.25 nie ein geschätztes MHD, Larder merkt sich nur den Tag.
- **+1 Tag** verschiebt ein Datum von Hand; **MHD +2 Tage** in einer Push macht dasselbe aus der Benachrichtigung.
- Die Tage stehen in Worten: **morgen**, **in 3 Tagen**, **in 2 Monaten**, **seit gestern abgelaufen**.
- **Wo etwas lagert, zählt:** Die Schätzung richtet sich nach der **Lagerung** des Orts (Kühlschrank, 0-°C-Fach, Gefrierschrank, Vorrat). **Mehr → 📍 Orte bearbeiten** zeigt, als was Larder jeden Ort erkannt hat, und lässt dich die Lagerung wählen, wenn nichts erkannt wurde.
- **Unbekanntes Produkt:** Kennt die Haltbarkeitstabelle ein Produkt nicht, steht es in der **Datenpflege**; dort (oder in der Produktansicht unter **🧭 Art für die Haltbarkeit**) wählst du, wie Larder es behandeln soll.
- **Vakuum:** Beim ersten Befüllen fragt Larder, ob ihr ein Vakuumiergerät habt; ohne Gerät sind neue Behälter nicht als vakuumiert vorbelegt (das MHD wäre sonst zu lang).

## Weniger wegwerfen

- **🧊 Einfrieren statt wegwerfen:** Was im Kühlschrank in 2 Tagen abläuft und sich einfrieren lässt, bekommt **🧊 Einfrieren** – auf der Startseiten-Kachel, in der Push und in der Retten-Liste. Es wandert in den Gefrierschrank und bekommt das Tiefkühl-Datum.
- **♻️ Retten diese Woche:** **Mehr → ♻️ Retten diese Woche** (und auf Wunsch sonntags als Push) zeigt, was diese Woche weg muss und noch nicht eingeplant ist, mit **In den Wochenplan**.
- **Tiefkühl zuerst:** Eingefrorenes, dessen beste Qualität bald endet, kommt in Wochenvorschlag und Rezeptideen nach vorne (Einstellung *Tiefkühl vorziehen*).
- **Was ihr am meisten wegwerft:** steht in der [Statistik](dashboard.md#statistik), mit einem Tipp je Produkt.

## Sicher lagern: Verbrauchsdatum, aufgetaut, nicht wieder einfrieren

- **Verbrauchsdatum statt MHD** für rohes Hackfleisch, Geflügel, Fleisch, Wild, rohe Bratwurst und rohen Fisch (laut Haltbarkeitstabelle): Die Karte zeigt **verbrauchen: morgen**, danach **⛔ nicht mehr essen** – kein „noch gut“, in der täglichen Zusammenfassung *nicht mehr essen*, und in der Push gibt es kein **MHD +2 Tage** und kein Einfrieren mehr, nur *Weggeworfen* und *Verbraucht*. Im Gefrierschrank gilt weiter die beste Qualität. In der **Produkt-Ansicht** stellst du unter **Datum** um: automatisch, Verbrauchsdatum oder MHD (z. B. für Rohschinken mit MHD).
- **🧊 Aufgetaut – bald essen:** Was du als aufgetaut markierst (Knopf *Aufgetaut*, Wochenplan, Push), merkt sich Larder mit dem Tag; auf der Startseite steht es unter *Das sollte bald weg*, mit bis wann.
- **Nicht wieder einfrieren:** Willst du etwas Aufgetautes, Rohes wieder einfrieren (🧊 *Einfrieren* auf der Startseite oder in der Rettungsliste, *Verschieben* in einen Gefrierbereich), fragt Larder nach: *erst garen, dann einfrieren*. Bei Gekochtem (Gerichte, Reste) nicht.
- **Reste beschriftet:** Nach *Gekocht* → *Reste einlagern* steht im Inhalt *Lasagne (Rest vom 5. Dez.)* – auch auf dem Etikett – und das Datum ist 3 Tage später (änderbar im Dialog).
