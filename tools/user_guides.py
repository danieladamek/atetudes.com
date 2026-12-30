#!/usr/bin/env python3
"""user_guides.py — EVERY APP HAS A USER GUIDE, AND THE GUIDE KEEPS UP WITH ITS APP (2026-12-21, Daniel: "user guides /
instructions for all the applications and a way to ensure they get updated when changes to the applications are made").

A guide is a site page, /guides/<app>/ (site/guides/<app>/index.html): words anyone can edit in the Sitebuilder, pictures
of the app, live figures ("Try it here"), a "Save as PDF" button, and a complete example that opens, after a second
click, in its own page (/guides/<app>/example/). What the guide SHOWS of the app is never drawn or typed by hand: each
picture, each live figure and the example is a RECIPE in tools/guides/<app>.json — clicks in the real app, from its
default — and this tool does the recipe and keeps what comes out.

    python3 tools/user_guides.py review APP     do every recipe: take the pictures (After Hours and light), write each
                                                live figure's and the example's data, write the example page, stamp the
                                                guide as reviewed against this build of the app. Refuses while the
                                                guide's "Written for" line names another version: read the guide against
                                                the change, edit what changed, put the new version in that line, then run it.
    python3 tools/user_guides.py --check        THE GATE (tools/check.py, CI). Fails, naming what to do, when
                                                  · an app on the site has no "User guide" link beside Open and Download,
                                                    or the guide it links to is missing
                                                  · the app changed since its guide was reviewed (the build it was stamped
                                                    against is not the one published), or its "Written for" line is old
                                                  · a picture is missing or is not the one the stamp recorded
                                                  · a control the guide names (data-ui) is gone from the app
                                                  · a recipe no longer comes out as the guide's figure or example says
                                                  · the example page is not what this tool writes, or does not open the
                                                    example in the real app
                                                  · the guide does not print (the PDF export) with every picture in it
                                                and prints its counts, so a gate that checked nothing cannot look green.
    python3 tools/user_guides.py --check APP…   the same, with the browser checks for the named apps only
    python3 tools/user_guides.py pdf APP OUT    print the guide to a PDF, as Save as PDF does (for review)

Every step runs the PUBLISHED page (site/studies/<app>/study.html), served locally: assert on the artifact.
"""
import functools
import hashlib
import html
import io
import json
import re
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SITE = REPO / "site"
RECIPES = REPO / "tools" / "guides"
STAMPS = RECIPES / "stamps.json"
GUIDE_JS = SITE / "assets" / "guide.js"
SEED = "<script>(function(){var s=20261221;Math.random=function(){s=(s*1103515245+12345)%2147483648;return s/2147483648;};})();</script>"
VERSION = re.compile(r"· v(\d+\.\d+\.\d+)")


# ---------------------------------------------------------------- the apps, the recipes, the stamps
def wav_of(tones, rate=22050):
    """Plucked tones as a one-channel WAV: the same bytes every time, so a guide's sound needs no recording in the repo.
    In place of a MIDI number, "kick", "snare" or "hat" makes a beatbox's sound, by formula too."""
    import io
    import math
    import random
    import wave
    rnd = random.Random(7)
    total = max(t + n for _, t, n in tones) + 0.3
    x = [0.0] * int(total * rate)
    for midi, start, secs in tones:
        if isinstance(midi, str):
            a = b = body = 0.0
            for i in range(int(secs * rate)):
                q, n = i / rate, rnd.uniform(-1, 1)
                hiss, a, b = n - 1.6 * a + 0.7 * b, n, a                # the noise with its low end taken out
                body = 0.55 * body + 0.45 * n                           # and with its top taken off
                x[int(start * rate) + i] += {
                    "kick": 0.6 * math.sin(2 * math.pi * (55 * q + 6 * (1 - math.exp(-q * 30)))) * math.exp(-q * 22),
                    "snare": 0.6 * (1.3 * body + 0.35 * math.sin(2 * math.pi * 190 * q)) * math.exp(-q * 24),
                    "hat": 0.16 * hiss * math.exp(-q * 60)}[midi]
            continue
        hz = 440 * 2 ** ((midi - 69) / 12)
        for i in range(int(secs * rate)):
            q = i / rate
            e = min(1, q / 0.004, (secs - q) / 0.02) * math.exp(-q * 2.5)
            x[int(start * rate) + i] += 0.5 * e * sum(math.sin(2 * math.pi * hz * h * q) * math.exp(-q * 3 * (h - 1)) / h for h in range(1, 7)) / 1.6
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes(b"".join(int(max(-1, min(1, v)) * 32000).to_bytes(2, "little", signed=True) for v in x))
    return out.getvalue()


