"""focus_journal.py — the focus journal, exercised in a real browser on the built Multetudes (261217).

  1. Focus asks, and opens a page: the paragraph is the engine's for the étude on the bench, the chosen cards are the
     bench's own (moved, not copied), and they play
  2. writing: formatted as typed, the text stays Markdown, undo and redo, lists, paste as text
  3. Add, move, remove and undo a section; the étude's paragraph follows the étude until the player changes it
  4. Done gives every card back where it stood; Continue brings the journal and its étude back after a reload
  5. the saved page opens offline from a file on its journal, plays, and saves again with one journal in it
  6. the note is the words and the étude block, read back by the engine's reader
  7. typed changes travel in both files (they are the player's own files) — and nothing is ever requested
  8. at 390 px nothing is wider than the screen
  9. several études and the notepad: every saved note comes with its étude, each with its own neck; playing one brings it
     up and changes only it; the saved page holds them all, offline, and files them back into an empty notepad

Prints its assertion count; exits 1 on any failure. --shots DIR keeps pictures."""
import json, re, subprocess, sys, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parent.parent.parent
MAC = sys.platform == "darwin"   # Home and End move the page there, not the cursor
TO_START, TO_END, ALL_END = ("Shift+Meta+ArrowLeft", "Meta+ArrowRight", "Meta+ArrowDown") if MAC else ("Shift+Home", "End", "Control+End")
URL = (REPO / "hub" / "build" / "multetudes.html").as_uri()
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None
fails, n = [], 0


def check(ok, msg):
    global n
    n += 1
    if not ok: fails.append(msg)


def engine(js, data):
    return json.loads(subprocess.run(["node", "--input-type=module", "-e", js], cwd=REPO, input=json.dumps(data), capture_output=True, text=True, check=True).stdout)


THEME = ""


def page_of(b, url, dirt, w=1280, h=900):
    pg = b.new_page(viewport={"width": w, "height": h}, accept_downloads=True) if hasattr(b, "contexts") else b.new_page()   # a context: a second tab
    pg.on("pageerror", lambda e: dirt.append(str(e)))
    pg.on("console", lambda m: m.type in ("error", "warning") and dirt.append(m.text))
    pg.route("https://atetudes.com/embed/multetudes/*", lambda r: r.fulfill(path=str(REPO / "hub/build/player.html"), content_type="text/html"))   # the note measures its player
    pg.on("request", lambda r: r.url.startswith(("file:", "data:", "blob:", "https://atetudes.com/embed/multetudes/")) or dirt.append("request " + r.url))
    pg.goto(url + THEME); pg.wait_for_timeout(500)
    return pg


def journal(pg): return pg.evaluate("() => JSON.parse(localStorage.getItem('multetudes.v1.focus'))")
def shot(pg, name): SHOTS and pg.screenshot(path=str(SHOTS / f"{name}{'-light' if THEME else ''}.png"))


def save(pg, which, to, menu=True):
    if menu: pg.click("#fjSave")
    with pg.expect_download() as dl: pg.click(which)
    p = Path(to) / dl.value.suggested_filename
    dl.value.save_as(p)
    return p


def axe(pg, root, tag):
    """WCAG 2 A and AA on the journal's own parts (the cards' are the door gate's)"""
    pg.add_script_tag(path=str(REPO / "hub/tests/vendor/axe.min.js"))
    bad = pg.evaluate("""r => axe.run({ include: [[r]], exclude: [['.fj-el .board'], ['.fj-el .card']] }, { runOnly: ['wcag2a', 'wcag2aa'] })
      .then(x => x.violations.map(v => v.id + ' ' + v.nodes.map(n => n.target).join(' ')))""", root)
    check(not bad, f"{tag}: axe {bad}")


def plays(pg, tag):
    was = pg.inner_text("#fdMode")
    pg.locator("#fj .fj-el .board button", has_text="▶").first.click(); pg.wait_for_timeout(2700)
    now = pg.inner_text("#fdMode")
    check(was != now and pg.inner_text("#stMode") == now, f"{tag}: the cards do not play together ({was!r} → {now!r}, staff {pg.inner_text('#stMode')!r})")
    pg.locator("#fj .fj-el .board button", has_text="⏹").first.click()


