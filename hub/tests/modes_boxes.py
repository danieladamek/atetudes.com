"""modes_boxes.py — MODES FROM PENTATONIC BOXES, AS PUBLISHED (v2, 2026-12-22, Daniel: "consistent with the family of tools ...
its education value remains"). Asked of the page in a browser, at 1280 and 390:

  1. what is drawn is the data: in every key and mode, the neck's lit notes are the lit box's, note for note, and the marks
     keep the lesson's shapes (square = pentatonic, circle = mode tone) and the Spec's colors and numbers for the home heard
  2. a mode over its partner: the same places on the neck, another home, other numbers
  3. pentatonic only takes the mode tones off the neck, out of the boxes, out of what plays
     the red tile is the home heard, the neck's red notes, and its list names each key by both homes
  4. nothing on the page moves or resizes when the key, the mode or the box changes, and no chosen word is cut off
  5. ▶ plays all five boxes up the neck, on the metronome's clock, without scrolling; 🔁 stays on one box; ⏹ silences it all
  6. a chord in a box (v2.1): in every key and mode each of the scale's seven chords lights its own notes and no others, in the
     color of the degree at home and the number of its role in the chord; nothing moves; the switch to the pentatonic keeps the
     chord and its pad, Up and Down play what is shown, and the mode tones stay as they were set
  7. a note saved before v2 (no lit box) opens on Box 1, and a map comes back as it was saved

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
  const boxes = () => [...document.querySelectorAll(".card, .board, #neck, #neckSvg, #caption, #capAdd, .mini button, .keytile, #keySel, .keysay, #setSeg button, #meltSeg, #legend, #fieldDim, .boxfig svg, .boxbar, .boxbar button, .cap, .falls, .pctl, .plays, .plays button, .chordrow button, .chordsay, .view, footer")]
    .map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.left), Math.round(r.width), Math.round(r.height)].join(); });
  const cut = () => [...document.querySelectorAll(".readtext, .boxbar button, .plays button, .chordrow button, .chordsay b, .chordsay span, .capname, .cap .fn, .cap .what, .falls .ln, .home b, .keysay b, #boxSeg button, #setSeg button, #setSeg .nm")].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent);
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

CHORDS = """() => {
  const bad = [], PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, STEP = [0, 2, 4, 5, 7, 9, 11], hex = (l) => DATA.fam[l.replace(/[b#]/g, "")]; let read = 0, base = null;
  const pc = (x) => (PC[x[0]] + (x.match(/#/g) || []).length - (x.slice(1).match(/b/g) || []).length + 12) % 12;
  const semis = (r) => { const d = r.replace(/[b#]/g, ""); return ((d === "R" ? 0 : STEP[(d - 1) % 7]) + (r.match(/#/g) || []).length - (r.match(/b/g) || []).length + 12) % 12; };
  const place = () => [...document.querySelectorAll("#boxes button, #boxes .tile, #boxes .boxfig, #boxes .falls, #boxes .cap, footer")].map((e) => { const r = e.getBoundingClientRect(); return [r.top + scrollY, r.left, r.width, r.height].map(Math.round).join(); }).join("|");
  for (let k = 0; k < 12; k++) for (let m = 0; m < 8; m++) {
    const sel = document.querySelector("#keySel"); sel.selectedIndex = k; sel.dispatchEvent(new Event("change", { bubbles: true })); document.querySelectorAll("#setSeg button")[m].click();
    const row = document.querySelectorAll("#boxes .boxrow")[(k + m) % 5], root = m < 4 ? "C" : "A", scale = kd().tones.filter((t) => t.kind[m % 4]).map((t) => t.note), roots = [], melt = row.querySelector("[data-act=melt]"); melt.checked !== (m % 2 === 0) && melt.click();
    const set = melt.checked;
    for (const b of row.querySelectorAll(".chordrow button")) {
      b.click(); if (!b.classList.contains("on")) b.click();
      const name = b.textContent, at = [state.key, m, name].join(" "), rootNote = name.match(/^[A-G][b#]*/)[0]; roots.push(rootNote);
      const third = scale.filter((n) => [0, 2, 4, 6].includes(("CDEFGAB".indexOf(n[0]) - "CDEFGAB".indexOf(rootNote[0]) + 7) % 7)).sort().join();
      const dots = [...row.querySelectorAll(".dot")], lit = dots.filter((g) => !g.classList.contains("off"));
      if ([...new Set(lit.map((g) => g.__rec.note))].sort().join() !== third) bad.push(at + ": lights " + [...new Set(lit.map((g) => g.__rec.note))]);
      if (lit.some((g) => getComputedStyle(g.closest(".added") || g).display === "none")) bad.push(at + ": hides a note of the chord");
      for (const g of lit) { read++; const role = g.querySelector(".lb").textContent; if ((pc(g.__rec.note) - pc(rootNote) - semis(role)) % 12) bad.push(at + ": " + g.__rec.note + " is not its " + role); if (g.querySelector(".mk").getAttribute("fill") !== hex(g.__rec[root].lab)) bad.push(at + ": a color left home"); }
      if (row.querySelector(".chordsay b").textContent !== name) bad.push(at + ": said as " + row.querySelector(".chordsay b").textContent);
      if (melt.checked !== set) bad.push(at + ": picking a chord changed the mode tones");
      const now = place(); if (base && now !== base) bad.push(at + ": something moved"); base = base || now;
      for (const e of row.querySelectorAll(".chordrow button, .chordsay b, .chordsay span")) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") bad.push(at + ": cut off");
    }
    if (roots[0] !== (m < 4 ? kd().maj : kd().min) || new Set(roots).size !== 7) bad.push(state.key + m + ": the row does not start at home, " + roots);
    row.querySelector(".chordsay button").click(); if (!melt.checked) melt.click();
  }
  return { bad, read };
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
            got = pg.evaluate(CHORDS)
            check(got["read"] > 4000, f"{width}: the chord sweep read only {got['read']} notes")
            check(not got["bad"], f"{width}: {len(got['bad'])} chord problems, first {got['bad'][:3]}")
            pg.close()   # its hundreds of strummed chords would slow the clock timed below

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

        # one place per pitch (Daniel, 2026-12-23), in what every box shows and plays; the whole neck still has both places
        twice = pg.evaluate("""() => { let n = 0, both = 0; const bad = [], open = [40, 45, 50, 55, 59, 64]; for (const key of DATA.keys) for (let set = 0; set < 4; set++) { HOST.apply({ key, set, root: "C", bpm: 300 }); state.repeat = false;
          for (const num of kd().order) { const m = [...notesOf(num, 1, true)].filter((x) => x.d).map((x) => x.d.midi), dots = slotOf(num).dots.map((g) => g.__rec), lo = Math.min(...dots.filter((d) => d.kind === "pent").map((d) => d.f)); n += m.length;
            if (m.some((x, i) => i && x <= m[i - 1]) || new Set(dots.map((d) => d.midi)).size !== dots.length) bad.push([key, set, dispNum(num)].join(" "));
            both += kd().field.filter(([s, f, t]) => f === lo - 1 && ["red", "gold"].includes(kd().tones[t].kind[set]) && !dots.some((d) => d.s === s && d.f === f) && dots.some((d) => d.midi === open[s] + f)).length; } } return [n, both, bad]; }""")
        check(twice[0] > 3500 and not twice[2], f"every box plays each pitch once: {twice[0]} notes, {twice[2][:3]}")
        check(twice[1] == 90, f"the other place of each is still on the whole neck: {twice[1]}")

        # a chord, its pad, and the pentatonic over it (Daniel, 2026-12-23)
        pg.evaluate("HOST.apply({ key: 'A', set: 3, root: 'C', bpm: 300 })")
        row = pg.locator("#boxes .boxrow").first; act = lambda a: row.locator(f"[data-act={a}]"); view = lambda v: row.locator(f"[data-view={v}]")
        notes = "() => { const out = []; state.repeat = false; for (const x of passOf({ tour: false, num: slots[0].num, dir: 1 })) if (x.d) out.push(x.d.note); return out; }"
        sound = "() => [padSrc === slots[0].num, padNodes && padNodes.key.split('/').slice(1).join('/'), padNodes && padNodes.os.length]"
        check(row.evaluate("r => [...r.querySelector('.plays').children].map(b => b.textContent).join() + ' ' + (r.querySelector('.plays').getBoundingClientRect().top >= r.querySelector('.boxfig').getBoundingClientRect().bottom)") == "Up,Down,Pad,Drone true", "everything a box sounds is one strip under its neck")
        check(act("pad").is_disabled() and view("chord").is_disabled(), "no chord yet: no pad, and nothing to turn to")
        for note in ("F#", "B", "E"):
            row.locator(f".tile[data-note='{note}']").click()
        check(row.locator(".chordsay b").text_content() == "Bsus4" and pg.evaluate(notes) == ["F#", "B", "E", "F#", "B", "E", "F#"], f"three tiles make Bsus4, and Up plays it: {pg.evaluate(notes)}")
        act("pad").click(); check(pg.evaluate(sound) == [True, "11/true", 8], f"the pad holds it, its root underneath: {pg.evaluate(sound)}")
        pg.wait_for_timeout(700)
        peak = pg.evaluate("async () => { const an = audio.createAnalyser(); an.fftSize = 8192; droneBus.connect(an); await new Promise(r => setTimeout(r, 400)); const x = new Float32Array(8192); an.getFloatTimeDomainData(x); return Math.max(...x); }")
        check(0.02 < peak < 0.5, f"the pad is heard, and does not clip: {peak:.3f}")
        view("scale").click()
        check(len(pg.evaluate(notes)) == 17 and pg.evaluate(sound)[0] and row.locator(".dot.off").count() == 0, f"the pentatonic with its mode tones, over the same pad: {len(pg.evaluate(notes))}")
        act("melt").click(); check(len(pg.evaluate(notes)) == 12, "mode tones off: Up plays the pentatonic alone")
        row.locator(".chordrow button").nth(1).click()
        check(view("scale").get_attribute("aria-pressed") == "true" and pg.evaluate(sound)[0] and row.locator(".chordsay b").text_content() == "B7", "another chord: the pad follows, the neck stays on the pentatonic")
        view("chord").click(); check(set(pg.evaluate(notes)) == {"B", "D#", "F#", "A"} and not act("melt").is_checked(), "the chord plays its mode tone, and the box's own setting stays off")
        act("drone").click(); check(pg.evaluate(sound)[1:] == ["11/false", 6], f"a drone: home is the low note, not the chord's root: {pg.evaluate(sound)}"); act("drone").click()
        pg.select_option("#keySel", "Bb"); check(row.locator(".chordsay b").text_content() == "C7" and pg.evaluate(sound)[1] == "0/true", "a new key: the chord and the pad go with it, by degree, in the same row")
        saved = pg.evaluate("() => { const s = HOST.snapshot(); HOST.apply({ key: 'G', set: 0, root: 'C', bpm: 100 }); const clear = [padSrc, slots[0].chord.name.textContent]; HOST.apply(s); return [JSON.stringify(s.boxes), clear, JSON.stringify(HOST.snapshot()) === JSON.stringify(s), slots[0].chord.name.textContent]; }")
        check(saved == ['{"box5":"C in chord C+E+G+Bb"}', [None, "Pick a chord"], True, "C7"], f"a note keeps the chord, and a map without one opens clear: {saved}")
        near = row.evaluate("r => { const q = (s) => r.querySelector(s).getBoundingClientRect(), a = q('.sum .addcol .part'), m = q('.pctl'), w = q('.chordsay div'), c = q('.chordsay button'); return [m.left - a.right, c.left - w.right]; }")
        check(all(0 <= x < 30 for x in near), f"mode tones sits by the two notes it switches, Clear by the chord it clears: {near}")
        wide = pg.evaluate("""() => { const was = HOST.snapshot(), s = slots[0]; let w = 0; for (let set = 0; set < 4; set++) for (const root of ["C", "A"]) { HOST.apply({ key: "F#", set, root, bpm: 300 });
          for (const m of Object.keys(DATA.chords[set].stacks)) { Object.assign(boxState[s.num], { pick: +m, from: null, view: "chord" }); paintChord(s); w = Math.max(w, s.chord.why.getBoundingClientRect().width, s.chord.name.scrollWidth); } } HOST.apply(was); return w; }""")
        check(100 < wide <= 232, f"the longest chord line fits its place: {wide}")
        act("pad").click(); check(pg.evaluate(sound)[0], "the pad starts again from the note's chord"); pg.click("#stopBtn"); check(pg.evaluate("[padSrc, padNodes]") == [None, None] and row.locator(".chordsay b").text_content() == "C7", "⏹ stops the pad and keeps the chord")
        box = row.locator(".boxfig svg").bounding_box(); pg.mouse.move(box["x"] + 5, box["y"] + 5); pg.mouse.down(); pg.mouse.move(box["x"] + 250, box["y"] + 150, steps=4); pg.mouse.up()
        check(pg.evaluate("getSelection().toString()") == "", "a drag over the neck selects nothing")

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