def app_file(app):
    tool = SITE / "tools" / app / "index.html"
    return tool if tool.exists() and not (SITE / "studies" / app).exists() else SITE / "studies" / app / "study.html"


def sha(b):
    return hashlib.sha256(b).hexdigest()


def app_version(app):
    """the version the app's own header shows; a page without one (a frozen study) is named by its build"""
    b = app_file(app).read_bytes()
    m = VERSION.search(b.decode("utf-8", "replace"))
    return m.group(1) if m else "build " + sha(b)[:12]


def recipes():
    return {p.stem: json.loads(p.read_text()) for p in sorted(RECIPES.glob("*.json")) if p.name != "stamps.json"}


def stamps():
    return json.loads(STAMPS.read_text()) if STAMPS.exists() else {}


def guide_page(app):
    return SITE / "guides" / app / "index.html"


# ---------------------------------------------------------------- the seam for the apps that carry none
def seam_block():
    """hub/focus-guests.mjs's adapters, each with hub/focus-seam.mjs's function, as guide.js carries them"""
    seam = (REPO / "hub" / "focus-seam.mjs").read_text()
    seam = seam[seam.index("export function focusSeam"):].removeprefix("export ")
    src = (REPO / "hub" / "focus-guests.mjs").read_text()
    out = {}
    for m in re.finditer(r'"([a-z0-9-]+)": `([\s\S]*?)`(?: }|,\s*")', src[src.index("const ADAPT"):src.index("const guestPage")]):
        out[m.group(1)] = seam + "\n" + m.group(2)
    if not out:
        raise SystemExit("user_guides: no adapter read from hub/focus-guests.mjs")
    return json.dumps(out, ensure_ascii=False).replace("</", "<\\/")


SEAM_MARK = re.compile(r"(/\* GUIDE SEAM \*/)([\s\S]*?)(/\* /GUIDE SEAM \*/)")


def write_seam():
    js = GUIDE_JS.read_text()
    new = SEAM_MARK.sub(lambda m: m.group(1) + seam_block() + m.group(3), js)
    if new != js:
        GUIDE_JS.write_text(new)


def adapters():
    return json.loads(SEAM_MARK.search(GUIDE_JS.read_text()).group(2))


# ---------------------------------------------------------------- the browser
def serve():
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    s = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(SITE)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, f"http://127.0.0.1:{s.server_port}"


HARNESS = """<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:%s}iframe{display:block;width:100%%;border:0;height:600px}</style></head>
<body><iframe id="f" scrolling="no"></iframe><script>
window.msgs=[];var f=document.getElementById('f');
window.boot=function(html,data,light){window.msgs=[];f.style.height='600px';f.srcdoc=html;window.__d=data;window.__l=light;};
addEventListener('message',function(e){var m=e.data;if(!m||!m.focusGuest||e.source!==f.contentWindow)return;window.msgs.push(m);
 if(m.say==='hello')f.contentWindow.postMessage({focusHost:1,say:'set',data:window.__d,all:true,light:window.__l},'*');
 if(m.say==='size'&&m.height>0)f.style.height=Math.ceil(m.height)+'px';});
</script></body></html>"""


