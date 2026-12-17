#!/usr/bin/env python3
"""focus_seam.py — put hub/focus-seam.mjs's one function into the HAND pages, verbatim (261217). Doors import it and the
bridge inlines it; metronome and triadetudes carry its source between the two FOCUS SEAM marks.

    python3 tools/focus_seam.py            check: exit 1 if a page's copy differs
    python3 tools/focus_seam.py --write    replace each copy (then build, inspect, and tools/site_locks.py update)
"""
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PAGES = ["metronome", "triadetudes"]
MARK = re.compile(r"(/\* FOCUS SEAM[^\n]*\*/\n)([\s\S]*?)(/\* /FOCUS SEAM \*/\n)")


def seam():
    src = (REPO / "hub" / "focus-seam.mjs").read_text()
    return src[src.index("export function focusSeam"):].removeprefix("export ")


def main(write):
    bad = []
    for slug in PAGES:
        f = REPO / "site" / "studies" / slug / "study.html"
        page = f.read_text()
        m = MARK.search(page)
        if not m:
            sys.exit(f"{slug}: no FOCUS SEAM marks")
        if m.group(2) != seam():
            bad.append(slug)
            if write:
                f.write_text(page[:m.start(2)] + seam() + page[m.end(2):])
    print(f"focus seam: {len(PAGES)} pages, " + (f"{'rewrote' if write else 'DIFFERENT in'} {', '.join(bad)}" if bad else "all verbatim"))
    return 1 if bad and not write else 0


if __name__ == "__main__":
    sys.exit(main("--write" in sys.argv))
