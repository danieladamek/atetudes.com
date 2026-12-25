#!/usr/bin/env python3
"""site_locks.py — GENERATED FILES ARE NEVER HAND-EDITED: the lock list (Sitebuilder 2, 2026-12-16).

The site is hand-owned HTML in site/, except for what the apps and generators made. Hugo used to copy those from static/,
so a check could compare the copy with its source. Now site/ is the only copy, so each locked item's sha256 is recorded in
tools/site_locks.txt and compared here. A change that did not come through a deliberate publish fails by name.

Locked:  site/studies/<slug>/study.html · site/studies/<slug>/*.pdf (a print edition) · site/embed/<app>/** · every étude embedded in a page (<page>#etude-N).
A pinned tool (site/tools/<slug>/) is locked by its own PIN file: tools/check_tools.py.

    python3 tools/site_locks.py                         check
    python3 tools/site_locks.py update PATH [PATH …]    after publishing a new build: re-record these, as printed by check
"""
import hashlib
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SITE = REPO / "site"
LOCKS = REPO / "tools" / "site_locks.txt"
ETUDE = re.compile(r'<div class="etude-embed"[^>]*>.*?</div>', re.S)   # a player, or a guest from any app (tools/etude_guest.py)
HEAD = """# THE LOCKS — sha256 of every generated file and embedded étude in site/. Written by tools/site_locks.py update, after a
# deliberate publish; never by hand. tools/check_studies.py fails if one differs.
"""


def is_locked(rel):
    """True for a path under site/ that is generated or pinned, never edited (rel is relative to site/)"""
    return bool(re.fullmatch(r"studies/[^/]+/(study\.html|[^/]+\.pdf)|embed/.+|tools/[^/]+/.+", rel))


def current(site=SITE):
    """{key: sha256} of everything that must be in the lock list"""
    sha = lambda b: hashlib.sha256(b).hexdigest()
    out = {}
    for f in sorted(p for p in site.rglob("*") if p.is_file() and p.name != ".DS_Store"):
        rel = f.relative_to(site).as_posix()
        if is_locked(rel):
            if not rel.startswith("tools/"):
                out[rel] = sha(f.read_bytes())
        elif f.suffix == ".html":
            for i, m in enumerate(ETUDE.findall(f.read_text(encoding="utf-8")), 1):
                out[f"{rel}#etude-{i}"] = sha(m.encode())
    return out


def read_locks(path=LOCKS):
    rows = [ln.split(None, 1) for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip() and not ln.startswith("#")]
    return {key: digest for digest, key in rows}


def check(site=SITE):
    """→ (problems, number of locks compared)"""
    want, got = read_locks(), current(site)
    problems = [f"{k}: locked, but MISSING from the site" for k in want if k not in got]
    problems += [f"{k}: generated, but has no lock (python3 tools/site_locks.py update '{k}')" for k in got if k not in want]
    problems += [f"{k}: CHANGED since it was published ({want[k][:12]} locked, {got[k][:12]} now). Generated files are never "
                 f"edited; if this is a new build, run: python3 tools/site_locks.py update '{k}'"
                 for k in want if k in got and want[k] != got[k]]
    if not want:
        problems.append("the lock list is empty — the check would pass on nothing")
    return problems, len(want)


def update(keys):
    locks, now = (read_locks() if LOCKS.exists() else {}), current()
    for k in keys:
        if k in now:
            locks[k] = now[k]
        elif k in locks:
            del locks[k]
        else:
            raise SystemExit(f"{k}: not a locked item (see the docstring for what is)")
        print(("locked   " if k in now else "unlocked ") + k)
    LOCKS.write_text(HEAD + "".join(f"{locks[k]}  {k}\n" for k in sorted(locks)), encoding="utf-8")


if __name__ == "__main__":
    if sys.argv[1:2] == ["update"] and len(sys.argv) > 2:
        update(sys.argv[2:])
    elif len(sys.argv) == 1:
        probs, n = check()
        for p in probs:
            print("PROBLEM: " + p)
        print(f"locks: {n} generated item(s), {len(probs)} problem(s)")
        sys.exit(1 if probs else 0)
    else:
        sys.exit(__doc__)
