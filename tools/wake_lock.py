#!/usr/bin/env python3
"""wake_lock.py — put the one-function hub modules every app carries into the HAND pages, verbatim: hub/wake-lock.mjs
(2026-12-18) and hub/space-play.mjs (2026-12-22). Doors import them and the bridge inlines them; metronome and triadetudes
carry their source between two marks, WAKE LOCK and SPACE PLAY.

    python3 tools/wake_lock.py            check: exit 1 if a page's copy differs
    python3 tools/wake_lock.py --write    replace each copy (then inspect, and tools/site_locks.py update)
"""
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PAGES = ["metronome", "triadetudes"]
CARRIED = [("WAKE LOCK", "wake-lock.mjs", "keepAwake"), ("SPACE PLAY", "space-play.mjs", "spacePlays")]


def source(module, name):
    src = (REPO / "hub" / module).read_text()
    return src[src.index(f"export function {name}"):].removeprefix("export ")


def main(write):
    bad = []
    for slug in PAGES:
        f = REPO / "site" / "studies" / slug / "study.html"
        for mark, module, name in CARRIED:
            page = f.read_text()
            m = re.search(rf"(/\* {mark}[^\n]*\*/\n)([\s\S]*?)(/\* /{mark} \*/\n)", page)
            if not m:
                sys.exit(f"{slug}: no {mark} marks")
            if m.group(2) != source(module, name):
                bad.append(f"{slug} ({name})")
                if write:
                    f.write_text(page[:m.start(2)] + source(module, name) + page[m.end(2):])
    print(f"carried: {len(PAGES)} pages x {len(CARRIED)} functions, "
          + (f"{'rewrote' if write else 'DIFFERENT in'} {', '.join(bad)}" if bad else "all verbatim"))
    return 1 if bad and not write else 0


if __name__ == "__main__":
    sys.exit(main("--write" in sys.argv))
