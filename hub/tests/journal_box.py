"""journal_box.py — your journal, first on the Slog, exercised in a real browser on site/ as it is served (2026-12-23).

  1. a first visit: the box says it is private, holds nothing, writes nothing
  2. words alone begin a journal, kept across a reload; emptied, it is gone again
  3. an étude added from the box opens the full journal, and comes back live beside the words
  4. the full journal and the box are one journal: what is typed in either is in the other
  5. an étude changed in the box is changed in the journal; its title and paragraph keep up while they are the app's words
  6. Save writes the page that opens offline; the chip says Saved until something changes; a save in the app counts too
  7. New, Clear and Open ask first while it is not saved, and each can be undone
  8. a draft it cannot read is left alone; a draft another tab changed is never written over
  9. at 390 px nothing is wider than the screen, in both looks; axe finds nothing

Prints its assertion count; exits 1 on any failure. --shots DIR keeps pictures. --root DIR serves another folder."""
import functools, http.server, json, sys, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parent.parent.parent
arg = lambda n: Path(sys.argv[sys.argv.index(n) + 1]) if n in sys.argv else None
SHOTS, ROOT = arg("--shots"), arg("--root") or REPO / "site"
fails, n = [], 0


def check(ok, msg):
    global n
    n += 1
    if not ok: fails.append(msg)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url, dirt = f"http://127.0.0.1:{srv.server_port}/blog/", []

    def page(ctx):
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: dirt.append(str(e)))
        pg.on("console", lambda m: m.type == "error" and dirt.append(m.text))
        pg.on("request", lambda r: r.url.startswith((url[:-5], "data:", "blob:", "about:", "file:")) or dirt.append("request " + r.url))
        pg.goto(url); pg.wait_for_selector(".mine .fj-ed")
        return pg

    raw = lambda q: q.evaluate("() => localStorage.getItem('multetudes.v1.focus')")
    draft = lambda q: (q.wait_for_timeout(600), json.loads(raw(q) or "null"))[1]
    chip = lambda q: q.inner_text(".mine .chip")
    said = lambda q: q.inner_text(".mine-say")
    words = lambda q: q.locator(".mine .fj-ed")
    full = lambda q: q.frame_locator(".mine-veil iframe")
    etude = lambda q: q.frame_locator(".mine-etude iframe")
    menu = lambda q, w: (q.click(".mine .chip"), q.click(f'.mine-menu [data-do="{w}"]'))
    shot = lambda q, name: SHOTS and (q.wait_for_timeout(300), q.screenshot(path=str(SHOTS / f"{name}.png"), full_page=True))

    def axe(q, tag):
        q.add_script_tag(path=str(REPO / "hub/tests/vendor/axe.min.js"))
        bad = q.evaluate("() => axe.run({ include: [['.mine']], exclude: [['.mine-etude iframe']] }, { runOnly: ['wcag2a', 'wcag2aa'] }).then(x => x.violations.map(v => v.id + ' ' + v.nodes.map(n => n.target).join(' ')))")
        check(not bad, f"{tag}: axe {bad}")

    def done(q): full(q).locator("#fjDone").click(); q.wait_for_selector(".mine-veil", state="detached"); q.wait_for_timeout(300)
    def download(q, act, to):
        with q.expect_download() as dl: act()
        p = Path(to) / dl.value.suggested_filename; dl.value.save_as(p); return p

    with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True); pg = page(ctx)
        # ---- 1
        check("Only you can see this" in pg.inner_text(".mine") and not pg.is_visible(".mine .chip") and not pg.is_visible(".mine-title"), "1. a first visit: private, and nothing to save")
        check(raw(pg) is None and pg.evaluate("() => localStorage.length") == 0, "1. looking writes nothing")
        check(pg.is_visible(".mine-why h3") and "This space is yours" in pg.inner_text(".mine-why"), "1. with nothing in it, it says what it is for")
        tools = pg.evaluate("() => [...document.querySelectorAll('.mine-tools a')].filter(a => a.checkVisibility()).map(a => a.getAttribute('href'))")
        have = sorted(f"/{x}/{y.name}/" for x in ("studies", "tools") for y in (ROOT / x).iterdir() if (y / "index.html").exists())
        check(sorted(tools) == have, f"1. and links every tool the site has, once: {tools} against {have}")
        order = pg.evaluate("() => { const y = s => document.querySelector(s).getBoundingClientRect().top; return y('.mine') < y('.posts-head') && y('.posts-head') < y('.post-item'); }")
        check(order, "1. it is first, above the posts"); axe(pg, "1"); shot(pg, "1-empty")
        # ---- 2
        words(pg).click(); pg.keyboard.type("Slow **today**."); j = draft(pg)
        check(j["etude"] == "" and [s["text"] for s in j["sections"]] == ["Slow **today**."], f"2. words alone begin a journal: {j}")
        check(chip(pg) == "Not saved ▾" and pg.evaluate("() => document.activeElement.classList.contains('fj-ed')"), "2. the chip says so, and the cursor stays")
        for how, touch in (("click", False), ("tap", True)):   # the first words bring the name in, and the press that ends them still lands
            c = b.new_context(viewport={"width": 390 if touch else 1280, "height": 844}, has_touch=touch, is_mobile=touch); m = page(c)
            words(m).click(); m.keyboard.type("First words."); m.wait_for_timeout(500); add = m.locator('.mine [data-do="add"]')
            if touch: add.tap()
            else: at = add.bounding_box(); m.mouse.move(at["x"] + 20, at["y"] + 10); m.mouse.down(); m.wait_for_timeout(400); m.mouse.up()
            m.wait_for_timeout(1000); check(m.locator(".mine-veil").count() == 1, f"2. a first {how} on Add an étude, straight from the first words, lands")
            c.close()
            c = b.new_context(viewport={"width": 1280, "height": 844}); m = page(c)
            words(m).click(); m.keyboard.type("First words."); m.mouse.click(5, 5) if touch else m.keyboard.press("Tab"); m.wait_for_timeout(300)
            check(m.is_visible(".mine-title"), "2. and leaving the words another way still brings the name in"); c.close()
        pg.reload(); pg.wait_for_selector(".mine .fj-ed")
        check("Slow today" in words(pg).inner_text() and pg.input_value(".mine-title").startswith("Practice, "), "2. a reload brings it back, with a name")
        pg.fill(".mine-title", pg.input_value(".mine-title") + ""); words(pg).click(); pg.keyboard.press("ControlOrMeta+a"); pg.keyboard.press("Delete"); draft(pg)
        check(raw(pg) is None and not pg.is_visible(".mine .chip"), "2. emptied, it is gone")
        # ---- 3
        words(pg).click(); pg.keyboard.type("My day."); pg.wait_for_timeout(500)
        pg.click('.mine [data-do="add"]'); f = full(pg); f.locator("#fjMorePop button").first.wait_for(timeout=15000)
        check(f.locator("#fj .fj-ed").first.inner_text().strip() == "My day." and f.locator("#fj .fj-sec").count() == 1, "3. the full journal opens on the same words, with the apps offered")
        check(pg.evaluate("() => document.querySelector('main').inert"), "3. the page behind is inert"); shot(pg, "3-add")
        f.locator("#fjMorePop button", has_text="Triadetudes").click(); pg.wait_for_timeout(2500); done(pg)
        check(not pg.evaluate("() => document.querySelector('main').inert"), "3. and comes back")
        etude(pg).locator("svg:visible").first.wait_for(timeout=15000); j = draft(pg)
        check(len(j["etudes"]) == 1 and "app: triadetudes" in j["etudes"][0]["etude"], "3. the étude is in the journal")
        check(pg.locator(".mine-etude iframe").bounding_box()["height"] > 150, "3. and live in the box")
        words(pg).click(); pg.keyboard.type("Beside the triads."); j = draft(pg)
        check(j["sections"][0]["text"] == "My day." and j["sections"][1]["text"] == "Beside the triads.", f"3. words go to the section shown: {[s['text'] for s in j['sections']]}")
        # ---- 4
        pg.click('.mine [data-do="full"]'); f = full(pg); f.locator("#fj .fj-ed").first.wait_for(timeout=15000)
        check("Beside the triads." in f.locator("#fj").inner_text(), "4. the full journal has the box's words")
        f.locator("#fj .fj-sec").last.locator(".fj-ed").last.click(); pg.keyboard.press("Control+End"); pg.keyboard.type(" And more."); done(pg)
        check("Beside the triads. And more." in words(pg).inner_text(), f"4. the box has the full journal's words: {words(pg).inner_text()!r}")
        # ---- 6 (a save in the app counts)
        pg.click('.mine [data-do="full"]'); f = full(pg); f.locator("#fjSave").click(); one = download(pg, lambda: f.locator("#fjHtml").click(), tmp); done(pg)
        check(chip(pg) == "Saved ▾", f"6. saved in the full journal, saved here: {chip(pg)}")
        menu(pg, "new"); pg.wait_for_timeout(200)
        check(raw(pg) is None and not pg.is_visible(".mine-sure"), "7. a saved journal makes way without asking")
        pg.click('.mine [data-do="undo"]'); check(draft(pg)["etudes"] and chip(pg) == "Saved ▾", "7. and Undo brings it back, still saved")
        pg.close()
        # ---- 5: Multetudes' own étude, begun in the app
        c2 = b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True); a = c2.new_page()
        a.goto(url.replace("/blog/", "/studies/multetudes/study.html")); a.click("#fjFocus"); a.click("#fjOpen"); a.wait_for_timeout(700); a.close()
        q = page(c2); etude(q).locator("#fieldSvg").wait_for(timeout=15000); q.wait_for_timeout(800); was = draft(q)
        check(not q.evaluate("() => document.querySelector('.mine-menu [data-do=clear]').hidden") and was["etude"] and chip(q) == "Not saved ▾", "5. a journal begun in an app is here")
        check(raw(q) == json.dumps(was, ensure_ascii=False, separators=(",", ":")), "5. looking at it changes nothing")
        bpm = etude(q).locator("#fdBpm") if etude(q).locator("#fdBpm").count() else etude(q).locator("input[type=number]:visible").first
        bpm.fill("84"); bpm.press("Tab"); q.wait_for_timeout(900); j = draft(q)
        check("bpm: 84" in j["etude"] and "84 beats" in j["prose"] and j["sections"][0]["text"] == j["prose"], f"5. a change in the box is a change in the journal, and its paragraph keeps up: {j['prose'][-80:]!r}")
        i = was["etude"].splitlines(); k = j["etude"].splitlines()
        check([x for x in k if x not in i] == ["bpm: 84"], f"5. and nothing else moved: {[x for x in k if x not in i]}")
        etude(q).locator("button:visible", has_text="▶").first.click(); q.wait_for_timeout(1200); etude(q).locator("button:visible", has_text="⏹").first.click()
        # the full journal borrows Multetudes' bench: the chart that app keeps for itself is not the journal's to change
        chart = '{"v":1,"chart":{"source":"custom","custom":"Dm7 G7","key":"C","scale":"major"},"bpm":101,"base":"null","kind":"opens","file":"","at":null,"since":1}'
        q.evaluate("v => localStorage.setItem('multetudes.v1.chart', v)", chart); q.click('.mine [data-do="full"]'); f = full(q); f.locator("#fj #fieldSvg").wait_for(timeout=15000); q.wait_for_timeout(900)
        f.locator("#hcKey").evaluate("e => { e.value = 'D'; e.dispatchEvent(new Event('change', { bubbles: true })); }"); q.wait_for_timeout(600); done(q)
        check(q.evaluate("() => localStorage.getItem('multetudes.v1.chart')") == chart, "5. the full journal leaves the chart Multetudes keeps alone")
        check("key: D" in draft(q)["etude"], "5. while the étude it changed is the journal's"); etude(q).locator("#fieldSvg").wait_for(timeout=15000)
        words(q).click(); q.keyboard.type("Mine"); axe(q, "5"); shot(q, "5-etude")
        # ---- 6
        menu_shot = q.click(".mine .chip"); shot(q, "6-menu"); axe(q, "6. the menu")
        two = download(q, lambda: q.click('.mine-menu [data-do="save"]'), tmp); q.wait_for_timeout(200)
        check(chip(q) == "Saved ▾" and two.name in said(q), f"6. Save: {chip(q)} {said(q)!r}")
        c3 = b.new_context(offline=True); o = c3.new_page(); o.on("pageerror", lambda e: dirt.append(str(e))); o.goto(two.as_uri()); o.wait_for_timeout(1200)
        check(o.is_visible("#fj") and "Mine" in o.inner_text("#fj") and "84" in o.locator("#fj .fj-ed").first.inner_text(), "6. the file opens offline on the journal"); c3.close()
        words(q).click(); q.keyboard.type(" too"); check(chip(q) == "Not saved ▾", "6. and a change is not saved")
        # ---- 7
        before = draft(q); menu(q, "new")
        check(q.is_visible(".mine-sure") and draft(q) == before, "7. New asks first"); axe(q, "7"); shot(q, "7-sure")
        q.keyboard.press("Escape"); check(not q.is_visible(".mine-sure") and draft(q) == before, "7. Escape leaves it")
        menu(q, "clear"); q.click('.mine-sure [data-sure="go"]'); j = draft(q)
        check(j["etude"] == before["etude"] and all(not s["text"] for s in j["sections"][1:]), "7. Clear takes the words and keeps the étude")
        q.click('.mine [data-do="undo"]'); check(draft(q) == before, "7. Undo")
        menu(q, "new"); three = download(q, lambda: q.click('.mine-sure [data-sure="save"]'), tmp); q.wait_for_timeout(300)
        check(raw(q) is None and three.exists(), "7. Save it first, then the new one")
        q.set_input_files(".mine input[type=file]", str(one)); q.wait_for_timeout(400); j = draft(q)
        check(j and j["etudes"] and chip(q) == "Saved ▾", "7. a saved page opens here again")
        words(q).click(); q.keyboard.type("x"); q.wait_for_timeout(500); keep = raw(q); q.set_input_files(".mine input[type=file]", str(two)); q.wait_for_timeout(400)
        check(q.is_visible(".mine-sure") and raw(q) == keep, "7. Open asks first"); q.click('.mine-sure [data-sure="go"]'); check("Mine" in json.dumps(draft(q)), "7. and opens")
        bad = Path(tmp) / "bad.html"; bad.write_text("<p>no</p>"); keep = raw(q); q.set_input_files(".mine input[type=file]", str(bad)); q.wait_for_timeout(300)
        check("holds no journal" in said(q) and raw(q) == keep, f"7. a page with no journal is refused in words: {said(q)!r}")
        # ---- 8
        t = page(c2); words(t).click(); t.keyboard.type("Tab two. "); t.wait_for_timeout(600)
        check("Tab two." in words(q).inner_text(), "8. another tab's words arrive")
        q.evaluate("() => { const k = 'multetudes.v1.focus', v = JSON.parse(localStorage.getItem(k)); v.title = 'Elsewhere'; localStorage.setItem(k, JSON.stringify(v)); }"); keep = raw(q)
        words(q).click(); q.keyboard.type("clash"); q.wait_for_timeout(600)
        check(raw(q) == keep and "Another tab" in said(q), f"8. never written over: {said(q)!r}"); t.close()
        for junk in ("{oops", '{"focus": 99}'):
            q.evaluate("v => localStorage.setItem('multetudes.v1.focus', v)", junk); q.reload(); q.wait_for_timeout(500)
            check(raw(q) == junk and "left as it is" in said(q) and words(q).count() == 0, f"8. an unreadable draft is left alone: {said(q)!r}")
        q.close()
        # ---- 10: a chord chart nobody has started is not an étude to show
        for way in ("app", "box"):
            c = b.new_context(viewport={"width": 1280, "height": 900}); m = c.new_page()
            if way == "app":
                m.goto(url.replace("/blog/", "/studies/substitute-teacher/study.html")); m.wait_for_function("() => document.getElementById('focusBtn')"); m.evaluate("() => document.getElementById('focusBtn').click()")
                m.frame_locator('iframe[title="Focus journal"]').locator("#fjOpen").click(); m.wait_for_function("() => localStorage.getItem('multetudes.v1.focus')"); m.close(); m = page(c)
            else:
                m = page(c); m.click('.mine [data-do="add"]'); f = full(m); f.locator("#fjMorePop button", has_text="Substitute Teacher").click(); m.wait_for_timeout(2500); done(m)
                check("still empty" in said(m), f"10-{way}. and says why it is not shown: {said(m)!r}")
            m.wait_for_timeout(600); keep = raw(m)
            check(keep and "substitute-teacher" in keep, f"10-{way}. the journal holds the blank chart")
            check(m.is_visible(".mine-why") and m.is_visible(".mine-tools") and m.locator(".mine-etude iframe").count() == 0 and not m.is_visible(".mine .chip"), f"10-{way}. no starter neck: the box says what it is for")
            words(m).click(); m.keyboard.type("My own words."); j = draft(m)
            check([x["text"] for x in j["sections"]] == ["My own words."] and not j["etude"] and not j["etudes"], f"10-{way}. the first words begin a journal of their own")
            m.mouse.click(5, 5); m.wait_for_timeout(300); check(not m.is_visible(".mine-why") and not m.is_visible(".mine-tools") and m.is_visible(".mine-title"), f"10-{way}. and the purpose makes way for them"); c.close()
            started = json.loads(keep); (started["sections"][-1]).__setitem__("text", "Words about it.")
            c = b.new_context(viewport={"width": 1280, "height": 900}); c.add_init_script(f"localStorage.setItem('multetudes.v1.focus', {json.dumps(json.dumps(started))});"); m = page(c); m.wait_for_timeout(500)
            check("Words about it." in words(m).inner_text() and m.locator(".mine-etude iframe").count() == 0, f"10-{way}. words written about a blank chart are kept and shown"); c.close()
            placed = json.loads(keep); body = "app: substitute-teacher\nv: 1\nteacher: {v: 1, chords: [{root: F, character: maj}, {root: C, character: maj}]}"
            if way == "app": placed["etude"] = body
            else: placed["etudes"][0]["etude"] = body
            c = b.new_context(viewport={"width": 1280, "height": 900}); c.add_init_script(f"localStorage.setItem('multetudes.v1.focus', {json.dumps(json.dumps(placed))});"); m = page(c); m.wait_for_timeout(500)
            check(m.locator(".mine-etude iframe").count() == 1 and not m.is_visible(".mine-why"), f"10-{way}. a chart with chords in it is shown"); c.close()
        # ---- 9
        for look in ("dark", "light"):
            for have in (None, json.dumps(before)):
                m = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
                m.add_init_script(f"localStorage.setItem('atetudes-theme', '{look}');" + (f"localStorage.setItem('multetudes.v1.focus', {json.dumps(have)});" if have else ""))
                r = page(m); r.wait_for_timeout(3500 if have else 300); tag = f"9-{look}-{'journal' if have else 'empty'}"
                check(r.evaluate("() => document.documentElement.scrollWidth") <= 390, f"{tag}: wider than the phone"); axe(r, tag); shot(r, tag)
                if have: r.click(".mine .chip"); x = r.locator(".mine-menu").bounding_box(); check(x["x"] >= 0 and x["x"] + x["width"] <= 390, f"{tag}: the menu leaves the screen: {x}")
                m.close()
        b.close()
    check(not dirt, f"console, page errors or requests: {dirt[:5]}")
    for f in fails: print("FAIL", f)
    print(f"{n} assertions, {len(fails)} failed")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
