"""6.34: every relative link and #anchor in the README and the docs points somewhere."""

from pathlib import Path
import subprocess
import sys


def test_doc_links_resolve() -> None:
    root = Path(__file__).resolve().parent.parent
    res = subprocess.run([sys.executable, str(root / "scripts" / "check_docs.py")], capture_output=True, text=True, check=False)
    assert res.returncode == 0, res.stdout
