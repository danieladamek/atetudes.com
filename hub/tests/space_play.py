"""space_play.py — THE SPACE BAR STARTS AND STOPS, in every app with a play control (2026-12-22, Daniel). Real key presses in
the PUBLISHED pages, judged by each app's own button or clock:

  1. a press starts, the next stops, and the page does not scroll; a held key is one press
  2. after a click on another button, and after moving the tempo slider, Space is still play (and that button is not pressed)
  3. typing keeps its space: the notepad, the tempo box
  4. a button reached with Tab, or focused by a screen reader, keeps its own Space; one clicked, or its label, does not
  5. in Multetudes: with the Focus journal open over the bench, nothing plays; a square on the neck last clicked with the
     mouse is not pressed again; the player embedded in a post answers Space too, and a refused link stays silent

Prints its assertion count; exits 1 on any failure."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parent.parent.parent
SITE = REPO / "site"
RUNNING = """() => { const b = document.getElementById("metroBtn"); return b.textContent.trim() === "Stop"; }"""
def word(id, on):
    return f"""() => document.getElementById("{id}").textContent.trim() === "{on}" """
# page · is it playing? · another button, harmless to press · the button Space stands for
APPS = {
    "metronome": (word("metroBtn", "Stop"), "#clickMute", "#metroBtn"),
    "triadetudes": (word("playBtn", "Stop"), "#clickMute", "#playBtn"),
    "tetradetudes": (word("playBtn", "Pause"), "#clickMute", "#playBtn"),
    "multetudes": (RUNNING, "#clickMute", '#fdMini [data-role="play"]'),
    "tetrad-voice-leading": (word("playBtn", "pause"), "#clickMute", "#playBtn"),
    "modes-from-pentatonic-boxes": (word("tourBtn", "stop"), "#clickMute", "#tourBtn"),
}
fails, n = [], 0


def check(ok, msg):
    global n
    n += 1
    if not ok:
        fails.append(msg)


def press(pg):
    pg.keyboard.press("Space"); pg.wait_for_timeout(120)


def main():
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for app, (playing, other, button) in APPS.items():
            pg = br.new_context(viewport={"width": 1280, "height": 800}).new_page()
            errors = []
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.goto((SITE / "studies" / app / "study.html").as_uri()); pg.wait_for_timeout(500)
            on = lambda: pg.evaluate(playing)
            check(not on(), f"{app}: silent on load")
            check(pg.locator(button).get_attribute("aria-keyshortcuts") == "Space" and pg.locator(button).get_attribute("title").endswith("(Space)"), f"{app}: the button names its key")
            y = pg.evaluate("scrollY")
            press(pg); check(on(), f"{app}: Space starts")
            if app != "modes-from-pentatonic-boxes":   # play all scrolls to the box it plays, by design
                check(pg.evaluate("scrollY") == y, f"{app}: Space does not scroll the page")
            press(pg); check(not on(), f"{app}: Space stops")
            pg.keyboard.down("Space"); pg.keyboard.down("Space"); pg.keyboard.down("Space"); pg.keyboard.up("Space"); pg.wait_for_timeout(120)
            check(on(), f"{app}: a held key is one press")
            press(pg); check(not on(), f"{app}: and the next press stops it")

            pg.click(other); was = pg.locator(other).get_attribute("aria-pressed") or pg.locator(other).text_content()
            press(pg); check(on(), f"{app}: Space plays after a click on another button")
            check((pg.locator(other).get_attribute("aria-pressed") or pg.locator(other).text_content()) == was, f"{app}: and does not press that button")
            press(pg); check(not on(), f"{app}: and stops")
            pg.click(button); pg.wait_for_timeout(120); check(on(), f"{app}: its button still plays")
            press(pg); check(not on(), f"{app}: Space stops what the button started, once")

            pg.click("#bpmRange", position={"x": 60, "y": 6})
            check(pg.evaluate("document.activeElement.id") == "bpmRange", f"{app}: the tempo slider has the keyboard")
            press(pg); check(on(), f"{app}: Space plays after the tempo slider"); press(pg); check(not on(), f"{app}: and stops")

            pg.click("#bpmVal"); press(pg); check(not on(), f"{app}: the tempo box keeps its Space")
            pad = pg.locator("#journalIn, #padIn, .pad textarea, textarea").first
            pad.click(); pg.keyboard.type("a b"); pg.wait_for_timeout(100)
            check(not on() and pad.input_value().endswith("a b"), f"{app}: a space typed in the notepad is a space")

            pg.evaluate(f"document.querySelector('{other}').previousElementSibling; document.querySelector('{other}').blur()")
            pg.keyboard.press("Tab"); pg.focus(other); was = pg.locator(other).text_content()
            press(pg); check(not on() and pg.locator(other).text_content() != was, f"{app}: a button reached with Tab keeps its own Space")

            pg.mouse.click(5, 5); pg.focus(other); was = pg.locator(other).text_content()   # as a screen reader does: no Tab, the mouse last used elsewhere
            press(pg); check(not on() and pg.locator(other).text_content() != was, f"{app}: a button focused without Tab keeps its own Space")
            pg.locator("label", has=pg.locator("#accChk")).click(position={"x": 30, "y": 8}); ticked = pg.is_checked("#accChk")
            press(pg); check(on() and pg.is_checked("#accChk") == ticked, f"{app}: Space plays after a click on a checkbox's label")
            press(pg); check(not on(), f"{app}: and stops")

            if app == "multetudes":
                sq = pg.locator("[data-fdstr]").first
                sq.click(); state = pg.locator("[data-fdstr]").first.evaluate("e => e.outerHTML")
                press(pg); check(on(), "multetudes: Space plays after a click on a string square")
                press(pg); check(not on() and pg.locator("[data-fdstr]").first.evaluate("e => e.outerHTML") == state, "multetudes: and leaves the square as it was")
                pg.click("#fjFocus"); pg.wait_for_timeout(300)
                check(pg.evaluate("!!document.querySelector('[inert]')"), "multetudes: the journal covers the bench")
                pg.evaluate("document.activeElement.blur()"); press(pg); check(not on(), "multetudes: under the Focus journal nothing plays")
            check(not errors, f"{app}: page errors {errors[:2]}")
            pg.close()

        link = __import__("multetudes_link").corpus()["etudes"]
        good = next(e["link"] for e in link if e["linkable"]); bad = next(e["link"] for e in link if not e["linkable"])
        for what, frag, plays in (("the player", good, True), ("a refused link", bad, False)):
            pg = br.new_context().new_page()
            pg.goto((SITE / "embed" / "multetudes" / "index.html").as_uri() + frag); pg.wait_for_timeout(600)
            press(pg); check(pg.evaluate(RUNNING) is plays, f"{what}: Space {'plays' if plays else 'does nothing'}")
            press(pg); check(not pg.evaluate(RUNNING), f"{what}: silent after the next press")
            pg.close()
        br.close()
    for f in fails:
        print("FAIL", f)
    print(f"space play: {n} assertions over {len(APPS)} apps and the player, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
