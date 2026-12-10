"""Check the links of the README and the docs (6.34): every relative link points to a file, every #anchor to a heading.

    python3 scripts/check_docs.py   # exit 1 and a list when something is broken (used by the tests)

Anchors follow GitHub's slugs (the same rules as scripts/doc_toc.py); explicit <a id="…"> / <a name="…"> count too.
Links to the web (http, https, mailto) are not fetched.
"""

from __future__ import annotations

from pathlib import Path
import re
import sys
from urllib.parse import unquote

sys.path.insert(0, str(Path(__file__).resolve().parent))
from doc_toc import slug  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
LINK = re.compile(r"(?<!\!)\[[^\]]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)|<img[^>]+src=\"([^\"]+)\"|<a[^>]+href=\"([^\"]+)\"|!\[[^\]]*\]\(([^)\s]+)\)")


def pages() -> list[Path]:
    return sorted([*ROOT.glob("README*.md"), *ROOT.glob("docs/**/*.md")])


def anchors(path: Path, cache: dict[Path, set[str]]) -> set[str]:
    if path not in cache:
        seen: dict[str, int] = {}
        found: set[str] = set()
        fence = False
        for line in path.read_text(encoding="utf-8").split("\n"):
            if line.startswith("```"):
                fence = not fence
            if fence:
                continue
            if m := re.match(r"^#{1,6} (.+?)\s*$", line):
                found.add(slug(m.group(1), seen))
            found.update(re.findall(r"<a\s+(?:id|name)=\"([^\"]+)\"", line))
        cache[path] = found
    return cache[path]


def problems() -> list[str]:
    out: list[str] = []
    cache: dict[Path, set[str]] = {}
    for page in pages():
        text = page.read_text(encoding="utf-8")
        text = re.sub(r"```.*?```", "", text, flags=re.S)  # no links inside code blocks
        for match in LINK.finditer(text):
            target = next(g for g in match.groups() if g)
            if re.match(r"^(https?:|mailto:|data:)", target):
                continue
            file_part, _, anchor = target.partition("#")
            dest = (page.parent / unquote(file_part)).resolve() if file_part else page
            where = f"{page.relative_to(ROOT)}: {target}"
            if not dest.exists():
                out.append(f"{where} – file missing")
                continue
            if anchor and dest.suffix == ".md" and unquote(anchor).lower() not in anchors(dest, cache):
                out.append(f"{where} – no heading for #{anchor}")
    return out


def main() -> int:
    found = problems()
    for line in found:
        print(line)
    print(f"checked {len(pages())} files, problems: {len(found)}")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
