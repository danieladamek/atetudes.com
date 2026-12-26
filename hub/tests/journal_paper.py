#!/usr/bin/env python3
"""journal_paper.py — THE FOCUS JOURNAL AS A PDF AND A WORD FILE, in a real browser (2026-12-24).

Multetudes is the build under test (hub/build/multetudes.html); every other app is the one the site serves.
  1. every étude of the corpus: the notes on each printed neck are the engine's own (engine/etude-timeline.mjs), string by
     fret by role, read out of the Word file's own picture descriptions (corpus0 also opens a scale étude beside chord
     études, which froze the page until 2026-12-24)
  2. études of all seven apps, saved both ways: each app's drawings, every number on every neck true to its chord (two apps
     change a number a quarter second after its dot), the chart in bars, the player's words as words, the
     links whole, and nothing left out in silence; the drawings are the same whichever colors the screen is in
  3. the necks a player ticks are the necks that print; a long chart starts with each shape once, and its chart whole
  4. neither file makes the journal "saved" (neither opens here again), and nothing on the bench or in the draft changes
  5. a saved page, offline from a file, saves both too; an app that cannot be reached is said, and the words still print
  7. a riff from RiffRaft Too joins the journal from the app itself, and prints as its roll, one picture for each track
  6. Cancel, Escape, a phone's width, WCAG 2 A and AA; zero console errors; nothing but the site is asked for

The parts run side by side, each in its own browser; every part must report a count, so none can be skipped in silence.
Prints its assertion count; exits 1 on any failure. --shots DIR keeps the files and pictures; --part NAME runs one part."""
import json, re, subprocess, sys, tempfile, threading, zipfile
from concurrent.futures import ThreadPoolExecutor
import xml.etree.ElementTree as ET
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote
from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parents[2]
BUILD = REPO / "hub/build/multetudes.html"
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
CHUNK = 4   # études of the corpus to a journal
fails, n = [], 0


def check(ok, msg):
    global n
    n += 1
    if not ok:
        fails.append(msg); print("FAIL", msg)


class Site(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, p):
        return str(BUILD) if p.split("?")[0] == "/studies/multetudes/study.html" else super().translate_path(p)


def node(js, data=None):
    return json.loads(subprocess.run(["node", "--input-type=module", "-e", js], cwd=REPO, input=json.dumps(data), capture_output=True, text=True, check=True).stdout)


ENGINE = """import { etudeTimeline } from './engine/etude-timeline.mjs'; import { etudeBlockBody } from './engine/etude-block.mjs'; import { readFileSync } from 'node:fs';
const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], DEGREE = { 0: 'R', 2: '2', 4: '3', 5: '4', 7: '5', 9: '6', 11: '7' };   // a scale's notes have no chord role: they are the major key's degrees
const all = JSON.parse(readFileSync('hub/tests/fixtures/etude-corpus.json', 'utf8'));
process.stdout.write(JSON.stringify(all.map((x) => ({ name: x.name, figure: x.saved.figure || '', body: etudeBlockBody(x.saved, { app: 'multetudes', v: 2 }),
  bars: etudeTimeline(x.saved).bars.map((b) => ({ symbol: b.symbol, notes: b.events.filter((e) => e.string).map((e) => [e.string, e.fret, e.role ?? DEGREE[(e.midi - KEYS.indexOf(x.saved.key) + 24) % 12]]) })) }))));"""

