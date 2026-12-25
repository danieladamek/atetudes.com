#!/usr/bin/env python3
"""check_urls.py — THE URL LEDGER: no published address disappears (Sitebuilder 1, 2026-12-16).

tools/url_ledger.txt lists every address atetudes.com has published, recorded from the last Hugo build. This check reads
the folder a deploy would publish and fails, by name, on any address that no longer serves.

    python3 tools/check_urls.py [FOLDER]

Ledger lines are `<kind> <path>`:
    page      serves its own content: a missing file, or a redirect in its place, fails
    file      a file (image, feed, icon, CNAME): must exist
    redirect  a published redirect: must exist and point at an address that serves
    stub-ok   may stay a page or become a redirect stub; either way it must exist (and a stub must point somewhere real)

A page, feed or PDF in the folder that the ledger does not list also fails: a new address is permanent from the day it is
published, so it joins the ledger in the same change.
"""
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlparse

REPO = Path(__file__).resolve().parent.parent
LEDGER = REPO / "tools" / "url_ledger.txt"
KINDS = ("page", "file", "redirect", "stub-ok")
REFRESH = re.compile(r"""<meta\s+http-equiv=["']?refresh["']?\s+content=["']\d+;\s*url=([^"'>]+)""", re.I)


def read_ledger(path=LEDGER):
    rows = []
    for i, ln in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not ln.strip() or ln.startswith("#"):
            continue
        kind, _, url = ln.partition(" ")
        url = url.strip()
        if kind not in KINDS or not url.startswith("/"):
            raise SystemExit(f"url_ledger.txt:{i}: not a ledger line: {ln!r}")
        rows.append((kind, url))
    if len({u for _, u in rows}) != len(rows):
        raise SystemExit("url_ledger.txt lists an address twice")
    return rows


def file_for(root, url):
    path = unquote(urlparse(url).path)
    return root / (path.lstrip("/") + ("index.html" if path.endswith("/") else ""))


def redirect_of(f):
    m = REFRESH.search(f.read_text(encoding="utf-8", errors="replace")[:4000]) if f.suffix == ".html" else None
    return m.group(1) if m else None


def check(root, ledger=None):
    """→ (problems, addresses checked)"""
    rows = ledger if ledger is not None else read_ledger()
    problems = []
    if not rows:
        return ["the ledger is empty — the check would pass on nothing"], 0
    for kind, url in rows:
        f = file_for(root, url)
        if not f.is_file():
            problems.append(f"{url}: a published address ({kind}) is MISSING")
            continue
        to = redirect_of(f)
        if kind == "page" and to:
            problems.append(f"{url}: a published page was replaced by a redirect to {to}; the ledger does not allow it")
        if kind == "redirect" and not to:
            problems.append(f"{url}: a published redirect no longer redirects")
        if to and kind in ("redirect", "stub-ok") and not file_for(root, to).is_file():
            problems.append(f"{url}: redirects to {to}, which does not exist")
    listed = {file_for(root, u) for _, u in rows}
    for f in sorted(p for ext in ("*.html", "*.xml", "*.pdf") for p in root.rglob(ext)):
        if f not in listed:
            problems.append(f"/{f.relative_to(root)}: published but not in tools/url_ledger.txt; add its line")
    return problems, len(rows)


if __name__ == "__main__":
    root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else REPO / "site"
    if not root.is_dir():
        sys.exit(f"{root} not found")
    probs, n = check(root)
    for p in probs:
        print("PROBLEM: " + p)
    print(f"urls: {n} published address(es) in the ledger, {len(probs)} problem(s)")
    sys.exit(1 if probs else 0)
