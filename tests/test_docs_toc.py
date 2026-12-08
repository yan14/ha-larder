"""6.32 (#330): every doc page has a complete, current table of contents."""

from pathlib import Path
import subprocess
import sys


def test_tables_of_contents_are_current() -> None:
    root = Path(__file__).resolve().parent.parent
    res = subprocess.run([sys.executable, str(root / "scripts" / "doc_toc.py"), "--check"], capture_output=True, text=True, check=False)
    assert res.returncode == 0, res.stdout