class App:
    """one app, as a guest in a frame, every card shown: the seam the Focus journal and the guides use"""

    def __init__(self, browser, base, app, width=1280, light=False, scale=2, direct=False):
        self.app, self.light, self.base, self.direct = app, light, base, direct
        self.plain = recipes().get(app, {}).get("page")   # an app with no seam (a pinned tool): the page itself, its file in a text box
        self.ctx = browser.new_context(viewport={"width": width, "height": 900}, device_scale_factor=scale)
        self.pg = self.ctx.new_page()
        self.errors = []
        self.pg.on("pageerror", lambda e: self.errors.append(str(e)))
        self.pg.on("console", lambda m: self.errors.append(m.text) if m.type == "error" else None)
        self.pg.route(base + "/__guide_harness__", lambda r: r.fulfill(body=HARNESS % ("#ECECEE" if light else "#0B0B0E"), content_type="text/html"))
        if direct and not self.plain:   # the app's own page, as a visitor opens it (what only it has: the Focus journal button)
            self.ctx.add_init_script(SEED[8:-9] + ";try{var S=Storage.prototype;S.getItem=function(k){return k==='atetudes-theme'&&%s?'light':null};"
                                     "S.setItem=S.removeItem=S.clear=function(){};}catch(e){}" % ("true" if light else "false"))
            self.frame = self.pg
            return
        if self.plain:
            if light:
                self.ctx.add_init_script("try{localStorage.setItem('atetudes-theme','light')}catch(e){}")
            self.frame = self.pg
            return
        self.pg.goto(base + "/__guide_harness__")
        self.frame = self.pg.frame_locator("#f")

    def boot(self, data=None):
        if self.direct and not self.plain:
            self.pg.goto(self.base + "/" + app_file(self.app).relative_to(SITE).as_posix())
            self.pg.wait_for_load_state("load")
            self.pg.wait_for_timeout(700)
            return None
        if self.plain:
            self.pg.goto(self.base + self.plain["url"])
            self.pg.wait_for_load_state("load")
            self.pg.wait_for_timeout(500)
            if data:
                self.pg.locator(self.plain["write"]).fill(data[self.plain["key"]])
                self.pg.locator(self.plain["apply"]).click()
            return self.said()
        page = app_file(self.app).read_text()
        page = page.replace("<head>", '<head><script type="application/json" id="focusGuest">{}</script>' + SEED +
                            "<script>try{Storage.prototype.getItem=function(){return null};}catch(e){}</script>", 1)
        ad = adapters().get(self.app)
        if ad:
            at = page.rindex("</body>")
            page = page[:at] + "<script>" + ad + "</script>" + page[at:]
        self.pg.evaluate("([h,d,l])=>window.boot(h,d,l)", [page, data or {}, self.light])
        self.pg.wait_for_function("window.msgs.some(m=>m.say==='ready')", timeout=30000)
        self.pg.wait_for_timeout(400)
        return self.said()

    def said(self):
        """the app's own last word on what it holds: { data, said, name }"""
        if self.plain:
            text = self.pg.locator(self.plain["read"]).input_value()
            return {"data": {self.plain["key"]: text}, "said": text, "name": text.splitlines()[0] if text else ""}
        return self.pg.evaluate("(()=>{var r=window.msgs.filter(m=>m.say==='ready'||m.say==='changed');var m=r[r.length-1];return {data:m.data,said:m.said,name:m.name}})()")

    def snapshot(self):
        """settle, then the app's snapshot as it stands (its seam reports each change ~160 ms after it)"""
        if self.plain:
            self.pg.wait_for_timeout(300)
            return self.said()
        self.frame.locator("body").dispatch_event("keyup")   # the seam looks again on any key, click or change: a paste is none of them
        self.pg.wait_for_timeout(450)
        return self.said()

    def run(self, steps):
        f = self.frame
        for st in steps:
            op, *a = st
            if op == "click":   # the element's own click(): the same at every width, whatever is scrolled where
                f.locator(a[0]).first.evaluate("n=>n.click()")
            elif op == "tap":     # a real pointer, for what listens to the pointer itself
                f.locator(a[0]).first.click()
            elif op == "select":
                f.locator(a[0]).select_option(a[1])
            elif op == "fill":
                f.locator(a[0]).fill(a[1])
            elif op == "check":
                (f.locator(a[0]).check if (a[1] if len(a) > 1 else True) else f.locator(a[0]).uncheck)()
            elif op == "press":
                f.locator(a[0]).press(a[1])
            elif op == "range":
                f.locator(a[0]).evaluate("(n,v)=>{n.value=v;n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}))}", a[1])
            elif op == "paste":   # what a visitor pastes, as the paste event brings it
                f.locator(a[0]).evaluate("(n,s)=>{const dt=new DataTransfer();dt.setData('text/plain',s);n.focus();n.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))}", a[1])
            elif op == "scroll":
                f.locator(a[0]).first.scroll_into_view_if_needed()
            elif op == "journal":   # the Focus journal, opened as a visitor opens it, with the cards it offers
                if f.locator("#fjFocus").count():   # Multetudes keeps the journal in its own page
                    f.locator("#fjFocus").click()
                    f.locator("#fjOpen").click()
                else:                                  # every other app opens Multetudes' journal over itself
                    f.locator("#focusBtn").first.click()
                    j = self.pg.frame_locator('iframe[title="Focus journal"]')
                    j.get_by_role("button", name="Open the journal").click(timeout=20000)
                self.pg.wait_for_timeout(2500)
            elif op == "sound":   # a sound file a visitor brings: tones from a formula, [[midi, start, seconds], …], as a WAV
                f.locator(a[0]).set_input_files({"name": a[1], "mimeType": "audio/wav", "buffer": wav_of(a[2])})
            elif op == "until":   # wait for something the app works out, however long this computer takes
                f.locator(a[0]).first.wait_for(state="visible", timeout=60000)
            elif op == "wait":
                self.pg.wait_for_timeout(a[0])
            else:
                raise SystemExit(f"user_guides: a recipe step this tool does not know: {st}")
            self.pg.wait_for_timeout(120)

    def shoot(self, target, path, max_h=None):
        self.pg.wait_for_timeout(300)
        if target == "viewport":   # what the window shows: a page that covers it (the Focus journal)
            png = self.pg.screenshot(animations="disabled")
        else:
            loc = self.frame.locator(target).first if target else self.pg.locator("body" if self.plain else "#f")
            png = loc.screenshot(animations="disabled")
        from PIL import Image
        im = Image.open(io.BytesIO(png)).convert("RGB")
        if max_h and im.height > max_h * 2:   # a long board: its top, which is what the words are about
            im = im.crop((0, 0, im.width, max_h * 2))
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=86, method=4)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(buf.getvalue())
        return sha(buf.getvalue())

    def visitor(self):
        """the page laid out as a visitor sees it: the guest's own look taken off (it hides the notepad, the log, the
        header), so a picture shows each card at the width and place it has on the page"""
        if not self.plain:
            self.frame.locator("html").evaluate("n=>{n.classList.remove('fg','fg-cards');window.dispatchEvent(new Event('resize'))}")
            self.pg.wait_for_timeout(400)

    def has_control(self, name):
        return self.frame.locator(f'[data-control="{name}"], #{name}').count() > 0

    def close(self):
        self.ctx.close()