TRIADS = "v: 1\nkey: C\nscaleType: major\nset: [1, 2, 3]\npivotString: 2\npivotFrets: [1, 3, 5]\nprog: cycle4\nstartDeg: 0\nchromLen: 6\ncustom: ii V I vi\narpPattern: [2, 3, 1]\nroots: false\next: none\nplacement: grip\nplayback: arpeggiated\nmotionMode: pattern\nmotionSrc: null\nharmonyMode: build\nbreakProg: [{sym: Dm7, us: null}, {sym: G7, us: null}, {sym: Cmaj7, us: null}]\nbpm: 72\nmeter: 4\nsplitIdx: 1\nclickOn: true\nclickVol: 0.8\nclickAccent: true\nclickSub: 1\nclickVoice: beep\ncountIn: false\nnoteVoice: tone\ntriadVol: 1\nbassVol: 1"
BLOCKS = {   # one étude of each other app, as a journal keeps them
    "modes-from-pentatonic-boxes": ("v: 1\nkey: A\nset: 0\nroot: C\nbpm: 140", ["box-1", "box-2"], "#etude=app%3A%20modes-from-pentatonic-boxes%0Av%3A%201%0Akey%3A%20A%0Aset%3A%200%0Aroot%3A%20C%0Abpm%3A%20140"),
    "triadetudes": (TRIADS, ["neck", "chords"], "#etude=" + quote("app: triadetudes\n" + TRIADS, safe="")),
    "tetradetudes": ("v: 1\nkey: C\nbpm: 120", ["neck", "chords", "staff", "keys"], "#etude=app%3A%20tetradetudes%0Av%3A%201%0Akey%3A%20C%0Abpm%3A%20120"),
    "tetrad-voice-leading": ("v: 1\nkey: 0\nscale: 0\neng: 0\nset: 2\nbot: 0\nstep: 0", ["study", "play"], ""),
    "metronome": ("v: 1\nbpm: 72\nmeter: 4", ["metronome"], "#etude=app%3A%20metronome%0Av%3A%201%0Abpm%3A%2072"),
}


OPEN, NATURAL = {1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40}, dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
FAR = {"R": (0,), "2": (1, 2, 3), "3": (3, 4), "4": (5, 6), "5": (6, 7, 8), "6": (8, 9), "7": (9, 10, 11), "♭3": (3,), "♭5": (6,), "♭7": (10,), "♯5": (8,)}


def misnamed(alt):
    """the notes on a printed neck whose number is not what their string and fret make of the chord it is printed under"""
    root = NATURAL[alt[0]] + {"♭": -1, "♯": 1}.get(alt[1], 0)
    return [(s, f, r) for s, f, r, under in notes_in(alt) if not under and (OPEN[s] + f - root) % 12 not in FAR.get(r.replace("b", "♭").replace("#", "♯"), ())]


def journal_of(etudes, title="Paper", first="Some **words** first."):
    """[(title, app, body, element, extra)] → a journal begun with words"""
    es = [{"id": f"e{i}", "title": t, "etude": f"app: {app}\n{b}" if not b.startswith("app:") else b, **x} for i, (t, app, b, el, x) in enumerate(etudes, 1)]
    return {"focus": 2, "id": "paper", "title": title, "app": None, "etude": "", "prose": "", "etudes": es, "seen": [],
            "sections": [{"id": "s1", "title": title, "text": first, "element": None}] + [{"id": f"s{i + 1}", "title": e[0], "text": "", "element": e[3], "of": f"e{i}"} for i, e in enumerate(etudes, 1)]}


class Doc:
    def __init__(self, path):
        z = zipfile.ZipFile(path); assert z.testzip() is None
        for name in z.namelist():
            if name.endswith((".xml", ".rels")): ET.fromstring(z.read(name))   # every part is well formed
        self.root = ET.fromstring(z.read("word/document.xml")); self.names = z.namelist()
        self.alts = [e.get("descr") for e in self.root.iter() if e.tag.endswith("}docPr")]
        self.text = "\n".join("".join(t.text or "" for t in p.iter(W + "t")) for p in self.root.iter(W + "p"))
        self.links = re.findall(r'hyperlink" Target="([^"]+)"', z.read("word/_rels/document.xml.rels").decode())
        self.rows = [["".join(t.text or "" for t in c.iter(W + "t")).strip() for c in r.iter(W + "tc")] for r in self.root.iter(W + "tr")]
        self.pngs = [z.read(x) for x in self.names if x.startswith("word/media/")]
        self.necks = [a for a in self.alts if " on the neck: " in a]


def notes_in(alt):
    """a neck's description → [(string, fret, role, underneath)]"""
    return [(int(s), 0 if f == "open" else int(f.split()[1]), r.strip(), bool(u)) for r, s, f, u in re.findall(r"([^;:]+?) on string (\d), (fret \d+|open)( underneath)?", alt.split(" on the neck: ")[1])]


