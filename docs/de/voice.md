# Larder per Sprache

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/voice.md)

Fragen, eintragen und kochen per Sprache: mit Assist oder Alexa.

<!-- toc -->
- **[Einrichten](#einrichten)**
- **[Was du sagen kannst](#was-du-sagen-kannst)**
- **[Rückfragen auf Voice PE und anderen Satelliten](#rückfragen-auf-voice-pe-und-anderen-satelliten)**
<!-- /toc -->

Seit 7.0 fragst und buchst du per Sprache – mit Assist in der Home-Assistant-App, an der Uhr, mit Voice PE oder einem KI-Assistenten. Alles Nötige steht im Dashboard unter **Mehr → 🗣 Per Sprache**: Beispielsätze, der Import mit einem Tipp und ein Feld zum Ausprobieren.

## Einrichten

- **Assist** (eingebauter Sprachassistent): einmal den Blueprint **Larder per Sprache** importieren und eine Automatisierung daraus erstellen (Administratoren, **Mehr → 🗣 Per Sprache**). Er bringt die Sätze auf Deutsch, Englisch, Französisch und Niederländisch mit.

  [![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fvoice.yaml)
- **KI-Assistent:** Ein KI-Gesprächsagent (OpenAI, Anthropic, Google, Ollama …) mit der Steuerung über *Assist* kennt Larder ohne Einrichtung und versteht auch freie Formulierungen.
- **Alexa und andere Lautsprecher:** feste Fragen (*Was läuft bald ab?*, *Was koche ich heute?*, *Was geht zur Neige?*, *Was steht auf der Einkaufsliste?*) über den Skript-Blueprint **Larder antwortet auf einem Lautsprecher**: eine Alexa-Routine mit deinem Satz startet das Skript, das Echo sagt die Antwort (über Alexa Media Player oder jede TTS). Produktnamen kann eine Alexa-Routine nicht weitergeben – *Wo ist der Ketchup?* geht nur mit Assist oder einem eigenen Alexa-Skill.

  [![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fscript%2Flarder%2Fspeaker_answer.yaml)

Nach einem Update mit neuen Sätzen den Blueprint **Larder per Sprache** neu importieren (beim Import *Überschreiben* wählen – die Automatisierung bleibt).

## Was du sagen kannst

| Du sagst | Larder antwortet |
|---|---|
| *Haben wir noch Milch?* | *Ja, Milch: 3 – 2 in Küche, Kühlschrank und 1 in Keller. Das erste läuft in 2 Tagen ab.* |
| *Wo ist der Ketchup?* | *Ketchup: 2 in Keller, Regal und 1 in Küche, Tür (angebrochen).* |
| *Was läuft bald ab?* · *Was ist in Behälter 3?* | dasselbe wie die tägliche Zusammenfassung · Inhalt und MHD |
| *Was koche ich heute?* | der Wochenplan von heute, sonst ein Rezept, das zum Vorrat passt, sonst was bald weg muss |
| *Wie viel haben wir diesen Monat gerettet?* / *Was ist unsere Serie?* | Rettungsquote des Monats und wie lange nichts weggeworfen wurde (seit 7.12) |
| *Wie viele Kalorien hat die Lasagne pro Portion?* | Energie und Eiweiß pro Portion eines Rezepts aus dem Buch (seit 7.12) |
| *Wie viel Mehl ist noch da?* | die Menge in g/ml – angebrochene Packungen mit dem Rest, *eine angebrochene Packung und eine volle* (seit 7.15, [Füllstand und Gewichte](stock.md#füllstand-und-gewichte)) |
| *Was ist im Angebot, das wir brauchen?* / *Ist Butter im Angebot?* | Angebote aus den Angebots-Sensoren für die Liste, Knappes und oft Gekauftes (seit 7.11) |
| *Was kann ich aus Mealie kochen?* | das Mealie-Rezept, das am meisten von dem verbraucht, was bald abläuft (seit 7.10, mit der Mealie-Integration) |
| *Was geht zur Neige?* · *Was steht auf der Einkaufsliste?* | unter Mindestbestand · die offenen Einträge |
| *Ich habe den Joghurt gegessen.* · *Der Salat ist schlecht.* | *Okay, Joghurt ist ausgebucht. Noch 2 da.* (verbraucht bzw. weggeworfen) |
| *Ich habe den Ketchup angebrochen.* | kürzt das MHD wie **Angebrochen** im Dashboard |
| *Butter auf die Einkaufsliste.* · *Fülle Behälter 3 mit Chili.* | auf die passende Liste (mit Marke) · Behälter befüllt, MHD geschätzt |
| *Nächster Schritt* · *Wie viel Mehl brauche ich?* · *Kochtimer 10 Minuten für Nudeln* | im [Kochmodus](recipes.md#kochmodus) (seit 7.1) |
| *Ich habe 2 Joghurts gegessen* · *200 Gramm Mehl verbraucht* · *die Hälfte vom Chili* | Mengen und Zahlwörter (*zwei*, *Behälter drei*); der halbe Behälter bleibt, wie er ist (seit 7.2) |
| *Ich habe Milch gekauft* · *Pack 2 Packungen Nudeln in den Keller* | eingeräumt wie mit **📥 Einräumen** – am üblichen Platz oder dem genannten, hakt die Einkaufsliste ab; Neues steht unter *Zuletzt eingeräumt* (seit 7.2) |
| *Was haben wir im Kühlschrank?* · *Was liegt im Keller Regal?* | Inhalt eines Orts oder Fachs, was zuerst abläuft zuerst (seit 7.2) |
| *Ich habe das Chili eingefroren* · *Ich habe das Hackfleisch zum Auftauen rausgenommen* | wie **🧊 Einfrieren** bzw. **Aufgetaut** im Dashboard (seit 7.2) |
| *Wie lange hält offene Sahne?* · *Wie lange hält Hackfleisch im Kühlschrank?* | aus der Haltbarkeitstabelle, ohne KI (seit 7.2) |
| *Mach das rückgängig* | nimmt deine letzte Buchung per Sprache der letzten 10 Minuten zurück – nur deine eigene (seit 7.2) |
| *Was ist hier?* · *Was läuft hier ab?* · *Leg die Butter hierher* | „hier“ ist der Ort des Lautsprechers (Voice PE oder Satellit mit Ort); Buchungen nehmen bevorzugt, was in diesem Ort liegt (seit 7.5) |
| *Was gibt es morgen?* · *Was essen wir am Freitag?* · *Was ist diese Woche geplant?* | aus dem [Wochenplan](meal-plan.md#wochenplan) (seit 7.6) |
| *Plane Lasagne für Freitag* · *Schieb das Curry auf morgen* | ein Rezept aus dem Rezeptbuch (oder einfach der Name) für den Tag; ist der Tag schon belegt, kommt es dazu und der Satellit fragt *Pizza streichen?* (seit 7.6) |
| *Wir haben gekocht* · *Ich habe die Lasagne gekocht* | wie **✓ Gekocht** am heutigen Gericht (seit 7.6) |
| *Füll die Woche* | wie [Woche füllen](meal-plan.md#woche-füllen-nach-regeln) mit deinen Regeln, ohne Vorschau (seit 7.6) |
| *Was fehlt noch bei dm?* · *Was brauche ich für Freitag?* | die Einkaufsliste für einen Laden in seiner Reihenfolge; was die Gerichte des Tags brauchen und nicht da ist – auf Nachfrage auf die Einkaufsliste (seit 7.6) |
| *Milch ist im Wagen* | wie *Ich habe Milch gekauft*: abgehakt und eingeräumt (seit 7.6) |
| *Wasserfilter gewechselt* · *Batterien der Fernbedienung getauscht* · *Bohrer-Akku geladen* | wie im Dialog [Batterien, Akkus & Wechsel](household.md#batterien--akkus) – die Batterien kommen aus dem Vorrat (seit 7.6) |
| *Welche Batterien braucht der Rauchmelder?* · *Haben wir AA-Batterien?* | Art, Anzahl und Vorrat; welche Geräte die Batterien brauchen (seit 7.6) |

## Rückfragen auf Voice PE und anderen Satelliten

Kann der Satellit ein Gespräch beginnen (Voice PE, ESPHome-Satelliten …), fragt Larder nach der Antwort direkt nach und hört auf *ja*/*nein* oder einen Namen:

- *Das war das letzte.* → **Auf die Einkaufsliste?** – *Ja* setzt es drauf.
- *Ich habe mehrere Ketchup.* → **Welches: Curry Ketchup oder Heinz Ketchup?** – *Heinz* bucht ihn (mit der genannten Menge).
- *Aus dem Vorrat passt Lasagne …* → **Für heute planen?** – *Ja* plant sie für heute.

Am Handy, an der Uhr und bei Alexa bleibt es bei einem Satz. KI-Assistenten bekommen die Frage ans Ende der Antwort und reden einfach weiter.

**Wie im Dashboard:** Larder bucht angebrochene Packungen zuerst, dann die mit dem frühesten MHD; eine Gruppe (*Milch*) zählt alle ihre Produkte. Passt ein Name zu mehreren Produkten (*Heinz Ketchup*, *Curry Ketchup*), fragt Larder nach, statt zu raten. Jede Buchung steht im [Journal](dashboard.md#journal) als *🗣 per Sprache* mit der Person und lässt sich dort rückgängig machen.

Für eigene Automationen: die Aktion `larder.voice` (`intent`, `product`, `container`, `content`, `language`) gibt den Satz zum Vorlesen als `speech` zurück.
