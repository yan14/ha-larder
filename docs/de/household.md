# Haushalt, Batterien, Medikamente und Gutscheine

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/household.md)

Alles neben den Lebensmitteln. Was du nicht brauchst, [blendest du aus](gut-zu-wissen.md#funktionen-ausblenden). Geräte mit Garantie haben eine [eigene Seite](appliances.md).

<!-- toc -->
- **[Haushaltsartikel](#haushaltsartikel)**
- **[Batterien & Akkus](#batterien--akkus)**
- **[Wechsel](#wechsel)**
- **[Medikamente (Apotheke)](#medikamente-apotheke)**
- **[Gutscheine](#gutscheine)**
<!-- /toc -->

## Haushaltsartikel

Larder verwaltet auch Dinge ohne Haltbarkeitsdatum: Klopapier, Küchenrolle, Waschmittel, Spülmaschinentabs, Batterien, Zahnpasta. **＋ → 🧻 Haushaltsartikel** legt sie an, von Hand oder mit **📷 Strichcode scannen** (siehe unten).

- **Kategorien.** Larder ordnet nach Wort und Marke zu: 🧻 Papier (Klopapier, Hakle, Zewa), 🤧 Taschentücher (Tempo), 🪥 Zahnpflege (Zahnpasta, Listerine, Odol), 🧴 Körperpflege (Deo, Nivea, Rexona), 🧽 Putzen & Spülen (Fairy, Somat, Finish), 🧺 Waschen (Persil, Lenor), 🔋 Batterien, 🧰 Werkzeug & Bürobedarf (Klebeband, Tesa, Schrauben, Stifte); der Rest ist 🏷️ Sonstiges. Haushaltsartikel und Medikamente werden **✅ aufgebraucht**, nicht gegessen.
- **Stück und Packungen.** Pro Produkt eine Zeile mit der Anzahl **Packungen**, den **Stück je Packung** und einem Namen für das Stück (z. B. 2 × 8 *Rollen*). Larder zählt **Stück**: **−1** entnimmt eine Rolle, die Inventur zählt Rollen, und auch der **Mindestbestand gilt in Stück**. Bestands-Ansicht und Karte zeigen beides, z. B. *12 Rollen · 1,5 Packungen*.
- **Einkaufsliste in Packungen.** Sinkt der Bestand unter das Minimum, kommt die nötige Anzahl Packungen (aufgerundet) auf die Einkaufsliste: *Klopapier (Zewa, 2 Packungen)*. Abgehakt erscheint es auf der Startseite unter **Eingekauft** und öffnet den Haushalts-Dialog mit der Packungsgröße.
- **Datum optional.** Haushaltsartikel brauchen kein Datum, können aber eins haben (z. B. Sonnencreme, Batterien): **Ablaufdatum (optional)** auf der Karte oder im Anlegen-Dialog. Mit Datum erscheinen sie unter *läuft bald ab* im Haushalts-Abschnitt der Startseite, mit der längeren Vorwarnung wie bei [Medikamenten](#medikamente-apotheke). **Haltbar nach dem Öffnen (Monate)** auf der Karte ist das Tiegel-Symbol (*12M*): **Anbrechen** setzt das Datum dann auf höchstens diese Frist. Haushaltsartikel tauchen nicht in der täglichen Zusammenfassung, bei Rezepten oder in der Lebensmittel-Statistik auf; *reicht noch …*, *bald leer*, Preise und Wert funktionieren wie bei Packungen.
- **Strichcode.** Kennt Open Food Facts einen Strichcode nicht, fragt Larder auch die Schwester-Datenbanken **Open Beauty Facts**, **Open Products Facts** und **Open Pet Food Facts**. Ein dort gefundenes Produkt wird als Haushaltsartikel angeboten.
- **Umwandeln.** Eine Packung, die eigentlich ein Haushaltsartikel ist (oder umgekehrt), wandelst du mit **→ Haushaltsartikel** / **→ Lebensmittel-Packung** unten auf ihrer Karte um. Automatisch wird nichts umgewandelt.
- **Regelmäßig wechseln.** Für Verbrauchsmaterial wie Wasserfilter, Staubsaugerbeutel oder Zahnbürstenköpfe legt **Wechseln alle (Wochen)** auf der Karte ein Intervall fest – auch gleich beim Anlegen (**🔁 Wechseln alle**, in Wochen oder Monaten) und mit allem Weiteren unter [Wechsel](#wechsel). Die Karte zeigt, wann es fällig ist; **🔁 Gewechselt** entnimmt ein Stück und startet das Intervall neu. Ab einer Woche vorher steht es im Haushalts-Abschnitt der Startseite unter **🔁 Bald wechseln**, mit demselben Knopf. Am Fälligkeitstag wird einmal das Ereignis `larder_replace_due` ausgelöst (auch im [Blueprint für Bald leer und Rückrufe](notifications.md#bald-leer-und-rückrufe)).
- **Box mit Code, z. B. für Hygieneartikel.** Haushaltsartikel kommen nicht in eine Dose, sondern in ein **Fach**: Binden und Tampons z. B. im Bereich *Bad* mit dem Fach *Hygienebox*. In der Fach-Ansicht (**Vorrat → Bereiche → Bad → Hygienebox**) verknüpft **🏷 Fach-Tag** einen NFC-Sticker oder druckt einen QR-Code für die Box ([Fächer](scanning.md#fächer)). Ein Scan an der Box zeigt alles, was darin liegt, **−1** nimmt ein Stück; Mindestbestand und Einkaufsliste laufen wie gewohnt. Mehrere Produkte in einer Box gehen, und das Etikett bleibt gültig, auch wenn sich der Inhalt ändert.
- **Statistik**: Verbrauch und Ausgaben je Monat, je Produkt und gesamt, auf der Haushalts-Seite der [Statistik](dashboard.md#statistik). **Rückrufwarnungen** für Kosmetik und Bedarfsgegenstände, siehe [Rückrufwarnungen](stock.md#rückrufwarnungen). **Eine eigene Einkaufsliste**, siehe [Einkaufsliste](shopping.md#einkaufsliste-einrichten).

**Lebensmittel | Haushalt.** Die Seiten **Vorrat**, **Bereiche**, **Kategorien** und die **Bestands-Ansicht** haben oben einen Umschalter und zeigen jeweils eine Seite; das Gerät merkt sich die Wahl. Die **Startseite** zeigt beides in zwei Abschnitten: *Lebensmittel* (läuft bald ab, bald leer, eingekauft, mal wieder, Auftauen, Wochenplan) und *Haushalt* (läuft bald ab, bald wechseln, bald leer, eingekauft).

<p align="center">
<img src="../images/dashboard-household-de.png" width="250" alt="Haushaltsartikel auf der Seite Vorrat">
<img src="../images/dashboard-household-add-de.png" width="250" alt="Haushaltsartikel anlegen">
<img src="../images/dashboard-household-stock-de.png" width="250" alt="Vorrat an Haushaltsartikeln">
</p>

## Batterien & Akkus

Unter **Mehr → 🔋 Batterien, Akkus & Wechsel** (wenn Haushaltsartikel eingeschaltet sind):

- **Vorrat nach Typ:** Batterien legst du als Haushaltsartikel an. Den Typ erkennt Larder am Namen (*Varta AA 8er*, *Mignon*, *CR 2032*, *9V-Block*); falsch erkannt oder ohne Typ im Namen stellst du ihn am Produkt ein. Pro Typ siehst du, wie viele Stück da sind, aus welchen Produkten und in wie vielen Geräten er steckt. **Mindestens** pro Typ: darunter kommt *Batterien AA* einmal auf die Haushalts-Einkaufsliste.
- **Geräte mit Batterie:** Larder nutzt die Batterie-Sensoren, die Home Assistant schon hat (Zigbee, Z-Wave, Bluetooth …). Pro Gerät stellst du **Typ und Anzahl** einmal ein; kennt eine andere Integration sie (z. B. *Battery Notes*), werden sie übernommen (*erkannt*). Unter **Hinweis unter** (Standard 20 %) steht das Gerät oben, rot, und auf der Startseite erscheint **🔋 2 Geräte brauchen Batterien**. **🔋 Gewechselt** nimmt die Batterien aus dem Vorrat und merkt sich das Datum; fehlen welche, stehen sie auf der Einkaufsliste. Für eine Push gibt es den Blueprint **Larder – batteries & rechargeables** (Ereignisse `larder_battery_low` und `larder_charge_due` mit fertigem Titel, Text und Link), Aktion `larder.battery_replaced` für Automationen.
- **Akkus:** Kamera-Akkus, Akkuschrauber, Eneloops – mit **Laden alle … Tage**. Ist das Laden fällig, zeigt die Startseite **🔌 1 Akku laden**; **⚡ Geladen** merkt sich das Datum und zählt die Ladezyklen. Ereignis `larder_charge_due`, Aktion `larder.charged` (Name des Akkus) – z. B. für einen NFC-Tag an der Ladestation.
- **Stand eintragen**: Im Bearbeiten-Dialog (✏️) eines Akkus stehen **Zuletzt geladen** (Datum) und **Zustand** (geladen/leer) – für Akkus, die du mit ihrem echten Stand anlegst.
- **Akku-Boxen**: Ein Akku-Eintrag kann einen **Typ** und eine **Stückzahl** haben – *Box 1: 12 × AA*. Er ist *geladen* oder *🪫 leer*: **🪫 Leer** nach dem Benutzen, **⚡ Geladen** nach dem Laden. Unter *Vorrat nach Typ* steht dann z. B. *12 Akkus (8 geladen)*.
- **NFC-Tag für einen Akku**: Einen neuen Tag scannen – Larder fragt, wofür er ist – und unter **🔌 Als Akku** einen Akku wählen oder neu anlegen (*Akkuschrauber*, *Box 1*). Ab dann bekommt das Handy, das ihn scannt, eine Push *🔌 Akkuschrauber – Geladen?* mit **⚡ Geladen** und **🪫 Leer**; ein Tipp auf die Push öffnet *Batterien & Akkus*. Ereignis `larder_rechargeable_scanned`. **✕ 🏷** am Akku entfernt den Tag wieder.
- **Code des Akkus selbst**: Im Bearbeiten-Dialog (✏️) liest **📷 Code scannen** einen Code, den der Akku schon hat – z. B. den kleinen Data-Matrix-Code mit der Seriennummer auf einem Werkzeug-Akku (Einhell Power X-Change, Bosch, Makita …). Ein Scan im Dashboard öffnet dann gleich *Geladen oder leer?*. Welche Codes gehen: [Scannen: welche Codes Larder versteht](scanning.md#scannen-welche-codes-larder-versteht).

## Wechsel

Im selben Dialog (**Mehr → 🔋 Batterien, Akkus & Wechsel**): alles, was regelmäßig gewechselt, getauscht oder geprüft werden muss – **auch ohne Vorrat**.

- **＋ Wechsel**: *Wasserfilter*, *Kaffeemaschine entkalken*, *Rauchmelder testen*, *Klimaanlage Filter*. **Alle … Wochen oder Monate** und **Zuletzt gewechselt**. Gibt es ein gleichnamiges Produkt im Vorrat, nimmt **🔁 Gewechselt** ein Stück davon; sonst merkt es sich nur das Datum.
- **Verlauf**: Jeder Wechsel wird mit Datum und wer es war gespeichert; die Zeile zeigt z. B. *5× gewechselt, im Schnitt alle 49 Tage*.
- **Code oder NFC-Tag** am Gerät oder am Filtergehäuse: **📷 Code scannen** im Bearbeiten-Dialog übernimmt einen QR-Code, Strichcode oder den Code, den das Gerät schon hat. Ein Scan im Dashboard fragt dann **Heute gewechselt?** – ein Tipp, fertig. Einen neuen NFC-Tag ordnest du wie bei Akkus zu (Tag scannen → **🔌 Als Akku oder 🔁 Wechsel**); das Handy bekommt dann eine Push mit **🔁 Gewechselt** (Ereignis `larder_change_scanned`).
- **Sensor statt Kalender**: Ein Sensor aus Home Assistant macht den Wechsel fällig, wenn ein Wert erreicht ist – **bei höchstens** 5 (*Filter-Rest in %* beim Saugroboter), **ab** einem Wert, oder **alle** 2000 seit dem letzten Wechsel (*Wasserzähler in l*, *Tassenzähler*). Das Intervall bleibt als Rückfall, falls der Sensor ausfällt; ein Wechsel ohne Intervall geht auch.
- **Erinnerung**: Ab einer Woche vorher steht es auf der Startseite unter **🔁 Bald wechseln**. Am Fälligkeitstag (bzw. wenn der Sensor den Wert erreicht) kommt einmal das Ereignis `larder_replace_due` – der Blueprint **Larder – batteries, rechargeables & changes** schickt daraus eine Push mit **🔁 Gewechselt** direkt in der Benachrichtigung.

<p align="center"><img src="../images/dashboard-batteries-de.png" width="250" alt="Batterien, Akkus & Wechsel"></p>

[![Blueprint importieren](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fbattery_alerts.yaml)

## Medikamente (Apotheke)

Medikamente haben einen eigenen Bereich, **Apotheke** (💊), neben Lebensmitteln und Haushalt. **＋ → 💊 Medikament** legt sie mit **Verfallsdatum**, Anzahl (Packungen) und Preis an.

- **Längere Vorwarnung.** Medikamente gelten früher als *läuft bald ab* als Lebensmittel: standardmäßig **60 Tage** vor dem Verfallsdatum (Einstellung *„Läuft bald ab“ für Medikamente, Haushalt und Gutscheine*). Sie stehen dann auf der Startseite im Abschnitt **💊 Apotheke**, nicht in der täglichen Zusammenfassung, bei Rezepten oder in der Lebensmittel-Statistik.
- **Eigene Orte und Liste.** Bereiche mit dem Label `Larder: Apotheke` (oder `Larder: Pharmacy`), z. B. der Arzneischrank oder der Verbandskasten im Auto, werden nur für Medikamente angeboten, siehe [Lebensmittel, Haushalt oder Apotheke](areas.md#lebensmittel-haushalt-oder-apotheke). Eine eigene Standard-Einkaufsliste (*Einkaufsliste für Medikamente*), z. B. *Apotheke*.
- **Nach dem Öffnen.** **Anbrechen** auf der Karte (oder im Strichcode-Dialog) markiert eine Packung als angebrochen. Steht auf ihrer Karte *Haltbar nach dem Öffnen (Monate)*, wird das Verfallsdatum der kürzere Wert aus aufgedrucktem Datum und dieser Frist, z. B. Augentropfen 1 Monat.
- **Kategorien:** Schmerz & Fieber, Erkältung, Magen & Darm, Wunde & Verband, Allergie, Vitamine & Mineralstoffe, Sonstige.
- Mindestbestand, *bald leer*, Umräumen und Inventur funktionieren wie bei Packungen. Rückrufwarnungen von lebensmittelwarnung.de decken Medikamente nicht ab, deshalb wird dort nichts abgeglichen.

## Gutscheine

Larder verwaltet **Gutscheine**, damit keiner verfällt. **＋ → 🎟️ Gutschein** legt einen an: **Laden oder Name**, **Wert**, **gültig bis**, Ort (Bereich und Fach, z. B. *Arbeitszimmer · Schreibtischschublade*) und optional der **Code**. Mit eingerichteter KI-Aufgabe füllt **📷 Vom Foto lesen** das aus einem Foto des Gutscheins aus (bitte prüfen, den Code nur für Administratoren).

- **Eigene Seite.** Sobald es einen Gutschein gibt, hat der Umschalter auf der Seite **Vorrat** zusätzlich **🎟️ Gutscheine**; über den Kacheln steht, wie viele es sind, welcher Wert offen ist und was in den letzten 12 Monaten verfallen oder eingelöst wurde.
- **Erinnerung.** Gutscheine warnen so früh wie Medikamente (standardmäßig 60 Tage, Einstellung *„Läuft bald ab“ für Medikamente, Haushalt und Gutscheine*): Die Startseite hat einen Abschnitt **🎟️ Gutscheine**, und die [Medikamenten-Erinnerung](notifications.md#ablaufende-medikamente) nennt sie mit (*„der Gutschein Thalia über 25 Euro“*), im Blueprint abschaltbar.
- **Einlösen.** Antippen öffnet den Gutschein: **Teilweise einlösen** senkt den Restwert (*15 € von 25 € übrig*), **Ganz eingelöst** entfernt ihn, **Verfallen** entfernt ihn als verloren (sein Wert zählt als verfallen). **Bearbeiten** ändert Wert, Datum und Code.
- **Der Code** steht nie im Zustand der Entität (den könnte jeder Benutzer lesen): Nur Administratoren tragen ihn ein und sehen ihn (**Code anzeigen**).
- Gutscheine dürfen in jedem Bereich liegen und gehören nicht zu Einkaufslisten, Bestand, Rezepten, Rückrufwarnungen, Notvorrat oder Statistik.

<p align="center">
<img src="../images/dashboard-vouchers-de.png" width="250" alt="Gutscheine">
<img src="../images/dashboard-voucher-de.png" width="250" alt="Ein Gutschein">
</p>