def run(part):
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Site, directory=str(REPO / "site"))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_port}"
    with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
        keep = SHOTS or Path(tmp); keep.mkdir(parents=True, exist_ok=True)
        b, dirt = p.chromium.launch(), []

        def page(url, j=None, theme="stage", size=(1280, 900), offline=False):
            c = b.new_context(viewport={"width": size[0], "height": size[1]}, accept_downloads=True, offline=offline); pg = c.new_page(); pg.set_default_timeout(40000)
            pg.add_init_script("if (window.top === window) window.print = () => { window.__printed = (window.__printed || 0) + 1; }")
            pg.on("pageerror", lambda e: dirt.append(str(e))); pg.on("console", lambda m: m.type == "error" and dirt.append(m.text))
            pg.on("request", lambda r: r.url.startswith((base, "file:", "data:", "blob:")) or dirt.append("request " + r.url))
            if j: pg.add_init_script(f"if (window.top === window && !localStorage.getItem('multetudes.v1.focus')) {{ localStorage.setItem('multetudes.v1.focus', {json.dumps(json.dumps(j))}); localStorage.setItem('atetudes-theme', '{'light' if theme == 'light' else 'dark'}'); }}")
            pg.goto(url); pg.wait_for_timeout(500)
            if j: pg.click("#fjFocus"); pg.click("#fjContinue"); pg.wait_for_timeout(300)
            return pg

        def ask(pg, which):
            pg.click("#fjSave"); pg.click(which); pg.wait_for_selector("#fjPaperGo:not([disabled])")

        def word(pg, name, asked=False):
            if not asked: ask(pg, "#fjWord")
            with pg.expect_download() as dl: pg.click("#fjPaperGo")
            check(dl.value.suggested_filename.endswith(".docx"), f"{name}: the file is called {dl.value.suggested_filename}")
            dl.value.save_as(keep / f"{name}.docx"); return Doc(keep / f"{name}.docx")

        app = base + "/studies/multetudes/study.html"
        corpus = node(ENGINE); full = corpus[0]["body"]
        apps = [("Mine", "multetudes", full, {"type": "neck"}, {})] + [(a.title(), a, body, {"type": "app", "cards": cards}, {"said": f"Said of {a}.", "link": link}) for a, (body, cards, link) in BLOCKS.items()]
        # ---- 1. the corpus
        if part.startswith("corpus"):
            at_ = int(part[6:]) * CHUNK; corpus = corpus[at_:at_ + CHUNK]
            j = journal_of([(f"C{i} {c['name']}", "multetudes", c["body"], {"type": "neck"}, {}) for i, c in enumerate(corpus)])
            pg = page(app, j); ask(pg, "#fjWord")
            for b_ in pg.locator("#fjPaperList button", has_text="All").all(): b_.click()
            doc = word(pg, part, True); at = 0
            for c in corpus:
                for k, bar in enumerate(c["bars"]):
                    tag = f"1. {c['name']}, bar {k + 1} {bar['symbol']}"
                    if at >= len(doc.necks): check(False, f"{tag}: no neck"); continue
                    alt = doc.necks[at]; at += 1; got = notes_in(alt)
                    drawn = {(s, f) for s, f, r, u in got}; want = {(s, f) for s, f, r in bar["notes"]}
                    check(want <= drawn and (c["figure"] or want == drawn), f"{tag}: the engine sounds {sorted(want)}, the paper shows {sorted(drawn)}")
                    roles = {(s, f, u): r for s, f, r, u in got}
                    for s, f, r in bar["notes"]:
                        if r == "bass": check((s, f, True) in roles, f"{tag}: the bass at {s}/{f} is not underneath")
                        elif r != "approach" and not re.search("[♭♯b#]", roles.get((s, f, False), "")): check(roles.get((s, f, False)) == str(r), f"{tag}: {s}/{f} is {r}, the paper says {roles.get((s, f, False))}")
            check(at == len(doc.necks), f"1. {len(doc.necks)} necks printed, {at} chords in the corpus")
            check(at >= len(corpus) > 0, f"1. only {at} necks were compared")
            pg.close()

        # ---- 2. every app
        if part == "apps":
            j = journal_of(apps, "All apps: <b>&", "Some **bold** and *slanted* words, a [link](https://example.com/x?a=1&b=2).\nA second line.\n\n- one\n- two\n  - inner\n\n3. three\n4. four\n\n> quoted\n\n<i>typed</i>")
            docs = {}
            for theme in ("stage", "light"):
                pg = page(app, j, theme); before = pg.evaluate("() => [localStorage.getItem('multetudes.v1.focus'), localStorage.getItem('multetudes.v1.focus.saved'), document.documentElement.getAttribute('data-theme')]")
                d_ = docs[theme] = word(pg, f"apps-{theme}")
                check(pg.locator("iframe[aria-hidden=true]").count() == 0, f"2. {theme}: a drawing frame was left behind")
                after = pg.evaluate("() => [localStorage.getItem('multetudes.v1.focus'), localStorage.getItem('multetudes.v1.focus.saved'), document.documentElement.getAttribute('data-theme')]")
                check([json.loads(before[0])["etudes"][i]["etude"] for i in range(6)] == [json.loads(after[0])["etudes"][i]["etude"] for i in range(6)] and before[2] == after[2], f"4. {theme}: saving changed the journal or the colors")
                check(after[1] == before[1], f"4. {theme}: a Word file marked the journal as saved")
                if theme == "light":
                    ask(pg, "#fjPdf"); pg.click("#fjPaperGo"); pg.wait_for_function("window.__printed === 1")
                    check(pg.title() == "All apps b &", f"2. the PDF would be called {pg.title()!r}")
                    pg.emulate_media(media="print")
                    seen = pg.evaluate("() => [...document.body.children].filter(n => getComputedStyle(n).display !== 'none').map(n => n.id)")
                    check(seen == ["fjSheet"], f"2. the printed page shows {seen}")
                    imgs = pg.evaluate("() => [...document.querySelectorAll('#fjSheet img')].map(i => [i.alt, i.complete && i.naturalWidth > 0, i.getBoundingClientRect().right <= document.getElementById('fjSheet').getBoundingClientRect().right + 1 || innerWidth < 700])")
                    check([i[0] for i in imgs] == d_.alts and all(i[1] for i in imgs), "2. the PDF and the Word file do not hold the same drawings")
                    text = pg.inner_text("#fjSheet")
                    check("<i>typed</i>" in text and pg.locator("#fjSheet i, #fjSheet p b").count() == 0, "2. typed HTML became markup")
                    check(pg.locator("#fjSheet strong").first.inner_text() == "bold" and pg.locator("#fjSheet ol").get_attribute("start") == "3" and pg.locator("#fjSheet ul ul li").inner_text() == "inner", "2. the words lost their form")
                    pdf = pg.pdf(path=str(keep / "apps.pdf"), format="Letter"); check(pdf[:5] == b"%PDF-" and pdf.count(b"/Type /Page\n") + pdf.count(b"/Type /Page ") + pdf.count(b"/Type /Page/") >= 3, "2. the PDF has no pages")
                    pg.emulate_media(media="screen"); pg.evaluate("() => window.dispatchEvent(new Event('afterprint'))")
                    check(pg.locator("#fjSheet").count() == 0 and pg.title() != "All apps b &", "2. the printed page was left behind")
                pg.close()
            doc = docs["stage"]
            check(doc.alts == docs["light"].alts and doc.pngs == docs["light"].pngs, "2. the drawings depend on the screen's colors")
            check("could not be drawn" not in doc.text, "2. an étude was not drawn")
            for a in BLOCKS: check(f"Said of {a}." in doc.text, f"2. {a}: its description is missing")
            check({"Box 1", "Box 2"} <= set(doc.alts), "2. the pentatonic boxes are missing")
            check(sum(a.startswith("On the staff") for a in doc.alts) >= 2 and sum(a.endswith("on the keys") for a in doc.alts) == 16, f"2. staff and keys: {[a for a in doc.alts if 'staff' in a or 'keys' in a]}")
            check(len(doc.necks) == 32 and all(notes_in(a) for a in doc.necks), f"2. {len(doc.necks)} necks, some empty")
            for theme, d_ in docs.items():
                for a in d_.necks: check(not misnamed(a), f"2. {theme}: {a}: wrong for its chord: {misnamed(a)}")
            for k, four in enumerate((8, 16, 24)):   # triads, then two apps of four voices
                size = {len(notes_in(a)) for a in doc.necks[four:four + 8]}
                check(size == ({3} if k == 0 else {4}), f"2. necks {four}–{four + 7} hold {size} notes")
            check(sum(a.startswith("A code to scan") for a in doc.alts) == 5 and sum("#etude=" in x for x in doc.links) == 5, f"2. codes and links: {doc.links}")
            check("https://example.com/x?a=1&amp;b=2" in doc.links and "<i>typed</i>" in doc.text, "2. the player's link or text was changed")
            check(any("C" in c and "F" in c for c in doc.rows[0]) and len(doc.rows) == 1 + 2 + 2, f"2. the charts: {doc.rows}")

        # ---- 7. a riff: RiffRaft Too opens the journal over itself, and the riff prints as its roll, a picture for each track
        if part == "riff":
            steps = json.loads((REPO / "tools/guides/riffraft-too.json").read_text())["example"]["steps"]
            riff = next(st[2] for st in steps if st[0] == "fill")
            pg = page(base + "/studies/riffraft-too/study.html")
            pg.click(".rf-file .clpsBtn"); pg.fill("#rfSrc", riff); pg.click("#rfApplyBtn"); pg.click("#rfCompBtn"); pg.wait_for_timeout(300)
            pg.click("#focusBtn"); pg.frame_locator('iframe[title="Focus journal"]').get_by_role("button", name="Open the journal").click(timeout=20000); pg.wait_for_timeout(3000)
            jf = next(f for f in pg.frames if "focus=1" in f.url)
            check(jf.evaluate("() => [...document.querySelectorAll('iframe')].map(f => f.title)") == ["RiffRaft Too"], "7. the riff is not in the journal as RiffRaft Too")
            draft = json.loads(jf.evaluate("() => localStorage.getItem('multetudes.v1.focus')"))
            check(draft["app"] == "riffraft-too" and draft["etude"].startswith("app: riffraft-too") and "Cm7" in draft["etude"], "7. the journal keeps no riff")
            pg.close()
            q = page(app, draft); d_ = word(q, "riff")
            rolls = [a for a in d_.alts if a.startswith("The roll")]
            check(rolls == ["The roll: Comp", "The roll: Comp bass"], f"7. the riff printed as {d_.alts}")
            check(len(d_.pngs) == 2 and "could not be drawn" not in d_.text and "Cm7 F7 Bbmaj7 G7" in d_.text, "7. the Word file lost the riff's pictures or words")
            ask(q, "#fjPdf"); q.click("#fjPaperGo"); q.wait_for_function("window.__printed === 1")
            imgs = q.evaluate("() => [...document.querySelectorAll('#fjSheet img')].map(i => [i.alt, i.complete && i.naturalWidth > 0])")
            check([i[0] for i in imgs] == d_.alts and all(i[1] for i in imgs), f"7. the PDF holds {imgs}")
            q.close()

        # ---- 3. the ticks, on a long chart
        if part == "ticks":
            body = re.sub(r"(?m)^source: .*$", "source: custom", full); body = re.sub(r"(?m)^custom:.*$", "custom: ii V I vi ii V I I ii V I vi", body)
            pg = page(app, journal_of([("Long", "multetudes", body, {"type": "neck"}, {})])); ask(pg, "#fjWord")
            ticks = pg.locator("#fjPaperList input"); on = [t.is_checked() for t in ticks.all()]
            check(len(on) == 12 and on == [True] * 4 + [False] * 8, f"3. a long chart starts with {on}")
            SHOTS and pg.screenshot(path=str(SHOTS / "panel.png"))
            doc = word(pg, "long-first", True)
            check(len(doc.necks) == 4 and len(doc.rows) == 3 and doc.rows[0][0].startswith("1"), f"3. {len(doc.necks)} necks, chart {doc.rows}")
            check("A code to scan" not in " ".join(doc.alts) and not any("#etude" in x for x in doc.links), "3. typed changes left in a link (charter §6)")
            ask(pg, "#fjWord"); check([t.is_checked() for t in pg.locator("#fjPaperList input").all()] == on, "3. the ticks were forgotten")
            pg.locator("#fjPaperList button", has_text="None").click(); pg.locator("#fjPaperList input").nth(5).check(); check("1 of 12" in pg.inner_text("#fjPaperNote"), "3. the count")
            doc = word(pg, "long-one", True); check(len(doc.necks) == 1 and doc.necks[0].startswith(corpus_symbol(body, 5)), f"3. ticked the sixth, printed {doc.necks}")
            ask(pg, "#fjPdf"); pg.locator("#fjPaperList button", has_text="None").click(); pg.click("#fjPaperGo"); pg.wait_for_function("window.__printed === 1")
            check(pg.locator("#fjSheet img").count() == 0 and pg.locator("#fjSheet tr").count() == 3, "3. with no neck ticked, the chart still prints")
            # ---- 6. leaving it
            pg.evaluate("() => window.dispatchEvent(new Event('afterprint'))"); ask(pg, "#fjWord"); pg.keyboard.press("Escape"); check(pg.locator("#fjPaper").is_hidden() and pg.locator("#fj").is_visible(), "6. Escape closes the panel and only the panel")
            ask(pg, "#fjWord"); pg.add_script_tag(path=str(REPO / "hub/tests/vendor/axe.min.js"))
            bad = pg.evaluate("() => axe.run('#fjPaper', { runOnly: ['wcag2a', 'wcag2aa'] }).then(x => x.violations.map(v => v.id + ' ' + v.nodes.map(n => n.target).join(' ')))"); check(not bad, f"6. axe {bad}")
            pg.set_viewport_size({"width": 390, "height": 800}); wide = pg.evaluate("() => Math.max(...[...document.querySelectorAll('#fjPaper *')].map(n => n.getBoundingClientRect().right))"); check(wide <= 390, f"6. {wide} px wide on a phone")
            SHOTS and pg.screenshot(path=str(SHOTS / "panel-390.png")); check(pg.locator("#fjPaperGo").is_visible() and pg.locator("#fjPaperGo").bounding_box()["y"] < 780, "6. the button is off a phone's screen")
            pg.click("#fjPaperNo"); check(pg.locator("#fjPaper").is_hidden(), "6. Cancel closes it"); pg.close()

        # ---- 5. a saved page, offline
        if part == "offline":
            pg = page(app, journal_of(apps[:3])); pg.click("#fjSave")
            with pg.expect_download() as dl: pg.click("#fjHtml")
            saved = keep / "saved.html"; dl.value.save_as(saved); pg.close()
            pg = page(saved.as_uri(), offline=True); doc = word(pg, "offline"); check(len(doc.necks) == 16 and "Box 1" in doc.alts, f"5. offline: {len(doc.necks)} necks"); pg.close()
            pg = page(BUILD.as_uri(), journal_of(apps[:3])); doc = word(pg, "unreached")
            check(len(doc.necks) == 8 and doc.text.count("could not be drawn here") == 2 and "Said of triadetudes." in doc.text, "5. an app that cannot be reached is not said"); pg.close()
        check(not dirt, f"6. the console: {dirt[:4]}"); b.close()
    print(f"{n} assertions, {len(fails)} failed")
    return 1 if fails else 0