def main():
    """the whole of it twice: After Hours, as the app opens, and the light look (?theme=light)"""
    global THEME
    for THEME in ("", "?theme=light"):
        before = len(fails)
        run()
        fails[before:] = [f"[{THEME or 'stage'}] {f}" for f in fails[before:]]
    for f in fails: print("FAIL", f)
    print(f"{n} assertions, {len(fails)} failed")
    return 1 if fails else 0


def run():
    dirt = []
    with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
        b = p.chromium.launch()
        pg = page_of(b, URL, dirt)
        order = "() => [...document.querySelectorAll('#boards > .board, #cards .card')].map(e => e.querySelector('[id]').id)"
        before = pg.evaluate(order)
        # ---- 1
        pg.click("#fjFocus")
        check(pg.is_visible("#fjPick") and not pg.is_visible("#fjLast"), "1. Focus asks, with nothing to continue the first time")
        check(pg.locator("#fjChoices input").count() == 5 and pg.locator("#fjChoices input:checked").count() == 2, "1. five elements, two chosen")
        axe(pg, "#fjPick", "1. the picker"); shot(pg, "1-picker"); pg.click("#fjOpen"); pg.wait_for_timeout(300)
        j = journal(pg)
        want = engine("""import { prose } from './engine/etude-prose.mjs'; import { readEtudeBlock } from './engine/etude-block.mjs'; import { readFileSync } from 'node:fs';
          process.stdout.write(JSON.stringify(prose(readEtudeBlock(JSON.parse(readFileSync(0, 'utf8'))).snapshot)));""", j["etude"])
        eds = pg.locator("#fj .fj-ed")
        check(eds.nth(0).inner_text().strip() == want and want.startswith("This étude "), f"1. the paragraph is not the engine's: {eds.nth(0).inner_text()!r}")
        check([s["element"] and s["element"]["type"] for s in j["sections"]] == [None, "neck", "staff"], "1. a section per element")
        check(pg.locator("#fieldSvg").count() == 1 and pg.locator("#fj #fieldSvg").is_visible() and pg.locator("#fj #stSvg").is_visible(), "1. the cards are the bench's own, moved")
        check(pg.evaluate("() => document.querySelector('.wrap').inert"), "1. the bench behind is inert")
        shot(pg, "2-journal"); plays(pg, "1")
        # ---- 2
        eds.nth(1).click(); pg.keyboard.type("Start **slow** and *even*.")
        check(journal_text(pg, 1) == "Start **slow** and *even*.", f"2. typed text: {journal_text(pg, 1)!r}")
        check(pg.locator("#fj .fj-tk[data-k=strong]").inner_text() == "slow", f"2. bold shows without its symbols: {pg.locator('#fj .fj-tk[data-k=strong]').inner_text()!r}")
        pg.keyboard.press("Enter"); pg.keyboard.type("## Plan"); pg.keyboard.press("Enter"); pg.keyboard.type("- one"); pg.keyboard.press("Enter"); pg.keyboard.type("two")
        dots = eds.nth(1).evaluate("e => [...e.querySelectorAll('[data-k=ul]')].map(n => [getComputedStyle(n, '::before').content !== 'none', !n.querySelector('.fj-mk').hidden])")
        check(dots == [[True, False], [False, True]], f"2. a list line shows its bullet or its dash, never both: {dots}")
        pg.keyboard.press("Enter"); pg.keyboard.press("Enter"); pg.keyboard.type("Last <b>x</b>")
        want2 = "Start **slow** and *even*.\n\n## Plan\n\n- one\n- two\nLast <b>x</b>"
        check(journal_text(pg, 1) == want2, f"2. {journal_text(pg, 1)!r}")
        check(pg.locator("#fj .fj-ed b").count() == 0, "2. typed HTML became markup")
        check(eds.nth(1).evaluate("e => [...e.childNodes].map(n => n.textContent).join('\\n')") == want2, "2. the page and the text hold different characters")
        pg.keyboard.press("ControlOrMeta+z"); undone = journal_text(pg, 1); pg.keyboard.press("ControlOrMeta+Shift+z")
        check(undone != want2 and journal_text(pg, 1) == want2, "2. undo and redo")
        pg.keyboard.press(TO_START); pg.locator("#fjTools button", has_text="B").click()
        check(journal_text(pg, 1).endswith("\n**Last <b>x</b>**"), f"2. the B button: {journal_text(pg, 1)!r}")
        pg.keyboard.press(TO_END); pg.keyboard.press("Enter"); pg.keyboard.type("ab"); pg.keyboard.press("ArrowLeft"); pg.keyboard.type("X"); pg.keyboard.press("Backspace"); pg.keyboard.press("Delete")
        check(journal_text(pg, 1).endswith("**\n\na"), f"2. arrows, Backspace and Delete: {journal_text(pg, 1)!r}")
        shot(pg, "3-writing")
        # the journal changes the page's one theme from its own Appearance, and reads right in both
        paper = lambda: pg.evaluate("() => getComputedStyle(document.getElementById('fj')).backgroundColor")
        was, now = ("light", "stage") if THEME else ("stage", "light")
        one = paper(); pg.click("#fjLook"); check(pg.input_value("#fjTheme") == was, "2. Colours says the theme the page is in")
        pg.select_option("#fjTheme", now); two = paper(); axe(pg, "#fj", "2. the other theme")
        check({one, two} == {"rgb(11, 11, 14)", "rgb(251, 250, 247)"}, f"2. Colours changes the paper: {one} → {two}")
        boxed = "() => [...document.querySelectorAll('#fj .fj-h, #fj .fj-name')].filter(e => getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)').length"
        check(pg.evaluate(boxed) == 0, "2. a title sits on the page, not in a field box")
        pg.select_option("#fjTheme", was); check(pg.evaluate(boxed) == 0, "2. …in both themes"); pg.click("#fjLook"); check(paper() == one, "2. and back")
        # ---- 3
        pg.locator("#fj .fj-ed").nth(1).click(); pg.evaluate("() => { const p = document.querySelector('#fjPage'); p.scrollTop = 60; }"); pg.wait_for_timeout(100); pg.evaluate("() => { document.querySelector('#fjPage').scrollTop = 0; }"); pg.wait_for_timeout(150)
        check(pg.get_attribute("#fjList [aria-current=true]", "data-sec") == "s2", "3. the section being written stays the current one when the page scrolls under it")
        pg.evaluate("() => { const p = document.querySelector('#fjPage'); p.scrollTop = p.scrollHeight; }"); pg.wait_for_timeout(150)
        check(pg.get_attribute("#fjList [aria-current=true]", "data-sec") == "s3", "3. …until it has gone")
        pg.locator("#fj .fj-ed").nth(1).click(); pg.evaluate("() => { document.querySelector('#fjPage').scrollTop = 0; }"); pg.wait_for_timeout(150)
        pg.click("#fjAdd"); items = pg.locator("#fjAddPop button b").all_inner_texts()
        check(items[:4] == ["Writing", "On the keys", "The chart line", "Metronome"] and len(items) == 12 and items[-2:] == ["Substitute Teacher", "RiffRaft Too"], f"3. Add offers what is not here (every app's études; Substitute Teacher joined 2026-12-19, RiffRaft Too last, 2026-12-26): {items}")
        axe(pg, "#fj", "3. the page, written, with Add open"); shot(pg, "4-add"); pg.locator("#fjAddPop button", has_text="On the keys").click(); pg.wait_for_timeout(200)
        check(pg.locator("#fj #kySvg").is_visible() and [s["title"] for s in state(pg)] == [state(pg)[0]["title"], "On the neck", "On the keys", "End to end"], f"3. added after the section being written: {state(pg)}")
        pg.locator("#fj .fj-sec").nth(2).get_by_label("Move this section down").click()
        check([s["title"] for s in state(pg)][2:] == ["End to end", "On the keys"], "3. moved down")
        pg.locator("#fj .fj-sec").nth(1).get_by_label("Remove this section").click()
        check(pg.locator("#fj #fieldSvg").count() == 0 and pg.locator("#fieldSvg").count() == 1, "3. a removed card goes back to the bench")
        pg.click("#fjUndo"); pg.wait_for_timeout(100)
        check(pg.locator("#fj #fieldSvg").count() == 1 and journal_text(pg, 1).startswith("Start **slow**"), "3. undo brings the card and the words back")
        pg.fill("#fj #fdBpm" if pg.locator("#fj #fdBpm").count() else "#fj .board input[type=number]", "96"); pg.keyboard.press("Tab"); pg.wait_for_timeout(400)
        check("set at 96 beats" in eds.nth(0).inner_text(), f"3. the paragraph follows the étude: {eds.nth(0).inner_text()[-90:]!r}")
        eds.nth(0).click(); pg.keyboard.press(ALL_END); pg.keyboard.type(" Mine.")
        check(pg.get_by_text("Write it again").is_visible() and state(pg)[0]["text"].endswith("Mine."), "3. an edited paragraph is the player's, and can be written again")
        pg.fill("#fjTitle", "B♭: week 1")
        # ---- 5, 6
        html = save(pg, "#fjHtml", tmp); md = save(pg, "#fjMd", tmp)
        check(html.name == "Bb week 1.html" and md.name == "Bb week 1.md", f"5. file names: {html.name} {md.name}")
        saved = journal_after(pg)
        back = engine("""import { findEtudeBlock, readEtudeBlock } from './engine/etude-block.mjs'; import { readFileSync } from 'node:fs';
          process.stdout.write(JSON.stringify(readEtudeBlock(findEtudeBlock(JSON.parse(readFileSync(0, 'utf8')).replace(/^> ?/gm, '')))));""", md.read_text())
        check(back["snapshot"]["bpm"] == 96 and not back["flagged"] and "Mine." in md.read_text() and "## Plan" in md.read_text(), "6. the note holds the words and the étude")
        # ---- 4
        pg.click("#fjDone"); pg.wait_for_timeout(200)
        check(not pg.is_visible("#fj") and pg.evaluate(order) == before, "4. every card is back where it stood")
        check(not pg.evaluate("() => document.querySelector('.wrap').inert || document.getElementById('fdRail').classList.contains('fd-shut')"), "4. the bench is live, its rail as it was")
        pg.reload(); pg.wait_for_timeout(500); pg.click("#fjFocus")
        check(pg.is_visible("#fjLast") and "week 1" in pg.inner_text("#fjLastNote"), "4. the draft is offered")
        pg.click("#fjContinue"); pg.wait_for_timeout(400)
        check(state(pg) == saved["sections"] and "96" in pg.locator("#fj .fj-ed").nth(0).inner_text() and journal(pg)["etude"] == saved["etude"], "4. Continue brings the words and the étude back")
        pg.close()
        # ---- 5
        f = page_of(b, html.as_uri(), dirt)
        check(f.is_visible("#fj") and f.title() == "B♭: week 1" and state_dom(f) == [s["text"] for s in saved["sections"]], "5. the saved page opens on its journal")
        check(f.evaluate("() => [...document.querySelectorAll('#fj [data-k=ul]')].every(n => getComputedStyle(n, '::before').content !== 'none')"), "5. bullets show when a saved page opens")
        plays(f, "5"); shot(f, "5-saved-page")
        f.locator("#fj .fj-ed").nth(2).click(); f.keyboard.type("Again </script> ok"); again = save(f, "#fjHtml", tmp + "/")
        g = page_of(b, again.as_uri(), dirt)
        src = again.read_text()
        check('data-theme="light">' not in src.split("<head>")[0], "5. the reader's theme is not written into the file")
        check(src.count('type="application/json" id="focusJournalData"') == 1 and abs(len(src) - len(html.read_text())) < 400, f"5. saved again: one journal, no growth ({len(src)} vs {len(html.read_text())})")
        check("Again </script> ok" in state_dom(g), "5. the second save holds the new words")
        g.close(); f.close()
        # ---- 7
        c = page_of(b, URL, dirt)
        c.click('#pgSrcSeg button[data-src="custom"]'); c.fill("#pgCustom", "Cm7 F7 Bbmaj7"); c.wait_for_timeout(200)
        c.click("#fjFocus"); c.click("#fjOpen"); c.wait_for_timeout(300)
        check("changes of your own" in c.locator("#fj .fj-ed").nth(0).inner_text() and "custom: Cm7 F7 Bbmaj7" in save(c, "#fjMd", tmp).read_text(), "7. typed changes are the player's own, in their own file")
        c.close()
        # ---- 9
        several(b, dirt, tmp)
        # ---- 8
        m = page_of(b, URL, dirt, 390, 844)
        m.click("#fjFocus"); shot(m, "6-phone-picker"); m.click("#fjOpen"); m.wait_for_timeout(400)
        wide = m.evaluate("() => [...document.querySelectorAll('#fj *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('svg') && !e.closest('#fj .board')).map(e => e.id || e.className)")
        check(not wide and m.evaluate("() => document.getElementById('fjPage').scrollWidth <= innerWidth"), f"8. wider than the phone: {wide}")
        shot(m, "7-phone"); m.evaluate("() => document.querySelectorAll('#fj .fj-sec')[1].scrollIntoView()"); m.wait_for_timeout(200); shot(m, "8-phone-neck")
        m.click("#fjSave"); r = m.locator("#fjSavePop").bounding_box(); check(r["x"] >= 0 and r["x"] + r["width"] <= 390, f"8. the Save menu leaves the screen: {r}")
        b.close()
    check(not dirt, f"console, page errors or requests: {dirt[:5]}")