def start_of(app, rec, recipe_name):
    """a recipe starts from the app's default, or from where another recipe (often the example) left it"""
    r = [x for x in rec.get("live", []) + rec.get("shots", []) if x["name"] == recipe_name]
    if recipe_name == "example":
        return rec["example"]
    if not r:
        raise SystemExit(f"user_guides: {app}: no recipe called {recipe_name}")
    return r[0]


def steps_of(app, rec, item, seen=()):
    """the whole path of clicks to an item, its start's path first"""
    start = item.get("start", "default")
    if start == "default":
        return list(item.get("steps", []))
    if start in seen:
        raise SystemExit(f"user_guides: {app}: recipes start from each other in a ring ({start})")
    return steps_of(app, rec, start_of(app, rec, start), seen + (start,)) + list(item.get("steps", []))


def plain(d):
    return {k: v for k, v in (d or {}).items() if k not in ("app", "v")}


# ---------------------------------------------------------------- the page: what the tool writes into it
LIVE_TAG = re.compile(r'<figure\b[^>]*\bdata-guide-live="([a-z0-9-]+)"[^>]*>')
SHOT_IMG = re.compile(r'<img\b[^>]*\bsrc="shots/([a-z0-9-]+)\.webp"[^>]*>')
UI = re.compile(r'\bdata-ui="([A-Za-z0-9_-]+)"')
FOR = re.compile(r'<p class="guide-for" data-version="([^"]*)">')
SAID = re.compile(r'(<p class="ex-said" data-said>)([\s\S]*?)(</p>)')


def attr(tag, name):
    m = re.search(rf'\b{name}="([^"]*)"', tag)
    return html.unescape(m.group(1)) if m else None


