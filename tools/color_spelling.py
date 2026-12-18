#!/usr/bin/env python3
"""color_spelling.py — "COLOR" EVERYWHERE ON THE SITE (Daniel, 2026-12-18: "enforce 'color' as the standard everywhere on
the site").

Opens every page under site/ in Chromium from file:// (network off) and reads what a visitor can read: the body's text
with scripts and styles removed (hidden ⓘ hints included), the title, and the title, aria-label, placeholder and alt
attributes. Any "colour" (colours, coloured …) fails, by page. Prints how many pages it read; fails when it read none.
Text an app writes only after a click is the app's source: hub/tests/door_locks.py pins the legend's "color = …" words.

usage:  python3 tools/color_spelling.py
"""
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parent.parent / "site"
READ = """() => {
  const out = [], c = document.body.cloneNode(true);
  c.querySelectorAll('script,style,template').forEach((x) => x.remove());
  for (const m of c.textContent.matchAll(/[^\\n.]{0,30}colour\\w*[^\\n.]{0,20}/gi)) out.push(m[0].trim());
  for (const el of document.querySelectorAll('[title],[aria-label],[placeholder],[alt]'))
    for (const a of ['title', 'aria-label', 'placeholder', 'alt']) { const v = el.getAttribute(a); if (v && /colour/i.test(v)) out.push(a + '="' + v.slice(0, 60) + '"'); }
  if (/colour/i.test(document.title)) out.push('<title>' + document.title);
  return out; }"""


def main():
    pages = sorted(SITE.rglob("*.html"))
    bad, read = [], 0
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context()
        ctx.route(re.compile(r"^https?://"), lambda r: r.abort())
        for f in pages:
            page = ctx.new_page()
            page.goto(f.as_uri(), timeout=20000)
            page.wait_for_timeout(300)
            bad += [f'{f.relative_to(SITE)}: "{h}"' for h in page.evaluate(READ)]
            read += 1
            page.close()
        b.close()
    for x in bad:
        print("FAIL " + x)
    print(f'color spelling: {read} page(s) read, {len(bad)} "colour" found')
    return 1 if bad or not read else 0


if __name__ == "__main__":
    sys.exit(main())
