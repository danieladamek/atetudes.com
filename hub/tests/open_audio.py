"""open_audio.py — OPEN AUDIO, WORKED BY HAND (2026-12-29, Daniel on v0.8.0: "I cant select or drag anything here", "no undo
and needs to include beatboxing and chord ID", "it found chords even when they weren't present"). Real pointer drags and
clicks in the built page, on sounds made by formula (tools/user_guides.py's wav_of), judged by what the page shows:

  1. MARK   with every snap and both zooms, a dragged end moves, the way it was dragged; a drag across the sound marks it
  2. UNDO   takes each of those back and Redo brings it again, and in Check a removed note and a changed chord too
  3. CHORDS four chords played whole are named; the same four played one note at a time are given none
  4. BEAT   a beatbox comes out as the drums it was made of, one correction carries its likes, and it opens as a drum track
  5. PHONE  RiffRaft Too's own Undo is on the screen at 390 points wide

Prints its assertion count; exits 1 on any failure."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(REPO / "tools"))
from user_guides import wav_of  # noqa: E402

PAGE = REPO / "site" / "studies" / "riffraft-too" / "study.html"
CHORDS = [("C", [48, 55, 60, 64]), ("Am", [45, 57, 60, 64]), ("F", [53, 57, 60, 65]), ("G", [43, 55, 59, 62])]
WHOLE = [[m, 0.4 + i * 2, 1.9] for i, (_, ms) in enumerate(CHORDS) for m in ms]
APART = [[m, 0.4 + i * 2 + k * 0.5, 0.44] for i, (_, ms) in enumerate(CHORDS) for k, m in enumerate(ms)]
BEAT = ["kick", "hat", "snare", "hat"] * 4
fails, n = [], 0


def check(ok, msg):
    global n
    n += 1
    if not ok:
        fails.append(msg)


class Page:
    def __init__(self, br, width=1280, height=800):
        self.pg = br.new_context(viewport={"width": width, "height": height}).new_page()
        self.errors = []
        self.pg.on("pageerror", lambda e: self.errors.append(str(e)))
        self.pg.goto(PAGE.as_uri())

    def text(self, i): return self.pg.text_content("#" + i)
    def ends(self): return float(self.text("raStartSay")), float(self.text("raEndSay"))
    def state(self): return (*self.ends(), self.text("raBars"))

    def bring(self, sound, kind="instrument"):
        if not self.pg.is_visible("#raBox"):
            self.pg.click("#rfAudioBtn")
        self.pg.click("#raStepIn"); self.pg.click(f"#raKind [data-v={kind}]")
        self.pg.set_input_files("#raFile", {"name": "a.wav", "mimeType": "audio/wav", "buffer": wav_of(sound)})
        self.pg.wait_for_selector("#raMark:not([hidden])")

    def drag(self, x0, x1):
        b = self.pg.locator("#raWave").bounding_box(); y = b["y"] + 80
        self.pg.mouse.move(x0, y); self.pg.mouse.down(); self.pg.mouse.move((x0 + x1) / 2, y, steps=3); self.pg.mouse.move(x1, y, steps=3); self.pg.mouse.up()

    def handle(self, which):
        b = self.pg.locator(f"#raWave [data-h={which}] rect").nth(1).bounding_box()
        return b["x"] + b["width"] / 2

    def find(self):
        self.pg.click("#raNext"); self.pg.wait_for_selector("#raCheck:not([hidden])", timeout=60000)

    def lane(self): return [x.strip() for x in self.pg.locator("#raLane button").all_text_contents()]
    def hits(self): return [x.split(",")[0] for x in self.pg.eval_on_selector_all("#raRoll [data-n]", "g => g.map(x => x.getAttribute('aria-label'))")]


def main():
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        P = Page(br); pg = P.pg
        P.bring([[m, t + 1.2 + again, s] for again in (0, 8) for m, t, s in WHOLE])
        check(abs(P.ends()[0] - 1.6) < 0.05, f"the section starts on the first strike, not {P.ends()[0]}")
        for _ in range(4 - int(P.text("raBars"))):
            pg.click("#raMore")
        pg.fill("#raBpm", "140"); pg.press("#raBpm", "Enter"); check(P.text("raBars") == "4" and abs(P.ends()[1] - P.ends()[0] - 6.857) < 0.02, f"four bars at 140 are {P.state()}")
        w = pg.locator("#raWave").bounding_box()["width"]
        for zoom in ("all", "section"):
            pg.click(f"#raZoom [data-v={zoom}]")
            for snap in ("notes", "bars", "off"):
                pg.click(f"#raSnap [data-v={snap}]")
                for which, by in (("a", 0.06), ("a", -0.05), ("b", -0.3), ("b", 0.2)):
                    was, x = P.state(), P.handle(which)
                    P.drag(x, x + by * w)
                    now, k = P.state(), 0 if which == "a" else 1
                    check((now[k] - was[k]) * by > 0, f"{zoom}, snap {snap}: the {which} end dragged {by:+} went from {was} to {now}")
                    pg.click("#raUndo"); check(P.state() == was, f"{zoom}, snap {snap}: Undo gives {P.state()}, it was {was}")
                    pg.click("#raRedo"); check(P.state() == now, f"{zoom}, snap {snap}: Redo gives {P.state()}, it was {now}"); pg.click("#raUndo")
        while pg.is_enabled("#raUndo"):
            pg.click("#raUndo")
        pg.click("#raZoom [data-v=all]"); pg.click("#raSnap [data-v=notes]")
        b = pg.locator("#raWave").bounding_box(); total = 1.2 + 8 + 6.4 + 1.9 + 0.3      # as wav_of makes it
        P.drag(b["x"] + b["width"] * 3.65 / total, b["x"] + b["width"] * 7.55 / total)
        a, e = P.ends()
        check(abs(a - 3.6) < 0.12 and abs(e - 7.6) < 0.12, f"a drag across two chords marks them, not {a} to {e}")
        pg.keyboard.press("Control+z"); check(abs(P.ends()[0] - 1.6) < 0.05, "Ctrl Z takes the drag back")

        P.bring(WHOLE); pg.fill("#raBpm", "120"); pg.press("#raBpm", "Enter"); P.find()
        want = [c for c, _ in CHORDS]
        check(P.lane() == want, f"four chords played whole read {P.lane()}, not {want}")
        check(pg.get_attribute("#raMany [data-v=many]", "aria-pressed") == "true", "chords are written whole")
        pg.click("#raLane button:nth-child(2)"); pg.click("#raGuessList [data-chord]:nth-child(2)")
        check(P.lane()[1] != "Am", "a guess tapped is the bar's chord"); changed = P.lane()[1]
        pg.click("#raUndo"); check(P.lane()[1] == "Am", "Undo brings the chord back")
        pg.click("#raRedo"); check(P.lane()[1] == changed, "Redo changes it again"); pg.click("#raUndo")
        k = len(P.hits()); pg.locator("#raRoll [data-n]").first.click(); check(len(P.hits()) == k - 1, "a tapped note is gone")
        pg.click("#raUndo"); check(len(P.hits()) == k, "Undo brings the note back")
        pg.click("#raNext"); check("| C | Am | F | G |" in pg.input_value("#rfSrc"), "the riff opens with its chords")

        P.bring(APART); pg.fill("#raBpm", "120"); pg.press("#raBpm", "Enter"); P.find()
        check(P.lane() == ["+"] * 4, f"a line played one note at a time is given {P.lane()}")
        check(len(P.hits()) == 16, f"its sixteen notes are {len(P.hits())}")

        P.bring([[k, 0.3 + i * 0.3, 0.24] for i, k in enumerate(BEAT)], "beat"); pg.fill("#raBpm", "100"); pg.press("#raBpm", "Enter"); P.find()
        names = {"kick": "kick", "hat": "closed hat", "snare": "snare"}
        check(P.hits() == [names[k] for k in BEAT], f"the beat reads {P.hits()}")
        pg.click('#raRoll [data-n="1"]'); pg.click('#raDrums [data-drum="37"]')
        check(P.hits() == [names[k].replace("closed hat", "stick") for k in BEAT], f"one hat made a stick carries them all: {P.hits()}")
        pg.click("#raUndo"); check(P.hits() == [names[k] for k in BEAT], "Undo brings the hats back")
        pg.click("#raNext"); check("track: drums" in pg.input_value("#rfSrc"), "a beatbox opens as a drum track")
        check(not P.errors, f"errors: {P.errors}")

        F = Page(br, 390, 844)
        for i in ("rfUndoBtn", "rfRedoBtn", "rfPlayBtn", "rfRecBtn"):
            b = F.pg.locator("#" + i).bounding_box()
            check(b and b["x"] >= 0 and b["x"] + b["width"] <= 390 and b["y"] + b["height"] <= 844, f"on a phone #{i} is at {b}")
        br.close()
    print(f"open_audio: {n} assertions, {len(fails)} failed")
    for f in fails:
        print("FAIL", f)
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