def several(b, dirt, tmp):
    log = lambda q: q.evaluate("() => (JSON.parse(localStorage.getItem('multetudes.v1.log') || '{}').entries || [])")
    body = lambda j, i: j["etude"] if i is None else next(e["etude"] for e in j["etudes"] if e["id"] == i)
    key = lambda j, i: re.search(r"^key: (.*)$", body(j, i), re.M).group(1).strip('"')
    pg = page_of(b, URL, dirt)
    for k, t in (("C", "the C one"), ("F", "the F one")):
        pg.select_option("#hcKey", k)
        pg.fill("#journalIn", t); pg.click("#saveEntry")
    pg.fill("#npTitle", "Warm-up"); pg.fill("#journalIn", "with a name"); pg.select_option("#hcKey", "G"); pg.click("#saveEntry")
    pg.fill("#journalIn", "still typing this"); pg.select_option("#hcKey", "Bb"); pg.wait_for_timeout(150)
    pg.click("#fjFocus"); names = pg.locator("#fjNoteList label").all_inner_texts()
    check(len(names) == 4 and "Notepad" in names[0] and "C major" in names[1] and "Warm-up" in names[3] and pg.locator("#fjNoteList input:checked").count() == 4, f"9. the picker offers every note, ticked: {names}")
    axe(pg, "#fjPick", "9. the picker with notes"); shot(pg, "9-picker-notes")
    pg.click("#fjOpen"); pg.wait_for_timeout(500); j = journal_after(pg)
    texts = [s["text"] for s in j["sections"]][3:]
    check(texts == ["still typing this", "the C one", "the F one", "with a name"], f"9. every note is here: {texts}")
    check([key(j, i) for i in (None, "e1", "e2", "e3")] == ["Bb", "C", "F", "G"], "9. each with its own étude")
    pics = pg.locator("#fj .fj-pic"); check(pics.count() == 3 and pg.locator("#fj .fj-pic svg").count() == 3, f"9. a picture for each étude that is not up: {pics.count()}")
    check(pg.evaluate("() => document.querySelectorAll('#fieldSvg').length === 1 && !document.querySelector('#fj .fj-pic [id]')"), "9. pictures carry no ids")
    drawn = [pics.nth(i).locator("svg").inner_html() for i in range(3)]
    check(len(set(drawn)) == 3 and all(len(x) > 5000 for x in drawn), "9. the pictures are of three different études")
    axe(pg, "#fj", "9. the page with pictures"); pics.nth(1).scroll_into_view_if_needed(); shot(pg, "10-several")
    pics.nth(1).click(); pg.wait_for_timeout(700)
    sec = pg.locator("#fj .fj-sec", has=pg.locator("#fieldSvg"))
    check(sec.locator(".fj-h").input_value().startswith("F major") and pg.input_value("#hcKey") == "F" and pg.inner_text("#metroBtn") == "Stop", f"9. playing F brings it up, and it plays: {sec.locator('.fj-h').input_value()!r} {pg.input_value('#hcKey')}")
    check(pics.count() == 4 and pg.locator("#fj #stSvg").count() == 0, f"9. the journal's own neck and staff are pictures meanwhile: {pics.count()}")
    shot(pg, "11-raised"); pg.locator("#fj .fj-el .board button", has_text="⏹").first.click()
    pg.locator("#fj #fdBpm" if pg.locator("#fj #fdBpm").count() else "#fj .board input[type=number]").first.fill("99"); pg.keyboard.press("Tab"); pg.wait_for_timeout(400)
    k = journal_after(pg)
    check("bpm: 99" in body(k, "e2") and all(body(k, i) == body(j, i) for i in (None, "e1", "e3")), "9. a change there changes that étude and no other")
    check("This étude moves" in pg.locator("#fj .fj-ed").nth(0).inner_text() and "120 beats" in pg.locator("#fj .fj-ed").nth(0).inner_text(), "9. the first paragraph stays the journal's own étude")
    sec.locator(".fj-ed").last.click(); pg.click("#fjAdd"); check("End to end" in pg.locator("#fjAddPop button b").all_inner_texts(), "9. Add offers F its own staff")
    pg.locator("#fjAddPop button", has_text="End to end").click(); pg.wait_for_timeout(300)
    check(pg.locator("#fj #stSvg").count() == 1 and state(pg)[6]["of"] == "e2", f"9. and it is F's: {state(pg)[6]}")
    html = save(pg, "#fjHtml", tmp); md = save(pg, "#fjMd", tmp).read_text(); k = journal_after(pg)
    slow = "could not be measured" in pg.inner_text("#fjSay")   # a machine too slow to measure in time: the app says so, and every player is still there (11)
    if slow: print("NOTE 9. this machine was too slow to fit the players: their fit was not checked")
    check(md.count('<iframe src="https://atetudes.com/embed/multetudes/#etude=') == 4 and (slow or md.count("padding-top:max(") == 4) and md.count('<a href="https://atetudes.com/studies/multetudes/study.html#etude=') == 4 and md.count("This étude moves") == 4, f"9. the note describes each étude, with a fitted player and a link: {md.count('study.html#etude=')} {md.count('This étude moves')}")
    check(md.count("> [!abstract]- Étude settings\n> ```etude\n") == 4 and all(t in md for t in texts), "9. the note holds four études and every note's words")
    pg.click("#fjDone"); pg.wait_for_timeout(200); check(pg.evaluate("() => !!document.querySelector('#boards #fieldSvg') && !!document.querySelector('#boards #stSvg')"), "9. Done gives the cards back")
    # another étude off the bench, and a note saved since
    pg.select_option("#hcKey", "D"); pg.fill("#journalIn", "the late one"); pg.click("#saveEntry"); pg.wait_for_timeout(100)
    pg.click("#fjFocus"); pg.evaluate("() => document.querySelectorAll('#fjNoteList input').forEach(i => i.checked && i.click())"); pg.click("#fjJoin"); pg.wait_for_timeout(500)
    k = journal_after(pg)
    check(len(k["etudes"]) == 4 and key(k, "e4") == "D" and key(k, None) == "Bb" and pg.input_value("#hcKey") == "D", f"9. the bench's étude joins, and is the one up: {[key(k, e['id']) for e in k['etudes']]}")
    pg.click("#fjDone"); pg.fill("#journalIn", "later still"); pg.click("#saveEntry"); pg.click("#fjFocus"); pg.click("#fjContinue"); pg.wait_for_timeout(400)
    check("1 note" in pg.inner_text("#fjSay"), f"9. a note saved since is mentioned: {pg.inner_text('#fjSay')!r}")
    pg.click("#fjAdd"); pg.locator("#fjAddPop button").last.click(); pg.wait_for_timeout(300); check("later still" in [s["text"] for s in state(pg)], "9. and Add puts it here")
    pg.close()
    # the shared page, on a computer that has never seen the notepad
    f = page_of(b, html.as_uri(), dirt)
    check(len(log(f)) == 0 and f.locator("#fj .fj-pic svg").count() == 4 and all(t in state_dom(f) for t in texts), f"9. the shared page holds them all: {f.locator('#fj .fj-pic svg').count()}")
    f.locator("#fj .fj-sec", has=f.locator("input.fj-h")).nth(4).locator(".fj-pic").click(); f.wait_for_timeout(300)
    check(f.input_value("#hcKey") == "C", f"9. and each plays there: {f.input_value('#hcKey')}"); f.locator("#fj .fj-el .board button", has_text="⏹").first.click()
    f.click("#fjSave"); f.click("#fjLog"); f.wait_for_timeout(200); got = log(f)
    check(sorted(e["payload"]["data"]["key"] for e in got if e["payload"]) == ["Bb", "C", "F", "G"] and any(e["text"] == "still typing this" for e in got), f"9. filed back into the notepad: {[(e['heading'], e['text'][:20]) for e in got]} · {f.inner_text('#fjSay')}")
    f.click("#fjSave"); f.click("#fjLog"); f.wait_for_timeout(200); check(len(log(f)) == len(got), "9. filing twice files once")
    f.close()

    # ---- 10 · a started journal is never replaced unasked (Daniel, 261217: "content is lost")
    q = page_of(b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True), URL, dirt)   # one context, so a second tab shares its storage
    q.click("#fjFocus"); check(q.inner_text("#fjOpen") == "Open the journal", "10. the first journal opens with no warning"); q.click("#fjOpen"); q.wait_for_timeout(300)
    check(q.is_visible("#fj"), "10. …at once")
    q.locator("#fj .fj-ed").first.click(); q.keyboard.type("Words I would hate to lose. "); q.fill("#fjTitle", "Mine"); mine = journal_after(q); q.click("#fjDone")
    q.click("#fjFocus"); check(q.inner_text("#fjOpen") == "Start a new journal", "10. with one started, the button says what it does")
    q.click("#fjOpen"); axe(q, "#fjWarn", "10. the warning"); shot(q, "10-warning")
    check(q.is_visible("#fjWarn") and "Mine" in q.inner_text("#fjWarn") and journal_after(q) == mine and q.evaluate("document.activeElement.id") == "fjKeepOld", f"10. it warns first, and nothing has changed: {q.inner_text('#fjWarn')!r}")
    q.click("#fjBack"); check(q.is_visible("#fjAsk") and not q.is_visible("#fjWarn"), "10. Go back goes back")
    q.click("#fjOpen"); q.keyboard.press("Escape"); check(not q.is_visible("#fjPick") and journal_after(q) == mine, "10. Escape leaves it alone")
    q.click("#fjFocus"); check(q.is_visible("#fjAsk") and not q.is_visible("#fjWarn"), "10. and the next time starts at the beginning"); q.click("#fjOpen")
    old = save(q, "#fjKeepOld", tmp + "/", menu=False); q.wait_for_timeout(500)
    check(journal_after(q)["title"] != "Mine" and old.name in q.inner_text("#fjSay"), f"10. saved, then the new one: {q.inner_text('#fjSay')!r}"); shot(q, "10-after")
    r = page_of(b, old.as_uri(), dirt); check("hate to lose" in r.locator("#fj .fj-ed").first.inner_text() and r.input_value("#fjTitle") == "Mine", "10. the file is the old journal"); r.close()
    q.locator("#fj .fj-ed").first.click(); q.keyboard.type("New words. "); q.wait_for_timeout(600)
    q.click("#fjUndo"); check(journal_after(q)["title"] == "Mine" and "hate to lose" in q.locator("#fj .fj-ed").first.inner_text(), "10. Undo brings the old one back")
    q.click("#fjUndo"); check("New words." in q.locator("#fj .fj-ed").first.inner_text() and "New words." in json.dumps(journal_after(q)), "10. and again, the new one: neither is lost"); q.click("#fjUndo"); q.wait_for_timeout(500); q.click("#fjDone")
    q.click("#fjFocus"); q.click("#fjOpen"); q.click("#fjJoinOld"); q.wait_for_timeout(500); k = journal_after(q)
    check(k["title"] == "Mine" and len(k["etudes"]) == 1 and "hate to lose" in json.dumps(k), "10. or the étude joins it"); q.click("#fjDone")
    # a second tab goes on with it: the first neither shows the old copy nor writes over the newer one
    t = page_of(q.context, URL, dirt); t.click("#fjFocus"); t.click("#fjContinue"); t.locator("#fj .fj-ed").first.click(); t.keyboard.type("Second tab. "); t.wait_for_timeout(700)
    q.click("#fjFocus"); q.click("#fjContinue"); check("Second tab." in q.locator("#fj .fj-ed").first.inner_text(), "10. another tab's words are here when it is continued")
    t.keyboard.type("More. "); t.wait_for_timeout(700); q.locator("#fj .fj-ed").first.click(); q.keyboard.type("Clash. ")
    check("More." in json.dumps(journal_after(q)) and "Another tab" in q.inner_text("#fjSay"), f"10. and never written over: {q.inner_text('#fjSay')!r}"); t.close(); q.click("#fjDone")
    q.click("#fjFocus"); q.click("#fjOpen"); q.click("#fjDropOld"); q.wait_for_timeout(400); check("Mine" in q.inner_text("#fjSay") and q.is_visible("#fjUndo") and journal_after(q)["title"] != "Mine", "10. replaced only when told to, and Undo still has it")
    q.close()

    # ---- 11 · the note is saved whether or not the player can be reached (charter §5), and never waits long for it
    slow = "<script>onmessage = e => e.source.postMessage({ type: 'atetudes:player-height', height: 600, width: innerWidth }, '*')</script>"   # answers only when asked: 40 s of it
    for why, most, answer in (("refused", 8, lambda r: r.abort()), ("never answered", 8, lambda r: None), ("answered slowly", 13, lambda r: r.fulfill(body=slow, content_type="text/html"))):
        o = b.new_page(accept_downloads=True); o.route("https://atetudes.com/**", answer); o.goto(URL); o.wait_for_timeout(400)
        o.click("#fjFocus"); o.click("#fjOpen"); o.wait_for_timeout(300); t0 = time.time(); md = save(o, "#fjMd", tmp).read_text(); took = time.time() - t0
        check(took < most and md.count("<iframe ") == 1 and "height:" in md and "Open this étude" in md and "could not be measured" in o.inner_text("#fjSay"), f"11. player {why}: the note is saved in {took:.1f} s: {o.inner_text('#fjSay')!r}")
        o.close()


def journal_after(pg): pg.wait_for_timeout(600); return journal(pg)
def state(pg): return journal_after(pg)["sections"]
def journal_text(pg, i): return state(pg)[i]["text"]
def state_dom(pg): return pg.evaluate("() => [...document.querySelectorAll('#fj .fj-ed')].map(e => [...e.childNodes].map(n => n.textContent).join('\\n'))")


if __name__ == "__main__":
    sys.exit(main())
