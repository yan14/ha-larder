"""6.39 (Block 84, #345): the online demo on GitHub Pages."""

from pathlib import Path
import re

ROOT = Path(__file__).parent.parent
DEMO = ROOT / "docs" / "demo"
WORKFLOW = ROOT / ".github" / "workflows" / "pages.yml"
URL = "https://yan14.github.io/ha-larder/"


def test_demo_loads_nothing_from_the_root_of_the_host() -> None:
    """On Pages the demo lives under /ha-larder/ – an absolute path would load from yan14.github.io/ and fail."""
    for page in DEMO.glob("*.html"):
        text = page.read_text(encoding="utf-8")
        assert not re.search(r'(import|src=|href=)\s*"?/(custom_components|docs|assets)/', text), page.name


def test_workflow_copies_what_the_demo_loads() -> None:
    flow = WORKFLOW.read_text(encoding="utf-8")
    assert "workflows: [Release]" in flow and "deploy-pages" in flow
    for path in ("docs/demo", "custom_components/larder/frontend", "assets/icon.svg", "docs/demo/start.html"):
        assert path in flow and (ROOT / path).exists(), path
    # everything the demo imports relatively is inside what the workflow copies
    for page in DEMO.glob("*.html"):
        for target in re.findall(r'import\s+(?:[^"]+from\s+)?"(\.[^"]+)"', page.read_text(encoding="utf-8")):
            resolved = (page.parent / target).resolve()
            assert resolved.exists(), (page.name, target)
            rel = resolved.relative_to(ROOT).as_posix()
            assert rel.startswith(("docs/demo/", "custom_components/larder/frontend/")), rel


def test_demo_bar_languages_designs_reset() -> None:
    text = (DEMO / "dashboard.html").read_text(encoding="utf-8")
    for role in ("demo-lang", "demo-theme", "demo-reset"):
        assert role in text
    for lang in ('["de", "Deutsch"]', '["en", "English"]', '["fr", "Français"]', '["nl", "Nederlands"]'):
        assert lang in text
    # screenshots keep working without the bar
    assert '!q.has("width") && q.get("bar") !== "0"' in text
    start = (DEMO / "start.html").read_text(encoding="utf-8")
    assert "__VERSION__" in start and "docs/demo/dashboard.html?lang=" in start


def test_readme_links_the_demo() -> None:
    for readme in ("README.md", "README.de.md"):
        text = (ROOT / readme).read_text(encoding="utf-8")
        assert f"]({URL})" in text and "docs/images/demo-qr.png" in text, readme
    assert (ROOT / "docs" / "images" / "demo-qr.png").stat().st_size > 200
