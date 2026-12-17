#!/usr/bin/env python3
"""field_dimmer.py — put hub/field-dimmer.mjs's one function into the HAND pages that draw faint notes, verbatim (2026-12-17).
Doors import it; triadetudes carries its source between the two FIELD DIMMER marks.

    python3 tools/field_dimmer.py            check: exit 1 if a page's copy differs
    python3 tools/field_dimmer.py --write    replace each copy (then inspect, and tools/site_locks.py update)
"""
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PAGES = ["triadetudes"]
MARK = re.compile(r"(/\* FIELD DIMMER[^\n]*\*/\n)([\s\S]*?)(/\* /FIELD DIMMER \*/\n)")


def source():
    src = (REPO / "hub" / "field-dimmer.mjs").read_text()
    return src[src.index("export function fieldDimmer"):].removeprefix("export ")


def main(write):
    bad = []
    for slug in PAGES:
        f = REPO / "site" / "studies" / slug / "study.html"
        page = f.read_text()
        m = MARK.search(page)
        if not m:
            sys.exit(f"{slug}: no FIELD DIMMER marks")
        if m.group(2) != source():
            bad.append(slug)
            if write:
                f.write_text(page[:m.start(2)] + source() + page[m.end(2):])
    print(f"field dimmer: {len(PAGES)} page(s), " + (f"{'rewrote' if write else 'DIFFERENT in'} {', '.join(bad)}" if bad else "all verbatim"))
    return 1 if bad and not write else 0


if __name__ == "__main__":
    sys.exit(main("--write" in sys.argv))
