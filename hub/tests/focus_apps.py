#!/usr/bin/env python3
"""focus_apps.py — ÉTUDES FROM EVERY APP IN ONE FOCUS JOURNAL, in a real browser over the built site (261217).

Every app's page is served from site/ as atetudes.com serves it. Proved here, in both themes:
  1. each app with a journal button opens the journal over itself with what is on screen, its cards and its notes
  2. the journal holds études of every app at once, live, each with its own settings; two of one app do not mix
  3. one thing sounds at a time, frames and bench alike
  4. "Add another étude", at the end of the page, brings in any app with its settings open, and the cards can be chosen
  5. a saved page opened from disk, offline, plays every app, with the settings it was saved with
  6. étude after étude is set apart by its numeral and its paper, not by a line; zero console errors throughout

    python3 hub/tests/focus_apps.py [--shots DIR]
"""
import json
import re
import sys
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parents[2]
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None
APPS = ["multetudes", "modes-from-pentatonic-boxes", "triadetudes", "tetradetudes", "tetrad-voice-leading", "metronome"]
BUTTON = ["modes-from-pentatonic-boxes", "triadetudes", "tetradetudes", "metronome", "substitute-teacher"]
done, failed = 0, []


def check(ok, what):
    global done
    done += 1
    if not ok:
        failed.append(what)
        print("FAIL", what)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def run(p, theme, base):
    tag = f"{theme}:"
    b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
    errs = []

    def page(url, offline=False, size=(1280, 900)):
        c = b.new_context(viewport={"width": size[0], "height": size[1]}, accept_downloads=True, offline=offline)
        c.add_init_script(f"try{{if(!localStorage.getItem('atetudes-theme'))localStorage.setItem('atetudes-theme','{theme}')}}catch(e){{}}")
        g = c.new_page()
        g.on("pageerror", lambda e: errs.append(str(e)))
        g.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        g.goto(url)
        g.wait_for_timeout(400)
        return g

    def shot(g, name):
        if SHOTS:
            SHOTS.mkdir(parents=True, exist_ok=True)
            g.screenshot(path=str(SHOTS / f"{name}-{theme}.png"))

    def journal(where):
        return json.loads(where.evaluate("() => localStorage.getItem('multetudes.v1.focus')"))

    def guest(where, n):
        """the n-th framed étude, brought into view and ready"""
        h = where.locator("#fj iframe.fj-guest").nth(n)
        h.evaluate("e => e.closest('.fj-sec').scrollIntoView()")
        f = h.element_handle().content_frame()
        f.wait_for_selector(".fg-on", state="attached", timeout=15000)
        where.wait_for_timeout(300)
        return f

    # ---- 1 · from each app's own button
    for app in BUTTON:
        g = page(f"{base}/studies/{app}/study.html")
        if app == "modes-from-pentatonic-boxes":
            g.locator("#keySeg button", has_text=re.compile("^G$")).click()
            g.locator("#boxes .boxrow").first.locator('[data-act="melt"]').click()
        g.fill("#journalIn", f"a word about {app}")
        g.click("#saveEntry")
        row = g.evaluate("() => [...document.querySelector('#focusBtn').parentElement.querySelectorAll('button')].map(b => b.textContent)")
        check(row[-2:] == ["Palette", "Focus journal"] and g.locator("header #focusBtn").count() == 0, f"{tag} {app}: Focus journal ends the Notepad's row: {row}")
        g.click("#focusBtn")
        j = g.frame_locator("iframe[title='Focus journal']")
        j.locator("#fjOpen").wait_for(state="visible", timeout=15000)
        shot(g, f"1-{app}-picker")
        check("a word about" not in j.locator("#fjChoices").inner_text() and j.locator("#fjNoteList label").count() == 1, f"{tag} {app}: the picker offers its cards and its one note")
        j.locator("#fjOpen").click()
        w = next(f for f in g.frames if "focus=1" in f.url)
        f = guest(w, 0)
        s = journal(w)
        check(s["app"] == app and f"app: {app}" in s["etude"] and s["prose"] == s["sections"][0]["text"] and len(s["prose"]) > 60, f"{tag} {app}: the journal is this app's, with its paragraph: {s['prose']!r}")
        check(s["etudes"] and s["sections"][2]["text"] == f"a word about {app}", f"{tag} {app}: its note came with its étude")
        check(f.locator("#focusBtn").is_hidden() and f.evaluate("() => document.body.getBoundingClientRect().height") > 60, f"{tag} {app}: the frame shows its card only")
        w.evaluate("document.getElementById('fjPage').scrollTop = 0")
        g.wait_for_timeout(250)
        shot(g, f"1-{app}-journal")
        if app == "modes-from-pentatonic-boxes":
            check("key: G" in s["etude"] and "boxes: {" in s["etude"], f"{tag} the box flipped on its own is kept: {s['etude']!r}")
        j.locator("#fjDone").click()
        g.wait_for_timeout(150)
        check(g.locator("iframe[title='Focus journal']").count() == 0 and g.evaluate("document.activeElement.id") == "focusBtn", f"{tag} {app}: Done gives the app back")
        g.context.close()

    # from another app too, a started journal is saved before a new one takes its place (Daniel, 261217)
    h = page(f"{base}/studies/triadetudes/study.html")
    for go in (0, 1):
        h.click("#focusBtn")
        j = h.frame_locator("iframe[title='Focus journal']")
        j.locator("#fjOpen").click(timeout=15000)
        if not go:
            j.locator("#fjTitle").fill("Mine")
            h.wait_for_timeout(700)
            j.locator("#fjDone").click()
            h.wait_for_timeout(300)
    check("Mine" in j.locator("#fjWarn").inner_text(), f"{tag} from Triadetudes: it warns before replacing")
    with h.expect_download(timeout=60000) as dl:
        j.locator("#fjKeepOld").click()
    kept = Path(tempfile.mkdtemp()) / "kept.html"
    dl.value.save_as(kept)
    h.wait_for_timeout(500)
    check("downloads" in j.locator("#fjSay").inner_text() and j.locator("#fjTitle").input_value() != "Mine", f"{tag} …saves it, and starts the new one")
    r = page(kept.as_uri(), offline=True)
    check(r.input_value("#fjTitle") == "Mine" and guest(r, 0).evaluate("st.key") == "C", f"{tag} …and the saved one opens offline")
    r.context.close()
    h.context.close()
    # ---- 2-4 · one journal, every app
    g = page(f"{base}/studies/multetudes/study.html")
    g.click("#fjFocus")
    g.click("#fjOpen")
    for n, app in enumerate(APPS + ["modes-from-pentatonic-boxes"]):
        g.click("#fjMore")
        g.locator("#fjMorePop button").nth(APPS.index(app)).click()
        f = guest(g, n)
        bar = g.locator("#fj .fj-gbar").nth(n)
        check(bar.locator("button").inner_text() == "Show the cards only", f"{tag} {app} opens with all its settings")
        if n == 1:
            shot(g, "2-all-settings")
            f.locator("#keySeg button", has_text=re.compile("^D$")).click()
        if n == 6:
            f.locator("#keySeg button", has_text=re.compile("^E$")).click()
        if app == "triadetudes":
            f.select_option("#keySel", "F")
        g.wait_for_timeout(350)
        bar.locator("button").click()
        g.wait_for_timeout(250)
        bar.locator("xpath=..").evaluate("e => e.closest('.fj-sec').scrollIntoView()")
        g.wait_for_timeout(250)
        shot(g, f"3-{n}-{app}")
        wide = f.evaluate("() => [document.documentElement.scrollWidth, innerWidth]")
        check(wide[0] <= wide[1] + 1, f"{tag} {app}: its card fits the page: {wide}")
    g.wait_for_timeout(500)
    s = journal(g)
    body = [e["etude"] for e in s["etudes"]]
    check([re.search(r"^app: (.*)$", x, re.M).group(1) for x in body] == APPS + ["modes-from-pentatonic-boxes"], f"{tag} one journal holds every app")
    check("key: D" in body[1] and "key: E" in body[6] and "key: F" in body[2], f"{tag} each keeps its own settings")
    titles = [x["title"] for x in s["sections"]]
    check("D Ionian" in titles[4] and titles[5].startswith("F major"), f"{tag} a section is named for its étude: {titles}")
    two = g.locator("#fj .fj-gbar").nth(1)
    two.evaluate("e => e.scrollIntoView()")
    two.locator("button", has_text="Box 3").click()
    g.wait_for_timeout(400)
    f = guest(g, 1)
    check(f.locator(".boxrow:visible").count() == 2, f"{tag} a second box is shown when asked")
    # what sounds
    guest(g, 1).locator("#boxes .boxrow.fg-on [data-act='drone']").first.click()
    g.wait_for_timeout(200)
    check(f.evaluate("droneSrc") is not None, f"{tag} the box's drone sounds")
    t = guest(g, 2)
    t.locator("#timeline .mini button[data-role=play]").click()
    g.wait_for_timeout(500)
    check(t.evaluate("playing()") and f.evaluate("droneSrc") is None, f"{tag} Triadetudes playing stops the drone")
    g.locator("#fj .fj-el .board button", has_text="▶").first.click()
    g.wait_for_timeout(500)
    check(not t.evaluate("playing()") and g.inner_text("#metroBtn") == "Stop", f"{tag} the bench playing stops Triadetudes")
    m = guest(g, 0)
    m.locator(".board button", has_text="▶").first.click()
    g.wait_for_timeout(500)
    check(g.inner_text("#metroBtn") == "Start" and m.evaluate("document.getElementById('metroBtn').textContent") == "Stop", f"{tag} a framed Multetudes stops the bench")
    m.locator(".board button", has_text="⏹").first.click()
    # 6 · apart without a line
    look = g.evaluate("""() => [...document.querySelectorAll('#fj .fj-sec')].map(n => [n.dataset.opens, getComputedStyle(n).backgroundColor, n.querySelector('.fj-no').textContent, getComputedStyle(n).borderTopWidth])""")
    opens = [x for x in look if x[0] == "true"]
    check([x[2] for x in opens] == [str(i + 1) for i in range(8)] and all(a[1] != b_[1] for a, b_ in zip(opens, opens[1:])) and all(x[3] == "0px" for x in look), f"{tag} every étude opens on its numeral and a change of paper: {look}")
    g.locator("#fj .fj-sec").nth(3).evaluate("e => { const p = document.getElementById('fjPage'); p.scrollTop += e.getBoundingClientRect().top - 420; }")
    g.wait_for_timeout(300)
    shot(g, "4-apart")
    # moving a section loads its frame again, with its own settings
    g.locator("#fj .fj-sec").nth(4).locator("button", has_text="↓").click()
    g.wait_for_timeout(300)
    f = guest(g, 2)
    check(f.evaluate("state.key") == "D", f"{tag} a moved étude keeps its settings")
    g.locator("#fj .fj-sec").nth(5).locator("button", has_text="↑").click()
    g.wait_for_timeout(600)

    # every étude is introduced: its title, its description, and a link that opens it in its app
    for n, app in enumerate(APPS):
        guest(g, n)
        sec = g.locator("#fj .fj-sec", has=g.locator("iframe.fj-guest")).nth(n)
        a = sec.locator("a", has_text="Open in")
        check(len(sec.locator(".fj-ed").first.inner_text()) > 50 and a.count() == 1, f"{tag} {app}: described, with a link")
        with g.expect_popup() as pop:
            a.click()
        o = pop.value
        o.wait_for_timeout(700)
        want = {"modes-from-pentatonic-boxes": ("state.key", "D"), "triadetudes": ("st.key", "F"), "multetudes": ("document.getElementById('hcKey').value", "Bb")}.get(app, ("'ok'", "ok"))
        got = o.evaluate(want[0])
        check(f"/studies/{app}/study.html" in o.url and "#etude" not in o.url and got == want[1], f"{tag} {app}: the link opens that étude: {o.url[-60:]} {got}")
        o.close()
    sec = g.locator("#fj .fj-sec", has=g.locator("iframe.fj-guest")).nth(1)
    sec.locator(".fj-ed").first.click()
    g.keyboard.type("My own words. ")
    g.wait_for_timeout(500)
    check("My own words." in journal(g)["etudes"][1].get("words", "") and "yours now" in sec.inner_text(), f"{tag} a description can be rewritten")
    sec.locator("button", has_text="Write it again").click()
    g.wait_for_timeout(500)
    check("words" not in journal(g)["etudes"][1] and "My own words" not in sec.inner_text(), f"{tag} and written again from the étude")
    # ---- 5 · saved, and opened with no site at all
    with g.expect_download(timeout=60000) as dl:
        g.click("#fjSave")
        g.click("#fjHtml")
    out = Path(tempfile.mkdtemp()) / "journal.html"
    dl.value.save_as(out)
    check(1.5e6 < out.stat().st_size < 8e6, f"{tag} the saved page carries its apps: {out.stat().st_size / 1e6:.1f} MB")
    h = page(out.as_uri(), offline=True)
    check(h.locator("#fj").is_visible() and h.locator("#fj iframe.fj-guest").count() == 7, f"{tag} the saved page opens on the journal")
    for n, app in enumerate(APPS):
        f = guest(h, n)
        check(h.locator("#fj .fj-gbar").nth(n).locator("button").count() >= 2, f"{tag} offline, {app} is live")
    check(guest(h, 1).evaluate("state.key") == "D" and guest(h, 6).evaluate("state.key") == "E" and guest(h, 2).evaluate("st.key") == "F", f"{tag} offline, each with its settings")
    check(guest(h, 1).locator(".boxrow:visible").count() == 2, f"{tag} offline, with its cards")
    with h.expect_download(timeout=60000) as dl:
        h.click("#fjSave")
        h.click("#fjHtml")
    again = out.with_name("again.html")
    dl.value.save_as(again)
    check(abs(again.stat().st_size - out.stat().st_size) < 20000, f"{tag} saved again offline, it still carries them")
    h.context.close()
    g.context.close()
    # a downloaded copy has no journal to open, and says so
    h = page((REPO / "site/studies/metronome/study.html").as_uri(), offline=True)
    h.click("#focusBtn")
    check("atetudes.com" in h.evaluate("document.querySelector(\"#focusBtn\").parentElement.nextElementSibling.textContent"), f"{tag} a downloaded copy says where Focus opens")
    h.context.close()
    # a phone
    h = page(f"{base}/studies/modes-from-pentatonic-boxes/study.html", size=(390, 844))
    h.click("#focusBtn")
    j = h.frame_locator("iframe[title='Focus journal']")
    j.locator("#fjOpen").click(timeout=15000)
    w = next(f for f in h.frames if "focus=1" in f.url)
    f = guest(w, 0)
    check(w.evaluate("document.documentElement.scrollWidth") <= 390 and f.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{tag} nothing is wider than a phone")
    shot(h, "6-phone")
    h.context.close()
    check(not errs, f"{tag} console errors: {errs[:6]}")
    b.close()


def main():
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(REPO / "site")))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        for theme in ("stage", "light"):
            run(p, theme, f"http://127.0.0.1:{srv.server_port}")
    srv.shutdown()
    print(f"{done} assertions, {len(failed)} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
