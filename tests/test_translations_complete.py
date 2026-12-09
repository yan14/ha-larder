"""6.33 (#331): no text is missing in a language – backend text tables and translations/*.json."""

import importlib
import json
from pathlib import Path
import pkgutil

import custom_components.larder as larder

LANGS = ("de", "en", "fr", "nl")
ROOT = Path(larder.__file__).parent


def _flat(data, prefix=""):
    out = set()
    for key, value in data.items():
        if isinstance(value, dict):
            out |= _flat(value, f"{prefix}{key}.")
        else:
            out.add(prefix + key)
    return out


def test_translation_files_have_the_same_keys() -> None:
    files = {lang: _flat(json.loads((ROOT / "translations" / f"{lang}.json").read_text(encoding="utf-8"))) for lang in LANGS}
    for lang in ("de", "fr", "nl"):
        assert sorted(files["en"] - files[lang]) == [], lang


def test_backend_text_tables_have_every_language() -> None:
    problems = []
    tables = 0
    for info in pkgutil.iter_modules([str(ROOT)]):
        module = importlib.import_module(f"custom_components.larder.{info.name}")
        for name, value in vars(module).items():
            if not (isinstance(value, dict) and {"de", "en"} <= set(value) and isinstance(value.get("en"), dict)):
                continue
            tables += 1
            en = set(value["en"])
            for lang in LANGS:
                if lang not in value:
                    problems.append(f"{info.name}.{name}: no {lang}")
                elif isinstance(value[lang], dict) and (miss := en - set(value[lang])):
                    problems.append(f"{info.name}.{name} {lang}: {sorted(miss)}")
    assert tables >= 10
    assert problems == []
