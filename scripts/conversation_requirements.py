"""Print the requirements of Home Assistant's conversation integration (hassil, home-assistant-intents).

7.0 (#348): the tests run the voice blueprint through Assist, which needs exactly the versions the installed
Home Assistant pins – so CI installs them from its manifest instead of a fixed list here.
"""

import json
from pathlib import Path

import homeassistant

manifest = Path(homeassistant.__file__).parent / "components" / "conversation" / "manifest.json"
print("\n".join(json.loads(manifest.read_text(encoding="utf-8"))["requirements"]))
