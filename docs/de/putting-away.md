# Einräumen

[← Übersicht](../../README.de.md) · [🇬🇧 English](../en/putting-away.md)

**📥 Einkauf einräumen** (Startseite, Vorrat, Einkaufen, Mehr) bringt den Einkauf in den Vorrat: per Strichcode, Kassenbon, Foto oder von Hand. Bekanntes kommt an seinen üblichen Platz, der Rest wird am Ende gemeinsam ergänzt.

<!-- toc -->
- **[Einlagern: überall dieselben Regeln](#einlagern-überall-dieselben-regeln)**
- **[Scannen](#scannen)**
- **[Kassenbon und Rechnung](#kassenbon-und-rechnung)**
- **[Einräumen: pro Produkt an seinen Platz](#einräumen-pro-produkt-an-seinen-platz)**
- **[Nachtragen: zuletzt eingeräumt](#nachtragen-zuletzt-eingeräumt)**
- **[Unbekannte Produkte](#unbekannte-produkte)**
<!-- /toc -->

## Einlagern: überall dieselben Regeln

Egal wie ein Produkt hereinkommt – **📥 Einkauf einräumen** (Scannen, Kassenbon oder Rechnung, von Hand), Abhaken im **Einkaufsmodus**, **Eingekauft – in den Vorrat?** auf der Startseite, **＋ Neue Packung hinzufügen** im Strichcode-Dialog oder ein Chip **zuletzt verwendet** unter ＋ – Larder macht dasselbe:

1. Ein **bekanntes** Produkt kommt an seinen **üblichen Ort** (wo das meiste davon liegt). Es **zählt zu einem Eintrag ohne MHD** dort dazu; sonst entsteht ein neuer Eintrag.
2. **Preis und MHD** lassen sich gleich eintragen (**Preis/MHD**, 📷 liest das MHD vom Foto). Eine Packung mit eigenem MHD bekommt einen **eigenen Eintrag**, damit die älteste zuerst verbraucht wird.
3. Der **Preis** kommt in den Preisverlauf des Produkts.
4. Der passende Eintrag auf der **Einkaufsliste wird abgehakt**, und *Eingekauft – in den Vorrat?* bietet ihn nicht noch einmal an.
5. **＋1** legt eine weitere Packung desselben Produkts dazu, ohne erneut zu scannen; Preis und MHD gelten dann für alle.
6. Das **MHD wird vorgeschlagen**: aus früheren Käufen genau dieses Produkts (*die Milch hatte beim letzten Einräumen noch 9 Tage*), sonst – nur bei frischen Lebensmitteln – aus der Haltbarkeitstabelle. Ein Vorschlag hat einen gestrichelten Rahmen; prüfen und bei Bedarf ändern. Ähnliche Produkte teilen sich nie ihre Daten (*Heinz Ketchup* und *Heinz Ketchup Zero* bleiben getrennt).

## Scannen

**📥 Einräumen** (Startseite, Produktübersicht oder Mehr) öffnet den Strichcode-Scanner der App und lässt ihn offen: die gekauften Produkte einfach nacheinander scannen.

- **Bekanntes Produkt:** wird eine Packung mehr an seinem gewohnten Ort (wo das meiste davon liegt), mit Marke, Strichcode und Preis. Der Scanner bestätigt es sofort (*Ketchup → Keller · Regal*). Haushaltsartikel bekommen eine ganze Packung (Stück je Packung).
- **＋1** legt eine weitere Packung dazu, ohne erneut zu scannen; Preis und MHD gelten dann für alle.
- **Preis/MHD** daneben trägt Preis und aufgedrucktes Datum gleich ein. Eine Packung mit eigenem Datum bekommt einen eigenen Eintrag. **📷** dort liest das MHD vom Foto (Administratoren mit AI Task).
- **Unbekannte Strichcodes** sammelt Larder mit dem Namen aus den Produktdatenbanken; am Ende legst du sie gemeinsam an (**Als Packungen anlegen** / **als Haushaltsartikel**).
- **Ohne Strichcode** (Obst, Brot vom Bäcker): den Namen ins Feld **Name (Obst, Brot …)** tippen. Bekanntes kommt an seinen Platz, Neues wird am Ende angelegt.
- **Ohne Kamera der App** (z. B. im Browser): den Strichcode eintippen und **Hinzufügen** drücken.
- **Einkaufsliste:** Der passende Eintrag wird abgehakt, und unter *Eingekauft – in den Vorrat?* ist er damit erledigt.

**✍️ Von Hand** (unter **📥 Einkauf einräumen**) fragt zuerst, was es ist: Packung, **Beutel**, Haushaltsartikel oder Medikament. Einvakuumiertes vom Metzger wird so ein Beutel und bekommt nach dem Anlegen gleich seinen **NFC-Tag**. Eine schon angelegte Lebensmittel-Packung wird auf ihrer Karte unter **Mehr → Umwandeln in … → Beutel** zum Beutel und kann dann einen Tag bekommen.

**Mehrere auf einmal, jedes an seinen Ort (seit 7.61).** Mit **＋** kommen weitere Zeilen dazu. Jede zeigt dann **📍**: *wie alle* heißt, es gilt der Ort unten im Dialog; ein Tipp wählt einen eigenen Ort und ein Fach. Kennt Larder das Produkt von früher und lag es woanders, steht der Ort schon da (*wie zuletzt*).

<p align="center"><img src="../images/dashboard-putaway-de.png" width="250" alt="Einräumen nach dem Einkauf"></p>

**Von der Einkaufsliste zurück in den Vorrat.** Hakst du auf der Einkaufsliste etwas ab, das Larder dort eingetragen hat (Mindestbestand oder geleerter Behälter), fragt die Startseite **🛒 Eingekauft – in den Vorrat?**. **In den Vorrat** legt ein Produkt, das schon im Vorrat ist, gleich an seinen üblichen Ort (ein Tipp); nur ein neues Produkt öffnet den Packungs-Dialog mit Inhalt, Marke, Anzahl und Ort. **✕** verwirft den Hinweis.

**Seite neu geladen?** Seit 7.47.1 bleibt Gescanntes und Eingetipptes, das noch nicht gespeichert ist, bis zu drei Tage auf diesem Gerät. Die Startseite zeigt *📝 Noch nicht gespeichert: 3 Einträge* mit **Weitermachen** und **Verwerfen**.

## Kassenbon und Rechnung

**📥 Einkauf einräumen → 🧾 Kassenbon oder Rechnung** liest mit eingerichteter [KI](best-before.md#ki-optional) ein **📷 Foto vom Kassenbon** oder eine **📄 PDF-Rechnung**.

- **Was geht:** Kassenbons, Rechnungen und Bestellbestätigungen von Online-Bestellungen oder Lieferdiensten (z. B. REWE online), als Foto, Screenshot oder PDF – auch lange, mehrseitige (bis 120 Positionen) und PDFs, die eine App ohne Dateityp schickt.
- **Was gelesen wird:** Lebensmittel mit Anzahl, Haushaltswaren (mit 🧻 markiert, neue werden Haushaltsartikel) und der Preis einer Packung. Pfand, Rabatte, Liefergebühren und Summen bleiben weg.
- **Produktnamen:** Die KI kennt deine Produkte. Eine Kassen-Abkürzung wird nur zugeordnet, wenn es eindeutig dasselbe ist (*🧾 Heinz Toma.Ket → Heinz Ketchup · ✓ bekannt*); Zeilen mit verschiedenen Preisen bleiben getrennt.
- **Ort:** Jede Zeile bekommt ihren [eigenen Platz](#einräumen-pro-produkt-an-seinen-platz). Bekannte Produkte gehen an ihren üblichen Ort und zählen zu einer Packung dort dazu, verschobene werden am gewählten Platz angelegt. **Ort** und **Fach** im Dialog gelten nur für neue Produkte.
- **Prüfen und Anlegen:** MHD ergänzen oder leer lassen, dann **Anlegen**. Die passenden Einträge der Einkaufslisten werden abgehakt, damit nichts doppelt dazukommt.

## Einräumen: pro Produkt an seinen Platz

Beim Einräumen bekommt jedes Produkt seinen eigenen Ort:

- **Erst alles scannen.** Jeder Scan zeigt im Scanner und im Dialog kurz, was passiert ist (*✓ Butter → Kühlschrank · 7 gescannt*, *✓ Neu: Senf – Ort am Ende*, zweimal gescannt = 2 Stück) – auch auf Tablets ohne Vibration.
- **Am Ende: Fertig.** Neue Produkte kommen gleich an ihren vorgeschlagenen Platz (auch mit *Fertig* geht nichts mehr verloren) – die TK-Ware ist in einer Minute im Gefrierschrank. Danach folgt **eine Liste** für alles Eingeräumte: bei neuen Produkten **Name** und **Art** (Lebensmittel, Haushalt, Medikament), bei allen **MHD** (mit 💡 Vorschlag aus dem letzten Kauf und 📷 zum Abfotografieren), **Preis**, **Ort** und **Fach**. Keine Zeit? **Später** – die Startseite erinnert mit *📝 7 eingeräumt ohne MHD – jetzt ergänzen*.
- **MHD mitscannen**: Trägt eine Packung einen der neuen **2D-Codes nach GS1** (DataMatrix oder QR-Code mit GS1 Digital Link), übernimmt Larder das MHD beim Scannen gleich mit (*✓ Erbsen → Gefrierschrank · 📅 2027-06-30*). Normale Strichcodes (EAN) enthalten kein Datum.
- **📸 Foto vom Einkauf** (mit einer KI-Aufgabe, die Bilder liest): Einkauf auf den Tisch, ein oder mehrere Fotos – unter **📥 Einkauf einräumen → 📸 Foto** oder im Scan-Dialog mit **📸 Foto vom Einkauf**. Die KI erkennt die Produkte mit Anzahl, auch Obst, Gemüse und Brot ohne Strichcode, und nimmt den Namen eines deiner Produkte nur, wenn es eindeutig dasselbe ist. Nach der Prüfung (nächster Punkt) läuft es wie ein Scan: bekannte Produkte kommen an ihren Platz, schon Gescanntes wird mitgezählt statt doppelt; was die KI nicht sicher erkennt, ist als unsicher markiert. Das Foto geht nur an deinen KI-Dienst und wird nicht gespeichert. Sind die Ziffern unter einem Strichcode gut lesbar, nimmt Larder sie wie einen Scan – genau dieses Produkt (seit 7.6.1, nur mit gültiger Prüfziffer). Klappt es nicht, steht der Grund da (z. B. *nur Administratoren*, *Foto zu groß*, die Meldung der KI). Fotos werden vor dem Hochladen verkleinert. Seit 7.12 liest die KI auch das aufgedruckte **MHD**, wenn es auf dem Foto gut lesbar ist – seit 7.19.2 als 📸 Vorschlag zum Vergleichen statt gleich an der Packung. Unleserliches wird nie geraten; dann bleibt es beim Schätzwert oder 📷 am Datumsfeld.
- **Foto erst prüfen, dann einräumen** (seit 7.21): Nach dem Lesen steht alles in einer Liste mit Häkchen; gebucht, abgehakt und gelernt wird erst mit **📥 … einräumen**. **Verwerfen** oder Schließen lässt alles, wie es war.
  - Name, Anzahl und MHD lassen sich in der Zeile ändern. Unsicheres steht oben und ist nicht angehakt; **Vielleicht:** nennt bis zu drei deiner Produkte, **📷 Strichcode** (Home Assistant App) scannt genau für diese Zeile, 🗑 entfernt, was kein Produkt ist.
  - Das **Foto bleibt darüber sichtbar**: 🔍 zeigt das Produkt im Foto, ein Tipp auf eine Markierung die Zeile, **＋** vergrößert. Die Markierungen schätzt die KI, sie können danebenliegen. Das Foto bleibt nur im geöffneten Dialog.
  - **Einkaufsliste:** Jede Zeile sagt, ob das Produkt auf der Liste steht (oder kürzlich abgehakt wurde); darunter steht, was noch auf der Liste, aber nicht auf dem Foto ist. Die KI bekommt die Liste, damit sie Etiketten besser liest.
  - **Korrekturen merken:** Änderst du einen Namen, nimmt Larder ihn beim nächsten Mal, wenn die KI genau das Gleiche liest – auch beim Kassenbon (dort zählt die gedruckte Zeile). Was zweimal entfernt wurde, ist nicht mehr angehakt. **Mehr → 📸 Foto-Erkennung** zeigt alles Gemerkte zum Löschen.
  - Wer es wie früher möchte: **Mehr → 📸 Foto-Erkennung → Sicher Erkanntes sofort einräumen** (Administratoren, gilt für alle).
- **Fächer als Vorschlag** (seit 7.63.1): In *Eben eingeräumt* stehen unter dem Feld *Fach* die Fächer des gewählten Orts, das übliche für dieses Produkt zuerst. Auch sie gelten erst, wenn du sie antippst.
- **MHD nur mit deinem Tipp** (seit 7.19.2): 💡 (letzter Kauf oder Tabelle) und 📸 (auf dem Foto gelesen) stehen neben dem Datumsfeld und gelten erst, wenn du **… übernehmen** antippst – **Speichern** allein trägt kein vorgeschlagenes Datum ein. Vom Foto kommt ein Datum nur, wenn die KI auch den Aufdruck wörtlich lesen konnte und beides zusammenpasst; vergleiche es trotzdem mit der Packung. Aus übernommenen Schätzungen lernt Larder nichts. Liegt ein Produkt im Kühlschrank, zählt ein früherer Kauf mit mehr als 120 Tagen nicht (*Milchreis* trocken und als fertiger Becher).
- **Der passende Ort** (seit 7.19.2): Beim Anlegen von Packungen ist der zuletzt benutzte Ort nur noch ein Startwert. Kennt Larder das Produkt, seine Gruppe oder seine Lagerung, gilt das; Klopapier & Co. kommen dorthin, wo deine Haushaltsartikel liegen, nie in Kühl- oder Gefrierschrank. Einen Ort, den du selbst wählst, ändert Larder nicht. **🧻 … als Haushaltsartikel anlegen** wechselt mit einem Tipp die Art.
- **Zeile korrigieren** (seit 7.19.1, in dieser Liste und unter *Zuletzt eingeräumt*, für alle im Haushalt): **−1** nimmt eine Packung zurück, **✏️** ändert den Namen (kennt Larder das neue Produkt, kommt es gleich an seinen Platz), **🗑** löscht die Zeile. Gelöschtes zählt nicht als Verbrauch, nicht als weggeworfen und nicht als Ausgabe; ein dadurch abgehakter Eintrag der Einkaufsliste ist wieder offen. **↩ Rückgängig** steht direkt daneben, etwa zwei Minuten lang. Ältere Packungen desselben Produkts bleiben unberührt.
- **Woher der Vorschlag kommt** (steht unter der Zeile):
  1. **Gruppe zuerst:** wo die meisten Produkte der [Gruppe](stock.md#gruppen-inhalt-und-grundpreis) liegen – die Gruppe schlägt das Produkt (1× Preiselbeeren im Kühlschrank, 4× im Vorratsschrank → Vorratsschrank),
  2. wo das Produkt selbst meistens liegt,
  3. wo es zuletzt lag,
  4. **laut Haltbarkeitstabelle:** Butter → Ort mit Lagerung Kühlschrank, Mehl → Vorratsschrank, TK-Ware → Gefrierschrank, mit dem dort meistgenutzten Fach.
  **Angebrochene Packungen zählen nicht mit** – ein offenes Glas im Kühlschrank sagt nichts darüber, wo ein geschlossenes hingehört. Auch bekannte Produkte, die du scannst, gehen so an ihren Platz.
- **Haushaltsartikel erkannt:** Deo, Mundspülung, Klopapier & Co. werden als Haushaltsartikel vorgeschlagen (auch alles aus Open Beauty Facts / Open Products Facts). Schon als Packung angelegt? Die **Datenpflege** bietet **In Haushaltsartikel umwandeln** an.
- **Fach-Feld:** **✕** leert es in einem Tipp; wechselst du den Ort, bleibt das Fach nur, wenn es dort schon benutzt wird.

## Nachtragen: zuletzt eingeräumt

<p align="center"><img src="../images/dashboard-putlist-de.png" width="250" alt="Eben eingeräumt"></p>

**Fertig** nach dem Einräumen und **Anlegen** nach einem Kassenbon öffnen **📝 Eben eingeräumt**: eine Liste mit Name und Art der neuen Produkte und mit **Preis**, **MHD**, **Ort** und **Fach** jeder Zeile, alles änderbar, einmal **Speichern** – oder **Später**. Gespeichert wird nur, was sich geändert hat; ein MHD für die neuen Packungen gibt ihnen einen eigenen Eintrag. **Mehr → 📝 Zuletzt eingeräumt** zeigt dieselbe Liste für die letzten 7 Tage (*Nur Unvollständiges* ist voreingestellt), damit du nichts einzeln suchen musst. Seit 7.23.1 gibt es bei der Art auch **Genuss / Hobby**: Zur Wahl stehen dann nur diese Orte, und nach einem MHD wird nicht gefragt.

Nur **unbekannte** Produkte öffnen einen Dialog (siehe unten). Dort bekommt **jedes Produkt seinen eigenen Platz** – vorgeschlagen aus Gruppe, Produkt oder Haltbarkeitstabelle (Butter → Kühlschrank), angebrochene Packungen zählen nicht mit ([Einräumen pro Produkt](#einräumen-pro-produkt-an-seinen-platz)). Details: [Produkte](stock.md#bestand), [Einkaufsmodus](shopping.md#einkaufsmodus).

**Genuss / Hobby erkennen (seit 7.29):** Liegt eine Marke oder Sorte schon in einem [Genuss-Ort](areas.md#genuss--hobby), schlägt Larder für ein neues Produkt diesen Ort vor statt *Haushalt* – beim Einräumen, nach dem Scannen und bei **＋** (dort als Knopf **🎉 Gehört wohl zu Genuss / Hobby**). Es bleibt ein Vorschlag, und nur wer diese Orte sehen darf, bekommt ihn. Gibt es die Marke auch in der Küche, rät Larder nicht.

## Unbekannte Produkte

Einen Strichcode, den Larder noch nicht kennt, sucht es in Open Food Facts (Lebensmittel), Open Beauty Facts, Open Products Facts und Open Pet Food Facts. Unbekannte Produkte werden beim Einräumen, Einkaufen oder Scannen **gesammelt** und **am Ende gemeinsam** angelegt: Lebensmittel als **Packungen**, alles andere als **Haushaltsartikel**. Der Kassenbon markiert Haushaltswaren mit 🧻. Wurde ein Produkt umbenannt, merkt sich Larder seinen Strichcode; Packungen ohne Strichcode lassen sich mit **🔗 Mit Produkt im Vorrat verknüpfen** zuordnen.
