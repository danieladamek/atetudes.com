#!/usr/bin/env python3
"""key_colours.py — COLOUR IS FUNCTION AGAINST THE KEY, asserted on the published studies (Daniel, 2026-12-18).

The rule (ruled on the home neck 2026-12-17, extended to the early studies 2026-12-18): a note's colour is its degree in
the KEY, and the number on it is its role in the chord. Triadetudes, Tetradetudes and Tetrad Voice Leading coloured the
chord's own notes against each chord's ROOT until then, so a held note recoloured at every change and the faint field and
the chord disagreed on the same fret. No test caught it: nothing asserted a chord tone's colour at all.

This gate reads the ARTIFACT — each site/studies/<slug>/study.html in Chromium from file:// — walks every chord of many
keys, scales and progressions, and asserts every lit mark's fill against an INDEPENDENT oracle: the key's pitch classes
from the scale's interval steps here, the palette read from engine/degree-palette.mjs (never retyped). A note outside
the key (Triadetudes' chromatic progressions) must wear a palette colour; it is counted apart, never silently skipped.
It prints how many marks it checked per page and fails when any page checked none (a gate that cannot prove it ran).

usage:  python3 hub/tests/key_colours.py
"""
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parent.parent.parent
STUDIES = REPO / "site" / "studies"
PAL_SRC = (REPO / "engine" / "degree-palette.mjs").read_text()
PAL = dict(re.findall(r'"?([R2-7])"?: "(#[0-9A-F]{6})"', re.search(r"export const FAM_COLOR = \{(.*?)\};", PAL_SRC, re.S).group(1)))
FAMS = ["R", "2", "3", "4", "5", "6", "7"]
assert list(PAL) == FAMS, PAL
STEPS = {"major": [0, 2, 4, 5, 7, 9, 11], "harm": [0, 2, 3, 5, 7, 8, 11], "mel": [0, 2, 3, 5, 7, 9, 11]}
PC = {"C": 0, "Db": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "Ab": 8, "A": 9, "Bb": 10, "B": 11}
KEYS = ["C", "Eb", "E", "Ab", "B"]

failures, counts = [], {}


def expect(key, scale, midi):
    """the key's degree family of this midi, or None when the key lacks it"""
    pcs = [(PC[key] + s) % 12 for s in STEPS[scale]]
    pc = midi % 12
    return FAMS[pcs.index(pc)] if pc in pcs else None


def judge(slug, where, key, scale, marks):
    """marks: [(midi, fill)]; every in-key mark must wear its key degree's colour"""
    c = counts.setdefault(slug, {"in key": 0, "outside the key": 0})
    for mark in marks:
        midi, fill = mark[0], (mark[1] or "").upper()
        shape = mark[2] if len(mark) > 2 else None   # where the page says: circle, or polygon (the §2.6 starburst)
        fam = expect(key, scale, midi)
        if fam is None:
            c["outside the key"] += 1
            if fill not in PAL.values():
                failures.append(f"{slug} {where}: midi {midi} is outside {key} {scale} and wears {fill}, not a palette colour")
            if shape is not None and shape != "polygon":
                failures.append(f"{slug} {where}: midi {midi} is outside {key} {scale} but drawn as a {shape}, not the starburst (Spec §2.6)")
            continue
        c["in key"] += 1
        if shape is not None and shape != "circle":
            failures.append(f"{slug} {where}: midi {midi} is in {key} {scale} but drawn as a {shape}")
        if fill != PAL[fam]:
            failures.append(f"{slug} {where}: midi {midi} is degree {fam} of {key} {scale} ({PAL[fam]}) but wears {fill}")