def set_attr(tag, name, value):
    v = html.escape(value, quote=True)
    return re.sub(rf'\b{name}="[^"]*"', lambda m: f'{name}="{v}"', tag) if re.search(rf'\b{name}="', tag) else tag[:-1] + f' {name}="{v}">'


def compact(d):
    return json.dumps(d, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


EXAMPLE_PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>The example from the {title} user guide – At-Etudes</title>
  <meta name="description" content="{title}, loaded with the complete example from its user guide. Nothing done here is saved.">
  <meta name="robots" content="noindex">
  <link rel="canonical" href="https://atetudes.com/guides/{app}/example/">
  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/site.css">
  <script src="/assets/theme.js"></script>
  <script src="/assets/site.js" defer></script>
  <script src="/assets/guide.js" defer></script>
</head>
<body class="example-page">
  <!-- WRITTEN BY tools/user_guides.py review {app}: the example is the recipe in tools/guides/{app}.json, done in the app. Never edit by hand. -->
  <main id="content" class="guide-example-page" data-guide-example-page data-app="{app}" data-etude="{data}"{plain}>
    <div class="example-banner" role="note">
      <div class="wrap">
        <p><b>The guide's example</b> — {title}, loaded with the complete example from its user guide. This is not your own work: nothing you do here is saved, and your own notes, practice log and settings are not shown or changed. To keep something, use the app's Save to a file.</p>
        <div class="actions"><a href="/guides/{app}/">← Back to the guide</a> <a href="{open}" target="_blank" rel="noopener">Open {title} on its own ↗</a> <button type="button" class="theme-toggle" data-theme-toggle aria-label="Light mode" aria-pressed="false"><svg class="moon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg></button></div>
      </div>
    </div>
    <div class="wrap example-seat"><p class="example-wait">Loading the example…</p></div>
  </main>
</body>
</html>
"""


def example_page(app, rec, data):
    pl = rec.get("page")
    plain = (f' data-page="{html.escape(pl["url"])}" data-write="{html.escape(pl["write"])}" data-apply="{html.escape(pl["apply"])}" '
             f'data-key="{html.escape(pl["key"])}"') if pl else ""
    return EXAMPLE_PAGE.format(app=app, title=html.escape(rec["title"]), data=html.escape(compact(data), quote=True),
                               open=pl["open"] if pl else f"/studies/{app}/", plain=plain)


# ---------------------------------------------------------------- review: do the recipes, write, stamp
def review(app):
    from playwright.sync_api import sync_playwright
    recs = recipes()
    if app not in recs:
        raise SystemExit(f"user_guides: no recipe file tools/guides/{app}.json")
    rec = recs[app]
    pg_path = guide_page(app)
    text = pg_path.read_text()
    m = FOR.search(text)
    if not m:
        raise SystemExit(f"user_guides: {app}: the guide has no <p class=\"guide-for\" data-version=…> line")
    now = app_version(app)
    if m.group(1) != now:
        raise SystemExit(f"user_guides: {app}: the guide is written for {m.group(1)}, the app is now {now}.\n"
                         f"  Read the guide against what changed, edit what no longer holds, and put {now} in its "
                         f"\"Written for\" line (data-version and the words). Then run review again.")
    write_seam()
    server, base = serve()
    shots_dir = pg_path.parent / "shots"
    st = {"app_sha": sha(app_file(app).read_bytes()), "version": now, "shots": {}}
    with sync_playwright() as p:
        b = p.chromium.launch()
        # the example and every live figure: their data, from the app
        datas = {}
        a = App(b, base, app)
        for item in [dict(rec["example"], name="example")] + rec.get("live", []):
            a.boot()
            a.run(steps_of(app, rec, item))
            got = a.snapshot()
            datas[item["name"]] = got
            print(f"  {app} · {item['name']}: {got['name']}")
        if a.errors:
            raise SystemExit(f"user_guides: {app}: the app reported errors while the recipes ran: {a.errors[:3]}")
        a.close()
        # every picture, After Hours and light
        # a picture in the guide shows the page as a visitor has it; a live figure's poster and the example's show what
        # opens in their place (the app as a guest, notepad and log hidden)
        wanted = [dict(x, visitor=True) for x in rec.get("shots", [])] + [dict(x, target=x.get("poster", x.get("target"))) for x in rec.get("live", [])] + \
                 [dict(rec["example"], name="example", target=rec["example"].get("poster"))]
        for light in (False, True):
            for item in wanted:
                a = App(b, base, app, width=item.get("width", 1280), light=light, direct=item.get("direct", False))
                a.boot()
                if item.get("visitor"):
                    a.visitor()
                a.run(steps_of(app, rec, item) + item.get("then", []))
                name = item["name"] + ("-light" if light else "")
                st["shots"][name] = a.shoot(item.get("target"), shots_dir / f"{name}.webp", item.get("max"))
                a.close()
        b.close()
    server.shutdown()
    # write the figures' data, the example's words, the example page
    def live(mm):
        tag = mm.group(0)
        name = mm.group(1)
        if name not in datas:
            raise SystemExit(f"user_guides: {app}: the page has a live figure {name} with no recipe")
        return set_attr(tag, "data-etude", compact(plain(datas[name]["data"])))
    text = LIVE_TAG.sub(live, text)
    said = re.sub(r"(?i)colour", lambda c: "Color" if c.group(0)[0] == "C" else "color", datas["example"]["said"])   # the site spells it "color" (Daniel, 2026-12-18), quoting an app too
    text = SAID.sub(lambda mm: mm.group(1) + html.escape(said, quote=False) + mm.group(3), text)
    pg_path.write_text(text)
    ex = pg_path.parent / "example" / "index.html"
    ex.parent.mkdir(exist_ok=True)
    ex.write_text(example_page(app, rec, plain(datas["example"]["data"])))
    all_st = stamps()
    all_st[app] = st
    STAMPS.write_text(json.dumps(all_st, indent=1, sort_keys=True) + "\n")
    print(f"reviewed {app} against {now}: {len(st['shots'])} pictures, {len(datas) - 1} live figures, the example")


# ---------------------------------------------------------------- the gate
APP_TILE = re.compile(r'<div class="actions">([\s\S]*?)</div>')
DOWNLOAD = re.compile(r'href="/(?:studies|tools)/([a-z0-9-]+)/(?:study|index)\.html" download=')


def check(full=True, only=()):
    problems, n = [], {"tiles": 0, "guides": 0, "pictures": 0, "controls": 0, "recipes": 0, "examples": 0, "pdf pages": 0}
    recs, sts = recipes(), stamps()
    # 1. a User guide link on every app, wherever it is offered with Open and Download
    tiles = set()
    for f in sorted(SITE.rglob("*.html")):
        rel = f.relative_to(SITE).as_posix()
        if re.match(r"(studies/[^/]+/study\.html|tools/[^/]+/|embed/|guides/)", rel):
            continue   # an app itself, a pinned tool, the player, the guides
        for blk in APP_TILE.findall(f.read_text()):
            d = DOWNLOAD.search(blk)
            if not d:
                continue
            slug = d.group(1)
            n["tiles"] += 1
            tiles.add(slug)
            if not re.search(rf'<a href="/guides/{slug}/"[^>]*>User guide</a>', blk):
                problems.append(f"{rel}: {slug} is offered with Download but has no \"User guide\" link to /guides/{slug}/")
    for slug in sorted(tiles):
        if not guide_page(slug).exists():
            problems.append(f"{slug}: offered on the site with no guide (site/guides/{slug}/index.html)")
        if slug not in recs:
            problems.append(f"{slug}: no recipe file tools/guides/{slug}.json")
    # the seam guide.js carries is hub's, verbatim
    if SEAM_MARK.search(GUIDE_JS.read_text()).group(2) != seam_block():
        problems.append("site/assets/guide.js: its seam differs from hub/focus-seam.mjs + hub/focus-guests.mjs — run review on any guide")
    # 2–3. each guide against its app as published
    for app, rec in recs.items():
        p = guide_page(app)
        if not p.exists():
            problems.append(f"{app}: tools/guides/{app}.json has no guide page")
            continue
        n["guides"] += 1
        text = p.read_text()
        st = sts.get(app)
        now = app_version(app)
        m = FOR.search(text)
        if not m:
            problems.append(f"{app}: the guide has no \"Written for\" line")
        elif m.group(1) != now:
            problems.append(f"{app}: THE APP CHANGED. The guide is written for {m.group(1)}, the app is {now}: read the guide "
                            f"against the change, update it, set its \"Written for\" line, run tools/user_guides.py review {app}")
        if not st or st["app_sha"] != sha(app_file(app).read_bytes()):
            problems.append(f"{app}: THE APP CHANGED since its guide was reviewed (its pictures and figures are of another build): "
                            f"tools/user_guides.py review {app}")
        if f'href="/guides/{app}/example/"' not in text or "ex-confirm" not in text:
            problems.append(f"{app}: the guide has no two-step example (Open the example…, then the new tab)")
        if "data-guide-pdf" not in text:
            problems.append(f"{app}: the guide has no Save as PDF button")
        named = set(SHOT_IMG.findall(text))
        for name in sorted(named):
            f = p.parent / "shots" / f"{name}.webp"
            n["pictures"] += 1
            if not f.exists():
                problems.append(f"{app}: picture shots/{name}.webp is missing"); continue
            if not st or st["shots"].get(name) != sha(f.read_bytes()):
                problems.append(f"{app}: picture shots/{name}.webp is not the one review took")
        for name in sorted(named):
            twin = name[:-6] if name.endswith("-light") else name + "-light"
            if twin not in named:
                problems.append(f"{app}: picture {name} has no {'After Hours' if name.endswith('-light') else 'light'} twin on the page")
        ex = p.parent / "example" / "index.html"
        if not ex.exists():
            problems.append(f"{app}: no example page (tools/user_guides.py review {app})")
    if not full:
        return problems, n
    # 4–7. in the browser: the controls, the recipes, the example page, the print
    from playwright.sync_api import sync_playwright
    server, base = serve()
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for app, rec in recs.items():
            if only and app not in only:
                continue
            p = guide_page(app)
            if not p.exists():
                continue
            text = p.read_text()
            a = App(b, base, app, scale=1)
            a.boot()
            for ui in sorted(set(UI.findall(text))):
                n["controls"] += 1
                if not a.has_control(ui):
                    problems.append(f"{app}: the guide names a control the app no longer has: {ui}")
            want = {"example": None}
            exm = re.search(r'data-etude="([^"]*)"', (p.parent / "example" / "index.html").read_text()) if (p.parent / "example" / "index.html").exists() else None
            if exm:
                want["example"] = json.loads(html.unescape(exm.group(1)))
            for tag in LIVE_TAG.finditer(text):
                want[tag.group(1)] = json.loads(attr(tag.group(0), "data-etude") or "null")
            for item in [dict(rec["example"], name="example")] + rec.get("live", []):
                a.boot()
                a.run(steps_of(app, rec, item))
                got = plain(a.snapshot()["data"])
                n["recipes"] += 1
                if item["name"] not in want:
                    problems.append(f"{app}: recipe {item['name']} has no figure on the page")
                elif compact(got) != compact(want[item["name"]]):
                    problems.append(f"{app}: recipe {item['name']} no longer comes out as the guide shows it: review {app}")
            if a.errors:
                problems.append(f"{app}: the app reported errors during the recipes: {a.errors[:2]}")
            a.close()
            # the example page, as a visitor opens it
            exf = p.parent / "example" / "index.html"
            if exf.exists() and want["example"] is not None:
                if exf.read_text() != example_page(app, rec, want["example"]):
                    problems.append(f"{app}: the example page is not what review writes")
                ctx = b.new_context(viewport={"width": 1280, "height": 900})
                pg = ctx.new_page()
                errs, msgs = [], []
                pg.on("pageerror", lambda e: errs.append(str(e)))
                pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
                pg.add_init_script("addEventListener('message',e=>{if(e.data&&e.data.focusGuest)(window.__m=window.__m||[]).push(e.data)})")
                pg.goto(f"{base}/guides/{app}/example/")
                try:
                    pg.wait_for_selector(".guide-example-page.is-ready", timeout=30000)
                    pg.wait_for_timeout(300)
                    if rec.get("page"):   # the pinned tool: what its own text box holds once the example is in
                        fr = pg.frame_locator(".example-seat iframe")
                        r = {"data": {rec["page"]["key"]: fr.locator(rec["page"]["read"]).input_value()}}
                    else:
                        r = pg.evaluate("(window.__m||[]).filter(m=>m.say==='ready').pop()")
                    n["examples"] += 1
                    # a field the app reports as null is a field it does not set: applying the example may name it, unset
                    got = {k: v for k, v in r["data"].items() if v is not None}
                    if compact(got) != compact({k: v for k, v in want["example"].items() if v is not None}):
                        keys = sorted(k for k in set(got) | set(want["example"]) if compact(got.get(k)) != compact(want["example"].get(k)))
                        problems.append(f"{app}: the example page opens something other than the example (differs in {', '.join(keys)})")
                    stored = pg.evaluate("(()=>{try{return Object.keys(localStorage)}catch(e){return []}})()")
                    if any(k for k in stored if k != "atetudes-theme"):
                        problems.append(f"{app}: opening the example wrote to the visitor's storage: {stored}")
                except Exception as e:
                    problems.append(f"{app}: the example page did not open the example ({str(e)[:120]})")
                if errs:
                    problems.append(f"{app}: the example page logged errors: {errs[:2]}")
                ctx.close()
            # the print: every picture in it, no frame, and pages that move
            pages, missing = print_pdf(b, base, app)
            n["pdf pages"] += pages
            if pages < 2:
                problems.append(f"{app}: the guide printed {pages} page(s)")
            if missing:
                problems.append(f"{app}: pictures missing from the print: {missing[:4]}")
        b.close()
    server.shutdown()
    return problems, n


def print_pdf(b, base, app, out=None):
    ctx = b.new_context(viewport={"width": 1100, "height": 1400})
    ctx.add_init_script("try{localStorage.setItem('atetudes-theme','light')}catch(e){}")
    pg = ctx.new_page()
    pg.goto(f"{base}/guides/{app}/")
    pg.wait_for_load_state("networkidle")
    pg.evaluate("window.guidePictures()")   # what the Save as PDF button does before it prints
    pg.emulate_media(media="print")
    pg.wait_for_timeout(300)
    missing = pg.evaluate("""[...document.querySelectorAll('img')].filter(i=>getComputedStyle(i).display!=='none'&&
      i.closest('main')&&!(i.complete&&i.naturalWidth>0)).map(i=>i.getAttribute('src'))""")
    shown = pg.evaluate("[...document.querySelectorAll('main img')].filter(i=>i.getClientRects().length).map(i=>i.getAttribute('src'))")
    if any(not s.endswith("-light.webp") for s in shown if "/shots/" in s or s.startswith("shots/")):
        missing.append("an After Hours picture prints on paper")
    pdf = pg.pdf(format="Letter", print_background=True, margin={"top": "0.6in", "bottom": "0.6in", "left": "0.6in", "right": "0.6in"})
    ctx.close()
    if out:
        Path(out).write_bytes(pdf)
    return len(re.findall(rb"/Type\s*/Page[^s]", pdf)), missing


def main(argv):
    if len(argv) >= 2 and argv[0] == "review":
        for app in argv[1:]:
            review(app)
        return 0
    if len(argv) == 3 and argv[0] == "pdf":
        from playwright.sync_api import sync_playwright
        server, base = serve()
        with sync_playwright() as pw:
            b = pw.chromium.launch()
            pages, missing = print_pdf(b, base, argv[1], argv[2])
            b.close()
        server.shutdown()
        print(f"{argv[2]}: {pages} pages" + (f"; missing {missing}" if missing else ""))
        return 0
    if argv and argv[0] in ("--check", "--static"):
        problems, n = check(full=argv[0] == "--check", only=argv[1:])   # apps named after it: only their browser checks
        for pr in problems:
            print("PROBLEM " + pr)
        print("user guides: " + ", ".join(f"{v} {k}" for k, v in n.items()) + (f" — {len(problems)} problem(s)" if problems else " — all hold"))
        if argv[0] == "--check" and n["recipes"] == 0:
            print("PROBLEM the gate ran no recipe: it checked nothing")
            return 1
        return 1 if problems else 0
    raise SystemExit(__doc__)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