def main():
    if "--part" in sys.argv: return run(sys.argv[sys.argv.index("--part") + 1])
    études = len(json.loads((REPO / "hub/tests/fixtures/etude-corpus.json").read_text()))
    parts = ["apps", "ticks", "offline", "riff"] + [f"corpus{i}" for i in range(-(-études // CHUNK))]
    more = ["--shots", str(SHOTS)] if SHOTS else []
    with ThreadPoolExecutor(3) as pool:
        done = list(pool.map(lambda x: subprocess.run([sys.executable, __file__, "--part", x, *more], capture_output=True, text=True), parts))
    total, bad = 0, 0
    for part, r in zip(parts, done):
        said = re.search(r"^(\d+) assertions, (\d+) failed$", r.stdout, re.M)
        if r.returncode or not said or not int(said[1]): bad += 1; print(f"--- {part}\n{r.stdout[-3000:]}{r.stderr[-3000:]}")
        if said: total += int(said[1]); print(f"  {part}: {said[1]}")
    print(f"{total} assertions in {len(parts)} parts, {bad} part(s) failed")
    return 1 if bad else 0


def corpus_symbol(body, i):
    s = node("""import { etudeTimeline } from './engine/etude-timeline.mjs'; import { readEtudeBlock } from './engine/etude-block.mjs'; import { pretty } from './engine/paper.mjs'; import { readFileSync } from 'node:fs';
      const [b, i] = JSON.parse(readFileSync(0, 'utf8')); process.stdout.write(JSON.stringify(pretty(etudeTimeline(readEtudeBlock(b).snapshot).bars[i].symbol)));""", [body, i])
    return s


if __name__ == "__main__":
    sys.exit(main())
