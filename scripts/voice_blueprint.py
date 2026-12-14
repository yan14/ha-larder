"""Generates blueprints/automation/larder/voice.yaml (sentences per intent and language): python scripts/voice_blueprint.py blueprints/automation/larder/voice.yaml"""
import sys

C = {"de": "(dose|box|behälter)", "en": "(box|container)", "fr": "(boîte|boite|bac)", "nl": "(bak|doos)"}
S = {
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
  "de": ["nächster schritt", "weiter im rezept", "wie geht es weiter", "wie geht's weiter"],
  "en": ["next step", "what's the next step", "what is the next step"],
  "fr": ["étape suivante", "quelle est l'étape suivante"],
  "nl": ["volgende stap", "wat is de volgende stap"],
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
  "de": ["(ich habe|wir haben) {product} (gekauft|eingeräumt|eingekauft)", "(leg|lege|pack|packe|räum|räume|bring|bringe) {product} (in|ins|in den|in die|in das) {place}",
         "(ich habe|wir haben) {product} (in|ins|in den|in die|in das) {place} (gelegt|gestellt|geräumt|eingeräumt)"],
  "en": ["(i|we) bought {product}", "(i|we) put away {product}", "put {product} (in|into) [the ]{place}"],
  "fr": ["(j'ai|on a) acheté {product}", "(j'ai|on a) rangé {product}", "(range|mets) {product} dans {place}"],
  "nl": ["(ik heb|we hebben) {product} (gekocht|opgeborgen)", "(zet|leg) {product} in [de |het ]{place}"],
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
    area ("What is here?", "What expires here?", "Put the butter here"). AI conversation agents (OpenAI, Anthropic, Google, Ollama …) know Larder without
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
