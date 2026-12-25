"""Tests Block 120 (7.35, #489): the documentation by topic – old links keep working, both languages alike."""

from pathlib import Path
import re
import sys

import pytest

DOCS = Path(__file__).parent.parent / "docs"
sys.path.insert(0, str(DOCS.parent / "scripts"))
from check_docs import anchors  # noqa: E402

NAMES = {"gut-zu-wissen.md": "good-to-know.md"}
# the headings of the three long pages up to 7.34: the app, blueprints, release notes and other projects link to them
OLD = {
    "de/containers.md": (
        "dose-anlegen",
        "im-dashboard-empfohlen",
        "über-die-integration",
        "dose-umbenennen",
        "beutel-und-packungen",
        "bestand",
        "angebrochene-packungen",
        "füllstand-und-gewichte",
        "einräumen-pro-produkt-an-seinen-platz",
        "produktbilder",
        "gruppen-inhalt-und-grundpreis",
        "rückrufwarnungen",
        "inventur",
        "haushaltsartikel",
        "batterien--akkus",
        "wechsel",
        "medikamente-apotheke",
        "gutscheine",
        "bereiche-und-labels",
        "bilder-von-bereichen-und-fächern",
        "lebensmittel-haushalt-oder-apotheke",
        "genuss--hobby",
        "vorlage-für-das-bereichs-label",
        "dosen-befüllen",
        "behältergrößen",
        "vorkochen",
        "nährwerte",
        "allergene-im-haushalt",
        "mehrere-inhalte-in-einer-dose",
        "eigene-mischungen",
    ),
    "de/gut-zu-wissen.md": (
        "wo-ist-was",
        "einlagern-überall-dieselben-regeln",
        "nachtragen-zuletzt-eingeräumt",
        "entnehmen",
        "umräumen",
        "unbekannte-produkte",
        "einkaufsliste-kurz-erklärt",
        "nachkaufen-was-wann",
        "packungen-mit-mehreren-stück",
        "weniger-wegwerfen",
        "mhd",
        "qr-codes-und-nfc-tags",
        "scannen-welche-codes-larder-versteht",
        "schnellzugriff",
        "larder-per-sprache",
        "für-automationen",
        "für-erweiterungen",
        "für-alle-bereiche",
        "wochenplan-und-kalender",
        "sicher-lagern-verbrauchsdatum-aufgetaut-nicht-wieder-einfrieren",
        "funktionen-ausblenden",
        "wer-darf-was",
        "haustiere",
        "lebensmittel-haushalt-apotheke-gutscheine",
        "benachrichtigungen-welcher-blueprint-wofür",
        "sprachen",
        "bedienbarkeit",
        "verbindung-weg-neustart-alte-daten",
        "probleme-lösen-und-fehler-melden",
        "zurück-an-die-community",
        "deine-daten",
    ),
    "de/kitchen.md": (
        "rezepte",
        "rezeptideen",
        "rezeptbuch",
        "fotos-sterne-und-ordnung",
        "suchen-text-teilen-und-drucken",
        "mealie-und-rezepte-aus-anderen-apps",
        "gekocht-küchengeräte-und-mengen",
        "kochmodus",
        "küchen-ansicht",
        "tägliche-zusammenfassung",
        "monatsbericht",
        "jahresrückblick",
        "wochenrückblick",
        "angebrochenes",
        "retten-liste-der-woche",
        "ablaufende-medikamente",
        "am-kühlschrank-und-an-den-fächern",
        "bald-leer-und-rückrufe",
        "wochenplan",
        "wochenvorschlag",
        "woche-füllen-nach-regeln",
        "saisonkalender",
        "einkaufsliste",
        "abteilungen-im-laden",
        "einkaufsmodus",
        "ohne-verbindung",
        "an-der-kasse",
        "angebote",
        "online-bestellung",
        "gemeinsam-einkaufen",
        "wiederkehrende-einkäufe",
        "notvorrat",
        "mhd-im-kalender",
    ),
    "en/containers.md": (
        "adding-a-container",
        "from-the-dashboard-recommended",
        "through-the-integration",
        "renaming-a-container",
        "bags-and-packs",
        "stock",
        "opened-packs",
        "fill-level-and-weights",
        "put-away-each-product-to-its-place",
        "product-pictures",
        "groups-contents-and-unit-price",
        "recall-warnings",
        "stocktake",
        "household-items",
        "batteries--rechargeables",
        "changes",
        "medicines-pharmacy",
        "vouchers",
        "areas-and-labels",
        "pictures-of-areas-and-compartments",
        "food-household-or-pharmacy",
        "genuss--hobby",
        "template-for-the-area-label",
        "filling-containers",
        "container-sizes",
        "batch-cooking",
        "nutrition",
        "allergens-in-the-household",
        "several-contents-in-one-container",
        "own-mixes",
    ),
    "en/good-to-know.md": (
        "where-is-what",
        "putting-things-into-stock-the-same-rules-everywhere",
        "finishing-it-afterwards-recently-put-away",
        "taking-things-out",
        "moving",
        "unknown-products",
        "shopping-list-in-short",
        "buying-again-which-one-when",
        "packs-with-several-pieces",
        "throwing-away-less",
        "best-before-dates",
        "qr-codes-and-nfc-tags",
        "scanning-which-codes-larder-understands",
        "quick-access",
        "larder-by-voice",
        "for-automations",
        "for-add-ons",
        "for-every-area",
        "meal-plan-and-calendar",
        "storing-safely-use-by-date-thawed-do-not-refreeze",
        "hiding-features",
        "who-may-do-what",
        "pets",
        "food-household-pharmacy-vouchers",
        "notifications-which-blueprint-for-what",
        "languages",
        "accessibility",
        "lost-connection-restarts-old-data",
        "troubleshooting-and-reporting-a-bug",
        "back-to-the-community",
        "your-data",
    ),
    "en/kitchen.md": (
        "recipes",
        "recipe-ideas",
        "recipe-book",
        "photos-stars-and-order",
        "search-text-share-and-print",
        "mealie-and-recipes-from-other-apps",
        "cooked-equipment-and-amounts",
        "cooking-mode",
        "kitchen-view",
        "daily-summary",
        "monthly-report",
        "year-review",
        "weekly-review",
        "opened-items",
        "rescue-list-of-the-week",
        "medicines-expiring",
        "at-the-fridge-and-the-compartments",
        "running-low-and-recalls",
        "meal-plan",
        "week-suggestion",
        "fill-the-week-by-rules",
        "seasonal-calendar",
        "shopping-list",
        "store-sections",
        "shopping-mode",
        "without-a-connection",
        "at-the-checkout",
        "offers",
        "online-order",
        "shopping-together",
        "recurring-purchases",
        "emergency-supply",
        "best-before-dates-in-your-calendar",
    ),
}


