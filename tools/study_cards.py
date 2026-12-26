#!/usr/bin/env python3
"""study_cards.py — THE PICTURES ON /studies/: each app as it is published, captured, never touched up (Daniel, 2026-12-18).

  python3 tools/study_cards.py      serve site/, open every study in Chromium, and capture its working part twice:
                                    After Hours  -> site/assets/cards/<slug>.png
                                    light        -> site/assets/cards/paper/<slug>.png   (site.js swaps them with the theme)

A card is the app's own pixels: the page is the published study.html, opened with the theme the site's toggle would hand it
(localStorage "atetudes-theme"), and the clip is the union of the panels named below, plus a small margin. Nothing is drawn,
cropped by hand or retouched. A study with no light mode of its own is captured as it is, so its two files match.
Fails, by name, on a console error, a missing panel or a study that did not load.
"""
import functools
import json
import http.server
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parent.parent
SITE, CARDS = REPO / "site", REPO / "site" / "assets" / "cards"
# slug -> the panels the card shows (a JS expression that yields their elements)
PARTS = {
    "metronome": "[document.querySelector('.card.metro'), document.querySelector('#notepadCard')]",
    "multetudes": "[...document.querySelectorAll('.board')].filter(b => /^(The chart line|On the neck)/i.test(b.textContent.trim()))",
    "triadetudes": "[document.querySelector('#timeline'), document.querySelector('.board')]",
    "tetradetudes": "[document.querySelector('.tl-strip'), document.querySelector('.board')]",
    "tetrad-voice-leading": "[document.querySelector('#stageCard')]",
    "modes-from-pentatonic-boxes": "[document.querySelector('#neckBoard')]",
    # a cold page holds no chord, so the card first presses the preset panel's own "Use" (I-vi-ii-V in F, led from the
    # top strings): the app's pixels with its default preset in place, nothing drawn
    "substitute-teacher": "(document.querySelector('#tchPUse').click(), [document.querySelector('#tchAreaBuild')])",
    # a cold page holds an empty riff, so the card opens the user guide's example riff through the app's own file text
    # (tools/guides/riffraft-too.json: four bars of chords, no notes), presses Comp from chords and picks the Comp track:
    # the notes are the app's
    "riffraft-too": "(document.querySelector('#rfSrc').value = %s, document.querySelector('#rfApplyBtn').click(),"
                    " document.querySelector('#rfCompBtn').click(), document.querySelector('#rfTracks .rf-trk:nth-child(2) .rf-trk-num').click(),"
                    " [document.querySelector('.rf-roll-card')])"
                    % json.dumps(next(st[2] for st in json.loads((REPO / "tools/guides/riffraft-too.json").read_text())["example"]["steps"] if st[0] == "fill")),
}
CLIP = """(src) => { const els = eval(src); if (!els.length || els.some(e => !e)) throw new Error('a panel is missing');
  const rs = els.map(e => e.getBoundingClientRect()), m = 14,
    x0 = Math.min(...rs.map(r => r.left)) + scrollX, y0 = Math.min(...rs.map(r => r.top)) + scrollY,
    x1 = Math.max(...rs.map(r => r.right)) + scrollX, y1 = Math.max(...rs.map(r => r.bottom)) + scrollY;
  return { x: Math.max(0, x0 - m), y: Math.max(0, y0 - m), width: x1 - x0 + 2 * m, height: y1 - y0 + 2 * m } }"""


def main():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=str(SITE))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = "http://127.0.0.1:%d" % srv.server_address[1]
    (CARDS / "paper").mkdir(parents=True, exist_ok=True)
    bad = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        for theme, out in (("dark", CARDS), ("light", CARDS / "paper")):
            ctx = b.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1.6)
            ctx.add_init_script("try{localStorage.setItem('atetudes-theme','%s')}catch(e){}" % theme)
            for slug, parts in PARTS.items():
                pg, errs = ctx.new_page(), []
                pg.on("pageerror", lambda e: errs.append(str(e)))
                pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
                r = pg.goto("%s/studies/%s/study.html" % (base, slug))
                pg.wait_for_timeout(2500)
                if not r or r.status != 200:
                    bad.append("%s %s: did not load" % (theme, slug))
                clip = pg.evaluate(CLIP, parts)
                pg.screenshot(path=str(out / (slug + ".png")), clip=clip, full_page=True)
                if errs:
                    bad.append("%s %s: %s" % (theme, slug, errs))
                print("%-5s %-28s %4d x %-4d css px" % (theme, slug, clip["width"], clip["height"]))
                pg.close()
        b.close()
    srv.shutdown()
    if bad:
        sys.exit("study_cards: " + "; ".join(bad))
    print("study_cards: %d cards, twice each" % len(PARTS))


if __name__ == "__main__":
    main()
