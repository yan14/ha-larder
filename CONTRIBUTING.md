# Contributing

Bug reports, ideas and corrections of the translations are welcome as an [issue](https://github.com/yan14/ha-larder/issues); how to report a bug with the right details is in [Troubleshooting](docs/en/troubleshooting.md#troubleshooting-and-reporting-a-bug).

## Tests

```
pip install -r requirements_test.txt
pytest
ruff check .    # linter, also runs in CI

npm install
npm test        # tests for the frontend (jsdom)
```

`python3 scripts/doc_toc.py` rewrites the tables of contents of the docs, `python3 scripts/check_docs.py` checks their links. Texts and docs exist in German and English; the dashboard also in French and Dutch.

## Structure

The frontend lives in `custom_components/larder/frontend/`: `larder-dashboard.js` (pages, bar, More, navigation), one module per topic (`larder-dashboard-*.js`, e.g. `-items` for packs and stock, `-putaway` for putting away, `-shopping`, `-batteries`, `-safety`, `-tidy`), the texts in `larder-dashboard-strings.js`, the stylesheet in `larder-dashboard-style.js`, `larder-panel.js` (cards and the add/fill dialogs) and `larder-card.js` (Lovelace cards). The backend in `custom_components/larder/` follows the same split.

## Online demo and screenshots

The [online demo](https://yan14.github.io/ha-larder/) and the screenshots come from the real code with demo data (published automatically after every release, workflow `pages.yml`). Locally: serve the repository (`python -m http.server`) and open `docs/demo/dashboard.html?lang=en&view=containers` (options in the file, e.g. `&theme=dark`, `ios`, `mushroom`, `material`; `&width=390` or `&bar=0` without the demo bar for screenshots) or, for the dialogs, `docs/demo/index.html?lang=en&dialog=scan`.

## Releases

Releases are created automatically: when `version` in `manifest.json` is new on `main`, a GitHub workflow creates the tag `v<version>` and a release. Its text is the section `## <version>` of [CHANGELOG.md](CHANGELOG.md) (write it together with the version bump, a test checks that it exists), followed by the automatically generated comparison link.
