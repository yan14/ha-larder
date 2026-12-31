"""Generates blueprints/automation/larder/voice.yaml (sentences per intent and language): python scripts/voice_blueprint.py blueprints/automation/larder/voice.yaml"""
import sys

C = {"de": "(dose|box|behälter)", "en": "(box|container)", "fr": "(boîte|boite|bac|contenant)", "nl": "(bak|doos)"}
S = {
 "how_much": {
  "de": ["wie viel {product} (ist|sind|haben wir) [noch] [da]", "wie viel ist [noch] von {product} [da|übrig]", "wie viel {product} ist noch übrig"],
  "en": ["how much {product} is left", "how much {product} do we have [left]", "how much is left of {product}", "how much {product} is there [left]"],
  "fr": ["combien de {product} reste-t-il", "combien reste-t-il de {product}", "quelle quantité de {product} reste-t-il", "combien de {product} avons-nous [encore]"],
  "nl": ["hoeveel {product} is er nog", "hoeveel {product} hebben we nog", "hoeveel is er nog van {product}"],
 },
 "have": {
  "de": ["haben wir [noch] {product}", "gibt es [noch] {product}", "ist [noch] {product} da", "sind [noch] {product} da", "habe ich [noch] {product}"],
  "en": ["do we [still] have [any] {product}", "have we got [any] {product}", "is there [any] {product} left", "are there [any] {product} left", "is there [any] {product}"],
  "fr": ["est-ce qu'on a [encore] {product}", "on a [encore] {product}", "il reste {product}", "est-ce qu'il reste {product}"],
  "nl": ["hebben we [nog] {product}", "is er [nog] {product}", "zijn er [nog] {product}"],
 },
 "where": {
  "de": ["wo (ist|sind|liegt|liegen|steht|stehen) {product}", "wo finde ich {product}"],
  "en": ["where (is|are) {product}", "where do i find {product}", "where can i find {product}"],
  "fr": ["où (est|sont) {product}", "où est-ce que je trouve {product}", "où se trouve {product}"],
  "nl": ["waar (is|zijn|ligt|liggen|staat|staan) {product}", "waar vind ik {product}"],
 },
 "expiring": {
  "de": ["was läuft bald ab", "was muss bald weg", "was muss weg", "was ist abgelaufen", "was muss bald verbraucht werden"],
  "en": ["what expires soon", "what is expiring [soon]", "what has expired", "what needs to be used up [soon]"],
  "fr": ["qu'est-ce qui périme bientôt", "qu'est-ce qui est périmé", "qu'est-ce qu'il faut consommer bientôt"],
  "nl": ["wat verloopt binnenkort", "wat is verlopen", "wat moet op", "wat moet binnenkort op"],
 },
 "container": {
  "de": ["was ist in [der |dem ]" + C["de"] + " {container}", "was ist in " + C["de"] + " {container}"],
  "en": ["what is in [the ]" + C["en"] + " {container}", "what's in [the ]" + C["en"] + " {container}"],
  "fr": ["qu'est-ce qu'il y a dans la " + C["fr"] + " {container}", "qu'y a-t-il dans la " + C["fr"] + " {container}"],
  "nl": ["wat zit er in [de ]" + C["nl"] + " {container}"],
 },
 "cook_today": {
  "de": ["was koche ich heute", "was kochen wir heute", "was gibt es heute [zu essen]", "was essen wir heute"],
  "en": ["what (shall|should) i cook today", "what's for dinner [today]", "what is for dinner [today]", "what are we eating today"],
  "fr": ["qu'est-ce que je cuisine aujourd'hui", "qu'est-ce qu'on mange aujourd'hui", "qu'est-ce qu'on mange ce soir"],
  "nl": ["wat kook ik vandaag", "wat eten we vandaag", "wat eten we vanavond"],
 },
 "rescue_month": {
  "de": ["wie viel haben wir [diesen monat] gerettet", "wie ist unsere rettungsquote [diesen monat]", "wie viel haben wir [diesen monat] weggeworfen"],
  "en": ["how much did we rescue [this month]", "what is our rescue rate [this month]", "how much did we throw away [this month]"],
  "fr": ["combien avons-nous sauvé [ce mois-ci]", "quel est notre taux de sauvetage [ce mois-ci]"],
  "nl": ["hoeveel hebben we [deze maand] gered", "wat is ons reddingspercentage [deze maand]"],
 },
 "streak": {
  "de": ["was ist unsere serie", "wie lange haben wir nichts [mehr] weggeworfen", "seit wann haben wir nichts [mehr] weggeworfen"],
  "en": ["what is our streak", "how long have we not thrown anything away", "since when have we thrown nothing away"],
  "fr": ["quelle est notre série", "depuis combien de temps n'avons-nous rien jeté"],
  "nl": ["wat is onze reeks", "hoe lang hebben we niets weggegooid"],
 },
 "recipe_nutrition": {
  "de": ["wie viele kalorien hat [der|die|das] {product} [pro portion]", "wie viel eiweiß hat [der|die|das] {product} [pro portion]", "nährwerte [von|vom|für] [der|die|das] {product}"],
  "en": ["how many calories (does|do) [the] {product} have [per portion|per serving]", "how much protein (does|do) [the] {product} have [per portion|per serving]"],
  "fr": ["combien de calories a [le|la|les] {product} [par portion]", "combien de protéines a [le|la|les] {product} [par portion]"],
  "nl": ["hoeveel calorieën heeft [de|het] {product} [per portie]", "hoeveel eiwit heeft [de|het] {product} [per portie]"],
 },
 "offers_needed": {
  "de": ["was ist [diese woche] im angebot[,] das wir brauchen", "welche angebote brauchen wir [diese woche]", "gibt es [diese woche] angebote für uns"],
  "en": ["what is on offer [this week] that we need", "which offers do we need [this week]", "are there offers for us [this week]"],
  "fr": ["qu'est-ce qui est en promo [cette semaine] dont on a besoin", "quelles promos nous intéressent [cette semaine]"],
  "nl": ["wat is er [deze week] in de aanbieding dat we nodig hebben", "welke aanbiedingen hebben we nodig [deze week]"],
 },
 "offer_for": {
  "de": ["(ist|sind) {product} [gerade|diese woche] im angebot", "gibt es {product} [gerade|diese woche] im angebot"],
  "en": ["(is|are) {product} on (offer|sale) [this week]", "is there an offer for {product}"],
  "fr": ["est-ce que {product} est en promo[tion]", "y a-t-il une promo sur {product}"],
  "nl": ["(is|zijn) {product} in de aanbieding [deze week]", "is er een aanbieding voor {product}"],
 },
 "cook_mealie": {
  "de": ["was kann ich aus mealie kochen", "was koche ich aus mealie", "welches mealie rezept passt [heute]"],
  "en": ["what can i cook from mealie", "which mealie recipe fits [today]"],
  "fr": ["qu'est-ce que je peux cuisiner avec mealie", "quelle recette mealie convient"],
  "nl": ["wat kan ik uit mealie koken", "welk mealie recept past [vandaag]"],
 },
 "running_low": {
  "de": ["was geht zur neige", "was ist fast leer", "was müssen wir nachkaufen", "was ist knapp"],
  "en": ["what is running low", "what are we running low on", "what do we need to buy"],
  "fr": ["qu'est-ce qui va manquer", "qu'est-ce qu'il faut racheter"],
  "nl": ["wat raakt op", "wat moeten we kopen", "wat is bijna op"],
 },
 "shopping_list": {
  "de": ["was steht auf der einkaufsliste", "lies [mir] die einkaufsliste vor"],
  "en": ["what is on the shopping list", "what's on the shopping list", "read [me] the shopping list"],
  "fr": ["qu'est-ce qu'il y a sur la liste de courses", "lis[-moi] la liste de courses"],
  "nl": ["wat staat er op de boodschappenlijst", "lees de boodschappenlijst voor"],
 },
 "used_up": {
  "de": ["ich habe {product} (gegessen|aufgebraucht|getrunken|verbraucht|aufgegessen)", "wir haben {product} (gegessen|aufgebraucht|getrunken|verbraucht|aufgegessen)", "{product} (ist|sind) (leer|aufgebraucht|alle)"],
  "en": ["i (ate|finished|drank) {product}", "i used up {product}", "we (ate|finished|drank) {product}", "{product} (is|are) (used up|all gone)"],
  "fr": ["j'ai (mangé|fini|terminé|bu) {product}", "on a (mangé|fini|terminé|bu) {product}", "{product} est (fini|terminé|vide)"],
  "nl": ["ik heb {product} (opgegeten|opgemaakt|opgedronken)", "we hebben {product} (opgegeten|opgemaakt|opgedronken)", "{product} is op"],
 },
 "thrown_away": {
  "de": ["ich habe {product} weggeworfen", "wir haben {product} weggeworfen", "{product} (ist|sind) (schlecht|weggeworfen|verdorben)"],
  "en": ["i threw away {product}", "i threw {product} away", "we threw away {product}", "{product} (is|are) (bad|spoiled|thrown away)"],
  "fr": ["j'ai jeté {product}", "on a jeté {product}", "{product} est (pourri|périmé|jeté)"],
  "nl": ["ik heb {product} weggegooid", "we hebben {product} weggegooid", "{product} is (bedorven|weggegooid)"],
 },
 "opened": {
  "de": ["ich habe {product} (geöffnet|angebrochen|aufgemacht)", "{product} ist angebrochen"],
  "en": ["i opened {product}", "we opened {product}"],
  "fr": ["j'ai (ouvert|entamé) {product}", "{product} est entamé"],
  "nl": ["ik heb {product} (geopend|aangebroken|opengemaakt)", "{product} is aangebroken"],
 },
 "add_to_list": {
  "de": ["(setz|schreib|pack) {product} auf die einkaufsliste", "{product} auf die einkaufsliste", "wir brauchen {product}"],
  "en": ["(add|put) {product} (on|to|onto) the shopping list", "{product} on the shopping list", "we need {product}"],
  "fr": ["(ajoute|mets) {product} sur la liste de courses", "il faut acheter {product}"],
  "nl": ["zet {product} op de boodschappenlijst", "we hebben {product} nodig"],
 },
 "fill": {
  "de": ["(fülle|füll) [die ]" + C["de"] + " {container} mit {content}", "in [die ]" + C["de"] + " {container} kommt {content}"],
  "en": ["fill [the ]" + C["en"] + " {container} with {content}"],
  "fr": ["remplis la " + C["fr"] + " {container} avec {content}"],
  "nl": ["vul [de ]" + C["nl"] + " {container} met {content}"],
 },
 "cook_next": {
  "de": ["nächster schritt", "weiter im rezept", "wie geht es weiter", "wie geht's weiter", "nächster schritt (bei|beim|bei den|bei der|für|vom|von) {name}"],
  "en": ["next step", "what's the next step", "what is the next step", "next step (for|of) [the ]{name}"],
  "fr": ["étape suivante", "quelle est l'étape suivante", "étape suivante (pour|de|du) {name}"],
  "nl": ["volgende stap", "wat is de volgende stap", "volgende stap (voor|van|bij) [de |het ]{name}"],
 },
 "cook_back": {
  "de": ["vorheriger schritt", "[einen ]schritt zurück"],
  "en": ["previous step", "go back [a|one] step", "one step back"],
  "fr": ["étape précédente", "reviens à l'étape précédente"],
  "nl": ["vorige stap", "[een ]stap terug"],
 },
 "cook_repeat": {
  "de": ["wiederhole den schritt", "was ist der aktuelle schritt", "lies den schritt [noch mal |nochmal ]vor"],
  "en": ["repeat the step", "read the step [again]", "what is the current step"],
  "fr": ["répète l'étape", "relis l'étape", "quelle est l'étape actuelle"],
  "nl": ["herhaal de stap", "lees de stap [nog eens ]voor", "wat is de huidige stap"],
 },
 "cook_amount": {
  "de": ["wie viel {product} (brauche ich|braucht das rezept|kommt rein|kommt dazu)", "wie viele {product} (brauche ich|braucht das rezept|kommen rein)"],
  "en": ["how (much|many) {product} do i need", "how (much|many) {product} does the recipe need"],
  "fr": ["combien de {product} (faut-il|il faut|dans la recette)"],
  "nl": ["hoeveel {product} heb ik nodig", "hoeveel {product} moet erin"],
 },
 "cook_timer": {
  "de": ["kochtimer {minutes} minuten", "kochtimer {minutes} minuten für {name}", "kochtimer für {name} {minutes} minuten", "(stelle|starte|stell|start) [einen ]kochtimer (für|auf) {minutes} minuten"],
  "en": ["cooking timer [for ]{minutes} minutes", "cooking timer [for ]{minutes} minutes for {name}", "set a cooking timer for {minutes} minutes"],
  "fr": ["minuteur cuisine [de ]{minutes} minutes", "minuteur cuisine [de ]{minutes} minutes pour {name}"],
  "nl": ["kooktimer [van ]{minutes} minuten", "kooktimer [van ]{minutes} minuten voor {name}"],
 },
 "cook_timer_left": {
  "de": ["wie lange laufen die kochtimer [noch]", "wie lange läuft der kochtimer [noch]"],
  "en": ["how long (are|is) the cooking timer[s] [still running]", "cooking timer status"],
  "fr": ["combien de temps reste-t-il sur le minuteur cuisine"],
  "nl": ["hoe lang loopt de kooktimer nog"],
 },
 "put_away": {
  "de": ["(ich habe|wir haben) {product} (gekauft|eingeräumt|eingekauft)", "{product} (ist|sind) im (wagen|korb|einkaufswagen|einkaufskorb)", "(leg|lege|pack|packe|räum|räume|bring|bringe) {product} (in|ins|in den|in die|in das) {place}",
         "(ich habe|wir haben) {product} (in|ins|in den|in die|in das) {place} (gelegt|gestellt|geräumt|eingeräumt)"],
  "en": ["(i|we) bought {product}", "{product} (is|are) in the (cart|basket|trolley)", "(i|we) put away {product}", "put {product} (in|into) [the ]{place}"],
  "fr": ["(j'ai|on a) acheté {product}", "{product} (est|sont) dans le (caddie|chariot|panier)", "(j'ai|on a) rangé {product}", "(range|mets) {product} dans {place}"],
  "nl": ["(ik heb|we hebben) {product} (gekocht|opgeborgen)", "{product} (zit|zitten|ligt|liggen) in de (kar|winkelwagen|mand)", "(zet|leg) {product} in [de |het ]{place}"],
 },
 "plan_show": {
  "de": ["was gibt es (morgen|übermorgen|heute abend|[am |nächsten ](montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)|am wochenende)", "was (essen|kochen) wir (morgen|übermorgen|heute abend|[am |nächsten ](montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)|am wochenende)", "was ist (morgen|übermorgen|heute abend|[am |nächsten ](montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)|am wochenende) geplant", "was ist diese woche geplant", "was steht diese woche auf dem (plan|wochenplan|speiseplan)", "was gibt es diese woche"],
  "en": ["what's for dinner (tomorrow|the day after tomorrow|tonight|[on |next ](monday|tuesday|wednesday|thursday|friday|saturday|sunday)|at the weekend|on the weekend)", "what is for dinner (tomorrow|the day after tomorrow|tonight|[on |next ](monday|tuesday|wednesday|thursday|friday|saturday|sunday)|at the weekend|on the weekend)", "what are we eating (tomorrow|the day after tomorrow|tonight|[on |next ](monday|tuesday|wednesday|thursday|friday|saturday|sunday)|at the weekend|on the weekend)", "what is planned (tomorrow|the day after tomorrow|tonight|[on |next ](monday|tuesday|wednesday|thursday|friday|saturday|sunday)|at the weekend|on the weekend)", "what is planned this week", "what's on the (meal|week) plan [this week]"],
  "fr": ["qu'est-ce qu'on mange (demain|après demain|ce soir|[le |ce ](lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)|ce week end)", "qu'est-ce qui est prévu (demain|après demain|ce soir|[le |ce ](lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)|ce week end)", "qu'est-ce qui est prévu cette semaine", "qu'est-ce qu'on mange cette semaine"],
  "nl": ["wat eten we (morgen|overmorgen|vanavond|[op |volgende ](maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)|in het weekend)", "wat staat er (morgen|overmorgen|vanavond|[op |volgende ](maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)|in het weekend) gepland", "wat staat er deze week gepland", "wat eten we deze week"],
 },
 "plan_add": {
  "de": ["(plane|plan) {product} (für|am) {day}", "(trag|trage) {product} (für|am) {day} ein", "(setz|setze) {product} (für|am) {day} auf den (plan|wochenplan|speiseplan)"],
  "en": ["plan {product} (for|on) {day}", "put {product} on the (meal|week) plan (for|on) {day}"],
  "fr": ["(prévois|planifie) {product} pour {day}", "(prévois|planifie) {product} le {day}"],
  "nl": ["plan {product} (voor|op) {day}", "zet {product} (voor|op) {day} op het (menu|weekmenu)"],
 },
 "plan_move": {
  "de": ["(schieb|schiebe|verschieb|verschiebe|leg|lege) {product} (auf|nach) {day}"],
  "en": ["(move|push) {product} to {day}"],
  "fr": ["(décale|déplace|repousse) {product} (à|au|pour) {day}"],
  "nl": ["(verschuif|verzet) {product} naar {day}"],
 },
 "cooked": {
  "de": ["(wir haben|ich habe) gekocht", "(ich habe|wir haben) {product} gekocht", "das essen ist fertig"],
  "en": ["(we|i) (cooked|have cooked)", "(i|we) (cooked|made) {product}", "dinner is ready"],
  "fr": ["(on a|j'ai) cuisiné", "(j'ai|on a) (cuisiné|préparé) {product}", "le repas est prêt"],
  "nl": ["(we hebben|ik heb) gekookt", "(ik heb|we hebben) {product} gekookt", "het eten is klaar"],
 },
 "plan_fill": {
  "de": ["(füll|fülle) die woche", "(plane|plan) die woche", "mach (einen|den) wochenplan"],
  "en": ["fill the week", "plan the week", "make a (meal|week) plan"],
  "fr": ["remplis la semaine", "planifie la semaine", "fais le planning de la semaine"],
  "nl": ["vul de week", "plan de week", "maak een weekmenu"],
 },
 "shop_list": {
  "de": ["was fehlt noch (bei|im|beim) {place}", "was (brauche ich|brauchen wir|muss ich holen|hole ich) (bei|im|beim) {place}", "was steht (bei|für) {place} auf der [einkaufs]liste"],
  "en": ["what is still missing at {place}", "what (do i|do we) need (at|from) {place}", "what's (left|missing) at {place}"],
  "fr": ["qu'est-ce qu'il (faut|manque) (chez|à) {place}", "qu'est-ce que je dois acheter chez {place}"],
  "nl": ["wat (moet ik halen|hebben we nodig) bij {place}", "wat ontbreekt nog bij {place}"],
 },
 "shop_for": {
  "de": ["was brauche ich (für|am) {day}", "was (fehlt|brauchen wir) noch (für|am) {day}", "was (fehlt|brauchen wir) (für|am) {day}"],
  "en": ["what (do i|do we) need for {day}", "what is [still ]missing for {day}"],
  "fr": ["qu'est-ce qu'il (me|nous) faut pour {day}", "qu'est-ce qui manque pour {day}"],
  "nl": ["wat heb ik nodig voor {day}", "wat hebben we nodig voor {day}", "wat ontbreekt [nog ]voor {day}"],
 },
 "changed": {
  "de": ["(ich habe|wir haben) {product} (gewechselt|getauscht|ausgetauscht|erneuert)", "{product} (gewechselt|getauscht|ausgetauscht|erneuert)"],
  "en": ["(i|we) (changed|replaced) {product}", "{product} (changed|replaced)"],
  "fr": ["(j'ai|on a) (changé|remplacé) {product}", "{product} (changé|changée|changées|changés|remplacé|remplacées)"],
  "nl": ["(ik heb|we hebben) {product} (vervangen|verwisseld)", "{product} (vervangen|verwisseld)"],
 },
 "charged": {
  "de": ["(ich habe|wir haben) {product} (geladen|aufgeladen)", "{product} (geladen|aufgeladen)"],
  "en": ["(i|we) (charged|recharged) {product}", "{product} (charged|recharged)"],
  "fr": ["(j'ai|on a) (chargé|rechargé) {product}", "{product} (chargé|chargée|rechargé|rechargée)"],
  "nl": ["(ik heb|we hebben) {product} opgeladen", "{product} opgeladen"],
 },
 "battery_type": {
  "de": ["welche (batterien|batterie|knopfzelle) (braucht|hat|nimmt) {product}", "was für (batterien|eine batterie) (braucht|hat) {product}"],
  "en": ["(which|what) (batteries|battery) does {product} (need|take|use)"],
  "fr": ["quelles piles (faut il pour|pour|prend) {product}"],
  "nl": ["welke (batterijen|batterij) (heeft|gebruikt|neemt) {product} [nodig]"],
 },
 "battery_stock": {
  "de": ["wie viele {product} (batterien|akkus) haben wir [noch]", "wie viele batterien {product} haben wir [noch]"],
  "en": ["how many {product} batteries (do we have|are left)"],
  "fr": ["combien de piles {product} (avons nous|on a|reste t il)"],
  "nl": ["hoeveel {product} batterijen hebben we [nog]"],
 },
 "in_place|here": {
  "de": ["was (ist|liegt|haben wir) hier", "was ist hier drin", "was steht hier"],
  "en": ["what is (in )here", "what do we have (in )here", "what's (in )here"],
  "fr": ["qu'est-ce qu'il y a ici", "qu'est-ce qu'on a ici"],
  "nl": ["wat (ligt|staat|is) hier", "wat hebben we hier"],
 },
 "expiring|here": {
  "de": ["was läuft hier [bald] ab", "was muss hier [bald] weg"],
  "en": ["what expires (here|in here) [soon]", "what (here|in here) expires [soon]"],
  "fr": ["qu'est-ce qui périme ici"],
  "nl": ["wat verloopt hier [binnenkort]"],
 },
 "put_away|here": {
  "de": ["(leg|lege|pack|packe|stell|stelle|räum|räume) {product} (hierher|hierhin|hier hin|hier rein)"],
  "en": ["put {product} (here|in here)"],
  "fr": ["(range|mets) {product} ici"],
  "nl": ["(zet|leg) {product} hier"],
 },
 "in_place": {
  "de": ["was (liegt|lagert) (im|in der|in dem|auf dem|auf der) {place}", "was haben wir (im|in der|in dem) {place}", "was ist (im|in der|in dem) {place} drin"],
  "en": ["what (is|'s) (stored|kept) in the {place}", "what do we have in the {place}"],
  "fr": ["qu'est-ce qu'on a dans {place}", "qu'est-ce qui est rangé dans {place}"],
  "nl": ["wat ligt er in [de |het ]{place}", "wat hebben we in [de |het ]{place}"],
 },
 "freeze": {
  "de": ["(ich habe|wir haben) {product} eingefroren", "friere {product} ein", "frier {product} ein"],
  "en": ["(i|we) froze {product}", "(i|we) put {product} in the freezer", "freeze {product}"],
  "fr": ["(j'ai|on a) congelé {product}", "congèle {product}"],
  "nl": ["(ik heb|we hebben) {product} ingevroren", "vries {product} in"],
 },
 "thaw": {
  "de": ["(ich habe|wir haben) {product} zum auftauen (rausgenommen|herausgenommen|rausgelegt)", "(ich taue|wir tauen) {product} auf", "{product} taut auf", "(ich habe|wir haben) {product} aufgetaut"],
  "en": ["(i|we) took {product} out to thaw", "(i'm|i am|we're|we are) thawing {product}", "{product} is thawing", "(i|we) thawed {product}"],
  "fr": ["(j'ai|on a) sorti {product} pour [le |la |les ]décongeler", "(je décongèle|on décongèle) {product}", "{product} décongèle"],
  "nl": ["(ik heb|we hebben) {product} uit de vriezer gehaald", "(ik ontdooi|we ontdooien) {product}", "{product} ontdooit"],
 },
 "shelf_life": {
  "de": ["wie lange hält [sich ]{product}", "wie lange (ist|sind) {product} haltbar", "wie lange kann ich {product} (aufheben|aufbewahren|lagern)"],
  "en": ["how long does {product} (keep|last)", "how long (is|are) {product} good [for]", "how long can i keep {product}"],
  "fr": ["combien de temps se conserve[nt] {product}", "combien de temps (garder|conserver) {product}"],
  "nl": ["hoe lang (is|blijft|zijn|blijven) {product} houdbaar", "hoe lang kan ik {product} bewaren"],
 },
 "undo": {
  "de": ["(mach|mache) das rückgängig", "rückgängig [machen]"],
  "en": ["undo that", "undo [the ]last booking"],
  "fr": ["annule ça", "annule la dernière réservation"],
  "nl": ["maak dat ongedaan", "ongedaan maken"],
 },
}
HEAD = """blueprint:
  name: Larder – by voice (Assist)
  description: >
    Ask Larder and book by voice with Home Assistant's own Assist (phone, watch, Voice PE): "Do we have milk?",
    "Where is the ketchup?", "What expires soon?", "What is in box 3?", "What shall I cook today?",
    "I ate the yoghurt", "I opened the ketchup", "Put butter on the shopping list", "Fill box 3 with chili" –
    in German, English, French and Dutch. Bookings follow the dashboard's rules, are in the journal as by voice
    and can be undone there. While cooking (cooking mode): "Next step", "How much flour do I need?",
    "Cooking timer 10 minutes for pasta". Since 7.2: "I ate 2 yoghurts", "I bought milk", "What do we have in
    the fridge?", "I froze the chili", "How long does opened cream keep?", "Undo that". Since 7.5 on Voice PE
    and other satellites: follow-up questions ("Onto the shopping list?" – "Yes") and "here" for the speaker's
    area ("What is here?", "What expires here?", "Put the butter here"). Since 7.6: "What's for dinner
    tomorrow?", "Plan lasagne for Friday", "Move the curry to tomorrow", "We cooked", "Fill the week", "What do I
    need at dm?", "What do I need for Friday?", "Milk is in the cart", "Water filter changed", "Drill battery
    charged", "Which batteries does the smoke detector need?", "How many AA batteries do we have?". AI conversation agents (OpenAI, Anthropic, Google, Ollama …) know Larder without
    this blueprint.
    Larder per Sprache: Fragen und Buchungen über Assist auf Deutsch, Englisch, Französisch und Niederländisch.
  domain: automation
  source_url: https://github.com/yan14/ha-larder/blob/main/blueprints/automation/larder/voice.yaml
  input: {}

mode: parallel
max: 10

triggers:
"""
TAIL = """
actions:
  - variables:
      what: "{{ trigger.id.split('|')[0] }}"
      lang: "{{ trigger.id.split('|')[-1] }}"
      here: "{{ trigger.id.split('|') | length > 2 }}"
  - action: larder.voice
    data:
      intent: "{{ what }}"
      language: "{{ lang }}"
      product: "{{ trigger.slots.product | default('') }}"
      container: "{{ trigger.slots.container | default('') }}"
      content: "{{ trigger.slots.content | default('') }}"
      minutes: "{{ trigger.slots.minutes | default('') }}"
      name: "{{ trigger.slots.name | default('') }}"
      place: "{{ 'here' if here else trigger.slots.place | default('') }}"
      day: "{{ trigger.slots.day | default(trigger.sentence) }}"
      satellite: "{{ trigger.satellite_id or '' }}"
      device_id: "{{ trigger.device_id or '' }}"
    response_variable: answer
  - set_conversation_response: "{{ answer.speech }}"
"""
out = [HEAD]
for what, langs in S.items():
    for lang, sentences in langs.items():
        # "in_place|here" → id "in_place|here|de": the place is the speaker's area
        out.append(f"  - trigger: conversation\n    id: \"{what}|{lang}\"\n    command:\n")
        for s in sentences:
            out.append(f"      - \"{s}\"\n")
out.append(TAIL)
open(sys.argv[1], "w").write("".join(out))
