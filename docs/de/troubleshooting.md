# Probleme lösen und Daten

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/troubleshooting.md)

Wenn etwas nicht klappt, wie du einen Fehler meldest und wo deine Daten liegen.

<!-- toc -->
- **[Probleme lösen und Fehler melden](#probleme-lösen-und-fehler-melden)**
- **[Verbindung weg, Neustart, alte Daten](#verbindung-weg-neustart-alte-daten)**
- **[Deine Daten](#deine-daten)**
- **[Zurück an die Community](#zurück-an-die-community)**
<!-- /toc -->

## Probleme lösen und Fehler melden

**Meldungen im Dashboard.** *Keine Verbindung zu Home Assistant – bitte gleich erneut tippen*: einfach nochmal tippen, Larder bucht nichts doppelt ([Verbindung weg](#verbindung-weg-neustart-alte-daten)). *Das dürfen nur Administratoren*: die Aktion ist für dein Konto gesperrt ([Wer darf was?](gut-zu-wissen.md#wer-darf-was)). *Details stehen im Home-Assistant-Protokoll*: unter Einstellungen → System → Protokolle nach *larder* suchen.

**Warnungen im Home-Assistant-Protokoll.** *Updating state for date.… (…LarderBestBefore) took 2.4 seconds. Please create a bug report* heißt: Home Assistant hat das Aktualisieren einer Entität als langsam gemessen. Deine Daten sind nicht betroffen, nur Home Assistant hing in dem Moment kurz. Kommt es einmal (z. B. direkt nach einem Neustart, wenn das System ausgelastet ist), kannst du es ignorieren; kommt es öfter, lege ein Issue an. Seit 7.14 schreibt Larder bei einer langsamen MHD-Entität zusätzlich eine eigene Zeile (*Attributes of date.… took … s (now: storage … ms, use_by … ms)*) – die bitte mitschicken.

**Diagnose herunterladen.** ⋮ am Eintrag eines Behälters oder einer Packung unter Einstellungen → Geräte & Dienste → Larder → **Diagnose herunterladen** sammelt die Einstellungen, den Eintrag und seine Entitäten (ohne die geheime Webhook-ID und ohne gemerkte Haltbarkeiten).

**Einen Fehler melden.** Auf [GitHub → Issues](https://github.com/yan14/ha-larder/issues): Larder-Version, was du getan hast, was passiert ist, die Zeilen aus dem Protokoll und – wenn es um einen Eintrag geht – die Diagnose.

## Verbindung weg, Neustart, alte Daten

- **Kein doppeltes Buchen**: Reißt die Verbindung ab, während du auf *Gegessen*, *Einräumen*, *Abhaken* oder *Gewechselt* tippst, bleibt der Dialog offen und sagt *Keine Verbindung zu Home Assistant – bitte gleich erneut tippen*. Tippst du nochmal, erkennt Larder dieselbe Buchung wieder: Kam die erste doch an, wird nichts doppelt gebucht.
- **Offline**: Ist das Handy ohne Netz, sagt Larder das sofort, statt still nichts zu tun. Kommt nach 20 Sekunden keine Antwort, gilt das ebenso als *keine Verbindung*. Nur in der Einkaufsliste geht das Abhaken weiter: [Ohne Verbindung](shopping.md#ohne-verbindung).
- **Verständliche Fehler**: statt Fehlercodes ein Satz – *Das dürfen nur Administratoren*, *Eine Eingabe passt nicht*, *Details stehen im Home-Assistant-Protokoll*.
- **Alte oder kaputte Daten**: Ein Update von einer alten Version liest alles mit, was es kennt. Ist ein einzelner gespeicherter Eintrag kaputt, wird nur er übersprungen (mit einer Warnung im Protokoll) – Larder startet trotzdem, alles andere bleibt.
- **Geschwindigkeit**: Ein Messtest mit 120 Packungen bzw. 150 Behältern läuft bei jeder Änderung mit und schlägt an, wenn Larder spürbar langsamer würde.

## Deine Daten

Alles liegt lokal in Home Assistant (`.storage/larder.*` und die Entitäten). Online geht Larder nur für: Strichcodes (Open Food Facts und seine Schwester-Datenbanken), Preisschätzungen ([Open Prices](https://prices.openfoodfacts.org)) und Rückrufwarnungen (lebensmittelwarnung.de); gesendet wird nur, was du selbst [an die Community](#zurück-an-die-community) gibst. Die **KI** ist optional und läuft über die Integration *AI Task* von Home Assistant mit dem Anbieter, den du gewählt hast: Rezeptideen bekommen Inhalte, Mengen, Resttage und Lagerorte; Fotos (Rezept, Kassenbon, MHD, Gutschein) werden einmal geschickt und gleich wieder gelöscht. **Mehr → 📦 Export und Import** exportiert Vorrat und Verlauf als CSV und sichert die gemerkten Haltbarkeiten.

## Zurück an die Community

Larder lebt von [Open Food Facts](https://world.openfoodfacts.org) und [Open Prices](https://prices.openfoodfacts.org). Du kannst etwas zurückgeben – nie automatisch, immer mit einem Tipp und nur als Administrator:

- **Einrichten:** Einstellungen → Larder → Konfigurieren → **Community**: Benutzername und Passwort deines (kostenlosen) Open-Food-Facts-Kontos; dasselbe Konto gilt für Open Prices. **Testserver** ist an – alles landet erst auf den Testservern (`world.openfoodfacts.net`, `prices.openfoodfacts.net`). Erst wenn du es dort ausprobiert hast, schaltest du ihn aus.
- **Produkt senden:** Im Produkt (Produkte → Produkt) steht **🌍 An Open Food Facts senden**, wenn es einen Strichcode hat. Name, Marke, Menge und Kategorie sind vorausgefüllt und änderbar, ein Foto der Vorderseite ist optional. Was in der Datenbank schon steht, wird nur ergänzt. Haushaltsartikel und Medikamente gehen an Open Products Facts.
- **Preise teilen:** Nach einem **Foto vom Kassenbon** steht in **📝 Eben eingeräumt** **🌍 Preise teilen**. Larder zeigt das Foto groß – prüfe es auf persönliche Daten (Kartennummer, Name, Adresse) und bestätige mit dem Häkchen. Den Laden suchst du einmal auf der Karte (OpenStreetMap); Larder merkt ihn sich für den nächsten Bon. Gesendet werden nur Produkte mit Strichcode und Preis, das Foto als Beleg.
- **Nie gesendet:** Rechnungen als PDF (z. B. REWE online) – sie enthalten deine Adresse. Larder schwärzt nichts automatisch; was auf dem Foto ist, wird öffentlich (freie Lizenz).
