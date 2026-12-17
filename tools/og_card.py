#!/usr/bin/env python3
"""og_card.py — draws site/assets/og.png, the share image, from the site's own pieces (After Hours, 2026-12-17).

  python3 tools/og_card.py        writes site/assets/og.png (1200 × 630 at 2×)

Nothing here is drawn by hand: the wordmark is site/assets/logo-stage.svg and the neck is the engine-drawn
site/assets/art/neck-0.svg (tools/site_art.mjs), set on the black stage under the home page's headline.
"""
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parent.parent / "site"


def data_url(rel):
    return "data:image/svg+xml;base64," + base64.b64encode((SITE / rel).read_bytes()).decode()


HTML = f"""<!DOCTYPE html><html><head><style>
  html, body {{ margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #0B0B0E; }}
  body {{ position: relative; font-family: Helvetica, Arial, sans-serif; color: #fff;
         background: radial-gradient(ellipse 70% 60% at 62% 70%, #24242b 0%, #0B0B0E 70%); }}
  .logo {{ position: absolute; left: 56px; top: 40px; width: 170px; }}
  h1 {{ position: absolute; left: 56px; top: 104px; margin: 0; font-size: 72px; line-height: .95; letter-spacing: -.055em; }}
  .neck {{ position: absolute; left: 40px; top: 346px; width: 1120px; }}
</style></head><body>
  <img class="logo" src="{data_url('assets/logo-stage.svg')}">
  <h1>See the shapes.<br>Hear the relationships.<br>Understand the fretboard.</h1>
  <img class="neck" src="{data_url('assets/art/neck-0.svg')}">
</body></html>"""


def main():
    out = SITE / "assets" / "og.png"
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=2)
        page.set_content(HTML, wait_until="load")
        page.screenshot(path=str(out))
        browser.close()
    print("wrote", out.relative_to(SITE.parent))


if __name__ == "__main__":
    main()
