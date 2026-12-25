#!/usr/bin/env python3
"""check_studies.py — THE PERMANENT-URL GUARD, gate side (night 82, ruling 261045; reads site/ since Sitebuilder 2).

A study is a self-contained file at site/studies/<slug>/study.html. The site may wrap it, link it and list it; the site may
never modify it, and may never be required for it to work. This check is that sentence, enforced on the artifact:

    python3 tools/check_studies.py            every study, embedded player and embedded étude is what was published: its
                                              sha256 is the one recorded in tools/site_locks.txt
    python3 tools/check_studies.py FOLDER     also: FOLDER (the assembled upload) carries every study, print PDF and player, byte for
                                              byte, and none the repo lacks

It runs on EVERY publish, whatever changed. tools/deploy_record.py is its live-side twin (the published bytes, fetched).
The list is COMPUTED from site/ (rule 6). Not covered: the wrapper pages at /studies/<slug>/ (tools/check_site.py).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import site_locks   # noqa: E402

SITE = site_locks.SITE


def files(root):
    return {f.relative_to(root).as_posix(): f for pat in ("studies/*/study.html", "studies/*/*.pdf", "embed/*/index.html") for f in sorted(root.glob(pat))}


def check_upload(out, src=SITE):
    """every study and player in the repo is in the upload, byte for byte, and none the repo does not have"""
    mine, theirs = files(src), files(out)
    problems = [f"{r}: MISSING from the upload" for r in mine if r not in theirs]
    problems += [f"{r}: NOT byte-identical in the upload — the site may wrap a study, never modify it"
                 for r in mine if r in theirs and mine[r].read_bytes() != theirs[r].read_bytes()]
    problems += [f"{r}: in the upload, but not in the repo" for r in theirs if r not in mine]
    return problems


if __name__ == "__main__":
    probs, n = site_locks.check()
    seen = files(SITE)
    if not any(r.startswith("studies/") for r in seen):
        probs.append("no study found in site/studies/ — the check would pass on nothing")
    if len(sys.argv) > 1:
        probs += check_upload(Path(sys.argv[1]).resolve())
    for p in probs:
        print("PROBLEM: " + p)
    if probs:
        sys.exit(1)
    print(f"studies: {len(seen)} studies, print PDFs and players; {n} locked item(s), each as published"
          + ("; byte-identical in the upload" if len(sys.argv) > 1 else "") + f": {', '.join(seen)}")
