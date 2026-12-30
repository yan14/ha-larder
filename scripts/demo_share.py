"""QR codes and links of the demo recipes (docs/demo/share-data.js) – run after changing the recipes of the demo.

The online demo has no Home Assistant behind it, so what `larder/recipe_share` answers is written down here.
"""

import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
from custom_components.larder.recipe_share import share_link, share_qr  # noqa: E402

page = (ROOT / "docs/demo/dashboard.html").read_text()
source = re.search(r"const recipes = de \? \[.*?\n\] : \[.*?\n\];", page, re.DOTALL).group(0)
data = {}
for lang in ("de", "en"):
    script = f"const de = {'true' if lang == 'de' else 'false'}; const day = () => ''; const ago = () => ''; {source} console.log(JSON.stringify(recipes));"
    recipes = json.loads(subprocess.run(["node", "-e", script], check=True, capture_output=True, text=True).stdout)
    for recipe in recipes:
        link = share_link(recipe)
        svg, logo = share_qr(link)
        data[f"{lang}:{recipe['id']}"] = {"link": link, "qr": svg, "logo": logo}
(ROOT / "docs/demo/share-data.js").write_text("// Written by scripts/demo_share.py – do not edit\nexport const SHARE = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n")
print({k: len(v["qr"]) for k, v in data.items()})
