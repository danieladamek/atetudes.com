#!/usr/bin/env python3
"""wake_lock.py — put hub/wake-lock.mjs's one function into the HAND pages, verbatim (2026-12-18). Doors import it and the
bridge inlines it; metronome and triadetudes carry its source between the two WAKE LOCK marks.

    python3 tools/wake_lock.py            check: exit 1 if a page's copy differs
    python3 tools/wake_lock.py --write    replace each copy (then inspect, and tools/site_locks.py update)
"""
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PAGES = ["metronome", "triadetudes"]
MARK = re.compile(r"(/\* WAKE LOCK[^\n]*\*/\n)([\s\S]*?)(/\* /WAKE LOCK \*/\n)")


def source():
    src = (REPO / "hub" / "wake-lock.mjs").read_text()
    return src[src.index("export function keepAwake"):].removeprefix("export ")


def main(write):
    bad = []
    for slug in PAGES:
        f = REPO / "site" / "studies" / slug / "study.html"
        page = f.read_text()
        m = MARK.search(page)
        if not m:
            sys.exit(f"{slug}: no WAKE LOCK marks")
        if m.group(2) != source():
            bad.append(slug)
            if write:
                f.write_text(page[:m.start(2)] + source() + page[m.end(2):])
    print(f"wake lock: {len(PAGES)} pages, " + (f"{'rewrote' if write else 'DIFFERENT in'} {', '.join(bad)}" if bad else "all verbatim"))
    return 1 if bad and not write else 0


if __name__ == "__main__":
    sys.exit(main("--write" in sys.argv))
