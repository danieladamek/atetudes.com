"""modes_boxes.py — MODES FROM PENTATONIC BOXES, AS PUBLISHED (v2, 2026-12-22, Daniel: "consistent with the family of tools ...
its education value remains"). Asked of the page in a browser, at 1280 and 390:

  1. what is drawn is the data: in every key and mode, the neck's lit notes are the lit box's, note for note, and the marks
     keep the lesson's shapes (square = pentatonic, circle = mode tone) and the Spec's colors and numbers for the home heard
  2. a mode over its partner: the same places on the neck, another home, other numbers
  3. pentatonic only takes the mode tones off the neck, out of the boxes, out of what plays
     the red tile is the home heard, the neck's red notes, and its list names each key by both homes
  4. nothing on the page moves or resizes when the key, the mode or the box changes, and no chosen word is cut off
  5. ▶ plays all five boxes up the neck, on the metronome's clock, without scrolling; 🔁 stays on one box; ⏹ silences it all
  6. a note saved before v2 (no lit box) opens on Box 1, and a map comes back as it was saved

Prints its assertion count; exits 1 on any failure."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

PAGE = Path(__file__).resolve().parent.parent.parent / "site" / "studies" / "modes-from-pentatonic-boxes" / "study.html"
fails, n = [], 0


def check(ok, msg):
    global n
    n += 1
    if not ok:
        fails.append(msg)


# every key x mode, by the page's own buttons; the lit box moves too. Returns the problems, and how many notes were read.
SWEEP = """() => {
  const bad = [], hex = (l) => DATA.fam[l.replace(/[b#]/g, "")]; let notes = 0, base = null;
  const boxes = () => [...document.querySelectorAll(".card, .board, #neck, #neckSvg, #caption, #capAdd, .mini button, .keytile, #keySel, .keysay, #setSeg button, #meltSeg, #legend, #fieldDim, .boxfig svg, .boxbar, .boxbar button, .cap, .falls, .pctl, footer")]
    .map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.left), Math.round(r.width), Math.round(r.height)].join(); });
  const cut = () => [...document.querySelectorAll(".readtext, .boxbar button, .capname, .cap .fn, .cap .what, .falls .ln, .home b, .keysay b, #boxSeg button, #setSeg button, #setSeg .nm")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent);
  const seen = (g) => { const m = g.querySelector(".mk"); return [g.__rec.s, g.__rec.f, m.tagName, m.getAttribute("fill"), g.querySelector(".lb").textContent].join(); };
  for (let k = 0; k < 12; k++) for (let m = 0; m < 8; m++) for (const melt of ["out", "in"]) {
    const sel = document.querySelector("#keySel"); sel.selectedIndex = k; sel.dispatchEvent(new Event("change", { bubbles: true })); document.querySelectorAll("#setSeg button")[m].click();
    document.querySelectorAll("#boxSeg button")[(k + m) % 5].click(); document.querySelector(`#meltSeg [data-melt="${melt}"]`).click();
    const at = [state.key, m, melt].join(" "), shown = (g) => getComputedStyle(g.closest(".added") || g).display !== "none";
    const lit = [...document.querySelectorAll("#neckSvg .dot")].filter((g) => !g.closest("[data-nct]") && shown(g)).map(seen).sort();
    const box = [...document.querySelectorAll("#boxes .boxrow.cur .dot")].filter(shown).map(seen).sort();
    const root = m < 4 ? "C" : "A", data = kd().boxes[state.cur].sets[m % 4].dots.filter((d) => melt === "in" || d.kind === "pent")
      .map((d) => [d.s, d.f, d.kind === "pent" ? "rect" : "circle", hex(d[root].lab), d[root].lab].join()).sort();
    if (lit.join("|") !== data.join("|")) bad.push(at + ": the neck's lit notes are not the box's");
    if (box.join("|") !== data.join("|")) bad.push(at + ": the box is not its data");
    const home = m < 4 ? kd().maj : kd().min, r = [...document.querySelectorAll("#neckSvg .dot")].filter((g) => shown(g) && g.querySelector(".lb").textContent === "R");
    if (document.querySelector("#keyHome").textContent !== home || !r.length || r.some((g) => g.__rec.note !== home)) bad.push(at + ": the red tile is not the home on the neck");
    const pcs = [...new Set(kd().field.filter(([s, f, t]) => kd().tones[t].kind[m % 4]).map(([s, f, t]) => kd().tones[t].note))];
    if (pcs.length !== 7 || new Set(pcs.map((x) => x[0])).size !== 7) bad.push(at + ": not seven letters, " + pcs);
    const [, nth, tonic, scale] = document.querySelector("#capFn").textContent.match(/· (\\d)\\w\\w mode of (\\S+) (major|melodic minor)$/) || [];
    const LET = "CDEFGAB", PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, pcOf = (x) => (PC[x[0]] + (x.match(/#/g) || []).length - (x.slice(1).match(/b/g) || []).length + 12) % 12;
    const want = tonic && (scale === "major" ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 9, 11]).map((d) => (pcOf(tonic) + d) % 12);
    if (!want || want.slice().sort().join() !== pcs.map(pcOf).sort().join() || want[nth - 1] !== pcOf(home) || !pcs.includes(tonic)) bad.push(at + ": the parent scale is wrong, " + document.querySelector("#capFn").textContent);
    const said = (c) => [...c.querySelectorAll(".capname, .fn, .tile, .what")].map((e) => e.textContent).join("|") + c.querySelectorAll(".part.out").length, top = said(document.querySelector("#caption"));
    const each = [...document.querySelectorAll("#boxes .boxrow .cap")]; if (each.length !== 5 || each.some((c) => said(c) !== top)) bad.push(at + ": a box does not say the mode as the Centricity card does");
    if (sel.selectedOptions[0].textContent !== `${kd().maj} major / ${kd().min} minor`) bad.push(at + ": the list does not name both homes");
    notes += lit.length;
    const now = boxes(); if (base && now.join("|") !== base.join("|")) bad.push(at + ": something moved, " + now.findIndex((x, i) => x !== base[i])); base = base || now;
    if (cut().length) bad.push(at + ": cut off: " + cut()[0]);
  }
  return { bad, notes };
}"""


def main():
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        errors = []
        for width in (1280, 390):
            pg = br.new_context(viewport={"width": width, "height": 860}).new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            pg.goto(PAGE.as_uri()); pg.wait_for_timeout(300)
            check(pg.evaluate("document.documentElement.scrollWidth") <= width, f"{width}: the page is wider than the screen")
            got = pg.evaluate(SWEEP)
            check(got["notes"] > 2400, f"{width}: the sweep read only {got['notes']} notes")
            check(not got["bad"], f"{width}: {len(got['bad'])} problems, first {got['bad'][:3]}")

        seen = "() => [...document.querySelectorAll('#neckSvg .dot')].map(g => [g.__rec.s, g.__rec.f].join()).sort().join('|')"
        words = "() => document.querySelector('#neckRead').textContent + [...document.querySelectorAll('#neckSvg .lb')].map(t => t.textContent).join('')"
        pg = br.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto(PAGE.as_uri()); pg.wait_for_timeout(300)
        for i in range(4):
            pg.locator("#setSeg button").nth(i).click(); a, aw = pg.evaluate(seen), pg.evaluate(words)
            pg.locator("#setSeg button").nth(i + 4).click(); b, bw = pg.evaluate(seen), pg.evaluate(words)
            check(a == b and aw != bw, f"pair {i}: one above the other must be the same places with other numbers")

        pg.evaluate("() => { window.heard = []; const f = flash; flash = (v, ms) => { if (v.d) heard.push([v.num, v.d.kind, performance.now()]); f(v, ms); }; }")
        pg.fill("#neckBpm", "300"); pg.keyboard.press("Enter")
        check(pg.input_value("#bpmVal") == "300", "one tempo: the metronome card follows the neck's box")
        pg.click("[data-melt=out]")
        order = pg.evaluate("kd().order")
        pg.click("#tourBtn"); y = pg.evaluate("scrollY"); pg.wait_for_function("() => !walk", timeout=20000)
        heard = pg.evaluate("heard")
        check(list(dict.fromkeys(h[0] for h in heard)) == order and len(heard) == 60, f"▶ plays the five boxes, twelve pentatonic notes each: {len(heard)}")
        check(all(h[1] == "pent" for h in heard), "pentatonic only: no mode tone plays")
        within = [b[2] - a[2] for a, b in zip(heard, heard[1:]) if a[0] == b[0]]
        check(abs(sum(within) / len(within) - 100) < 6, f"eighth notes at 300: {sum(within) / len(within):.1f} ms apart")
        check(pg.evaluate("scrollY") == y and pg.evaluate("dispNum(state.cur)") == 1, "the page did not scroll, and the box that was lit is lit again")
        pg.evaluate("heard.length = 0"); pg.click("#neckClick"); pg.click("#repeatBtn"); pg.click("#nextBtn"); pg.click("#tourBtn"); pg.wait_for_timeout(3600)
        check(set(h[0] for h in pg.evaluate("heard")) == {order[1]} and len(pg.evaluate("heard")) > 13, "🔁 stays on the lit box, over and over")
        check(pg.evaluate("met.on") and pg.text_content("#metroBtn") == "Stop", "metronome ticked: the click plays with the box")
        pg.click("#stopBtn")
        check(pg.evaluate("[!!walk, met.on, METRO.running]") == [False, False, False], "⏹ stops the box, the click and the clock")

        # a box's own row, right under its mode's name: whose home, and Up and Down, each its own stop (Daniel, 2026-12-22)
        row = pg.locator("#boxes .boxrow").nth(1)
        check(row.evaluate("r => { const d = r.querySelector('.boxbar').getBoundingClientRect().top - r.querySelector('.readbox').getBoundingClientRect().bottom; return d >= 0 && d < 24; }"), "major and minor sit just below the box's mode name")
        for act, way in (("up", 1), ("down", -1)):
            b = row.locator(f"[data-act={act}]"); b.click()
            check(pg.evaluate("[walk.num, walk.dir]") == [order[1], way] and b.get_attribute("aria-pressed") == "true" and b.locator(".halt").is_visible(), f"{act} plays the box and shows stop")
            b.click(); check(pg.evaluate("!walk") and b.get_attribute("aria-pressed") == "false", f"{act} again stops it")
        pg.locator("#setSeg button").nth(3).click(); before = row.locator(".readchord").text_content(); row.locator("[data-root=A]").click()
        check(pg.evaluate("[...document.querySelectorAll('#boxes .cap .capname')].map(e => e.textContent === modeName('A'))") == [False, True, False, False, False], "a box heard from the minor home says that mode, and only that box")
        check(row.locator(".readchord").text_content() != before and pg.evaluate("state.root") == "C", "minor changes this box's name, and only this box")
        row.locator("[data-root=C]").click()

        got = pg.evaluate("""() => { HOST.apply({ key: "G", set: 2, root: "C", bpm: 140 }); const old = JSON.stringify(HOST.snapshot()), first = dispNum(state.cur);
          HOST.apply({ key: "D", set: 1, root: "A", bpm: 90, tones: false, box: 4, boxes: { box2: "C in" } }); return [old, first, JSON.stringify(HOST.snapshot())]; }""")
        check(got[0] == '{"key":"G","set":2,"root":"C","bpm":140}' and got[1] == 1, f"a note from before v2 comes back as it was: {got[:2]}")
        check(got[2] == '{"key":"D","set":1,"root":"A","bpm":90,"tones":false,"box":4,"boxes":{"box2":"C in"}}', f"a map comes back whole: {got[2]}")
        check(not errors, f"page errors {errors[:3]}")
        br.close()
    for f in fails:
        print("FAIL", f)
    print(f"modes boxes: {n} assertions, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