@pytest.mark.parametrize("page", OLD)
def test_old_anchors_still_exist(page: str) -> None:
    assert not set(OLD[page]) - anchors(DOCS / page, {})


def _shape(page: Path) -> list[int]:
    text = re.sub(r"```.*?```", "", page.read_text(encoding="utf-8"), flags=re.S)
    return [len(m) for m in re.findall(r"^(#+) ", text, re.M)]


def test_both_languages_have_the_same_pages_and_headings() -> None:
    pages = sorted((DOCS / "de").glob("*.md"))
    assert {NAMES.get(p.name, p.name) for p in pages} == {p.name for p in (DOCS / "en").glob("*.md")}
    for page in pages:
        assert _shape(page) == _shape(DOCS / "en" / NAMES.get(page.name, page.name)), page.name


def test_every_page_is_in_the_overview_and_every_blueprint_explained() -> None:
    root = DOCS.parent
    for lang, readme in (("de", "README.de.md"), ("en", "README.md")):
        text = (root / readme).read_text(encoding="utf-8")
        docs = "".join(p.read_text(encoding="utf-8") for p in (DOCS / lang).glob("*.md"))
        for page in (DOCS / lang).glob("*.md"):
            if page.name != "kitchen.md":  # only leads on to the new pages
                assert f"(docs/{lang}/{page.name})" in text, (readme, page.name)
        for blueprint in (root / "blueprints" / "automation" / "larder").glob("*.yaml"):
            assert blueprint.name in docs, (lang, blueprint.name)
