#!/usr/bin/env python3
"""search_words.py — THE WORDS INSIDE EACH STUDY, for the site's search (After Hours, 2026-12-16).

A study's page says little; its app says "Dorian", "drop-3", "shell". This opens every published study in Chromium, reads the
words of its headings, buttons, labels, options and prose, and records them in tools/search_words.json beside the study's
sha256. tools/feeds.py puts them in site/assets/search-index.json.

    python3 tools/search_words.py            read every study that changed since it was last read (needs Playwright)
    python3 tools/search_words.py --check    no browser: fail, by name, if a study changed since its words were read
"""
import hashlib
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
STUDIES = REPO / "site" / "studies"
WORDS = REPO / "tools" / "search_words.json"
READ = """() => [...document.querySelectorAll('h1,h2,h3,button,label,option,legend,summary,p,.hint')]
  .map(e => e.textContent.trim()).join(' ')"""


def shas():
    return {f.parent.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(STUDIES.glob("*/study.html"))}


def load():
    return json.loads(WORDS.read_text(encoding="utf-8")) if WORDS.exists() else {}


def main():
    now, had = shas(), load()
    if not now:
        sys.exit("PROBLEM: no study found in site/studies/ — the check would pass on nothing")
    todo = [s for s in now if had.get(s, {}).get("sha256") != now[s]]
    gone = [s for s in had if s not in now]
    if "--check" in sys.argv[1:]:
        for s in todo:
            print(f"PROBLEM: {s}: the study changed since search last read its words — run python3 tools/search_words.py")
        for s in gone:
            print(f"PROBLEM: {s}: search holds words for a study that is not published")
        empty = [s for s in now if s in had and len(had[s]["words"].split()) < 20]
        for s in empty:
            print(f"PROBLEM: {s}: search holds almost no words for it")
        print(f"search words: {len(now)} studies compared, {len(todo) + len(gone) + len(empty)} problem(s)")
        sys.exit(1 if todo or gone or empty else 0)
    if todo:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            b = p.chromium.launch()
            for s in todo:
                page = b.new_context(viewport={"width": 1280, "height": 1000}).new_page()
                page.goto((STUDIES / s / "study.html").as_uri())
                page.wait_for_timeout(900)
                words = dict.fromkeys(re.findall(r"[A-Za-z0-9#♭♯À-ÿ'’\-]{2,}", page.evaluate(READ)))
                had[s] = {"sha256": now[s], "words": " ".join(words)}
                print(f"  {s}: {len(words)} words")
            b.close()
    for s in gone:
        del had[s]
    WORDS.write_text(json.dumps({s: had[s] for s in sorted(had)}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"search words: read {len(todo)} studies; now run python3 tools/feeds.py")


if __name__ == "__main__":
    main()
