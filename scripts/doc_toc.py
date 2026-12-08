"""Table of contents for the docs (6.32, #330): every ## and ### heading, generated.

    python3 scripts/doc_toc.py          # rewrite the tables of contents
    python3 scripts/doc_toc.py --check  # exit 1 if one is out of date (used by the tests)

The table sits between <!-- toc --> and <!-- /toc --> below the language links. A page without the markers gets
them in place of its old hand-made line of links (the first line before the first ## that links to #anchors).
"""

from __future__ import annotations

from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
PAGES = sorted([*ROOT.glob("docs/de/*.md"), *ROOT.glob("docs/en/*.md")])
START, END = "<!-- toc -->", "<!-- /toc -->"


def slug(heading: str, seen: dict[str, int]) -> str:
    """The anchor GitHub gives a heading (lower case, no punctuation or emoji, spaces → -, duplicates -1, -2 …)."""
    text = re.sub(r"`([^`]*)`", r"\1", heading)
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"[*_]", "", text).strip().lower()
    text = "".join(ch for ch in text if ch.isalnum() or ch in " -_")
    base = text.replace(" ", "-")
    count = seen.get(base, 0)
    seen[base] = count + 1
    return base if count == 0 else f"{base}-{count}"


def label(heading: str) -> str:
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", heading)
    return text.replace("`", "").strip()


def toc(lines: list[str]) -> str:
    seen: dict[str, int] = {}
    out: list[list[str]] = []
    fence = False
    for line in lines:
        if line.startswith("```"):
            fence = not fence
        if fence:
            continue
        if m := re.match(r"^(#{2,3}) (.+?)\s*$", line):
            link = f"[{label(m.group(2))}](#{slug(m.group(2), seen)})"
            if m.group(1) == "##":
                out.append([f"**{link}**"])
            elif out:
                out[-1].append(link)
    return "\n".join(f"- {row[0]}" + (f": {' · '.join(row[1:])}" if len(row) > 1 else "") for row in out)


def render(text: str) -> str:
    lines = text.split("\n")
    first_h2 = next((i for i, line in enumerate(lines) if line.startswith("## ")), len(lines))
    body = toc(lines)
    block = [START, body, END]
    if START in text:
        a = lines.index(START)
        b = lines.index(END)
        return "\n".join([*lines[:a], *block, *lines[b + 1 :]])
    for i in range(first_h2):
        if lines[i].startswith("[") and "](#" in lines[i]:
            return "\n".join([*lines[:i], *block, *lines[i + 1 :]])
    return "\n".join([*lines[:first_h2], *block, "", *lines[first_h2:]])


def main() -> int:
    check = "--check" in sys.argv
    stale = []
    for page in PAGES:
        text = page.read_text(encoding="utf-8")
        new = render(text)
        if new != text:
            stale.append(page.relative_to(ROOT))
            if not check:
                page.write_text(new, encoding="utf-8")
    if check and stale:
        print("Table of contents out of date (run python3 scripts/doc_toc.py):", *stale, sep="\n  ")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