def walk_door(page, slug, neck_marks, kbd_marks, progs, n_steps):
    for key in KEYS:
        for scale in STEPS:
            for prog in progs:
                page.select_option("#keySel", key if key in page.eval_on_selector("#keySel", "s=>[...s.options].map(o=>o.value)") else {"Gb": "F#", "F#": "Gb"}[key])
                page.select_option("#scaleSel", scale)
                page.select_option("#progSel", prog)
                page.wait_for_timeout(60)
                for i in range(n_steps(page)):
                    where = f"{key} {scale} {prog} chord {i + 1}"
                    judge(slug, where + " neck", key, scale, page.eval_on_selector_all(neck_marks[0], neck_marks[1]))
                    judge(slug, where + " keys", key, scale, page.eval_on_selector_all(kbd_marks, "a=>a.map(c=>[+c.dataset.midi,c.getAttribute('fill'),c.tagName])"))
                    page.click("#nextBtn")
                    page.wait_for_timeout(15)


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        ctx = b.new_context(viewport={"width": 1280, "height": 900})
        ctx.route(re.compile(r"^https?://"), lambda r: r.abort())

        # TETRADETUDES — the neck's voicing dots carry their sounding midi; the keys' dots their key
        page = ctx.new_page(); errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.goto((STUDIES / "tetradetudes" / "study.html").as_uri()); page.wait_for_timeout(600)
        walk_door(page, "tetradetudes",
                  ("#fretSvg .fs-dot", "a=>a.map(g=>[+g.dataset.midi,g.querySelector('.fs-mk').getAttribute('fill')])"),
                  "#kbd [data-midi]", ["fourths", "sixths", "thirds", "fifths", "scale"], lambda p: 8)
        failures.extend(f"tetradetudes: page error {e}" for e in errs)

        # TRIADETUDES — the same, its own ids; the chromatic walks put notes outside the key
        page = ctx.new_page(); errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.goto((STUDIES / "triadetudes" / "study.html").as_uri()); page.wait_for_timeout(600)
        walk_door(page, "triadetudes",
                  ("#fret g[data-midi] > :first-child", "a=>a.map(c=>[+c.parentNode.dataset.midi,c.getAttribute('fill'),c.tagName])"),
                  "#kbd [data-midi]", ["cycle4", "cycle6", "cycle3", "scaleUp", "chromUp"],
                  lambda p: p.evaluate("SEQ.length"))
        failures.extend(f"triadetudes: page error {e}" for e in errs)

        # TETRAD VOICE LEADING — no selects: its own state and setStep, every pass of every key, scale, set and bottom
        page = ctx.new_page(); errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.goto((STUDIES / "tetrad-voice-leading" / "study.html").as_uri()); page.wait_for_timeout(600)
        rows = page.evaluate("""() => {
          const out = [], SC = { M: "major", HM: "harm", MM: "mel" };
          for (let e = 0; e < DATA.engines.length; e++) for (let s = 0; s < DATA.scales.length; s++)
            for (let si = 0; si < DATA.sets.length; si++) for (let k = 0; k < DATA.keys.length; k++)
              for (let b = 0; b < DATA.bottoms.length; b++) {
                Object.assign(state, { eng: e, scale: s, set: si, key: k, bot: b }); buildStage();
                const steps = cur();
                for (let i = 0; i < steps.length; i++) {
                  setStep(i, true);
                  const marks = [];
                  for (let v = 0; v < 4; v++) {
                    const midi = midiOf(v, steps[i][3][v]);
                    marks.push([midi, dotEls[v].querySelector('.mk').getAttribute('fill')]);
                    marks.push([midi, kb.dots[v].querySelector('.mk').getAttribute('fill')]);
                  }
                  out.push([DATA.keys[k], SC[DATA.scales[s].key], DATA.engines[e].name + ' set ' + si + ' bottom ' + b + ' chord ' + (i + 1), marks]);
                }
              }
          return out; }""")
        for key, scale, where, marks in rows:
            judge("tetrad-voice-leading", where, key, scale, marks)
        failures.extend(f"tetrad-voice-leading: page error {e}" for e in errs)
        b.close()

    for slug, c in counts.items():
        print(f"{slug:<22} {c['in key']:>6} marks in the key checked · {c['outside the key']} outside it, each a palette colour")
    for slug in ("tetradetudes", "triadetudes", "tetrad-voice-leading"):
        if not counts.get(slug, {}).get("in key"):
            failures.append(f"{slug}: checked no marks — the gate did not run there")
    for f in failures[:40]:
        print("FAIL", f)
    print(f"{len(failures)} failed" if failures else "key colours: every lit note wears its degree in the key")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
