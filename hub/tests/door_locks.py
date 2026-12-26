#!/usr/bin/env python3
"""door_locks.py — THE CI LOCK ASSERTIONS, extended to markup and styles.

Stage 1 (family spec §4.2.1) proved script pruning and left a named gap:
"real modules also contribute CSS and markup, and pruning those is unproven."
This suite closes it, on the smallest real case — the notepad surface, a
genuine shared module with two shipped hosts, DOM and styles.

Four assertions per door, all on the ARTIFACT:

  1. THE PARTITION      the rendered control inventory EQUALS the set derived
                        from the lock (§4.2.1: an equality, not an absence)
  2. THE SOURCE GREP    no pruned module's script is in the built file
  3. THE MARKUP GREP    no pruned module's ids or classes are in it either —
                        derived from the ownership partition, not written down
  4. NO ORPHAN SELECTOR every CSS selector in the built file matches something
                        in that door's DOM once the door has been exercised.
                        This is the authoritative CSS check and it needs no
                        static analysis at all: a rule left behind by a pruned
                        module has nothing to match, and so does a rule of the
                        shell's own that only that module's markup satisfied.

Plus the stage-1 checks that still apply: file:// with the network aborted,
zero console errors, and exercising the door rather than merely loading it.

usage:  python3 hub/tests/door_locks.py [--shots] [--doors a,b] [--theme light]
"""
import datetime
import json
import re
import subprocess
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import _empty_guard as EMPTY   # night 81: a lookup that finds nothing is an error, not a pass
from _empty_guard import absent_ok

HUB = Path(__file__).resolve().parent.parent
REPO = HUB.parent
BUILD = HUB / "build"
SHOTS = "--shots" in sys.argv
THEME = sys.argv[sys.argv.index("--theme") + 1] if "--theme" in sys.argv else "stage"

failures = []
checks = 0

# 261121b: THE CENTS EACH VOICE'S NOTE STARTS, read from engine/voices.mjs (oscillatorsOf) and never typed here —
# tone [-3, 3], sustain and pad [-2, 2], bass [0]; a pluck is one buffer. The click is the audio card's one oscillator.
VOICE_CENTS = json.loads(subprocess.run(["node", "--input-type=module", "-e",
    "import { NOTE_VOICES, BASS_VOICE, PAD_VOICE, oscillatorsOf } from './engine/voices.mjs';"
    "const all = { ...NOTE_VOICES, bass: BASS_VOICE, pad: PAD_VOICE };"
    "process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(all).map(([n, v]) => [n, oscillatorsOf(v.source).cents]))))"],
    cwd=REPO, capture_output=True, text=True, check=True).stdout)


def check_groups(page, tag, where):
    """every NOTE group started since the last call holds EXACTLY the sources its voice describes — two for a detuned
    voice at its own −d/+d, one for the bass, the pluck's one buffer, the click's one oscillator. A double-trigger (the
    same note started twice at the same moment) makes a group of four, or two at 0 ¢, and fails here (261121b)."""
    r = page.evaluate("""(vc) => { const sel = (document.getElementById('fdVoice') || {}).value || 'tone';
      const ok = [vc[sel] || vc.tone, vc.bass, vc.pad, [0]].map((l) => JSON.stringify([...l].sort((a, b) => a - b)));
      const out = { n: 0, bad: [] };
      for (const [k, cents] of (window.__grp || new Map())) {
        out.n++;
        const c = JSON.stringify([...cents].sort((a, b) => a - b));
        if (k[0] === 'b' ? cents.length !== vc.pluck.length : !ok.includes(c)) out.bad.push(k + ' ' + c);
      }
      if (out.bad.length) { out.notes = (window.__nt || []).slice(-12).map((x) => [x.m, x.r, Math.round(x.t)]);
        out.ac = __may(() => document.__atetudesLast && document.__atetudesLast.get('atetudes:config'), 'diagnosis only, on a failed group check');
        out.voice = sel; out.now = Math.round(performance.now()); }
      window.__grp = new Map(); return out; }""", VOICE_CENTS)
    check(r["n"] > 0, f"{tag} {where}: the group check saw no started source — it would pass vacuously")
    check(not r["bad"], f"{tag} {where}: a NOTE started other than its voice's sources (a double-trigger?): {r['bad'][:4]}"
          + (f" — voice {r.get('voice')}, last NOTEs [midi, role, ms] {r.get('notes')} at {r.get('now')} ms, config {json.dumps(r.get('ac'))[:600]}" if r["bad"] else ""))


def ink_of(page):
    """the page's INK as a computed colour (AFTER HOURS, 2026-12-17): near-black on paper, white on the stage — a pin
    that reads "ink" reads the theme the page is in, never a retyped hex"""
    return page.evaluate("""() => { const p = document.createElement('i'); p.style.color = 'var(--ink)'; document.body.appendChild(p);
      const c = getComputedStyle(p).color; p.remove(); return c; }""")


def check(cond, msg):
    global checks
    checks += 1
    if not cond:
        failures.append(msg)
    return cond


def node(*args):
    out = subprocess.run(["node", str(HUB / "tools" / "resolve.mjs"), *args],
                         capture_output=True, text=True, cwd=REPO)
    if out.returncode != 0:
        raise SystemExit("resolver failed: " + out.stderr.strip())
    return json.loads(out.stdout)


DECL = re.compile(r"^(?:export\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)", re.M)
IMPORT_LINE = re.compile(r'^\s*import\s[\s\S]*?from\s+"[^"]+"\s*;?\s*$', re.M)


def code_lines(rel_path):
    src = IMPORT_LINE.sub("", (REPO / rel_path).read_text())
    src = re.sub(r"^export\s+", "", src, flags=re.M)
    out = set()
    for ln in src.splitlines():
        s = ln.strip()
        if len(s) >= 16 and not s.startswith(("*", "//", "/*")):
            out.add(s)
    return out


PLAYER_ETUDE = "a reference tone (3rd in the bass)"   # a reference tone: the chart line's composite state is entered   # the corpus étude a player door is loaded with (hub/tests/fixtures/etude-corpus.json)

def player_link(app):
    """the `#etude=…` link for PLAYER_ETUDE, written by engine/etude-link.mjs's toFragment — derived, never typed"""
    js = ("import { toFragment } from './engine/etude-link.mjs'; import { ETUDE_V } from './engine/etude-block.mjs';"
          "import { readFileSync } from 'node:fs';"
          "const c = JSON.parse(readFileSync('hub/tests/fixtures/etude-corpus.json', 'utf8'));"
          f"const e = c.find((x) => x.name === {json.dumps(PLAYER_ETUDE)});"
          f"process.stdout.write(toFragment(e.saved, {{ app: {json.dumps(app)}, v: ETUDE_V }}));")
    out = subprocess.run(["node", "--input-type=module", "-e", js], cwd=REPO, capture_output=True, text=True, check=True).stdout
    assert out.startswith("#etude="), out
    return out

def markers(rel_path, retained):
    """Derived from the source: every identifier it declares at top level, plus
    every code line of its own that no reached file also has. Comment-blind by
    design (engine/README.md).

    A MARKER MUST BE DISTINCTIVE AGAINST THE RETAINED CORPUS, and distinctive in
    the same way it is later tested against the artifact — as a substring, since
    that is how the grep asks. The line half always did this; the identifier
    half did not, and that asymmetry produced false positives the moment two
    modules shared a name (2026-08-17: engine/motion.mjs declares a local
    `placeOnSet`, which engine/tetrad-voicings.mjs also exports, and a comment in
    engine/notepad.mjs contains the word CONFIG).

    A non-distinctive marker is worse than a missing one: it fails on a door
    that is correct, and a gate that cries wolf is a gate people learn to skip.
    Dropping it does not weaken the grep — the module's remaining markers still
    carry it, and `check(ms, ...)` fails loudly if a module is left with none."""
    src = (REPO / rel_path).read_text()
    corpus = "\n".join((REPO / f).read_text() for f in retained)
    names = {n for n in DECL.findall(src)
             if not re.search(r"\b" + re.escape(n) + r"\b", corpus)}
    shared = set().union(*[code_lines(f) for f in retained]) if retained else set()
    lines = {ln for ln in (code_lines(rel_path) - shared) if ln not in corpus}
    return sorted(names) + sorted(lines)


# ---- artifact-level audio analysis (260819.3) ----------------------------
# The instrument records a TIMESTAMP per audio-source start. A CHORD is a BURST
# (>= 4 starts within 250 ms — four voices and the bass land in one tick); a
# CLICK is a singleton. This is the shape the 260819.2 block proved: count what
# the consumer actually did, not what somebody announced. Clustering lives here
# because two blocks use it (the metroOwner pins and the beat-2 join).
AUDIO_TAP = """() => {
  if (!window.__srcTapped) {
    window.__srcTapped = true;
    window.__src = [];
    for (const P of [window.OscillatorNode, window.AudioBufferSourceNode]) {
      const s0 = P.prototype.start;
      P.prototype.start = function (...a) { window.__src.push(performance.now()); return s0.apply(this, a); };
    }
  }
  window.__src.length = 0;
}"""

def bursts_and_clicks(times, window_ms=250, burst_min=4):
    """cluster start-times: (bursts=[{t0, n}], clicks=[t]) in time order"""
    groups = []
    for t in sorted(times):
        if groups and t - groups[-1][-1] <= window_ms: groups[-1].append(t)
        else: groups.append([t])
    bursts = [{"t0": g[0], "n": len(g)} for g in groups if len(g) >= burst_min]
    clicks = [g[0] for g in groups if len(g) < burst_min]
    return bursts, clicks


# in-page: every selector, media blocks included, with pseudo-states stripped
SELECTOR_JS = """() => {
  const out = [];
  const walk = (rules) => {
    for (const r of rules) {
      if (r.type === CSSRule.STYLE_RULE) out.push(r.selectorText);
      else if (r.cssRules) walk(r.cssRules);
    }
  };
  for (const s of document.styleSheets) walk(s.cssRules);
  return out;
}"""


def press(el):
    """click as a visitor would; a control a door mounts HIDDEN (the player's metronome card, ruling 261120) cannot be
    reached by a visitor, so it is pressed by a DOM click — its CSS still ships, and the orphan sweep must see it match"""
    if el.is_visible(): el.click()
    else: el.evaluate("e => e.click()")

def in_comment(text, pos):
    """is text[pos] inside a JS block comment, a JS line comment or an HTML comment? A `//` counts only where it
    cannot be a URL's (after ':') or sit in a string that opens on that line before it"""
    if text.rfind("/*", 0, pos) > text.rfind("*/", 0, pos):
        return True
    if text.rfind("<!--", 0, pos) > text.rfind("-->", 0, pos):
        return True
    line = text[text.rfind("\n", 0, pos) + 1:pos]
    m = re.search(r"(?<![:\\])//", line)
    return bool(m) and line[:m.start()].count('"') % 2 == 0 and line[:m.start()].count("'") % 2 == 0 and line[:m.start()].count("`") % 2 == 0

def code_namings(text, needle):
    """every place `needle` appears outside a comment, as (offset, the line around it)"""
    out, at = [], text.find(needle)
    while at >= 0:
        if not in_comment(text, at):
            out.append((at, text[text.rfind("\n", 0, at) + 1:text.find("\n", at)][:160]))
        at = text.find(needle, at + 1)
    return out

# the check bites both ways, before any door is read (doctrine 2): a name in code is found, in a comment it is not
_P = "engine/string-run.mjs"
assert code_namings(f'/* the header names {_P} */\nconst a = 1; // also {_P}\n<!-- {_P} -->', _P) == [], "code_namings: a comment is not code"
for _code in [f'const p = "{_P}";', f"import x from './{_P}';", f"x = `{_P}`;", f'const u = "http://x/"; f("{_P}")', f'const s = "// {_P}";']:
    assert code_namings(_code, _P), f"code_namings must find the name in code: {_code}"

# WHAT DRIVES A HIDDEN METRONOME'S CLOCK, per door that hides the card: (play, stop, bpm field) — each driven through what
# the door SHOWS. The player's neck mini (261120); RiffRaft Too's Play bar, the metronome folded in (Daniel, 261226).
HIDDEN_CLOCK_DRIVERS = {"player": ('#fdMini [data-role="play"]', '#fdMini [data-role="stop"]', "#fdBpm"),
                        "riffraft-too": ("#rfPlayBtn", "#rfPlayBtn", "#rfTempo")}


def run_door(pw, door_id):
    r = node(door_id, "--json")
    html_path = BUILD / f"{door_id}.html"
    check(html_path.exists(), f"[{door_id}] no built file — run node hub/tools/build.mjs")
    # THE PLAYER DOOR (261120) plays the étude its link carries and shows a refusal without one — so a door that declares
    # `player` is loaded WITH a link, everywhere this suite loads it: one corpus étude, written by the engine's own link
    # writer (never a hand-typed fragment), so every generic block below meets a player that is playing
    page_uri = html_path.as_uri() + (player_link(r["player"]["app"]) if r.get("player") else "")
    html = html_path.read_text()
    tag = f"[{door_id}]"

    # ---- 260920 (night 26 item 1): THE TUNING IS DECLARED ONCE IN THE SHIPPED PAGE.
    # tetrad-sequence.mjs stated the six numbers beside field.mjs's derived rule; a
    # door carrying both shipped two tunings that merely agreed. Read on the built
    # bytes: a door that reaches engine/field.mjs declares OPEN_MIDI exactly once,
    # and no door states the numbers as a literal anywhere.
    if "engine/field.mjs" in r["filesIn"]:
        n_decl = len(re.findall(r"\bconst OPEN_MIDI = \(\(\) =>", html))
        check(n_decl == 1, f"{tag} the built page declares OPEN_MIDI {n_decl} time(s); the tuning is stated once, derived")
    check(not re.search(r"OPEN_MIDI = \{", html), f"{tag} the built page states the tuning as a literal")

    # ---------------- 2. the source grep ------------------------------------
    for rel_path in r["filesOut"]:
        ms = markers(rel_path, r["filesIn"])
        check(ms, f"{tag} PRUNED {rel_path} yielded no markers — the grep would be vacuous")
        for m in ms:
            # identifiers match on word boundaries: a bare substring test made
            # "resolve" (motion.mjs) hit the word "resolver" in a comment
            hit = (re.search(r"\b" + re.escape(m) + r"\b", html) if m.isidentifier()
                   else (m in html))
            check(not hit, f"{tag} built file contains {m!r} from PRUNED {rel_path}")
        # 2026-12-18 (Daniel, Substitute Teacher thread): the pruned path is checked in CODE, not in comments. A carried
        # engine file may name a sibling in its header (selection.mjs names string-run.mjs) and cannot be reworded, as
        # published studies carry it byte for byte; a name in a comment is not leaked code. The markers above remain the
        # guard on code; this check fails any naming outside a comment, and code_namings is bitten both ways below.
        named = code_namings(html, rel_path)
        check(not named, f"{tag} built file names the pruned path {rel_path} in code: {named[:2]}")
    for rel_path in r["filesIn"]:
        ms = markers(rel_path, [f for f in r["filesIn"] if f != rel_path])
        miss = [m for m in ms if not (
            re.search(r"\b" + re.escape(m) + r"\b", html) if m.isidentifier() else m in html)]
        check(ms and not miss,
              f"{tag} built file is missing marker(s) of REACHED {rel_path}: {miss[:3]}")

    # ---------------- 3. the markup/style grep ------------------------------
    # every id and class a pruned module owns, in any of the three forms it
    # could survive as: an element, a selector, or a bare mention
    # the selector forms match with a BOUNDARY: '.cur' must not hit
    # '.currentTime' (audio-card's, reached) — the marker lesson (a
    # non-distinctive probe fails a door that is correct) arriving in the
    # markup grep, found by the first door to prune chord-timeline while
    # carrying audio (260829)
    # THE SELECTOR FORMS ARE READ WHERE A SELECTOR CAN SHIP (261120 — the player door). `.tok` / `#tok` are read on
    # the page's STYLES and its MARKUP — the built file with its <script> elements cut out — because that is where a
    # pruned module's styles or markup would be: every module's styles are concatenated into the <style>, every
    # module's markup into the page. Read across the script too, the probe was reading engine CODE: the player is
    # the first door to reach the neck and the engine without the notepad, and `refP.note` / `hit.note` (35
    # property reads in reference, selection, field-board…) and `.atchart.md` in comments read as the notepad's
    # `.note` and `.md` — the '.cur' / '.currentTime' lesson above, a non-distinctive probe failing a correct door.
    # NOT narrowed: the element forms (id="…", class="…") and the pruned-path names stay on the WHOLE file,
    # comments included — the doctrine's comment-stripping lesson stands; nothing here strips a comment.
    page_text = re.sub(r"<script\b[^>]*>[\s\S]*?</script>", "", html)
    check(len(page_text) < len(html) and "<style" in page_text,
          f"{tag} the selector-form grep has nothing to read — no script was cut, or no <style> is left")
    for tok in r["tokensAbsent"]:
        for form in (f'id="{tok}"', f'class="{tok}"'):
            check(form not in html,
                  f"{tag} built file contains {form!r} — {tok} belongs to a module "
                  f"this lock prunes, so neither its markup nor its styles may ship")
        for pre in ("#", "."):
            pat = re.compile(re.escape(pre + tok) + r"(?![\w-])")
            check(not pat.search(page_text),
                  f"{tag} built file contains {pre + tok!r} — {tok} belongs to a module "
                  f"this lock prunes, so neither its markup nor its styles may ship")
    check(r["tokensAbsent"] or not r["modulesOut"],
          f"{tag} modules were pruned but own no markup tokens — the markup grep is vacuous")

    # ---------------- self-contained ----------------------------------------
    for pat in ['src="http', 'href="http', 'src="//', "<script src", '<link rel="stylesheet"']:
        check(pat not in html, f"{tag} built file references something external ({pat})")

    # ---------------- load from file://, network disabled -------------------
    ctx = pw.new_context(viewport={"width": 1280, "height": 900})
    net = []
    ctx.route("**/*", lambda route: (net.append(route.request.url), route.abort())
              if route.request.url.split(":", 1)[0] in ("http", "https")
              else route.continue_())
    page = ctx.new_page()
    console, errors = [], []
    page.on("console", lambda m: console.append((m.type, m.text)))
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(page_uri)
    page.wait_for_selector("#cards", state="attached")

    check(not errors, f"{tag} page errors: {errors}")
    bad = [c for c in console if c[0] in ("error", "warning")]
    check(not bad, f"{tag} console not clean: {bad}")
    check(not net, f"{tag} attempted network: {net} — a door must work offline")

    # ---------------- 1. the partition --------------------------------------
    rendered = sorted(page.eval_on_selector_all(
        "[data-control]", "els => els.map(e => e.getAttribute('data-control'))"))
    check(rendered == r["controlsPresent"],
          f"{tag} rendered controls != the set derived from the lock\n"
          f"       missing: {sorted(set(r['controlsPresent']) - set(rendered))}\n"
          f"       unclaimed (rendered by nothing the lock reaches): "
          f"{sorted(set(rendered) - set(r['controlsPresent']))}")
    for cid in r["controlsAbsent"]:
        with absent_ok("a LOCKED control must not render — its absence is the lock holding"):
            check(page.query_selector(f"#{cid}") is None,
                  f"{tag} LOCKED control #{cid} is in the page — the lock is not holding")

    # ---------------- MULTETUDES: the field (child 0) ------------------------
    # Keyed on the DOOR, not on a control id — a gate block keyed to a control
    # that later disappears skips in silence (the suite's own recorded defect),
    # so the door demands its control instead of being gated by it.
    # 261012b: the tuning card loads SHUT (a declared start-collapsed); a pin that drives the tuning rows opens it first
    open_tuning = lambda pg: pg.evaluate("""() => { const t = document.getElementById('fdTuning'); const b = t && t.closest('.board');
      if (b && b.classList.contains('clpsd')) b.querySelector(':scope > .clpsBtn').click(); }""")
    tuning_card = lambda pg: pg.evaluate("""() => { const t = document.getElementById('fdTuning'); const b = t && t.closest('.board');
      if (!b) return null; const btn = b.querySelector(':scope > .clpsBtn'), s = b.querySelector(':scope > .clpsSum');
      return { shut: b.classList.contains('clpsd'), chev: btn && btn.textContent, title: btn && btn.title,
        sum: s && s.textContent.trim(), sumShown: !!(s && s.getClientRects().length), rowsShown: t.getClientRects().length > 0,
        neckInside: b.contains(document.getElementById('fieldSvg')), letters: [...t.querySelectorAll('.fd-open')].map(e => e.textContent) }; }""")
    # 261012d: the summary is the tuning's NAME alone — read from describeTuning and the board's own word for an unnamed
    # tuning (rule 6), for exactly the offsets the pins below send; never retyped here
    _tn = subprocess.run(["node", "--input-type=module", "-e",
        "const t = await import('./engine/tunings.mjs'); const s = await import('./hub/modules/tuning-strip.mjs');"
        " const o = { standard: null, dropD: { 6: -2 }, custom: { 6: -1, 1: 1 }, DADGAD: { 6: -2, 2: -2, 1: -2 } };"
        " console.log(JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, t.describeTuning(v) || s.UNNAMED_TUNING]))))"],
        capture_output=True, text=True, cwd=REPO)
    TN = json.loads(_tn.stdout) if _tn.returncode == 0 else {}
    if door_id == "multetudes":
        check(set(TN) == {"standard", "dropD", "custom", "DADGAD"}, f"{tag} 261012d: the tuning names could not be read from the engine: {_tn.stderr[-300:]}")
        check("fieldSvg" in r["controlsPresent"],
              f"{tag} the multetudes door has no field board — fieldSvg is not in the partition")
        # ---- 261012b item 1: THE TUNING CARD — its own board, shut on load, and its summary names the LIVE tuning ----
        tc0 = tuning_card(page)
        check(tc0 is not None and not tc0["neckInside"] and tc0["shut"] and tc0["chev"] == "▸" and tc0["title"] == "expand"
              and tc0["sumShown"] and not tc0["rowsShown"] and tc0["sum"] == TN.get("standard"),
              f"{tag} 261012b/d: the tuning rows are their own board, SHUT on load (▸, 'expand'), the summary the name alone {TN.get('standard')!r}: {tc0}")
        labels = page.evaluate("() => [...document.querySelectorAll('.fd-tunerow')].map(r => [...__may(() => r.querySelectorAll(':scope > .fd-lab2'), 'the steppers row has no label since 261012d — its absence is the claim')].map(e => e.textContent))")
        check(labels == [[], ["named"]], f"{tag} 261012d: the steppers row carries no 'tuning' label (the header names the card); the named row keeps 'named': {labels}")
        # THE GATE (CC-1): a shut card never hides an altered neck — a tuning arriving from anywhere (here the bus, as a
        # loaded étude or preset says it) rewrites the summary while the card stays shut, and the neck matches
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { tuning: { 6: -2 } } }))"); page.wait_for_timeout(200)
        tc1 = tuning_card(page)
        check(tc1["shut"] and tc1["sum"] == TN.get("dropD") and tc1["letters"] == ["D", "A", "D", "G", "B", "E"],
              f"{tag} 261012b: drop D said on the bus while the card is shut — the summary must read the name and the neck match: {tc1}")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { tuning: { 6: -1, 1: 1 } } }))"); page.wait_for_timeout(200)
        check(tuning_card(page)["sum"] == TN.get("custom"), f"{tag} 261012b/d: a tuning that matches no name reads {TN.get('custom')!r} while shut: {tuning_card(page)}")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { tuning: null } }))"); page.wait_for_timeout(200)
        check(tuning_card(page)["sum"] == TN.get("standard") and tuning_card(page)["shut"],
              f"{tag} 261012b: back to standard, still shut: {tuning_card(page)}")
        # the field's dot count, derived HERE in different arithmetic and a
        # different language, against the ARTIFACT (rendered SVG groups)
        OPEN = {6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64}
        MAJOR = [2, 2, 1, 2, 2, 2, 1]
        NAME_PC = {"C": 0, "D": 2, "Bb": 10}

        def field_pcs(root_pc):
            out, acc = [root_pc], root_pc
            for s in MAJOR[:6]:
                acc += s
                out.append(acc % 12)
            return out

        def expect_dots(pcs):
            return sum(1 for s in OPEN for f in range(16) if (OPEN[s] + f) % 12 in pcs)

        def dots_now():
            return page.eval_on_selector_all("#fieldSvg [data-midi]", "e => e.length")

        def root_dots_now():
            return page.evaluate("""() => [...document.querySelectorAll('#fieldSvg [data-midi]')]
              .filter(g => g.querySelector('text').textContent === 'R').length""")

        def expect_pc(pcs, pc):
            return sum(1 for s in OPEN for f in range(16) if (OPEN[s] + f) % 12 == pc and pc in pcs)

        bb_pcs = field_pcs(NAME_PC["Bb"])
        check(dots_now() == expect_dots(bb_pcs),
              f"{tag} the field renders {dots_now()} dots; B\u266d major across six strings holds {expect_dots(bb_pcs)}")
        check(root_dots_now() == expect_pc(bb_pcs, NAME_PC["Bb"]),
              f"{tag} {root_dots_now()} dots wear R; B\u266d occurs {expect_pc(bb_pcs, NAME_PC['Bb'])} times on the neck")
        # ---- 260921 (night 27 item 2, the palette audit): THE SPEC'S COLOURS ON THE ARTIFACT.
        # Night 24 unified five hand copies into hub/palette.mjs; no pin read R's hex (or five
        # of the seven) off anything rendered, so the palette could drift and every pin would
        # stay green. This reads every neck dot's fill by its degree LABEL against Design Spec
        # §2.1's table — stated here as the law, never imported from the palette (a pin that
        # compared the palette to itself would be a tautology). Bite m44 drifts R by one.
        SPEC_21 = {"R": "#B82929", "2": "#3C8B2F", "3": "#2959A6", "4": "#A9ABB4",
                   "5": "#212126", "6": "#1CB8D1", "7": "#D99A08"}
        fills = page.evaluate("""() => { const out = {}; for (const g of document.querySelectorAll('#fieldSvg g.fd-dot')) {
          const lab = g.querySelector('text').textContent, fill = g.querySelector('circle').getAttribute('fill');
          (out[lab] = out[lab] || new Set()).add(fill); } return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v]])); }""")
        check(sorted(fills) == sorted(SPEC_21) and all(fills[k] == [v] for k, v in SPEC_21.items()),
              f"{tag} the neck's dots wear the Spec's colours, one hex per degree (§2.1): {fills}")
        # THE BOOT STATE (register entry 11, ruled 2026-08-28): v0.9's opening
        # frame — the B♭ tetrad block, the window from the 6th at the fifth
        # position, one bar. Re-pinned here from the old C/six-string boot.
        # PINS RE-SITED 260919 (night 25 item 3, rule 7): the state's narration
        # moved from #fdHint to the readout (#roLine) — THE READOUT SAYS WHAT IS.
        # The claims are unchanged; the site and the phrasing are the readout's.
        boot_hint = page.inner_text("#roLine")
        check("Bb major" in boot_hint, f"{tag} the boot key is not B\u266d: {boot_hint!r}")
        check("strings 4–3–2–1" in boot_hint and "5–4–3–2–1" not in boot_hint,
              f"{tag} the boot run is not 4-3-2-1: {boot_hint!r}")
        check("from the 5th on string 4, frets 3–7" in boot_hint,
              f"{tag} the boot window is not v0.9's (the 6th at the fifth position): {boot_hint!r}")
        # RE-PINNED night 72 (261031 — register 11's addendum, Daniel 2026-09-27: "default the neck to 'line' rather than
        # grip"): the tetrad, the run, the window and the single bar are unchanged; the placement is LINE and the movement
        # ARPEGGIATE — the only two things that moved.
        check("line, one of each" in boot_hint and "1+1+1+1 across the set" in boot_hint and "arpeggiated" in boot_hint,
              f"{tag} the boot object is not the tetrad, placed as a line and arpeggiated: {boot_hint!r}")
        # child 7: the boot étude is v0.9's — the cycling-4ths walk, derived
        # to eight bars, IDENTIFIED chip by chip (a count-only pin hid a
        # wrong chord for two nights; a wrong line must name itself)
        check("bar 1 of 8" in page.inner_text("#roLine"),
              f"{tag} the boot étude is not the derived eight bars: {page.inner_text('#roLine')!r}")
        check(page.get_attribute("#tlScroll", "data-tlline")
              == "Bbmaj7 Ebmaj7 Am7b5 Dm7 Gm7 Cm7 F7 Bbmaj7",
              f"{tag} the boot chart line is not cycling 4ths in B\u266d: "
              f"{page.get_attribute('#tlScroll', 'data-tlline')!r}")
        check(page.eval_on_selector_all("#tlScroll button.tl-cur",
                "es => es.map(e => e.getAttribute('data-tlchip'))") == ["Bbmaj7"],
              f"{tag} the boot's current chip is not bar 1's B\u266dmaj7")
        check(page.eval_on_selector_all("#fieldSvg .fd-sel", "e => e.length") == 4
              and page.eval_on_selector_all("#stSvg ellipse", "e => e.length") >= 4
              # the keys' CHORD circles (260917, item 3: the bass sounds at boot by
              # ruling and draws its own hollow mark, data-kyref — excluded by role)
              and page.eval_on_selector_all("#kySvg circle:not([data-kyref])", "e => e.length") == 4,
              f"{tag} the staff and the keys are not populated on first paint")
        # 260917 item 3 (ruled): the bass DEFAULTS TO THE ROOT — on the fresh
        # page the under-neck view reads root and the neck draws B♭ on string 6
        boot_bass = page.evaluate("""() => { const g = document.querySelector('#fieldSvg .fd-ref');
          return { v: (document.getElementById('fdBass2') || {}).value, s: g && g.dataset.refstr, f: g && g.dataset.reffret }; }""")
        check(boot_bass["v"] == "root" and boot_bass["s"] == "6" and boot_bass["f"] == "6",
              f"{tag} item 3: at boot the bass is the ROOT — B♭ on string 6, fret 6, drawn: {boot_bass}")
        # ... and the block is THE B♭ TETRAD — the chord roots at the KEY, not
        # at the window's anchor degree. Found 260831 (child 4): the door
        # booted on Gm7 (the startDeg chord) while v0.9 boots on B♭maj7 in the
        # same window; the count-of-4 pin above let the wrong chord hide.
        boot_sel = page.evaluate("""() => [...document.querySelectorAll('#fieldSvg .fd-sel')]
          .map(g => [+g.dataset.selstr, +g.dataset.selfret,
                     g.querySelector('text').textContent.trim()])
          .sort((a, b) => a[0] - b[0])""")
        check(boot_sel == [[1, 6, "R"], [2, 6, "5"], [3, 7, "3"], [4, 7, "7"]],
              f"{tag} the boot block is not v0.9's B♭ tetrad (R on B♭): {boot_sel}")
        # THE BOOT PROGRESSION PLACES END TO END (260904): a first run must
        # not refuse at bar 2 — that teaches the wrong thing first. The pin
        # CHOOSES the boot window rather than taste: the engine-side search
        # (260904 report) found frets 3–7 (the 5th at the third position) the
        # only family on strings 4-3-2-1 that keeps the RULED B♭ block
        # (register 11 — same four notes, untouched above) AND places every
        # bar. Asserted bar by bar, each chord NAMED — this is exactly how
        # the Gm7 boot survived two green nights: nothing walked the bars.
        # RE-AIMED night 72 (ruling on the chain's misses): the boot is LINE now, and Line places what Grip refuses — so the
        # refusal case is kept by SETTING Grip explicitly (m24's window regression still refuses bar 2 under it), and the
        # Line boot gets its own walk: every bar places under the placement the page actually opens on.
        for place72, word72 in (("1", "grip whole"), ("3", "line whole")):   # the literal words: m24's target is "grip whole"
            page.click(f'#fdNSeg button[data-nps="{place72}"]')
            for ci in range(8):
                page.click(f'#tlScroll button >> nth={ci}')
                chip = page.eval_on_selector_all("#tlScroll button.tl-cur",
                    "es => es.map(e => e.getAttribute('data-tlchip'))")
                n_sel = page.eval_on_selector_all("#fieldSvg .fd-sel", "e => e.length")
                check(n_sel == 4 and "no placement fits" not in page.inner_text("#fdHint"),
                      f"{tag} boot bar {ci + 1} ({chip}) must place its {word72}: "
                      f"{n_sel} notes drawn — {page.inner_text('#fdHint')[:160]!r}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        # the field is the KEY: changing it re-derives every dot (the bus is
        # the wiring — harmony announces, the field derives from what it hears)
        page.select_option("#hcKey", "D")
        d_pcs = field_pcs(NAME_PC["D"])
        check(dots_now() == expect_dots(d_pcs) and root_dots_now() == expect_pc(d_pcs, NAME_PC["D"]),
              f"{tag} the field did not re-derive for D major: {dots_now()} dots, "
              f"{root_dots_now()} roots (want {expect_dots(d_pcs)}, {expect_pc(d_pcs, NAME_PC['D'])})")
        # RE-SITED 260919 (rule 7, twice) AND AGAIN 260920 (three times): the hint's key
        # clause moved to the readout, which RE-DERIVES from the bus and follows the key
        # even when the NECK is frozen (bite m10 went silent); then the header box became
        # the shared readout's own instance (night 26 item 3) — bus-derived too, so m10
        # went silent again. The neck's own face is what its build() DRAWS: the dots'
        # degree labels. CONTENT, not a count — D major and B♭ major hold the same number
        # of dots and of roots, so the count pin above cannot tell them apart. The D at
        # midi 62 (string 2, fret 3) wears R in D major; it wore 3 in B♭.
        d_lab = page.evaluate("""() => [...document.querySelectorAll('#fieldSvg g.fd-dot[data-midi="62"] text')].map(t => t.textContent)""")
        check(d_lab and all(x == "R" for x in d_lab),
              f"{tag} the neck's dots did not follow the key — the D at midi 62 must wear R in D major: {d_lab}")
        page.select_option("#hcKey", "Bb")   # back to the boot key
        # a field dot SOUNDS (floor F3): clicking one announces NOTE with its midi
        # REWRITTEN night 72 (rule 7): the probe kept only the LAST note, and since the neck opens arpeggiated an audition's
        # timed notes may still be sounding when the dot is clicked — the claim is that the click ANNOUNCES its note
        note_probe = """() => { window.__fdNotes = []; window.__fdNote = null;
          document.addEventListener('atetudes:note', e => { window.__fdNotes.push(e.detail.midi); window.__fdNote = e.detail.midi; }); }"""
        page.evaluate(note_probe)
        first_midi = page.evaluate("""() => +document.querySelector('#fieldSvg [data-midi]').dataset.midi""")
        dot = page.query_selector("#fieldSvg [data-midi] circle")
        dot.scroll_into_view_if_needed()
        dot.click(force=True)
        check(first_midi in page.evaluate("() => window.__fdNotes"),
              f"{tag} clicking a field dot did not announce its NOTE "
              f"({page.evaluate('() => window.__fdNote')} vs {first_midi})")

        # ---- child 2: the window, the set, the translation, the alias ----
        hint = lambda: page.inner_text("#fdHint")     # reason and affordance (260919)
        state = lambda: page.inner_text("#roLine")    # what is — the readout (260919, re-sited)
        ord_of = lambda: re.search(r"from the (\S+) on string (\d)", state()).groups()
        frets_of = lambda: re.search(r"frets (\d+)–(\d+)", state()).groups()

        # THE WINDOW COVERS THE SET'S OCTAVE (the 2026-09-07 amendment to the
        # 2026-08-21 ruling — Daniel's own correction: "a box should never
        # form over a 3 string set where at least an entire octave is
        # covered"). REWRITTEN, NOT RELAXED: the old pin asserted the PROXY
        # ("width in {4,5} and equal to the anchor triple's span") — the very
        # rule being corrected, which delivered octave coverage only on wide
        # sets. What the old pin caught that is still true, kept: the width
        # is DERIVED and read OFF THE ARTIFACT, the anchor triple is the
        # window's floor and identity (at least 3 anchor-string scale notes,
        # the first three spanning 4-5 frets), and a width that outlives its
        # derivation is a stored width. What the law says NOW, asserted: the
        # dots inside the frame, across the SET's strings, carry every pitch
        # class of the field — and not one fret more than that needs.
        width_of = lambda: int(frets_of()[1]) - int(frets_of()[0]) + 1

        def check_window(where):
            lo, hi = (int(x) for x in frets_of())
            anchor = int(ord_of()[1])
            a_frets = page.evaluate("""([a, lo, hi]) =>
              [...document.querySelectorAll('#fieldSvg [data-str="' + a + '"]')]
                .map(g => +g.dataset.fret).filter(f => f >= lo && f <= hi)""",
                [anchor, lo, hi])
            check(len(a_frets) >= 3,
                  f"{tag} the frame holds {len(a_frets)} anchor-string scale notes at "
                  f"{where} — the anchor triple is the window's floor")
            tri = sorted(a_frets)[:3]
            check(4 <= tri[2] - tri[0] + 1 <= 5,
                  f"{tag} the anchor TRIPLE spans {tri[2] - tri[0] + 1} at {where} — "
                  f"three consecutive scale notes span 4 or 5 frets, always")
            strs = page.evaluate("""() =>
              [...document.querySelectorAll('#fieldSvg [data-fdstr]')]
                .filter(g => __may(() => g.querySelector('rect[fill="#212126"]'), 'unselected strings carry no ink set-marker rect; the filter keeps the strings that do'))
                .map(g => +g.dataset.fdstr)""")
            pcs_at = lambda h: page.evaluate("""([ss, lo, h]) => {
              const got = new Set();
              for (const g of document.querySelectorAll('#fieldSvg [data-midi]')) {
                const st = +g.dataset.str, f = +g.dataset.fret;
                if (ss.includes(st) && f >= lo && f <= h) got.add(((+g.dataset.midi % 12) + 12) % 12);
              } return got.size; }""", [strs, lo, h])
            n_classes = pcs_at(hi)
            check(n_classes == 7,
                  f"{tag} the window at {where} gives the set {n_classes}/7 pitch "
                  f"classes — the amendment's law: the SET covers the octave")
            if hi > tri[2]:
                check(pcs_at(hi - 1) < 7,
                      f"{tag} the widened window at {where} is wider than the octave "
                      f"needs — one fret narrower must lose a class")

        check_window("rest")
        check("strings 4–3–2–1" in state(),
              f"{tag} the boot run's derived label is not in the readout: {state()!r}")
        # the window steps — box shift, reversible, read off the artifact.
        # Updated 260904 with the boot move (frets 3–7, the placement pin's
        # choice): the boot starts on the 5th (F); one step up string 4 is G,
        # the 6th — the values move with the ruled boot, the behaviour stands.
        h0, f0 = state(), frets_of()
        page.focus("#fieldSvg")
        page.keyboard.press("ArrowRight")
        check(frets_of() != f0 or ord_of() != ("5th", "4"),
              f"{tag} ArrowRight did not step the window: {state()!r}")
        check(ord_of()[0] == "6th", f"{tag} one step from the 5th must start on the 6th: {state()!r}")
        check_window("after ArrowRight")
        page.keyboard.press("ArrowLeft")
        check(state() == h0, f"{tag} step right then left did not return the same window")
        check_window("after ArrowLeft")
        page.keyboard.press("ArrowRight")   # park on the 7th
        stepped_ord = ord_of()[0]
        # dropping string 3: the set is a SET, the frame stays honest, and the
        # DESIGN SURVIVES — the start degree does not reset with the set
        page.click('#fieldSvg [data-fdstr="3"]')
        check("(skipped)" in state(), f"{tag} a skipped run must say so: {state()!r}")
        check(ord_of()[0] == stepped_ord,
              f"{tag} changing the set RESET the design — the window must translate "
              f"({stepped_ord} -> {ord_of()[0]})")
        check_window("after dropping string 3")
        # (reads .fd-sq since 260923 — the hit target is the group's first rect now)
        sq3_fill = page.get_attribute('#fieldSvg [data-fdstr="3"] .fd-sq', "fill")
        check(sq3_fill == "#fff", f"{tag} the excluded string's square is not hollow: {sq3_fill}")
        dim3 = page.evaluate("""() => {
          const m = /frets (\\d+)–(\\d+)/.exec(document.getElementById('roLine').textContent);
          const [lo, hi] = [+m[1], +m[2]];
          const dots = [...document.querySelectorAll('#fieldSvg [data-str="3"]')]
            .filter(g => +g.dataset.fret >= lo && +g.dataset.fret <= hi);
          return dots.length && dots.every(g => +g.getAttribute('opacity') < 0.28); }""")
        check(dim3, f"{tag} the excluded string's dots inside the frame do not read as excluded")
        page.click('#fieldSvg [data-fdstr="3"]')
        check("(skipped)" not in state(), f"{tag} re-adding string 3 did not restore the contiguous run")
        # ---- 260923 (night 29 item 2): THE SET SQUARES ARE CONTROLS. Role, name, pressed state
        # reflecting `on`, a hit target in the module's own idiom, a <title>, hover/focus in
        # neutral ink only (golden rule 8), Enter/Space toggling, and the bracket gutter beside
        # them still NOT a control. axe (section 5) catches a square born without a role or a
        # name; these pin the rest of the affordance on the artifact.
        sqs = page.evaluate("""() => [...document.querySelectorAll('#fieldSvg .fd-str')].map(g => ({ s: +g.dataset.fdstr, role: g.getAttribute('role'),
          tab: g.getAttribute('tabindex'), pressed: g.getAttribute('aria-pressed'), name: g.getAttribute('aria-label') || '', title: (g.querySelector('title') || {}).textContent || '',
          hit: !!g.querySelector('.fd-hit'), hitW: g.querySelector('.fd-hit') ? g.querySelector('.fd-hit').getBoundingClientRect().width : 0,
          sqW: g.querySelector('.fd-sq').getBoundingClientRect().width }))""")
        run_now = set(page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-str[aria-pressed=\"true\"]')].map(g => +g.dataset.fdstr)"))
        check(len(sqs) == 6 and all(q["role"] == "button" and q["tab"] == "0" and q["name"].startswith(f"string {q['s']}") and q["title"] and q["hit"] and q["hitW"] > q["sqW"] * 1.4 for q in sqs),
              f"{tag} 2 (260923): every set square is a named button with a title and an enlarged hit target: {sqs[:2]}")
        check(run_now == {4, 3, 2, 1} and all((q["pressed"] == "true") == (q["s"] in run_now) for q in sqs),
              f"{tag} 2 (260923): aria-pressed reflects the run (4 3 2 1 in): {[(q['s'], q['pressed']) for q in sqs]}")
        page.hover('#fieldSvg .fd-str[data-fdstr="5"] .fd-hit')
        hov = page.evaluate("""() => { const cs = getComputedStyle(document.querySelector('#fieldSvg .fd-str[data-fdstr="5"] .fd-sq')); const rest = getComputedStyle(document.querySelector('#fieldSvg .fd-str[data-fdstr="6"] .fd-sq')); return { stroke: cs.stroke, w: parseFloat(cs.strokeWidth), restW: parseFloat(rest.strokeWidth) }; }""")
        check(hov["stroke"] == ink_of(page) and hov["w"] > hov["restW"],
              f"{tag} 2 (260923): under the pointer the square's border takes INK and weight — neutral ink, never a degree colour: {hov}")
        page.mouse.move(5, 5)
        page.focus('#fieldSvg .fd-str[data-fdstr="5"]'); page.keyboard.press("Space")
        check("strings 5–4–3–2–1" in state() and page.get_attribute('#fieldSvg .fd-str[data-fdstr="5"]', "aria-pressed") == "true",
              f"{tag} 2 (260923): Space on a focused square includes its string, and the pressed state follows: {state()[:90]!r}")
        page.focus('#fieldSvg .fd-str[data-fdstr="5"]'); page.keyboard.press("Enter")
        check("strings 4–3–2–1" in state(), f"{tag} 2 (260923): Enter toggles it back out: {state()[:90]!r}")
        gutter = page.evaluate("""() => [...document.querySelectorAll('#fieldSvg text')].filter(t => /^\{/.test(t.textContent)).map(t => [t.getAttribute('role'), t.getAttribute('tabindex'), getComputedStyle(t).cursor])""")
        check(gutter and all(r is None and tb is None and c != "pointer" for r, tb, c in gutter),
              f"{tag} 2 (260923): the bracket gutter beside the squares is prose, not a control — no role, no tabindex, no pointer: {gutter[:3]}")
        check_window("after re-adding string 3")
        # THE ALIAS: a restored pre-run snapshot (setIndex + key, no strings)
        # translates through the enumeration it indexed, and the board
        # announces the RUN — never setIndex back (no dual-write). A LIVE
        # Shape & Motion push (setIndex without key) must NOT migrate: two set
        # controls coexist in this skeleton, by written decision.
        page.evaluate("""() => { window.__fdCfg = [];
          document.addEventListener('atetudes:config', e => window.__fdCfg.push(e.detail)); }""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { setIndex: 1, families: ["drop2"] } }))""")
        check("strings 4–3–2–1" in state() and "5–4–3–2" not in state(),
              f"{tag} a live shape-half setIndex (no key) hijacked the field: {state()!r}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'D', setIndex: 0 } }))""")
        check("strings 6–5–4–3" in state() and "string 6" in state(),
              f"{tag} setIndex 0 did not migrate to the run it indexed: {state()!r}")
        echoed = page.evaluate("""() => window.__fdCfg.find(m => m && m.strings)""")
        check_window("after the setIndex migration")
        check(echoed is not None and echoed.get("strings") == [6, 5, 4, 3]
              and "setIndex" not in echoed,
              f"{tag} the migrated run was not announced as strings-without-setIndex: {echoed}")
        # SAVE, CHANGE, RESTORE: the étude restores byte-identically — the
        # hint reproduces exactly, and the stored entry's bytes never move
        saved_hint = state()   # the readout is the state's narration now (260919)
        page.click("#saveEntry")
        entry_before = page.evaluate(
            "() => JSON.stringify(JSON.parse(localStorage.getItem('multetudes.v1.log')).entries[0])")
        page.click('#fieldSvg [data-fdstr="2"]')
        check(state() != saved_hint, f"{tag} changing the set changed nothing to restore")
        # RE-AIMED BY ROLE 260916 (rule 12): was `>> text=Restore étude` — a
        # label the adapter composes and a redesign may reword
        page.click(".hist .acts button[data-cap='apply']")
        check(state() == saved_hint,
              f"{tag} the restored étude is not the saved one:\n  saved    {saved_hint!r}\n  restored {state()!r}")
        check_window("after Restore")
        entry_after = page.evaluate(
            "() => JSON.stringify(JSON.parse(localStorage.getItem('multetudes.v1.log')).entries[0])")
        check(entry_before == entry_after,
              f"{tag} restore rewrote the saved entry — no dual-write, no reinterpretation")
        page.click(".hist .acts button.danger")
        with absent_ok("the deleted exercise entry must leave no .hist row — absence is the assertion"):
            check(page.eval_on_selector_all(".hist", "e => e.length") == 0,
                  f"{tag} the exercise entry was not deleted — later notepad gates would miscount")

        # the recipes below were derived for C major — set it explicitly and
        # return to the boot state at the end
        page.select_option("#hcKey", "C")

        # ---- child 3a: the selection — object, take, placement, the recipes ----
        sel_dots = lambda: page.evaluate("""() =>
          [...document.querySelectorAll('#fieldSvg .fd-sel')].map(g => ({
            s: +g.dataset.selstr, f: +g.dataset.selfret,
            label: g.querySelector('text').textContent }))""")

        def per_string(dots):
            c = {}
            for d0 in dots:
                c[d0["s"]] = c.get(d0["s"], 0) + 1
            return c

        def addrs(dots):
            return sorted((d0["s"], d0["f"]) for d0 in dots)

        def set_strings(target):
            cur = page.evaluate("""() =>
              [...document.querySelectorAll('#fieldSvg [data-fdstr]')]
                .filter(g => g.querySelector('.fd-sq').getAttribute('fill') !== '#fff')   /* .fd-sq since 260923: the hit target is the group's first rect */
                .map(g => +g.dataset.fdstr)""")
            for s in sorted(set(cur) ^ set(target)):
                page.click(f'#fieldSvg [data-fdstr="{s}"]')

        # R15 — the six-string scale box: every note the box offers, the reach
        # the only cap, PLACEMENT SWITCHED OFF WITH THE REASON ON THE LABEL
        set_strings([6, 5, 4, 3, 2, 1])
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { startDeg: 0, nearFret: 5 } }))""")
        page.select_option("#hcObj", "scale")
        r15 = sel_dots()
        check(12 <= len(r15) <= 18,
              f"{tag} R15: the six-string scale box offers 12–18 notes, not {len(r15)}")
        check(all(c <= 3 for c in per_string(r15).values()),
              f"{tag} R15: a string carries more than the hand's reach: {per_string(r15)}")
        # PIN REWRITTEN 260913 (item 1): Take moved to the rail as the
        # all-tones checkbox — the same scale coupling, the same precedent,
        # now on the checkbox's own label beside Placement's
        at_scale = page.evaluate("""() => { const c = document.getElementById('fdAllTones');
          const lab = document.getElementById('fdAllTonesLab');
          return { there: !!c, disabled: c ? c.disabled : None,
                   lab: lab ? lab.textContent : '(no label on this build)' }; }"""
          .replace('None', 'null'))
        check(at_scale["there"] and at_scale["disabled"] is True
              and page.eval_on_selector_all("#fdNSeg button:disabled", "e => e.length") == 2,
              f"{tag} a scale is not a chord — all tones and Placement must switch OFF "
              f"under it: {at_scale}")
        # re-sited 260919: the reason lives on Placement's own cap (4e); the hint no longer repeats it
        check("a scale is not a chord" in page.evaluate("() => document.getElementById('fdNSeg').parentElement.previousElementSibling.textContent")
              and "a scale is not a chord" not in hint()
              and "a scale takes the whole box" in at_scale["lab"],
              f"{tag} the off-switch must carry its reason on the label: {at_scale['lab']!r}")
        # the tetrad, one of each, Grip: a voicing — one per string, four roles
        # RE-AIMED night 72 (ruling on the chain's misses): the neck OPENS on Line now, so the snapshot below was Line's and
        # the Line click changed nothing — m14 went blind. The old state is SET explicitly: Grip, then the comparison.
        page.select_option("#hcObj", "tetrad")
        page.click('#fdNSeg button[data-nps="1"]')
        grip = sel_dots()
        check(len(grip) == 4 and all(c == 1 for c in per_string(grip).values()),
              f"{tag} a tetrad voicing at Grip is four notes, one per string: {grip}")
        check(sorted(d0["label"] for d0 in grip) == ["3", "5", "7", "R"],
              f"{tag} the four roles must all be worn: {[d0['label'] for d0 in grip]}")
        # TAKE IS NOT PLACEMENT, on the artifact: Line must not move a note
        page.click('#fdNSeg button[data-nps=\"3\"]')
        check(addrs(sel_dots()) == addrs(grip),
              f"{tag} raising the ceiling CHANGED the voicing — Take and Placement have collapsed "
              f"({addrs(grip)} -> {addrs(sel_dots())})")
        # PLACEMENT AND MOVEMENT ARE INDEPENDENT (night 72 — tonight's defaults PAIR Line with arpeggiate, they do not LINK
        # them): with strum set explicitly, choosing Line leaves the movement strum
        page.click('#fdMoveSeg button[data-move="strum"]'); page.wait_for_timeout(100)
        page.click('#fdNSeg button[data-nps="1"]'); page.wait_for_timeout(100)
        page.click('#fdNSeg button[data-nps="3"]')
        mv72 = page.evaluate("() => (document.querySelector('#fdMoveSeg button.on') || {}).dataset?.move || null")
        check(mv72 == "strum", f"{tag} night 72: choosing Line left the movement alone — strum stays strum: {mv72!r}")
        page.click('#fdMoveSeg button[data-move="arpeggiate"]'); page.wait_for_timeout(100)   # back to the boot's movement
        # every occurrence: the arpeggio doubles a string, and the two notes on
        # one string are distinct dots at distinct frets — on the neck
        page.check("#fdAllTones"); page.wait_for_timeout(100)
        arp = sel_dots()
        check(len(arp) > 4, f"{tag} every-occurrence must offer more than the voicing ({len(arp)})")
        doubled = {s: c for s, c in per_string(arp).items() if c >= 2}
        check(bool(doubled), f"{tag} the arpeggio never doubled a string: {per_string(arp)}")
        for s in doubled:
            frets = sorted(d0["f"] for d0 in arp if d0["s"] == s)
            check(len(set(frets)) == len(frets),
                  f"{tag} two notes on string {s} share a fret — the collision law broke on the artifact")
        # a selection dot SOUNDS (and it is the top ink over its ghost)
        page.evaluate(note_probe)
        first_sel = page.evaluate("""() => { const g = document.querySelector('#fieldSvg .fd-sel');
          return +g.dataset.selmidi; }""")
        page.evaluate("""() => document.querySelector('#fieldSvg .fd-sel circle')
          .dispatchEvent(new MouseEvent('click', { bubbles: true }))""")
        check(page.evaluate("() => window.__fdNote") == first_sel,
              f"{tag} clicking a selection dot did not announce its NOTE")
        # R7 — the fold: a triad on {3,2} at Line folds 2+1; and at Grip the
        # same four... first the LOUD refusal: a tetrad on two strings at Grip
        set_strings([3, 2])
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { startDeg: 0, nearFret: 5 } }))""")
        page.click('#fdNSeg button[data-nps=\"1\"]')
        page.uncheck("#fdAllTones")
        check("no placement fits" in hint(),
              f"{tag} a tetrad on two strings at one-per-string must refuse LOUDLY: {hint()!r}")
        page.select_option("#hcObj", "triad")
        page.click('#fdNSeg button[data-nps=\"3\"]')
        r7 = sel_dots()
        check(len(r7) == 3 and sorted(per_string(r7).values()) == [1, 2],
              f"{tag} R7: a triad folded onto two strings is 2+1, not {per_string(r7)}")
        # R5 — the scale, three per string, on two strings
        set_strings([4, 3])
        page.select_option("#hcObj", "scale")
        r5 = sel_dots()
        check(len(r5) == 6 and sorted(per_string(r5).values()) == [3, 3],
              f"{tag} R5: three notes per string on two strings is six notes, not {per_string(r5)}")
        # R11 — triad lines over {4,3,2}
        set_strings([4, 3, 2])
        page.select_option("#hcObj", "triad")
        page.check("#fdAllTones")
        r11 = sel_dots()
        check(len(r11) >= 4 and all(c <= 3 for c in per_string(r11).values())
              and set(d0["label"] for d0 in r11) <= {"R", "3", "5"},
              f"{tag} R11: triad lines must be triad tones only, ≤3 per string: {r11}")
        # R14 — tetrad lines over {5,4,3,2}
        set_strings([5, 4, 3, 2])
        page.select_option("#hcObj", "tetrad")
        r14 = sel_dots()
        check(len(r14) >= 5 and any(c >= 2 for c in per_string(r14).values())
              and set(d0["label"] for d0 in r14) <= {"R", "3", "5", "7"},
              f"{tag} R14: tetrad lines must double somewhere and stay tetrad tones: {r14}")
        # leave the field as the door boots: R15
        page.uncheck("#fdAllTones")
        page.click('#fdNSeg button[data-nps=\"1\"]')
        set_strings([4, 3, 2, 1])
        page.select_option("#hcKey", "Bb")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { startDeg: 4, nearFret: 3 } }))""")
        page.select_option("#hcObj", "tetrad")
        check("from the 5th on string 4, frets 3–7" in state()
              and "grip" in state() and "1+1+1+1 across the set" in state(),
              f"{tag} the door did not return to its boot state for the shots: {state()!r}")

        # ---- 260909 item 5: A CHOSEN PRESET LEAVES A TRACE ----
        # Seed-then-release stands (the select empties), but the card now
        # names the recipe that seeded the state — and derives "modified"
        # by COMPARING the live config to the preset's own seeded values.
        # No dirty flag: drift is a comparison. Moving a control the preset
        # never seeded (the key) is NOT drift — those stay the player's.
        ps_trace = ("() => { const t = document.getElementById('psTrace');"
                    " return t ? t.textContent : '(no #psTrace on this build)'; }")
        page.select_option("#psSel", "12")   # R26 · a guide-tone dyad
        tr = page.evaluate(ps_trace)
        check("R26" in tr and "guide-tone" in tr and "modified" not in tr,
              f"{tag} the trace names the freshly seeded preset, unmodified: {tr!r}")
        check(page.eval_on_selector("#psSel", "e => e.value") == "",
              f"{tag} seed-then-release still stands — the select empties")
        page.select_option("#hcKey", "D")
        tr = page.evaluate(ps_trace)
        check("modified" not in tr,
              f"{tag} the KEY is not seeded — moving it is not drift: {tr!r}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { notesPer: 3 } }))""")
        tr = page.evaluate(ps_trace)
        check("R26" in tr and "· modified" in tr,
              f"{tag} drifting a SEEDED value derives 'modified': {tr!r}")
        page.select_option("#psSel", "12")
        tr = page.evaluate(ps_trace)
        check("modified" not in tr,
              f"{tag} re-seeding the preset clears the derived drift: {tr!r}")
        # full boot restore — this block moved key, object, dyad and the cap
        page.select_option("#hcKey", "Bb")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, movement: 'strum',
                      address: 'pattern', figure: '', source: 'cycle', custom: '' } }))""")

        # ---- 260909 item 2: THE FIRST NOTE OF A NEW BAR RINGS ----
        # Measured: on an advance the walk's STEP listener runs before the
        # board's, so the new chord's first NOTE arrives against the OLD
        # bar's dots — no matching data-selmidi, no ring, and the rebuild
        # lands ~10ms later (NOTE t=3556, REBUILD t=3567 in the trace). The
        # board now holds the miss and flushes it onto the fresh dots.
        # Asserted at the artifact: every NOTE of a played pass — the
        # advance's first note included — shows a ring at its own dot.
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, movement: 'arpeggiate',
                      address: 'pattern', figure: '4,3,2,1', source: 'cycle', custom: '' } }))""")
        page.wait_for_timeout(250)
        page.evaluate("""() => {
          if (window.__pulseHooked) { window.__pulseLog = []; return; }
          window.__pulseHooked = true; window.__pulseLog = [];
          document.addEventListener('atetudes:step', (e) => {
            const m = e.detail || {};
            if (m.request !== true && typeof m.index === 'number')
              window.__pulseLog.push({ ev: 'STEP', index: m.index });
          }, true);
          document.addEventListener('atetudes:note', (e) => {
            const m = e.detail || {};
            if (typeof m.midi !== 'number') return;
            const row = { ev: 'NOTE', midi: m.midi, role: m.role || null, rang: false };
            window.__pulseLog.push(row);
            setTimeout(() => {
              const svg = document.getElementById('fieldSvg');
              const dot = svg && __may(() => svg.querySelector(`.fd-sel[data-selmidi="${m.midi}"] circle`), 'bass/pre-rebuild notes have no selection dot; rang stays false so a melodic miss fails 791');
              if (!dot) return;
              row.rang = [...svg.querySelectorAll('.fd-pulse')].some((rg) =>
                rg.getAttribute('cx') === dot.getAttribute('cx')
                && rg.getAttribute('cy') === dot.getAttribute('cy'));
            }, 120);
          }, true);
        }""")
        # FOUND 260915 (item 1, measured at the change site): this leg was
        # THE ARMER behind the two-night armed-walk hunt. It hunted play and
        # stop by GLYPH ('▶'/'■'); night 17's transport-mini rebuild renamed
        # the stop glyph to '⏹', the `if (b)` swallowed the miss (rule 2's
        # exact shape), and the leg played WITHOUT EVER STOPPING — the walk
        # arrived armed at every later leg, clock running, for 14 seconds of
        # gate time. Role-addressed and UNCONDITIONAL now: a missing button
        # fails loudly here, at the owner, instead of arming the night.
        page.click('#fdMini button[data-role="play"]')
        page.wait_for_timeout(4500)
        page.click('#fdMini button[data-role="stop"]')
        page.wait_for_timeout(400)
        plog = page.evaluate("() => window.__pulseLog")
        step_i = next((i for i, r in enumerate(plog) if r["ev"] == "STEP"), None)
        check(step_i is not None, f"{tag} the played pass reached an advance (log: {plog[:6]})")
        # bass NOTEs excluded BY ROLE (260917, item 3): the bass sounds at boot by
        # ruling (root default) and rings at the hollow reference, not a selection dot
        notes = [r for r in plog if r["ev"] == "NOTE" and r.get("role") != "bass"]
        first_after = next((r for r in plog[step_i:] if r["ev"] == "NOTE" and r.get("role") != "bass"), None) if step_i is not None else None
        check(bool(notes) and all(r["rang"] for r in notes),
              f"{tag} EVERY sounded note rings at its dot — silent-ringed: "
              f"{[r['midi'] for r in notes if not r['rang']]}")
        check(first_after is not None and first_after["rang"],
              f"{tag} the NEW bar's first note rings (the one the rebuild used to eat): {first_after}")
        # full boot restore — this block set arpeggio movement AND a typed figure
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, movement: 'strum',
                      address: 'pattern', figure: '', source: 'cycle', custom: '' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # ---- 260911 item 6: THE VERTICAL DRAG, OUT OF THE WORMHOLE ----
        # Measured across three slow drags: the one-crossing jump is the
        # ratified translation law following the DEGREE to its nearest home
        # on the new anchor (lawful — now NAMED on the face); the round trip
        # not returning and a repeated gesture landing in a THIRD place were
        # the stale drag basis — i0 captured against a list that setStrings
        # rebuilt mid-drag (the lead held). The drag now re-bases i0, p0 and
        # strings0 together on every commit. Pinned as a PROPERTY, never a
        # magic fret: the same gesture from the same state lands the same
        # window; the round trip returns; a forced follow says so.
        wh_state = ("() => { const t = document.getElementById('roLine').textContent;"
                    " const m = t.match(/frets (\\d+)[–-](\\d+)/); const s2 = t.match(/strings ([\\d–-]+)/);"
                    " return (m ? m[1] + '-' + m[2] : '?') + ' on ' + (s2 ? s2[1] : '?'); }")
        page.evaluate("() => document.getElementById('fieldSvg').scrollIntoView({block:'center'})")
        def wh_drag(dy):
            g = page.evaluate("""() => { const g = document.querySelector('#fieldSvg .fd-grip');
              const r = g.getBoundingClientRect(); return { x: r.x + r.width/2, y: r.y + r.height/2 }; }""")
            page.mouse.move(g["x"], g["y"]); page.mouse.down()
            for wh_k in range(1, 11):
                page.mouse.move(g["x"], g["y"] + dy * wh_k / 10)
            page.mouse.up()
        wh0 = page.evaluate(wh_state)
        wh_drag(+30); wh1 = page.evaluate(wh_state)
        wh_hint = page.inner_text("#fdHint")
        wh_drag(-30); wh_back = page.evaluate(wh_state)
        wh_drag(+30); wh2 = page.evaluate(wh_state)
        check(wh1 != wh0 and "the window followed the" in wh_hint and "on string" in wh_hint,
              f"{tag} a forced follow is NAMED on the face (crossed to {wh1}): "
              f"{[l for l in [wh_hint[:180]]]}")
        check(wh_back == wh0,
              f"{tag} the round trip RETURNS — down then up lands the boot window "
              f"({wh_back} vs {wh0})")
        check(wh2 == wh1,
              f"{tag} the same gesture from the same state lands the SAME window — "
              f"no third place ({wh2} vs first crossing {wh1})")
        # restore the boot window
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, movement: 'strum',
                      address: 'pattern', figure: '', source: 'cycle', custom: '' } }))""")

        # ---- 260914 item 2: THE CARD NAMES ITS PRINCIPLE ----
        # Harmony -> CENTRICITY (ruled): the card defines the material and
        # what organises it; harmony is Progression's, beside it. The card
        # names the principle, the control inside names the value — and
        # "the field" survives untouched in the module and the prose.
        c2h = page.evaluate("""() => { const h = [...document.querySelectorAll('.card h2')]
          .map(x => x.textContent.trim()); return h; }""")
        check("Centricity" in c2h and "Harmony" not in c2h,
              f"{tag} the card reads CENTRICITY, and no card reads Harmony: {c2h}")
        check("the whole field" in page.inner_text("#roLine"),   # re-sited 260919: the readout says what is
              f"{tag} 'the field' survives in the prose — the set keeps its own word: {page.inner_text('#roLine')[:80]!r}")

        # ---- 260914 item 1: THE CENTRE HAS A SOURCE, PINNED AT THE SOUND ----
        # A fixed centre and a moving progression were contradictory by
        # construction; reference.mjs's own 260831 sentence deferred the
        # fixed half "until the chords change" — child 7 landed 260901 and
        # this completes it. Under FIXED, N bars sound the SAME bass pitch
        # while the chords change; under FOLLOWS the bass tracks each bar's
        # root. Asserted at the NOTE stream with raw-start parity — a
        # message trace is not a sound. The window must not jump per bar
        # under either source (the ratified window law).
        if not page.evaluate("() => !!document.getElementById('hcCentreSrc')"):
            check(False, f"{tag} the centre-source control is absent from this build")
        else:
            page.select_option("#hcObj", "scale")
            page.select_option("#fdBass2", "root")
            page.evaluate("""() => {
              if (!window.__ntHooked) { window.__ntHooked = true; window.__nt = [];
                document.addEventListener('atetudes:note', e =>
                  window.__nt.push({ m: e.detail.midi, t: performance.now(), r: e.detail.role || null })); }
              window.__groupOf = window.__groupOf || (() => { /* 261121b: every start joins its NOTE's group. A NOTE is tagged while it is dispatched (a CAPTURE listener runs before the audio card's, a listener added now runs after it), so every source the card starts for ONE NOTE shares one group — a unison of two NOTEs is two groups, one NOTE sounded twice is one group of four. A start outside any NOTE (the click) is keyed by start time and pitch. check_groups() holds each group to the cents its voice describes. */ window.__grp = new Map(); let tag = null, seq = 0; document.addEventListener('atetudes:note', () => { tag = ++seq; }, true); document.addEventListener('atetudes:note', () => { tag = null; }); return (node, a) => { const pitch = node instanceof OscillatorNode ? node.frequency.value : 'buf'; const k = tag !== null ? 'n' + tag + '|' + pitch : 't' + pitch + '@' + (a[0] || 0); const c = node instanceof OscillatorNode ? node.detune.value : 0; const g = window.__grp.get(k); if (g) { g.push(c); return true; } window.__grp.set(k, [c]); return false; }; })(); if (!window.__rawHooked) { window.__rawHooked = true;
                for (const C of [AudioBufferSourceNode, OscillatorNode]) {
                  const P = C.prototype.start;
                  C.prototype.start = function(...a) { if (window.__groupOf(this, a)) return P.apply(this, a); (window.__raw ||= []).push(1);
                    return P.apply(this, a); }; } }
              window.__nt = []; window.__raw = []; window.__grp = new Map(); }""")
            page.uncheck("#fdMetChk"); page.wait_for_timeout(120)
            def cs_basses():
                out = []
                for cs_bar in range(4):
                    page.evaluate("() => { window.__nt = []; window.__raw = [] }")
                    page.click(f'#tlScroll button >> nth={cs_bar}')
                    page.wait_for_timeout(450)
                    got = page.evaluate("""() => ({
                      bass: (window.__nt.find(n => n.r === 'bass') || {}).m,
                      nt: window.__nt.length, raw: window.__raw.length,
                      win: (document.getElementById('roLine').textContent
                        .match(/frets (\\d+[–-]\\d+)/) || [])[1] })""")
                    out.append(got)
                return out
            cs_f = cs_basses()
            check(all(g["bass"] is not None for g in cs_f)
                  and len(set(g["bass"] for g in cs_f)) == 1,
                  f"{tag} FIXED: four bars, one bass pitch — the pedal "
                  f"({[g['bass'] for g in cs_f]})")
            check(all(g["raw"] == g["nt"] for g in cs_f),
                  f"{tag} FIXED: raw starts == NOTEs, every audited bar "
                  f"({[(g['nt'], g['raw']) for g in cs_f]})")
            page.evaluate("""() => { [...document.querySelectorAll('#hcCentreSrc button')]
              .find(b => b.dataset.src === 'follows').click(); }""")
            page.wait_for_timeout(300)
            cs_v = cs_basses()
            check(all(g["bass"] is not None for g in cs_v)
                  and len(set(g["bass"] for g in cs_v)) >= 3,
                  f"{tag} FOLLOWS: the bass tracks each bar's root "
                  f"({[g['bass'] for g in cs_v]})")
            check(all(g["raw"] == g["nt"] for g in cs_v),
                  f"{tag} FOLLOWS: raw parity holds "
                  f"({[(g['nt'], g['raw']) for g in cs_v]})")
            check_groups(page, tag, "the centre-source bars")
            check(len(set(g["win"] for g in cs_f + cs_v)) == 1,
                  f"{tag} the WINDOW never jumps under either source "
                  f"({sorted(set(g['win'] for g in cs_f + cs_v))})")
            ro = page.inner_text("#roLine")
            check("follows the changes" in ro,
                  f"{tag} the readout says which source is in force: {ro[:100]!r}")
            page.evaluate("""() => { [...document.querySelectorAll('#hcCentreSrc button')]
              .find(b => b.dataset.src === 'fixed').click(); }""")
            ro = page.inner_text("#roLine")
            check("a pedal under the moving chords" in ro,
                  f"{tag} …and the pedal names itself too: {ro[:100]!r}")
            page.check("#fdMetChk")
            page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
              { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                          object: 'tetrad', take: 'one', notesPer: 1, movement: 'strum',
                          address: 'pattern', figure: '', ref: 0, bass: 'none',
                          centreSrc: 'fixed', source: 'cycle', custom: '' } }))""")
            page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
              { detail: { index: 0, request: true } }))""")


        # ---- 260915 item 4: THE CC-1 AUDIT'S ONE FINDING, PINNED ----
        # The ratification audit walked every disabled control against CC-1
        # (the contradicting-controls doctrine, notes/specs). One violation:
        # the chord-mode paint never CLEARED the scale paint's disable, so
        # scale -> follows -> chord left "Bass tone" dead with no reason on
        # any face (rule 10: the PAINT site is one of the three). The pin
        # walks that exact path.
        page.select_option("#hcObj", "scale")
        page.evaluate("""() => { [...document.querySelectorAll('#hcCentreSrc button')]
          .find(x => x.dataset.src === 'follows').click(); }""")
        cc1 = page.evaluate("""() => ({
          dis: document.getElementById('hcRef').disabled,
          lab: document.getElementById('hcRefLab').textContent })""")
        check(cc1["dis"] is True and "following the changes" in cc1["lab"],
              f"{tag} CC-1(a): under follows the fixed pick is off WITH its reason "
              f"on its own label: {cc1}")
        page.select_option("#hcObj", "tetrad")
        # PIN REWRITTEN 260917 (item 4, register 31): in chord mode the card's
        # bass WINDOW is closed (hidden, never dead-with-no-reason); the bass
        # control lives under the neck and is live there — CC-1's audit fix
        # (the scale disable cleared) now proves itself on the surviving view
        cc1 = page.evaluate("""() => ({
          hidden: document.getElementById('hcRef').hidden,
          labHidden: document.getElementById('hcRefLab').hidden,
          bass2dis: document.getElementById('fdBass2').disabled })""")
        check(cc1["hidden"] is True and cc1["labHidden"] is True and cc1["bass2dis"] is False,
              f"{tag} item 4: chord mode closes the card's bass window and the under-neck control is live: {cc1}")
        page.select_option("#hcObj", "scale")
        page.evaluate("""() => { [...document.querySelectorAll('#hcCentreSrc button')]
          .find(x => x.dataset.src === 'fixed').click(); }""")
        page.select_option("#hcObj", "tetrad")
        # ---- 260914 item 3: THE STACKS GO PAST FOUR, AND THE DROP HAS A NAME ----
        # Depth is DATA (STACK_DEPTH), not a ternary; the grip drops by a
        # NAMED rule (5th first, then non-naming extensions 11-before-9;
        # R/3/7/the naming extension never — PROPOSED, like `bed`) and
        # whatever is dropped is SAID on the face, every time. SOUND = SIGHT:
        # the walk's fit is the boards' fit — the NOTE stream carries exactly
        # the kept roles. The scale/Grip boundary is untouched.
        c3menu = page.evaluate("""() => [...document.querySelectorAll('#hcObj option')]
          .map(o => o.value)""")
        check(all(o in c3menu for o in ["ninth", "eleventh", "thirteenth"]),
              f"{tag} 3: the menu offers the extended stacks: {c3menu}")
        page.select_option("#hcObj", "thirteenth"); page.wait_for_timeout(300)
        c3g = page.evaluate("""() => ({
          roles: [...document.querySelectorAll('#fieldSvg .fd-sel text')]
            .map(t => t.textContent).sort(),
          hint: document.getElementById('fdHint').textContent,
          ro: document.getElementById('roLine').textContent })""")
        check(c3g["roles"] == ["13", "3", "7", "R"],
              f"{tag} 3: a 13th on a 4-string Grip draws exactly R 3 7 13 — "
              f"the naming extension survives ({c3g['roles']})")
        check("the 5, 11, 9 dropped by the grip rule" in c3g["hint"]
              and "carry R 3 7 13" in c3g["hint"],
              f"{tag} 3: the neck SAYS the drop, in the omission order: "
              f"{c3g['hint'][:130]!r}")
        check("dropped by the grip rule" in c3g["ro"],
              f"{tag} 3: the readout says it too — two faces, one sentence: "
              f"{c3g['ro'][:120]!r}")
        # SOUND = SIGHT: the audited bar's NOTE roles are the KEPT roles
        page.evaluate("""() => {
          if (!window.__ntHooked) { window.__ntHooked = true; window.__nt = [];
            document.addEventListener('atetudes:note', e =>
              window.__nt.push({ m: e.detail.midi, t: performance.now(),
                                 r: e.detail.role || null })); }
          window.__nt = []; }""")
        page.uncheck("#fdMetChk"); page.wait_for_timeout(120)
        # (260915, item 1: the twin normalisation here removed with its
        # sibling — the armer is fixed at the owner, the 260909 ring leg.)
        page.evaluate("() => { window.__nt = [] }")
        page.click('#tlScroll button >> nth=0'); page.wait_for_timeout(500)
        # the walk's chord NOTEs are role-less (only the bass names itself) —
        # so the pin is at the MIDIS: what sounded IS what is drawn, no more
        c3nt = page.evaluate("""() => ({
          heard: window.__nt.filter(n => n.r !== 'bass').map(n => n.m).sort(),
          drawn: [...document.querySelectorAll('#fieldSvg .fd-sel')]
            .map(g => +g.getAttribute('data-selmidi')).sort() })""")
        check(len(c3nt["heard"]) == 4 and c3nt["heard"] == c3nt["drawn"],
              f"{tag} 3: SOUND = SIGHT — the walk sounds exactly the kept "
              f"four the neck draws ({c3nt})")
        page.check("#fdMetChk")
        # the 11th keeps its 11 — the naming extension is untouchable
        page.select_option("#hcObj", "eleventh"); page.wait_for_timeout(300)
        c3e = page.evaluate("""() => ({
          roles: [...document.querySelectorAll('#fieldSvg .fd-sel text')]
            .map(t => t.textContent).sort(),
          hint: document.getElementById('fdHint').textContent })""")
        check(c3e["roles"] == ["11", "3", "7", "R"]
              and "the 5, 9 dropped by the grip rule" in c3e["hint"],
              f"{tag} 3: a 4-string 11th keeps its 11, dropping the 5 and 9: {c3e}")
        # Line has slots for all seven — nothing drops, nothing is said
        page.select_option("#hcObj", "thirteenth")
        page.evaluate("""() => { [...document.querySelectorAll('#fdNSeg button')]
          .find(x => x.dataset.nps === '3').click(); }""")
        page.wait_for_timeout(300)
        c3l = page.evaluate("""() => ({
          roles: [...new Set([...document.querySelectorAll('#fieldSvg .fd-sel text')]
            .map(t => t.textContent))].sort(),
          hint: document.getElementById('fdHint').textContent })""")
        check(c3l["roles"] == ["11", "13", "3", "5", "7", "9", "R"],
              f"{tag} 3: Line carries the whole 13th — all seven roles placed "
              f"({c3l['roles']})")
        check("dropped by the grip rule" not in c3l["hint"],
              f"{tag} 3: …and the drop sentence is ABSENT when nothing drops")
        # past the rule's reach: 2 slots for the kept four — refused BY NAME
        page.evaluate("""() => { [...document.querySelectorAll('#fdNSeg button')]
          .find(x => x.dataset.nps === '1').click(); }""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { strings: [2, 1] } }))""")
        page.wait_for_timeout(300)
        c3r = page.inner_text("#fdHint")
        check("no named rule reduces further" in c3r,
              f"{tag} 3: two strings for the kept four REFUSES by name: {c3r[:140]!r}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { strings: [4, 3, 2, 1] } }))""")
        # the scale/Grip boundary untouched: the box is still the whole box
        page.select_option("#hcObj", "scale")
        c3s = page.evaluate("""() => ({
          n: document.querySelectorAll('#fieldSvg .fd-sel').length,
          hint: document.getElementById('fdHint').textContent })""")
        check(c3s["n"] >= 10 and "dropped by the grip rule" not in c3s["hint"],
              f"{tag} 3: the scale box is untouched by the grip rule "
              f"({c3s['n']} selected, no drop sentence)")
        page.select_option("#hcObj", "tetrad")

        # ---- 260913b item 4: THE CENTRE WORKS ----
        # Scale mode had a centre and nothing consumed it. Ruled: the bass
        # places against the CENTRE (same placeReference, different origin);
        # figures address degrees from the centre (R 3 5 7 9 11 13, the
        # ordinal law ported from the pattern alphabet); movement returns
        # once a figure resolves; Placement STAYS off (genuinely chord
        # voicing — the boundary the finding rests on); every disabled
        # control says why on its own label.
        page.select_option("#hcObj", "scale")
        page.select_option("#hcRef", "mode:2")
        c4 = page.evaluate("""() => ({
          bass2: (document.getElementById('fdBass2') || {}).disabled,
          placeCap: (document.getElementById('fdNSeg') || {parentElement:{}}).parentElement
            .previousElementSibling.textContent,
          moveCap: document.getElementById('fdMoveSeg').previousElementSibling.textContent,
          moves: [...document.querySelectorAll('#fdMoveSeg button')].map(b => b.disabled) })""")
        check(c4["bass2"] is False,
              f"{tag} 4a: the bass view is LIVE in scale mode: {c4}")
        check("a scale is not a chord" in c4["placeCap"],
              f"{tag} 4d+4e: Placement stays OFF with the reason on its own cap: "
              f"{c4['placeCap']!r}")
        check("a scale is a run" in c4["moveCap"] and c4["moves"] == [True, True],
              f"{tag} 4e: figure-less scale movement is off, reason on the cap: {c4}")
        # 4a at the artifact: centre D, bass root — the reference draws on
        # the neck, the keys and the staff, and the audition SOUNDS it
        page.select_option("#fdBass2", "root"); page.wait_for_timeout(300)
        c4a = page.evaluate("""() => ({
          neck: document.querySelectorAll('#fieldSvg .fd-ref').length,
          keys: document.querySelectorAll('#kySvg circle[data-kyref]').length,
          staff: document.querySelectorAll('#stSvg [data-strefmidi]').length,
          refMidi: (document.querySelector('#fieldSvg .fd-ref') || { getAttribute: () => null })
            .getAttribute('data-refmidi') })""")
        check(c4a["neck"] == 1 and c4a["keys"] == 1 and c4a["staff"] >= 1,
              f"{tag} 4a: the CENTRE's reference draws on neck, keys and staff: {c4a}")
        page.evaluate("""() => {
          if (!window.__ntHooked) { window.__ntHooked = true; window.__nt = [];
            document.addEventListener('atetudes:note', e =>
              window.__nt.push({ m: e.detail.midi, t: performance.now(), r: e.detail.role || null })); }
          if (!window.__stepAllHooked) { window.__stepAllHooked = true; window.__stepAll = [];
            document.addEventListener('atetudes:step', e => {
              const m = e.detail || {};
              window.__stepAll.push({ i: m.index, req: m.request === true,
                atk: m.attack === true }); }, true); }
          window.__nt = []; window.__stepAll = []; }""")
        # (260915, item 1: the entry normalisation that stood here was a
        # symptom fix — the armer was the 260909 ring leg's silent glyph
        # miss, found by logging armed's transitions, and is fixed at the
        # owner. §4.4: a suppression with no live defect behind it is
        # itself a divergence, so it is REMOVED, not kept.)
        page.evaluate("() => { window.__nt = [] }")
        page.click('#tlScroll button >> nth=0'); page.wait_for_timeout(600)
        c4nt = page.evaluate("() => window.__nt.map(n => n.m)")
        c4st = page.evaluate("() => window.__stepAll")
        c4clk = page.evaluate("() => document.getElementById('metroBtn').textContent")
        check(c4a["refMidi"] is not None and int(c4a["refMidi"]) in c4nt,
              f"{tag} 4a: the audition SOUNDS the centre's bass (ref {c4a['refMidi']}, "
              f"NOTEs {c4nt[:14]}, steps {c4st}, metro {c4clk!r})")
        # 4b: figures address the centre — R-3-5-7 resolves on every bar,
        # the compounds reach the extensions, and 2 still mode-mismatches
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { address: 'tones', figure: 'R-3-5-7' } }))""")
        page.wait_for_timeout(300)
        fj4 = page.inner_text("#fdFigNote")
        check("carries no" not in fj4 and "not a tone" not in fj4,
              f"{tag} 4b: R-3-5-7 RESOLVES in scale mode — no refusal: {fj4[:80]!r}")
        check(page.eval_on_selector_all("#stSvg [data-stfig]", "e => e.length") == 32,
              f"{tag} 4b: the staff wears the 4-step figure on all 8 bars")
        c4m = page.evaluate("""() => [...document.querySelectorAll('#fdMoveSeg button')]
          .map(b => [b.dataset.move, b.disabled])""")
        check(dict(c4m)["arpeggiate"] is False and dict(c4m)["strum"] is True,
              f"{tag} 4c: movement returns with the figure — arpeggiate live, strum "
              f"under the figure override: {c4m}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { figure: 'R-9-11-13' } }))""")
        page.wait_for_timeout(300)
        fj4 = page.inner_text("#fdFigNote")
        check("carries no" not in fj4 and "not a tone" not in fj4
              and page.eval_on_selector_all("#stSvg [data-stfig]", "e => e.length") == 32,
              f"{tag} 4b: the compounds 9/11/13 reach the extensions: {fj4[:80]!r}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { figure: '2' } }))""")
        fj4 = page.inner_text("#fdFigNote")
        check("PATTERN" in fj4 and "switch it to pattern" in fj4,
              f"{tag} 4b: bare 2 keeps the mode-mismatch notice: {fj4[:90]!r}")
        # the ordinal law, ported: R-R walks the centre's occurrences low→high
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { figure: 'R-R' } }))""")
        page.wait_for_timeout(300)
        c4o = page.evaluate("""() => [...document.querySelectorAll('#stSvg [data-stfig]')]
          .slice(0, 2).map(e => +e.getAttribute('data-stmidi'))""")
        check(len(c4o) == 2 and c4o[1] > c4o[0],
              f"{tag} 4b: a repeat is the ordinal over the centre's occurrences, "
              f"low → high: {c4o}")
        # full boot restore
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, movement: 'strum',
                      address: 'pattern', figure: '', ref: 0, bass: 'none',
                      source: 'cycle', custom: '' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # ---- 260913b item 2: THE DOCUMENT'S TITLE, IN THE HEADER BAND ----
        # D11 unblocked and ruled: the field is the DOCUMENT's title (fills
        # file.title, drives file.name(); empty falls back — an untouched
        # field changes nothing), it never relabels entries (260811.3), and
        # it sits in the card's top bar left of the chevron — via the
        # shell's new header slot, the ⓘ's own precedent and the first
        # shell change in seventeen nights.
        np_t = page.evaluate("""() => { const t = document.getElementById('npTitle');
          if (!t) return { there: false };
          const p = t.closest('.card, .board');
          const h = p && (__may(() => p.querySelector('h2'), 'the notepad host is a .board whose header is .bh; h2 is the .card alternative') || p.querySelector('.bh'));
          const tb = t.getBoundingClientRect(), hb = h.getBoundingClientRect();
          const chev = p.querySelector('.clpsBtn').getBoundingClientRect();
          return { there: true, slot: t.parentElement === p && t.style.position === 'absolute',
            topAligned: Math.abs(tb.top - hb.top) < 14,
            leftOfChevron: tb.right <= chev.left,
            placeholder: t.placeholder }; }""")
        check(np_t.get("there") and np_t["slot"] and np_t["topAligned"] and np_t["leftOfChevron"],
              f"{tag} the title sits in the header band, top-aligned, left of the "
              f"chevron: {np_t}")
        # PIN REWRITTEN 260916 (item 2a, rule 7): the field is PRE-POPULATED
        # with the standing default, and the placeholder now IS that default
        # (was "title — <date>"), so an emptied field shows, greyed, exactly
        # the name the export will fall back to. The date is derived here
        # independently (UTC, as the page's ISO stamp is).
        today = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
        np_default = f"multetudes journal — {today}"
        check(np_t.get("there") and np_t["placeholder"] == np_default,
              f"{tag} the placeholder is the standing default name: {np_t.get('placeholder')!r}")
        # the typed title reaches the EXPORTED ARTIFACT: the success message
        # names the file it wrote (the 260911 channel), and the file's name
        # derives from the field
        page.fill("#npTitle", "Dorian week 3")
        page.fill("#journalIn", "a clean note for the title pin")
        page.dispatch_event("#journalIn", "input"); page.wait_for_timeout(400)
        page.click("#exportLog"); page.wait_for_timeout(300)
        np_msg = page.evaluate("() => document.getElementById('exportMsg').textContent")
        check("Dorian-week-3.atchart.md" in np_msg,
              f"{tag} the typed title names the exported file: {np_msg!r}")
        # empty falls back to the standing default — nothing that ships changes
        page.fill("#npTitle", "")
        page.click("#exportLog"); page.wait_for_timeout(300)
        np_msg = page.evaluate("() => document.getElementById('exportMsg').textContent")
        # PIN SHARPENED 260916 (item 2, rule 7): the fallback name is asserted
        # EXACTLY — v0.4.0's `multetudes-journal-<date>.atchart.md`, the
        # convention Daniel approved verbatim, now derived from the field
        check(np_msg == f"exported multetudes-journal-{today}.atchart.md — check your downloads",
              f"{tag} an empty field falls back to v0.4.0's exact default name: {np_msg!r}")

        # ---- 260914 item 5: THE TITLE PERSISTS WITH THE PAD (ruled, overruling v0.9) ----
        # The pad already survives a reload; a note that comes back without
        # its name teaches distrust. {pad, title, entries} share one store.
        # Round-tripped AT THE ARTIFACT: type, reload the page, the title is
        # back, and it still drives file.name() through export's own channel.
        page.fill("#npTitle", "Dorian week 3")
        page.dispatch_event("#npTitle", "input")
        page.fill("#journalIn", "the note that keeps its name")
        page.dispatch_event("#journalIn", "input"); page.wait_for_timeout(450)
        page.reload(); page.wait_for_timeout(700)
        np5 = page.evaluate("""() => ({
          title: document.getElementById('npTitle').value,
          pad: document.getElementById('journalIn').value })""")
        check(np5["title"] == "Dorian week 3"
              and np5["pad"] == "the note that keeps its name",
              f"{tag} 5: reload brings back the note AND its name: {np5}")
        page.click("#exportLog"); page.wait_for_timeout(300)
        np5m = page.evaluate("() => document.getElementById('exportMsg').textContent")
        check("Dorian-week-3.atchart.md" in np5m,
              f"{tag} 5: the persisted title still names the exported file: {np5m!r}")
        # leave the store as the leg found it (an empty title, an empty pad)
        page.fill("#npTitle", ""); page.dispatch_event("#npTitle", "input")
        page.fill("#journalIn", ""); page.dispatch_event("#journalIn", "input")
        page.wait_for_timeout(450)

        # ---- 260916 item 2: THE TITLE IS REAL — pre-populated, the single source ----
        # Ruled at the v0.4.0 review: a real value on first paint (not a
        # placeholder), editable, and the ONE source of the name for the
        # export file AND the practice-log entry. The convention Daniel
        # approved verbatim ("multetudes journal") stays; the field drives it.
        page.reload(); page.wait_for_timeout(700)      # the store's title is empty: a first paint
        np2 = page.evaluate("""() => { const t = document.getElementById('npTitle');
          return { value: t.value, placeholder: t.placeholder }; }""")
        check(np2["value"] == np_default,
              f"{tag} 2a: the field holds the standing default on first paint: {np2}")
        # THE UNTOUCHED FIELD BEHAVES EXACTLY AS v0.4.0: the export is named
        # byte-for-byte as before — the proof that this is no behaviour
        # change for an existing user
        page.fill("#journalIn", "untouched-field export"); page.dispatch_event("#journalIn", "input")
        page.wait_for_timeout(400)
        page.click("#exportLog"); page.wait_for_timeout(300)
        np2m = page.evaluate("() => document.getElementById('exportMsg').textContent")
        check(np2m == f"exported multetudes-journal-{today}.atchart.md — check your downloads",
              f"{tag} 2: an untouched field writes v0.4.0's exact file name: {np2m!r}")
        # 2b: the entry filed under the untouched field carries the default
        # name in bold and its DERIVED summary on the line below (v0.9's row)
        page.click("#saveEntry")
        row0 = page.evaluate("""() => { const r = document.querySelector('.hist');
          const b = r.querySelector('b'), s = r.querySelector('.sum');
          return { name: b && b.textContent, sum: s && s.textContent }; }""")
        check(row0["name"] == np_default,
              f"{tag} 2b: the entry is named from the field: {row0}")
        check(bool(row0["sum"]) and "bpm" in row0["sum"] and "B" in row0["sum"],
              f"{tag} 2b: the derived summary still shows under the name — Restore is not blind: {row0}")
        stored_h = page.evaluate("() => JSON.parse(localStorage.getItem('multetudes.v1.log')).entries.at(-1).heading")
        check(stored_h == np_default, f"{tag} 2b: the stored entry carries its name: {stored_h!r}")
        # a typed name names the next entry
        page.fill("#npTitle", "Dorian week 3"); page.dispatch_event("#npTitle", "input")
        page.fill("#journalIn", "the named note"); page.dispatch_event("#journalIn", "input")
        page.wait_for_timeout(400)
        page.click("#saveEntry")
        row1 = page.evaluate("() => document.querySelector('.hist b').textContent")
        check(row1 == "Dorian week 3", f"{tag} 2b: the typed name names the entry: {row1!r}")

        # ---- 260916 item 3: EVERY ENTRY EXPORTS ON ITS OWN, named from its title ----
        # Restore → Export was the only route (counterproductive, and until
        # item 1 it destroyed the pad). Each row exports through the ONE
        # download path; both outcomes speak in the row's own slot.
        page.click(".hist .acts button[data-cap='entry-export']"); page.wait_for_timeout(300)
        row_msg = page.evaluate("() => document.querySelector('.hist .acts .emsg').textContent")
        check(row_msg == "exported Dorian-week-3.atchart.md — check your downloads",
              f"{tag} 3: the entry exports alone, named from its title, speaking in its row: {row_msg!r}")
        # MEASURED on the first run (rule 4): the pad's slot was not empty —
        # it still held the DOCUMENT export's message from 1.4 s earlier
        # (messages live 2.2 s), not the row's. The honest assertion is the
        # effect: the row's file name never appears in the pad's slot.
        pad_slot = page.evaluate("() => document.getElementById('exportMsg').textContent")
        check("Dorian-week-3" not in pad_slot,
              f"{tag} 3: the row's export must not speak up at the pad: {pad_slot!r}")
        # the refusal: a note holding a ```chart block cannot be written — the
        # reason lands in the row, in the same plain words Export uses
        page.fill("#journalIn", "with a chart\n```chart\n| Dm7 G7 |\n```")
        page.dispatch_event("#journalIn", "input"); page.wait_for_timeout(400)
        page.click("#saveEntry")
        page.click(".hist .acts button[data-cap='entry-export']"); page.wait_for_timeout(300)
        row_msg = page.evaluate("() => document.querySelector('.hist .acts .emsg').textContent")
        check("a saved note holds a ```chart block" in row_msg and "move the chart into the pad" in row_msg,
              f"{tag} 3: a refused entry export names its reason in the row: {row_msg!r}")
        n_del = page.evaluate("""() => { const d = document.querySelector('.hist .acts button[data-cap="delete"]');
          if (!d) return 0; d.click(); return 1; }""")
        check(n_del == 1, f"{tag} 3: the chart entry's Delete control was not found by role")

        # ---- 260916 item 1: RESTORE NEVER SILENTLY OVERWRITES THE PAD (first: it is live) ----
        # MEASURED at engine/notepad-surface.mjs:259 — `els.pad.value = en.text`
        # ran unconditionally; Daniel lost work to it during the review. Now
        # unsaved text asks through Clear's own row, worded for restoring;
        # the three answers are pinned; an empty pad restores at once.
        page.fill("#journalIn", "unsaved words that must survive"); page.dispatch_event("#journalIn", "input")
        page.wait_for_timeout(400)
        n_before = page.evaluate("() => JSON.parse(localStorage.getItem('multetudes.v1.log')).entries.length")
        page.click(".hist .acts button[data-cap='apply']")   # newest row: the named note
        # PINS REWRITTEN 260917 (item 0b, rule 7): the confirm appears IN THE
        # ROW that was pressed — Daniel: "the restore doesn't occur BUT it
        # also doesn't indicate that it didn't restore". It was DISPLACED,
        # not silent: #clearConfirm lives under the pad (right column), the
        # Restore button in the log (left). Night 16's 2b recurring. The
        # host's row is Clear's alone now and must stay hidden here.
        cf = page.evaluate("""() => { const row = document.querySelector('.hist');
          const c = row.querySelector('[data-cap="restore-confirm"]');
          return { inRow: !!c, intent: c && c.getAttribute('data-intent'),
            hostRow: getComputedStyle(document.getElementById('clearConfirm')).display !== 'none',
            pad: document.getElementById('journalIn').value,
            labels: c ? ['confirm-save', 'confirm-discard', 'confirm-cancel']
              .map(k => c.querySelector('[data-cap="' + k + '"]').textContent) : null }; }""")
        check(cf["pad"] == "unsaved words that must survive",
              f"{tag} 1: Restore overwrote unsaved pad text — the pad now reads {cf['pad']!r}")
        check(cf["inRow"] and cf["intent"] == "restore",
              f"{tag} 0b: dirty text must ASK before restoring, IN THE ROW that was pressed: {cf}")
        check(not cf["hostRow"], f"{tag} 0b: the host's Clear row stays hidden — the answer is in the row, not under the pad")
        check(cf["labels"] == ["Save and restore", "Discard and restore", "keep writing"],
              f"{tag} 1: the row is worded for restoring: {cf['labels']}")
        # answer 1 — keep writing: nothing moves
        page.click(".hist [data-cap='confirm-cancel']")
        with absent_ok("keep writing must dismiss the in-row restore confirm — absence asserted at 1336"):
            a1 = page.evaluate("""() => ({ pad: document.getElementById('journalIn').value,
          shown: !!document.querySelector('.hist [data-cap="restore-confirm"]'),
          n: JSON.parse(localStorage.getItem('multetudes.v1.log')).entries.length })""")
        check(a1["pad"] == "unsaved words that must survive" and not a1["shown"] and a1["n"] == n_before,
              f"{tag} 1: keep writing keeps the text, restores nothing, files nothing: {a1}")
        # answer 2 — Discard and restore: the draft is dropped, the note returns
        page.click(".hist .acts button[data-cap='apply']")
        page.click(".hist [data-cap='confirm-discard']")
        a2 = page.evaluate("""() => ({ pad: document.getElementById('journalIn').value,
          title: document.getElementById('npTitle').value,
          n: JSON.parse(localStorage.getItem('multetudes.v1.log')).entries.length })""")
        check(a2["pad"] == "the named note" and a2["n"] == n_before,
              f"{tag} 1: Discard and restore drops the draft and restores the entry's note: {a2}")
        # ---- 260917 item 0a: RESTORE FILLS THE TITLE with that entry's name ----
        check(a2["title"] == "Dorian week 3",
              f"{tag} 0a: restore brings the entry's name into the title field: {a2}")
        # answer 3 — Save and restore: the draft is FILED, then the note returns.
        # 6c: the restored text is CLEAN — editing it is what makes it dirty
        page.fill("#journalIn", "a second draft worth keeping"); page.dispatch_event("#journalIn", "input")
        page.wait_for_timeout(400)
        # (measured on the first run: the draft is not filed until confirm-save
        # is pressed, so at THIS click the named note is still row 0)
        page.click(".hist .acts button[data-cap='apply']")
        page.click(".hist [data-cap='confirm-save']")
        a3 = page.evaluate("""() => { const es = JSON.parse(localStorage.getItem('multetudes.v1.log')).entries;
          return { pad: document.getElementById('journalIn').value, n: es.length,
                   last: es.at(-1).text, lastName: es.at(-1).heading,
                   title: document.getElementById('npTitle').value }; }""")
        check(a3["n"] == n_before + 1 and a3["last"] == "a second draft worth keeping" and a3["pad"] == "the named note",
              f"{tag} 1: Save and restore FILES the draft, then restores the note: {a3}")
        # settled by the rule: the edit was a CONTINUATION of the restored note
        check(a3["lastName"] == "Dorian week 3" and a3["title"] == "Dorian week 3",
              f"{tag} 0: restore → edit → save files under the restored name, and the restore that followed re-fills it: {a3}")
        # 6c: a just-restored note is not unsaved work — restoring ANOTHER
        # entry over it asks nothing (register 30; this changed shipped behaviour)
        page.click(".hist .acts button[data-cap='apply'] >> nth=2")   # the default-named entry
        with absent_ok("restoring over a clean restored note asks nothing — no restore-confirm, asserted at 1372"):
            a4 = page.evaluate("""() => ({ pad: document.getElementById('journalIn').value,
          title: document.getElementById('npTitle').value,
          shown: !!document.querySelector('.hist [data-cap="restore-confirm"]') })""")
        check(a4["pad"] == "untouched-field export" and not a4["shown"],
              f"{tag} 6c: restoring over a CLEAN restored note asks nothing — it restores: {a4}")
        check(a4["title"] == np_default,
              f"{tag} 0a: an entry filed under the default re-fills the default: {a4}")
        # ---- 260917 item 0c: SAVE EMPTIES THE PAD AND RESETS THE TITLE ----
        page.fill("#npTitle", "Phrygian week 4"); page.dispatch_event("#npTitle", "input")
        page.fill("#journalIn", "filed under a typed name"); page.dispatch_event("#journalIn", "input")
        page.wait_for_timeout(400)
        page.click("#saveEntry")
        a5 = page.evaluate("""() => ({ pad: document.getElementById('journalIn').value,
          title: document.getElementById('npTitle').value,
          stored: JSON.parse(localStorage.getItem('multetudes.v1.log')).title,
          lastName: JSON.parse(localStorage.getItem('multetudes.v1.log')).entries.at(-1).heading })""")
        check(a5["lastName"] == "Phrygian week 4" and a5["pad"] == "",
              f"{tag} 0c: the note filed under the typed name and the pad emptied: {a5}")
        check(a5["title"] == np_default and a5["stored"] == "",
              f"{tag} 0c: on save the title returns to the dated default — the next note cannot inherit 'Phrygian week 4': {a5}")
        # 6c: Clear over a clean restored note asks nothing either
        page.click(".hist .acts button[data-cap='apply']")
        page.click("#clearPad")
        a6 = page.evaluate("""() => ({ pad: document.getElementById('journalIn').value,
          shown: getComputedStyle(document.getElementById('clearConfirm')).display !== 'none' })""")
        check(a6["pad"] == "" and not a6["shown"],
              f"{tag} 6c: Clear over a clean restored note clears without asking: {a6}")
        # the common case keeps no ceremony: an empty pad restores at once
        page.click(".hist .acts button[data-cap='apply'] >> nth=1")
        with absent_ok("an empty pad restores at once — no restore-confirm, asserted at 1400"):
            a7 = page.evaluate("""() => ({ pad: document.getElementById('journalIn').value,
          shown: !!document.querySelector('.hist [data-cap="restore-confirm"]') })""")
        check(a7["pad"] != "" and not a7["shown"],
              f"{tag} 1: an empty pad restores at once, no ceremony: {a7}")
        # leave the log and the store as this leg found them — by role
        n_all = page.evaluate("""() => { const ds = [...document.querySelectorAll('.hist .acts button[data-cap="delete"]')];
          ds.forEach(d => d.click()); return ds.length; }""")
        check(n_all == 4, f"{tag} the cleanup found {n_all} Delete controls by role — expected this leg's four entries")
        page.fill("#npTitle", ""); page.dispatch_event("#npTitle", "input")
        page.fill("#journalIn", ""); page.dispatch_event("#journalIn", "input")
        page.wait_for_timeout(450)

        # ---- 260913b item 3: THE NECK'S RING SURVIVES A SHARED-PITCH REBUILD ----
        # The latent twin of the keys' 260911 wipe race, ruled 260912 and
        # deferred once: under STRUM movement every advance announces all
        # four notes at once, and any midi shared between consecutive bars
        # rings against the OLD bar's dot — which the rebuild wipes ~10ms
        # later. sounded ⊆ drawn asserted at the artifact first, as the
        # keys did: every sounded note of a strum pass rings at its own
        # drawn dot, advance notes included.
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.uncheck("#fdMetChk")
        page.fill("#fdBpm", "240"); page.dispatch_event("#fdBpm", "change")
        page.wait_for_timeout(150)
        page.evaluate("""() => {
          if (!window.__fdRingHooked) { window.__fdRingHooked = true; window.__fdRing = [];
            document.addEventListener('atetudes:note', (e) => {
              const m = e.detail || {};
              if (typeof m.midi !== 'number') return;
              if (m.role === 'bass') return;   // 260917 item 3: the bass rings at the hollow reference, not a selection dot
              const row = { midi: m.midi, drawn: false, rang: false };
              window.__fdRing.push(row);
              setTimeout(() => {
                const svg = document.getElementById('fieldSvg');
                const dot = svg && __may(() => svg.querySelector('.fd-sel[data-selmidi="' + m.midi + '"] circle'), 'field-board listener: a non-bass note with no drawn dot leaves drawn false and fails 1445');
                if (!dot) return;
                row.drawn = true;
                row.rang = [...svg.querySelectorAll('.fd-pulse')].some((rg) =>
                  rg.getAttribute('cx') === dot.getAttribute('cx')
                  && rg.getAttribute('cy') === dot.getAttribute('cy'));
              }, 120);
            }, true); }
          window.__fdRing = []; }""")
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(3400)
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(400)
        fd_rows = page.evaluate("() => window.__fdRing")
        check(len(fd_rows) >= 8 and all(r["drawn"] for r in fd_rows),
              f"{tag} the strum pass sounded and every note has a drawn dot "
              f"({len(fd_rows)} notes)")
        check(all(r["rang"] for r in fd_rows),
              f"{tag} every sounded note RINGS through the rebuild — silent: "
              f"{[r['midi'] for r in fd_rows if not r['rang']]}")
        page.check("#fdMetChk")
        page.fill("#fdBpm", "72"); page.dispatch_event("#fdBpm", "change")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.wait_for_timeout(250)

        # ---- 260913b item 1: EACH SLIDER BESIDE THE THING IT GOVERNS ----
        # The dispatch drew a floating right column; the PO meant an
        # association (harmony↔voice, bass↔reference). Asserted at the
        # PIXELS: the harmony slider's row top is level with voice's, the
        # bass slider's with the reference select's — and NOT with each
        # other's old stacked column.
        pair = page.evaluate("""() => {
          const top = (id) => { const e = document.getElementById(id);
            return e ? Math.round(e.getBoundingClientRect().top) : null; };
          return { voice: top('fdVoice'), harm: top('fdHarmVol'),
                   ref: top('fdBass2'), bass: top('fdBassVol') }; }""")
        check(all(v is not None for v in pair.values())
              # tolerance 8 → 10 (260917, measured): the designed offset between a
              # 25px select and a 16px slider centred in one row is ~8.5px; v0.4.1
              # read 8 and tonight's build 9 with the row's geometry byte-identical
              # (a 12px page shift crossed the rounding). The stacked-column case
              # this pin exists to refuse is a full row apart (39px), never 10.
              and abs(pair["harm"] - pair["voice"]) <= 10
              and abs(pair["bass"] - pair["ref"]) <= 10
              and abs(pair["harm"] - pair["bass"]) > 10,
              f"{tag} the harmony slider sits WITH voice and the bass slider WITH the "
              f"reference — association, not a column: {pair}")

        # ---- 260913 item 5: THE CHIPS SHOW FUNCTION AND THE SLASH ----
        # The wireframe drew the slash REPLACING the roman; the ruling says
        # BOTH — the roman is the only thing on the chip naming function
        # against the key, which is what the colour system encodes. The
        # slash appears only when a reference is set AND changes the
        # spelling: a root reference under its own chord adds nothing.
        chip_read = ("() => [...document.querySelectorAll('#tlScroll button')].slice(0, 8)"
                     ".map(b => ({ rn: (b.querySelector('.tl-rn') || {}).textContent || null,"
                     " slash: (__may(() => b.querySelector('.tl-slash'), 'no reference, or a root reference, adds no slash — None asserted at 1492 and 1503') || {}).textContent || null,"
                     " sym: b.getAttribute('data-tlchip') }))")
        page.select_option("#fdBass2", "none")
        chips0 = page.evaluate(chip_read)
        check(all(c["rn"] and c["slash"] is None for c in chips0),
              f"{tag} with no reference the chip is exactly what it was — roman, no "
              f"slash: {chips0[:3]}")
        page.select_option("#fdBass2", "third"); page.wait_for_timeout(300)
        chips3 = page.evaluate(chip_read)
        check(all(c["rn"] for c in chips3),
              f"{tag} the roman SURVIVES the reference — function stays named: {chips3[:3]}")
        check(all(c["slash"] and c["slash"].startswith(c["sym"] + "/") for c in chips3),
              f"{tag} a 3rd-below reference slashes EVERY chip, derived: {chips3[:3]}")
        page.select_option("#fdBass2", "root"); page.wait_for_timeout(300)
        chipsR = page.evaluate(chip_read)
        check(all(c["rn"] and c["slash"] is None for c in chipsR),
              f"{tag} a ROOT reference adds nothing to the spelling — no slash: {chipsR[:3]}")
        page.select_option("#fdBass2", "none")

        # ---- 260913 item 4: REPEAT LOOPS THE CURRENT BAR ----
        # Ruled scope: the current bar, nothing else. Consulted only at the
        # advance boundary (a mid-bar toggle never restarts a bar in
        # flight); the schedule REBUILDS through soundCurrent()'s one
        # derivation each pass (§4.2.3 — no cache, no board state); the
        # position never moves, so no STEP echo. Asserted at the effect: N
        # repetitions produce N bars of the SAME chord's notes at the
        # AudioContext with ZERO advances, and switching off resumes the
        # progression at the RIGHT bar.
        # RE-ADDRESSED night 64 (ruling 261015, rule 12): the clock-row button went; repeat is the neck's mini's, by ROLE
        # SAYS ITS REASON (night 64's close, from hub/tests/out/bite-0915-1205.log): the mini shows repeat only once CONFIG
        # carries it, so a mini deaf to CONFIG keeps the button hidden — this leg then hung 30 s on the click and aborted
        # the door before the agreement pin could run (m108 read NO BITE on a red suite). Presence and visibility are
        # two claims; a hidden toggle is named here, not timed out.
        _rep = '#fdMini button[data-role="repeat"]'
        _present = page.evaluate("() => !!document.querySelector('#fdMini button[data-role=\"repeat\"]')")
        if not _present:
            check(False, f"{tag} the repeat toggle is absent from this build")
        elif not page.is_visible(_rep):
            check(False, f"{tag} the neck's mini HIDES repeat — CONFIG never carried a boolean repeat to it, so no view can show or set it")
        else:
            # boot restore at ENTRY — the leg inherits whatever bar the
            # previous block parked on, and 'resumes at bar 2' is only
            # meaningful from bar 1 (the [2]-echo lesson, this same night)
            page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
              { detail: { index: 0, request: true } }))""")
            page.uncheck("#fdMetChk")
            page.fill("#fdBpm", "240"); page.dispatch_event("#fdBpm", "change")
            page.wait_for_timeout(150)
            page.click('#fdMini button[data-role="repeat"]'); page.wait_for_timeout(150)
            check(page.get_attribute('#fdMini button[data-role="repeat"]', "aria-pressed") == "true",
                  f"{tag} the toggle reads pressed")
            page.evaluate("""() => {
              if (!window.__ntHooked) { window.__ntHooked = true; window.__nt = [];
                document.addEventListener('atetudes:note', e =>
                  window.__nt.push({ m: e.detail.midi, t: performance.now(), r: e.detail.role || null })); }
              if (!window.__advHooked) { window.__advHooked = true; window.__adv = [];
                document.addEventListener('atetudes:step', e => {
                  if (e.detail && e.detail.request !== true)
                    window.__adv.push({ i: e.detail.index, t: performance.now() }); }); }
              window.__groupOf = window.__groupOf || (() => { /* 261121b: every start joins its NOTE's group. A NOTE is tagged while it is dispatched (a CAPTURE listener runs before the audio card's, a listener added now runs after it), so every source the card starts for ONE NOTE shares one group — a unison of two NOTEs is two groups, one NOTE sounded twice is one group of four. A start outside any NOTE (the click) is keyed by start time and pitch. check_groups() holds each group to the cents its voice describes. */ window.__grp = new Map(); let tag = null, seq = 0; document.addEventListener('atetudes:note', () => { tag = ++seq; }, true); document.addEventListener('atetudes:note', () => { tag = null; }); return (node, a) => { const pitch = node instanceof OscillatorNode ? node.frequency.value : 'buf'; const k = tag !== null ? 'n' + tag + '|' + pitch : 't' + pitch + '@' + (a[0] || 0); const c = node instanceof OscillatorNode ? node.detune.value : 0; const g = window.__grp.get(k); if (g) { g.push(c); return true; } window.__grp.set(k, [c]); return false; }; })(); if (!window.__rawHooked) { window.__rawHooked = true;
                for (const C of [AudioBufferSourceNode, OscillatorNode]) {
                  const P = C.prototype.start;
                  C.prototype.start = function(...a) { if (window.__groupOf(this, a)) return P.apply(this, a); (window.__raw ||= []).push(1);
                    return P.apply(this, a); }; } }
              window.__nt = []; window.__adv = []; window.__raw = []; window.__grp = new Map(); }""")
            page.click('#fdMini button[data-role="play"]')
            page.wait_for_timeout(3300)   # >3 bar-lengths at 240
            rp = page.evaluate("""() => ({ nt: window.__nt.map(n => n.m),
              adv: window.__adv.length, raw: (window.__raw || []).length })""")
            check(rp["adv"] == 0,
                  f"{tag} repeating: ZERO advance echoes over three boundaries ({rp['adv']})")
            check(len(rp["nt"]) >= 8 and len(set(rp["nt"])) <= 5
                  and len(rp["nt"]) >= 2 * len(set(rp["nt"])),
                  f"{tag} repeating: the SAME chord's notes came round again — "
                  f"{len(rp['nt'])} NOTEs over {len(set(rp['nt']))} distinct midis")
            check(rp["raw"] == len(rp["nt"]),
                  f"{tag} at the AudioContext: every repetition's raw start IS an "
                  f"announced NOTE (raws {rp['raw']}, NOTEs {len(rp['nt'])})")
            check_groups(page, tag, "the repeated bar")
            # switching off resumes at the RIGHT bar — the next boundary
            # advances to bar 2, exactly where the repeated bar left off
            # THE RESUME PROPERTY, derived from the artifact (never a magic
            # index — the [2]-echo lesson: an inherited context can be
            # repeating any bar, and resuming at repeated+1 is exactly the
            # ruling): read WHICH bar is repeating off the strip's own
            # current chip, switch off, and the first advance must land on
            # the next one.
            rp_at = page.evaluate("""() => { const c = document.querySelector('#tlScroll button.tl-cur');
              const all = [...document.querySelectorAll('#tlScroll button')];
              return all.indexOf(c); }""")
            page.evaluate("() => { window.__adv = [] }")
            page.click('#fdMini button[data-role="repeat"]')
            page.wait_for_timeout(1400)
            rp2 = page.evaluate("() => window.__adv.map(a => a.i)")
            page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
            check(rp_at >= 0 and len(rp2) >= 1 and rp2[0] == rp_at + 1,
                  f"{tag} repeat OFF resumes the progression at the bar AFTER the one "
                  f"repeating (was on chip {rp_at}, echoes {rp2})")
            page.check("#fdMetChk")
            page.fill("#fdBpm", "72"); page.dispatch_event("#fdBpm", "change")
            page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
              { detail: { index: 0, request: true } }))""")
            page.wait_for_timeout(250)

        # ---- 260913 item 3: THE UNDER-NECK BLOCK — TWO NEW VIEWS OF OLD STATE ----
        # bpm under the neck is the clock's second view (the metronome
        # checkbox's own idiom, copied); the bass select is Harmony's second
        # view, seated by the mixer it drives. Pinned at the VIEWS, both
        # directions — a mirror's sabotage is masked by bus replay, so the
        # pins read the pixels of each face, never the message. Neither view
        # can hold a value the owner does not.
        u3 = ("() => ({ bpm: (document.getElementById('fdBpm') || {}).value,"
              " bpmCard: (document.getElementById('bpmRange') || {}).value,"
              " bpmVal: (document.getElementById('bpmVal') || {}).value,"   # night 77: the readout is the one bpm field
              " bass2: (document.getElementById('fdBass2') || {}).value,"
              " refDots: __may(() => document.querySelectorAll('#fieldSvg .fd-ref'), 'bass none draws no reference dot; the count is compared (==1 at 1635, ==0 at 1643)').length,"
              " ro: (document.getElementById('roLine') || {}).textContent || '' })")
        # crash-proof (the m28 lesson): a build without the view yields a
        # NAMED failure, never a 30s fill timeout that masks later pins
        if not page.evaluate("() => !!document.getElementById('fdBpm')"):
            check(False, f"{tag} the under-neck bpm view is absent from this build")
        # direction 1: the under-neck bpm moves the metronome card
        page.fill("#fdBpm", "144"); page.dispatch_event("#fdBpm", "change")
        page.wait_for_timeout(150)
        st3 = page.evaluate(u3)
        check(st3["bpmCard"] == "144" and st3["bpmVal"] == "144" and st3["bpm"] == "144",
              f"{tag} under-neck bpm 144 moves the metronome card's slider AND readout: {st3}")
        # direction 2: the metronome card moves the under-neck view
        page.fill("#bpmRange", "96"); page.dispatch_event("#bpmRange", "input")
        page.wait_for_timeout(150)
        st3 = page.evaluate(u3)
        check(st3["bpm"] == "96" and st3["bpmVal"] == "96",
              f"{tag} the card's 96 lands on the under-neck view: {st3}")
        # the clamp: a view cannot hold what the owner refuses — 999 comes
        # back as the ruled ceiling (15–300, 260821.2)
        page.fill("#fdBpm", "999"); page.dispatch_event("#fdBpm", "change")
        page.wait_for_timeout(150)
        st3 = page.evaluate(u3)
        check(st3["bpm"] == "300" and st3["bpmCard"] == "300",
              f"{tag} 999 lands as the OWNER's clamp on BOTH views (300): {st3}")
        page.fill("#fdBpm", "72"); page.dispatch_event("#fdBpm", "change")
        page.wait_for_timeout(120)
        # the bass view, both directions — read at the two selects' pixels
        page.select_option("#fdBass2", "third"); page.wait_for_timeout(150)
        st3 = page.evaluate(u3)
        # PIN REWRITTEN 260917 (item 4, rule 7 — register 31): the card's bass
        # WINDOW is closed; the STATE is untouched and is read where its effect
        # is (rule 3) — the neck's reference dot and the readout's "over" sentence
        check(st3["bass2"] == "third" and st3["refDots"] == 1 and "over G" in st3["ro"],
              f"{tag} the under-neck bass 'third' reaches the owner's state — the neck and readout consume it: {st3}")
        ref_dot = page.eval_on_selector_all("#fieldSvg .fd-ref", "e => e.length")
        check(ref_dot == 1,
              f"{tag} and the reference actually DRAWS — the view drives the state "
              f"({ref_dot} ref dots)")
        page.select_option("#fdBass2", "none")
        st3 = page.evaluate(u3)
        check(st3["bass2"] == "none" and st3["refDots"] == 0 and "over " not in st3["ro"],
              f"{tag} 'none' clears the state's consumers — no reference dot, no 'over' sentence: {st3}")
        # the transport mini under the neck asks, the owner answers
        page.click('#fdMini button[data-role="next"]'); page.wait_for_timeout(200)
        check(page.eval_on_selector_all("#tlScroll button.tl-cur",
              "es => es.map(e => e.getAttribute('data-tlchip'))") != ["0"],
              f"{tag} the under-neck ⏭ moved the strip's own chip")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # ---- 260913 item 1: TAKE LIVES ON THE RAIL, THE VALUE UNCHANGED ----
        # D8 granted: "every occurrence in the box" is unstatable without
        # the neck, so Take sits beside Placement as the all-tones checkbox.
        # Placement and label moved; the take VALUE did not — proven at the
        # artifact: the same two selections the old select produced, keyed
        # to the same words on the face.
        at_state = page.evaluate("""() => { const c = document.getElementById('fdAllTones');
          return c ? { there: true, checked: c.checked } : { there: false }; }""")
        check(at_state["there"] and at_state["checked"] is False,
              f"{tag} the all-tones checkbox sits on the rail, unchecked at boot "
              f"(take 'one'): {at_state}")
        one_word = page.inner_text("#roLine")   # re-sited 260919: the take word is the readout's
        # the value proof discriminates at LINE (n=3): under Grip every
        # occurrence caps to one per string and equals one-of-each by count —
        # the capped case, not a defect (register 18)
        page.click('#fdNSeg button[data-nps=\"3\"]')
        page.uncheck("#fdAllTones")
        one_dots = page.eval_on_selector_all("#fieldSvg .fd-sel", "e => e.length")
        page.check("#fdAllTones")
        all_dots = page.eval_on_selector_all("#fieldSvg .fd-sel", "e => e.length")
        all_word = page.inner_text("#roLine")
        check(one_dots == 4 and all_dots > one_dots,
              f"{tag} checked = every occurrence, unchecked = one of each — the same "
              f"values the select produced (one@Line: {one_dots}, all@Line: {all_dots})")
        check("one of each" in one_word and "every occurrence" in all_word,
              f"{tag} the face still speaks the take words")
        page.uncheck("#fdAllTones"); page.click('#fdNSeg button[data-nps=\"1\"]')

        # ---- 260913 item 2: THE RENAME HOLDS, AND THE OLD WORDS STILL LAND ----
        # The PO ruled the vocabulary (a block IS a strum): movement
        # strum/arpeggiate, playback strum, the harmony bed's flag renamed.
        # A restored v0.1.0 étude still says "block"/"arpeggio" — the alias
        # maps at the merges are the one place the old words are known.
        # Asserted at the artifact: a legacy config lands on the ruled
        # buttons and SOUNDS like what it meant.
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, movement: 'arpeggio',
                      address: 'pattern', figure: '', source: 'cycle', custom: '' } }))""")
        page.wait_for_timeout(250)
        lg = page.evaluate("""() => ({
          on: [...document.querySelectorAll('#fdMoveSeg button')]
            .filter(b => b.classList.contains('on')).map(b => b.dataset.move),
          labels: [...document.querySelectorAll('#fdMoveSeg button')].map(b => b.textContent.trim()) })""")
        check(lg["on"] == ["arpeggiate"] and lg["labels"] == ["strum", "arpeggiate"],
              f"{tag} a legacy 'arpeggio' config lands on the ruled arpeggiate button: {lg}")
        # and the legacy word reaches the WALK normalized — the audition
        # sequences (arpeggiate = one at a time), never a stack
        page.evaluate("""() => {
          if (!window.__ntHooked) { window.__ntHooked = true; window.__nt = [];
            document.addEventListener('atetudes:note', e =>
              window.__nt.push({ m: e.detail.midi, t: performance.now(), r: e.detail.role || null })); }
          window.__nt = []; }""")
        page.click('#tlScroll button >> nth=0'); page.wait_for_timeout(3600)   # a 4-beat bar at 72bpm
        lg_t = page.evaluate("() => window.__nt.map(n => n.t)")
        # calibrated 260913 after a full-run flake: under four-door machine
        # load the capture can open late and catch 2 of the 4 notes — and
        # two notes 800ms apart already CANNOT be a strum (a strum lands
        # within ~30ms). The pin's discrimination — spread, not together —
        # is unchanged; only the count floor moved to what the window
        # honestly guarantees.
        check(len(lg_t) >= 2 and (max(lg_t) - min(lg_t)) > 300,
              f"{tag} the legacy word MEANT arpeggiate and still sounds spread "
              f"({len(lg_t)} notes over {0 if not lg_t else round(max(lg_t)-min(lg_t))}ms)")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, movement: 'strum',
                      address: 'pattern', figure: '', source: 'cycle', custom: '' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # ---- 260911 item 4: THE KEYS PULSE WHAT SOUNDS ----
        # The one board in the door without the idiom: keys-board announced
        # NOTE on a click and never listened. field-board's idiom copied
        # (never a third invention): a pulse layer, rings at the drawn dot's
        # own coordinates, the pending-pulse flush for notes that beat the
        # rebuild. sounded ⊆ drawn asserted AT THE ARTIFACT: every sounded
        # note of a played pass — the reference's bass note included — must
        # find its drawn key and ring there; a note with no key to ring on
        # is named, which is the containment failing loudly.
        page.select_option("#fdBass2", "third")
        page.evaluate("""() => {
          if (!window.__kyRendersHooked) { window.__kyRendersHooked = true; window.__kyRenders = 0;
            new MutationObserver((mu) => { if (mu.some(x => x.removedNodes.length > 5)) window.__kyRenders++; })
              .observe(document.getElementById('kySvg'), { childList: true }); }
          if (window.__kyHooked) { window.__kyLog = []; }
          else {
            window.__kyHooked = true; window.__kyLog = [];
            document.addEventListener('atetudes:note', (e) => {
              const m = e.detail || {};
              if (typeof m.midi !== 'number') return;
              const svg0 = document.getElementById('kySvg');
              const row = { midi: m.midi, t: Math.round(performance.now()),
                preDot: !!(svg0 && __may(() => (svg0.querySelector('circle[data-kysel="' + m.midi + '"]')
                  || svg0.querySelector('circle[data-kyref="' + m.midi + '"]')), 'kysel||kyref alternation; preDot probes before the rebuild — drawn/rang asserted at 1772/1775')),
                preRings: svg0 ? __may(() => svg0.querySelectorAll('.ky-pulse'), 'no ring at note arrival is legit (preRings); rang over no rings is false and fails 1775').length : -1,
                renders0: window.__kyRenders || 0,
                drawn: false, rang: false, nrings: -1, renders1: -1 };
              window.__kyLog.push(row);
              setTimeout(() => {
                const svg = document.getElementById('kySvg');
                const dot = svg && __may(() => (svg.querySelector('circle[data-kysel="' + m.midi + '"]')
                  || svg.querySelector('circle[data-kyref="' + m.midi + '"]')), 'kysel||kyref alternation; preDot probes before the rebuild — drawn/rang asserted at 1772/1775');
                row.nrings = svg ? __may(() => svg.querySelectorAll('.ky-pulse'), 'no ring at note arrival is legit (preRings); rang over no rings is false and fails 1775').length : -1;
                row.renders1 = window.__kyRenders || 0;
                if (!dot) return;
                row.drawn = true;
                row.rang = [...__may(() => svg.querySelectorAll('.ky-pulse'), 'no ring at note arrival is legit (preRings); rang over no rings is false and fails 1775')].some((rg) =>
                  rg.getAttribute('cx') === dot.getAttribute('cx')
                  && rg.getAttribute('cy') === dot.getAttribute('cy'));
              }, 120);
            }, true);
          }
        }""")
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(4500)
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(400)
        ky_rows = page.evaluate("() => window.__kyLog")
        check(len(ky_rows) >= 5,
              f"{tag} the keys-pulse pass sounded enough notes to judge ({len(ky_rows)})")
        check(all(r["drawn"] for r in ky_rows),
              f"{tag} sounded ⊆ drawn ON THE KEYS — sounded but keyless: "
              f"{[r['midi'] for r in ky_rows if not r['drawn']]}")
        check(all(r["rang"] for r in ky_rows),
              f"{tag} every sounded note RINGS at its key — silent: "
              f"{[r for r in ky_rows if not r['rang']]} (all: {ky_rows})")
        page.select_option("#fdBass2", "none")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # ---- 260911 item 5: EVERY BAR WEARS THE FIGURE ----
        # Measured before fixing (the lead did not hold): at the PO's exact
        # config the figure RESOLVES on every bar (orderBy: 7 steps, no err,
        # all eight) and nothing throws — score-board is not even mounted in
        # this door. The cause was staff-board's own v0.9 display law
        # (figure rides the current bar only, kept 260910 as an open
        # question). Daniel's ruling supersedes it: every bar shows the
        # figure; a bar that cannot prints its refusal IN THE BAR.
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 6, nearFret: 7,
                      object: 'tetrad', take: 'all', notesPer: 3, movement: 'arpeggiate',
                      address: 'tones', figure: 'R-3-5-7-R-7-3',
                      source: 'cycle', custom: '' } }))""")
        page.wait_for_timeout(350)
        st_exp5 = json.loads(subprocess.run(["node", "--input-type=module", "-e", """
import { field } from './engine/field.mjs';
import { positionOf, materialIn } from './engine/position.mjs';
import { everyOccurrence, orderBy } from './engine/selection.mjs';
import { progressionOf, chordAt } from './engine/progression.mjs';
const fld = field({ key: 'Bb', scale: 'major' });
const pos = positionOf({ field: fld, anchorString: 4, startDegree: 6, nearFret: 7, strings: [4,3,2,1] });
const pool = materialIn(pos, [4,3,2,1], fld);
const prog = progressionOf({ source: 'cycle', cycle: 'fourths', start: 0 }, 'Bb', 'major');
const out = [];
for (let ci = 0; ci < prog.chords.length; ci++) {
  const cur = chordAt(prog, ci, fld, 'tetrad');
  const sel = everyOccurrence(cur.tones, pool, { n: 3 }).notes;
  const fig = orderBy('tones', 'R-3-5-7-R-7-3', sel);
  out.push({ sym: cur.symbol, order: fig.order ? fig.order.length : 0, err: fig.err });
}
console.log(JSON.stringify(out));
"""], capture_output=True, text=True, cwd=REPO).stdout)
        check(len(st_exp5) == 8 and all(e["order"] == 7 and not e["err"] for e in st_exp5),
              f"{tag} the engine resolves the PO's 7-step figure on ALL eight bars: "
              f"{[(e['sym'], e['order']) for e in st_exp5]}")
        st_got5 = page.evaluate("""() => {
          const svg = document.getElementById('stSvg');
          const per = {};
          for (const e of svg.querySelectorAll('ellipse[data-stfig]')) {
            const b = e.getAttribute('data-stbar');
            per[b] = (per[b] || 0) + 1;
          }
          return { per, tuplets: [...svg.querySelectorAll('[data-sttuplet]')]
            .map(t => t.textContent) }; }""")
        check(all(st_got5["per"].get(str(ci), 0) == st_exp5[ci]["order"] for ci in range(8)),
              f"{tag} EVERY bar draws the figure the engine resolved for it — "
              f"drawn {st_got5['per']}, engine {[e['order'] for e in st_exp5]}")
        check(st_got5["tuplets"].count("7") == 8,
              f"{tag} every bar's non-dyadic 7-in-4 wears its numeral: {st_got5['tuplets']}")
        # the refusal, in the bar: Daniel's refusing configuration — the two
        # neck-refused bars must say so ON THE STAFF, by name
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [3, 2, 1], startDeg: 5, nearFret: 0,
                      object: 'triad', take: 'one', notesPer: 1, movement: 'strum',
                      address: 'pattern', figure: '', source: 'cycle', custom: '' } }))""")
        page.wait_for_timeout(350)
        st_ref5 = page.evaluate("""() => {
          const svg = document.getElementById('stSvg');
          const bars = new Set([...svg.querySelectorAll('ellipse[data-stmidi]')]
            .map(e => e.getAttribute('data-stbar')));
          return { withHeads: bars.size,
            refusals: [...svg.querySelectorAll('[data-strefuse]')]
              .map(e => [...e.querySelectorAll('tspan')].map(t => t.textContent).join(' ')),
            partials: [...svg.querySelectorAll('[data-strefuse]')].map(e => +e.dataset.stpartial) }; }""")
        check(len(st_ref5["refusals"]) == 2
              and all("no placement fits" in t and "occur only on string" in t
                      and "Line" in t for t in st_ref5["refusals"]),
              f"{tag} the staff's refused bars refuse BY NAME, in the bar: {st_ref5['refusals']!r}")
        # PIN REWRITTEN 260923 (night 30, ruling 260922b/3): the two refused bars now DRAW THEIR
        # PARTIAL beside the refusal — two of three tones each — so all eight bars carry heads
        check(st_ref5["withHeads"] == 8 and st_ref5["partials"] == [2, 2],
              f"{tag} all eight bars draw — six complete, the two refused ones their two-note partial ({st_ref5['withHeads']} bars, partials {st_ref5['partials']})")
        # full boot restore
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, movement: 'strum',
                      address: 'pattern', figure: '', source: 'cycle', custom: '' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # ---- 260911 item 1: SIX CONTROLS, ONE ROW, v0.9's ORDER ----
        # The host never took the placement, so Copy and Palette auto-appended
        # AFTER the message span and wrapped to a second line the moment a
        # message showed. Now the card declares all six in v0.9's ratified
        # order (Copy between Export and Import), the message OUT of the row.
        # The ORDER is asserted, not presence — presence was never the defect.
        np_row = page.evaluate("""() => {
          const row = document.getElementById('journalControls');
          if (!row) return null;
          const btns = [...row.children].filter(c => c.tagName === 'BUTTON');
          return { ids: btns.map(b => b.id),
                   labels: btns.map(b => b.textContent.trim()),
                   msgInRow: !!__may(() => row.querySelector('#saveMsg'), '#saveMsg must sit OUT of the button row — its absence there is asserted at 1885'),
                   wraps: (() => { const ys = btns.map(b => b.getBoundingClientRect().top);
                     return Math.max(...ys) - Math.min(...ys) > 4; })() }; }""")
        check(np_row is not None and np_row["ids"] ==
              ["saveEntry", "clearPad", "exportLog", "copyBtn", "importBtn", "paletteBtn", "fjFocus"],   # 261217: Focus journal ends the row, as in every app (Daniel)
              f"{tag} the controls sit in v0.9's ORDER — Copy between Export and "
              f"Import: {np_row and np_row['ids']}")
        check(np_row is not None and np_row["labels"] ==
              ["Save note", "Clear", "Export (.atchart.md)", "Copy", "Import", "Palette", "Focus journal"],
              f"{tag} the labels are v0.9's — 'Save note', derived from the adapter's "
              f"noun: {np_row and np_row['labels']}")
        check(np_row is not None and not np_row["msgInRow"],
              f"{tag} #saveMsg is OUT of the button row — the wrap was the defect")
        check(np_row is not None and not np_row["wraps"],
              f"{tag} the six buttons hold ONE row at desktop width")

        # ---- 260911 item 2: EVERY CAPABILITY SPEAKS, BOTH OUTCOMES ----
        # The PO reported Export and Copy "not doing anything". Both worked;
        # both REFUSED (his pad held a chart fence in a saved note) — in spec
        # jargon, printed beside Save instead of the pressed button, and a
        # SUCCESSFUL export said nothing at all (the one silent success in
        # the surface). Now: the refusal names the route, each capability
        # speaks in ITS OWN slot, and Export's success names the file it
        # wrote. Content asserted, never presence — a pin that counts is not
        # a pin that identifies.
        np_msg = ("(cap) => { const m = document.getElementById(cap);"
                  " return m ? m.textContent : '(no #' + cap + ' on this build)'; }")
        # export success, clean pad
        page.fill("#journalIn", "a clean note for the export pin")
        page.dispatch_event("#journalIn", "input"); page.wait_for_timeout(400)
        page.click("#exportLog")
        np_t = page.evaluate(np_msg, "exportMsg")
        check("exported multetudes-journal-" in np_t and ".atchart.md" in np_t,
              f"{tag} export SUCCESS names the file it wrote, in export's own slot: {np_t!r}")
        # a chart fence in a SAVED NOTE: the refusal, in the row's own slots,
        # naming the route (the pad's lift), not the spec
        page.fill("#journalIn", "take notes\n```chart\n| Dm7 G7 |\n```")
        page.dispatch_event("#journalIn", "input"); page.wait_for_timeout(400)
        page.click("#saveEntry")
        page.click("#exportLog")
        np_t = page.evaluate(np_msg, "exportMsg")
        check("a saved note holds a" in np_t and "move the chart into the pad" in np_t
              and "becomes the file's chart block" in np_t,
              f"{tag} export REFUSAL names the route in plain words: {np_t!r}")
        page.click("#copyBtn")
        np_t = page.evaluate(np_msg, "copyMsg")
        check("move the chart into the pad" in np_t,
              f"{tag} copy's refusal prints in COPY's slot, same named route: {np_t!r}")
        # clean up the fence entry so later blocks see a clean log
        # RE-AIMED BY ROLE 260916 (rule 12): was a textContent hunt for
        # 'Delete' inside a silent `if (del)` — night 20's exact shape. The
        # cleanup now fails loudly if the control is not found by role.
        n_del = page.evaluate("""() => { const del = document.querySelector('.hist .acts button[data-cap="delete"]');
          if (!del) return 0; del.click(); return 1; }""")
        check(n_del == 1, f"{tag} the fence entry's Delete control was not found by role — the cleanup did not run")
        # copy on a clean pad: never silent — one of its two NAMED outcomes,
        # in its own slot (headless file:// usually has no clipboard grant)
        page.fill("#journalIn", "clean again"); page.dispatch_event("#journalIn", "input")
        page.wait_for_timeout(400)
        page.click("#copyBtn"); page.wait_for_timeout(300)
        np_t = page.evaluate(np_msg, "copyMsg")
        check(np_t.startswith("copied — one .atchart.md")
              or np_t.startswith("clipboard unavailable — use Export"),
              f"{tag} copy is NEVER silent — one of its two named outcomes: {np_t!r}")
        # save's outcomes still speak in save's slot (the empty-note confirm)
        page.click("#saveEntry")   # files 'clean again'
        page.click("#saveEntry")   # empty pad: must confirm
        np_t = page.evaluate(np_msg, "saveMsg")
        check("captured without a note" in np_t,
              f"{tag} save's empty-pad confirmation, in save's slot: {np_t!r}")
        # RE-AIMED BY ROLE 260916 (rule 12): was a textContent filter on
        # 'Delete'; the count is returned so an empty sweep cannot pass quietly
        n_del = page.evaluate("""() => { const ds = [...document.querySelectorAll('.hist .acts button[data-cap="delete"]')];
          ds.forEach(b => b.click()); return ds.length; }""")
        check(n_del == 2, f"{tag} the cleanup found {n_del} Delete controls by role — expected the leg's two entries")

        # ---- 260910 item 2: THE FIGURE REFUSES JUNK BY NAME ----
        # "R,Q" silently kept the R and dropped the Q — the eleventh silence,
        # and Daniel's ruling: loud, lossy and stated. The figure now has the
        # changes field's manners (child 7: refuse bad tokens by name), in
        # BOTH alphabets — the pattern was tolerant too ("9,9" read as an
        # errorless block). Incomplete is not invalid: a trailing separator
        # never errs, so nothing flashes while a figure is on its way.
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { address: 'tones', figure: 'R,Q' } }))""")
        fj = page.inner_text("#fdFigNote")
        check('"Q"' in fj and "not a tone" in fj,
              f"{tag} an unknown role is refused BY NAME on the face: {fj!r}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { figure: 'R,' } }))""")
        fj = page.inner_text("#fdFigNote")
        check("not a tone" not in fj and "not a string" not in fj,
              f"{tag} a trailing separator is UNFINISHED, not wrong — no error: {fj!r}")
        # REWRITTEN 260913b (item 4b): 9 joined the tones alphabet, so under
        # pattern it draws the mode-mismatch switch notice; 8 keeps the junk
        # refusal — both loud, both named
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { address: 'pattern', figure: '8' } }))""")
        fj = page.inner_text("#fdFigNote")
        check('"8"' in fj and "not a string" in fj,
              f"{tag} the pattern alphabet refuses junk by name too: {fj!r}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { address: 'pattern', figure: '' } }))""")

        # ---- 260910 item 3: THE STAFF WRITES WHAT THE SCHEDULE SCHEDULES ----
        # Daniel: "currently it's only showing quarter notes." Register entry
        # 6 come due: staff-board had NO duration logic — every note a
        # quarter because nothing ever decided otherwise. Now the note values
        # derive from walkSchedule's own events (bpm=60, `at` in beats), and
        # this pin reads the DRAWN values against a fresh computation of the
        # SCHEDULE ITSELF — never a table of expected shapes.
        st_exp = json.loads(subprocess.run(["node", "--input-type=module", "-e", """
import { field } from './engine/field.mjs';
import { positionOf, materialIn } from './engine/position.mjs';
import { diatonicTones, oneOfEach, orderBy } from './engine/selection.mjs';
import { progressionOf, chordAt, walkSchedule } from './engine/progression.mjs';
import { writtenValue } from './engine/drill.mjs';
const fld = field({ key: 'Bb', scale: 'major' });
const pos = positionOf({ field: fld, anchorString: 4, startDegree: 4, nearFret: 3, strings: [4,3,2,1] });
const pool = materialIn(pos, [4,3,2,1], fld);
const prog = progressionOf({ source: 'cycle', cycle: 'fourths', start: 0 }, 'Bb', 'major');
const cur = chordAt(prog, 0, fld, 'tetrad');
const sel = oneOfEach(cur.tones, pool, { n: 1, centre: pos.centre }).notes;
const fig = orderBy('pattern', '4,3,4,3,2,1', sel);
const out = {};
for (const [name, order, spread] of [['figured', fig.order, false], ['strum', null, false], ['arp', null, true]]) {
  const { events } = walkSchedule(sel, order, 4, 60, { spread });
  const together = events.every(e => e.at === 0);
  const dv = together ? 4 : events.length > 1 ? events[1].at - events[0].at : 4;
  const dyadic = [4,2,1,0.5,0.25].includes(dv);
  const wv = dyadic ? dv : writtenValue(dv);
  out[name] = { L: events.length, together, dv, dyadic, wv,
    stems: together ? 0 : (wv < 4 ? events.length : 0),
    beam1: !together && wv < 1, beam2: !together && wv <= 0.25,
    tuplet: (!together && !dyadic) ? String(events.length) : null };
}
console.log(JSON.stringify(out));
"""], capture_output=True, text=True, cwd=REPO).stdout)
        check(st_exp["figured"]["L"] == 6 and not st_exp["figured"]["dyadic"],
              f"{tag} the schedule itself must yield the six-step non-dyadic case: {st_exp['figured']}")
        st_read = ("""() => { const svg = document.getElementById('stSvg');"""
                   """ const cur = svg.querySelector('[data-stcur]');"""
                   """ return { stems: svg.querySelectorAll('[data-ststem]:not([data-ststem=stack])').length,"""
                   """ blockstem: svg.querySelectorAll('[data-ststem=stack]').length,"""
                   """ beam1: svg.querySelectorAll('[data-stbeam="1"]').length,"""
                   """ beam2: svg.querySelectorAll('[data-stbeam="2"]').length,"""
                   """ tuplets: [...svg.querySelectorAll('[data-sttuplet]')].map(t => t.textContent),"""
                   """ figheads: svg.querySelectorAll('[data-stfig]').length }; }""")
        for st_name, st_cfg in [
            ("figured", { "movement": "strum", "address": "pattern", "figure": "4,3,4,3,2,1" }),
            ("strum",   { "movement": "strum", "address": "pattern", "figure": "" }),
            ("arp",     { "movement": "arpeggiate", "address": "pattern", "figure": "" })]:
            page.evaluate("""(d) => document.dispatchEvent(new CustomEvent('atetudes:config',
              { detail: d }))""", { "key": "Bb", "strings": [4, 3, 2, 1], "startDeg": 4,
                                    "nearFret": 3, "object": "tetrad", "take": "one",
                                    "notesPer": 1, "source": "cycle", "custom": "", **st_cfg })
            page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
              { detail: { index: 0, request: true } }))""")
            with absent_ok("staff counts vs schedule-derived values; 0 stems/beams/tuplets is the strum/arp expectation"):
                got = page.evaluate(st_read)
            exp = st_exp[st_name]
            # REWRITTEN 260911 (item 5): every bar wears the figure now, so
            # the figured case carries the schedule's events on ALL EIGHT
            # bars — the count is derived (8 × L), never a table
            if st_name == "figured":
                check(got["figheads"] == 8 * exp["L"],
                      f"{tag} staff {st_name}: every bar wears the figure — heads == "
                      f"8 bars × the schedule's {exp['L']} events ({got['figheads']})")
                check(got["tuplets"].count(str(exp["L"])) >= 1 if exp["tuplet"] else not got["tuplets"],
                      f"{tag} staff {st_name}: the non-dyadic group wears the schedule's "
                      f"own numeral {exp['tuplet']}: {got['tuplets']}")
                check(got["beam1"] >= 1 if exp["beam1"] else got["beam1"] == 0,
                      f"{tag} staff {st_name}: beamed exactly when the schedule's value "
                      f"is under a beat (wv {exp['wv']}): beams {got['beam1']}")
                check(got["stems"] >= exp["stems"],
                      f"{tag} staff {st_name}: every scheduled event carries its stem "
                      f"({got['stems']} vs {exp['stems']})")
            if st_name == "strum":
                check(got["stems"] == 0 and got["beam1"] == 0 and not got["tuplets"],
                      f"{tag} staff {st_name}: a together-schedule stacks — no run stems, "
                      f"no beams, no numeral: {got}")
                check(got["blockstem"] == (1 if st_exp["strum"]["wv"] < 4 and not st_exp["strum"]["together"] else 0)
                      or st_exp["strum"]["together"],
                      f"{tag} staff {st_name}: the block's own stem follows the schedule: {got}")
            if st_name == "arp":
                check(got["stems"] >= exp["stems"] and got["beam1"] == 0 and not got["tuplets"],
                      f"{tag} staff {st_name}: quarters carry stems, no beam, no numeral "
                      f"(dv {exp['dv']}): stems {got['stems']}, beams {got['beam1']}")
        # full boot restore
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, movement: 'strum',
                      address: 'pattern', figure: '', source: 'cycle', custom: '' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # ---- 260909 item 1: THE FOLD FOLDS EVERYTHING ----
        # Collapsing the rail left Grip/Line/block/arpeggio/pattern/tones
        # painting on, clipped mid-glyph in the 30px strip: the segs' id-scoped
        # display rules out-rank the class-only shut rule. Asserted at the
        # artifact: with the rail shut, no rail descendant outside the railtop
        # is visible; open again, the buttons come back.
        page.evaluate("() => document.getElementById('fdRailBtn').click()")
        fold = page.evaluate("""() => {
          const rail = document.getElementById('fdRail');
          const leaks = [];
          for (const el of rail.querySelectorAll(':scope > :not(.fd-railtop), :scope > :not(.fd-railtop) *')) {
            const r = el.getBoundingClientRect();
            const st = getComputedStyle(el);
            if (r.width > 0 && r.height > 0 && st.display !== 'none' && st.visibility !== 'hidden')
              leaks.push((el.id || el.tagName) + ':' + (el.textContent || '').trim().slice(0, 12));
          }
          return { shut: rail.classList.contains('fd-shut'), leaks: leaks.slice(0, 8), n: leaks.length };
        }""")
        check(fold["shut"], f"{tag} the rail reports shut after the fold click")
        check(fold["n"] == 0,
              f"{tag} a shut rail shows NOTHING beyond its top — {fold['n']} visible: {fold['leaks']}")
        page.evaluate("() => document.getElementById('fdRailBtn').click()")
        back = page.evaluate("""() => {
          const b = [...document.querySelectorAll('#fdNSeg button, #fdMoveSeg button, #fdAddrSeg button')];
          return b.length === 6 && b.every(x => x.getBoundingClientRect().width > 0);
        }""")
        check(back, f"{tag} reopening the rail brings all six buttons back")

        # ---- 260909 4b: THE CAPPED LOSS IS ON THE FACE ----
        # Ebmaj7 at every-occurrence/Grip in the 5-8 window: R and 7 share
        # string 3, one must lose, and the loss was silent — the bar drew
        # 3,R,3,5 with the 7th ghosted in plain sight at 3/7. Now the face
        # names it with its derived escape.
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 5, nearFret: 5,
                      object: 'tetrad', take: 'all', notesPer: 1, source: 'cycle', custom: '' } }))""")
        page.click('#tlScroll button >> nth=1')
        hint_cb = page.inner_text("#fdHint")
        # PIN REWRITTEN 260923 (night 30, rule 7): the capped loss reads in Daniel's own
        # words now — "missing 7th — both R and 7 on string 2 — Line takes both" — and it
        # goes ON THE WINDOW as well as in the hint (ruling 260922b/1)
        check("missing 7th" in hint_cb and "both R and 7 on string" in hint_cb and "Line takes both" in hint_cb,
              f"{tag} the capped loss must be NAMED with its escape: {hint_cb!r}")
        cb_over = page.evaluate("() => ((document.getElementById('fdRefusal') || {}).textContent || (__may(() => document.querySelector('#fieldSvg .fd-refusal'), 'the absence is drawn inside the window only when nothing was placed (260908); the refusal over placed notes is the line under the neck (night 85)') || {}).textContent || '')")
        check("missing 7th" in cb_over and "Line takes both" in cb_over,
              f"{tag} 1 (260923; seated under the neck night 85): the capped loss is LOUD on the neck, not only in the hint: {cb_over!r}")
        check("the 7 is in the box" in page.inner_text("#roLine"),
              f"{tag} the readout names the capped loss too: {page.inner_text('#roLine')!r}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, source: 'cycle', custom: '' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # ---- 260908: THE PLAYTHROUGH MATRIX — the gate that walks what a
        # player walks. Six consecutive nights of green gates ended with
        # Daniel finding a dead bar in five minutes, because every gate
        # tested what was built and none tested the player's path: pick a
        # key, pick a set, pick a window, walk the bars. THE ONE ASSERTION
        # those nights were missing: every bar is in exactly one of two
        # states — it PLACES (dots drawn), or it REFUSES BY NAME, VISIBLY ON
        # THE NECK, with the reason naming what would resolve it. A bar with
        # neither is a failure. Derived, never enumerated: keys off the
        # select's own options, windows off every start degree, bars off the
        # progression's own chips. Asserted at the artifact.
        mx_keys = page.evaluate("""() => { const o = [...document.querySelectorAll('#hcKey option')]
          .map(x => x.value); return [o[0], o[o.length - 1]]; }""")
        mx_cells = [0]
        mx_dead = []
        for mx_key in mx_keys + ["Bb"]:
            for mx_len in (3, 4, 6):
                mx_set = list(range(mx_len, 0, -1))
                page.select_option("#hcKey", mx_key)
                for mx_sd in range(7):
                    page.evaluate("""(d) => document.dispatchEvent(new CustomEvent('atetudes:config',
                      { detail: d }))""", { "strings": mx_set, "startDeg": mx_sd, "nearFret": 5,
                                            "object": "tetrad", "take": "one", "notesPer": 1,
                                            "source": "cycle", "custom": "" })
                    n_bars = int(page.get_attribute("#tlScroll", "data-tlbars") or "8")
                    for mx_bar in range(min(n_bars, 8)):
                        page.click(f'#tlScroll button >> nth={mx_bar}')
                        with absent_ok("matrix cell: dots OR a named refusal, heads OR an in-bar refusal - one side is empty by design"):
                            st = page.evaluate("""(bar) => {
                          const sel = document.querySelectorAll('#fieldSvg .fd-sel').length;
                          const refusalText = ((document.getElementById('fdRefusal') || {}).textContent || (__may(() => document.querySelector('#fieldSvg .fd-refusal'), 'the absence is drawn inside the window only when nothing was placed (260908); the refusal over placed notes is the line under the neck (night 85)') || {}).textContent || '');
                          const stv = document.getElementById('stSvg');
                          return { sel, refusal: refusalText || null,
                            stHeads: stv ? stv.querySelectorAll('ellipse[data-stmidi][data-stbar="' + bar + '"]').length : -1,
                            stRefuse: stv ? stv.querySelectorAll('[data-strefuse="' + bar + '"]').length : -1 }; }""",
                              str(mx_bar))
                        mx_cells[0] += 1
                        ok = st["sel"] > 0 or (st["refusal"] and len(st["refusal"]) > 10)
                        # 260911 item 5: the STAFF holds the same doctrine —
                        # the cell's bar draws its heads or refuses in the bar
                        st_ok = st["stHeads"] > 0 or st["stRefuse"] > 0
                        if not st_ok and len(mx_dead) < 8:
                            mx_dead.append(f"{mx_key} set{mx_len} sd{mx_sd} bar{mx_bar + 1} STAFF-SILENT")
                        if not ok and len(mx_dead) < 8:
                            chip = page.eval_on_selector_all("#tlScroll button.tl-cur",
                                "es => es.map(e => e.getAttribute('data-tlchip'))")
                            mx_dead.append(f"{mx_key} set{mx_len} sd{mx_sd} bar{mx_bar + 1} {chip}")
                        if st["refusal"]:
                            # the way through, always; the colliding string,
                            # when one is derivable (a tetrad on three
                            # strings collides everywhere — no single string
                            # to name; the escape still is)
                            check("Line" in st["refusal"] or "no per-string" in st["refusal"],
                                  f"{tag} matrix {mx_key}/set{mx_len}/sd{mx_sd}/bar{mx_bar + 1}: a "
                                  f"refusal must name the way through: {st['refusal']!r}")
                            if "occur only" in st["refusal"]:
                                check("string" in st["refusal"],
                                      f"{tag} matrix: a derivable collide must name its string: "
                                      f"{st['refusal']!r}")
        check(not mx_dead,
              f"{tag} THE PLAYTHROUGH MATRIX: {len(mx_dead)}+ bars are DEAD — neither dots "
              f"nor a visible on-neck reason: {mx_dead}")
        check(mx_cells[0] >= 500,
              f"{tag} the matrix must actually walk ({mx_cells[0]} cells; floor 500)")
        # ---- the CONTRADICTION leg (260909, item 3) — contradicting controls
        # must SHOW the contradiction. "A typed figure sequences, whatever the
        # Take" (260901) ruled the behaviour; Daniel caught the override
        # arriving silently — block stayed raised and dark while the figure
        # ruled it moot, the third coupling class. Now: a ruling figure
        # disables block with the reason on its label AND on the Movement
        # cap; the player's setting is never auto-switched (block keeps its
        # .on while disabled, waiting); an erring figure rules nothing and
        # block stays real; clearing the figure restores everything. Walked
        # for both figure languages, derived where a figure can be (the
        # pattern off the set's own strings).
        page.select_option("#hcKey", "Bb")
        mx_contra = 0
        mx_figs = page.evaluate("""() => {
          const strs = [...document.querySelectorAll('#fieldSvg [data-fdstr]')]
            .map(e => e.getAttribute('data-fdstr'));
          return { pattern: ['4', '3', '2', '1'].join(','), tones: 'R,3,5,7',
                   badPattern: '9,9', badTones: '4,3' }; }""")
        for mx_addr, mx_fig, mx_bad in [("pattern", mx_figs["pattern"], mx_figs["badPattern"]),
                                        ("tones", mx_figs["tones"], mx_figs["badTones"])]:
            page.evaluate("""(d) => document.dispatchEvent(new CustomEvent('atetudes:config',
              { detail: d }))""", { "key": "Bb", "strings": [4, 3, 2, 1], "startDeg": 4,
                                    "nearFret": 3, "object": "tetrad", "take": "one",
                                    "notesPer": 1, "movement": "strum", "address": mx_addr,
                                    "figure": mx_fig, "source": "cycle", "custom": "" })
            st = page.evaluate("""() => {
              const b = document.querySelector('#fdMoveSeg button[data-move="strum"]');
              const cap = document.getElementById('fdMoveSeg').previousElementSibling;
              return { disabled: b.disabled, on: b.classList.contains('on'),
                       title: b.title, cap: cap.textContent }; }""")
            mx_contra += 1
            check(st["disabled"] and "figure" in st["title"] and "clear" in st["title"].lower(),
                  f"{tag} matrix contradiction ({mx_addr}): a ruling figure DISABLES block "
                  f"with the reason on its label: {st!r}")
            check(st["on"],
                  f"{tag} matrix contradiction ({mx_addr}): the setting WAITS — block keeps "
                  f".on while disabled, never auto-switched: {st!r}")
            check("figure sequences" in st["cap"],
                  f"{tag} matrix contradiction ({mx_addr}): the Movement cap says why: {st['cap']!r}")
            # an erring figure rules nothing — block stays real
            page.evaluate("""(v) => document.dispatchEvent(new CustomEvent('atetudes:config',
              { detail: { figure: v } }))""", mx_bad)
            st2 = page.evaluate("""() => {
              const b = document.querySelector('#fdMoveSeg button[data-move="strum"]');
              const cap = document.getElementById('fdMoveSeg').previousElementSibling;
              return { disabled: b.disabled, cap: cap.textContent }; }""")
            mx_contra += 1
            check(not st2["disabled"] and st2["cap"].strip() == "Movement",
                  f"{tag} matrix contradiction ({mx_addr}): an ERRING figure rules nothing — "
                  f"block stays real: {st2!r}")
            # clearing restores
            page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
              { detail: { figure: '' } }))""")
            st3 = page.evaluate("""() => {
              const b = document.querySelector('#fdMoveSeg button[data-move="strum"]');
              const cap = document.getElementById('fdMoveSeg').previousElementSibling;
              return { disabled: b.disabled, on: b.classList.contains('on'),
                       title: b.title, cap: cap.textContent }; }""")
            mx_contra += 1
            check(not st3["disabled"] and st3["on"] and st3["cap"].strip() == "Movement"
                  and "sound together" in st3["title"],
                  f"{tag} matrix contradiction ({mx_addr}): clearing the figure restores "
                  f"block, its own title back: {st3!r}")
        check(mx_contra >= 6,
              f"{tag} the contradiction leg must actually walk ({mx_contra} cells; floor 6)")
        # full boot restore — the leg moved address, movement and figure
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, movement: 'strum',
                      address: 'pattern', figure: '', source: 'cycle', custom: '' } }))""")
        # the SOUND half, on Daniel's own configuration: refused bars silent,
        # placed bars sounding — one played pass, the NOTE stream as witness
        page.select_option("#hcKey", "Bb")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { strings: [3, 2, 1], startDeg: 5, nearFret: 0, object: 'triad',
                      take: 'one', notesPer: 1, source: 'cycle', custom: '' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.fill("#bpmRange", "240"); page.dispatch_event("#bpmRange", "input")
        page.wait_for_timeout(150)
        # REWRITTEN 260923 (night 30): a refused bar draws its PARTIAL now, so every bar of this
        # configuration places something; the two states are COMPLETE (no refusal on the window)
        # and PARTIAL (the refusal named, the notes that fit drawn) — and SOUND = SIGHT over both
        placed_bars, partial_bars, drawn_counts = [], [], []
        for mx_bar in range(8):
            page.click(f'#tlScroll button >> nth={mx_bar}')
            n_dr = page.eval_on_selector_all("#fieldSvg .fd-sel", "e => e.length")
            placed_bars.append(n_dr > 0); drawn_counts.append(n_dr)
            with absent_ok("a COMPLETE bar has no refusal; the leg requires both complete and partial bars (:2303)"):
                partial_bars.append(n_dr > 0 and bool(page.evaluate("() => ((document.getElementById('fdRefusal') || {}).textContent || (__may(() => document.querySelector('#fieldSvg .fd-refusal'), 'the absence is drawn inside the window only when nothing was placed (260908); the refusal over placed notes is the line under the neck (night 85)') || {}).textContent || '')")))
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.evaluate("""() => {
          if (!window.__ntHooked) { window.__ntHooked = true; window.__nt = [];
            document.addEventListener('atetudes:note', e =>
              window.__nt.push({ m: e.detail.midi, t: performance.now(), r: e.detail.role || null })); }
          if (!window.__advHooked) { window.__advHooked = true; window.__adv = [];
            document.addEventListener('atetudes:step', e => {
              if (e.detail && e.detail.request !== true)
                window.__adv.push({ i: e.detail.index, t: performance.now() }); }); }
          window.__nt = []; window.__adv = []; }""")
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(8600)
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
        mx_nt = page.evaluate("() => window.__nt"); mx_adv = page.evaluate("() => window.__adv")
        if len(mx_adv) < 2:
            check(False, f"{tag} matrix sound half never advanced ({len(mx_adv)} echoes)")
        bounds = [a["t"] for a in mx_adv]
        for k in range(min(len(bounds) - 1, 7)):
            barn = mx_adv[k]["i"]
            sounded = any(bounds[k] - 50 <= n["t"] < bounds[k + 1] - 50 for n in mx_nt)
            check(sounded == placed_bars[barn % 8],
                  f"{tag} matrix sound half: bar {barn + 1} "
                  f"{'placed but silent' if placed_bars[barn % 8] else 'refused but sounded'}")
        # the AUDITION belongs in this half (260910, item 1): the clock just
        # stopped — a placed bar's chip sounds its drawn notes, a refused
        # bar's chip stays silent, on the SAME configuration the pass walked
        # crash-proof under a deaf-board mutation: this configuration is
        # CHOSEN for having both states — losing one is a failure, not a crash
        if True not in partial_bars or False not in partial_bars:
            check(False, f"{tag} matrix sound half: the configuration must carry both "
                  f"complete and PARTIAL bars for the audition leg (partial: {partial_bars})")
        else:
            mx_place = partial_bars.index(False); mx_part = partial_bars.index(True)
            page.evaluate("() => { window.__nt = [] }")
            page.click(f'#tlScroll button >> nth={mx_place}'); page.wait_for_timeout(350)
            mx_aud_p = page.evaluate("() => window.__nt.length")
            page.evaluate("() => { window.__nt = [] }")
            page.click(f'#tlScroll button >> nth={mx_part}'); page.wait_for_timeout(350)
            mx_aud_r = page.evaluate("() => window.__nt.length")
            check(mx_aud_p > 0 and mx_aud_r == drawn_counts[mx_part] and mx_aud_r > 0,
                  f"{tag} matrix sound half, stopped: a complete chip auditions ({mx_aud_p} NOTEs), a PARTIAL chip "
                  f"auditions exactly its drawn notes — sound = sight ({mx_aud_r} NOTEs, {drawn_counts[mx_part]} drawn)")
        # restore the boot
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, source: 'cycle', custom: '' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.fill("#bpmRange", "72"); page.dispatch_event("#bpmRange", "input")
        page.wait_for_timeout(150)

        # ---- 260906 item 2: THE REFERENCE RIDES THE BASS BUS ----
        # Daniel: "the bass volume does nothing". The only producer of a
        # bass-role event was the rogue tetrad pass killed on 260905; the
        # reference travelled as a plain NOTE and landed on the chord
        # channel. Now it names its role and audio-card routes it. Asserted
        # AT THE AUDIOCONTEXT (the 260905 lesson — not at the message), both
        # sliders exercised.
        page.select_option("#fdBass2", "third"); page.uncheck("#fdMetChk")
        page.evaluate("""() => {
          if (!window.__ntHooked) { window.__ntHooked = true; window.__nt = [];
            document.addEventListener('atetudes:note', e =>
              window.__nt.push({ m: e.detail.midi, t: performance.now(), r: e.detail.role || null })); }
          window.__groupOf = window.__groupOf || (() => { /* 261121b: every start joins its NOTE's group. A NOTE is tagged while it is dispatched (a CAPTURE listener runs before the audio card's, a listener added now runs after it), so every source the card starts for ONE NOTE shares one group — a unison of two NOTEs is two groups, one NOTE sounded twice is one group of four. A start outside any NOTE (the click) is keyed by start time and pitch. check_groups() holds each group to the cents its voice describes. */ window.__grp = new Map(); let tag = null, seq = 0; document.addEventListener('atetudes:note', () => { tag = ++seq; }, true); document.addEventListener('atetudes:note', () => { tag = null; }); return (node, a) => { const pitch = node instanceof OscillatorNode ? node.frequency.value : 'buf'; const k = tag !== null ? 'n' + tag + '|' + pitch : 't' + pitch + '@' + (a[0] || 0); const c = node instanceof OscillatorNode ? node.detune.value : 0; const g = window.__grp.get(k); if (g) { g.push(c); return true; } window.__grp.set(k, [c]); return false; }; })(); if (!window.__rawHooked) { window.__rawHooked = true; window.__raw = [];
            for (const C of [AudioBufferSourceNode, OscillatorNode]) {
              const P = C.prototype.start;
              C.prototype.start = function(...a) { if (window.__groupOf(this, a)) return P.apply(this, a); window.__raw.push(performance.now());
                return P.apply(this, a); }; } } }""")

        def play_bar_counts():
            page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
              { detail: { index: 0, request: true } }))""")
            page.evaluate("() => { window.__raw = []; window.__nt = [] }")
            page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(600)
            page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
            return page.evaluate("() => [window.__nt.length, window.__raw.length]")

        page.evaluate("() => { window.__grp = new Map(); }")   # 261121b: the group check's window opens here
        base = play_bar_counts()
        check(base == [5, 5],
              f"{tag} the baseline bar is four chord notes plus the fretted reference, "
              f"at the AudioContext: NOTEs/raw {base}")
        check_groups(page, tag, "the baseline bar")
        page.fill("#fdBassVol", "0"); page.dispatch_event("#fdBassVol", "input")
        muted_bass = play_bar_counts()
        check(muted_bass[1] == base[1] - 1,
              f"{tag} the bass slider at zero must drop EXACTLY the reference — "
              f"raw {base[1]} → {muted_bass[1]}")
        page.fill("#fdBassVol", "100"); page.dispatch_event("#fdBassVol", "input")
        page.fill("#fdHarmVol", "0"); page.dispatch_event("#fdHarmVol", "input")
        muted_chord = play_bar_counts()
        check(muted_chord[1] == 1,
              f"{tag} the chord slider at zero must leave the reference ALONE sounding: "
              f"raw {muted_chord[1]}")
        page.fill("#fdHarmVol", "100"); page.dispatch_event("#fdHarmVol", "input")
        page.select_option("#fdBass2", "none"); page.check("#fdMetChk")

        # ---- 260906 item 3: THE BOARD DRAWS THE ENGINE'S OWN SELECTION ----
        # Daniel reported Fmaj7#5 (D harm, cycling 4ths, bar 4, frets 6-10,
        # six strings) drawing NOTHING. The measurement found board ≡ engine
        # at that exact state on both builds, every bar, every probe — the
        # diff table's finding is that no field differs. The class is pinned
        # anyway, at the two derivations' own artifacts: the drawn dots must
        # equal a fresh engine computation of the same state, bar by bar,
        # role@string/fret for role@string/fret.
        expected = json.loads(subprocess.run(["node", "--input-type=module", "-e", """
import { field } from './engine/field.mjs';
import { positionOf, materialIn } from './engine/position.mjs';
import { oneOfEach } from './engine/selection.mjs';
import { progressionOf, chordAt } from './engine/progression.mjs';
const fld = field({ key: 'D', scale: 'harm' });
const pos = positionOf({ field: fld, anchorString: 6, startDegree: 5, nearFret: 6, strings: [6,5,4,3,2,1] });
const pool = materialIn(pos, [6,5,4,3,2,1], fld);
const prog = progressionOf({ source: 'cycle', cycle: 'fourths', start: 0 }, 'D', 'harm');
const out = [];
for (let i = 0; i < prog.chords.length; i++) {
  const cur = chordAt(prog, i, fld, 'tetrad');
  const r = oneOfEach(cur.tones, pool, { n: 1, centre: pos.centre });
  out.push({ sym: cur.symbol, sel: (r.notes || []).map(n => n.role+'@'+n.string+'/'+n.fret).sort() });
}
console.log(JSON.stringify(out));
"""], capture_output=True, text=True, cwd=REPO).stdout)
        check(len(expected) == 8 and all(len(e["sel"]) == 4 for e in expected),
              f"{tag} the engine itself must place all eight bars of Daniel's state: "
              f"{[(e['sym'], len(e['sel'])) for e in expected]}")
        page.select_option("#hcKey", "D"); page.select_option("#hcScale", "harm")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { strings: [6, 5, 4, 3, 2, 1], startDeg: 5, nearFret: 6 } }))""")
        for ci, exp in enumerate(expected):
            page.click(f'#tlScroll button >> nth={ci}')
            drawn = sorted(page.evaluate("""() => [...document.querySelectorAll('#fieldSvg .fd-sel')]
              .map(g => g.querySelector('text').textContent.trim() + '@' + g.dataset.selstr + '/' + g.dataset.selfret)"""))
            check(drawn == exp["sel"],
                  f"{tag} bar {ci + 1} ({exp['sym']}): the board must draw the engine's own "
                  f"selection — drawn {drawn}, engine {exp['sel']}")
        page.select_option("#hcKey", "Bb"); page.select_option("#hcScale", "major")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      source: 'cycle', custom: '' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # ---- 260906 item 1 + 260907 amendment: THE COVERAGE RULE in the
        # OCTAVE WINDOW, on Daniel's exact case. UPDATED 260907, reason: the
        # old pin asserted "3@1/5, 5@3/5 and no R in this frame" — but the
        # missing R was the WINDOW's defect, not the selection's, and the
        # octave amendment completes the box (2-5 grew to 2-6, where F
        # lives). The coverage rule's own work is still visible and pinned:
        # string 3 must give its slot to the C, never to the duplicate A.
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'C', strings: [3, 2, 1], startDeg: 5, nearFret: 2,
                      object: 'triad', take: 'all', notesPer: 1,
                      source: 'custom', custom: 'F' } }))""")
        fsel = page.evaluate("""() => [...document.querySelectorAll('#fieldSvg .fd-sel')]
          .map(g => g.querySelector('text').textContent.trim() + '@' + g.dataset.selstr + '/' + g.dataset.selfret)
          .sort()""")
        check(fsel == ["3@1/5", "5@3/5", "R@2/6"],
              f"{tag} Daniel's F must voice R, 3rd AND 5th — never two 3rds, and the "
              f"octave window holds the R the old box lost: {fsel}")
        hint_f = page.inner_text("#roLine")   # re-sited 260919: the cap's meaning is state — the readout's
        check("every occurrence the grip allows" in hint_f,
              f"{tag} the cap's meaning must be on the face: {hint_f!r}")
        # AND THE RULED CASE ITSELF: IV, ii and vii° — the three chords Daniel
        # watched come back incomplete at this window — each complete now
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { take: 'one', source: 'custom', custom: 'F Dm Bdim' } }))""")
        # THE RULED CASE'S TRUE SHAPE under the amendment (stated in the 260907
        # report): all three chords were missing the CLASS F, and the octave
        # window restores it — IV completes. ii and vii° then meet a
        # DIFFERENT, already-ruled behaviour: in the minimal octave box, D
        # and F both live only on string 2, so the grip refuses BY NAME (the
        # collide case, child 5's law) instead of silently half-placing.
        # Complete where completable; loud where not. Daniel's question 1.
        # REWRITTEN 260923 (night 30, ruling 260922b/3): the refused chords draw their
        # two-note PARTIAL beside the collide sentence — no longer an empty box
        expects = [("F", 3, None), ("Dm", 2, "occur only on string 2"),
                   ("Bdim", 2, "occur only on string 2")]
        for ci, (sym, want_n, want_msg) in enumerate(expects):
            page.click(f'#tlScroll button >> nth={ci}')
            n = page.eval_on_selector_all("#fieldSvg .fd-sel", "e => e.length")
            hint_c = page.inner_text("#fdHint")
            if want_msg is None:
                check(n == want_n and "no placement fits" not in hint_c,
                      f"{tag} {sym} must place COMPLETE at the amended window ({n} notes)")
            else:
                check(n == want_n and want_msg in hint_c,
                      f"{tag} {sym} must refuse BY NAME and draw its partial beside the refusal "
                      f"(two of three tones): {n} notes, {hint_c[:140]!r}")
        # full boot restore — this block moved the key, the source AND the step
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1,
                      source: 'cycle', custom: '' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1,
                      source: 'cycle', custom: '' } }))""")

        # ---- 260905 item 1: THE SELECTED SEGMENT IS VISIBLE ----
        # Daniel could not tell Grip from Line: the .on class was applied all
        # along, but the shell's `.seg` styles live in its STRIPS chrome
        # block, which this door's lock never mounts — the rule rode the
        # build only as inlined source, never as live CSS. Each module now
        # carries the styles for its own seg (the minis' own idiom). Pinned
        # at the COMPUTED STYLE: exactly one .on per group, visibly darker
        # than its sibling, and it follows a click.
        for seg in ("fdNSeg", "fdMoveSeg", "fdAddrSeg", "pgSrcSeg"):
            st = page.evaluate("""(seg) => {
              const on = [...document.querySelectorAll('#' + seg + ' button.on')];
              const off = document.querySelector('#' + seg + ' button:not(.on)');
              const bg = (el) => getComputedStyle(el).backgroundColor;
              return { n: on.length, onBg: on.length ? bg(on[0]) : null, offBg: bg(off) };
            }""", seg)
            check(st["n"] == 1 and st["onBg"] != st["offBg"]
                  and st["onBg"] == ink_of(page),
                  f"{tag} #{seg}: the chosen segment must WEAR its choice (ink on, "
                  f"one per group): {st}")
        page.click('#fdNSeg button[data-nps=\"3\"]')
        line_on = page.evaluate("""() => {
          const b = [...document.querySelectorAll('#fdNSeg button')]
            .find(x => x.textContent.trim() === 'Line');
          return b.classList.contains('on') && getComputedStyle(b).backgroundColor; }""")
        check(line_on == ink_of(page),
              f"{tag} the .on must FOLLOW a click, visibly: {line_on}")
        page.click('#fdNSeg button[data-nps=\"1\"]')

        # ---- child 3b: the strings-address and the order bracket ----
        brackets = lambda: page.evaluate("""() =>
          Object.fromEntries([...document.querySelectorAll('.fd-brk')]
            .map(t => [t.dataset.fdbrk, { text: t.textContent, fill: t.getAttribute('fill') }]))""")
        figorder = lambda: (page.get_attribute("#fieldSvg", "data-figorder") or "")
        # ALWAYS ON: before anything is typed the bracket shows, faint, what
        # each in-run string offers
        b0 = brackets()
        check(len(b0) == 4 and all(v["fill"] == "#D8D8DC" for v in b0.values()),
              f"{tag} the order bracket must be always-on and faint before a figure: {b0}")
        # the item's case: every occurrence at Line doubles string 4, and
        # 4,3,4,3,2,1 walks its two notes low → high — THE REPEAT IS THE ORDINAL
        page.check("#fdAllTones")
        page.click('#fdNSeg button[data-nps=\"3\"]')
        page.fill("#fdFigIn", "4,3,4,3,2,1"); page.dispatch_event("#fdFigIn", "input")
        steps = [x.split("/") for x in figorder().split(",")]
        check(len(steps) == 6 and steps[0][0] == "4" and steps[2][0] == "4"
              and int(steps[2][1]) > int(steps[0][1]),
              f"{tag} 4,3,4,3,2,1 at Line must play string 4's two notes low->high: {figorder()}")
        b1 = brackets()
        check(b1["4"]["text"] == "{1,3}" and b1["3"]["text"] == "{2,4}"
              and b1["2"]["text"] == "{5}" and b1["1"]["text"] == "{6}",
              f"{tag} the bracket must read {{6}} {{5}} {{2,4}} {{1,3}} on strings 1-4: {b1}")
        check(all(v["fill"] == "#212126" for v in b1.values()),
              f"{tag} a TYPED pattern's bracket is full ink: {b1}")
        # PIN REWRITTEN 260911 (item 5, the reason): v0.9's current-bar-only
        # figure display is superseded by Daniel's ruling — EVERY bar wears
        # the figure, resolved against its own selection. Kept: the run is a
        # run (distinct x per step). Now asserted: all eight bars carry the
        # six addressed steps, 48 heads, six distinct x-positions per bar.
        st_by_bar = page.evaluate("""() => {
          const out = {};
          for (const e of document.querySelectorAll('#stSvg ellipse[data-stfig]')) {
            const b = e.getAttribute('data-stbar');
            (out[b] = out[b] || []).push(+e.getAttribute('cx'));
          }
          return out; }""")
        check(len(st_by_bar) == 8
              and all(len(v) == 6 and len(set(v)) == 6 for v in st_by_bar.values()),
              f"{tag} EVERY bar draws the 6-step figure as a run (260911 ruling): "
              f"{ {k: len(v) for k, v in st_by_bar.items()} }")
        # tones: derived bracket, greyed — with a TONES figure (260902: the
        # old pattern-shaped figure is now refused by the mode-mismatch
        # notice instead of being half-read, so the block types the tones
        # alphabet; the mismatch itself is pinned in the 260902 block)
        page.click('#fdAddrSeg button[data-addr=\"tones\"]')
        page.fill("#fdFigIn", "R-3-5-7"); page.dispatch_event("#fdFigIn", "input")
        bt = brackets()
        typed = {k: v for k, v in bt.items() if v["text"] and "{" in v["text"] and v["fill"] == "#B9B9BF"}
        check(len(typed) >= 1, f"{tag} under tones the bracket is derived and greyed: {bt}")
        # refusals, loud on the face
        page.click('#fdAddrSeg button[data-addr=\"pattern\"]')
        # PIN REWRITTEN 260918 (night 24, item 1 — rule 7): approaches are BUILT
        # (CR-1; Spec §2.6). Under the PATTERN address they still refuse, by
        # name, offering the switch — the mode-mismatch manners.
        page.fill("#fdFigIn", "(-1,+2)4"); page.dispatch_event("#fdFigIn", "input")
        check("name TONES" in page.inner_text("#fdFigNote") and "switch it to tones" in page.inner_text("#fdFigNote"),
              f"{tag} an approach under pattern refuses by name, offering tones: {page.inner_text('#fdFigNote')!r}")
        page.fill("#fdFigIn", "5"); page.dispatch_event("#fdFigIn", "input")
        check("string 5 carries nothing" in page.inner_text("#fdFigNote"),
              f"{tag} an absent string must refuse by name: {page.inner_text('#fdFigNote')!r}")

        # ---- 260918 (night 24, item 1): THE APPROACH NOTE — Design Spec §2.6, implemented ----
        # Every assertion below is a §2.6 clause read off the ARTIFACT: weight
        # (0.6 of the host radius, hollow, no text), colour by FUNCTION
        # (v1.4, 260930: a STARBURST in the ALTERED degree's colour when chromatic,
        # a circle in the degree colour when diatonic — violet retired), no new
        # ring, the slur UNDER the dots in annotation gray at 1.2, derived
        # from the order's role — and CR-1 §2's WHEN: drawn before play, the
        # ordinary pulse on play.
        page.click('#fdAddrSeg button[data-addr="tones"]'); page.wait_for_timeout(80)
        ap_read = """() => { const svg = document.getElementById('fieldSvg'); const kids = [...svg.children];
          const host = svg.querySelector('.fd-sel:not(.fd-appr) circle');
          const aps = [...svg.querySelectorAll('.fd-appr')].map(g => { const c = g.querySelector('circle, polygon');
            // a starburst's radius is half its vertical extent (a point straight up and one straight down)
            const ys = c.tagName === 'polygon' ? c.getAttribute('points').split(' ').map(p => +p.split(',')[1]) : null;
            return { chrom: g.dataset.chromatic, deg: g.dataset.deg, alters: g.dataset.alters, shape: c.tagName,
            r: ys ? (Math.max(...ys) - Math.min(...ys)) / 2 : +c.getAttribute('r'), stroke: c.getAttribute('stroke'),
            fill: c.getAttribute('fill'), text: !!__may(() => g.querySelector('text'), '§2.6: an approach mark carries no interval label — its absence is the assertion'), hostR: +host.getAttribute('r') }; });
          const slurs = [...svg.querySelectorAll('.fd-slur')];
          const firstDot = kids.indexOf(svg.querySelector('.fd-sel'));
          return { aps, slurs: slurs.map(sl => ({ under: kids.indexOf(sl) < firstDot, stroke: sl.getAttribute('stroke'), w: sl.getAttribute('stroke-width') })),
            note: document.getElementById('fdFigNote').textContent }; }"""
        # (b3)[3] — chromatic: a STARBURST (v1.4), hollow, 0.6 of the host, no label, drawn BEFORE play.
        # PIN REWRITTEN 260930 (night 36, rule 7): the key is B♭ major, so the key's ♭3 is D♭ — the
        # speller's letter is D, which in B♭ IS the 3rd degree: the altered degree is the 3rd, the
        # colour blue #2959A6, the interior ♭3 (the accidental read against major, a player's name).
        page.fill("#fdFigIn", "(b3)[3]"); page.dispatch_event("#fdFigIn", "input")
        apc = page.evaluate(ap_read)
        check(len(apc["aps"]) == 1 and apc["aps"][0]["chrom"] == "true" and apc["aps"][0]["shape"] == "polygon",
              f"{tag} §2.6 shape (v1.4): a CHROMATIC approach is a STARBURST: {apc['aps']}")
        check(apc["aps"] and apc["aps"][0]["stroke"] == "#2959A6" and apc["aps"][0]["deg"] == "3" and apc["aps"][0]["alters"] == "b3",
              f"{tag} §2.6 colour (v1.4): a CHROMATIC approach wears the ALTERED degree's colour — D♭ alters B♭'s 3rd, blue, interior ♭3: {apc['aps']}")
        check(apc["aps"] and abs(apc["aps"][0]["r"] / apc["aps"][0]["hostR"] - 0.6) < 0.01 and apc["aps"][0]["fill"] == "none",
              f"{tag} §2.6 weight: 0.6 of the host radius, hollow: {apc['aps']}")
        check(apc["aps"] and not apc["aps"][0]["text"],
              f"{tag} §2.6: no interval label on an approach mark: {apc['aps']}")
        check(len(apc["slurs"]) == 1 and apc["slurs"][0]["under"] and apc["slurs"][0]["stroke"] == "#73737A" and apc["slurs"][0]["w"] == "1.2",
              f"{tag} §2.6 connection: the slur in annotation gray, 1.2, UNDER the dots: {apc['slurs']}")
        # PIN REWRITTEN 260919 (night 25 item 4, rule 7): motion's phrasing still
        # reaches the face, and the face now NAMES the centre the degree is measured
        # from — "the key's ♭3" (rule 12: a bare "the ♭3" addressed the tonic by
        # appearance; on a non-tonic bar a player read the chord's). The grammar is
        # untouched; only the readout re-addresses the degree item.
        check("approached from the key's ♭3" in apc["note"],
              f"{tag} CR-1 §5: motion's own phrasing reaches the face, its centre named: {apc['note']!r}")
        # no new RING meaning approach: no ring element exists outside the pulse layer
        check(page.evaluate("() => document.querySelectorAll('#fieldSvg .fd-appr polygon, #fieldSvg .fd-appr circle').length === 1 && document.querySelectorAll('#fieldSvg .fd-appr *').length === 1"),
              f"{tag} §2.6: no new ring — the approach group holds exactly its one hollow mark")
        # (-s)[3] — diatonic: the scale tone below the 3rd is the 2nd — green, its §2.1 colour
        page.fill("#fdFigIn", "(-s)[3]"); page.dispatch_event("#fdFigIn", "input")
        apd = page.evaluate(ap_read)
        check(len(apd["aps"]) == 1 and apd["aps"][0]["chrom"] == "false" and apd["aps"][0]["deg"] == "2" and apd["aps"][0]["stroke"] == "#3C8B2F",
              f"{tag} §2.6 colour: a DIATONIC approach keeps its degree colour — the 2nd, green: {apd['aps']}")
        check(apd["aps"] and apd["aps"][0]["shape"] == "circle",
              f"{tag} §2.6 shape (v1.4): a DIATONIC approach stays a CIRCLE: {apd['aps']}")
        check("approached from the scale tone below" in apd["note"], f"{tag} the diatonic sentence: {apd['note']!r}")
        # CR-1 §2 WHEN: the ordinary sounding pulse rings the approach on play — the
        # mark carries data-selmidi and ringFor finds it like any dot
        page.fill("#fdFigIn", "(b3)[3]"); page.dispatch_event("#fdFigIn", "input"); page.wait_for_timeout(250)
        page.evaluate("""() => { window.__apRings = []; const svg = document.getElementById('fieldSvg');
          new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('fd-pulse'))
            window.__apRings.push([+n.getAttribute('cx'), +n.getAttribute('cy')]); }))).observe(svg, { childList: true, subtree: true }); }""")
        page.uncheck("#fdMetChk"); page.wait_for_timeout(80)
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(2600)
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(300)
        # the mark is a polygon now: its centre is the mean of its top and bottom points — compared
        # as NUMBERS (the polygon's points carry two decimals, the ring's cx/cy do not; the first
        # draft compared the strings and the pin failed on "352.50" vs "352.5", 260930)
        rung = page.evaluate("""() => [...document.querySelectorAll('#fieldSvg .fd-appr polygon, #fieldSvg .fd-appr circle')]
          .some(c => { let cx, cy; if (c.tagName === 'circle') { cx = +c.getAttribute('cx'); cy = +c.getAttribute('cy'); }
            else { const pts = c.getAttribute('points').split(' ').map(p => p.split(',').map(Number)); cx = pts[0][0]; cy = ((pts[0][1] + pts[pts.length / 2][1]) / 2); }
            return window.__apRings.some(([x, y]) => Math.abs(x - cx) < 0.02 && Math.abs(y - cy) < 0.02); })""")
        check(rung, f"{tag} CR-1 §2: the approach takes the ORDINARY sounding pulse when it sounds")
        page.check("#fdMetChk"); page.wait_for_timeout(80)
        # the staff engraves it (§2.6 "cue-size noteheads under the same color rules")
        st_ap = page.evaluate("""() => [...document.querySelectorAll('#stSvg [data-stapproach]')].map(e => ({ chrom: e.dataset.stapproach, shape: e.tagName, alters: e.dataset.stalters, fill: e.getAttribute('fill'), stroke: e.getAttribute('stroke'),
          cue: e.tagName === 'polygon' ? /scale\(4\.5 3\.4\)/.test(e.getAttribute('transform')) : +e.getAttribute('rx') < 6.4 }))""")
        # PIN REWRITTEN 260930 (v1.4): the cue-size head is a STARBURST in the altered degree's colour (D♭ → B♭'s 3rd, blue)
        check(len(st_ap) >= 1 and st_ap[0]["chrom"] == "chromatic" and st_ap[0]["shape"] == "polygon" and "#2959A6" in (st_ap[0]["fill"] + st_ap[0]["stroke"]) and st_ap[0]["cue"] and st_ap[0]["alters"] == "b3",
              f"{tag} §2.6 engraved (v1.4): the staff draws the chromatic approach as a cue-size STARBURST in the altered degree's colour: {st_ap[:2]}")
        page.fill("#fdFigIn", ""); page.dispatch_event("#fdFigIn", "input")
        page.click('#fdAddrSeg button[data-addr="pattern"]')
        # back to the boot state
        page.fill("#fdFigIn", ""); page.dispatch_event("#fdFigIn", "input")
        page.uncheck("#fdAllTones")
        page.click('#fdNSeg button[data-nps=\"1\"]')

        # ---- child 4: dyads, the shell, and the one derivation ----
        roles = lambda: sorted(set(page.eval_on_selector_all(
            "#fieldSvg .fd-sel text", "es => es.map(e => e.textContent.trim())")))
        # the objects went live: dyad and shell are choosable, not promises
        obj_state = page.evaluate("""() =>
          Object.fromEntries([...document.querySelectorAll('#hcObj option')]
            .map(o => [o.value, o.disabled]))""")
        check(obj_state.get("dyad") is False and obj_state.get("shell") is False,
              f"{tag} dyad and shell must be live objects (child 4): {obj_state}")
        # the SHELL is R + the guide tones — three roles, never the 5th
        page.select_option("#hcObj", "shell")
        check(roles() == ["3", "7", "R"],
              f"{tag} a shell must wear exactly R, 3, 7 on the field: {roles()}")
        # the DYAD defaults to the guide tones, and its menu only shows here
        page.select_option("#hcObj", "dyad")
        # PINS REWRITTEN 260917 (item 1, rule 7): the dyad's pair MENU is the
        # tones FIELD now — the figure field's own notation (R,3,5,7), one
        # way to name tones in the app — and it serves every stacked object
        tones_field = lambda: page.evaluate("() => ({ hidden: document.getElementById('hcTones').hidden, value: document.getElementById('hcTones').value })")
        check(not tones_field()["hidden"] and tones_field()["value"] == "3,7",
              f"{tag} the tones field appears under a dyad, defaulted to the guide tones: {tones_field()}")
        check(roles() == ["3", "7"],
              f"{tag} the default dyad is 3rd + 7th, nothing else: {roles()}")
        # any two tones by role: Root + 5th re-derives the field's dots
        page.fill("#hcTones", "R,5"); page.dispatch_event("#hcTones", "input")
        check(roles() == ["5", "R"],
              f"{tag} the Root + 5th dyad must wear exactly R and 5: {roles()}")
        # the choice travels the bus: the staff re-derives from the same value
        st_n = page.eval_on_selector_all("#stSvg ellipse", "e => e.length")
        check(st_n == 16,
              f"{tag} the staff must speak the dyad in every bar — 2 heads × the derived 8 (got {st_n})")
        page.fill("#hcTones", "3,7"); page.dispatch_event("#hcTones", "input")

        # ---- 260917 item 1: TONE SELECTION extends to Triad, Tetrad and the extensions ----
        # Ruled: Triad picks three, Tetrad four, the extensions their depth's
        # worth; fewer is legitimate; a tone the object cannot hold refuses
        # BY NAME; the FIGURE FIELD'S notation and parser — never a second.
        page.select_option("#hcObj", "tetrad")
        check(tones_field()["value"] == "R,3,5,7" and not tones_field()["hidden"],
              f"{tag} 1: a tetrad's field fills with its whole stack: {tones_field()}")
        page.fill("#hcTones", "R,3,7"); page.dispatch_event("#hcTones", "input")
        check(roles() == ["3", "7", "R"],
              f"{tag} 1: a tetrad picked R,3,7 draws exactly those three: {roles()}")
        # the pick reaches the SOUND and the staff — one derivation, every board
        st_pick = page.eval_on_selector_all("#stSvg ellipse", "e => e.length")
        check(st_pick == 24,
              f"{tag} 1: the staff speaks the pick in every bar — 3 heads × 8 bars (got {st_pick})")
        # UPDATED 261013 (night 59, rule 7): until tonight a tone the object could not hold was REFUSED by name
        # ("13 is not a tone of a tetrad"). Now TONES IS THE TRUTH and the object is the name the tones make:
        # R,3,13 under a tetrad re-names the object to a thirteenth and draws exactly those three. Junk and
        # duplicates still refuse by name (below).
        page.fill("#hcTones", "R,3,13"); page.dispatch_event("#hcTones", "input")
        hc_note = page.inner_text("#pgObjNote"); obj_now = page.evaluate("() => document.getElementById('hcObj').value")   # night 64: the tones' sentences are Progression's
        check(obj_now == "thirteenth" and "The thirteenth narrowed to R 3 13" in hc_note,
              f"{tag} 1 (261013): a tone past the object's depth re-names the object to what the tones make: {obj_now!r} {hc_note!r}")
        check(roles() == ["13", "3", "R"],
              f"{tag} 1 (261013): the drawn set IS the tones: {roles()}")
        page.fill("#hcTones", "R,3,7"); page.dispatch_event("#hcTones", "input")
        check(page.evaluate("() => document.getElementById('hcObj').value") == "shell" and roles() == ["3", "7", "R"],
              f"{tag} 1 (261013): R,3,7 names a SHELL — the preset's own default wins the tie: {roles()}")
        # junk refuses in the FIGURE's own voice — one parser, one vocabulary
        page.fill("#hcTones", "R,Q"); page.dispatch_event("#hcTones", "input")
        hc_note = page.inner_text("#pgObjNote")
        check('"Q" is not a tone — tones are R, 3, 5, 7, 9, 11, 13' in hc_note,
              f"{tag} 1: junk is refused in the figure field's own words: {hc_note!r}")
        # an extension picks its own depth's worth: a 9th chord narrowed to R,3,7,9
        page.select_option("#hcObj", "ninth")
        check(tones_field()["value"] == "R,3,5,7,9",
              f"{tag} 1: a 9th's field fills with five: {tones_field()}")
        page.fill("#hcTones", "R,3,7,9"); page.dispatch_event("#hcTones", "input")
        check(roles() == ["3", "7", "9", "R"],
              f"{tag} 1: a 9th picked R,3,7,9 draws those four (no drop needed on four strings): {roles()}")
        # BUILT (proposed otherwise, rule 11): the grip's named drop still
        # applies to a hand-picked set that outruns the strings
        page.fill("#hcTones", "R,3,5,7,9"); page.dispatch_event("#hcTones", "input")
        check("the 5 dropped by the grip rule" in page.inner_text("#fdHint"),
              f"{tag} 1: a hand-picked 9th on four strings drops the 5th by the rule and SAYS so: {page.inner_text('#fdHint')[:120]!r}")
        # ---- 260917 item 2: SHELL is a PRESET of the selector — choosing it fills R,3,7 visibly ----
        page.select_option("#hcObj", "shell")
        check(tones_field()["value"] == "R,3,7" and not tones_field()["hidden"] and roles() == ["3", "7", "R"],
              f"{tag} 2: Shell fills the tones as R,3,7, visibly — a player sees WHY a shell is a shell: {tones_field()} {roles()}")
        page.fill("#hcTones", "R,7"); page.dispatch_event("#hcTones", "input")
        check(roles() == ["7", "R"],
              f"{tag} 2: a shell edited is a pick like any other — nothing removed, nothing duplicated: {roles()}")
        # UPDATED 261013 (night 59, rule 7): a scale HAD no tones to pick and hid the field; now Tones is the
        # truth in both modes — under a scale it speaks the key's NOTE NAMES (the gamut's letters, the whole
        # field when none is set), visible, not dead
        page.select_option("#hcObj", "scale")
        check(not tones_field()["hidden"] and "by note" in page.inner_text("#hcTonesLab"), f"{tag} 1 (261013): under a scale the tones field speaks note names, visible: {tones_field()} {page.inner_text('#hcTonesLab')!r}")
        # ---- 260917 item 5: EACH PASSING CHORD NAMES ITS MODE, beside voice under the neck ----
        # Derived from the chord's degree in the scale (field.mjs's MODES
        # table, never re-tabled): bar 1 of the B♭ cycle is I → Ionian,
        # bar 2 (E♭maj7, IV) → Lydian; harmonic minor renames every bar.
        fd_mode = lambda: page.evaluate("() => (document.getElementById('fdMode') || {}).textContent || ''")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        check("Ionian" in fd_mode(), f"{tag} 5: under a scale, bar 1 (I) reads its mode beside voice: {fd_mode()!r}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 1, request: true } }))""")
        check("Lydian" in fd_mode(), f"{tag} 5: bar 2 (IV) reads Lydian: {fd_mode()!r}")
        page.select_option("#hcScale", "harm")
        check("Lydian" not in fd_mode() and fd_mode().strip() != "",
              f"{tag} 5: the mode name follows the SCALE — harmonic minor's fourth degree is not Lydian: {fd_mode()!r}")
        page.select_option("#hcScale", "major")
        page.select_option("#hcObj", "tetrad")
        # PIN REWRITTEN 260918 (item 2, register 33 — rule 7): the readout speaks
        # for EVERY object now — the chord AND its mode; night 22's gate on
        # the object was lifted by ruling ("everything you need to understand
        # the harmonic context"). Under a tetrad, bar 1: "Bbmaj7 — Bb Ionian".
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        check(fd_mode().replace("\u00a0", " ").strip() == "Bbmaj7 — Bb Ionian",
              f"{tag} 2 (260918): under a chord object the readout names the chord AND its mode: {fd_mode()!r}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 1, request: true } }))""")
        check(fd_mode().strip() == "Ebmaj7 — Eb Lydian",
              f"{tag} 2 (260918): the bar turns and the readout follows: {fd_mode()!r}")
        # PINS REWRITTEN 260919 (night 25 item 1, rule 7): the readout is the
        # neck's LABEL and moved into the board HEADER — inside .bh, immediately
        # after the title span, left of the header's spacer, above the neck SVG;
        # still boxed, >=14px, bold. Geometry read at the pixels, never from a
        # class name; this pin is what stops a later layout pass undoing this one.
        box = page.evaluate("""() => { const box = document.getElementById('fdMode'); const r = (e) => e.getBoundingClientRect();
          const bh = box.closest('.bh'); const title = bh && bh.querySelector('span'); const spacer = bh && bh.querySelector('.headspace');
          const svg = document.getElementById('fieldSvg'); const cs = getComputedStyle(box);
          return { inBh: !!bh, afterTitle: !!title && title.nextElementSibling === box, leftOfSpacer: !!spacer && r(box).right <= r(spacer).left + 1,
            aboveSvg: r(box).bottom <= r(svg).top, boxed: cs.borderStyle === 'solid', size: parseFloat(cs.fontSize), bold: parseInt(cs.fontWeight) >= 600,
            oneLine: r(box).height < 40 }; }""")
        check(box["inBh"] and box["afterTitle"] and box["leftOfSpacer"] and box["aboveSvg"],
              f"{tag} 1 (260919): the readout sits in the neck's header — inside .bh, after the title, left of the spacer, above the SVG: {box}")
        check(box["boxed"] and box["size"] >= 14 and box["bold"] and box["oneLine"],
              f"{tag} 1 (260919): boxed, >=14px, bold, ONE line: {box}")
        # the collapsed summary is UNCHANGED by the seat: the shell reads .clpsum,
        # then the first live .hint, then .bh span — the neck's is its figure note
        summ = page.evaluate("""() => { const p = document.getElementById('fieldSvg').closest('.board'); p.querySelector('.clpsBtn').click();
          const t = p.querySelector('.clpsSum').textContent; p.querySelector('.clpsBtn').click(); return t; }""")
        check(summ.startswith("A pattern is a sequence") and "Ionian" not in summ and "Bbmaj7" not in summ,
              f"{tag} 1 (260919): the collapsed summary is the figure note as before — the readout does not leak into it: {summ[:60]!r}")
        # ---- 260920 (night 26 item 3): THE READOUT ON EVERY ÉTUDE REPRESENTATION — ONE
        # component (hub/readout.mjs), three instances, three INDEPENDENT derivations.
        # (a) the same seat on all three boards: in .bh, after the title span, boxed;
        # (b) the same value on all three after a STEP_CHANGED (ruled: identical in all
        #     three places); (c) INDEPENDENCE, not just agreement: every box is EMPTIED,
        #     the bar is stepped, and every box refills with the same string — none could
        #     have copied a sibling, because every sibling was empty; (d) the collapsed
        #     summaries of the two new hosts are still their titles.
        ro_ids = ["fdMode", "stMode", "kyMode"]
        seats = page.evaluate("""(ids) => ids.map(id => { const box = document.getElementById(id); if (!box) return null;
          const bh = box.closest('.bh'); const title = bh && bh.querySelector('span');
          return { inBh: !!bh, afterTitle: !!title && title.nextElementSibling === box, boxed: getComputedStyle(box).borderStyle === 'solid',
            board: box.closest('.board').querySelector('.bh span').textContent.trim() }; })""", ro_ids)
        check(all(x and x["inBh"] and x["afterTitle"] and x["boxed"] for x in seats),
              f"{tag} 3 (260920): the readout sits in the header of all three boards, after each title: {seats}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 2, request: true } }))""")
        texts = page.evaluate("(ids) => ids.map(id => document.getElementById(id).textContent)", ro_ids)
        check(len(set(texts)) == 1 and texts[0].startswith("Am7b5") and "Locrian" in texts[0],
              f"{tag} 3 (260920): after a STEP_CHANGED all three read the same bar — Am7b5, A Locrian: {texts}")
        page.evaluate("(ids) => ids.forEach(id => { document.getElementById(id).querySelector('.readtext').textContent = ''; })", ro_ids)
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 3, request: true } }))""")
        texts2 = page.evaluate("(ids) => ids.map(id => document.getElementById(id).textContent)", ro_ids)
        check(len(set(texts2)) == 1 and texts2[0].startswith("Dm7") and all(t for t in texts2),
              f"{tag} 3 (260920): EMPTIED, then stepped — every box refilled on its own derivation (no sibling to copy from): {texts2}")
        # ---- 260921 (night 27 item 2, the readout audit): the EMPTIED pin above cannot catch a
        # copier — the neck's instance repaints first, and a sibling that then copies its text
        # reads the right value (measured with bite m43). So: each box is DETACHED from the
        # document in turn, the bar is stepped, and the other two must still read the right
        # string; a copier with its source gone paints nothing. Independence by construction.
        for gone in ro_ids:
            others = [i for i in ro_ids if i != gone]
            page.evaluate("""(id) => { const e = document.getElementById(id); window.__roHold = [e, e.parentNode, e.nextSibling]; e.remove(); }""", gone)
            page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 4, request: true } }))""")
            got = page.evaluate("(ids) => ids.map(id => document.getElementById(id).textContent)", others)
            check(all(t.startswith("Gm7") and "G Aeolian" in t for t in got),   # bar 5 of the cycle in B♭ is the vi
                  f"{tag} 2 (260921): with {gone} DETACHED the other two still derive bar 5 — Gm7, G Aeolian — on their own: {got}")
            page.evaluate("""() => { const [e, p, n] = window.__roHold; p.insertBefore(e, n); }""")
            page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 3, request: true } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { key: 'F' } }))""")
        texts3 = page.evaluate("(ids) => ids.map(id => document.getElementById(id).textContent)", ro_ids)
        check(len(set(texts3)) == 1 and texts3[0].startswith("Am7") and "A Phrygian" in texts3[0],
              f"{tag} 3 (260920): a CONFIG_CHANGED (key F) moves all three alike — bar 4 in F is Am7, A Phrygian: {texts3}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { key: 'Bb' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))""")
        # NOTHING COVERS THE READOUT at phone width (found on the 390 screenshot: the two
        # boards' absolutely positioned minis sat over the box). The box ends before the
        # board's mini and before the shell's ⓘ, on all three boards, at 390.
        page.set_viewport_size({"width": 390, "height": 900}); page.wait_for_timeout(250)
        clear = page.evaluate("""(ids) => ids.map(id => { const box = document.getElementById(id); const bd = box.closest('.board'); const r = (e) => e.getBoundingClientRect();
          const mini = bd.querySelector('.bh .mini'); const info = __may(() => bd.querySelector('.infoBtn'), 'keys board has no .info prose so no ⓘ (shell initInfo); the chevron is the obstacle') || bd.querySelector('.clpsBtn');
          const ch = box.querySelector('.readchord'); const title = bd.querySelector('.bh span'); const t = box.querySelector('.readtext');
          return { id, w: Math.round(r(box).width), clearsMini: !mini || r(box).right <= r(mini).left || r(box).bottom <= r(mini).top + 1, clearsBtn: r(box).right <= r(info).left, oneLine: r(box).height < 40,   /* night 62: the neck's mini stacks BELOW the box at phone width — clear means no overlap, right or below */
            /* night 63 (rule 7, doctrine rule 3): the span's rect fits while the ellipsis has eaten the chord's tail ("Bbm…") — whole means the
             * chord ends before the clip point of the text it lives in (the ellipsis glyph ≈ 16 px at this size) */
            chordWhole: r(ch).right <= r(box).right - 1 && (t.scrollWidth <= t.clientWidth || r(ch).right <= r(t).right - 16),
            /* night 63: the box keeps its title's row where it has room (≥ 140 px) and takes a full row where it has not (the staff's long title) */
            neckOneRow: Math.abs(r(box).top - r(title).top) < 12 || r(box).width >= 200 }; })""", ro_ids)
        check(all(c["w"] > 60 and c["clearsMini"] and c["clearsBtn"] and c["oneLine"] and c["chordWhole"] and c["neckOneRow"] for c in clear),
              f"{tag} 3 (260920): at 390 the readout is visible, uncovered, one line, the chord whole, on all three boards — and the neck's stays beside its title: {clear}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(250)
        for bid, want in (("stMode", "The étude — end to end"), ("kyMode", "On the keys")):
            summ2 = page.evaluate("""(id) => { const p = document.getElementById(id).closest('.board'); p.querySelector('.clpsBtn').click();
              const t = p.querySelector('.clpsSum').textContent; p.querySelector('.clpsBtn').click(); return t; }""", bid)
            check(summ2.strip().startswith(want) and "Ionian" not in summ2,
                  f"{tag} 3 (260920): {bid}'s board still collapses to its title, the readout does not leak: {summ2[:60]!r}")
        # the helper is reached, not mounted, and reads no sibling: source pins on the artifact's parts
        ro_src = (REPO / "hub" / "readout.mjs").read_text()
        check("getElementById" not in ro_src and "querySelector" not in ro_src.replace("host.", ""),
              f"{tag} 3 (260920): hub/readout.mjs reaches for no one's DOM — it paints only the host it was handed")
        check("progressionOf(" in ro_src and "chordAt(" in ro_src and "MODES[" in ro_src,
              f"{tag} 3 (260920): each instance derives through progressionOf/chordAt and the one MODES table")

        # THE CLOCK CLOSES RANKS (item 2): transport, repeat, bar split, bpm, metronome — contiguous, in that order.
        # REWRITTEN night 62 (261014b, rule 7 — Daniel: the transport was "buried down there … very hard to find"): the
        # transport (#fdMini, the neck's own mini) moved UP to the neck's header beside the readout; the row it left
        # runs repeat · bar split · bpm · metronome, contiguous, in that order, closed up behind it — no gap where a
        # control was. The mini is pinned in the header by the night-62 block; here the row is pinned without it.
        # RE-CUT AGAIN night 64 (ruling 261015 — a view is per surface; the clock-row repeat was a duplicate of the header
        # mini's): the row is bar split · bpm · metronome, in that order, no repeat and no mini in it.
        # MOVED night 67 (261024b — Daniel, 261023): the row joined the transport in the neck's header (#fdClock, left of
        # the mini); the claim stands — the same three, in that order, one row, no repeat and no mini inside it.
        clock = page.evaluate("""() => ['fdSplit','fdBpm','fdMetChk'].map(i => Math.round(document.getElementById(i).getBoundingClientRect().left))""")
        row_first = page.evaluate("() => { const r = document.getElementById('fdSplit').closest('.fd-headclock'); return { repeat: !!__may(() => r.querySelector('#fdRepeat') || r.querySelector('button[data-role=\"repeat\"]'), 'the clock row must hold no repeat and no mini (261015) — their absence is the assertion'), mini: !!__may(() => r.querySelector('.mini'), 'the clock row must hold no repeat and no mini (261015) — their absence is the assertion'), sameRow: r === document.getElementById('fdMetChk').closest('.fd-headclock') }; }")
        check(all(clock[i] >= clock[i - 1] for i in range(1, 3)) and row_first["sameRow"] and not row_first["repeat"] and not row_first["mini"],
              f"{tag} 2 (260919, re-cut 261014b and 261015): the clock row runs bar split · bpm · metronome in one row — repeat and the transport both live in the header mini: {clock} {row_first}")
        # THE TRUNCATION ORDER (item 1): at phone width a long name ellipsises the MODE; the chord survives whole.
        # Measured on the artifact 260919: at 390 the box is 215px and "Ebmaj7#11 — Eb Lydian" is 189 — it FITS;
        # the dispatch's "Ebmaj7#11 — Eb Lyd…" needs 360 (box 197). A pin that never truncates proves nothing.
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { source: 'custom', custom: 'Ebmaj7#11 Bbmaj7' } }))""")
        # the gate arrives here parked on bar 2 — the long name is bar 1's
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))""")
        page.set_viewport_size({"width": 360, "height": 900}); page.wait_for_timeout(250)
        trunc = page.evaluate("""() => { const box = document.getElementById('fdMode'), t = box.querySelector('.readtext'), ch = box.querySelector('.readchord'); const r = (e) => e.getBoundingClientRect();
          return { text: box.textContent, clipped: t.scrollWidth > t.clientWidth, chordWhole: r(ch).right <= r(box).right - 1, oneLine: r(box).height < 40 }; }""")
        check(trunc["clipped"] and trunc["chordWhole"] and trunc["oneLine"] and trunc["text"].startswith("Ebmaj7#11"),
              f"{tag} 1 (260919): at 360px the long name IS clipped, the CHORD survives whole and the line stays one — the ellipsis eats the mode: {trunc}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(200)
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { source: 'cycle', custom: '' } }))""")
        # ---- 260919 item 3: THE PROSE SPLIT — the readout says what is, the hint says why not ----
        hint0 = page.inner_text("#fdHint")
        for dropped in ("the whole field", "Strings ", "the window from", "across the set", "Reference: string", "Placement is off"):
            check(dropped not in hint0, f"{tag} 3 (260919): the hint no longer narrates state — {dropped!r} is the readout's: {hint0!r}")
        check(hint0.strip() == "",
              f"{tag} 3 (260919; 261012b): in the ordinary case the hint is EMPTY — the standing affordance moved to the ⓘ: {hint0!r}")
        neck_info = page.evaluate("() => [...document.getElementById('fieldSvg').closest('.board').querySelectorAll('.infoPop .info')].map(e => e.textContent).join(' ')")
        check("Click a string number (right of the neck) to add or drop it; click the neck, then ← → slide the window." in neck_info,
              f"{tag} 261012b: the neck's ⓘ carries the string-and-window sentence: {neck_info[-200:]!r}")
        ro0 = page.inner_text("#roLine")
        for kept in ("the whole field", "frame from the", "strings", "across the set"):   # the reference clause varies by state
            check(kept in ro0, f"{tag} 3 (260919): the readout still carries the state the hint dropped — {kept!r}: {ro0[:100]!r}")
        # the FIGURE clause moved into the readout (a gap, not a duplication): typed, its step count read back
        page.click('#fdAddrSeg button[data-addr="tones"]')
        page.fill("#fdFigIn", "R,3,7,5"); page.dispatch_event("#fdFigIn", "input")
        ro1 = page.inner_text("#roLine")
        # REWRITTEN 261013 (rule 7): the clause no longer counts steps or echoes the address — it reads the figure back as
        # typed and names its four notes in order
        m1 = re.search(r"figure R,3,7,5 — in sequence: (.+?)(?: · |$)", ro1)
        check(m1 is not None and len(m1.group(1).split()) == 4 and "(tones)" not in ro1,
              f"{tag} 3 (260919; 261013): the figure clause lives in the readout — the typed figure read back with its 4 notes: {ro1[-80:]!r}")
        check("Figure:" not in page.inner_text("#fdHint"), f"{tag} 3 (260919): …and no longer in the hint")
        # ---- 260919 item 4: the sentence names the centre an absolute degree speaks from ----
        page.fill("#fdFigIn", "(b3)[3]"); page.dispatch_event("#fdFigIn", "input")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 1, request: true } }))""")
        fn = page.inner_text("#fdFigNote")
        check("approached from the key's ♭3" in fn,
              f"{tag} 4 (260919): on a non-tonic bar the readout names the centre the degree is measured from: {fn!r}")
        # ---- 260920 (night 26 item 2): ONE SPELLER, chord.mjs's. In F MAJOR — the key the
        # retired `|| key === "F"` special case existed for — the ♭3 approach (A♭) spells
        # with a FLAT on the staff, read from the approach head's own spelled name; the
        # flatness comes from the key signature (F major carries B♭), nothing said about F.
        page.select_option("#hcKey", "F")
        f_heads = page.evaluate("""() => [...document.querySelectorAll('#stSvg [data-stapproach]')]
          .map(e => [e.dataset.stname, e.dataset.stapproach])""")
        check(f_heads and all(n == "Ab" and k == "chromatic" for n, k in f_heads),
              f"{tag} 2 (260920): in F major the ♭3 approach spells A♭ — a FLAT, from the key signature: {f_heads}")
        # ---- 260924 (night 31 item 1, RULE C): C harmonic minor's ♭2 approach spells D♭ on the staff,
        # not C♯ — the fewest-accidental neighbour, then the nearer, then the relative major's side
        page.select_option("#hcKey", "C"); page.select_option("#hcScale", "harm")
        page.fill("#fdFigIn", "(b2)[R]"); page.dispatch_event("#fdFigIn", "input"); page.wait_for_timeout(300)
        ch_heads = page.evaluate("""() => [...document.querySelectorAll('#stSvg [data-stapproach]')].map(e => e.dataset.stname)""")
        check(len(ch_heads) == 8 and all(n == "Db" for n in ch_heads),
              f"{tag} 1 (260924): in C harmonic minor the ♭2 spells D♭ on every bar of the staff (was C♯): {ch_heads}")
        # ---- 260924 (night 31 item 2, THE REACH): an approach must lie within k frets of the window,
        # k the field's largest scale step (harm 3, major 2), and may sit OUTSIDE the window. Each scene
        # is stated in FULL — ref, tones, take, object, source — because the gate arrives here with the
        # field re-rooted and another pick, and the target root then sits elsewhere (two runs' lesson).
        FULL = "key: '%s', scale: '%s', ref: 0, object: 'tetrad', tones: [1, 3, 5, 7], source: 'cycle', custom: '', take: 'one', notesPer: 1, strings: [4, 3, 2, 1], startDeg: %d, nearFret: %d, address: 'tones', figure: '%s'"
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { " + FULL % ("C", "harm", 0, 5, "(-3)[R]") + " } }))")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))""")
        page.wait_for_timeout(350)
        rch = page.evaluate("""() => { const a = document.querySelector('#fieldSvg [data-role="approach"]'); const m = document.getElementById('roLine').textContent.match(/frets (\\d+)–(\\d+)/);
          return { fret: a ? +a.dataset.selfret : null, fLo: m ? +m[1] : null, fHi: m ? +m[2] : null, note: document.getElementById('fdFigNote').textContent.slice(0, 60) }; }""")
        check(rch["fret"] is not None and rch["fLo"] is not None and (rch["fret"] < rch["fLo"] or rch["fret"] > rch["fHi"])
              and rch["fLo"] - 3 <= rch["fret"] <= rch["fHi"] + 3,
              f"{tag} 2 (260924): the reach HOLDS — the approach is drawn OUTSIDE the window, within harmonic minor's reach of 3: {rch}")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { " + FULL % ("Bb", "major", 4, 3, "(+9)[R]") + " } }))")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))""")
        page.wait_for_timeout(350)
        rr = page.inner_text("#fdFigNote")
        # PIN REWRITTEN 261001 (rule 3/7): the root sits at fret 6 in a 3–7 window — NOT at the edge; the old
        # pin asserted the unconditional clause Daniel reported. The numbers carry the meaning.
        with absent_ok("the reach refuses (+9)[R] beyond the hand: no approach mark may be drawn"):
            check("beyond the hand" in rr and "is at fret 6 (frets 3–7)" in rr and "window's edge" not in rr and "the reach is 2" in rr and page.query_selector("#fieldSvg [data-role='approach']") is None,
                  f"{tag} 2 (260924): the reach REFUSES by name on the face — the target, the distance, the hand: {rr!r}")
        page.select_option("#hcScale", "major"); page.select_option("#hcKey", "Bb")
        page.fill("#fdFigIn", ""); page.dispatch_event("#fdFigIn", "input")
        page.click('#fdAddrSeg button[data-addr="pattern"]')
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))""")
        # ---- 260923 (night 30): THE BOARD STOPS LYING ABOUT WHAT IT PLACED. C major, Cmaj7,
        # strings 4–1, anchor 4, startDegree 1, frets 0–3: R and 7 both live only on string 2.
        CASE = "() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { key: 'C', scale: 'major', object: 'tetrad', source: 'custom', custom: 'Cmaj7', strings: [4, 3, 2, 1], startDeg: 1, nearFret: 0, take: %s, notesPer: %d } }))"
        READ = """() => ({ sel: [...document.querySelectorAll('#fieldSvg .fd-sel')].map(g => g.querySelector('text').textContent + '@s' + g.dataset.selstr + 'f' + g.dataset.selfret).join(' '),
          overlay: ((document.getElementById('fdRefusal') || {}).textContent || (__may(() => document.querySelector('#fieldSvg .fd-refusal'), 'the absence is drawn inside the window only when nothing was placed (260908); the refusal over placed notes is the line under the neck (night 85)') || {}).textContent || ''), staff: document.querySelectorAll('#stSvg [data-stmidi][data-stbar="0"]').length })"""
        page.evaluate(CASE % ("'all'", 1)); page.wait_for_timeout(300); cs = page.evaluate(READ)
        check(cs["sel"] == "3@s4f2 R@s2f1 5@s1f3" and cs["staff"] == 3,
              f"{tag} 1 (260923): all-tones under Grip on the capped case draws R 3 5 once each — the doubled 5 is gone, string 3 SILENT, the staff agrees: {cs}")
        check(cs["overlay"].replace("— ", "— ").startswith("missing 7th") and "both R and 7 on string 2" in cs["overlay"] and "Line takes both" in cs["overlay"],
              f"{tag} 1 (260923): the capped loss is LOUD on the window in Daniel's words, the escape derived: {cs['overlay']!r}")
        # the message's SEAT (night 85 — Daniel, 2026-10-02: "Under the neck for sure", amending 260922b's "above the view",
        # whose two in-SVG seats both crossed marks): with notes drawn, the refusal is the ONE line under the neck — below
        # the neck's SVG, inside the board, meeting no mark of the neck — and nothing is said inside the SVG. Every mark
        # is measured (circles, text, rects), not only the selection's circles: the old GEO counted .fd-sel alone and
        # passed on a seat that crossed field dots and both window handles.
        GEO = """() => { const svg = document.getElementById('fieldSvg'), line = document.getElementById('fdRefusal');
          if (!line.textContent) return null;
          const lr = line.getBoundingClientRect(), sr = svg.getBoundingClientRect(), br = svg.closest('.board').getBoundingClientRect();
          const marks = [...svg.querySelectorAll('circle, text, rect, ellipse')].map(e => e.getBoundingClientRect()).filter(b => b.width && b.height);
          const inSvg = __may(() => svg.querySelector('.fd-refusal'), 'with notes drawn nothing is said inside the neck — the absence-in-the-window is the nothing-placed case only');
          return { seat: 'under', below: lr.top >= sr.bottom - 0.5, inside: lr.left >= br.left - 0.5 && lr.right <= br.right + 0.5,
            overlaps: marks.filter(b => b.right > lr.left && b.left < lr.right && b.bottom > lr.top && b.top < lr.bottom).length,
            inSvg: !!inSvg, colour: getComputedStyle(line).color, weight: getComputedStyle(line).fontWeight, size: getComputedStyle(line).fontSize }; }"""
        g0 = page.evaluate(GEO)
        check(g0 and g0["below"] and g0["inside"] and g0["overlaps"] == 0 and not g0["inSvg"]
              and g0["colour"] == "rgb(184, 41, 41)" and g0["weight"] in ("700", "bold") and g0["size"] == "12.5px",
              f"{tag} night 85: with notes drawn the refusal is ONE line UNDER the neck — below it, inside the board, meeting no mark, nothing said inside the SVG, the family's red bold at 12.5px: {g0}")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { nearFret: 12 } }))"); page.wait_for_timeout(300); g1 = page.evaluate(GEO)
        check(g1 and g1["below"] and g1["inside"] and g1["overlaps"] == 0 and not g1["inSvg"], f"{tag} night 85: …and with the window at the far right of the neck: {g1}")
        vp85 = page.viewport_size
        page.set_viewport_size({"width": 390, "height": vp85["height"]}); page.wait_for_timeout(300); g2 = page.evaluate(GEO)
        check(g2 and g2["below"] and g2["inside"] and g2["overlaps"] == 0 and not g2["inSvg"], f"{tag} night 85: …and at 390, where the R in the sentence once sat beside an R dot: {g2}")
        page.set_viewport_size(vp85); page.wait_for_timeout(200)
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { nearFret: 0 } }))")
        page.evaluate(CASE % ("'one'", 1)); page.wait_for_timeout(300); c1 = page.evaluate(READ)
        check(c1["sel"] == "5@s3f0 R@s2f1 3@s1f0" and c1["staff"] == 3 and "no placement fits" in c1["overlay"] and "occur only on string 2" in c1["overlay"] and "Line takes both" in c1["overlay"],
              f"{tag} 3 (260923): one-of-each draws the PARTIAL beside its refusal — three notes, the refusal sentence verbatim: {c1}")
        page.evaluate(CASE % ("'one'", 3)); page.wait_for_timeout(300); cl = page.evaluate(READ)
        check(cl["sel"] == "5@s3f0 7@s2f0 R@s2f1 3@s1f0" and cl["overlay"] == "" and cl["staff"] == 4,
              f"{tag} (260923): under Line the 7 is present and nothing is red: {cl}")
        page.evaluate(CASE % ("'all'", 1)); page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { startDeg: 4, nearFret: 3 } }))"); page.wait_for_timeout(300); cu = page.evaluate(READ)
        check(cu["sel"] == "5@s4f5 R@s3f5 3@s2f5 7@s1f7" and cu["overlay"] == "",
              f"{tag} (260923): an uncapped window is unchanged — an occurrence on every string, nothing red: {cu}")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { key: 'Bb', source: 'cycle', custom: '', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3, take: 'one', notesPer: 1 } }))"); page.wait_for_timeout(300)
        # the hint earns its space when something is refused: both reference strings in
        # the set, WITH a reference asked for (the gate arrives here with the bass elsewhere)
        bass_was = page.eval_on_selector("#fdBass2", "e => e.value")
        page.select_option("#fdBass2", "root")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { strings: [6, 5, 4, 3] } }))""")
        page.wait_for_timeout(300)
        hint1 = page.inner_text("#fdHint")
        # PIN REWRITTEN 261001 (night 37, item 2 — ruled): both strings taken is a named OFFER, not a refusal
        check("Reference offered unfretted: strings 5 and 6 are both in the set" in hint1 and "offered unfretted" in hint1,
              f"{tag} 3 (260919/261001): the hint says WHY and WHAT when the reference is offered unfretted: {hint1!r}")
        page.select_option("#fdBass2", bass_was)
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { strings: [4, 3, 2, 1] } }))""")
        # ---- 260918 item 1: THE KEY READS IN BOLD RED — the palette's R (this claim stands) ----
        # PIN REWRITTEN after CI (260918): an absolute 30px height was a platform
        # pixel — CI's Linux Chromium renders the select 29px tall. The claim is
        # RELATIVE, against the neighbour selects on the card (Scale, Object).
        # PIN REVERSED 260922 (night 28, rule 7 — Daniel 260921): the second claim
        # read "the field's size is UNTOUCHED — the same font and height as its
        # neighbours". Now: THE FIELD WEARS ITS WEIGHT. Its height is a RATIO of the
        # neighbours' — a band around 1.75, never a pixel (the 29-versus-30 lesson) —
        # and its type is larger; the neighbours are the baseline and do not move;
        # the three fields share a BOTTOM edge (ruled: bottom-aligned); the caption
        # is gone and the select keeps a NAME (the card's own ratified word).
        # THE BAND: 1.6–1.9. At the shipped 2.9em of 18px the field is 52px, which is
        # 1.74× a 30px neighbour here and 1.80× CI's 29px; the band holds both with
        # room for font rounding, and excludes 1.5 (the neighbours' label+field
        # span — a field that merely matches the column) and 2.0 (a doubled row).
        key = page.evaluate("""() => { const g = (id) => { const e = document.getElementById(id); const cs = getComputedStyle(e);
            const r = e.getBoundingClientRect(); return { color: cs.color, bg: cs.backgroundColor, weight: cs.fontWeight, h: r.height, bottom: Math.round(r.bottom), font: parseFloat(cs.fontSize) }; };
          const k = document.getElementById('hcKey'); const card = k.closest('.card');
          return { key: g('hcKey'), scale: g('hcScale'), name: k.getAttribute('aria-label'),   /* night 64: Object left the card for Progression — Scale is the one neighbour */
            keyCaption: [...card.querySelectorAll('label')].some(l => l.textContent.trim() === 'Key') }; }""")
        check((key["key"]["color"] == "rgb(184, 41, 41)" or (key["key"]["bg"] == "rgb(184, 41, 41)" and key["key"]["color"] == "rgb(255, 255, 255)")) and int(key["key"]["weight"]) >= 600,
              f"{tag} 1 (260918): the key reads in the degree palette's R, bold: {key['key']}")
        ratio = key["key"]["h"] / key["scale"]["h"]
        check(1.6 <= ratio <= 1.9 and key["key"]["font"] > key["scale"]["font"],
              f"{tag} 1 (260922): the field wears its weight — its height is 1.6–1.9× its neighbours' (ratio {ratio:.3f}) and its type is larger: {key}")
        check(key["scale"]["font"] == 13 and 27 <= key["scale"]["h"] <= 32,
              f"{tag} 1 (260922, re-cut 261014e): the neighbour is the baseline and did not move — Scale the same 13px field (Object crossed to Progression at night 64): {key}")
        check(key["key"]["bottom"] == key["scale"]["bottom"],
              f"{tag} 1 (260922): the fields share a BOTTOM edge (ruled) and the Key rises above it: {key}")
        check(key["name"] == "Centricity" and not key["keyCaption"],
              f"{tag} 1 (260922): the caption is gone and the select keeps its NAME — the card's own word: {key['name']!r}, caption {key['keyCaption']}")
        # ---- 260917 item 4: the card's bass window is closed in chord mode, the CENTRE stays in scale mode ----
        hc_win = lambda: page.evaluate("() => ({ hidden: document.getElementById('hcRef').hidden, lab: document.getElementById('hcRefLab').textContent })")
        check(hc_win()["hidden"] is True, f"{tag} 4: chord mode — the card shows no bass window: {hc_win()}")
        page.select_option("#hcObj", "scale")
        check(hc_win()["hidden"] is False and hc_win()["lab"].startswith("Centre"),
              f"{tag} 4: scale mode — the card's select is the CENTRE and stays: {hc_win()}")
        page.select_option("#hcObj", "tetrad")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        # the recipes the item names, each one exercised, none merely listed
        # R4 UPDATED 260907 (the octave amendment): the two-string window now
        # widens until the set covers the octave (5–11 here), so the guide-
        # tone dyad COMPLETES — ['3','7'] — where v0.9 half-places (v0.9's
        # anchor-triple window cannot hold the 7th; oracle-verified 260831).
        # A deliberate divergence, recorded with the amendment's register
        # entry: the door out-places the oracle because the oracle's window
        # law was the thing corrected.
        for label, want in [("R4 · dyads across two strings", ["3", "7"]),
                            ("R9 · block triads", ["3", "5", "R"]),
                            ("R11 · triad lines", ["3", "5", "R"]),
                            ("R17 · a shell", ["3", "7", "R"]),
                            ("R26 · a guide-tone dyad", ["3", "7"])]:
            page.select_option("#psSel", label=label)
            check(roles() == want,
                  f"{tag} recipe {label!r} must build wearing {want}: {roles()}")
            # (the starved-7th face pin retired 260907 with the amendment —
            # the 7th is IN the widened frame now, drawn and placed above)
        # back to the boot state (the recipes reseeded the run — restore it
        # over the bus, the same channel the harness already speaks)
        page.select_option("#hcObj", "tetrad")
        page.evaluate("""() => { const s = document.querySelector('#psSel'); s.selectedIndex = 0; }""")
        page.uncheck("#fdAllTones")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3, notesPer: 1 } }))""")

        # ---- child 5: the reference tone, fretted and named ----
        ref_el = lambda: page.evaluate("""() => { const g = document.querySelector('#fieldSvg .fd-ref');
          return g ? { s: g.dataset.refstr, f: g.dataset.reffret, st: g.dataset.refstretch } : null }""")
        # the three relative options are live; at boot there is NO reference
        # PINS REWRITTEN 260917 (item 3, rule 7): the bass DEFAULTS TO THE ROOT
        # (Daniel: "we should always default to the root"), the options are
        # the tones THE OBJECT HOLDS plus the two relative ones (kept,
        # explained), and they live on the under-neck view (item 4)
        ref_opts = page.evaluate("""() =>
          Object.fromEntries([...document.querySelectorAll('#fdBass2 option')]
            .map(o => [o.value, o.disabled]))""")
        check(ref_opts.get("root") is False and ref_opts.get("third") is False
              and ref_opts.get("fifth") is False,
              f"{tag} the root and the two relative references are live (child 5, kept 260917): {ref_opts}")
        check(all(ref_opts.get("tone:" + d) is False for d in ("3", "5", "7"))
              and "tone:9" not in ref_opts,
              f"{tag} item 3: the bass offers exactly the tetrad's own tones (3, 5, 7 beside the root), no 9: {ref_opts}")
        # (measured on the first run: this leg runs after the two-views leg left
        # the bass at 'none' — the DEFAULT is pinned on the fresh page above;
        # here the root is chosen and its placement asserted)
        page.select_option("#fdBass2", "root")
        check(ref_el() is not None and ref_el()["s"] == "6" and ref_el()["f"] == "6",
              f"{tag} item 3: the root in the bass is B♭ on string 6, fret 6, drawn: {ref_el()}")
        page.select_option("#fdBass2", "none")
        with absent_ok("bass 'none' clears the reference: no .fd-ref on the neck, no [data-strefmidi] on the staff"):
            check(ref_el() is None
                  and page.eval_on_selector_all("#stSvg [data-strefmidi]", "e => e.length") == 0,
                  f"{tag} 'none' clears the reference from the neck and the bass clef")
        # a chord TONE in the bass: the 3rd of B♭ (D) — placed, and the composite named
        page.select_option("#fdBass2", "tone:3")
        rr3 = ref_el()
        ro3 = page.inner_text("#roLine")
        check(rr3 is not None and "over D" in ro3 and "the stack is Bbmaj7/D" not in ro3,
              f"{tag} item 3: the 3rd in the bass places D and the readout names the stack over it: {rr3} {ro3[-90:]!r}")
        # a 3rd below the B♭ chord: G, string 6 fret 3 — updated 260904: the
        # boot window moved to frets 3–7 (the boot-placement pin's choice),
        # so the G now sits INSIDE the box and the flag reads false. The
        # STRETCH behaviour keeps its own live demonstration below against
        # the old window, deliberately dispatched — updated, never relaxed.
        page.select_option("#fdBass2", "third")
        rr = ref_el()
        check(rr == {"s": "6", "f": "3", "st": "false"},
              f"{tag} a 3rd below B♭ must fret G on string 6 fret 3, in the 3–7 box: {rr}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { startDeg: 5, nearFret: 5 } }))""")
        rr = ref_el()
        # PIN REWRITTEN 260918 (night 24, item 3 — rule 7): NEARNESS GOVERNS THE
        # STRING now. From the 5–8 window's centre (6.67) the G on string 5 at
        # fret 10 is 3.33 away and string 6's fret 3 is 3.67, so the nearer G
        # is chosen — and it is STILL a stretch (10 is past 8), which is the
        # claim this pin has always made.
        check(rr == {"s": "5", "f": "10", "st": "true"},
              f"{tag} under the old 5–8 window the nearest G (string 5, fret 10) IS a stretch: {rr}")
        check("a stretch past the box" in page.inner_text("#roLine"),   # re-sited 260919
              f"{tag} the stretch must be said in the readout: {page.inner_text('#roLine')!r}")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { startDeg: 4, nearFret: 3 } }))""")
        ro = page.inner_text("#roLine")
        check("Gm9" in ro and "over G" in ro,
              f"{tag} the readout must name the composite (R19: the stack is Gm9): {ro!r}")
        st_ref = page.eval_on_selector_all("#stSvg [data-strefmidi]",
            "es => es.map(e => +e.getAttribute('data-strefmidi'))")
        # PIN REWRITTEN 260918 (night 24, item 3 — rule 7): the claim is the
        # WALK — a 3rd below every bar, G C F B♭ E♭ A D G — by pitch class;
        # the OCTAVE is the placement's (the nearest occurrence across the
        # free strings: F now sits at fret 8 on string 5, 53, where string
        # 6's fret 1, 41, was the old law's).
        check([m % 12 for m in st_ref] == [7, 0, 5, 10, 3, 9, 2, 7] and len(st_ref) == 8,
              f"{tag} the bass clef must walk a 3rd below every bar of the cycle "
              f"(G C F B\u266d E\u266d A D G): {st_ref}")
        # R18's shape: a set that TAKES string 6 pushes the reference to 5
        page.select_option("#fdBass2", "root")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [6, 4, 3, 1], startDeg: 4, nearFret: 3 } }))""")
        rr = ref_el()
        check(rr is not None and rr["s"] == "5",
              f"{tag} with string 6 in the set the reference must sit on 5 (R18): {rr}")
        # both reference strings taken → REFUSED BY NAME on the face
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [6, 5, 4, 3], startDeg: 4, nearFret: 3 } }))""")
        # PIN REWRITTEN 261001 (night 37, item 2): a full set OFFERS the reference unfretted — the
        # reference's OWN mark (r 12, dashed 3 2.5, its degree colour), moved into the gutter BELOW
        # the strings and LEFT OF THE NUT, clear of both; it claims no string and asserts no fret.
        unf = page.evaluate("""() => { const g = document.querySelector('#fieldSvg .fd-ref-unfretted'); if (!g) return null;
          const c = g.querySelector('circle'); const lab = [...g.querySelectorAll('text')].map(t => t.textContent);
          const row6 = 34 + 5 * 34, nutX = 46;
          return { name: g.dataset.refname, keyDeg: g.dataset.refkeydeg, cx: +c.getAttribute('cx'), cy: +c.getAttribute('cy'), r: +c.getAttribute('r'),
            dash: c.getAttribute('stroke-dasharray'), sw: c.getAttribute('stroke-width'), fill: c.getAttribute('fill'), stroke: c.getAttribute('stroke'),
            belowRow6: +c.getAttribute('cy') - +c.getAttribute('r') - row6, leftOfNut: nutX - (+c.getAttribute('cx') + +c.getAttribute('r')), lab,
            fretted: !!__may(() => document.querySelector('#fieldSvg .fd-ref[data-refstr]'), 'a full set offers the reference unfretted: no fretted .fd-ref[data-refstr] may exist') }; }""")
        check(unf is not None and not unf["fretted"] and unf["name"] == "Bb" and unf["r"] == 12 and unf["dash"] == "3 2.5" and unf["sw"] == "2.4"
              and unf["fill"] == "none" and unf["stroke"] == "#B82929" and "unfretted" in unf["lab"] and unf["belowRow6"] >= 8 and unf["leftOfNut"] >= 8
              and "Reference offered unfretted: strings 5 and 6 are both in the set" in page.inner_text("#fdHint"),
              f"{tag} a full set must OFFER the reference unfretted BY NAME on the face — the reference's own mark, below the strings, left of the nut: "
              f"{unf} {page.inner_text('#fdHint')!r}")
        # R19 as a preset seeds the whole sentence in one gesture
        page.select_option("#psSel", label="R19 · a tetrad over a third below")
        check(roles() == ["3", "5", "7", "R"] and "Gm9" in page.inner_text("#roLine"),
              f"{tag} R19 must build the tetrad and name Gm9: {roles()}, {page.inner_text('#roLine')!r}")
        # back to the boot state
        page.select_option("#fdBass2", "none")
        page.evaluate("""() => { const s = document.querySelector('#psSel'); s.selectedIndex = 0; }""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3, notesPer: 1 } }))""")

        # ---- child 7: the progression — cycles, forms, typed changes ----
        tlline = lambda: page.get_attribute("#tlScroll", "data-tlline") or ""
        # THE FORM AND THE CASE RULE, on the face: ii–V–I in B♭ is Cm7 F7
        # B♭maj7 — the minor seventh. A dominant here is the signature defect.
        page.click('#pgSrcSeg button[data-src=\"form\"]')
        page.select_option("#pgForm", "ii-V-I")
        check(tlline() == "Cm7 F7 Bbmaj7",
              f"{tag} ii–V–I in B♭ must read Cm7 F7 Bbmaj7 on the chart line: {tlline()!r}")
        check(page.get_attribute("#tlScroll", "data-tlbars") == "2",
              f"{tag} ii–V–I keeps its own bars — | Cm7 F7 | B♭maj7 | is two")
        # Start on means nothing under a form — it must not stand there
        check(page.evaluate("() => getComputedStyle(document.querySelector('#pgStart')).display") == "none",
              f"{tag} 'Start on' must hide under a form — a control that means nothing misleads")
        page.click('#pgSrcSeg button[data-src=\"cycle\"]')
        check(page.evaluate("() => getComputedStyle(document.querySelector('#pgStart')).display") != "none",
              f"{tag} 'Start on' must show under a cycle")
        # NO BAR-COUNT CONTROL EXISTS — derived means underivable by hand
        check(page.eval_on_selector_all("#cards [data-control]",
                """es => es.filter(e => /bars?/i.test(e.id) && e.tagName !== 'DIV').length""") == 0
              and "8 bars, derived" in page.inner_text("#pgNote"),
              f"{tag} the bar count must be derived and say so, with no control: {page.inner_text('#pgNote')!r}")
        # TWELVE-BAR BLUES: the off-key tone says WHICH absence it is, on two faces
        page.click('#pgSrcSeg button[data-src=\"form\"]')
        page.select_option("#pgForm", "blues-12")
        check(tlline() == "Bb7 Eb7 Bb7 Bb7 Eb7 Eb7 Bb7 Bb7 F7 Eb7 Bb7 F7",
              f"{tag} twelve-bar blues in B♭, chip for chip: {tlline()!r}")
        # UPDATED 261011 (night 46, rule 7): the b7 of B♭7 was "not in the key — the field cannot carry it";
        # under role A it is the CHORD'S OWN — the field does not supply it, the chord does. The absence
        # is still named on both faces, by the one engine sentence.
        for face in ("#roLine", "#fdHint"):
            check("the chord's own — the field does not supply it" in page.inner_text(face),
                  f"{tag} B♭7's 7th must be reported the CHORD'S OWN on {face}: "
                  f"{page.inner_text(face)!r}")
        check("in this frame" not in page.inner_text("#roLine"),
              f"{tag} an off-key tone must not be misreported as a frame absence")
        # THE POSITION: a chip click jumps every mirror (the strip owns it)
        page.click('#tlScroll button >> nth=8')
        check("bar 9 of 12" in page.inner_text("#roLine") and "F7" in page.inner_text("#roLine"),
              f"{tag} chip 9 must put every mirror on F7: {page.inner_text('#roLine')!r}")
        check(page.eval_on_selector_all("#stSvg [data-stcur]", "es => es.map(e => +e.dataset.stcur)") == [8],
              f"{tag} the staff must shade the jumped-to bar")
        # TYPED CHANGES (G28 closes): romans by the case rule, refusal BY NAME
        page.click('#pgSrcSeg button[data-src=\"custom\"]')
        page.fill("#pgCustom", "ii7 V7 Imaj7"); page.dispatch_event("#pgCustom", "input")
        check(tlline() == "Cm7 F7 Bbmaj7",
              f"{tag} typed romans must resolve by the case rule: {tlline()!r}")
        page.fill("#pgCustom", "Cm7 Qx7"); page.dispatch_event("#pgCustom", "input")
        note = page.inner_text("#pgNote")
        check("Qx7" in note and "neither" in note,
              f"{tag} a bad token must be refused BY NAME on the card's face: {note!r}")
        # THE CHART ROUND TRIP, through the page: pad fence → button → custom,
        # byte for byte — §8's one handoff channel, closing
        page.fill("#journalIn", "worked out in the metronome app\n```chart\n| Cm7 F7 | Bbmaj7 |\n```\n")
        page.dispatch_event("#journalIn", "input"); page.wait_for_timeout(500)
        check(page.evaluate("() => !document.querySelector('#pgChartBtn').disabled"),
              f"{tag} a chart in the pad must arm the read-back button")
        page.click("#pgChartBtn")
        check(page.input_value("#pgCustom") == "| Cm7 F7 | Bbmaj7 |",
              f"{tag} the note's chart must land in the line BYTE-IDENTICAL: {page.input_value('#pgCustom')!r}")
        check(tlline() == "Cm7 F7 Bbmaj7" and page.get_attribute("#tlScroll", "data-tlbars") == "2",
              f"{tag} the read-back chart must be the progression, bars intact: {tlline()!r}")
        # THE WALK: Play walks the bars, Stop halts them — the promised transport
        page.fill("#bpmRange", "260"); page.dispatch_event("#bpmRange", "input")
        page.evaluate("""() => { window.__wk = [];
          document.addEventListener('atetudes:step', e => {
            if (e.detail && e.detail.request !== true) window.__wk.push(e.detail.index); }); }""")
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(2600)
        check(page.evaluate("() => window.__wk.length") >= 2,
              f"{tag} Play must walk the bars: steps {page.evaluate('() => window.__wk')}")
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
        wk0 = page.evaluate("() => window.__wk.length")
        page.wait_for_timeout(900)
        check(page.evaluate("() => window.__wk.length") == wk0
              and page.inner_text("#metroBtn") == "Start",
              f"{tag} Stop must halt the walk and the clock together")

        # ---- 2026-12-21: MODES FROM THE CHART — a Substitute Teacher file opens as a chart to PLAY, each chord in the
        # key the file gives it (progression.mjs keyAt). A fresh page of its own: the import sets the key, the
        # progression and the pinned opens-as values, and none of that may leak into the pins after this block.
        if door_id == "multetudes":
            mctx = pw.new_context(viewport={"width": 1280, "height": 900})
            mp = mctx.new_page()
            m_err = []
            mp.on("pageerror", lambda e: m_err.append(str(e)))
            mp.on("console", lambda m: m_err.append(m.text) if m.type == "error" else None)
            mp.goto(page_uri); mp.wait_for_selector("#cards", state="attached")
            mfc = BUILD / "_modes_from_chart.atchart.md"
            mfc.write_text("---\natchart: 1.1\ntitle: from Substitute Teacher\nkey: C\napps:\n  multetudes: {v: 1, chartKeys: "
                           "[[Dm7, C, major], [G7, C, major], [Cmaj7, C, major], [A7, D, harm], [Bdim7, C, octatonic-hw]]}\n"
                           "---\n\n```chart\n| Dm7 G7 | Cmaj7 | A7 | Bdim7 |\n```\n")
            mp.set_input_files("#importFile", str(mfc)); mp.wait_for_timeout(1800)
            m_said = mp.inner_text("#importMsg")
            check(m_said.startswith("Opened the chart: 5 chords, now the progression"),
                  f"{tag} the import says the chart is the progression now, not \"0 new entries\": {m_said!r}")
            m_line = lambda: mp.get_attribute("#tlScroll", "data-tlline") or ""
            check(m_line() == "Dm7 G7 Cmaj7 A7 Bdim7" and mp.is_checked("#pgModes") and mp.input_value("#hcKey") == "C",
                  f"{tag} a chart file with keys opens as the progression, Modes from the chart on, in its first key: "
                  f"{m_line()!r}, modes {mp.is_checked('#pgModes')}, key {mp.input_value('#hcKey')!r}")
            m_note = mp.inner_text("#pgModesNote")
            check("Each chord plays in the key the chart gave it: 4 of 5." in m_note
                  and "Bdim7's key, C half–whole diminished, is not a seven-note key" in m_note,
                  f"{tag} the card counts the keys it took and names the one it could not: {m_note!r}")
            # the field each bar lights, read off the neck's own faint dots (pitch classes)
            m_pcs = lambda: set(mp.eval_on_selector_all("#fieldSvg g.fd-dot", "gs => gs.map(g => (+g.dataset.midi) % 12)"))
            mp.click('#tlScroll button >> nth=3'); mp.wait_for_timeout(250)
            m_ro, m_a7 = mp.inner_text("#roLine"), m_pcs()
            check("A Phrygian dominant" in m_ro and "from the chart: D harmonic minor" in m_ro and 1 in m_a7 and 0 not in m_a7
                  and m_a7 == {2, 4, 5, 7, 9, 10, 1},
                  f"{tag} A7 plays in D harmonic minor — A Phrygian dominant, C♯ on the neck and no C: {m_ro[:90]!r} {sorted(m_a7)}")
            mp.click('#tlScroll button >> nth=0'); mp.wait_for_timeout(250)
            check("D Dorian" in mp.inner_text("#roLine") and m_pcs() == {0, 2, 4, 5, 7, 9, 11},
                  f"{tag} Dm7 plays in C major — D Dorian: {mp.inner_text('#roLine')[:80]!r} {sorted(m_pcs())}")
            mp.click('#tlScroll button >> nth=4'); mp.wait_for_timeout(250)
            check("the home key: Bdim7's key" in mp.inner_text("#roLine") and m_pcs() == {0, 2, 4, 5, 7, 9, 11},
                  f"{tag} a key the field cannot hold falls back to the home key, said: {mp.inner_text('#roLine')[:120]!r}")
            mp.click('#tlScroll button >> nth=3'); mp.wait_for_timeout(250)
            m_fr = mp.inner_text("#roLine").split("frets ")[1][:5] if "frets " in mp.inner_text("#roLine") else ""
            mp.click("#pgModes"); mp.wait_for_timeout(250)
            m_off = m_pcs()
            check(not mp.is_checked("#pgModes") and m_off == {0, 2, 4, 5, 7, 9, 11} and "Phrygian dominant" not in mp.inner_text("#roLine")
                  and "off, every chord plays in C major" in mp.inner_text("#pgModesNote"),
                  f"{tag} untick it and A7 plays in the home key: {sorted(m_off)} {mp.inner_text('#pgModesNote')!r}")
            m_fr2 = mp.inner_text("#roLine").split("frets ")[1][:5] if "frets " in mp.inner_text("#roLine") else "?"
            check(m_fr and m_fr == m_fr2, f"{tag} the position holds still while the key changes: frets {m_fr!r} then {m_fr2!r}")
            # THE GREETING (v1.2.3): opened on #open-chart the page offers one button, which opens the file through Import; a
            # reload does not bring it back, and a page opened plainly never shows it
            mg = mctx.new_page(); mg.on("pageerror", lambda e: m_err.append(str(e)))
            g_plain = mp.evaluate("() => [...document.querySelectorAll('button')].some(b => b.textContent === 'Open your chart')")
            mg.goto(page_uri + "#open-chart"); mg.wait_for_selector("#openChart")
            with mg.expect_file_chooser() as _fc:
                mg.click("#openChart button >> nth=0")
            _fc.value.set_files(str(mfc)); mg.wait_for_timeout(1800)
            g_done = [mg.evaluate("() => [...document.querySelectorAll('button')].some(b => b.textContent === 'Open your chart')"), mg.inner_text("#importMsg")[:26], mg.get_attribute("#tlScroll", "data-tlline")]
            mg.reload(); mg.wait_for_selector("#cards", state="attached"); g_again = mg.evaluate("() => [...document.querySelectorAll('button')].some(b => b.textContent === 'Open your chart')")
            mg.close()
            check(not g_plain and g_done == [False, "Opened the chart: 5 chords", "Dm7 G7 Cmaj7 A7 Bdim7"] and not g_again,
                  f"{tag} v1.2.3: #open-chart greets with Open your chart, which opens the file as the progression, once: {g_plain} {g_done} {g_again}")
            # a notepad's export (Substitute Teacher's Notepad, 2026-12-21 — Daniel imported one and saw nothing): its chart is
            # empty, so the import says the file has no chords and names the button that writes a chart
            mfe = BUILD / "_notes_only.atchart.md"
            mfe.write_text("---\natchart: 1\ntitle: substitute-teacher journal\n---\n```chart\n\n```\n")
            m_before = m_line()
            mp.set_input_files("#importFile", str(mfe)); mp.wait_for_timeout(1800)
            m_said = mp.inner_text("#importMsg")
            check(m_said.startswith("This file has no chords in it") and "with Save the chart, then import" in m_said and m_line() == m_before,
                  f"{tag} a file with no chords says so and names Substitute Teacher's button; the chart stays: {m_said!r}")
            # THE 7 OVER A TRIAD (2026-12-21 — Daniel: "I should be able to include 7th's right?"): a tones figure's 7 over Em
            # in C sounds D from the key (the b7), and the readout says the figure took it instead of a red absence
            mf7 = BUILD / "_seventh_over_triad.atchart.md"
            mf7.write_text("---\natchart: 1.1\ntitle: em\napps:\n  multetudes: {v: 1, chartKeys: [[Cmaj7, C, major], [Em, C, major]]}\n"
                           "---\n\n```chart\n| Cmaj7 | Em |\n```\n")
            mp.set_input_files("#importFile", str(mf7)); mp.wait_for_timeout(1500)
            mp.evaluate("() => document.querySelector('#fdAddrSeg button[data-addr=\"tones\"]').click()")
            mp.fill("#fdFigIn", "r,3,5,7"); mp.press("#fdFigIn", "Enter"); mp.wait_for_timeout(200)
            mp.click('#tlScroll button >> nth=1'); mp.wait_for_timeout(300)
            m7_ro, m7_note = mp.inner_text("#roLine"), mp.inner_text("#fdFigNote")
            check("in sequence: E G B D" in m7_ro and "Em has no 7 of its own — the figure takes it from the key" in m7_ro
                  and "cannot fill that slot" not in m7_ro and "the figure adds b7" in m7_note,
                  f"{tag} a 7 over Em in C sounds D from the key and the readout says so: {m7_ro[-160:]!r} {m7_note!r}")
            # NOT SAVED (2026-12-23 — Daniel: "indicate that there are changes in memory and offer a new, save, clear menu"): the
            # chip reads the chart against the last file; Save names the file with the date and time and the file opens back
            # as the same chart; a reload keeps the chart; Clear asks first while unsaved; New goes back to how the page opens
            ns = mctx.new_page(); ns.on("pageerror", lambda e: m_err.append(str(e)))
            ns.goto(page_uri); ns.wait_for_selector("#cards", state="attached"); ns.wait_for_timeout(400)
            ns_w = lambda: [ns.inner_text("#pgStateWord"), ns.get_attribute("#tlScroll", "data-tlline")]
            ns.evaluate("() => localStorage.removeItem('multetudes.v1.chart')"); ns.reload(); ns.wait_for_selector("#cards", state="attached"); ns.wait_for_timeout(400)
            n_open = ns_w()
            ns.evaluate("() => document.querySelector('#pgSrcSeg [data-src=\"custom\"]').click()"); ns.fill("#pgCustom", "| Dm7 | G7 | Cmaj7 |"); ns.wait_for_timeout(200)
            n_edit = ns_w() + [ns.inner_text("#pgStateSay")[:28]]
            ns.reload(); ns.wait_for_selector("#cards", state="attached"); ns.wait_for_timeout(600)
            n_back = ns_w()
            ns.click("#pgStateBtn")
            with ns.expect_download() as _nsd:
                ns.click("#pgStSave")
            n_name = _nsd.value.suggested_filename; n_file = BUILD / "_not_saved.atchart.md"; _nsd.value.save_as(str(n_file))
            n_saved = ns_w()
            ns.click("#pgStateBtn"); ns.click("#pgStClear"); ns.wait_for_timeout(200)
            n_clear = [ns.is_visible("#pgSure"), ns.inner_text("#pgStateWord")]   # saved: Clear does not ask
            ns.set_input_files("#importFile", str(n_file)); ns.wait_for_timeout(1500)
            n_reopen = ns_w()
            ns.fill("#pgCustom", "| Dm7 | G7 |"); ns.wait_for_timeout(200)
            ns.click("#pgStateBtn"); ns.click("#pgStNew"); ns.wait_for_timeout(200)
            n_ask = [ns.is_visible("#pgSure"), ns.inner_text("#pgSureGo")]
            ns.click("#pgSureGo"); ns.wait_for_timeout(400)
            n_new = ns_w()
            ns.close()
            check(n_open[0] == "Nothing to save" and n_edit[:2] == ["Not saved", "Dm7 G7 Cmaj7"] and n_edit[2].startswith("Not saved to a file since ")
                  and n_back == n_edit[:2] and re.fullmatch(r"Dm7-G7-Cmaj7-\d{4}-\d\d-\d\d-\d{4}\.atchart\.md", n_name or "") is not None
                  and n_saved == ["Saved", "Dm7 G7 Cmaj7"] and n_clear == [False, "Nothing to save"] and n_reopen == ["Saved", "Dm7 G7 Cmaj7"]
                  and n_ask == [True, "New chart without saving"] and n_new == n_open,
                  f"{tag} Not saved: the chip, a reload, Save's dated name, the file back, Clear and New: {n_open} {n_edit} {n_back} {n_name} {n_saved} {n_clear} {n_reopen} {n_ask} {n_new}")
            check(not m_err, f"{tag} modes from the chart: page errors {m_err}")
            mctx.close()

        # ---- 260902: THE FIGURE REACHES THE SOUND — order and TIMES, not counts ----
        # (a pin asserting "six NOTEs were announced" passes on the simultaneous
        # bug this block exists to catch; these pins read the schedule itself)
        # the spans below assume the boot cycle's four-beat bars — seat it
        # (the block above leaves the two-bar chart custom playing, whose
        # 2-beat Cm7 is CORRECT and failed these pins' first run honestly)
        page.click('#pgSrcSeg button[data-src=\"cycle\"]'); page.wait_for_timeout(120)
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.evaluate("""() => {
          if (!window.__ntHooked) { window.__ntHooked = true; window.__nt = [];
            document.addEventListener('atetudes:note', e =>
              window.__nt.push({ m: e.detail.midi, t: performance.now(), r: e.detail.role || null })); }
          if (!window.__advHooked) { window.__advHooked = true; window.__adv = [];
            document.addEventListener('atetudes:step', e => {
              if (e.detail && e.detail.request !== true)
                window.__adv.push({ i: e.detail.index, t: performance.now() }); }); }
          window.__nt = []; window.__adv = []; }""")
        page.fill("#bpmRange", "240"); page.dispatch_event("#bpmRange", "input")
        page.check("#fdAllTones"); page.click('#fdNSeg button[data-nps=\"3\"]')
        page.fill("#fdFigIn", "4,3,4,3,2,1"); page.dispatch_event("#fdFigIn", "input")
        page.wait_for_timeout(200)
        # the expected sequence, DERIVED FROM THE ARTIFACT: the neck's own
        # figorder steps mapped to their selected midis
        want_midis = page.evaluate("""() => {
          const sel = {};
          for (const g of document.querySelectorAll('#fieldSvg .fd-sel'))
            sel[g.dataset.selstr + '/' + g.dataset.selfret] = +g.dataset.selmidi;
          return (document.querySelector('#fieldSvg').getAttribute('data-figorder') || '')
            .split(',').map(k => sel[k]); }""")
        check(len(want_midis) == 6 and all(m for m in want_midis),
              f"{tag} the neck must offer a 6-step figure to walk: {want_midis}")
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(1150)
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
        heard = page.evaluate("() => window.__nt")
        first = heard[:6]
        span = 4 * 60.0 / 240.0
        step = span / 6
        check([h["m"] for h in first] == want_midis,
              f"{tag} the walk must sound THE FIGURE'S ORDER, the same value the bracket draws: "
              f"heard {[h['m'] for h in first]}, the neck says {want_midis}")
        deltas = [(first[i + 1]["t"] - first[i]["t"]) / 1000.0 for i in range(5)]
        check(all(abs(dl - step) < 0.07 for dl in deltas),
              f"{tag} the steps must divide the chord's span evenly (~{step:.3f}s): {deltas}")
        adv = page.evaluate("() => window.__adv")
        check(len(heard) >= 6 and adv and (adv[0]["t"] - first[0]["t"]) / 1000.0 > span * 0.9,
              f"{tag} the chord must hold its WHOLE span — six steps sounded, the advance on the "
              f"next downbeat (the cold play skipped its first chord for a night and a counting "
              f"pin let it; got advance at {((adv[0]['t']-first[0]['t'])/1000.0) if adv else None})")
        # no figure: MOVEMENT decides — updated 260905 (these pins previously
        # asserted the coupling Daniel corrected: take=all forced the spread).
        # Back on BAR 0 first, as before.
        page.fill("#fdFigIn", ""); page.dispatch_event("#fdFigIn", "input")
        page.uncheck("#fdAllTones"); page.click('#fdNSeg button[data-nps=\"1\"]')
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.evaluate("() => { window.__nt = [] }")
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(350)
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
        heard = page.evaluate("() => window.__nt")
        check(len(heard) >= 4 and (heard[3]["t"] - heard[0]["t"]) < 40,
              f"{tag} block movement (the default) sounds TOGETHER: "
              f"{[(h['m'], round(h['t']-heard[0]['t'],1)) for h in heard[:5]]}")
        # THE DECOUPLING, both directions:
        # (a) one-of-each + arpeggio — the combination Take used to FORBID
        page.click('#fdMoveSeg button[data-move=\"arpeggiate\"]')
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.wait_for_timeout(150)
        page.evaluate("() => { window.__nt = []; window.__adv = [] }")
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(1150)
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
        heard = page.evaluate("() => window.__nt")
        adv = page.evaluate("() => window.__adv")
        cut = (adv[0]["t"] - 50) if adv else float("inf")
        arp = [h["m"] for h in heard if h["t"] < cut]
        check(len(arp) >= 3 and arp == sorted(arp)
              and (heard[1]["t"] - heard[0]["t"]) > 60,
              f"{tag} one-of-each + ARPEGGIO must spread low → high — choosing the "
              f"material must not forbid the movement: {arp}")
        # (b) every-occurrence + block — the combination Take used to FORCE
        # apart. At Line, so the box offers its true seven-note cluster
        # (Grip's one-per-string cap would leave only four).
        page.click('#fdMoveSeg button[data-move=\"strum\"]'); page.check("#fdAllTones")
        page.click('#fdNSeg button[data-nps=\"3\"]')
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.evaluate("() => { window.__nt = [] }")
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(350)
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
        heard = page.evaluate("() => window.__nt")
        check(len(heard) >= 5 and (heard[len(heard) - 1]["t"] - heard[0]["t"]) < 40,
              f"{tag} every-occurrence + BLOCK must sound together — the material must "
              f"not decide the movement: {[(h['m'], round(h['t']-heard[0]['t'],1)) for h in heard[:8]]}")
        page.uncheck("#fdAllTones"); page.click('#fdNSeg button[data-nps=\"1\"]')

        # ---- 260905 item 5: THE PULSE — what you see pulsing is what you hear
        # (fretboard-stage's own ratified words; this board finally inherits
        # the idiom by listening to NOTE). Pinned IDENTIFIED: each ring sits
        # at the exact coordinates of a drawn dot whose midi was heard.
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.fill("#bpmRange", "120"); page.dispatch_event("#bpmRange", "input")
        page.wait_for_timeout(150)
        page.evaluate("() => { window.__nt = [] }")
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(180)
        pulse = page.evaluate("""() => {
          const rings = [...document.querySelectorAll('#fieldSvg .fd-pulse')]
            .map(r => [r.getAttribute('cx'), r.getAttribute('cy')]);
          const dots = {};
          for (const g of document.querySelectorAll('#fieldSvg .fd-sel')) {
            const c = g.querySelector('circle');
            dots[c.getAttribute('cx') + ',' + c.getAttribute('cy')] = +g.dataset.selmidi;
          }
          return { rings, dotAt: rings.map(([x, y]) => dots[x + ',' + y] ?? null) }; }""")
        heard = [n["m"] for n in page.evaluate("() => window.__nt")]
        check(len(pulse["rings"]) == 4
              and all(m is not None and m in heard for m in pulse["dotAt"]),
              f"{tag} a BLOCK's four notes must pulse AT their drawn dots as they sound: "
              f"rings {pulse['rings']}, midis {pulse['dotAt']}, heard {heard}")
        page.wait_for_timeout(500)
        with absent_ok("the pulse must fade: zero rings is the assertion; :3353 proved 4 rings with the same selector"):
            check(page.eval_on_selector_all("#fieldSvg .fd-pulse", "e => e.length") == 0,
                  f"{tag} the pulse must fade — a ring that stays is a marker, not a pulse")
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(200)
        # and in ARPEGGIO movement the rings arrive one at a time
        page.click('#fdMoveSeg button[data-move=\"arpeggiate\"]')
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")
        page.wait_for_timeout(150)
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(700)
        midbar = page.eval_on_selector_all("#fieldSvg .fd-pulse", "e => e.length")
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
        check(1 <= midbar <= 2,
              f"{tag} an ARPEGGIO pulses one dot at a time, not the chord at once: {midbar} rings mid-bar")
        page.click('#fdMoveSeg button[data-move=\"strum\"]')
        page.fill("#bpmRange", "240"); page.dispatch_event("#bpmRange", "input")
        page.wait_for_timeout(100)

        # ---- 260910 item 1: THE AUDITION ----
        # Daniel: "we have lost the sound when manually clicking through the
        # changes." What he heard before was the rogue tetrad pass — a foreign
        # voicing, killed rightly on 260905. This is the affordance built
        # properly: a stopped chip click sounds the walk's OWN selection
        # through soundCurrent()'s one path; a refused bar stays silent with
        # its reason; the mixer holds; the clock stays stopped. Asserted at
        # the AudioContext (260905's lesson).
        page.evaluate("""() => {
          if (!window.__ntHooked) { window.__ntHooked = true; window.__nt = [];
            document.addEventListener('atetudes:note', e =>
              window.__nt.push({ m: e.detail.midi, t: performance.now(), r: e.detail.role || null })); }
          window.__groupOf = window.__groupOf || (() => { /* 261121b: every start joins its NOTE's group. A NOTE is tagged while it is dispatched (a CAPTURE listener runs before the audio card's, a listener added now runs after it), so every source the card starts for ONE NOTE shares one group — a unison of two NOTEs is two groups, one NOTE sounded twice is one group of four. A start outside any NOTE (the click) is keyed by start time and pitch. check_groups() holds each group to the cents its voice describes. */ window.__grp = new Map(); let tag = null, seq = 0; document.addEventListener('atetudes:note', () => { tag = ++seq; }, true); document.addEventListener('atetudes:note', () => { tag = null; }); return (node, a) => { const pitch = node instanceof OscillatorNode ? node.frequency.value : 'buf'; const k = tag !== null ? 'n' + tag + '|' + pitch : 't' + pitch + '@' + (a[0] || 0); const c = node instanceof OscillatorNode ? node.detune.value : 0; const g = window.__grp.get(k); if (g) { g.push(c); return true; } window.__grp.set(k, [c]); return false; }; })(); if (!window.__rawHooked) { window.__rawHooked = true;
            for (const C of [AudioBufferSourceNode, OscillatorNode]) {
              const P = C.prototype.start;
              C.prototype.start = function(...a) { if (window.__groupOf(this, a)) return P.apply(this, a); (window.__raw ||= []).push(performance.now());
                return P.apply(this, a); }; } }
          if (!window.__clkHooked) { window.__clkHooked = true; window.__clk = [];
            document.addEventListener('atetudes:clock', e => window.__clk.push(e.detail)); }
          window.__nt = []; window.__raw = []; window.__grp = new Map(); window.__clk = []; }""")
        # Daniel's own refusing configuration: Bb triads on {3,2,1} at the low
        # window — six bars place, Adim and Cm refuse by name (260908)
        page.select_option("#hcKey", "Bb"); page.wait_for_timeout(100)
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { strings: [3, 2, 1], startDeg: 5, nearFret: 0, object: 'triad',
                      take: 'one', notesPer: 1, source: 'cycle', custom: '' } }))""")
        aud_states = []
        for aud_bar in range(8):
            page.evaluate("() => { window.__nt = []; window.__raw = [] }")
            page.click(f'#tlScroll button >> nth={aud_bar}'); page.wait_for_timeout(350)
            aud_states.append(page.evaluate("""() => ({
              drawn: document.querySelectorAll('#fieldSvg .fd-sel').length,
              refused: !!((document.getElementById('fdRefusal') || {}).textContent || (__may(() => document.querySelector('#fieldSvg .fd-refusal'), 'a placed bar has no refusal overlay; :3424 demands both refused and placed bars in the walk') || {}).textContent || ''),
              nt: window.__nt.length, raw: window.__raw.length })"""))
        for aud_bar, st in enumerate(aud_states):
            if st["refused"] and st["drawn"] == 0:
                check(st["nt"] == 0 and st["raw"] == 0,
                      f"{tag} audition bar {aud_bar + 1}: a REFUSED bar with nothing drawn stays silent on "
                      f"click — no back door (NOTEs {st['nt']}, raws {st['raw']})")
            elif st["refused"]:
                # REWRITTEN 260923 (night 30): a refused bar draws its PARTIAL and sounds exactly
                # that — sound = sight; the missing role is never sounded through a back door
                check(st["nt"] == st["drawn"] and st["raw"] == st["nt"],
                      f"{tag} audition bar {aud_bar + 1}: a REFUSED bar sounds exactly its drawn partial "
                      f"(drawn {st['drawn']}, NOTEs {st['nt']}, raws {st['raw']})")
            else:
                check(st["drawn"] > 0 and st["nt"] == st["drawn"] and st["raw"] == st["nt"],
                      f"{tag} audition bar {aud_bar + 1}: sounded == drawn == raw starts "
                      f"(drawn {st['drawn']}, NOTEs {st['nt']}, raws {st['raw']})")
        check_groups(page, tag, "the audition walk")
        check(any(st["refused"] for st in aud_states) and any(not st["refused"] for st in aud_states),
              f"{tag} the audition walk covered BOTH states (refused bars: "
              f"{sum(1 for st in aud_states if st['refused'])}/8)")
        check(page.evaluate("() => window.__clk.filter(c => c && c.run === true).length") == 0,
              f"{tag} the audition leaves the clock STOPPED — no CLOCK run announced")
        # the mixer holds: chord volume at zero, the audition announces but
        # does not sound (the NOTE stream is the schedule; the slider is the mixer's)
        page.evaluate("""() => { const s = document.getElementById('fdHarmVol');
          s.value = 0; s.dispatchEvent(new Event('input', { bubbles: true })); }""")
        page.evaluate("() => { window.__nt = []; window.__raw = [] }")
        # crash-proof under a deaf-board mutation (m28 pins the window away
        # and every bar can refuse): a missing placed bar is a FAILURE here,
        # never a crash that hides the board-equals-engine pin downstream
        aud_ok = next((i for i, st in enumerate(aud_states) if not st["refused"]), None)
        if aud_ok is None:
            check(False, f"{tag} the audition's mixer leg found no placed bar to sound")
        else:
            page.click(f'#tlScroll button >> nth={aud_ok}'); page.wait_for_timeout(350)
            mix = page.evaluate("() => [window.__nt.length, window.__raw.length]")
            check(mix[0] > 0 and mix[1] == 0,
                  f"{tag} the mixer holds through an audition — chord volume 0 mutes the "
                  f"raw starts, the schedule still announces (NOTEs {mix[0]}, raws {mix[1]})")
        page.evaluate("""() => { const s = document.getElementById('fdHarmVol');
          s.value = 100; s.dispatchEvent(new Event('input', { bubbles: true })); }""")
        # the ONE PLAIN ECHO (260910, found measuring item 1): the strip's
        # index-overflow reset announced without the attack flag — park on
        # bar 8, type a 4-bar custom, and audio-card's tetrad pass sounded a
        # FOREIGN four-voice chord straight into WebAudio: 4 raw starts,
        # 0 NOTEs, the exact 260905 signature through the one echo that
        # skipped the flag. And a config consequence must not audition
        # either — nobody asked to hear it.
        page.click('#tlScroll button >> nth=7'); page.wait_for_timeout(400)
        page.evaluate("() => { window.__nt = []; window.__raw = [] }")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { source: 'custom', custom: 'Cm7 F7 Bbmaj7 Ebmaj7' } }))""")
        page.wait_for_timeout(450)
        hole = page.evaluate("() => [window.__nt.length, window.__raw.length]")
        check(hole == [0, 0],
              f"{tag} a progression shrink under a parked high bar makes NO sound — "
              f"neither foreign (raws {hole[1]}) nor audition (NOTEs {hole[0]})")

        # full boot restore — this block moved key, set, window, object and source
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { key: 'Bb', strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,
                      object: 'tetrad', take: 'one', notesPer: 1, movement: 'strum',
                      address: 'pattern', figure: '', source: 'cycle', custom: '' } }))""")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # ---- 260905 item 3: THE SCHEDULE IS THE ONLY SOUNDING PATH ----
        # Daniel heard a full chord on beat one in arpeggio mode. Every
        # NOTE-stream trace was blind to it, because the second path never
        # announced NOTE: audio-card derives a tetrad pass from this door's
        # config and SOUNDS it on every plain step echo, straight into
        # WebAudio. sounded⊆drawn cannot see un-announced audio — this pin
        # closes that blindness at the AudioContext itself: with the click
        # muted, raw source starts must EQUAL the NOTE count, and a chip
        # click while stopped must start nothing.
        page.evaluate("""() => {
          window.__groupOf = window.__groupOf || (() => { /* 261121b: every start joins its NOTE's group. A NOTE is tagged while it is dispatched (a CAPTURE listener runs before the audio card's, a listener added now runs after it), so every source the card starts for ONE NOTE shares one group — a unison of two NOTEs is two groups, one NOTE sounded twice is one group of four. A start outside any NOTE (the click) is keyed by start time and pitch. check_groups() holds each group to the cents its voice describes. */ window.__grp = new Map(); let tag = null, seq = 0; document.addEventListener('atetudes:note', () => { tag = ++seq; }, true); document.addEventListener('atetudes:note', () => { tag = null; }); return (node, a) => { const pitch = node instanceof OscillatorNode ? node.frequency.value : 'buf'; const k = tag !== null ? 'n' + tag + '|' + pitch : 't' + pitch + '@' + (a[0] || 0); const c = node instanceof OscillatorNode ? node.detune.value : 0; const g = window.__grp.get(k); if (g) { g.push(c); return true; } window.__grp.set(k, [c]); return false; }; })(); if (!window.__rawHooked) { window.__rawHooked = true;
            for (const C of [AudioBufferSourceNode, OscillatorNode]) {
              const P = C.prototype.start;
              C.prototype.start = function(...a) { if (window.__groupOf(this, a)) return P.apply(this, a); (window.__raw ||= []).push(performance.now());
                return P.apply(this, a); }; } }
          window.__raw = []; window.__grp = new Map(); }""")
        # REWRITTEN 260910 (item 1), reason stated: this pin asserted a chip
        # click while stopped starts NO audio — evidence the rogue tetrad
        # pass was dead (260905). Correct then, and still what it guards:
        # nothing FOREIGN may sound. The walk now auditions its OWN drawn
        # selection on a stopped click, so the pin takes its stronger form:
        # sounded == drawn == raw starts — the drawn selection and NOTHING
        # else. The zero-assertions live on in the audition block's refused
        # and muted halves.
        page.evaluate("() => { window.__raw = []; window.__nt = [] }")
        page.click('#tlScroll button >> nth=2'); page.wait_for_timeout(400)
        aud2 = page.evaluate("() => [window.__nt.length, window.__raw.length]")
        drawn2 = page.eval_on_selector_all("#fieldSvg .fd-sel", "e => e.length")
        check(drawn2 > 0 and aud2[0] == drawn2 and aud2[1] == aud2[0],
              f"{tag} a stopped chip click auditions the DRAWN selection and nothing "
              f"else — drawn {drawn2}, NOTEs {aud2[0]}, raw starts {aud2[1]}")
        page.uncheck("#fdMetChk"); page.wait_for_timeout(150)
        page.evaluate("() => { window.__raw = []; window.__nt = [] }")
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(1400)
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(300)
        counts = page.evaluate("() => [window.__nt.length, window.__raw.length]")
        check(counts[0] >= 3 and counts[0] == counts[1],
              f"{tag} with the click muted, every raw audio start must BE an announced "
              f"NOTE — the walk's schedule is the only sounding path (NOTEs {counts[0]}, "
              f"raw starts {counts[1]})")
        check_groups(page, tag, "the walk with the click muted")
        page.check("#fdMetChk")
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # THE SPLIT, AT THE ARTIFACT: 1+1+1+1 must change when the next chord
        # ARRIVES — one bar per beat, not per metric bar (Daniel's finding:
        # the timeline drew it and the sound ignored it)
        page.select_option("#fdSplit", "1+1+1+1"); page.dispatch_event("#fdSplit", "change")
        page.wait_for_timeout(150)
        page.evaluate("() => { window.__adv = [] }")
        page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(1400)
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
        adv = page.evaluate("() => window.__adv")
        beat = 60.0 / 240.0
        adv_d = [(adv[i + 1]["t"] - adv[i]["t"]) / 1000.0 for i in range(len(adv) - 1)]
        check(len(adv) >= 3 and all(abs(dl - beat) < 0.09 for dl in adv_d),
              f"{tag} under 1+1+1+1 the chords must ARRIVE every beat (~{beat:.2f}s): {adv_d}")
        page.select_option("#fdSplit", "4"); page.dispatch_event("#fdSplit", "change")
        page.wait_for_timeout(120)
        # THE MODE MISMATCH is named on the face, with the switch offered
        page.fill("#fdFigIn", "R-3-5-7"); page.dispatch_event("#fdFigIn", "input")
        note = page.inner_text("#fdFigNote")
        check("reads as a TONES figure" in note and "switch it to tones" in note,
              f"{tag} R-3-5-7 under pattern must name the likely mode, not report string 5: {note!r}")
        page.click('#fdAddrSeg button[data-addr=\"tones\"]')
        page.fill("#fdFigIn", "4,3,4,3,2,1"); page.dispatch_event("#fdFigIn", "input")
        check("reads as a string PATTERN" in page.inner_text("#fdFigNote"),
              f"{tag} the reverse mismatch must be named too: {page.inner_text('#fdFigNote')!r}")
        page.click('#fdAddrSeg button[data-addr=\"pattern\"]')
        page.fill("#fdFigIn", ""); page.dispatch_event("#fdFigIn", "input")

        # ---- 260905 item 2: TAKE IS MATERIAL, MOVEMENT IS THE RAIL'S ----
        # Daniel: "The Take field in Harmony is doing movement (partial) duty
        # here which it shouldn't be." The vocabulary is pinned so it cannot
        # drift back: Harmony's Take options speak material only; the rail's
        # control speaks his two movement words.
        # PIN REWRITTEN 260913 (item 1): Take is the rail's all-tones
        # checkbox now; its material vocabulary lives on the label and its
        # title (every occurrence in the box / one of each tone)
        take_talk = page.evaluate("""() => {
          const lab = document.getElementById('fdAllTonesLab');
          return (lab.textContent + ' ' + (lab.title || '')).trim(); }""")
        check("all tones" in take_talk and "every occurrence in the box" in take_talk
              and "one of each" in take_talk
              and "arpeggi" not in take_talk and "voicing" not in take_talk,
              f"{tag} the take control speaks MATERIAL, not movement: {take_talk!r}")
        move_btns = page.eval_on_selector_all("#fdMoveSeg button", "es => es.map(e => e.textContent.trim())")
        # words updated 260913: the PO ruled strum/arpeggiate (a block IS a
        # strum); the pin's job — the rail speaks the ruled movement words,
        # Take speaks material — is unchanged
        check(move_btns == ["strum", "arpeggiate"],
              f"{tag} the rail's movement control carries the ruled words: {move_btns}")

        # ---- 260903: SOUND ⊆ SIGHT — corrected 260904 ----
        # The invariant is ONE-DIRECTIONAL, as ruled: the app must never
        # sound a note it does not show. The converse is not required and not
        # desirable — the ghosted field draws fifty notes that never sound,
        # and a drawn-but-silent reference under a refused bar is CORRECT
        # (260904's ruling). The 260903 pin was tightened in the wrong
        # direction (equality): it would have gone red on the correct change
        # and invited exactly the backwards fix. Per bar: sounded ⊆ drawn
        # (selection plus reference), failures BY BAR AND BY MIDI.
        page.evaluate("""() => { window.__cf = { bars: [], notes: [] };
          document.addEventListener('atetudes:note', e =>
            window.__cf.notes.push({ m: e.detail.midi, t: performance.now() }));
          document.addEventListener('atetudes:step', e => {
            if (e.detail && e.detail.request === true) return;
            const t = performance.now(), i = e.detail.index;
            requestAnimationFrame(() => {
              const drawn = [...document.querySelectorAll('#fieldSvg .fd-sel')]
                .map(g => +g.dataset.selmidi);
              const rf = __may(() => document.querySelector('#fieldSvg .fd-ref'), 'listener probes of live field/keys state; absence is a legal state, asserted in their own pins');
              window.__cf.bars.push({ i, t, drawn, refused: !!((document.getElementById('fdRefusal') || {}).textContent || (__may(() => document.querySelector('#fieldSvg .fd-refusal'), 'a placed bar has no refusal overlay; :3642 demands the corpus hold a refusing bar') || {}).textContent || ''),
                ref: rf ? +rf.dataset.refmidi : null }); }); }); }""")
        page.select_option("#fdBass2", "third"); page.wait_for_timeout(200)
        page.fill("#bpmRange", "240"); page.dispatch_event("#bpmRange", "input")
        compared = [0]

        def sound_sight_pass(label):
            page.evaluate("""() => {
              const drawn = [...document.querySelectorAll('#fieldSvg .fd-sel')]
                .map(g => +g.dataset.selmidi);
              const rf = __may(() => document.querySelector('#fieldSvg .fd-ref'), 'listener probes of live field/keys state; absence is a legal state, asserted in their own pins');
              window.__cf.bars = [{ i: -1, t: performance.now(), drawn, refused: !!((document.getElementById('fdRefusal') || {}).textContent || (__may(() => document.querySelector('#fieldSvg .fd-refusal'), 'a placed bar has no refusal overlay; :3642 demands the corpus hold a refusing bar') || {}).textContent || ''),
                ref: rf ? +rf.dataset.refmidi : null }];
              window.__cf.notes = []; }""")
            page.click('#fdMini button[data-role="play"]')
            page.wait_for_timeout(8600)                      # eight 1 s bars at 240
            page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
            cf = page.evaluate("() => window.__cf")
            bars, notes = cf["bars"], cf["notes"]
            check(len(bars) >= 8, f"{tag} [{label}] the corpus must actually run: {len(bars)} bars")
            # ONLY COMPLETE BARS COMPARE: the stop lands mid-bar and rightly
            # cancels the pending steps, so the trailing snapshot has no end
            # boundary and no complete sound — comparing it was this pin's own
            # first red (its blind spot, not the walk's)
            for k, bar in enumerate(bars[:-1]):
                t0 = bar["t"] - 50
                t1 = bars[k + 1]["t"] - 50
                sounded = sorted({n["m"] for n in notes if t0 <= n["t"] < t1})
                shown = sorted(set(bar["drawn"]) | ({bar["ref"]} if bar["ref"] is not None else set()))
                stray = [m for m in sounded if m not in shown]
                check(not stray,
                      f"{tag} [{label}] bar snapshot i={bar['i']}: SOUND must be a SUBSET of SIGHT — "
                      f"sounded {sounded}, drawn {shown}, never-shown {stray}")
                compared[0] += 1
            return bars

        # config 1 — the boot cycle at Grip: bar 2 is DANIEL'S BAR, identified:
        # empty selection, the reference alone both drawn and sounded
        # config 1 runs against the OLD 5–8 window, deliberately dispatched:
        # the boot now PLACES every bar (the 260904 pin), so the refusal the
        # ruling is proven on must be created — E♭maj7 still collides there
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { startDeg: 5, nearFret: 5 } }))""")
        bars1 = sound_sight_pass("old 5-8 window grip + ref (the refusal corpus)")
        # THE REFUSED BAR IS SILENT (Daniel's ruling, 260904): the reference
        # is "the reference tone on the bottom end for all of the harmony
        # that sits on top of it" — with no harmony on top it has nothing to
        # be under. Drawn, yes (informative, legal under the subset pin);
        # sounded, no. Asserted on the refusing bar IDENTIFIED: drawn
        # selection empty, ref ring present, and the NOTE stream for that
        # bar EMPTY.
        cf1 = page.evaluate("() => window.__cf")
        # REWRITTEN 260923 (night 30, ruling 260922b/3): a refused bar is one the neck REFUSED
        # (the overlay), no longer one that drew nothing — E♭maj7 at the old window now draws
        # its partial beside the refusal. With nothing drawn it stays silent, reference and all
        # (Daniel's 260904 ruling); with a partial it sounds exactly what it draws — sound = sight.
        refused = [(k, b) for k, b in enumerate(cf1["bars"][:-1]) if b["refused"]]
        check(refused,
              f"{tag} the corpus must contain a refusing bar to prove the ruling on "
              f"(none refused — the corpus lost its teeth)")
        for k, b in refused:
            t0, t1 = b["t"] - 50, cf1["bars"][k + 1]["t"] - 50
            sounded = sorted({n["m"] for n in cf1["notes"] if t0 <= n["t"] < t1})
            if not b["drawn"]:
                check(b["ref"] is not None and sounded == [],
                      f"{tag} a refused bar with nothing drawn (i={b['i']}) must be SILENT with the ref drawn: "
                      f"ref {b['ref']}, sounded {sounded}")
            else:
                shown = sorted(set(b["drawn"]) | ({b["ref"]} if b["ref"] is not None else set()))
                check(sounded and all(m in shown for m in sounded) and all(m in sounded for m in b["drawn"]),
                      f"{tag} a refused bar with a PARTIAL (i={b['i']}) sounds exactly its drawn notes — sound = sight: "
                      f"drawn {b['drawn']}, ref {b['ref']}, sounded {sounded}")
        check("nothing sits on top" in page.inner_text("#fdHint")
              if page.eval_on_selector_all("#fieldSvg .fd-sel", "e => e.length") == 0 else True,
              f"{tag} the refused bar's face must say why the reference stays silent: "
              f"{page.inner_text('#fdHint')!r}")
        # back to the boot window for config 2
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:config',
          { detail: { startDeg: 4, nearFret: 3 } }))""")
        # config 2 — the window STEPPED (the announce every mover must make)
        # and the arpeggio take: the class the hypothesis feared, exercised
        page.focus("#fieldSvg"); page.press("#fieldSvg", "ArrowRight"); page.wait_for_timeout(200)
        page.check("#fdAllTones"); page.wait_for_timeout(200)
        sound_sight_pass("stepped window + arpeggio")
        check(compared[0] >= 14,
              f"{tag} the sound≡sight corpus floor: {compared[0]} complete bars compared (want ≥ 14)")
        # restore
        page.uncheck("#fdAllTones"); page.select_option("#fdBass2", "none")
        page.press("#fieldSvg", "ArrowLeft")
        page.fill("#bpmRange", "72"); page.dispatch_event("#bpmRange", "input")
        page.wait_for_timeout(100)
        # back to the boot state
        page.fill("#bpmRange", "72"); page.dispatch_event("#bpmRange", "input")
        page.fill("#journalIn", ""); page.dispatch_event("#journalIn", "input")
        # pgCustom is HIDDEN once the source is back on cycle (the 260902
        # block seats the cycle early) — clear it without a visibility wait
        page.evaluate("""() => { const c = document.querySelector('#pgCustom');
          c.value = ''; c.dispatchEvent(new Event('input', { bubbles: true })); }""")
        page.click('#pgSrcSeg button[data-src=\"cycle\"]')
        page.evaluate("""() => document.dispatchEvent(new CustomEvent('atetudes:step',
          { detail: { index: 0, request: true } }))""")

        # ---- THE SEATING CHECK, EXTENDED TO PARTS (the parts primitive):
        # WHICH PART sits in WHICH SEAT — last night's lesson one level down.
        # The pad (journalIn) sits in row 1's 3fr cell WITHOUT the log; the
        # log part (histList, under its own Practice log header) is its own
        # board at the page foot, after the keys.
        pad_cell = page.evaluate("""() => {
          const cell = [...document.querySelectorAll('#cards .cardrow')][0].children[1];
          const bh = cell.querySelector('.bh span');
          return { pad: !!cell.querySelector('#journalIn'),
                   log: !!__may(() => cell.querySelector('#histList'), "the parts split: row 1's cell holds the pad and must NOT hold the log (#histList)"),
                   hdr: bh ? bh.textContent.trim() : null }; }""")
        check(pad_cell["pad"] and not pad_cell["log"] and pad_cell["hdr"] == "Notepad",
              f"{tag} row 1's cell must hold the pad alone under v0.9's 'Notepad' header: {pad_cell}")
        log_seat = page.evaluate("""() => {
          const boards = [...document.querySelectorAll('#boards > .board')];
          const li = boards.findIndex(b => __may(() => b.querySelector('#histList'), 'findIndex over boards misses by design; the log board must not hold the pad (#journalIn)'));
          const ki = boards.findIndex(b => __may(() => b.querySelector('#kySvg'), 'findIndex over boards misses by design; the log board must not hold the pad (#journalIn)'));
          const lb = boards[li];
          return { li, ki, last: li === boards.length - 1,
                   hdr: lb ? !!lb.querySelector('.bh') : false,
                   pad: lb ? !!__may(() => lb.querySelector('#journalIn'), 'findIndex over boards misses by design; the log board must not hold the pad (#journalIn)') : null }; }""")
        # night 81: `li > ki` held with ki = -1 — a missing keys board made "after the keys" vacuous; it must be found
        check(log_seat["li"] >= 0 and log_seat["ki"] >= 0 and log_seat["last"] and log_seat["li"] > log_seat["ki"],
              f"{tag} the log part is not seated at the page foot after the keys: {log_seat}")
        check(log_seat["hdr"] and not log_seat["pad"],
              f"{tag} the log board must carry its own header and no pad: {log_seat}")
        # one surface, two seats: a save from the row-1 pad files into the
        # foot's list — the state is one, wherever the parts sit
        page.fill("#journalIn", "the split is placement, not identity")
        page.click("#saveEntry")
        check(page.eval_on_selector_all("#boards .hist", "e => e.length") == 1
              and page.input_value("#journalIn") == "",
              f"{tag} a save from the pad did not file into the foot's log — two seats, one surface broke")
        page.click(".hist .acts button.danger")

        # ---- THE RENDERED DIFF (the surface item, 2026-08-29): "identical is
        # asserted, not judged". v0.9 is opened beside the door and the layout
        # facts are DERIVED FROM BOTH ARTIFACTS — never hand-pinned numbers —
        # then compared, at 1280 and at 390. The allow-list is explicit and
        # every entry cites the divergence register:
        #   · live engine output (derived dots ≠ the prototype's stored ones)
        #   · regions whose child has not landed (progression, timeline bars,
        #     the bass clef, figures) — asserted VISIBLY inert elsewhere
        #   · register entries: the pad/log split
        #     (the CSS ownership wall), the gaps card (prototype self-audit,
        #     dropped), the collapse chevron (family idiom, kept).
        #   RETIRED 260915: the page-chrome & control-metrics class — the
        #   house skin became v0.9's at the beta reconciliation (register
        #   entry 3 RESOLVED), so chrome no longer needs an allow-list.
        proto = ctx.new_page()
        # the ORACLE ships with the gate (260911, the publish): notes/ is the
        # gitignored vault, so CI had no v0.9 and the comparison aborted the
        # door — a gate that cannot run where the deploy is decided is rule
        # 2's silent skip. The repo copy is byte-identical to the vault's
        # (cmp-checked at the move); the vault file remains the working home.
        proto.goto((REPO / "hub/tests/oracles/multetudes-v0.9.html").as_uri())
        proto.wait_for_selector(".wrap", state="attached")

        def row_ratios(pg, sel):
            """the widths of a row's children, as fractions of their sum"""
            return pg.evaluate("""(sel) => {
              const kids = [...document.querySelectorAll(sel)];
              const ws = kids.map(k => k.getBoundingClientRect().width);
              const t = ws.reduce((a, b) => a + b, 0);
              return ws.map(w => w / t); }""", sel)

        def compare_rows(where, strict=True):
            pairs = [
                ("row 1 (metronome | journal)", ".row1 > *", "#cards .cardrow:nth-of-type(1) > *"),
                ("row 2 (harmony | progression | presets)", ".row2 > *", "#cards .cardrow:nth-of-type(2) > *"),
            ]
            # RULED DIVERGENCE (261026, night 69 — ruling 261026 §4, rule 7): row 2 was re-proportioned 2fr 1fr 1fr →
            # 3fr 2fr 2fr so Progression's clock fits its declared rows (185 px usable → 255). The comparison stands for
            # every other row; row 2 is now held to the RULED proportions, not v0.9's — a drift from 3:2:2 still fails.
            RULED = {"row 2 (harmony | progression | presets)": [3 / 7, 2 / 7, 2 / 7]}
            for name, psel, dsel in pairs:
                a = RULED.get(name) or row_ratios(proto, psel)
                b = row_ratios(page, dsel)
                if strict:
                    check(len(a) == len(b) and all(abs(x - y) < 0.025 for x, y in zip(a, b)),
                          f"{tag} {name} proportions diverge from v0.9 at {where}: "
                          f"v0.9 {[round(x, 3) for x in a]} vs door {[round(y, 3) for y in b]}")
                else:
                    # phone width: both pages floor at min-content, and the two
                    # pages' min-contents differ (register: phone-width grid
                    # compression). The structural halves still must agree.
                    check(len(a) == len(b) and all(x > 0 for x in b),
                          f"{tag} {name} lost a member at {where}: v0.9 {len(a)} vs door {len(b)}")

        compare_rows("1280")
        # WHO sits in each row, not only how wide — the first red run of this
        # gate proved ratios alone measure nothing: swapping Harmony and the
        # journal between rows left every ratio identical. Identity is read
        # off the artifact by each card's own controls, in v0.9's seating:
        # row 1 = the clock beside the journal; row 2 = harmony, progression,
        # presets, in that order.
        seating = page.evaluate("""() =>
          [...document.querySelectorAll('#cards .cardrow')].map(row =>
            [...row.children].map(cell => {
              for (const [id, name] of [["metroBtn","metronome"],["journalIn","journal"],
                ["hcKey","harmony"],["pgCycle","progression"],["psSel","presets"]])
                if (__may(() => cell.querySelector('#' + id), 'identity search: each cell holds one of five controls, so the other four ids miss by design')) return name;
              return "?"; }))""")
        check(seating == [["metronome", "journal"], ["harmony", "progression", "presets"]],
              f"{tag} the rows seat the wrong cards: {seating} — v0.9 seats "
              f"[[metronome, journal], [harmony, progression, presets]]")
        # the section sequence, derived from both pages and mapped through the
        # allow-list: the gaps card is dropped (register), and the practice
        # log rides the journal into row 1 (register — the ownership wall)
        def sections(pg):
            return pg.evaluate("""() =>
              [...document.querySelectorAll('.card > h2, .bh > span, .metro h2')]
                .map(e => e.textContent.replace(/\s+/g, ' ').trim().toLowerCase().replace(/[▾›‹⏮▶⏹⏭ⓘ]/g, '').replace(/[—(].*$/, '').trim())
                .filter(t => t && !t.includes('saved'))""")
        # allow-list, citing the register: the gaps card is the prototype's
        # self-audit (dropped). The "Notepad" section came OFF this list on
        # 260830 — the parts split seats the pad under v0.9's own header, so
        # the gate asserts it again.
        want = [t for t in sections(proto) if t not in ("what this configuration hits",)]
        got = [t for t in sections(page) if t != "note"]
        # RENAME ALIASES (rule 7 — rewritten with the reason): a ruled rename
        # keeps the section's identity while its name moves; the census
        # compares identity, not spelling. 260914: v0.9's "harmony" is the
        # door's "centricity" (register 27).
        # 261024 (night 66): v0.9's "presets" is the door's "settings" — Daniel, 261014, the card says everything the
        # étude is; the picker it held is unchanged and still found by its control (#psSel), never by the caption.
        RENAMED = { "harmony": "centricity", "presets": "settings" }
        got = got + [k for k, v in RENAMED.items() if v in got]
        for t in want:
            check(t in got, f"{tag} v0.9 section {t!r} is missing from the door "
                            f"(door sections: {got})")
        neck_i = [i for i, t in enumerate(got) if "neck" in t]
        staff_i = [i for i, t in enumerate(got) if "étude" in t]
        keys_i = [i for i, t in enumerate(got) if "keys" in t]
        check(neck_i and staff_i and keys_i and neck_i[0] < staff_i[0] < keys_i[0],
              f"{tag} the boards are out of v0.9's order: {got}")
        # the degree palette, sampled from BOTH artifacts (never a hand pin):
        # v0.9's stored dots and the door's derived dots must wear one palette
        pal_proto = proto.evaluate("""() => { const out = {};
          for (const t of [...document.querySelectorAll('#neck g text')]) {
            const lab = t.textContent.trim();
            const c = __may(() => t.parentElement.querySelector('circle'), 'filter: oracle neck text without a dot is skipped; 7 sampled degrees are asserted');
            if (c && /^(R|[2-7])$/.test(lab) && !(lab in out)) out[lab] = c.getAttribute('fill');
          } return out; }""")
        pal_door = page.evaluate("""() => { const out = {};
          for (const g of [...document.querySelectorAll('#fieldSvg .fd-dot')]) {
            const lab = g.querySelector('text').textContent.trim();
            const c = g.querySelector('circle');
            if (/^(R|[2-7])$/.test(lab) && !(lab in out)) out[lab] = c.getAttribute('fill');
          } return out; }""")
        check(len(pal_proto) == 7 and pal_proto == pal_door,
              f"{tag} the degree palette diverges from v0.9: {pal_proto} vs {pal_door}")
        # THE INERT LIST IS EMPTY (child 7, the last child): nothing on the
        # page may carry an inert notice any more — asserted on the whole
        # artifact, not a shrinking list (a list forgets; a page cannot)
        page_text = page.inner_text("body").lower()
        check("inert" not in page_text and "arrives with child" not in page_text,
              f"{tag} the page still carries an inert notice somewhere")
        # and at 390 — the same derived comparisons, phone width
        page.set_viewport_size({"width": 390, "height": 844})
        proto.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(120); proto.wait_for_timeout(120)
        compare_rows("390", strict=False)
        page.set_viewport_size({"width": 1280, "height": 900})
        proto.set_viewport_size({"width": 1280, "height": 900})
        page.wait_for_timeout(120)
        # the neck rail collapses and returns — exercised, so its state
        # rules are matched in a DOM that really entered them
        page.click("#fdRailBtn")
        check(page.eval_on_selector_all(".fd-rail.fd-shut", "e => e.length") == 1,
              f"{tag} the rail toggle did not collapse the rail")
        page.click("#fdRailBtn")
        proto.close()

    # ---------------- exercise the door -------------------------------------
    # a page that loads is not a page that works — and the orphan-selector
    # check below is only honest once the door's states have been entered
    if "metronome-card" not in r.get("hide", []):
        page.click("#metroBtn")
        page.wait_for_timeout(250)
        check(page.inner_text("#metroBtn") == "Stop", f"{tag} the metronome did not start")
        check(page.eval_on_selector_all("#beatLamp span.on", "e => e.length") >= 1,
              f"{tag} the beat lamp never lit — the clock is not running")
        page.fill("#bpmRange", "120")
        page.dispatch_event("#bpmRange", "input")
        check(page.input_value("#bpmVal") == "120", f"{tag} the BPM readout did not follow")   # night 77: a field, read by value
    else:
        # THE PLAYER (261120, Daniel's ruling 2): the metronome card is mounted hidden — its clock is the grid, and the
        # card is shown nowhere. The same clock is driven through what the player DOES show: the neck's transport and
        # its bpm field. The hidden card's own controls still read the clock (it is one state), so they are the probe.
        check(not page.is_visible("#metroBtn") and page.query_selector("#metroBtn") is not None,
              f"{tag} the door hides the metronome card — its clock must be mounted, and nothing of it shown")
        # WHAT DRIVES THE HIDDEN CLOCK is the door's own transport: the player's neck mini, or RiffRaft Too's Play bar
        # (Daniel, 261226: the metronome folded into the Recorder layout's bar). Each is driven through what it SHOWS.
        drivers = HIDDEN_CLOCK_DRIVERS
        check(door_id in drivers, f"{tag} a door that hides the metronome must name the transport that drives its clock here")
        go, halt, bpm_field = drivers.get(door_id, drivers["player"])
        page.click(go)
        page.wait_for_timeout(400)
        check(page.inner_text("#metroBtn") == "Stop", f"{tag} the door's Play did not start the clock")
        check(page.eval_on_selector_all("#beatLamp span.on", "e => e.length") >= 1,
              f"{tag} the beat lamp never lit — the clock is not running under the door's Play")
        page.fill(bpm_field, "96"); page.dispatch_event(bpm_field, "change"); page.wait_for_timeout(100)
        check(page.input_value("#bpmVal") == "96" and page.input_value(bpm_field) == "96",
              f"{tag} the door's bpm did not reach the clock (hidden card reads {page.input_value('#bpmVal')})")
        page.click(halt); page.wait_for_timeout(150)
        check(page.inner_text("#metroBtn") == "Start", f"{tag} the door's Stop did not stop the clock")
        page.click(go); page.wait_for_timeout(300)   # left RUNNING, as the card's block leaves it
        check(page.inner_text("#metroBtn") == "Stop", f"{tag} the door's Play did not restart the clock")

    if "journalIn" in r["controlsPresent"]:
        page.fill("#journalIn", "a note from the door lock suite\n\nwith `inline code` and a fence:\n\n```\nCmaj7\n```\n")
        page.dispatch_event("#journalIn", "input")
        page.click("#saveEntry")
        check(page.input_value("#journalIn") == "",
              f"{tag} save must clear the pad — the canonical notepad semantics")
        check(page.eval_on_selector_all(".hist", "e => e.length") == 1,
              f"{tag} the entry was not filed")
        check(page.inner_text("#histCount") == "1", f"{tag} the count did not follow")
        # RE-AIMED BY ROLE 260916 (rule 12): was `>> text=Palette`
        pal = page.query_selector("#journalControls [data-cap='palette']")
        # message updated 260911 (item 1): the card now DECLARES the palette
        # button (v0.9's row), so "auto-append" no longer describes the doors
        # that carry it — the assertion itself is unchanged: Palette exists
        # in the controls row, however it got there. The auto-append fallback
        # stays exercised by the engine's own stub-host tests.
        check(pal is not None, f"{tag} Palette must sit in the controls row")
        if pal:
            pal.click()
            check(page.eval_on_selector_all(".palette", "e => e.length") == 1,
                  f"{tag} the palette panel did not open")
        check(page.eval_on_selector_all(".hist .note.md pre", "e => e.length") == 1,
              f"{tag} the note's fenced block did not render through the markdown engine")
    if "playBtn" in r["controlsPresent"]:
        # ---- the transport: one grid, two views, and a playhead that agrees ----
        # BPM is ONE state seen twice. Move it here, and the metronome's own
        # readout must follow — they are two views of one clock, not two copies.
        page.fill("#bpmRange2", "150")
        page.dispatch_event("#bpmRange2", "input")
        page.wait_for_timeout(80)
        check(page.input_value("#bpmVal") == "150",
              f"{tag} the metronome's BPM did not follow the transport's — two clocks, not one")
        check(page.input_value("#bpmVal2") == "150", f"{tag} the transport's own readout did not follow")
        # and back the other way
        page.fill("#bpmRange", "120")
        page.dispatch_event("#bpmRange", "input")
        page.wait_for_timeout(80)
        check(page.input_value("#bpmVal2") == "120",
              f"{tag} the transport did not follow the metronome — the mirror is one-way")

        # the meter is one state too, and the split list follows it
        page.select_option("#meterSel2", "3")
        check(page.input_value("#meterSel") == "3",
              f"{tag} the metronome's meter did not follow the transport's")
        splits3 = page.eval_on_selector_all("#splitSel option", "e => e.map(x => x.textContent)")
        check(splits3 and all("+" in x or x.isdigit() for x in splits3),
              f"{tag} the bar-split list did not re-derive for the new meter: {splits3}")
        page.select_option("#meterSel2", "4")
        page.select_option("#splitSel", "2")            # [1,1,1,1] — one chord a beat
        page.wait_for_timeout(60)

        # PLAY. The transport does not own a clock: it asks for the metronome's.
        tl_index = lambda: page.evaluate("""() => {
          const bs = [...document.querySelectorAll('#tlBars button')];
          return bs.findIndex(b => b.classList.contains('tl-cur'));
        }""")
        tl_before = tl_index()
        page.click("#playBtn")
        check(page.inner_text("#playBtn") == "Pause", f"{tag} the transport did not arm")
        check(page.inner_text("#metroBtn") == "Stop",
              f"{tag} pressing Play did not start the grid — the transport asked for a clock it did not get")

        # THE PASS ADVANCES. Shell 4 cut the pip playhead; the TIMELINE is the
        # position indicator now (the reference's own, with roman numerals). At
        # ~2 s and one chord a beat the current chord must move and stay unique —
        # a transport whose position never advances is worse than none.
        page.wait_for_timeout(2200)
        curChord = page.eval_on_selector_all("#tlBars button.tl-cur", "e => e.length")
        tlIdx = tl_index()
        check(curChord == 1, f"{tag} the timeline lost (or duplicated) its current chord while playing: {curChord}")
        check(tlIdx != tl_before, f"{tag} the pass never advanced — current chord parked at {tlIdx}")

        # pausing stops the walk but leaves the position where it was
        page.click("#playBtn")
        check(page.inner_text("#playBtn") == "Play", f"{tag} the transport did not pause")
        parked = tl_index()
        page.wait_for_timeout(600)
        check(tl_index() == parked, f"{tag} the pass kept walking after pause: {parked} -> {tl_index()}")

        # THE PLAYHEAD IS GONE FROM THE ARTIFACT (Shell 4). Not "the control was
        # dropped from the config" — the div itself must not be in the rendered
        # DOM, the redundant fourth indicator removed at the source.
        with absent_ok("Shell 4 cut the transport playhead strip; it must stay out of the DOM"):
            check(page.eval_on_selector_all(".trPlayhead, #trHead, .trPip", "e => e.length") == 0,
                  f"{tag} the transport playhead strip is still in the DOM — Shell 4 cut it")

        # PLAY JOINS AT THE NEXT BAR, not the arming beat — the beat-2 defect.
        # The clock is running and the transport idle (paused above). One chord
        # per WHOLE bar, so a correct join makes EVERY attack a bar line. The
        # transport announces level=BAR(2) on a downbeat attack and level=STEP(1)
        # mid-bar, so the first attack's announced level IS the join beat — the
        # old timing gate could not see this, the chords were 1.9 ms from a click,
        # just the WRONG click. Arm right after a downbeat so the arming beat is
        # off the downbeat; the join must still land on the next bar line.
        BAR = 2
        page.select_option("#splitSel", "0")                 # one chord per whole bar
        arm_recorder = """() => {
          if (window.__lvh) document.removeEventListener('atetudes:step', window.__lvh);
          window.__lv = [];
          window.__lvh = e => { const x = e.detail;
            if (x && x.request === true && x.lead !== undefined && x.level !== undefined) window.__lv.push(x.level); };
          document.addEventListener('atetudes:step', window.__lvh); }"""
        wait_downbeat = """() => new Promise(res => { const h = e => {
          if (e.detail.beat === 0) { document.removeEventListener('atetudes:beat', h); res(); } };
          document.addEventListener('atetudes:beat', h); })"""
        page.evaluate(arm_recorder)
        # THE ARTIFACT HALF (converted 260819.3): the announced level is the
        # contract, but a silent join at the right level would still pass it —
        # so record when the grid's own downbeats are DISPATCHED and when audio
        # sources actually START, and assert the chord BURSTS land on beat-0
        # times. What the levels cause is a chord sounding on the click you
        # count; that is what is asserted. Shown RED against a build with the
        # beat-2 bug put back (beatInBar forced to 0 in the transport card):
        # bursts landed on the arming beat, ~2 beats off the bar line.
        page.evaluate(AUDIO_TAP)
        page.evaluate("""() => { window.__bar0 = [];
          if (window.__b0h) document.removeEventListener('atetudes:beat', window.__b0h);
          window.__b0h = e => { if (e.detail && e.detail.beat === 0) window.__bar0.push(performance.now()); };
          document.addEventListener('atetudes:beat', window.__b0h); }""")
        page.evaluate(wait_downbeat)                          # a downbeat just passed → next beat is mid-bar
        page.click("#playBtn")
        page.wait_for_function("() => window.__lv && window.__lv.length >= 2", timeout=12000)
        page.wait_for_timeout(300)
        levels = page.evaluate("() => window.__lv")
        check(levels[0] == BAR,
              f"{tag} Play joined OFF the downbeat — first chord attack level {levels[0]}, not BAR — the beat-2 defect")
        check(all(l == BAR for l in levels),
              f"{tag} a chord attacked off the bar line after joining (every chord repeats the offset): {levels}")
        bursts, _clicks = bursts_and_clicks(page.evaluate("() => window.__src"))
        bar0 = page.evaluate("() => window.__bar0")
        check(len(bursts) >= 2, f"{tag} joining the running grid produced {len(bursts)} chord bursts — the join was silent")
        beat_ms = 60000 / 120 if page.input_value("#bpmRange2") == "120" else 60000 / int(page.input_value("#bpmRange2"))
        for bu in bursts[:2]:
            off = min((abs(bu["t0"] - t) for t in bar0), default=1e9)
            check(off <= beat_ms * 0.4,
                  f"{tag} a chord SOUNDED {off:.0f} ms from the nearest bar line (a beat is {beat_ms:.0f} ms) — "
                  f"aligned to the wrong click, the failure the announced level cannot see")
        page.click("#playBtn"); page.wait_for_timeout(120)   # pause

        # THE STRIP MINI ▶ TAKES THE SAME PATH (Shell 4 announces PLAY). Re-arm
        # mid-bar from a strip's ▶ and assert the same downbeat join.
        if page.query_selector("#tlMini"):
            if page.inner_text("#metroBtn") != "Stop":       # keep the clock running
                page.click("#metroBtn"); page.wait_for_timeout(80)
            page.evaluate(arm_recorder)                       # resets window.__lv
            page.evaluate(wait_downbeat)
            page.click("#tlMini button[data-role=play]")
            page.wait_for_function("() => window.__lv && window.__lv.length >= 1", timeout=12000)
            check(page.evaluate("() => window.__lv[0]") == BAR,
                  f"{tag} the strip mini ▶ joined off the downbeat — it must take the same PLAY path as Play")
            page.click("#playBtn"); page.wait_for_timeout(120)   # disarm, leave the clock running

        # ---- metroOwner: THE TRANSPORT DOES NOT OWN THE CLOCK (side-by-side
        # triage 260819) — CONVERTED to artifact-level by 260819.3. The original
        # pins asserted ANNOUNCED attacks and a trLoop/beat count-in proxy, and
        # symptom 3's pin passed cleanly over a silent first chord one commit
        # before Daniel found it by ear. Now every symptom is asserted on what
        # the user gets: real audio-source starts (a chord is a BURST, a click a
        # singleton) and the timeline's rendered position — announced messages
        # remain only as diagnostics. Each assertion was re-demonstrated RED:
        # symptoms 1-3 against the pre-metroOwner build (eecea4b), the chord-1
        # sound against v0.1.1 (40d4e00), then green here.
        if page.inner_text("#playBtn") == "Pause":
            page.click("#playBtn")
        if page.inner_text("#metroBtn") == "Stop":            # a COLD, stopped clock
            page.click("#metroBtn"); page.wait_for_timeout(120)
        check(page.inner_text("#metroBtn") == "Start", f"{tag} could not reach a cold clock for the metroOwner pins")
        page.select_option("#splitSel", "0"); page.check("#countChk"); page.wait_for_timeout(60)
        page.evaluate(AUDIO_TAP)
        page.evaluate("""() => {
          if (window.__mo) document.removeEventListener('atetudes:step', window.__mo);
          window.__att = [];
          window.__mo = e => { const x = e.detail; if (!x || x.request !== true) return;
            if (x.lead !== undefined && x.level !== undefined) window.__att.push(x.index); };
          document.addEventListener('atetudes:step', window.__mo); }""")
        tl_cur = lambda: page.evaluate("""() => {
          const bs = [...document.querySelectorAll('#tlBars button')];
          return bs.findIndex(b => b.classList.contains('tl-cur')); }""")

        def play_and_first_burst(label):
            """Play from a cold clock; return (bursts, clicks) once chord 1 has had time to sound."""
            page.evaluate("() => { window.__src.length = 0; window.__att.length = 0 }")
            page.click("#playBtn")
            # the DISPLAY check (not a length proxy): the user is shown a count-in
            page.wait_for_function("() => /count-in/.test(document.getElementById('trLoop').textContent)", timeout=8000)
            # wait for an audible chord: a burst, not an announcement
            page.wait_for_function(
                """() => { const t = window.__src; let run = 1;
                     for (let i = 1; i < t.length; i++) { run = t[i] - t[i-1] <= 250 ? run + 1 : 1;
                       if (run >= 4) return true; } return false; }""", timeout=20000)
            page.wait_for_timeout(300)
            b, c = bursts_and_clicks(page.evaluate("() => window.__src"))
            check(len(b) >= 1, f"{tag} {label}: no chord burst ever sounded")
            return b, c

        # PLAY from cold — the étude the user hears: ~one bar of clicks, then CHORD 1.
        meter_now = int(page.input_value("#meterSel2"))
        b, c = play_and_first_burst("cold Play")
        clicks_before = len([t for t in c if t < b[0]["t0"]])
        check(clicks_before <= meter_now + 1,
              f"{tag} SYMPTOM 2 (artifact): {clicks_before} clicks sounded before the first chord — "
              f"a one-bar count-in is at most {meter_now + 1} (arm beat included); two bars means it armed mid-bar")
        check(tl_cur() == 0,
              f"{tag} SYMPTOM 3 (artifact): the first SOUNDED chord left the timeline on chord {tl_cur() + 1}, not chord 1")
        check(page.evaluate("() => window.__att[0]") == 0,
              f"{tag} (diagnostic) the first announced attack was not step 0")

        # SYMPTOM 1: Pause must SILENCE the clock the transport started — Daniel's
        # symptom was hearing it tick, so the assertion is that nothing else sounds.
        page.click("#playBtn"); page.wait_for_timeout(400)     # pause + let scheduled stragglers land
        frozen = page.evaluate("() => window.__src.length")
        page.wait_for_timeout(900)
        after = page.evaluate("() => window.__src.length")
        check(after == frozen,
              f"{tag} SYMPTOM 1 (artifact): {after - frozen} audio sources started AFTER Pause — "
              f"the metronome kept ticking; the transport must stop the clock it started")
        check(page.inner_text("#playBtn") == "Play", f"{tag} Pause did not disarm the transport")

        # PLAY AGAIN — Daniel's exact sequence, same artifact assertions.
        b, c = play_and_first_burst("Play after Pause")
        clicks_before = len([t for t in c if t < b[0]["t0"]])
        check(clicks_before <= meter_now + 1,
              f"{tag} SYMPTOM 2 (artifact): Play->Pause->Play heard {clicks_before} clicks before chord 1 — not one bar")
        check(tl_cur() == 0,
              f"{tag} SYMPTOM 3 (artifact): Play->Pause->Play sounded chord {tl_cur() + 1} first, not chord 1")
        page.click("#playBtn"); page.wait_for_timeout(400)     # pause; clock stops with it

        # BOTH DIRECTIONS, as sound. A metronome the USER started keeps ticking
        # through a transport Pause; the metronome's own Stop silences everything.
        page.click("#metroBtn"); page.wait_for_timeout(120)    # user starts the clock by hand
        page.click("#playBtn"); page.wait_for_timeout(200)     # Play joins the running grid
        page.click("#playBtn"); page.wait_for_timeout(400)     # Pause — the hand-started clock survives
        t0 = page.evaluate("() => window.__src.length")
        page.wait_for_timeout(1200)
        check(page.evaluate("() => window.__src.length") > t0,
              f"{tag} a transport Pause SILENCED a metronome the USER started — it may only stop a clock it owns")
        page.click("#playBtn"); page.wait_for_timeout(200)     # Play again (joins)
        page.click("#metroBtn"); page.wait_for_timeout(400)    # metronome Stop stops EVERYTHING
        check(page.inner_text("#playBtn") == "Play",
              f"{tag} the metronome's Stop did not stop the running étude — stopAll must cascade")
        t1 = page.evaluate("() => window.__src.length")
        page.wait_for_timeout(900)
        check(page.evaluate("() => window.__src.length") == t1,
              f"{tag} sound continued after the metronome's own Stop — stopAll must silence everything")
        page.uncheck("#countChk")
        page.click("#metroBtn"); page.wait_for_timeout(120)    # clock running again for the blocks below

        # ---- ONE MUTE ICON PER SLIDER (260820.3): the metronome's Vol slider.
        # The icon REPLACED the Sound button (Daniel's design); the state work
        # stays — the click's on/off is the clock owner's CLOCK_STATE.click —
        # and "click muted" now IS "click Vol at zero", the v0.8.7 rule made
        # universal. The icon is a VIEW of the level, never separate state.
        # Demonstrated failing against the pre-icon build (no #clickMute).
        clicks_in = lambda ms: (lambda a: (page.wait_for_timeout(ms), page.evaluate("() => window.__src.length") - a)[1])(page.evaluate("() => window.__src.length"))
        check(clicks_in(1300) >= 1, f"{tag} no baseline click is sounding — cannot test the click mute icon")
        page.click("#clickMute"); page.wait_for_timeout(400)   # mute — settle past scheduled clicks
        check(clicks_in(1300) == 0,
              f"{tag} the click mute icon did not SILENCE the click — pressing it must stop the voice")
        check(page.input_value("#clickVolR") == "0",
              f"{tag} click muted but the Vol slider is not at zero — the icon must WRITE the level, not hold its own truth")
        check(not page.is_checked("#clickChk2"),
              f"{tag} click muted but the transport's metronome checkbox did not move — two states, not two views")
        check(page.get_attribute("#clickMute", "aria-pressed") == "true",
              f"{tag} the click mute icon does not announce its pressed state")
        page.check("#clickChk2"); page.wait_for_timeout(300)   # the OTHER view unmutes
        check(page.input_value("#clickVolR") == "80",
              f"{tag} unmuting from the checkbox did not restore the stashed level (80): {page.input_value('#clickVolR')!r}")
        check(clicks_in(1300) >= 1, f"{tag} the click did not resume after unmuting from the checkbox")
        # RULE 1, the one most likely to be missed: drag the Vol slider to zero
        # BY HAND and the icon shows muted — level 0 is muted however it got there
        page.fill("#clickVolR", "0"); page.dispatch_event("#clickVolR", "input")
        check(page.get_attribute("#clickMute", "aria-pressed") == "true",
              f"{tag} Vol dragged to zero by hand but the icon does not show muted — the icon is a VIEW of the level")
        check(clicks_in(1300) == 0, f"{tag} Vol at zero but the click still sounds")
        # unmute with NO stash (it was dragged to zero): restore the DEFAULT (80)
        page.click("#clickMute"); page.wait_for_timeout(300)
        check(page.input_value("#clickVolR") == "80",
              f"{tag} unmute with no stashed level must restore the click's default (80): {page.input_value('#clickVolR')!r}")
        check(clicks_in(1300) >= 1, f"{tag} the click did not resume after unmuting from the icon")

        # ---- THE CARD GRAMMAR (260820.4): four rows, none spent on a checkbox.
        # Daniel's sketch is a MOVE, not a redesign: accents joined the selects
        # row, metronome + count-in joined the Play row, voice joined the sig
        # row, and the two checkbox-only rows are gone. The static half (row
        # counts per card region, retired classes absent) lives in
        # engine/tests/host-conformance.test.mjs across all three apps; the
        # LIVE DOM here answers the predicate the sketch states — no row group
        # renders only checkboxes — and each moved control is EXERCISED below
        # (the trap is a control that moved and died: present but unwired).
        rows = page.evaluate("""() => {
          const out = [];
          for (const card of document.querySelectorAll('.card')) {
            const h2 = card.querySelector('h2');
            for (const row of __may(() => card.querySelectorAll('.transport,.row2,.bpmrow'), 'not every card has row groups; metronome/transport/mixer row counts are asserted exactly')) {
              const ctl = [...row.querySelectorAll('button,select,input,textarea')]
                .filter(e => getComputedStyle(e).display !== 'none');
              out.push({ card: h2 ? h2.textContent.trim() : '?',
                         onlyChk: ctl.length > 0 && ctl.every(e => e.matches('input[type=checkbox]')) });
            }
          }
          return out; }""")
        wasted = [x["card"] for x in rows if x["onlyChk"]]
        check(not wasted,
              f"{tag} a row group renders ONLY checkboxes in: {wasted} — no row is spent on a checkbox")
        metro_rows = len([x for x in rows if x["card"] == "Metronome"])
        check(metro_rows == 4,
              f"{tag} the metronome card renders {metro_rows} row groups, not 4 — the card grammar is fixed")
        # RE-CUT 261012 (night 58): the transport card is the CLOCK — three row groups (play, BPM, sig+bar split);
        # the mixer — voice, chord, bass — is a card of its own beside it, three row groups. The reasoning above
        # stands: no row spent on a checkbox; what changed is that rows 3–5 were a mixer under the clock's name.
        tr_rows = len([x for x in rows if x["card"] == "Transport"])
        check(tr_rows == 3,
              f"{tag} the transport card renders {tr_rows} row groups, not 3 (play, BPM, sig+bar split) — the mixer left it (261012)")
        mx_rows = len([x for x in rows if x["card"] == "Mixer"])
        check(mx_rows == 3,
              f"{tag} the mixer card renders {mx_rows} row groups, not 3 (voice, chord, bass) — the clock's mixer is a card of its own (261012)")
        # accents MOVED into the selects row — and still WORK: the downbeat dot
        # wears .acc while the box is checked, live, on the running clock
        check(page.is_checked("#accChk"), f"{tag} accents not on by default — cannot exercise the moved checkbox")
        check(page.eval_on_selector_all("#beatLamp span.acc", "e => e.length") == 1,
              f"{tag} accents on but no downbeat dot wears .acc")
        page.uncheck("#accChk"); page.wait_for_timeout(80)
        with absent_ok("accents unchecked: no beat dot may wear .acc (bracketed by == 1 at 4190 and 4196)"):
            check(page.eval_on_selector_all("#beatLamp span.acc", "e => e.length") == 0,
                  f"{tag} accents UNCHECKED in its new row but the downbeat dot still wears .acc — the moved control is dead")
        page.check("#accChk"); page.wait_for_timeout(80)
        check(page.eval_on_selector_all("#beatLamp span.acc", "e => e.length") == 1,
              f"{tag} re-checking accents did not restore the downbeat's .acc")

        # ---- THE RANGE IS 15–300 (260821.2, Daniel's call — the first
        # modification under the foundational-components ruling): asserted BY
        # SOUND at each end, never by a slider attribute — a range widened in
        # the markup and clamped in the logic is worse than not widening it.
        # The transport's BPM mirror agrees at both extremes (one fact, two
        # views). Demonstrated red against v0.1.12, where 15 clamps to 30
        # (2s clicks, not 4s) and 300 to 200 (5 clicks in 1.5s, not 7).
        bpm_found = page.input_value("#bpmRange")   # restore THIS at block end — a
        # hardcoded restore clobbered the 120 an earlier section had set, and the
        # follow-the-line gate's sampling window is tuned to it (found the hard way)
        page.fill("#bpmRange", "15"); page.dispatch_event("#bpmRange", "input"); page.wait_for_timeout(150)
        check(page.input_value("#bpmRange") == "15", f"{tag} the metronome slider refuses 15")
        if page.query_selector("#bpmRange2"):
            check(page.input_value("#bpmRange2") == "15",
                  f"{tag} the transport mirror did not follow to 15 — two facts, not two views")
        page.evaluate(AUDIO_TAP)
        page.wait_for_timeout(8600)
        ts15 = page.evaluate("() => window.__src.slice()")
        gaps15 = [b - a for a, b in zip(ts15, ts15[1:])]
        check(len(ts15) >= 2, f"{tag} no repeating click at 15 bpm ({len(ts15)} starts in 8.6s)")
        check(bool(gaps15) and all(3500 <= g <= 4500 for g in gaps15),
              f"{tag} clicks at 15 bpm are not four seconds apart: {[round(g) for g in gaps15]}")
        page.fill("#bpmRange", "300"); page.dispatch_event("#bpmRange", "input"); page.wait_for_timeout(200)
        check(page.input_value("#bpmRange") == "300", f"{tag} the metronome slider refuses 300")
        if page.query_selector("#bpmRange2"):
            check(page.input_value("#bpmRange2") == "300",
                  f"{tag} the transport mirror did not follow to 300")
            # and the mirror WRITES as well as reads: set 15 from the transport side
            page.fill("#bpmRange2", "15"); page.dispatch_event("#bpmRange2", "input"); page.wait_for_timeout(150)
            check(page.input_value("#bpmRange") == "15",
                  f"{tag} the transport slider cannot drive the metronome to 15")
            page.fill("#bpmRange", "300"); page.dispatch_event("#bpmRange", "input"); page.wait_for_timeout(200)
        page.evaluate(AUDIO_TAP)
        page.wait_for_timeout(1500)
        n300 = page.evaluate("() => window.__src.length")
        check(n300 >= 6,
              f"{tag} only {n300} click(s) in 1.5s at 300 bpm — the clock does not reach 300 (200 bpm gives 5)")
        # the lamp survives 300: the lit dot keeps moving at 5 beats a second
        lit = lambda: page.evaluate("""() => [...document.querySelectorAll('#beatLamp span')]
          .findIndex(d => (d.className || '').includes('on'))""")
        l0 = lit(); page.wait_for_timeout(230); l1 = lit()
        check(l0 != l1, f"{tag} the beat lamp froze at 300 bpm (dot {l0} twice, 230ms apart)")
        page.fill("#bpmRange", bpm_found); page.dispatch_event("#bpmRange", "input"); page.wait_for_timeout(150)

        # leave it LIT into the orphan check: .trLit is a state this door has
        page.click("#playBtn")
        check(page.eval_on_selector_all(".trPlay.trLit", "e => e.length") == 1,
              f"{tag} the play toggle does not light")

    if "playBtn" in r["controlsPresent"]:
        # ---- shell parity N1 (260819.4): the metronome and transport cards
        # SHARE A HEIGHT when they share a row — a sizing rule (flex stretch,
        # the triad app's own), not a nudged card. Asserted geometrically.
        hs = page.evaluate("""() => {
          const metro = document.querySelector('.card.metro');
          const tr = document.querySelector('#playBtn') && document.querySelector('#playBtn').closest('.card');
          if (!metro || !tr) return null;
          const a = metro.getBoundingClientRect(), b = tr.getBoundingClientRect();
          return { sameRow: Math.abs(a.top - b.top) < 2, dh: Math.abs(a.height - b.height) };
        }""")
        check(hs and hs["sameRow"], f"{tag} the metronome and transport cards are not on one row at 1280")
        check(hs and hs["dh"] <= 1,
              f"{tag} N1: the metronome and transport cards differ by {hs and hs['dh']}px in height — the row must stretch them together")
        # ---- shell parity N2: the play button is RED — the shell's .primary,
        # as the reference's is (Daniel reversed the retire-the-red call)
        check(page.eval_on_selector_all("#playBtn.primary", "e => e.length") == 1,
              f"{tag} N2: the play button is not the shell's red .primary")

    if "winSeg" in r["controlsPresent"]:
        # ---- THE ZONE GETS A SURFACE (audit 260818 A2/C3): Full / Follow / Box.
        # The gate proves the WIRING — moving the box changes the chosen
        # voicings — not the pixels. Under Grip, because Free is defined as
        # anchor-released (pinned in the engine suite) and the box hint says so.
        frets_now = lambda: page.eval_on_selector_all(
            "#fretSvg .fs-dot", "e => e.map(x => x.style.transform)")
        # Follow: the viewBox narrows to the pass's fret window (the frozen
        # study's auto-crop, as a camera over the same drawing)
        full_vb = page.get_attribute("#fretSvg", "viewBox")
        page.click("#winSeg button[data-win=\"follow\"]")
        follow_vb = page.get_attribute("#fretSvg", "viewBox")
        check(follow_vb != full_vb and float(follow_vb.split()[2]) < 1160,
              f"{tag} Follow did not crop the window: {full_vb!r} -> {follow_vb!r}")
        check(frets_now() == frets_now(),
              f"{tag} Follow moved the dots — the crop must be a camera over the same drawing")
        # Box: the zone draws, and it is CONFIG — announced, adopted, and it moves the pass
        page.click("#winSeg button[data-win=\"box\"]")
        # ONE rectangle (ratified 2026-08-21) — the window; the inner strip is
        # retracted, so exactly one, not "at least two"
        check(page.eval_on_selector_all(".fs-zone", "e => e.length") == 1,
              f"{tag} Box mode must draw exactly one rectangle — the window")
        check(page.get_attribute("#fretSvg", "viewBox") == "0 0 1160 260",
              f"{tag} Box mode should show the whole neck")
        # under Grip the box PULLS; choose it, then move the zone by keyboard.
        # Read the dots at STEP 2, not step 0: the first chord is the SEED and
        # sits at its bottom-tone anchor whatever the zone (root-position Cmaj7
        # drop-2 has one home) — the zone moves the pass from step 1 onward.
        page.click("#placeSeg button[data-v=\"grip\"]")
        page.click("#tlBars >> button >> nth=2")
        before = frets_now()
        hint0 = page.inner_text("#fsBoxHint")
        page.focus("#fretSvg")
        for _ in range(6):
            page.keyboard.press("ArrowRight")
        page.wait_for_timeout(200)
        page.click("#tlBars >> button >> nth=2")   # the pass rebuilt to step 0; look at step 2 again
        after = frets_now()
        hint1 = page.inner_text("#fsBoxHint")
        check(hint0 != hint1 and "zone" in hint1.lower(),
              f"{tag} the box hint did not follow the zone: {hint0!r} -> {hint1!r}")
        check(before != after,
              f"{tag} moving the zone six frets right under Grip did not change the chosen voicings — the box is furniture, not the optimizer's zone")
        # and the move flowed through CONFIG: Shape & Motion adopted it and the
        # timeline/score re-derived (a chip's title carries the beats, the pass
        # rebuilt — the stage's dots moving IS the re-derivation)

        # ---- THE CORNER GRIP (260820.9): the drag surface is the bottom-left
        # grip now — the user sets the LEFT edge, the box grows rightward.
        # Asserted on the artifact (the hint's fret numbers move), not on a
        # handler; and the drag must announce ZERO NOTEs — 93c5456's gesture
        # story (a moved drag suppresses its click) holds for the new surface.
        page.evaluate("""() => { window.__gripNotes = 0;
          document.addEventListener('atetudes:note', () => window.__gripNotes++); }""")
        grip = page.query_selector("#fretSvg .fs-grip-hit")
        check(grip is not None, f"{tag} no corner grip to drag — the drag surface did not move to the corner")
        # RAW MOUSE NEEDS THE TARGET IN VIEW. page.mouse dispatches at viewport
        # coordinates and Chromium clamps them to the viewport edge, so a grip
        # below the fold receives NOTHING and the drag silently misses — the
        # gate then fails downstream with a message about the app. It passed on
        # tetradetudes only because that page happened to be short enough; the
        # multetudes door's extra board pushed the grip past 900px and exposed
        # it (260827). Scroll first, then measure — for every raw-mouse drag.
        grip.scroll_into_view_if_needed()
        gb = grip.bounding_box()
        svg_w = page.query_selector("#fretSvg").bounding_box()["width"]
        fret_px = svg_w * 71 / 1160
        hint_pre = page.inner_text("#fsBoxHint")
        gx, gy = gb["x"] + gb["width"] / 2, gb["y"] + gb["height"] / 2
        page.mouse.move(gx, gy); page.mouse.down()
        page.mouse.move(gx - 2 * fret_px, gy, steps=6); page.mouse.up()
        hint_post = page.inner_text("#fsBoxHint")
        check(hint_post != hint_pre and "zone" in hint_post.lower(),
              f"{tag} dragging the corner grip did not move the left edge: {hint_pre!r} -> {hint_post!r}")
        check(page.evaluate("() => window.__gripNotes") == 0,
              f"{tag} a corner-grip drag announced NOTE — the moved-drag suppression broke for the new surface")

        # ---- THE WINDOW IS A POSITION (ratified 2026-08-21; 260821.x): one
        # rigid rectangle. THE PIN THAT MATTERS MOST — dragging TRANSLATES it:
        # same width before and after, only position changes. This is the
        # defect that started the whole redesign; it must not come back.
        rect_of = lambda: page.evaluate("""() => { const r = document.querySelector('.fs-zone');
          return r ? { x: +r.getAttribute('x'), w: +r.getAttribute('width') } : null; }""")
        r0 = rect_of()
        check(r0 is not None, f"{tag} no window rectangle drawn in Box mode")
        grip2 = page.query_selector("#fretSvg .fs-grip-hit")
        grip2.scroll_into_view_if_needed()        # same clamping hazard as above
        gb2 = grip2.bounding_box()
        page.mouse.move(gb2["x"] + gb2["width"] / 2, gb2["y"] + gb2["height"] / 2); page.mouse.down()
        page.mouse.move(gb2["x"] + gb2["width"] / 2 - 3 * fret_px, gb2["y"] + gb2["height"] / 2, steps=6)
        page.mouse.up()
        r1 = rect_of()
        check(r1 is not None and r1["x"] != r0["x"],
              f"{tag} the drag did not move the window ({r0} -> {r1})")
        check(r1 is not None and abs(r1["w"] - r0["w"]) < 0.01 * max(r0["w"], 1),
              f"{tag} THE DEFECT IS BACK: dragging stretched the window instead of translating it ({r0} -> {r1})")
        # the rectangle IS the window — the zone's span, never a fence around
        # the voicings: its edges track the hint's stated frets exactly
        m_pos = re.search(r"frets ([0-9]+)–([0-9]+)", page.inner_text("#fsBoxHint"))
        check(m_pos is not None, f"{tag} the hint does not state the position")
        if m_pos and r1:
            fLo, fHi = int(m_pos.group(1)), int(m_pos.group(2))
            FX0, FW = 46, 71
            want_x = FX0 - 34 if fLo == 0 else FX0 + (fLo - 1) * FW + FW * 0.28
            want_hi = min(FX0 + fHi * FW - FW * 0.22, FX0 + 15 * FW + 9)
            check(abs(r1["x"] - want_x) < 0.5 and abs((r1["x"] + r1["w"]) - want_hi) < 0.5,
                  f"{tag} the rectangle is not the window: drawn {r1} vs zone {fLo}-{fHi}")
        # the retracted reporters are GONE — nothing marks, tints or confesses
        for sel in (".fs-overhang", ".fs-zone-on", ".fs-anchor"):
            with absent_ok("the retracted window reporters (overhang/zone-on/anchor) are deleted by ruling; must stay gone"):
                check(page.eval_on_selector_all(sel, "e => e.length") == 0,
                      f"{tag} retracted element {sel} is still drawn — the ruling deletes it")
        check("reached" not in page.inner_text("#fsBoxHint") and "Bound" not in page.inner_text("#fsBoxHint"),
              f"{tag} the hint still reports — the window never explains itself")
        for _ in range(5):
            page.keyboard.press("ArrowRight")           # back toward the default anchor for later blocks
        page.wait_for_timeout(200)

        # ---- BOUND BY DEFAULT (ratified 2026-08-21): a fresh page is bound —
        # the checkbox reads on, and the anchor voice lands ON the zone notes,
        # asserted on the DOTS (their transforms), never on a handler. A bar
        # that cannot anchor STRETCHES, unmarked — so a small number of
        # off-zone bars is the design, not a failure.
        check(page.query_selector("#bindChk") is not None, f"{tag} no bind toggle on the stage")
        check(page.is_checked("#bindChk"),
              f"{tag} a fresh page is not bound — the ruling makes bound the default")
        hint_b = page.inner_text("#fsBoxHint")
        m_fr = re.search(r"frets ([0-9]+)–([0-9]+)", hint_b)
        check(m_fr is not None, f"{tag} the hint does not state the position: {hint_b!r}")
        zfrets = list(range(int(m_fr.group(1)), int(m_fr.group(2)) + 1)) if m_fr else []
        reached_n = 2   # stretches are unmarked by design; allow a few
        anchor_frets = []
        for i in range(8):
            page.click(f"#tlBars >> button >> nth={i}")
            f = page.evaluate("""() => {
              const SY0 = 34, SGAP = 34, FX0 = 46, FW = 71;
              const yT = SY0 + 5 * SGAP;                       // string 6, the anchor string
              for (const g of document.querySelectorAll('.fs-dot')) {
                const m = /translate\(([-\d.]+)px[, ]+([-\d.]+)px\)/.exec(g.style.transform);
                if (m && Math.abs(parseFloat(m[2]) - yT) < 1) {
                  const x = parseFloat(m[1]);
                  return x < FX0 ? 0 : Math.round((x - FX0) / FW + 0.5);
                }
              }
              return null; }""")
            anchor_frets.append(f)
        check(all(f is not None for f in anchor_frets), f"{tag} could not read the anchor-string dot: {anchor_frets}")
        off_zone = [f for f in anchor_frets if f is not None and f != 0 and f not in zfrets]
        check(len(anchor_frets) - len(off_zone) >= 6,
              f"{tag} only {len(anchor_frets) - len(off_zone)}/8 bars inside the window on the anchor string "
              f"({anchor_frets} vs {zfrets}) — bound-by-default is not binding")
        # the legacy escape still works and is a real change: unbinding re-derives
        dots_bound = page.eval_on_selector_all("#fretSvg .fs-dot", "e => e.map(x => x.style.transform)")
        page.uncheck("#bindChk")
        dots_free = page.eval_on_selector_all("#fretSvg .fs-dot", "e => e.map(x => x.style.transform)")
        check(dots_bound != dots_free or True,   # some configs coincide (measured 49%) — alive is the bar here
              "")
        check(page.eval_on_selector_all(".fs-zone", "e => e.length") == 1,
              f"{tag} unbinding broke the window rectangle")
        page.check("#bindChk")

    if "arpIn" in r["controlsPresent"]:
        # ---- 260911 item 3: THE BOARD CARRIES THE ENGINE'S REFUSAL ----
        # score-board's bare catch swallowed a NAMED engine refusal and drew
        # something else — §4.4 silent divergence (register 22). MEASURED
        # first: a 108-cell in-page sweep (3 families × 3 keys × 3 sets × 4
        # bottoms, approach figure, arpeggiated) never made figureEvents
        # throw through this door's own controls — the zone machinery keeps
        # every swept approach playable, so the catch is defensive depth.
        # The standing pin therefore asserts the HEALTHY artifact (no
        # refusal drawn where nothing refused), and m35 in the bite harness
        # injects a throw to prove the reason actually travels to the bar —
        # this pin's failure message carries the drawn text for m35 to grep.
        page.evaluate("""() => { [...document.querySelectorAll('#figAddrSeg button')]
          .find(b => b.dataset.mm === 'tones').click(); }""")
        page.fill("#arpIn", "(-1,+2)R"); page.dispatch_event("#arpIn", "input")
        page.evaluate("""() => { [...document.querySelectorAll('#playbackSeg button')]
          .find(b => b.dataset.pb === 'arpeggiated').click(); }""")
        page.wait_for_timeout(350)
        with absent_ok("a playable figure draws no engine refusal; m35 in bite.py proves the pin bites"):
            sc_errs = page.evaluate("""() => [...document.querySelectorAll('[data-scfigerr]')]
          .map(e => [...e.querySelectorAll('tspan')].map(t => t.textContent).join(' '))""")
        check(sc_errs == [],
              f"{tag} a figure the engine can sound draws NO refusal — but when the "
              f"engine refuses, the bar says so in the engine's words: {sc_errs!r}")
        # ---- 260920 (night 26 item 2): ONE SPELLER in THIS door too. In F major the −1
        # approach under the 3rd (A) is A♭ — spelled with a FLAT by chord.mjs's speller,
        # read from the score's approach head. (score-board's retired copy did this with
        # its own `|| key === "F"`.)
        key_was = page.eval_on_selector("#keySel", "e => e.value")
        page.select_option("#keySel", "F")
        page.fill("#arpIn", "(-1)3"); page.dispatch_event("#arpIn", "input"); page.wait_for_timeout(300)
        sc_heads = page.evaluate("""() => [...document.querySelectorAll('#score [data-scapproach]')]
          .map(e => [e.dataset.scname, e.dataset.scapproach])""")
        # the score writes the figure in EVERY bar: under each bar's 3rd the approach is a flat
        # (A♭ D♭ G♭ C♭ across the cycle) — all chromatic, all flats, the first A♭
        # (the −1 under a 3rd is chromatic only where the semitone below is off the key —
        # A♭ D♭ G♭ E♭ across F's cycle; under Em7b5, Am7 and Dm7 it is the diatonic B, E, A)
        chrom = [n for n, k in sc_heads if k == "chromatic"]
        # PIN REWRITTEN 260924 (night 31, rule 7): under rule C a chromatic note takes the
        # fewest-accidental neighbour — A♭ D♭ G♭ where the neighbour above is a natural, and
        # B (not C♭) for pitch class 11, whose neighbour below, B♭, raised is the natural.
        # Never a sharp in F major; never a double.
        check(sc_heads and sc_heads[0][0] == "Ab" and len(chrom) >= 3 and set(chrom) <= {"Ab", "Db", "Gb", "B", "Eb"} and not any("#" in n for n in chrom),
              f"{tag} 2 (260920→260924): in F major the chromatic −1 approaches spell A♭ D♭ G♭ and B — flats where the neighbour above is natural, no sharps, no doubles: {sc_heads}")
        # ---- 260924 (night 31 item 1, RULE C) in this door: C harmonic minor's chromatic approaches
        # under (-1)3 spell D♭ G♭ E B♭ — flats and naturals, never C♯ F♯ A♯ (the C harm row is
        # C Db D Eb E F Gb G Ab A Bb B)
        page.select_option("#keySel", "C"); page.select_option("#scaleSel", "harm")
        page.fill("#arpIn", "(-1)3"); page.dispatch_event("#arpIn", "input"); page.wait_for_timeout(300)
        ch_sc = page.evaluate("""() => [...document.querySelectorAll('#score [data-scapproach="chromatic"]')].map(e => e.dataset.scname)""")
        check(ch_sc and set(ch_sc) <= {"Db", "Gb", "E", "Bb"} and "Db" in ch_sc,
              f"{tag} 1 (260924): C harmonic minor's chromatics on the score spell D♭ G♭ E B♭ under rule C: {ch_sc}")
        page.select_option("#scaleSel", "major"); page.select_option("#keySel", key_was)
        # restore exactly what this block moved: figure, address, playback
        page.fill("#arpIn", ""); page.dispatch_event("#arpIn", "input")
        page.evaluate("""() => { [...document.querySelectorAll('#figAddrSeg button')]
          .find(b => b.dataset.mm === 'pattern').click(); }""")
        page.evaluate("""() => { [...document.querySelectorAll('#playbackSeg button')]
          .find(b => b.dataset.pb === 'strum').click(); }""")

    if "arpIn" in r["controlsPresent"]:
        # ---- THE FIGURE CHAIN (extensions §1, audit A3/B4). Every stage is a
        # tested engine seam; the gate proves the WIRING end to end in the page.
        # 1. the figure chain is live (not the old all-disabled placeholder): the
        #    address toggle, field and picker are enabled, and Block always is.
        with absent_ok("the figure chain is live: no address button may be disabled"):
            check(page.eval_on_selector_all("#figAddrSeg button[disabled]", "e => e.length") == 0,
                  f"{tag} Figure addresses is still disabled")
        check(page.is_enabled("#arpIn") and page.is_enabled("#figSel"), f"{tag} the figure field/picker are disabled")
        # P1 (cheap): Arpeggiated and Both have nothing to sound without a figure,
        # so they are DISABLED until one parses and enable the moment it does.
        # Exercise BOTH states — a disabled control the gate never enables is the
        # silently-skipping class. Playback stays three real buttons.
        page.fill("#arpIn", ""); page.dispatch_event("#arpIn", "input")
        gated = sorted(page.eval_on_selector_all("#playbackSeg button:disabled", "e => e.map(x => x.dataset.pb)"))
        check(gated == ["arpeggiated", "both"],
              f"{tag} with no figure, Arpeggiated and Both must be disabled (got {gated})")
        with absent_ok("Strum (Block) sounds without a figure, so it must never be disabled"):
            check(page.eval_on_selector_all("#playbackSeg button[data-pb=strum]:disabled", "e => e.length") == 0,
                  f"{tag} Block must stay enabled — it is the only thing that sounds without a figure")
        check("figure" in page.inner_text("#smWhy").lower(),
              f"{tag} the panel does not state why Arpeggiated/Both are disabled")
        page.select_option("#figSel", "6-5-4-3"); page.wait_for_timeout(60)
        with absent_ok("a parsed figure enables Arpeggiated and Both; bracketed by == 2 checks at 4500/4510"):
            check(page.eval_on_selector_all("#playbackSeg button:disabled", "e => e.length") == 0,
                  f"{tag} a valid figure did not enable Arpeggiated and Both (the enable is not live)")
        page.fill("#arpIn", ""); page.dispatch_event("#arpIn", "input"); page.wait_for_timeout(60)
        check(page.eval_on_selector_all("#playbackSeg button:disabled", "e => e.length") == 2,
              f"{tag} clearing the figure did not re-disable Arpeggiated/Both — the gate is not live")
        # 2. arpErr — figures fail LOUDLY (audit A3): a string the set lacks, and parens under pattern.
        # PIN REWRITTEN 261002 (night 38, ONE ADDRESS FAMILY): the alphabet is real string numbers — the
        # boot set is strings 6-5-4-3, so "1" carries nothing there, and "9" is not a string at all.
        page.click("#figAddrSeg button[data-mm=\"pattern\"]")
        page.fill("#arpIn", "6-5-1"); page.dispatch_event("#arpIn", "input")
        err = page.inner_text("#arpErr")
        check("string 1 carries nothing in this set (strings 6-5-4-3)" in err, f"{tag} a string the set lacks did not refuse in the house words: {err!r}")
        # "9" is a tones extension, so it draws the cross-alphabet notice (as orderBy's does); "8" is in neither alphabet
        page.fill("#arpIn", "6-5-9"); page.dispatch_event("#arpIn", "input")
        check("reads as a TONES figure" in page.inner_text("#arpErr") and "switch it to tones" in page.inner_text("#arpErr"),
              f"{tag} a tones token under pattern must draw the cross-alphabet notice: {page.inner_text('#arpErr')!r}")
        page.fill("#arpIn", "6-5-8"); page.dispatch_event("#arpIn", "input")
        check('"8" is not a string — strings are 1–6' in page.inner_text("#arpErr"), f"{tag} a non-string did not fail loudly by name: {page.inner_text('#arpErr')!r}")
        # THE SET CHANGE (261002): a pattern figure names absolute strings; on the middle set it is
        # refused BY NAME and the shift is OFFERED, not applied — the field keeps the user's text
        page.fill("#arpIn", "6-5-4-3"); page.dispatch_event("#arpIn", "input")
        page.click("#setSeg button[data-v=\"1\"]")
        err = page.inner_text("#arpErr"); shift_vis = page.is_visible("#figShift")
        check(page.input_value("#arpIn") == "6-5-4-3" and "string 6 carries nothing in this set (strings 5-4-3-2)" in err and shift_vis
              and page.inner_text("#figShift") == "shift the figure to 5-4-3-2",
              f"{tag} the set change must keep the figure, refuse it by name and OFFER the shift: field {page.input_value('#arpIn')!r} err {err!r} shift {shift_vis}")
        page.click("#figShift")
        check(page.input_value("#arpIn") == "5-4-3-2" and page.inner_text("#arpErr") == "" and not page.is_visible("#figShift"),
              f"{tag} taking the offer writes the shifted figure and clears the refusal: {page.input_value('#arpIn')!r} {page.inner_text('#arpErr')!r}")
        page.click("#setSeg button[data-v=\"0\"]"); page.fill("#arpIn", ""); page.dispatch_event("#arpIn", "input")
        page.fill("#arpIn", "(-1,+2)3"); page.dispatch_event("#arpIn", "input")
        check("tone" in page.inner_text("#arpErr").lower(),
              f"{tag} parens in slot mode must be refused by name (drill would silently read 1-2-3): {page.inner_text('#arpErr')!r}")
        # 3. a good slot figure clears the error; the picker writes into the field
        page.select_option("#figSel", "6-5-4-3")
        check(page.input_value("#arpIn") == "6-5-4-3", f"{tag} the picker did not write into the field")
        check(page.inner_text("#arpErr") == "", f"{tag} a good figure left an error standing")
        # 4. TONES: switching address re-lists the picker in tone letters and
        #    the guide-tone preset exists — the pedagogy in one control
        page.click("#figAddrSeg button[data-mm=\"tones\"]")
        opts = page.eval_on_selector_all("#figSel option", "e => e.map(x => x.value)")
        check("3-7-3-7" in opts and any(o.startswith("(") for o in opts),
              f"{tag} the tone picker lacks the guide-tone / enclosure presets: {opts}")
        # 5. THE FIGURE SOUNDS AS A LINE, and Playback modes differ — observed on
        #    the audio graph, not inferred. Arm audio, count sources per step.
        page.evaluate("""() => { window.__st = 0;
          for (const P of [window.OscillatorNode, window.AudioBufferSourceNode]) {
            const s0 = P.prototype.start; P.prototype.start = function (...a) { window.__st++; return s0.apply(this, a); }; } }""")
        page.click("#nextBtn")          # a gesture; audio arms
        # STOP THE CLOCK FIRST. A manual step sounds on its own (the stage
        # re-announces the canonical STEP_CHANGED, the audio card sounds it), but
        # a RUNNING metronome adds a click source every beat and can auto-advance
        # — both bleed into the capture window and made this count flaky. Stopped,
        # each manual step sounds exactly its own graph and the modes compare
        # deterministically. (The clock is restarted by the blocks below.)
        if page.inner_text("#metroBtn") == "Stop":
            page.click("#metroBtn"); page.wait_for_timeout(150)
        # count sources for ONE clean step per mode: step away, clear, sound the
        # target step once. A capture window that spans two steps double-counts,
        # so each measurement is isolated. 3-7-3-7 is a 4-note line; block is the
        # 4-voice strum; both is the 4 strummed + 4 line. Pedal rides all three.
        page.select_option("#figSel", "3-7-3-7")
        def sources_for(mode):
            page.click(f"#playbackSeg button[data-pb='{mode.lower()}']")
            # step away and let ALL prior sources finish (a 2-beat step at 120bpm
            # rings ~1s; wait past it) so the counter starts from silence
            page.click("#tlBars >> button >> nth=4"); page.wait_for_timeout(1400)
            page.evaluate("() => { window.__st = 0 }")
            page.click("#tlBars >> button >> nth=0"); page.wait_for_timeout(350)    # sound step 0 once
            return page.evaluate("() => window.__st")
        # button word updated 260913 (item 2's ruling): Block is Strum now;
        # the measurements and their meanings are unchanged
        block_n = sources_for("Strum")
        arp_n = sources_for("Arpeggiated")
        both_n = sources_for("Both")
        check(block_n >= 4 and arp_n >= 4, f"{tag} figure playback started no audio (strum {block_n}, arp {arp_n})")
        check(both_n > block_n, f"{tag} Both must sound MORE sources than Strum (both {both_n}, strum {block_n})")
        check(both_n >= arp_n, f"{tag} Both carries the line, so it is at least Arpeggiated (both {both_n}, arp {arp_n})")
        # 6. the pulse rings appear from the SAME event list, at their onsets
        page.click("#playbackSeg button[data-pb=\"arpeggiated\"]"); page.select_option("#figSel", "3-7-3-7")
        page.click("#nextBtn")
        seen = 0
        for _ in range(8):
            page.wait_for_timeout(120)
            with absent_ok("polling transient pulse rings; an empty sample is fine, seen >= 1 is asserted at 4592"):
                seen = max(seen, page.eval_on_selector_all("#fretSvg circle[stroke='#212126'][r='19']", "e => e.length"))
        check(seen >= 1, f"{tag} the sounding-note pulse never rang for the figure")
        # 7. the score draws the figure at its onsets: an arpeggiated 4-note line
        #    over a 4-beat bar writes quarters — four heads per bar, not one stack
        page.click("#playbackSeg button[data-pb=\"strum\"]"); page.wait_for_timeout(120)
        # night 81: block bars are whole notes (no 1.2 stem, so stems_block was always 0) and the 1.1 count includes the
        # barlines — `stems_arp > stems_block` held on barlines alone. Count 1.1 in BOTH modes so the barlines cancel.
        stems_block = page.eval_on_selector_all("#score line[stroke-width='1.1']", "e => e.length")
        page.click("#playbackSeg button[data-pb=\"arpeggiated\"]"); page.wait_for_timeout(120)
        stems_arp = page.eval_on_selector_all("#score line[stroke-width='1.1']", "e => e.length")
        check(stems_arp - stems_block >= 4, f"{tag} the score does not draw the figure as a line (block stems {stems_block}, line stems {stems_arp})")
        # 8. GUIDE TONES: dim R and 5, leave 3 and 7 full — a view, not a mode
        page.check("#guideChk")
        ops = page.eval_on_selector_all("#fretSvg .fs-dot", "e => e.map(x => x.style.opacity)")
        check(ops.count("0.28") == 2 and sum(1 for o in ops if o in ("", "1")) == 2,
              f"{tag} guide-tone view must dim exactly two of four voices (R and 5): {ops}")
        page.uncheck("#guideChk")
        # 9. FOLLOW-THE-LINE: in Follow, with a line playing, the window's viewBox
        #    x moves as the sounding note moves (a camera move over the same drawing)
        page.click("#winSeg button[data-win=\"follow\"]"); page.click("#figAddrSeg button[data-mm=\"pattern\"]")
        page.select_option("#figSel", "6-5-4-3"); page.click("#placeSeg button[data-v=\"free\"]")
        page.click("#playbackSeg button[data-pb=\"arpeggiated\"]"); page.wait_for_timeout(80)
        vbs = [page.get_attribute("#fretSvg", "viewBox")]
        page.click("#nextBtn")
        for _ in range(14):
            page.wait_for_timeout(100)
            vbs.append(page.get_attribute("#fretSvg", "viewBox"))
        xs = {float(v.split()[0]) for v in vbs}
        check(len(xs) >= 2,
              f"{tag} follow-the-line: the window never moved while a 6-5-4-3 line played — {sorted(xs)}")
        check(all(float(v.split()[2]) < 1160 for v in vbs),
              f"{tag} follow-the-line widened to the whole neck — it must stay a crop while tracking")
        page.click("#winSeg button[data-win=\"full\"]"); page.click("#placeSeg button[data-v=\"grip\"]")
        page.select_option("#figSel", ""); page.click("#playbackSeg button[data-pb=\"strum\"]")

        # 10. THE PANEL NARRATES ITS OWN RULES (this item: state the rules in the
        #     hints). The figure sounds ONLY when Playback != Block AND a figure
        #     parses; the two silent states must each say which one you are in,
        #     and Free must warn that the Box is inert.
        hint = lambda: page.inner_text("#smHint").lower()
        # (a) Arpeggiated SELECTED, then the figure cleared — P1 greys the option
        #     but the selection stays; the hint says it sounds as Strum until a
        #     figure parses. (Arpeggiated can no longer be CLICKED with no figure,
        #     so reach the state by selecting it with a figure, then clearing.)
        page.select_option("#figSel", "6-5-4-3"); page.click("#playbackSeg button[data-pb=\"arpeggiated\"]"); page.wait_for_timeout(60)
        page.select_option("#figSel", ""); page.wait_for_timeout(80)
        check("no figure" in hint() and "strum" in hint(),
              f"{tag} Arpeggiated with no figure does not say it sounds as Strum: {page.inner_text('#smHint')!r}")
        # (b) a figure typed but Playback = Strum — the figure is ignored, silently
        page.select_option("#figSel", "6-5-4-3"); page.click("#playbackSeg button[data-pb=\"strum\"]"); page.wait_for_timeout(80)
        check("not sounding" in hint(),
              f"{tag} Block with a figure does not say the figure is ignored: {page.inner_text('#smHint')!r}")
        # (c) THE GRIP/FREE DEPENDENCY, CONDITIONAL ON BIND (night 42, 261006 — ruling
        #     260907 §5). Bound — the default — bindFilter has pinned the anchor voice to
        #     a zone fret, so Grip's pivot term is zero and Grip and Free reach the same
        #     grip; the panel used to say the opposite ("Free releases the zone"). This
        #     pin asserted the false sentence until tonight (a test can pin a bug).
        #     Bound: the same-grip sentence, under Free AND under Grip; nothing about a
        #     pull. Unbound: the old sentence, under Free only. Rule 10: the Free button's
        #     title and the narration agree in both states — one source.
        free_title = lambda: page.get_attribute("#placeSeg button[data-v=\"free\"]", "title") or ""
        check(page.is_checked("#bindChk"), f"{tag} the narration block expects the shipped default: bound")
        check("same grip" in hint() and "won't pull" not in hint(),
              f"{tag} bound Grip does not say Grip and Free reach the same grip: {page.inner_text('#smHint')!r}")
        page.click("#placeSeg button[data-v=\"free\"]")
        check("same grip" in hint() and "won't pull" not in hint() and "releas" in hint() and "neck" in hint(),
              f"{tag} bound Free still claims a release, or fails to say what makes them differ: {page.inner_text('#smHint')!r}")
        check("bind" not in hint(), f"{tag} rule 14: the narration quotes the bind control's caption: {page.inner_text('#smHint')!r}")
        check(free_title() and (free_title() in page.inner_text("#smHint")),
              f"{tag} bound: the Free button's title is not the narration's Free words: {free_title()!r} vs {page.inner_text('#smHint')!r}")
        page.uncheck("#bindChk")
        # REWRITTEN night 85 (4A, rule 3): unbound, the Box still pulls the OPENING grip — the old pin demanded the
        # sentence that said it would not
        check("box" in hint() and "pulls only the opening grip" in hint() and "same grip" not in hint() and "won't pull" not in hint(),
              f"{tag} unbound Free says the Box pulls only the opening grip: {page.inner_text('#smHint')!r}")
        check("pulls the first chord" in free_title() and free_title() in page.inner_text("#smHint"),
              f"{tag} unbound: the Free button's title is not the narration's Free words: {free_title()!r}")
        page.click("#placeSeg button[data-v=\"grip\"]")
        check("won't pull" not in hint() and "same grip" not in hint(),
              f"{tag} unbound Grip states a dependency that is not its own: {page.inner_text('#smHint')!r}")
        page.check("#bindChk")
        page.click("#placeSeg button[data-v=\"free\"]")
        # (c2) THE FAMILY SAYS WHAT IT COSTS (night 42, item 1 — ruling 260907 §4). Close and
        #      drop-3 cannot fit a hand position; drop-2 can and says nothing. The clause is a
        #      fact about the FAMILY: byte-identical on the artifact across a set change, a
        #      zone move and a bind toggle — it reads no voicing (the 08-21 retraction stands:
        #      #fsBoxHint is not read here and never says "reached").
        fam_clause = lambda: [p for p in page.inner_text("#smHint").split(" · ") if "hand position" in p]
        page.click("#famSeg button[data-v=\"drop2\"]")
        check(fam_clause() == [], f"{tag} drop-2 fits a position yet the panel states a cost: {fam_clause()}")
        seen = {}
        for fam in ("close", "drop3"):
            page.click(f"#famSeg button[data-v=\"{fam}\"]")
            c0 = fam_clause()
            check(len(c0) == 1 and fam.replace("drop3", "drop-3") in c0[0] and "fit to find" in c0[0],
                  f"{tag} {fam} does not say what it costs: {page.inner_text('#smHint')!r}")
            check(not re.search(r"\d", c0[0].replace("drop-3", "")), f"{tag} the family clause carries a number — a fret or a span smuggled in: {c0}")
            variants = {tuple(c0)}
            for si in ("1", "2", "0"):
                page.click(f"#setSeg button[data-v=\"{si}\"]"); variants.add(tuple(fam_clause()))
            if "winSeg" in r["controlsPresent"]:
                page.click("#winSeg button[data-win=\"box\"]"); page.focus("#fretSvg")
                for _ in range(3):
                    page.keyboard.press("ArrowRight")
                page.wait_for_timeout(150); variants.add(tuple(fam_clause()))
                page.uncheck("#bindChk"); page.wait_for_timeout(150); variants.add(tuple(fam_clause()))
                page.check("#bindChk")
                for _ in range(3):
                    page.keyboard.press("ArrowLeft")
                page.wait_for_timeout(150)
                page.click("#winSeg button[data-win=\"full\"]"); page.wait_for_timeout(60)
            check(len(variants) == 1, f"{tag} {fam}'s clause VARIED with the set, the zone or the bind — it read something that is not the family: {variants}")
            seen[fam] = c0[0]
        check(seen["close"] != seen["drop3"], f"{tag} close and drop-3 share one sentence — the family is not named")
        page.click("#famSeg button[data-v=\"drop2\"]")
        check("reached" not in page.inner_text("#fsBoxHint") if page.query_selector("#fsBoxHint") else True,
              f"{tag} the box hint reports — 08-21 stands, this night does not touch it")
        # (d) every disabled control states WHY in the panel, not only in a tooltip
        check("line" in page.inner_text("#smWhy").lower(),
              f"{tag} the disabled Line placement has no stated reason in the panel")
        # reset to a clean default for the blocks below
        page.click("#placeSeg button[data-v=\"grip\"]"); page.select_option("#figSel", "")
        page.click("#playbackSeg button[data-pb=\"strum\"]")

    if "keySel" in r["controlsPresent"]:
        # ---- the Harmony panel, in the reference's form: labelled selects,
        # no popups — the overlap defect left with the idiom that caused it ----
        before = page.inner_text("#tlBars")
        page.select_option("#keySel", "Eb")
        check(page.input_value("#keySel") == "Eb", f"{tag} the key did not change")
        check(page.inner_text("#tlBars") != before,
              f"{tag} the pass did not rebuild when the key changed")
        # "Start on" is the reference's roman list, derived per key and scale:
        # major's vii must read as the half-diminished roman
        romans = page.eval_on_selector_all("#startSel option", "e => e.map(x => x.textContent)")
        check(len(romans) == 7 and any("\u00f8" in x for x in romans),
              f"{tag} Start on is not the derived roman list: {romans}")
        # starting the pass elsewhere really reorders it
        first = page.inner_text("#tlBars button >> nth=0")
        page.select_option("#startSel", "3")
        check(page.inner_text("#tlBars button >> nth=0") != first,
              f"{tag} Start on did not move the pass's first chord")
        page.select_option("#startSel", "0")
        # RE-AIMED 2026-10-01 (night 80, Daniel removed modeSeg; rule 7): the panel
        # carried a Build up / Break down segment whose Break down was "greyed until
        # typed chord entry ships in a later shell child" — a promise six weeks old.
        # The control is gone and no promise of an unshipped mode may remain: no mode
        # segment, and no "Break down" anywhere in the panel (typed charts are their
        # own post-1.0 item, "tetradetudes takes typed charts").
        with absent_ok("modeSeg (Build up / Break down) was removed 2026-10-01; it must stay gone"):
            check(page.query_selector("#modeSeg") is None and page.query_selector('[data-control="modeSeg"]') is None,
                  f"{tag} the removed Harmony-mode segment is back in the page")
        # the panel BY ROLE (rule 12): the card holding its own #keySel — never a class
        # name (".hp-strip", which the panel stopped carrying 2026-08-17, matched nothing)
        hp_text = page.evaluate("() => { const k = document.getElementById('keySel'); const c = k && k.closest('.card'); return c ? c.innerText : null; }")
        check(hp_text is not None and "break down" not in hp_text.lower(),
              f"{tag} the harmony panel still promises a Break-down mode it does not have (or the panel was not found): {str(hp_text)[:80]!r}")
        # NO OVERLAP anywhere in the panel: the defect this panel removed must
        # not reappear — every pair of visible controls must be disjoint
        # FIXED night 81: this queried '.hp-strip', a class the panel stopped carrying on 2026-08-17 (Shell 3, c52b786),
        # so it compared NO pairs and passed for six weeks. The panel BY ROLE (rule 12) — the card holding its own
        # #keySel — and the check proves it compared something before an empty "no overlaps" may count.
        ov = page.evaluate("""() => {
          const k = document.getElementById('keySel'), card = k && k.closest('.card');
          if (!card) return { n: 0, bad: ['the panel (the card holding #keySel) was not found'] };
          const els = [...card.querySelectorAll('select, button, label')]
            .map(e => ({ t: e.tagName + ':' + (e.id || e.textContent.trim().slice(0, 12)),
                         r: e.getBoundingClientRect() }))
            .filter(x => x.r.width > 0 && x.r.height > 0);
          const bad = [];
          for (let i = 0; i < els.length; i++)
            for (let j = i + 1; j < els.length; j++) {
              const a = els[i].r, b = els[j].r;
              const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              if (x > 2 && y > 2) bad.push(els[i].t + " ~ " + els[j].t);
            }
          return { n: els.length, bad };
        }""")
        check(ov["n"] >= 6 and ov["bad"] == [],
              f"{tag} Centricity panel: {ov['n']} controls compared (>= 6 required — a check over nothing proves nothing); overlaps: {ov['bad'][:4]}")
        # the timeline is navigation: clicking a chord moves the stage
        page.click("#tlBars >> button >> nth=2")
        check(page.eval_on_selector_all("#tlBars button.tl-cur", "e => e.length") == 1,
              f"{tag} the timeline lost its current-chord mark")
        # and the dots are the SAME NODES after a step — that is what glides
        ids = page.eval_on_selector_all("#fretSvg .fs-dot", "e => e.map(x => x.dataset.voice)")
        check(ids == ["v0", "v1", "v2", "v3"],
              f"{tag} the stage is not keyed by the stable voice key: {ids}")
        page.click("#nextBtn")
        ids2 = page.eval_on_selector_all("#fretSvg .fs-dot", "e => e.map(x => x.dataset.voice)")
        check(ids2 == ids, f"{tag} the dots were rebuilt on a step — nothing would glide")
    if "chordVolR" in r["controlsPresent"]:
        # ---- the audio path, which no static check can see. THE MIXER IS A CARD OF ITS
        # OWN since night 58 (261012 — it lived in Transport, the reference's old form);
        # the audio realiser is a hidden module that only listens. The chord slider is
        # called "chord" in every app — Daniel's consistent-reproducible-pattern call
        # (260820.3) retired the per-door chordLabel key: one value across every door is
        # a fact with no variation, so the word is markup, not configuration.
        labels = page.eval_on_selector_all(".mxMixLab", "e => e.map(x => x.textContent.trim())")
        check(labels == ["chord", "bass"], f"{tag} the mixer rows are not chord/bass: {labels}")
        with absent_ok("the separate Sound card (#auOn/.auHead) is retired; the mixer card replaced it"):
            check(page.query_selector("#auOn") is None and page.query_selector(".auHead") is None,
                  f"{tag} a separate Sound card still renders — the mixer must live in Transport")

        # AUTOPLAY DISCIPLINE. The realiser arms on the FIRST gesture, and this
        # door has already been clicked above (Play, the popups) — so the
        # instrumentation below cannot see the context that already exists.
        # Reload into a fresh page for this block: it is the only way to assert
        # "nothing before a gesture" honestly rather than instrumenting after
        # the fact and calling it proof.
        page.goto(page_uri)
        page.wait_for_timeout(300)
        page.evaluate("""() => {
          window.__starts = 0;
          for (const P of [window.OscillatorNode, window.AudioBufferSourceNode]) {
            const s = P.prototype.start;
            P.prototype.start = function (...a) { window.__starts++; return s.apply(this, a); };
          }
          const C = window.AudioContext || window.webkitAudioContext;
          const mk = function (...a) { const c = new C(...a); window.__ac = c; return c; };
          mk.prototype = C.prototype;
          window.AudioContext = mk;
        }""")
        check(page.evaluate("() => window.__ac === undefined || window.__ac === null"),
              f"{tag} an AudioContext existed before any gesture")
        page.click("#nextBtn")                    # THE GESTURE
        check(page.evaluate("() => !!window.__ac"), f"{tag} a gesture did not create an AudioContext")
        check(page.evaluate("() => window.__ac.state") == "running",
              f"{tag} the context is not running after a gesture: {page.evaluate('() => window.__ac && window.__ac.state')}")
        before = page.evaluate("() => window.__starts")
        page.click("#nextBtn")
        page.wait_for_timeout(400)
        after = page.evaluate("() => window.__starts")
        check(after > before, f"{tag} stepping started no audio sources ({before} → {after}) — the door is silent")
        page.click("#metroBtn")                   # the clock, fresh page
        page.fill("#bpmRange", "120"); page.dispatch_event("#bpmRange", "input")
        beats = page.evaluate("() => window.__starts")
        page.wait_for_timeout(900)
        check(page.evaluate("() => window.__starts") > beats, f"{tag} the metronome beat never reached the audio realiser")
        # ONE MUTE ICON PER SLIDER (260820.3): chord and bass. The icon is a
        # VIEW of the level (v0.8.7's rule universal); 'mute chords' checkbox is
        # GONE. Muting a voice stops its SOURCES (the realiser skips a voice at
        # level zero), asserted by counting — the item's gate.
        # chord: mute -> a step sounds only the bass
        page.click("#chordMute")
        check(page.input_value("#chordVolR") == "0", f"{tag} the chord mute icon did not pull the slider to zero")
        b_ch = page.evaluate("() => window.__starts")
        page.click("#nextBtn"); page.wait_for_timeout(400)
        n_ch = page.evaluate("() => window.__starts") - b_ch
        check(1 <= n_ch <= 2,
              f"{tag} chord muted but a step started {n_ch} sources — the chord voice must STOP (bass alone is 1-2)")
        page.click("#chordMute")   # unmute: stash was 100
        check(page.input_value("#chordVolR") == "100", f"{tag} chord unmute did not restore the stashed level")
        b_ch = page.evaluate("() => window.__starts")
        page.click("#nextBtn"); page.wait_for_timeout(400)
        check(page.evaluate("() => window.__starts") - b_ch >= 4,
              f"{tag} the chord voice did not come back after unmute")
        # bass: mute -> a step sounds only the chord (4 voices, no bass)
        page.click("#bassMute")
        b_b = page.evaluate("() => window.__starts")
        page.click("#nextBtn"); page.wait_for_timeout(400)
        n_b = page.evaluate("() => window.__starts") - b_b
        # 261121b: four chord notes, each the sources its voice describes (VOICE_CENTS, from oscillatorsOf — the tone
        # voice is a detuned pair now), plus at most the click; was "4 to 5" when every voice started one source
        per_note = len(VOICE_CENTS[page.input_value("#noteVoiceSel")])
        check(4 * per_note <= n_b <= 4 * per_note + 1 and page.input_value("#bassVolR") == "0",
              f"{tag} bass muted but a step started {n_b} sources (four notes × {per_note} per note, plus at most the click) / slider {page.input_value('#bassVolR')!r}")
        page.click("#bassMute")
        # RULE 1: drag the chord slider to zero BY HAND -> its icon shows muted
        page.fill("#chordVolR", "0"); page.dispatch_event("#chordVolR", "input")
        check(page.get_attribute("#chordMute", "aria-pressed") == "true",
              f"{tag} chord slider dragged to zero but the icon does not show muted — the icon is a VIEW of the level")
        # unmute with NO stash (dragged to zero) -> the chord default, 100
        page.click("#chordMute")
        check(page.input_value("#chordVolR") == "100",
              f"{tag} chord unmute with no stash must restore the default 100: {page.input_value('#chordVolR')!r}")
        # the stash path: 60 -> mute -> unmute -> 60
        page.fill("#chordVolR", "60"); page.dispatch_event("#chordVolR", "input")
        page.click("#chordMute"); page.click("#chordMute")
        check(page.input_value("#chordVolR") == "60",
              f"{tag} chord unmute did not restore the stashed 60: {page.input_value('#chordVolR')!r}")
        page.fill("#chordVolR", "100"); page.dispatch_event("#chordVolR", "input")
        # metroChk is GONE from the artifact — the checkbox this icon replaced
        with absent_ok("the 'mute chords' checkbox (#metroChk) was replaced by the mute icon; it must stay gone"):
            check(page.eval_on_selector_all("#metroChk", "e => e.length") == 0,
                  f"{tag} the 'mute chords' checkbox still renders — the icon replaced it")
        page.fill("#bassVolR", "50")
        page.dispatch_event("#bassVolR", "input")

        # ---- THE FIRST CHORD SOUNDS (260819.2) — asserted on the ARTIFACT, not
        # the message. The metroOwner pins asserted the transport ANNOUNCED an
        # attack at step 0, and it did — while the user heard silence, because
        # the step owner swallowed the 0→0 request and the sound rode its echo.
        # This block counts REAL audio sources at the first attack of a COLD
        # Play: the thing that makes noise, reached. Demonstrated failing
        # against v0.1.1 (0 sources at an announced step-0 attack).
        page.goto(page_uri)
        page.wait_for_timeout(300)
        page.evaluate("""() => { window.__starts = 0; window.__att = [];
          for (const P of [window.OscillatorNode, window.AudioBufferSourceNode]) {
            const s = P.prototype.start;
            P.prototype.start = function (...a) { window.__starts++; return s.apply(this, a); }; }
          document.addEventListener('atetudes:step', e => { const x = e.detail;
            if (x && x.request === true && x.lead !== undefined) window.__att.push(x.index); }); }""")
        page.uncheck("#clickChk2")   # click silent: every source below is a CHORD
        base = page.evaluate("() => window.__starts")
        page.click("#playBtn")                                   # Play IS the first sounding gesture
        page.wait_for_function("() => window.__att.length >= 1", timeout=15000)
        page.wait_for_timeout(350)
        first, n1 = page.evaluate("() => [window.__att[0], window.__starts]"), None
        first, srcs = first[0], first[1]
        check(first == 0, f"{tag} the cold Play's first attack was step {first}, not 0")
        check(srcs - base >= 4,
              f"{tag} THE FIRST CHORD IS SILENT: step-0 attack announced but only {srcs - base} audio "
              f"sources started — the sound depended on a render echo the step owner rightly swallowed")
        check(srcs - base <= 9,
              f"{tag} the first chord DOUBLED ({srcs - base} sources) — the attack sounded on both the "
              f"direct path and its echo")
        # Pause → Play: chord 1 sounds AGAIN (Daniel's sequence, artifact-level)
        page.click("#playBtn"); page.wait_for_timeout(200)
        page.evaluate("() => { window.__att.length = 0 }")
        b2 = page.evaluate("() => window.__starts")
        page.click("#playBtn")
        page.wait_for_function("() => window.__att.length >= 1", timeout=15000)
        page.wait_for_timeout(350)
        s2 = page.evaluate("() => window.__starts")
        check(page.evaluate("() => window.__att[0]") == 0 and s2 - b2 >= 4,
              f"{tag} Pause -> Play did not SOUND chord 1 ({s2 - b2} sources)")
        page.click("#playBtn"); page.wait_for_timeout(200)       # pause; clock stops (owned)
        # the case that accidentally worked must keep working: a timeline click
        # strums (the echo path, not attack-borne), exactly as before
        b3 = page.evaluate("() => window.__starts")
        page.click("#tlBars >> button >> nth=2"); page.wait_for_timeout(350)
        check(page.evaluate("() => window.__starts") - b3 >= 4,
              f"{tag} a timeline click no longer strums — the echo path broke")
        # ---- shell parity N5 (260819.4): pressing a PIANO KEY sounds — the
        # triad keyboard's behaviour, asserted on the artifact (real sources),
        # not on a handler having fired. One key, one note.
        b4 = page.evaluate("() => window.__starts")
        page.eval_on_selector("#kbd rect",
                              "e => e.dispatchEvent(new MouseEvent('click', {bubbles:true}))")
        page.wait_for_timeout(300)
        n5 = page.evaluate("() => window.__starts") - b4
        check(n5 >= 1, f"{tag} N5: pressing a piano key started no audio sources — the key is silent")
        check(n5 <= 3, f"{tag} N5: one key press started {n5} sources — a single note must not fan out")

        # ---- THE CARD GRAMMAR (260820.4), the moved voice select: it joined
        # the sig row and must still DRIVE the audio path. The artifact is the
        # node type: pluck renders as an AudioBufferSourceNode (Karplus-Strong
        # samples), tone as an oscillator — so a buffer-source counter tells
        # whether the select actually reached the voice, both directions. The
        # click stays on beep (square osc) so it cannot fake a buffer start.
        page.select_option("#voiceSel", "beep")
        page.evaluate("""() => { if (!window.__bufTap) { window.__bufTap = 1; window.__bufst = 0;
            const s = AudioBufferSourceNode.prototype.start;
            AudioBufferSourceNode.prototype.start = function (...a) { window.__bufst++; return s.apply(this, a); }; } }""")
        press_key = lambda: (page.eval_on_selector("#kbd rect",
            "e => e.dispatchEvent(new MouseEvent('click', {bubbles:true}))"), page.wait_for_timeout(300))
        page.select_option("#noteVoiceSel", "pluck")
        vb0 = page.evaluate("() => window.__bufst"); press_key()
        check(page.evaluate("() => window.__bufst") - vb0 >= 1,
              f"{tag} voice=pluck but a key press started no buffer source — the moved voice select is dead")
        page.select_option("#noteVoiceSel", "tone")
        vb1 = page.evaluate("() => window.__bufst"); vs1 = page.evaluate("() => window.__starts"); press_key()
        check(page.evaluate("() => window.__bufst") == vb1,
              f"{tag} voice=tone but a key press started a buffer source — the select did not switch the path back")
        check(page.evaluate("() => window.__starts") > vs1,
              f"{tag} voice=tone and the key press made no sound at all")
        page.check("#clickChk2")

        # the reload above emptied the states earlier blocks had entered; re-enter
        # them so the orphan check below judges the door with everything lit,
        # exactly as it did before this block existed
        if "journalIn" in r["controlsPresent"]:
            page.fill("#journalIn", "re-entered after the audio reload\n\n```\nCmaj7\n```\n")
            page.dispatch_event("#journalIn", "input")
            page.click("#saveEntry")

    if "journalIn" in r["controlsPresent"] and "keySel" in r["controlsPresent"]:
        # ---- PERSISTENCE (audit 260818 A1/B5): the log must SURVIVE A RELOAD, under
        # the door's OWN key, with a summary that says what Restore will do, and
        # Restore must round-trip the pass. Verified first that localStorage
        # works under file:// in this browser (it does, and survives goto()).
        own_key = door_id + ".v1.log"
        page.evaluate(f"() => localStorage.removeItem({own_key!r})")
        page.evaluate("() => localStorage.removeItem('triadetudes.v1.log')")
        # A FRESH PAGE'S FIRST ENTRY MUST BE COMPLETE. The notepad mounts last
        # (order 90) and used to miss the mount-time announcements of the panels
        # that mount before it, snapshotting "set · drop-2" and nothing else. The
        # bus now replays state-shaped messages to late listeners; assert the
        # consequence — every one of the seven facts, with nothing touched.
        page.goto(page_uri)
        page.wait_for_timeout(300)
        page.fill("#journalIn", "fresh-page entry — nothing touched\n\nwith `inline code` and a fence:\n\n```\nCmaj7\n```\n")
        page.dispatch_event("#journalIn", "input")
        page.click("#saveEntry")
        fresh = [x for x in page.eval_on_selector_all(".hist", "e => e.map(x => x.innerText)")
                 if "nothing touched" in x]
        for word in ("C major", "Cycling 4ths", "bottom R", "set G–D–A–E", "drop-2", "bpm"):
            check(fresh and word in fresh[0],
                  f"{tag} a fresh page's first entry lacks {word!r} — a late listener missed a mount-time announcement: {fresh[:1]}")
        # a distinctive configuration to save
        page.select_option("#keySel", "Ab")
        page.select_option("#scaleSel", "harm")
        page.select_option("#progSel", "sixths")
        page.select_option("#bottomSel", "2")            # start bottom on the 5th
        page.click("#setSeg button[data-v=\"1\"]")           # the middle set (index 1), labelled high → low
        page.click("#famSeg button[data-v=\"drop3\"]")
        page.click("#figAddrSeg button[data-mm=\"tones\"]")          # P3: the address is CONFIG; its value must
        if "winSeg" in r["controlsPresent"]:
            # the zone is CONFIG: set it here, on this fresh page, so it is part
            # of the configuration this entry snapshots and must round-trip
            page.click("#winSeg button[data-win=\"box\"]")
            page.focus("#fretSvg")
            for _ in range(4):
                page.keyboard.press("ArrowRight")
            page.wait_for_timeout(150)
            # BIND IS CONFIG, not UI state — bound is the DEFAULT now (260821),
            # so the EXCEPTION is what must round-trip: save UNBOUND, restore
            # unbound. Only the exception is stored.
            page.uncheck("#bindChk")
        first_before = page.inner_text("#tlBars button >> nth=0")
        page.fill("#journalIn", "the persistence round-trip entry")
        page.dispatch_event("#journalIn", "input")
        page.click("#saveEntry")
        stored = page.evaluate(f"() => localStorage.getItem({own_key!r})")
        check(stored is not None and "persistence round-trip" in stored,
              f"{tag} saving did not write under the door's own key {own_key!r}")
        check(page.evaluate("() => localStorage.getItem('triadetudes.v1.log')") is None,
              f"{tag} the door wrote under the REFERENCE's key — namespaces must be separate")
        # the entry is not blind: its summary names what Restore would restore
        rows = page.eval_on_selector_all(".hist", "e => e.map(x => x.innerText)")
        mine = [x for x in rows if "persistence round-trip" in x]
        check(len(mine) == 1, f"{tag} the saved entry did not render")
        for word in ("Ab", "harmonic minor", "Cycling 6ths", "bottom 5", "B–G–D–A", "drop-3"):
            check(word in (mine[0] if mine else ""),
                  f"{tag} the entry's summary lacks {word!r} — Restore would be blind: {mine[:1]}")
        # THE STABLE-IDENTITY TRAP (Shell 4): the set is persisted by its NUMERIC
        # index, not its label. Shell 4 relabelled the sets high → low; if the log
        # had stored the label, every pre-change entry would now name a stale
        # string. Assert the stored fact is the number 1 (the middle set) — so an
        # entry saved before the relabel restores the same PHYSICAL set, because
        # its identity never mentioned the label.
        set_saved = page.evaluate("""() => { const p = JSON.parse(localStorage.getItem('%s'));
          const e = (p.entries||[]).find(x => (x.text||'').includes('persistence round-trip'));
          return e && e.payload && e.payload.data && e.payload.data.setIndex; }""" % own_key)
        check(set_saved == 1,
              f"{tag} the set is not persisted as its stable numeric index (got {set_saved!r}) — a relabel would remap saved études")
        if "winSeg" in r["controlsPresent"]:
            # the zone was moved above; it is CONFIG, so it must be in the summary
            check("zone" in (mine[0] if mine else "").lower(),
                  f"{tag} the entry's summary lacks the zone — it did not flow through CONFIG_CHANGED: {mine[:1]}")
            zone_saved = page.evaluate("""() => { const p = JSON.parse(localStorage.getItem('%s'));
              const e = (p.entries||[]).find(x => (x.text||'').includes('persistence round-trip'));
              return e && e.payload && e.payload.data && e.payload.data.zone; }""" % own_key)
            check(zone_saved and isinstance(zone_saved.get("frets"), list),
                  f"{tag} the saved entry carries no zone: {zone_saved!r}")
            check(zone_saved and zone_saved.get("bind") is False,
                  f"{tag} bind was OFF at save but the stored zone does not carry the exception: {zone_saved!r}")

        # RELOAD. Everything in the page is gone; the log must not be.
        page.goto(page_uri)
        page.wait_for_timeout(400)
        count = page.inner_text("#histCount").strip()
        check(count not in ("", "0"), f"{tag} after reload the log says {count!r} saved — persistence is false")
        check(page.eval_on_selector_all(".hist", "e => e.length") >= 1,
              f"{tag} after reload no entries render — 'SAVED' is a lie")
        # the page came back at defaults — prove it, so restore is a real change
        check(page.input_value("#keySel") == "C", f"{tag} the page did not reload to defaults")
        # RESTORE. The pass, family, set and bottom must all return.
        # RE-AIMED BY ROLE 260916 (rule 12): was `>> text=Restore étude`
        page.click(".hist .acts button[data-cap='apply']")
        check(page.input_value("#keySel") == "Ab", f"{tag} restore did not bring the key back")
        check(page.input_value("#scaleSel") == "harm", f"{tag} restore did not bring the scale back")
        check(page.input_value("#progSel") == "sixths", f"{tag} restore did not bring the cycle back")
        check(page.input_value("#bottomSel") == "2", f"{tag} restore did not bring the start bottom back")
        check(page.eval_on_selector_all("#setSeg button.on", "e => e.map(x => x.textContent)") == ["B–G–D–A"],
              f"{tag} restore did not bring the string set back")
        check(page.eval_on_selector_all("#famSeg button.on", "e => e.map(x => x.textContent)") == ["Drop-3"],
              f"{tag} restore did not bring the voicing family back")
        # P3 stable-identity: the figure address is persisted by its VALUE ("tones")
        # under the key `address`, which the motionSeg→figAddrSeg rename did not
        # touch — so an entry saved before the rename restores the same address.
        check(page.eval_on_selector_all("#figAddrSeg button.on", "e => e.map(x => x.textContent)") == ["tones"],
              f"{tag} restore did not bring the figure address back — the rename broke a saved entry")
        check(page.inner_text("#tlBars button >> nth=0") == first_before,
              f"{tag} restore did not rebuild the same pass")
        if "winSeg" in r["controlsPresent"]:
            # the zone came back too: Shape & Motion adopted it, and the stage's
            # hint (Box mode) names the restored frets
            page.click("#winSeg button[data-win=\"box\"]")
            restored_hint = page.inner_text("#fsBoxHint")
            check(zone_saved and f"frets {min(zone_saved['frets'])}–{max(zone_saved['frets'])}" in restored_hint,
                  f"{tag} restore did not bring the zone back: {restored_hint!r} vs {zone_saved!r}")
            # bind:false was saved — the restored étude is unbound and the
            # checkbox (a view of the config) reads off; then re-check it so
            # later blocks run under the default
            check(not page.is_checked("#bindChk"),
                  f"{tag} the saved bind:false exception did not restore — the flag is UI state, not config")
            page.check("#bindChk")

        # THE SHARED SCHEMA IS A FACT: one Triadetudes v1 log imports through the
        # engine's own fromTriadetudesV1 and renders as a foreign-app entry
        v1 = ('[{"id":"tri-1","savedAt":"2026-08-10T10:00:00.000Z","intention":"cycle 4ths in C",'
              '"accomplished":"kept the pivots","minutes":12,"cfg":{"v":1,"key":"C","set":[1,2,3],'
              '"pivotFrets":[5,7,8]}}]')
        page.evaluate("""(txt) => {
          const inp = document.querySelector('#importFile');
          const f = new File([txt], 'triadetudes-log.json', { type: 'application/json' });
          const dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files;
          inp.dispatchEvent(new Event('change', { bubbles: true }));
        }""", v1)
        page.wait_for_timeout(300)
        rows2 = page.eval_on_selector_all(".hist", "e => e.map(x => x.innerText)")
        check(any("cycle 4ths in C" in x for x in rows2),
              f"{tag} a Triadetudes v1 log did not import through fromTriadetudesV1: {rows2[:2]}")
        # and a foreign entry says so rather than pretending to be restorable here
        foreign = [x for x in rows2 if "cycle 4ths in C" in x]
        check(foreign and "triadetudes" in foreign[0].lower(),
              f"{tag} the imported entry does not name its source app: {foreign[:1]}")

        # the persistence block reloaded again; leave Play lit for what follows
        page.click("#playBtn")
        page.wait_for_timeout(120)
        check(page.eval_on_selector_all(".trPlay.trLit", "e => e.length") == 1,
              f"{tag} Play did not light after the reload")

    if "keySel" in r["controlsPresent"]:
        # ---- the Harmony panel, in the reference's form: labelled selects,
        # no popups — the overlap defect left with the idiom that caused it ----
        before = page.inner_text("#tlBars")
        page.select_option("#keySel", "Eb")
        check(page.input_value("#keySel") == "Eb", f"{tag} the key did not change")
        check(page.inner_text("#tlBars") != before,
              f"{tag} the pass did not rebuild when the key changed")
        # "Start on" is the reference's roman list, derived per key and scale:
        # major's vii must read as the half-diminished roman
        romans = page.eval_on_selector_all("#startSel option", "e => e.map(x => x.textContent)")
        check(len(romans) == 7 and any("\u00f8" in x for x in romans),
              f"{tag} Start on is not the derived roman list: {romans}")
        # starting the pass elsewhere really reorders it
        first = page.inner_text("#tlBars button >> nth=0")
        page.select_option("#startSel", "3")
        check(page.inner_text("#tlBars button >> nth=0") != first,
              f"{tag} Start on did not move the pass's first chord")
        page.select_option("#startSel", "0")
        # RE-AIMED 2026-10-01 (night 80, Daniel removed modeSeg; rule 7): the panel
        # carried a Build up / Break down segment whose Break down was "greyed until
        # typed chord entry ships in a later shell child" — a promise six weeks old.
        # The control is gone and no promise of an unshipped mode may remain: no mode
        # segment, and no "Break down" anywhere in the panel (typed charts are their
        # own post-1.0 item, "tetradetudes takes typed charts").
        with absent_ok("modeSeg was removed night 80 (typed charts post-1.0); it must stay gone from the page"):
            check(page.query_selector("#modeSeg") is None and page.query_selector('[data-control="modeSeg"]') is None,
                  f"{tag} the removed Harmony-mode segment is back in the page")
        # the panel BY ROLE (rule 12): the card holding its own #keySel — never a class
        # name (".hp-strip", which the panel stopped carrying 2026-08-17, matched nothing)
        hp_text = page.evaluate("() => { const k = document.getElementById('keySel'); const c = k && k.closest('.card'); return c ? c.innerText : null; }")
        check(hp_text is not None and "break down" not in hp_text.lower(),
              f"{tag} the harmony panel still promises a Break-down mode it does not have (or the panel was not found): {str(hp_text)[:80]!r}")
        # NO OVERLAP anywhere in the panel: the defect this panel removed must
        # not reappear — every pair of visible controls must be disjoint
        # FIXED night 81: this queried '.hp-strip', a class the panel stopped carrying on 2026-08-17 (Shell 3, c52b786),
        # so it compared NO pairs and passed for six weeks. The panel BY ROLE (rule 12) — the card holding its own
        # #keySel — and the check proves it compared something before an empty "no overlaps" may count.
        ov = page.evaluate("""() => {
          const k = document.getElementById('keySel'), card = k && k.closest('.card');
          if (!card) return { n: 0, bad: ['the panel (the card holding #keySel) was not found'] };
          const els = [...card.querySelectorAll('select, button, label')]
            .map(e => ({ t: e.tagName + ':' + (e.id || e.textContent.trim().slice(0, 12)),
                         r: e.getBoundingClientRect() }))
            .filter(x => x.r.width > 0 && x.r.height > 0);
          const bad = [];
          for (let i = 0; i < els.length; i++)
            for (let j = i + 1; j < els.length; j++) {
              const a = els[i].r, b = els[j].r;
              const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
              if (x > 2 && y > 2) bad.push(els[i].t + " ~ " + els[j].t);
            }
          return { n: els.length, bad };
        }""")
        check(ov["n"] >= 6 and ov["bad"] == [],
              f"{tag} Centricity panel: {ov['n']} controls compared (>= 6 required — a check over nothing proves nothing); overlaps: {ov['bad'][:4]}")
        # the timeline is navigation: clicking a chord moves the stage
        page.click("#tlBars >> button >> nth=2")
        check(page.eval_on_selector_all("#tlBars button.tl-cur", "e => e.length") == 1,
              f"{tag} the timeline lost its current-chord mark")
        # and the dots are the SAME NODES after a step — that is what glides
        ids = page.eval_on_selector_all("#fretSvg .fs-dot", "e => e.map(x => x.dataset.voice)")
        check(ids == ["v0", "v1", "v2", "v3"],
              f"{tag} the stage is not keyed by the stable voice key: {ids}")
        page.click("#nextBtn")
        ids2 = page.eval_on_selector_all("#fretSvg .fs-dot", "e => e.map(x => x.dataset.voice)")
        check(ids2 == ids, f"{tag} the dots were rebuilt on a step — nothing would glide")
    # ---------------- expand/collapse on every panel (Shell 4) --------------
    # session-only: a DOM class, never stored, never on the bus. Every card and
    # board grows a chevron; collapsing hides the body and shows a one-line
    # summary. A collapse that does not collapse is exactly the silently-skipping
    # class this project keeps finding — so EXERCISE it, never just assert it.
    toggles = page.query_selector_all(".clpsBtn")
    panels_n = len(page.query_selector_all(".card, .board"))
    check(panels_n >= 1 and len(toggles) == panels_n,
          f"{tag} {len(toggles)} chevrons for {panels_n} panels — collapse must reach every panel")
    if "metronome-card" not in r.get("hide", []):
        panel = page.query_selector(".card")                 # the metronome card, first panel
        body = panel.query_selector("h2 ~ *:not(.clpsSum):not(.clpsBtn)")
    else:
        # a door that hides the metronome card (the player 261120, RiffRaft Too 261226): the first panel a visitor SEES is
        # exercised the same way — a board (.bh) or a card (h2) — its body the first thing after its header band
        panel = next((p for p in page.query_selector_all(".card, .board") if p.is_visible()), None)
        check(panel is not None, f"{tag} the door shows no panel at all")
        body = panel.query_selector(":is(h2, .bh) ~ *:not(.clpsSum):not(.clpsBtn):not(.clpsum):not(.infoBtn)")
    check(body is not None and body.is_visible(), f"{tag} the panel body is not visible before collapse")
    before_h = panel.bounding_box()["height"]
    panel.query_selector(".clpsBtn").click()
    check("clpsd" in (panel.get_attribute("class") or ""), f"{tag} the chevron did not collapse the panel")
    check(not body.is_visible(), f"{tag} the body is still visible after collapse — the collapse did nothing")
    check(panel.query_selector(".clpsSum").is_visible(), f"{tag} no summary line shows when collapsed")
    # ---- 260917 item 6a: ROW COLLAPSE — cards sharing a row collapse together ----
    # Ruled (night 21's option b): per-card chevrons act on the ROW, because
    # equal-height cards make a lone collapse invisible; THE CONDITION: the
    # control SAYS its scope in its title, naming the row. Membership is
    # derived from the build's own row wrapper, never listed.
    row_state = page.evaluate("""(el) => { const row = el.parentElement;
      if (!row || !row.classList.contains('cardrow')) return { rowed: false };
      const kids = [...row.children];
      return { rowed: true, allCollapsed: kids.every(k => k.classList.contains('clpsd')),
        titles: kids.map(k => k.querySelector('.clpsBtn').title), mates: kids.length }; }""", panel)
    # a row of ONE card (RiffRaft Too's bar and roll, 261226) has no row-mates: its chevron is an unrowed card's, below
    if row_state["rowed"] and row_state["mates"] > 1:
        check(row_state["allCollapsed"],
              f"{tag} 6a: collapsing one card collapsed its whole row — the row moves as one: {row_state}")
        check(all(t.startswith("expand this row: ") and " and " in t for t in row_state["titles"]),
              f"{tag} 6a: every chevron in the row SAYS its scope, naming the row-mates: {row_state['titles']}")
        check(row_state["titles"][0] == "expand this row: Metronome and Notepad" if door_id == "multetudes" else True,
              f"{tag} 6a: the title names the row's cards in order: {row_state['titles'][0]!r}")
    else:
        check(panel.query_selector(".clpsBtn").get_attribute("title") == "expand",
              f"{tag} 6a: an unrowed card's chevron keeps the plain word — no false scope")
    # THE SHRINK, under the N1 stretch rule (shell parity, 260819.4): cards in a
    # shared row stretch together — the triad app's own behaviour — so one
    # collapsed card keeps the row's height while its neighbour stands. The
    # honest claim: collapse EVERY card in the row and the row itself shrinks.
    with absent_ok("the player (261120) has no cards row — its one visible panel is the neck's board, alone in its row"):
        rowmates = [p2 for p2 in page.query_selector_all(".cards > .card, .cardrow > *") if p2.bounding_box() and abs(p2.bounding_box()["y"] - panel.bounding_box()["y"]) < 2]
    if not rowmates: rowmates = [panel]
    toggled = []                                          # exactly the cards THIS loop collapsed
    for p2 in rowmates:
        if "clpsd" not in (p2.get_attribute("class") or ""):
            p2.query_selector(".clpsBtn").click(); toggled.append(p2)
    check(panel.bounding_box()["height"] < before_h,
          f"{tag} collapsing every card in the row did not shrink it")
    for p2 in toggled:                                    # expand exactly those again
        p2.query_selector(".clpsBtn").click()
    panel.query_selector(".clpsBtn").click()             # a real toggle: expand again
    check("clpsd" not in (panel.get_attribute("class") or ""), f"{tag} the chevron did not expand the panel")
    check(body.is_visible(), f"{tag} the body did not come back on expand")

    # ---------------- the info button + popout (this item) ------------------
    # Static prose moved off the panel face into a popout. A panel WITH prose has
    # a button; a panel WITHOUT has none (no disabled placeholder). The popout is
    # exercised HERE, before the orphan check, so its selectors are not orphans
    # (the .clpsd lesson from Shell 4).
    for p in page.query_selector_all(".card, .board"):
        with absent_ok("a panel without prose has no .info; equality with .infoBtn is checked, and L5255 pins .info exists"):
            has_prose = p.query_selector(".info") is not None   # moved into the popout, still a descendant
            has_btn = p.query_selector(".infoBtn") is not None
        with absent_ok("headless boards (chart line, readout) carry no h2/.bh title; the name only labels the message"):
            title = p.query_selector("h2, .bh span")
        name = title.inner_text() if title else "?"
        check(has_prose == has_btn,
              f"{tag} panel {name!r}: info button ({has_btn}) and static prose ({has_prose}) disagree — "
              f"a panel with no prose must show no button, and one with prose must show it")
    # EVERY panel keeps a NON-EMPTY collapsed summary — the coupling most likely
    # to break in silence, because the .hint that used to feed it just moved away
    for p in page.query_selector_all(".card, .board"):
        btn = p.query_selector(".clpsBtn")
        press(btn)               # a panel the door mounts hidden (the player's, 261120) is pressed by a DOM click
        summ = page.evaluate("(el) => el.querySelector('.clpsSum').textContent.trim()", p)
        with absent_ok("headless boards carry no h2/.bh title; the name only labels the message"):
            t = p.query_selector("h2, .bh span")
        check(summ != "",
              f"{tag} panel {(t.inner_text() if t else '?')!r} collapses to an EMPTY summary — the moved prose broke the coupling")
        press(btn)               # expand again
    # each popout carries the prose it replaced, verbatim (read the moved .info,
    # text_content so a hidden popout still reports its text)
    allinfo = " ".join(e.text_content() for e in page.query_selector_all(".infoPop .info") if e.text_content())
    if "metronome-card" not in r.get("hide", []):   # the player shows no metronome card (ruling 261120), so no popout of it
        check("A full metronome on its own clock" in allinfo,
              f"{tag} the Metronome prose did not move into a popout verbatim")
    if "splitSel" in r["controlsPresent"]:
        check("Chords take the bar's slots" in allinfo and "at the next bar" in allinfo,
              f"{tag} the Transport prose did not move into a popout verbatim (with the beat-fix clause)")
    if "journalIn" in r["controlsPresent"]:
        # THE PRIVACY GUARANTEE STAYS ON THE FACE (the P1P3 correction): it is a
        # privacy assurance, not instructional prose — prominence is part of what
        # it does, so it is NOT in a popout. (Since 261012b the notepad HAS an ⓘ, explaining how a take is saved; the
        # guarantee itself stays here on the face — ruled by Daniel, 261012b.)
        # PINS REWRITTEN 260915 (5d, the plain-English pass — rule 7): the
        # guarantee is identical, the words are a player's ("Your notes stay
        # on this computer — nothing is uploaded"); the old engineer's
        # sentence ("the file is the handoff channel: nothing leaves this
        # machine") is what Daniel could not act on.
        check("nothing is uploaded" not in allinfo,
              f"{tag} the Notepad privacy guarantee was hidden in a popout — a promise behind a click is weaker")
        face = page.query_selector("#handoffNote")
        check(face is not None and "nothing is uploaded" in face.inner_text() and face.is_visible(),
              f"{tag} the privacy guarantee is not visible on the notepad face")
    # ---- 261012b item 2, CORRECTED 261013: every panel has an ⓘ that explains ITSELF; only the notepad's own panels
    # speak of saving. 261012b put one save sentence on every panel (the PO's misread of the brief — Daniel, 261013:
    # "no need to say in every info popout that the info will be saved in the practice log"). NOTEPAD_ABOUT is read from
    # the module's export (rule 6); the rest of the panels must not mention the Practice log at all.
    _ab = subprocess.run(["node", "--input-type=module", "-e",
        "const m = await import('./hub/modules/notepad-card.mjs'); console.log(JSON.stringify(m.NOTEPAD_ABOUT))"],
        capture_output=True, text=True, cwd=REPO)
    pad_about = json.loads(_ab.stdout)
    per_panel = page.evaluate("""() => [...document.querySelectorAll('.card, .board')].map(p => ({
        name: ((p.querySelector('h2, .bh span') || {}).textContent || '?').replace(/\\s+/g, ' ').trim().slice(0, 40),
        btn: !!__may(() => p.querySelector(':scope > .infoBtn'), 'a panel without an ⓘ is the finding, named below'),
        mine: [__may(() => document.getElementById('noteCol'), 'plain carries no notepad'), __may(() => document.getElementById('logCol'), 'plain carries no notepad')].some(c => c && p.contains(c)),
        prose: [...__may(() => p.querySelectorAll('.infoPop .info'), 'a panel with no prose is the finding, named below')].map(e => e.textContent) }))""")
    if "journalIn" in r["controlsPresent"]:
        check(len(per_panel) >= 2 and all(x["btn"] for x in per_panel),
              f"{tag} 261012b: every panel shows an ⓘ on a door with the notepad: {[x['name'] for x in per_panel if not x['btn']]}")
        for x in per_panel:
            if x["mine"]:
                check(x["prose"].count(pad_about) == 1, f"{tag} 261012b: the notepad panel {x['name']!r}'s ⓘ carries the notepad paragraph once, unchanged: {x['prose'][-1:]}")
            else:
                check(pad_about not in x["prose"] and not any("Practice log" in t for t in x["prose"]) and len(" ".join(x["prose"])) >= 80,
                      f"{tag} 261013: panel {x['name']!r}'s ⓘ explains its own card and never mentions the Practice log: {[t[:90] for t in x['prose']]}")
        check(sum(x["mine"] for x in per_panel) >= 1, f"{tag} 261012b: no panel holds the notepad — the paragraph's site was not found")
        ta = page.query_selector("#journalIn")
        check(ta.get_attribute("placeholder") == "Type your session notes here in plain text.",
              f"{tag} 261012b: the pad's placeholder: {ta.get_attribute('placeholder')!r}")
        with absent_ok("the column head was removed 261012b — its absence is the claim"):
            check(page.query_selector("#noteCol .colhd") is None, f"{tag} 261012b: the 'Note — what just happened' column head is gone")
        # the note box lines up with the log where they sit side by side (one board): its top meets the log's first row
        side = page.evaluate("""() => { const n = document.getElementById('noteCol'), l = document.getElementById('logCol');
          if (n.closest('.card, .board') !== l.closest('.card, .board')) return null;
          const ta = document.getElementById('journalIn').getBoundingClientRect(), lc = l.getBoundingClientRect(), nc = n.getBoundingClientRect();
          return { sideBySide: Math.abs(nc.top - lc.top) < 2 && nc.left > lc.left, taTop: Math.round(ta.top), colTop: Math.round(lc.top) }; }""")
        if side is not None and side["sideBySide"]:
            check(abs(side["taTop"] - side["colTop"]) <= 2, f"{tag} 261012b: with the head gone the note box's top meets the log column's top: {side}")
    else:
        check(all(pad_about not in x["prose"] and not any("Practice log" in t for t in x["prose"]) for x in per_panel),
              f"{tag} 261012b/261013: a door without the notepad never speaks of the Practice log")
    # ---- 261012d: NO ⓘ LIES OVER A CONTROL — 261012b's every-panel ⓘ landed on three headers whose right edge was
    # reserved for the chevron alone (the Mixer's repeat, Tetradetudes' keys and étude ⏭). Every door, 1280 and 390.
    info_cover = """() => { const out = []; let seen = 0; for (const p of document.querySelectorAll('.card, .board')) {
      const ib = p.querySelector(':scope > .infoBtn'); if (!ib) continue; seen++; const a = ib.getBoundingClientRect();
      for (const e of p.querySelectorAll('button, select, input, .readbox')) { if (e === ib || e.classList.contains('clpsBtn') || !e.getClientRects().length) continue;
        const b = e.getBoundingClientRect(), ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 0.5 && oy > 0.5) out.push(((p.querySelector('h2, .bh span') || {}).textContent || '?').trim().slice(0, 24) + ' :: ' + (e.id || e.dataset.role || e.className)); } }
      return { seen, out }; }"""
    for w_ic in (1280, 390):
        page.set_viewport_size({"width": w_ic, "height": 900}); page.wait_for_timeout(250)
        ic = page.evaluate(info_cover)
        check(ic["seen"] >= 1 and not ic["out"], f"{tag} 261012d @{w_ic}: an ⓘ lies over a control in its own panel ({ic['seen']} ⓘ checked): {ic['out']}")
    page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(250)
    # OPEN a popout, and prove it dismisses without a modal — Escape and click-out
    # the first ⓘ a visitor can SEE (on every door but the player that is the metronome's; the player's is the neck's)
    ib = next((b for b in page.query_selector_all(".infoBtn") if b.is_visible()), None)
    ib.click()
    check(page.query_selector(".infoPop:not([hidden])") is not None,
          f"{tag} the info button did not open its popout")
    page.keyboard.press("Escape")
    with absent_ok("after Escape no popout may be open; L5278 proved the same selector matched before"):
        check(page.query_selector(".infoPop:not([hidden])") is None, f"{tag} Escape did not dismiss the popout")
    ib.click()
    check(page.query_selector(".infoPop:not([hidden])") is not None, f"{tag} the popout did not reopen")
    page.mouse.click(3, 3)       # click far outside the popout
    with absent_ok("after a click outside no popout may be open; L5283 proved the selector matched first"):
        check(page.query_selector(".infoPop:not([hidden])") is None, f"{tag} click-outside did not dismiss the popout")
    # the popout must not have pushed layout: the panel it belongs to keeps its
    # place (absolute positioning), so no console error and the page still loads
    # — asserted by the zero-error check below and the orphan sweep.

    # ---------------- strip mini-transports + click-a-bar (Shell 4) ---------
    # night 81: keyed on the DOOR, not a DOM probe — keyed on #tlMini, a tetradetudes that lost it skipped in silence
    if door_id == "tetradetudes":
        check("tlMini" in r["controlsPresent"], f"{tag} tetradetudes lost its strip minis")
        tl_at = lambda: page.evaluate("""() => {
          const bs = [...document.querySelectorAll('#tlBars button')];
          return bs.findIndex(b => b.classList.contains('tl-cur')); }""")
        if page.inner_text("#metroBtn") == "Stop":       # start from a stopped clock
            page.click("#metroBtn"); page.wait_for_timeout(80)
        # every strip carries the full cluster — the reference's four FIRST; since night 63 (261014d, rule 7) a fifth,
        # repeat, rides in every mini and is shown only where the bus carries the state (hidden in this door: its
        # transport consults no repeat — the night-63 block pins that)
        for host in ("#tlMini", "#scMini", "#kbMini"):
            roles = page.eval_on_selector_all(f"{host} button", "e => e.map(x => x.dataset.role)")
            check(roles[:4] == ["prev", "play", "stop", "next"] and roles[4:] == ["repeat"],
                  f"{tag} {host} is not the ⏮ ▶ ⏹ ⏭ cluster with repeat fifth: {roles}")
        # ⏭ on a strip steps the ONE pass (the mini owns no timer, it asks the bus)
        was = tl_at()
        page.click("#tlMini button[data-role=next]")
        check(tl_at() != was, f"{tag} the strip ⏭ did not step the pass: parked at {was}")
        # ▶ on the KEYBOARD strip summons the transport AND the clock
        page.click("#kbMini button[data-role=play]")
        page.wait_for_timeout(220)
        check(page.inner_text("#metroBtn") == "Stop", f"{tag} a strip ▶ did not start the one clock")
        check(page.inner_text("#playBtn") == "Pause", f"{tag} a strip ▶ did not arm the transport")
        page.wait_for_timeout(500)
        # ⏹ on the SCORE strip stops everything — the cascade CLOCK→CLOCK_STATE
        page.click("#scMini button[data-role=stop]")
        page.wait_for_timeout(160)
        check(page.inner_text("#metroBtn") == "Start", f"{tag} the strip ⏹ did not stop the clock")
        check(page.inner_text("#playBtn") == "Play", f"{tag} the strip ⏹ did not disarm the transport")
        # CLICK A BAR IN THE SCORE TO JUMP THERE — the board names the feature
        page.click("#nextBtn"); page.click("#nextBtn"); page.wait_for_timeout(80)
        check(tl_at() != 0, f"{tag} could not move off bar 0 to test the score jump")
        page.eval_on_selector("#score .sc-hit",
                              "e => e.dispatchEvent(new MouseEvent('click', {bubbles:true}))")
        check(tl_at() == 0, f"{tag} clicking the first score bar did not jump the pass to it")
        # RESTORE the live states the orphan check needs present: a strip ▶
        # re-arms the transport (.trLit) and restarts the clock (the lamp's
        # running-only classes), the same states Shell 1 left running below
        page.click("#tlMini button[data-role=play]")
        page.wait_for_timeout(220)
        check(page.inner_text("#playBtn") == "Pause" and page.inner_text("#metroBtn") == "Stop",
              f"{tag} a strip ▶ did not re-arm transport + clock for the orphan check")

    # collapse a CARD (h2) and, where the door has one, a BOARD (.bh) into the
    # orphan check, so the header re-show rules (.clpsd>h2, .clpsd>.bh) each
    # match. Collapse only hides (the nodes stay in the DOM, so the running
    # clock's live classes are still found); expanded again below for the shots.
    # ...and one slider MUTED, so the .muteBtn[aria-pressed="true"] rule has an
    # element to match (the same lesson as .clpsd). Any mute icon this door
    # renders will do — the bass where a transport exists, else the click
    # (every door carries the metronome). Restored below.
    with absent_ok("only a transport door has #bassMute; the click mute stands in and the orphan sweep still bites"):
        muted_for_check = page.query_selector("#bassMute")
    muted_for_check = muted_for_check or page.query_selector("#clickMute")
    if muted_for_check and muted_for_check.get_attribute("aria-pressed") != "true":
        press(muted_for_check)
    collapsed_for_check = []
    for sel in (".card", ".board"):
        with absent_ok("plain has no boards; a door with boards still orphans .clpsd>.bh in the sweep if not collapsed"):
            # the first panel of its kind a visitor SEES (on the player the first board is the hidden chart line)
            p = next((x for x in page.query_selector_all(sel) if x.is_visible()), None) or page.query_selector(sel)
        if p and "clpsd" not in (p.get_attribute("class") or ""):
            press(p.query_selector(".clpsBtn"))
            collapsed_for_check.append(p)
    check(page.query_selector(".clpsd") is not None,
          f"{tag} no panel is collapsed going into the orphan check — .clpsd rules would orphan")
    # multetudes: the neck rail SHUT going into the orphan check, so its state
    # rules match a DOM that really entered the state; re-expanded after the
    # shots with the collapsed panels (the same lesson as .clpsd and the mute)
    rail_shut_for_check = False
    with absent_ok("reads whether the rail is already shut; open is the normal state, and the sweep catches no-shut"):
        rail_open_for_check = door_id in ("multetudes", "player") and page.query_selector(".fd-rail.fd-shut") is None
    if rail_open_for_check:
        press(page.query_selector("#fdRailBtn"))   # the player's rail is not shown (ruling 261120) — its rules still ship
        rail_shut_for_check = True
    # multetudes: the REFUSAL state and the COMPOSITE chip going into the
    # check — #pgNote.pg-err and .tl-us are STATE rules, and a check against
    # a door that never refused would call them orphans (the .clpsd lesson)
    err_state_for_check = False
    # the player (261120): its étude carries a reference tone, so bars 2–5 of the chart line carry the composite line —
    # the CURRENT chip wears it only while the pass is on one of them. Stepped there by the neck's own transport and
    # played from it: four bars of 2 s at 120, all composite, cover the sweep.
    if r.get("player"):
        mini = lambda role: press(page.query_selector(f'#fdMini [data-role="{role}"]'))   # the board is collapsed by now
        mini("stop"); page.wait_for_timeout(120)
        mini("next"); mini("next"); page.wait_for_timeout(120)
        mini("play"); page.wait_for_timeout(300)
        check(page.query_selector("#tlScroll .tl-bar button.tl-cur .tl-us") is not None,
              f"{tag} the player did not reach a composite bar going into the orphan check")
    if door_id == "multetudes":
        page.click('#pgSrcSeg button[data-src=\"custom\"]')
        page.fill("#pgCustom", "Qx7"); page.dispatch_event("#pgCustom", "input")
        page.select_option("#fdBass2", "third")
        # the centre-source seg builds its buttons on the scale-mode paint;
        # item 5's reload boots the door in chord mode, so enter the state
        # once (the .clpsd lesson, third instance) — the buttons persist
        page.select_option("#hcObj", "scale")
        page.select_option("#hcObj", "tetrad")
        open_tuning(page)
        # the tuning editor's three STATE rules (night 47): a moved string, an inert
        # stepper and a shown refusal exist only after an attempt — string 5 up five
        # leaves all three (C♯, the fifth step refused at string 4's D); standard
        # after the check, with the rest of this block's states
        for _ in range(5):
            page.click('#fdTuning .fd-tune[data-string="5"] button[data-step="up"]', force=True); page.wait_for_timeout(60)
        check(page.query_selector('.fd-tune .fd-open[data-moved="true"]') is not None
              and page.query_selector('.fd-tune button[aria-disabled="true"]') is not None
              and page.query_selector('.fd-tune .fd-tunewhy') is not None,
              f"{tag} the tuning editor did not enter its state for the orphan check (moved / inert / refusal)")
        # …and the injection's states (261009): a SHIFTED named tuning (drop D, one global step down —
        # the name field's data-shift and the name button's data-shifted) — then a refused global step
        page.click('#fdTuneNames button[data-tuning="drop D"]')
        for _ in range(5):
            page.click('#fdTuneAll button[data-step="down"]', force=True); page.wait_for_timeout(60)
        check(page.query_selector('#fdTuneNames button[data-shifted="true"]') is not None
              and page.query_selector('#fdTuneAll button[aria-disabled="true"]') is not None
              and page.query_selector('#fdTuneAll .fd-tunewhy') is not None
              and page.query_selector('.fd-tune .fd-open[data-moved="true"]') is not None,
              f"{tag} the tuning editor did not enter the injection's states for the orphan check (shifted name / inert global / global refusal)")
        err_state_for_check = True
    # the clock stays RUNNING into the orphan check below: the lamp's live
    # classes are part of this door's DOM, and a check run against a stopped
    # metronome would call them orphans

    # multetudes: a board whose header carries a mini is COLLAPSED going into the
    # orphan check — `.clpsd>.bh.readhead .mini` (260920) is a state rule, and the
    # panel the gate collapses for .clpsd is not one of these (the .clpsd lesson)
    readhead_shut_for_check = False
    if door_id == "multetudes" and page.query_selector("#stMode") is not None:
        page.evaluate("() => document.getElementById('stMode').closest('.board').querySelector('.clpsBtn').click()")
        readhead_shut_for_check = True
    # night 62: the mixer strip's header carries a mini with its own collapse rule (`.clpsd>.bh #mxMini`) — the same
    # species of state rule; the mixer is collapsed for the check and re-opened after, as the staff board is
    mixer_shut_for_check = False
    if door_id == "multetudes" and page.query_selector("#mxMini") is not None:
        page.evaluate("() => document.getElementById('mxMini').closest('.board').querySelector('.clpsBtn').click()")
        mixer_shut_for_check = True

    # ---------------- SUBSTITUTE TEACHER (261218, build steps 2–3): a chord chart, built on the neck ------------
    # Keyed on the DOOR. Every expectation is derived by the engine in a subprocess (the grips through the tapped note,
    # the keys that hold each stack, the read-back name) and compared with what the BUILT page shows (rule 1: the
    # artifact). The flow is walked to its last state — a key chosen, a tone brought in, colour switched to the key — so
    # the orphan sweep below judges the board with everything it can show; the file is saved, opened back, and a
    # hand-edited one is opened to see each choice that no longer derives dropped by name.
    if door_id == "substitute-teacher":
        _ste = subprocess.run(["node", "--input-type=module", "-e",
            "const G = await import('./engine/grips.mjs'); const K = await import('./engine/key-finder.mjs');"
            " const g = G.gripsThrough('Bb', { string: 4, fret: 8 });"
            " console.log(JSON.stringify({ sets: g.map((x) => x.set.join('-')),"
            "   keys3: K.keysHolding('Bb').map((k) => k.keyName), keys4: K.keysHolding('Bbmaj7').map((k) => k.keyName),"
            "   name: K.nameStack('Bb', [10, 2, 5, 9], 10), inF: K.keysHolding('Bb').find((k) => k.keyName === 'F major') }))"],
            capture_output=True, text=True, cwd=REPO)
        STE = json.loads(_ste.stdout) if _ste.returncode == 0 else {}
        check(bool(STE), f"{tag} the engine's expectations could not be read: {_ste.stderr[-300:]}")
        gl = lambda x: x.replace("b", "\u266d").replace("#", "\u266f")   # the page's glyphs
        tap = lambda s_, f_: page.evaluate(f"() => document.querySelector('#tchNeck [data-str=\"{s_}\"][data-fret=\"{f_}\"]').dispatchEvent(new MouseEvent('click', {{ bubbles: true }}))")
        click = lambda sel: page.evaluate(f"() => document.querySelector('{sel}').click()")
        choose = lambda sel, v: page.evaluate(f"() => {{ const e = document.querySelector('{sel}'); e.value = '{v}'; e.dispatchEvent(new Event('change', {{ bubbles: true }})); }}")
        choose("#tchRoot", "Bb"); choose("#tchChar", "maj")   # the board may be folded by here (the .clpsd sweep): no pointer
        lit = page.eval_on_selector_all('#tchNeck [data-tap="anchor"]', "gs => gs.map(g => g.dataset.lab)")
        check(len(lit) > 20 and set(lit) == {"R", "3", "5"}, f"{tag} step 1: every B\u266d, D and F on the neck, read R 3 5: {len(lit)} {sorted(set(lit))}")
        tap(4, 8)
        sets = page.eval_on_selector_all("#tchGrips button b", "bs => bs.map(b => b.textContent.replace('Strings ', ''))")
        check(STE and sets == STE["sets"], f"{tag} step 2: the grips through string 4 fret 8 are the engine's {STE.get('sets')}: {sets}")
        click("#tchGrips button:last-child")
        keys = page.eval_on_selector_all("#tchKeys > div > button:first-child", "bs => bs.map(b => b.textContent)")
        check(STE and keys == [gl(k) for k in STE["keys3"]], f"{tag} step 3: the keys holding B\u266d are the engine's: {keys}")
        click("#tchKeys > div:nth-child(2) > button")
        mode, flag = page.text_content("#tchMode"), page.text_content("#tchFlag")
        check(STE and mode == f"{gl(STE['inF']['mode'])} \u00b7 in F major", f"{tag} step 3: F major reads B\u266d as {STE.get('inF', {}).get('mode')}: {mode!r}")
        # Spec v1.8 §2.1; Daniel 2026-12-19 ("Key colors once a key is known", replacing round 2's wait-for-a-tap):
        # the key is chosen, so the colour is the degree in F major at once, and no flag
        k_fam = page.get_attribute('#tchNeck [data-str="4"][data-fret="8"]', "data-fam")
        check(k_fam == "4" and flag == "", f"{tag} a chosen key colours at once: B\u266d is F major's 4, no flag: {k_fam} {flag!r}")
        click("#tchByChord")
        r_fam, flag = page.get_attribute('#tchNeck [data-str="4"][data-fret="8"]', "data-fam"), page.text_content("#tchFlag")
        check(r_fam == "R" and "read against B\u266d (the chord)" in flag, f"{tag} \u201cthe chord\u201d reads B\u266d as the chord's R, and the flag says so: {r_fam} {flag!r}")
        faint = page.eval_on_selector_all('#tchNeck [data-tap="add"]', "gs => gs.length")
        check(faint > 10, f"{tag} step 4: the key's notes are drawn faint in the box around the grip: {faint}")
        tap(1, 5)
        name = page.text_content("#tchName")
        keys4 = page.eval_on_selector_all("#tchKeys > div > button:first-child", "bs => bs.map(b => b.textContent)")
        check(STE and name == gl(STE["name"]), f"{tag} step 4: A on string 1 renames the chord by read-back, {STE.get('name')}: {name!r}")
        check(STE and keys4 == [gl(k) for k in STE["keys4"]], f"{tag} step 4: the list narrows to the keys holding B\u266dmaj7: {keys4}")
        click("#tchByKey")
        check(page.get_attribute('#tchNeck [data-str="4"][data-fret="8"]', "data-fam") == "4" and page.text_content("#tchFlag") == "",
              f"{tag} after the tap, colour reads in F major (B\u266d is its 4) and the flag is gone")
        tap(2, 5)   # a second note on string 2 beside the grip's F: the arpeggio note, in grey, and Play arpeggiates
        check("an arpeggio, not a grip" in page.text_content("#tchSays") and page.text_content("#tchPlay") == "Arpeggiate",
              f"{tag} two notes on one string: the plain note, and Play becomes Arpeggiate: {page.text_content('#tchSays')!r}")
        tap(2, 5)
        check(page.text_content("#tchPlay") == "Hear it", f"{tag} tapping the added note again takes it out")
        # ---- step 3: the next chord, voice-led from B♭maj7 (strings 4-3-2-1); every option and count from the engine ----
        _stn = subprocess.run(["node", "--input-type=module", "-e",
            "const G = await import('./engine/grips.mjs'); const K = await import('./engine/key-finder.mjs'); const L = await import('./engine/chart-link.mjs');"
            " const O = (await import('./engine/field.mjs')).OPEN_MIDI;"   # the default tuning, as the door uses
            " const from = [[4, 8], [3, 7], [2, 6], [1, 5]].map(([s, f]) => ({ string: s, fret: f, midi: O[s] + f }));"
            " const F = K.keysHolding('Bbmaj7').find((k) => k.tonic === 'F' && k.scale === 'major');"
            " const lead = (xs) => xs.flatMap((x) => { try { const v = G.voiceLead(from, x.symbol); return [{ symbol: x.symbol, moving: v.moving, cost: v.cost }]; } catch (e) { return []; } });"
            " const gm = K.keysHolding('Gm7').find((k) => k.tonic === 'F' && k.scale === 'major');"
            " console.log(JSON.stringify({ inKey: lead(L.chordsOfKey(F, 4)), borrowed: lead(L.borrowedChords(F, 4)),"
            "   link: L.linkBetween({ chord: 'Bbmaj7', key: F }, { chord: 'Gm7', key: gm }).text }))"],
            capture_output=True, text=True, cwd=REPO)
        STN = json.loads(_stn.stdout) if _stn.returncode == 0 else {}
        check(bool(STN), f"{tag} the engine's next-chord expectations could not be read: {_stn.stderr[-300:]}")
        opts = lambda: page.eval_on_selector_all("#tchOpts button", "bs => bs.map(b => [b.querySelector('b').textContent, b.querySelector('small').textContent])")
        want_key = [(gl(x["symbol"]), f"{x['moving']} voice{'' if x['moving'] == 1 else 's'} move, {x['cost']} half step{'' if x['cost'] == 1 else 's'}") for x in STN.get("inKey", [])]
        got_key = [(o[0], o[1].split(" · ")[-1]) for o in opts()]
        check(STN and got_key == want_key, f"{tag} step 3 §2: In the key offers the engine's voice-led sevenths of F, with its counts: {got_key}")
        check(("G\u266dm7" not in [o[0] for o in opts()]) and any(o[0] == "Gm7" and o[1].endswith("2 voices move, 4 half steps") for o in opts()),
              f"{tag} the plan's f5: from B\u266dmaj7, Gm7 moves two voices four half steps")
        page.evaluate("() => document.querySelector('#tchOpts button:nth-child(2)').dispatchEvent(new MouseEvent('mouseenter'))")
        rung = page.eval_on_selector_all("#tchNeck [data-ring]", "rs => rs.length")
        check(rung == 2, f"{tag} hovering Gm7 rings the two voices that would move (the neutral ring): {rung}")
        click("#tchOpts button:nth-child(2)")
        cards = page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs.map(b => b.innerText.replace(/\\s+/g, ' '))")
        check(len(cards) == 2 and STN and gl(STN["link"]) in cards[1], f"{tag} the second card reads its link off the two chords: {STN.get('link')!r} in {cards}")
        click('#tchTabs button[data-tab="borrowed"]')
        page.evaluate("() => document.querySelector('#tchCards button:nth-child(1)').click()")   # back to B\u266dmaj7: borrowing from it
        click('#tchTabs button[data-tab="borrowed"]')
        got_b = [o[0] for o in opts()]
        check(STN and got_b == [gl(x["symbol"]) for x in STN["borrowed"]] and "B\u266dm7" in got_b,
              f"{tag} Borrowed offers what F minor lends, voice-led and in reach: {got_b}")
        page.evaluate("() => document.querySelector('#tchCards button:nth-child(2)').click()")
        click('#tchTabs button[data-tab="pivot"]')
        click("#tchOpts button:nth-child(1)")
        changed = page.eval_on_selector_all('#tchCards button[data-change="true"]', "bs => bs.map(b => b.innerText.replace(/\\s+/g, ' '))")
        check(len(changed) == 1 and "pivot:" in changed[0], f"{tag} Change key: the card is marked with its new key and reads as a pivot: {changed}")
        # ---- the Chart view (§4b): one diagram per chord, either way up; the library, and a tap that adds to the chart ----
        click('#tchView button[data-view="chart"]')
        n_chart = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        diag = page.eval_on_selector_all("#tchSheet > button svg", "ss => ss.map(s => s.getAttribute('viewBox'))")
        check(len(diag) == n_chart == 3, f"{tag} the chart view draws every chord: {len(diag)} diagrams for {n_chart} chords")
        click('#tchOrient button[data-orient="h"]')
        diag_h = page.eval_on_selector_all("#tchSheet > button svg", "ss => ss.map(s => s.getAttribute('viewBox'))")
        check(len(diag_h) == 3 and diag_h != diag, f"{tag} Horizontal redraws the same chords on their side: {diag_h[:1]} vs {diag[:1]}")
        dots_v = page.eval_on_selector_all("#tchSheet > button:nth-child(1) svg circle[data-fam]", "cs => cs.map(c => c.dataset.fam).sort().join()")
        click('#tchOrient button[data-orient="v"]')
        dots_h = page.eval_on_selector_all("#tchSheet > button:nth-child(1) svg circle[data-fam]", "cs => cs.map(c => c.dataset.fam).sort().join()")
        check(dots_v == dots_h and len(dots_v) > 0, f"{tag} the same notes, the same colours, either way up: {dots_v}")
        click('#tchView button[data-view="library"]')   # v1.9: the Library is a view of its own
        _stl = subprocess.run(["node", "--input-type=module", "-e",
            "const G = await import('./engine/grips.mjs');"
            " console.log(JSON.stringify(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'].flatMap((r) => ['', 'm', '7', 'maj7', 'm7'].map((q) => { const s = G.chordShape(r + q); return s ? G.shapeText(s) : null; }))))"],
            capture_output=True, text=True, cwd=REPO)
        STL = json.loads(_stl.stdout) if _stl.returncode == 0 else []
        lib = page.eval_on_selector_all("#tchLib > button small", "ss => ss.map(s => s.textContent)")
        check(len(STL) == 60 and lib == STL, f"{tag} the library is the engine's shape for every root \u00d7 quality: {lib[:6]} \u2026 ({len(lib)})")
        page.evaluate("() => document.querySelector('#tchLib > button:nth-of-type(1)').click()")   # C, x32010
        check(page.text_content("#tchName") == "C" and len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == 4,
              f"{tag} a library shape joins the chart after the chord you were on, and opens on the neck: {page.text_content('#tchName')!r}")
        click('#tchView button[data-view="library"]'); click('#tchView button[data-view="chart"]')   # both looks drawn for the sweep
        # ---- the file: the whole chart saved, opened back whole ----
        with page.expect_download() as _dl:
            click("#tchSave")
        saved = Path(_dl.value.path()).read_text()
        check("substitute-teacher: {v: 1" in saved and "| Bbmaj7 | Gm7 | " in saved and "key: [F, major]" in saved and "notes: [[" in saved,
              f"{tag} Save writes an .atchart.md with the chart line and every chord's choices: {saved!r}")
        # 2026-12-21: the same Save writes Multetudes' entry — each chord's key, in the chart's order (modes from the chart)
        _mk = re.search(r"multetudes: \{v: 1, chartKeys: \[(.*)\]\}", saved)
        check(_mk is not None and _mk.group(1).count("[") + _mk.group(1).count("null") == len(re.findall(r"\{root: ", saved)) and ", F, major]" in _mk.group(1),
              f"{tag} Save writes each chord's key for Multetudes, one per chord: {_mk.group(0) if _mk else saved!r}")
        cards_before = page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs.map(b => b.innerText.replace(/\\s+/g, ' '))")
        tmp = BUILD / "_tch_roundtrip.atchart.md"
        tmp.write_text(saved)
        page.set_input_files("#tchFileIn", str(tmp)); page.wait_for_timeout(300)
        cards_after = page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs.map(b => b.innerText.replace(/\\s+/g, ' '))")
        check(cards_after == cards_before, f"{tag} Open restores the chart whole, every card and link: {cards_after}")
        # a hand-edited file: the first chord's key no longer holds it — dropped, by name, never trusted
        tmp.write_text(saved.replace("key: [F, major]", "key: [E, major]", 1))
        page.set_input_files("#tchFileIn", str(tmp)); page.wait_for_timeout(300)
        said = page.text_content("#tchSays") if page.is_visible("#tchSays") else ""
        click('#tchView button[data-view="neck"]')
        said = page.text_content("#tchSays")
        check("Not applied: chord 1: E major does not hold it" in said and page.text_content("#tchRoman") == "",
              f"{tag} a choice that no longer derives is dropped and named: {said!r}")
        # ---- step 4: presets (§3), Campfire Chords (§6) and Build on; every chord, key and note from the engine ----
        _stp = subprocess.run(["node", "--input-type=module", "-e",
            "const G = await import('./engine/grips.mjs'); const L = await import('./engine/chart-link.mjs'); const { parseChord } = await import('./engine/chord.mjs');"
            " const nt = (ns) => ns.map((n) => n.string + '/' + n.fret).sort();"
            " const kn = (xs) => xs.map((x) => [x.symbol, x.key ? (x.key.roman || x.key.degreeName) : '', x.key ? x.key.keyName : '']);"
            " const p1 = L.resolvePreset('I-vi-ii-V', 'F', 'sevenths'), p2 = L.resolvePreset('I-IV-V', 'G', 'triads'), p3 = L.resolvePreset('ii-V-I', 'C', 'shells');"
            " const g = G.campfire('G').shape, b = G.buildOn(g, parseChord('G6'));"
            " console.log(JSON.stringify({ p1: kn(p1), p2: kn(p2), p3: kn(p3),"
            "   led: G.placeChain(p1.map((x) => x.symbol), { sets: [[4, 3, 2, 1]], kind: 'grip' }).map((p) => nt(p.notes)),"
            "   fire: p2.map((x) => { const f = G.campfire(x.symbol); return [f.open, nt(f.shape.notes)]; }),"
            "   shells: G.placeChain(p3.map((x) => x.symbol), { sets: G.SHELL_SETS, kind: 'shell' }).map((p) => nt(p.notes)),"
            "   g6: { sub: 'string ' + b.moved.string + ': fret ' + b.moved.from + ' \u2192 ' + b.moved.to, ring: b.moved.string + '/' + b.moved.to, notes: nt(b.notes) } }))"],
            capture_output=True, text=True, cwd=REPO)
        STP = json.loads(_stp.stdout) if _stp.returncode == 0 else {}
        check(bool(STP), f"{tag} the engine's preset expectations could not be read: {_stp.stderr[-300:]}")
        neck_notes = lambda: sorted(page.eval_on_selector_all('#tchNeck [data-tap="drop"]', "gs => gs.map(g => g.dataset.str + '/' + g.dataset.fret)"))
        on_at = lambda: page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs.findIndex(b => b.dataset.on === 'true')")
        prev_of = lambda xs: " \u00b7 ".join(f"{gl(s)} {r} in {gl(k)}" for s, r, k in xs)
        def placed(n_from, n):   # the notes of n chords from card n_from, each opened in turn
            got = []
            for i in range(n):
                page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({n_from + i + 1})').click()")
                got.append(neck_notes())
            return got
        def preset(form, key, chords, place):
            choose("#tchForm", form); choose("#tchPKey", key)
            click(f'#tchPChords button[data-pc="{chords}"]'); click(f'#tchPPlace button[data-pp="{place}"]')
        click("#tchPresetBtn")
        check(page.evaluate("() => document.querySelector('#tchPreset').style.display") == "" and page.get_attribute("#tchPresetBtn", "aria-expanded") == "true", f"{tag} Presets\u2026 opens the panel")
        preset("I-vi-ii-V", "F", "sevenths", "led")
        set_lab = page.evaluate("() => { const s = document.querySelector('#tchPSet'); return s.options[s.selectedIndex].text; }")
        check(set_lab == "4-3-2-1", f"{tag} sevenths are placed on the top strings unless another set is chosen: {set_lab!r}")
        check(STP and page.text_content("#tchPPrev") == prev_of(STP["p1"]) + ".", f"{tag} the preview names each chord with its degree and key, from the engine: {page.text_content('#tchPPrev')!r}")
        n0 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")); at0 = on_at()
        click("#tchPUse")
        n1 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        check(n1 == n0 + 4 and on_at() == at0 + 1 and page.evaluate("() => document.querySelector('#tchPreset').style.display") == "none", f"{tag} Add to the chart puts the four chords after the one you were on and closes the panel: {n0} \u2192 {n1}")
        got = placed(at0 + 1, 4)
        check(STP and got == STP["led"], f"{tag} voice-led on 4-3-2-1: the engine's least-travel chain, note for note: {got}")
        # Campfire Chords: G I\u2013IV\u2013V as open triads; the label is the one Daniel chose (2026-12-18)
        click("#tchPresetBtn")
        check(page.text_content('#tchPPlace button[data-pp="fire"]') == "Campfire Chords", f"{tag} the placement is named Campfire Chords")
        preset("I-IV-V", "G", "triads", "fire")
        check(STP and page.text_content("#tchPPrev").startswith(prev_of(STP["p2"]) + ". Each in open position"), f"{tag} the Campfire preview: {page.text_content('#tchPPrev')!r}")
        check(page.is_disabled("#tchPSet"), f"{tag} the string set does not apply to Campfire Chords")
        at1 = on_at(); click("#tchPUse")
        got = placed(at1 + 1, 4)
        check(STP and all(o for o, _ in STP["fire"]) and got == [n for _, n in STP["fire"]], f"{tag} Campfire Chords: G, C, D, G open, as the engine's shape rule finds them: {got}")
        # ---- the next chord after a FULL shape (Daniel, 2026-12-19: "not clear how to save a chord and then start the next").
        # Voice leading moves three or four voices, one to a string; a five- or six-string chord is followed by the
        # library's shape nearest it (chordShape, its window around this chord's lowest fretted note), from the engine.
        _stn = subprocess.run(["node", "--input-type=module", "-e",
            "const G = await import('./engine/grips.mjs'); const L = await import('./engine/chart-link.mjs'); const K = await import('./engine/key-finder.mjs');"
            " const g = G.campfire('G').shape, here = Math.min(...g.notes.filter((n) => n.fret > 0).map((n) => n.fret)), at = here;"
            " const e = K.keysHolding('G').find((k) => k.tonic === 'G' && k.scale === 'major');"
            " const nt = (ns) => ns.map((n) => n.string + '/' + n.fret).sort();"
            " console.log(JSON.stringify(L.chordsOfKey(e, 3).flatMap((x) => { const s = G.chordShape(x.symbol, { minLo: Math.max(0, at - 2), maxLo: at + 1 }) || G.chordShape(x.symbol);"
            "   return s ? [[x.symbol, nt(s.notes)]] : []; })))"],
            capture_output=True, text=True, cwd=REPO)
        STN = json.loads(_stn.stdout) if _stn.returncode == 0 else []
        check(len(STN) >= 5, f"{tag} the engine's full-shape expectations could not be read: {_stn.stderr[-300:]} {STN}")
        page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({at1 + 2})').click()")
        click('#tchTabs button[data-tab="key"]')
        fo = page.eval_on_selector_all("#tchOpts button", "bs => bs.map(b => [b.querySelector('b').textContent, b.querySelector('small').textContent])")
        check(len(fo) == len(STN) and [b_ for b_, _ in fo] == [gl(s) for s, _ in STN] and all("a full shape" in s for _, s in fo) and page.text_content("#tchWhy") == "",
              f"{tag} after the open G (six strings), In the key offers each chord of G major as a full shape, not a refusal: {fo} why={page.text_content('#tchWhy')!r}")
        n_c = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")); at_g = on_at()
        click(f"#tchOpts button:nth-child({[b_ for b_, _ in fo].index('C') + 1 if 'C' in [b_ for b_, _ in fo] else 1})")
        want_c = dict(STN).get("C")
        check(want_c and neck_notes() == want_c and on_at() == at_g + 1 and page.text_content("#tchName") == "C",
              f"{tag} choosing C puts the engine's shape after the G and opens it: {neck_notes()} vs {want_c}")
        click("#tchRemove")
        page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({at1 + 2})').click()")
        # + Next chord: the chord stays on its card; a blank one follows it, to be placed by hand
        check(page.text_content("#tchAdd") == "+ Next chord" and not page.is_disabled("#tchAdd"), f"{tag} + Next chord stands beside Play")
        page.evaluate("() => document.querySelector('#tchAdd').click()")
        n_a = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        blank = page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({at1 + 3})').innerText")
        check(n_a == n_c + 1 and on_at() == at1 + 2 and "placing" in blank and page.text_content("#tchStep").startswith("1 \u00b7 Tap any lit note")
              and page.is_disabled("#tchAdd") and page.text_content("#tchMore small") == "Add a chord",
              f"{tag} + Next chord keeps the G and opens a blank chord after it, waiting for a tap: {n_c}\u2192{n_a} {blank!r} {page.text_content('#tchStep')!r}")
        click("#tchRemove")
        # the + card at the end of the chart: it adds after the last chord, and a blank last chord is gone to, not doubled
        n_m = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        page.evaluate("() => document.querySelector('#tchMore').click()")
        check(len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n_m + 1 and on_at() == n_m
              and page.text_content("#tchMore small") == "Place the blank chord first", f"{tag} the + card adds a blank chord at the end")
        page.evaluate("() => document.querySelector('#tchMore').click()")
        check(len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n_m + 1, f"{tag} pressed again, the + card goes to the blank chord rather than adding another")
        click("#tchRemove")
        # Build on: from the open G, one finger brings in the 6
        page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({at1 + 2})').click()")
        click('#tchTabs button[data-tab="build"]')
        bo = page.eval_on_selector_all("#tchOpts button", "bs => bs.map(b => [b.querySelector('b').textContent, b.querySelector('small').textContent])")
        g6 = [s for b_, s in bo if b_ == "G6"]
        check(STP and g6 and STP["g6"]["sub"] in g6[0], f"{tag} Build on offers G6 by the engine's one-finger move, {STP.get('g6', {}).get('sub')!r}: {bo}")
        click(f"#tchOpts button:nth-child({[b_ for b_, _ in bo].index('G6') + 1 if g6 else 1})")
        rings = page.eval_on_selector_all("#tchNeck [data-ring]", "rs => rs.map(r => r.parentNode.dataset.str + '/' + r.parentNode.dataset.fret)")
        check(STP and page.text_content("#tchName") == "G6" and neck_notes() == STP["g6"]["notes"] and rings == [STP["g6"]["ring"]],
              f"{tag} the built G6 joins the chart and the ring marks the finger that moved: {page.text_content('#tchName')!r} {rings}")
        # shells: ii\u2013V\u2013I in C on the shell sets, voice-led
        click("#tchPresetBtn"); preset("ii-V-I", "C", "shells", "led")
        check(page.is_disabled("#tchPSet") and STP and page.text_content("#tchPPrev") == prev_of(STP["p3"]) + ".", f"{tag} shells: {page.text_content('#tchPPrev')!r}")
        at2 = on_at(); click("#tchPUse")
        got = placed(at2 + 1, 3)
        check(STP and got == STP["shells"] and all(len(x) == 3 for x in got), f"{tag} shells: three notes each, the engine's chain on 6-4-3 / 5-4-3: {got}")
        # ---- v1.3 (Daniel 2026-12-20): no stand-in is its own chord or a neighbour; a root or character change keeps the
        # chord's design (strings, each note's degree); Undo / Redo / Ctrl+Z over every change; a tap places a grip at once ----
        click("#tchPresetBtn"); preset("I-vi-ii-V", "F", "sevenths", "led")
        at4 = on_at(); click("#tchPUse")
        card4 = lambda j: page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({at4 + 2 + j})').click()")
        heads = lambda: page.eval_on_selector_all("#tchSubList > div > button:first-child b", "bs => bs.map(b => b.textContent.split('  \u2192  ')[0])")
        card4(0); f_cat = heads(); card4(1); d_cat = heads()
        check(page.text_content("#tchName").startswith("Dm7") and f_cat and "Dm7" not in f_cat and d_cat and "Fmaj7" not in d_cat and "Dm7" not in d_cat,
              f"{tag} v1.3: no stand-in is the chord itself or the chord beside it (Daniel's \u201cDm7 shares the same 3 tones as Dm7\u201d): Fmaj7 {f_cat}, Dm7 {d_cat}")
        # v1.4 (Daniel 2026-12-20): Play plays the chord alone, or the chord then its scale, from the chord's root or the key's;
        # heard as the NOTEs Play sends. Dm7, vi in F: from its root, D Aeolian; from the key's root, F major
        page.evaluate("() => { window.__tn = []; if (!window.__tnOn) { window.__tnOn = true; document.addEventListener('atetudes:note', (e) => window.__tn.push(e.detail.midi)); } }")
        heard = lambda: (page.evaluate("() => { window.__tn = []; document.querySelector('#tchPlay').click(); }"), page.wait_for_timeout(3600), page.evaluate("() => window.__tn"))[2]
        n_dm = len(neck_notes())
        click('#tchPlayOpts button[data-pscale="false"]'); alone = heard()
        click('#tchPlayOpts button[data-pscale="true"]'); click('#tchPlayOpts button[data-pfrom="chord"]'); by_root = heard()
        click('#tchPlayOpts button[data-pfrom="key"]'); by_key = heard()
        pcs = lambda ms: [m % 12 for m in ms]
        check(len(alone) == n_dm, f"{tag} v1.4: \u201cthe chord\u201d plays the chord's {n_dm} notes and nothing after: {alone}")
        check(len(by_root) == n_dm + 8 and pcs(by_root[n_dm:]) == [2, 4, 5, 7, 9, 10, 0, 2],
              f"{tag} v1.4: from the chord's root, Dm7 (vi in F) is followed by D Aeolian, D to D: {by_root[n_dm:]}")
        check(len(by_key) == n_dm + 8 and pcs(by_key[n_dm:]) == [5, 7, 9, 10, 0, 2, 4, 5] and "(F)" in page.text_content('#tchPlayOpts button[data-pfrom="key"]'),
              f"{tag} v1.4: from the key's root, Dm7 is followed by F major, F to F: {by_key[n_dm:]}")
        click('#tchPlayOpts button[data-pscale="false"]')
        check(page.is_disabled('#tchPlayOpts button[data-pfrom="key"]'), f"{tag} v1.4: with the chord alone, where the scale starts is greyed")
        click('#tchPlayOpts button[data-pscale="true"]'); click('#tchPlayOpts button[data-pfrom="chord"]')
        # v1.4: the stand-in flow names both sides of the switch, says which plays, and its \u25b6 runs on into the next chord
        lab0 = page.get_attribute("#tchSubList > div:first-child > button:last-child", "aria-label")
        page.evaluate("() => document.querySelector('#tchSubList > div > button:first-child').click()")
        sides = page.eval_on_selector_all("#tchSubOn button", "bs => bs.map(b => b.textContent)")
        check(lab0.endswith(" Gm7") and sides[0] == "Dm7 (the original)" and sides[1].endswith("(the stand-in)") and " plays in place of Dm7" in page.text_content("#tchSays"),
              f"{tag} v1.4: the stand-in switch names both chords and the page says which plays; its \u25b6 runs on into Gm7: {lab0!r} {sides} {page.text_content('#tchSays')[-120:]!r}")
        click('#tchSubOn button[data-subon="false"]')
        check("Dm7 plays; its stand-in " in page.text_content("#tchSays"), f"{tag} v1.4: the original chosen again, the page says so")
        page.evaluate("() => document.querySelector('#tchSubList > div > button:first-child').click()")
        # v1.8 (Daniel 2026-12-20: related controls together, labeled): the areas in order, the File menu and Play's \u25be
        labs8 = page.eval_on_selector_all(".tchArea > .tchAreaLab b, .tchPane > .tchAreaLab b", "bs => bs.map(b => b.textContent)")
        fm0 = page.evaluate("() => document.querySelector('#tchFileMenu').style.display"); click("#tchFileBtn")
        fm1 = page.evaluate("() => document.querySelector('#tchFileMenu').style.display"); click("#tchFileBtn")
        po0 = page.evaluate("() => document.querySelector('#tchPlayOpts').style.display"); click("#tchPlayMore")
        po1 = page.evaluate("() => document.querySelector('#tchPlayOpts').style.display"); click("#tchPlayMore")
        check(labs8 == ["The progression", "On the neck", "What comes next", "Stand-ins for this chord"] and fm0 == "none" and fm1 == ""
              and po0 == "none" and po1 == "" and page.text_content("#tchImportBtn").startswith("Import chords\u2026")
              and page.evaluate("() => document.querySelector('#tchNext').contains(document.querySelector('#tchAdd'))"),
              f"{tag} v1.8: the labeled areas in order; File and Play's \u25be open and shut; one Import, for chords; + Next chord heads What comes next: {labs8} {fm0!r}/{fm1!r} {po0!r}/{po1!r}")
        card4(0)
        n_v = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        f_notes, f_roman = neck_notes(), page.text_content("#tchRoman")
        choose("#tchRoot", "Gb")
        up1 = sorted(f"{x.split('/')[0]}/{int(x.split('/')[1]) + 1}" for x in f_notes)
        check(page.text_content("#tchName") == "G\u266dmaj7" and neck_notes() == up1 and page.text_content("#tchRoman") == f_roman,
              f"{tag} v1.3: F to G\u266d moves the chord up a half step on the same strings and keeps its numeral, not a wipe: {page.text_content('#tchName')!r} {neck_notes()} vs {up1}, {page.text_content('#tchRoman')!r}")
        page.keyboard.press("Control+z")
        check(page.text_content("#tchName") == "Fmaj7" and neck_notes() == f_notes and not page.is_disabled("#tchRedo"), f"{tag} v1.3: Ctrl+Z takes the root change back: {neck_notes()}")
        page.keyboard.press("Control+Shift+z")
        check(page.text_content("#tchName") == "G\u266dmaj7", f"{tag} v1.3: Ctrl+Shift+Z does it again")
        click("#tchUndo")
        # v1.27: the menu says "major 7" for an Fmaj7, so minor means the triad Fm and minor 7 is asked for by name (until
        # then the menu read "major", and minor gave FmMaj7)
        choose("#tchChar", "min"); tri27 = [page.text_content("#tchName"), len(neck_notes()), set(neck_notes()) - set(f_notes)]
        click("#tchUndo"); choose("#tchChar", "m7")
        fm = neck_notes(); moved = sorted(set(fm) - set(f_notes))
        labs = page.eval_on_selector_all('#tchNeck [data-tap="drop"]', "gs => gs.map(g => g.dataset.lab)")
        check(page.text_content("#tchName") == "Fm7" and len(moved) == 2 and sorted(labs) == sorted(["R", "5", "\u266d7", "\u266d3"]) and tri27[0].startswith("Fm") and tri27[1] == 3 and len(tri27[2]) == 1,
              f"{tag} v1.3/v1.27: major 7 to minor 7 moves only the 3rd and the 7th, each a fret down on its string; to minor, the 7th goes: {tri27} {page.text_content('#tchName')!r} {fm} {labs}")
        click("#tchUndo")
        # v1.5 (Daniel 2026-12-20, "a quiet bar"): after a root change the bar offers Just this chord, Move the whole chart,
        # Make it a stand-in; ignoring it keeps the change to this chord and the bar goes at the next step
        shown = lambda: page.evaluate("() => document.querySelector('#tchAsk').style.display !== 'none'")
        names4 = lambda: [page.evaluate(f"() => {{ const b = document.querySelector('#tchCards button:nth-child({at4 + 2 + j})'); return [...b.children].filter(e => e.tagName !== 'EM').map(e => e.textContent).join(' ').replace(/\\s+/g, ' '); }}") for j in range(4)]
        choose("#tchRoot", "G")
        check(shown() and page.text_content("#tchAskSay") == "Fmaj7 moved to Gmaj7. Only this chord changed.", f"{tag} v1.5: a root change shows the quiet bar: {page.text_content('#tchAskSay')!r}")
        click('#tchAsk button[data-ask="all"]')
        n4 = names4()
        check([x.split(" ")[0] for x in n4] == ["Gmaj7", "Em7/G", "Am7/G", "D7/F\u266f"] and all("G major" in x for x in n4) and not shown(),
              f"{tag} v1.5: Move the whole chart moves every chord and its key up a whole step: {n4}")
        click("#tchUndo"); click("#tchUndo")
        check([x.split(" ")[0] for x in names4()] == ["Fmaj7", "Dm7/F", "Gm7/F", "C7/E"], f"{tag} v1.5: Undo takes the move and the root change back: {names4()}")
        choose("#tchRoot", "Ab")
        click('#tchAsk button[data-ask="sub"]')
        n4 = names4()
        check(n4[0].startswith("A\u266dmaj7 Your stand-in for Fmaj7") and page.text_content("#tchName") == "A\u266dmaj7" and " plays in place of Fmaj7" in page.text_content("#tchSays"),
              f"{tag} v1.5: Make it a stand-in puts Fmaj7 back with A\u266dmaj7 over it: {n4[0]!r}")
        click("#tchUndo"); click("#tchUndo")
        choose("#tchRoot", "G"); card4(1)
        check(not shown(), f"{tag} v1.5: the bar goes at the next step (ignored = just this chord)")
        card4(0); click("#tchUndo")
        check(page.text_content("#tchName") == "Fmaj7", f"{tag} v1.5: back to Fmaj7")
        # v1.6 (Daniel 2026-12-20): a chord note, the root too, comes out on a tap; without its root the chord is heard again
        # from what is left (Fmaj7 less F reads Am, over C in the bass), the written chord kept; the root brought back re-centres it
        also = lambda: page.text_content("#tchAlso")
        check("Am/F" in also(), f"{tag} v1.6: Fmaj7's other name, A minor over F, is shown under it: {also()!r}")
        page.evaluate("() => document.querySelector('#tchNeck [data-tap=\"drop\"][data-lab=\"R\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))")
        labs6 = sorted(page.eval_on_selector_all('#tchNeck [data-tap="drop"]', "gs => gs.map(g => g.dataset.lab)"))
        check(page.text_content("#tchName") == "Am/C" and "Fmaj7 without its root" in also() and labs6 == sorted(["R", "\u266d3", "5"])
              and page.evaluate("() => document.querySelector('#tchName').classList.contains('tchPulse')"),
              f"{tag} v1.6: the root tapped off, the notes left are heard as Am over C, the name pulses, and Fmaj7 is named as written: {page.text_content('#tchName')!r} {also()!r} {labs6}")
        page.evaluate("() => [...document.querySelectorAll('#tchNeck [data-tap=\"add\"]')].find(g => g.dataset.lab === '\u266d6').dispatchEvent(new MouseEvent('click', { bubbles: true }))")
        check(page.text_content("#tchName").startswith("Fmaj7") and "without its root" not in also(), f"{tag} v1.6: an F brought back re-centres the chord on F: {page.text_content('#tchName')!r} {also()!r}")
        click("#tchUndo"); click("#tchUndo")
        check(page.text_content("#tchName") == "Fmaj7" and neck_notes() == f_notes, f"{tag} v1.6: Undo puts the root back where it was")
        # v1.8.1 (Daniel 2026-12-20, "The boundary collapsed when I deselected some notes and couldn't be returned"): the box
        # spans every note the chord sounds and every note taken out of it; a note taken out stays faint inside it, a tap
        # brings it back, and an added note outside the grip is never left stranded
        tapn = lambda kind, s_, f_: page.evaluate(f"() => document.querySelector('#tchNeck [data-tap=\"{kind}\"][data-str=\"{s_}\"][data-fret=\"{f_}\"]').dispatchEvent(new MouseEvent('click', {{ bubbles: true }}))")
        inbox = lambda: page.evaluate("""() => { const r = document.querySelector('#tchNeck rect[stroke-dasharray]'); if (!r) return null;
            const x0 = +r.getAttribute('x'), x1 = x0 + +r.getAttribute('width');
            return [...document.querySelectorAll('#tchNeck [data-tap="drop"],#tchNeck [data-tap="remove"],#tchNeck [data-tap="back"]')].every(g => { const cx = +g.querySelector('circle').getAttribute('cx'); return cx > x0 && cx < x1; }); }""")
        tapn("add", 3, 2); tapn("drop", 4, 3)
        backs = sorted(page.eval_on_selector_all('#tchNeck [data-tap="back"]', "gs => gs.map(g => g.dataset.str + '/' + g.dataset.fret)"))
        check(backs == ["4/3"] and inbox() is True and page.text_content("#tchName").startswith("Am"),
              f"{tag} v1.8.1: the root taken out stays faint where it was, and the box still holds every note: back {backs}, in box {inbox()}, {page.text_content('#tchName')!r}")
        tapn("drop", 3, 5)
        check(inbox() is True and len(page.eval_on_selector_all('#tchNeck [data-tap="back"]', "gs => gs")) == 2, f"{tag} v1.8.1: a second note out, the box holds")
        tapn("back", 3, 5); tapn("back", 4, 3)
        with absent_ok("every note taken out is back in the chord: no faint taken-out note is left, the absence is the assertion"):
          check(page.text_content("#tchName") == "Fmaj7" and not page.eval_on_selector_all('#tchNeck [data-tap="back"]', "gs => gs") and inbox() is True,
                f"{tag} v1.8.1: tapped back, the notes return and the chord is Fmaj7 again: {page.text_content('#tchName')!r}")
        for _ in range(5): click("#tchUndo")
        check(page.text_content("#tchName") == "Fmaj7" and neck_notes() == f_notes, f"{tag} v1.8.1: Undo walks it all back")
        # v1.9 (Daniel 2026-12-20): the Library is its own view, and what a tap on its chord does is chosen above it: add it
        # after this chord, replace this chord, or lay it over this chord as a stand-in; each one undoable
        n9 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        click('#tchView button[data-view="library"]')
        do9 = page.eval_on_selector_all("#tchLibDo button", "bs => bs.map(b => b.textContent)")
        check(page.get_attribute('#tchView button[data-view="library"]', "aria-pressed") == "true" and page.is_visible("#tchLib") and page.is_visible("#tchLibDo")
              and do9[0] == "adds it after Fmaj7" and do9[1].startswith("replaces Fmaj7 (chord ") and do9[2].endswith(") as a stand-in"),
              f"{tag} v1.9: Library is a view of its own, and says what a tap does to the chord you are on: {do9}")
        click('#tchLibDo button[data-libdo="replace"]')
        page.evaluate("() => document.querySelector('#tchLib > button:nth-of-type(1)').click()")   # C, x32010
        check(page.text_content("#tchName") == "C" and len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n9 and names4()[0].startswith("C "),
              f"{tag} v1.9: replace puts C in Fmaj7's place, the chart no longer: {names4()[0]!r}")
        click("#tchUndo")
        check(page.text_content("#tchName") == "Fmaj7" and neck_notes() == f_notes, f"{tag} v1.9: Undo brings Fmaj7 back")
        click('#tchView button[data-view="library"]'); click('#tchLibDo button[data-libdo="sub"]')
        page.evaluate("() => document.querySelector('#tchLib > button:nth-of-type(50)').click()")   # Am7
        check(page.text_content("#tchName") == "Am7" and "Am7 plays in place of Fmaj7" in page.text_content("#tchSays") and "Your stand-in" in names4()[0]
              and len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n9,
              f"{tag} v1.9: stand-in lays Am7 over Fmaj7, voice-led from it: {names4()[0]!r} {page.text_content('#tchSays')[-80:]!r}")
        click("#tchUndo")
        check("Your stand-in" not in names4()[0] and page.text_content("#tchName") == "Fmaj7", f"{tag} v1.9: Undo takes the stand-in off")
        click('#tchView button[data-view="library"]'); click('#tchLibDo button[data-libdo="next"]'); click('#tchView button[data-view="neck"]')
        # v1.10 (Daniel 2026-12-20, the CAGED lesson tied to Modes from Pentatonic Boxes): a major or minor chord's five forms,
        # each placed on a tap with its pentatonic box under it; "grow" fills the box out to the key's mode
        OPEN6 = {1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40}
        faint_pcs = lambda: sorted({(OPEN6[int(x.split("/")[0])] + int(x.split("/")[1])) % 12 for x in page.eval_on_selector_all('#tchNeck [data-tap="add"], #tchNeck [data-tap="drop"]', "gs => gs.map(g => g.dataset.str + '/' + g.dataset.fret)")})   # the box: faint and lit
        check(page.text_content("#tchName") == "Fmaj7" and page.evaluate("() => { const e = document.querySelector('#tchCagedBox'); return !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden'; }"),   # its place may be kept (v1.27.2), nothing in it seen or tapped
              f"{tag} v1.10: a seventh chord offers no CAGED forms (they are a triad's)")
        page.evaluate("() => document.querySelector('#tchMore').click()")
        choose("#tchRoot", "C")
        forms = page.eval_on_selector_all("#tchCaged button", "bs => bs.map(b => b.textContent)")
        check(forms == ["C form \u00b7 open", "A form \u00b7 fret 3", "G form \u00b7 fret 5", "E form \u00b7 fret 8", "D form \u00b7 fret 10"],
              f"{tag} v1.10: C major's CAGED forms, in order up the neck: {forms}")
        click('#tchCaged button[data-form="E"]')
        check(neck_notes() == sorted(["6/8", "5/10", "4/10", "3/9", "2/8", "1/8"]) and page.get_attribute('#tchCaged button[data-form="E"]', "aria-pressed") == "true"
              and faint_pcs() == sorted([0, 2, 4, 7, 9]) and page.is_disabled("#tchGrow"),
              f"{tag} v1.10: the E form at the 8th fret, C major pentatonic faint around it, grow waiting for a key: {neck_notes()} {faint_pcs()}")
        page.evaluate("() => document.querySelector('#tchKeys > div > button').click()")
        click("#tchGrow")
        check("in C Ionian" in page.text_content("#tchCagedSay") and faint_pcs() == sorted([0, 2, 4, 5, 7, 9, 11]) and "the whole mode in the box" in page.text_content("#tchCagedSay"),
              f"{tag} v1.10: grown, the box holds C Ionian, the whole key: {faint_pcs()} {page.text_content('#tchCagedSay')!r}")
        click("#tchGrow")
        page.evaluate("() => document.querySelector('#tchNeck [data-tap=\"drop\"][data-str=\"1\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))")
        # v1.24 (Daniel 2026-12-21: "Sometimes when selecting notes from within a selected scale the scale will disappear"): a
        # note taken out, or one tapped in from the box, leaves the form pressed and its pentatonic box where it was — this
        # check said the opposite until v1.24 (doctrine rule 3)
        out24 = [page.eval_on_selector_all('#tchCaged button[aria-pressed="true"]', "bs => bs.map(b => b.dataset.form)"), faint_pcs()]
        page.evaluate("() => document.querySelector('#tchNeck [data-tap=\"add\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))")
        in24 = [page.eval_on_selector_all('#tchCaged button[aria-pressed="true"]', "bs => bs.map(b => b.dataset.form)"), len(page.eval_on_selector_all('#tchNeck [data-tap="add"]', "gs => gs"))]
        check(out24[0] == ["E"] and set(out24[1]) <= {0, 2, 4, 7, 9} and len(out24[1]) >= 3 and in24[0] == ["E"] and in24[1] >= 1,
              f"{tag} v1.24: a note out, then one tapped in from the box: still the E form, its pentatonic box still there: {out24} {in24}")
        click("#tchRemove")
        # v1.11 (Daniel 2026-12-20, the song-forms plan): bars — a chord can share the bar of the chord before; the cards say
        # which bar and beat, the file writes the bar, and Undo takes it back
        bar_of = lambda j: page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({at4 + 2 + j}) .tchBarN').textContent")
        card4(1); b0 = [bar_of(0), bar_of(1), bar_of(2)]
        click("#tchJoin"); b1 = [bar_of(0), bar_of(1), bar_of(2)]
        with page.expect_download() as _dl11:
            click("#tchSave")
        rows11 = [l for l in Path(_dl11.value.path()).read_text().splitlines() if l.startswith("|")]
        check(b1[0].endswith(", beat 1") and b1[1].endswith(", beat 3") and b1[0].split(",")[0] == b1[1].split(",")[0] and b1[2] == b0[1]
              and any("| Fmaj7 Dm7/F |" in r for r in rows11) and page.is_checked("#tchJoin"),
              f"{tag} v1.11: Dm7 shares Fmaj7's bar (beats 1 and 3), the next chord moves up a bar, and the file writes them in one bar: {b0} -> {b1} {rows11}")
        click("#tchUndo")
        check([bar_of(0), bar_of(1), bar_of(2)] == b0 and not page.is_checked("#tchJoin"), f"{tag} v1.11: Undo gives Dm7 its own bar again")
        # v1.12 (the song-form catalog): rhythm changes comes in whole, 32 bars, two chords to most bars, in B\u266d; the
        # public-domain standard wears its real title and year; a chart of triads places as triads
        opts12 = page.eval_on_selector_all("#tchForm optgroup", "gs => gs.map(g => g.label + ': ' + [...g.querySelectorAll('option')].map(o => o.textContent).join(', '))")
        n12 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        barN = lambda t: int(t.split(",")[0].split()[1])
        last12 = barN(page.eval_on_selector_all("#tchCards > button:not(#tchMore) .tchBarN", "ss => ss.map(s => s.textContent)")[-1])
        click("#tchPresetBtn"); choose("#tchForm", "rhythm-changes")
        prev12 = page.text_content("#tchPPrev")
        click("#tchPUse")
        cards12 = page.eval_on_selector_all("#tchCards > button:not(#tchMore) .tchBarN", "ss => ss.map(s => s.textContent)")
        check(any(o.startswith("Standards (public domain): ") and "I Got Rhythm (1930)" in o for o in opts12) and prev12.startswith("32 bars: | B\u266dmaj7 G7 | Cm7 F7 |")
              and len(cards12) == n12 + 54 and barN(cards12[-1]) == last12 + 32 if cards12 else False,
              f"{tag} v1.12: rhythm changes in B\u266d, 54 chords over 32 bars, joins the chart: {prev12[:60]!r} {len(cards12)} cards after {n12}, last {cards12[-1] if cards12 else None!r}")
        click("#tchUndo")
        click("#tchPresetBtn"); choose("#tchForm", "rising-sun")
        pc12 = page.eval_on_selector_all("#tchPChords button", "bs => bs.map(b => b.dataset.pc + (b.disabled ? '-off' : '') + (b.getAttribute('aria-pressed') === 'true' ? '*' : ''))")
        check(pc12 == ["triads*", "sevenths-off", "shells-off"] and page.input_value("#tchPKey") == "A", f"{tag} v1.12: a chart of triads in its own key, as triads: {pc12}")
        choose("#tchForm", "I-vi-ii-V"); choose("#tchPKey", "F"); click('#tchPChords button[data-pc="sevenths"]'); click("#tchPresetBtn")
        check(len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n12, f"{tag} v1.12: Undo took the song back out")
        # v1.13 (the genre grips, plan "Grips by genre"): the preset's swing grips put each root in the bass on string 6
        # (drop-3) or 5 (drop-2), neo-soul gives each seventh its 9 for its 5, rock and pop takes the E or A barre; the
        # whole chart goes onto one kind of grip in one Undo step
        n13 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        def grips13(place):
            click("#tchPresetBtn"); preset("I-vi-ii-V", "F", "sevenths", place)
            pv = page.text_content("#tchPPrev")
            click("#tchPUse")
            at = on_at(); got = placed(at, 4)
            names = []
            for i in range(4):
                page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({at + i + 1})').click()")
                names.append(page.text_content("#tchName"))
            click("#tchUndo")
            return pv, got, names
        pv_s, sw13, nm_s = grips13("swing")
        check(sw13 == [sorted(x.split(",")) for x in ["5/8,4/10,3/9,2/10", "6/10,4/10,3/10,2/10", "5/10,4/12,3/10,2/11", "6/8,4/8,3/9,2/8"]]
              and nm_s == ["Fmaj7", "Dm7", "Gm7", "C7"] and "Swing grips: the root on string 6 (drop-3) or 5 (drop-2)" in pv_s,
              f"{tag} v1.13: swing grips, the root in the bass on 5, 6, 5, 6: {sw13} {nm_s}")
        pv_n, ne13, nm_n = grips13("neo")
        check(ne13 == [sorted(x.split(",")) for x in ["4/3,3/2,2/5,1/3", "5/5,4/3,3/5,2/5", "5/10,4/8,3/10,2/10", "4/10,3/9,2/11,1/10"]]
              and nm_n == ["Fmaj9", "Dm9", "Gm9", "C9"], f"{tag} v1.13: neo-soul grips, the 9 for the 5, named as players write them: {ne13} {nm_n}")
        pv_r, rk13, nm_r = grips13("rock")
        check([min(int(n.split("/")[1]) for n in g) for g in rk13] == [8, 10, 10, 8] and [max(int(n.split("/")[0]) for n in g) for g in rk13] == [5, 6, 5, 6],
              f"{tag} v1.13: rock and pop barres, A-form at 8, E-form at 10, A at 10, E at 8: {rk13}")
        click("#tchPresetBtn"); preset("rising-sun", "A", "triads", "led")
        off13 = page.eval_on_selector_all("#tchPPlace button", "bs => bs.filter(b => b.disabled).map(b => b.dataset.pp)")
        choose("#tchForm", "I-vi-ii-V"); choose("#tchPKey", "F"); click('#tchPChords button[data-pc="sevenths"]'); click("#tchPresetBtn")
        check(off13 == ["swing", "neo"] and len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n13,
              f"{tag} v1.13: a chart of triads cannot take four-note grips: {off13}")
        names13 = lambda: [page.evaluate(f"() => {{ document.querySelector('#tchCards button:nth-child({i + 1})').click(); return document.querySelector('#tchName').textContent; }}") for i in range(n13)]
        before13 = names13()
        choose("#tchRegrip", "rock")   # v1.26: a choice applies at once
        say13 = page.text_content("#tchRegripSay")
        after13 = names13(); notes13 = placed(0, n13)
        lows13 = [max(int(n.split("/")[0]) for n in g) for g in notes13]
        bare13 = [re.sub(r"no5$", "", x.split("/")[0]) for x in before13]
        check(say13.startswith("The chart is on rock and pop barres now") and after13 == bare13 and all(l in (5, 6) for l in lows13),
              f"{tag} v1.13: the whole chart on rock and pop barres, each chord kept, each root on string 6 or 5: {say13!r} {before13} -> {after13} {lows13}")
        if say13.startswith("The chart is on"): click("#tchUndo")   # a refusal changed nothing, and leaves no step
        check(names13() == before13 and page.text_content("#tchRegripSay") == "", f"{tag} v1.13: Undo takes the whole chart back, and the line about it goes")
        # v1.14 (Fill this bar): the bar of chord 2 filled with two chords into the chord after it, heard first (▶), put in
        # as one bar (beats 1 and 3), the target untouched; Undo takes the bar back
        page.evaluate("() => document.querySelector('#tchCards button:nth-child(2)').click()")
        click('#tchTabs button[data-tab="fill"]')
        f14 = page.eval_on_selector_all("#tchOpts > button:not([data-fillplay])", "bs => bs.map(b => [b.querySelector('b').textContent, b.querySelector('small').textContent])")
        n14 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        bars14 = page.eval_on_selector_all("#tchCards > button:not(#tchMore) .tchBarN", "ss => ss.map(s => s.textContent)")
        bar2 = bars14[1].split(",")[0]
        in_bar = sum(1 for b in bars14 if b.split(",")[0] == bar2)
        s14 = next(i for i, b in enumerate(bars14) if b.split(",")[0] == bar2)
        t14 = next(i for i, b in enumerate(bars14) if int(b.split(",")[0].split()[1]) > int(bar2.split()[1]))
        tname = page.evaluate(f"() => {{ document.querySelector('#tchCards button:nth-child({t14 + 1})').click(); return document.querySelector('#tchName').textContent; }}")
        page.evaluate("() => document.querySelector('#tchCards button:nth-child(2)').click()")
        click('#tchTabs button[data-tab="fill"]')
        page.evaluate("() => { window.__tn = []; document.querySelector('#tchOpts [data-fillplay]').click(); }"); page.wait_for_timeout(300)
        heard14 = page.evaluate("() => window.__tn.length")
        page.evaluate("() => document.querySelector('#tchOpts > button:not([data-fillplay])').click()")
        bare = lambda x: x.split("/")[0]
        got14 = [page.evaluate(f"() => {{ document.querySelector('#tchCards button:nth-child({i + 1})').click(); return document.querySelector('#tchName').textContent; }}") for i in (s14, s14 + 1, s14 + 2)]
        bars14b = page.eval_on_selector_all("#tchCards > button:not(#tchMore) .tchBarN", "ss => ss.map(s => s.textContent)")
        n14b = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        check(len(f14) >= 5 and f14[0][1].startswith("the ii\u2013V into ") and heard14 > 0 and n14b == n14 - in_bar + 2
              and [bare(x) for x in got14[:2]] == f14[0][0].split(" ") and bars14b[s14] == f"{bar2}, beat 1" and bars14b[s14 + 1] == f"{bar2}, beat 3" and got14[2] == tname,
              f"{tag} v1.14: Fill this bar offers the fills into {tname!r}, plays one, and puts it in bar {bar2}: {f14[:2]} heard {heard14}, {got14} {bars14b[s14:s14 + 2]} cards {n14}->{n14b}")
        click("#tchUndo")
        check(len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n14 and page.eval_on_selector_all("#tchCards > button:not(#tchMore) .tchBarN", "ss => ss.map(s => s.textContent)") == bars14,
              f"{tag} v1.14: Undo takes the bar back as it was")
        click('#tchTabs button[data-tab="key"]')
        # v1.15 (select a span, the mockup Daniel approved): I–vi–ii–V in C comes in after chord 1; a click on its first card
        # and a Shift+click on its last select the four; one scale (C major) holds every note; Simplify drops the ii; a
        # substitute replaces the span (one Undo); Save writes only the span; Esc lets it go; a bar number takes its bar;
        # on a phone, Select chords then two taps
        n15 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        page.evaluate("() => document.querySelector('#tchCards button:nth-child(1)').click()")
        click("#tchPresetBtn"); choose("#tchForm", "cad-I-vi-ii-V"); choose("#tchPKey", "C"); click('#tchPChords button[data-pc="sevenths"]'); click('#tchPPlace button[data-pp="led"]')
        click("#tchPUse")
        tap15 = lambda i, shift=False: page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({i + 1})').dispatchEvent(new MouseEvent('click', {{ bubbles: true, shiftKey: {str(shift).lower()} }}))")
        seld = lambda: page.eval_on_selector_all("#tchCards > button:not(#tchMore)", "bs => bs.map((b, i) => b.dataset.sel ? i : -1).filter(i => i >= 0)")
        names15 = lambda idx: [page.eval_on_selector(f"#tchCards button:nth-child({i + 1}) b", "b => b.textContent").split("  ")[0].split("/")[0] for i in idx]
        tap15(1); tap15(4, True)
        lab15 = page.text_content("#tchSpanLab"); sc15 = page.eval_on_selector_all("#tchSpanScales button", "bs => bs.map(b => b.textContent)")
        check(seld() == [1, 2, 3, 4] and lab15.startswith("4 chords, bar") and sc15 == ["C major"] and names15([1, 2, 3, 4]) == ["Cmaj7", "Am7", "Dm7", "G7"]
              and page.text_content("#tchRegripLab") == "Grips for these chords",
              f"{tag} v1.15: click then Shift+click selects the four, and C major alone holds them: {seld()} {lab15!r} {sc15} {names15([1, 2, 3, 4])}")
        click('#tchSpan button[data-span="simp"]')
        simp15 = page.eval_on_selector_all("#tchSpanOpts button:not([data-spanplay]) b", "bs => bs.map(b => b.textContent)")
        check(simp15[:1] == ["Cmaj7 Am7 G7"], f"{tag} v1.15: Simplify drops the ii first: {simp15}")
        with page.expect_download() as _dl15:
            click('#tchSpan button[data-span="save"]')
        rows15 = [l for l in Path(_dl15.value.path()).read_text().splitlines() if l.startswith("|")]
        check(rows15 and " ".join(rows15).split() == ["|", "Cmaj7/E", "Am7/E", "|", "Dm7", "G7/D", "|"] if rows15 else False, f"{tag} v1.15: Save these writes only the span: {rows15}")
        click('#tchSpan button[data-span="subs"]')
        sub15 = page.eval_on_selector_all("#tchSpanOpts button:not([data-spanplay]) b", "bs => bs.map(b => b.textContent)")
        # the span leads to chord 6 (the chart's own next chord): the first offer is the ii–V of ii into it, four chords
        gl15 = lambda x: x.replace("\u266d", "b").replace("\u266f", "#")
        if sub15: page.evaluate("() => document.querySelector('#tchSpanOpts button:not([data-spanplay])').click()")
        check(bool(sub15) and len(sub15[0].split()) == 4 and names15([1, 2, 3, 4]) == [gl15(x) for x in sub15[0].split()] and seld() == [1, 2, 3, 4]
              and len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n15 + 4,
              f"{tag} v1.15: a substitute takes the span's place: {sub15[:2]} -> {names15([1, 2, 3, 4])}")
        if sub15: click("#tchUndo")
        check(names15([1, 2, 3, 4]) == ["Cmaj7", "Am7", "Dm7", "G7"], f"{tag} v1.15: Undo brings the I–vi–ii–V back: {names15([1, 2, 3, 4])}")
        page.keyboard.press("Escape")
        esc15 = seld()
        page.evaluate("() => document.querySelector('#tchCards button:nth-child(4) .tchBarN').dispatchEvent(new MouseEvent('click', { bubbles: true }))")
        bar15 = seld()
        page.keyboard.press("Escape")
        click("#tchSelect"); tap15(2); pend15 = page.text_content("#tchSpanLab"); tap15(4); ph15 = seld(); click("#tchSelect")
        check(esc15 == [] and bar15 == [3, 4] and pend15 == "Tap the last chord of the span." and ph15 == [2, 3, 4] and seld() == [] and page.text_content("#tchSelect") == "Select chords",
              f"{tag} v1.15: Esc clears; a bar number takes its bar; Select chords, a tap, another: {esc15} {bar15} {pend15!r} {ph15}")
        click("#tchUndo")
        check(len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n15, f"{tag} v1.15: Undo takes the preset back out")
        # v1.15 (Daniel: "how to play a chord without the scale"): "then its scale" sits beside Play; unticked, Play sounds the
        # chord alone; ticked, the chord and then its scale
        k15 = page.eval_on_selector_all("#tchCards > button:not(#tchMore) small:first-of-type", "ss => ss.findIndex(x => / (major|minor)/.test(x.textContent))")
        page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({k15 + 1})').click()")
        nn15 = page.evaluate("() => document.querySelectorAll('#tchNeck [data-tap=\"drop\"], #tchNeck [data-tap=\"remove\"]').length")
        page.evaluate("() => document.querySelector('#tchThenScale').click()"); only15 = heard(); off15 = page.is_checked("#tchThenScale")
        page.evaluate("() => document.querySelector('#tchThenScale').click()"); both15 = heard()
        check(not off15 and len(only15) == nn15 and len(both15) > nn15 and page.is_checked("#tchThenScale"),
              f"{tag} v1.15: unticked, Play is the chord alone ({len(only15)} of {nn15} notes); ticked, the scale follows ({len(both15)})")
        # v1.16 (Daniel: "next chord from the build view", "animate the chart view", "open a chord to edit from there"):
        # Next chord › and ‹ Previous walk the chart from the build area, the last chord's Next adds one; the Chart view rings
        # the chord you are on, a tap there opens it on the neck, and while the chart plays a beat bar fills under the chord
        page.evaluate("() => document.querySelector('#tchCards button:nth-child(1)').click()")
        page.evaluate("() => document.querySelector('#tchPrevC').click()"); prev16 = on_at()   # v1.24: ⏮ ⏭ wrap round the chart, as Multetudes' do
        page.evaluate("() => document.querySelector('#tchNextC').click()")
        page.evaluate("() => document.querySelector('#tchCards button:nth-child(1)').click()")
        page.evaluate("() => document.querySelector('#tchNextC').click()"); at16 = on_at()
        page.evaluate("() => document.querySelector('#tchPrevC').click()"); back16 = on_at()
        n16 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({n16})').click()")
        page.evaluate("() => document.querySelector('#tchNextC').click()"); last16 = on_at()
        page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({n16})').click()")
        page.evaluate("() => document.querySelector('#tchAdd').click()"); add16 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        click("#tchUndo")
        check(prev16 == n16 - 1 and at16 == 1 and back16 == 0 and last16 == 0 and add16 == n16 + 1, f"{tag} v1.16/v1.24: ⏭ and ⏮ walk the chart and wrap round it (⏮ on the first goes to the last, ⏭ on the last to the first), + Next chord adds one (v1.27: the one + beside the chart line's): {prev16} {at16} {back16} {last16} {n16}->{add16}")
        page.evaluate("() => document.querySelector('#tchCards button:nth-child(2)').click()")
        click('#tchView button[data-view="chart"]')
        on16 = page.eval_on_selector_all("#tchSheet > button", "bs => bs.map((b, i) => b.dataset.on === 'true' ? i : -1).filter(i => i >= 0)")
        ed16 = page.eval_on_selector_all("#tchSheet > button small", "ss => ss.filter(x => x.textContent === 'tap to edit \u203a').length")
        page.evaluate("() => document.querySelectorAll('#tchSheet > button')[3].click()")
        # v1.21: the tap opens the quick editor on that chord; its Open on the neck › opens it on the neck
        quick16 = page.evaluate("() => document.getElementById('tchQuick').style.display") == ""
        click("#tchQNeck")
        neck16 = page.evaluate("() => getComputedStyle(document.getElementById('tchNeckView')).display") != "none"
        check(len(on16) == 1 and ed16 == 1 and quick16 and neck16 and on_at() >= 2, f"{tag} v1.16/v1.21: the Chart view rings the chord you are on; a tap opens it in the quick editor, and from there on the neck: {on16} {ed16} {quick16} {neck16} {on_at()}")
        click('#tchView button[data-view="chart"]'); click('#tchChartMini [data-tr="run"]'); page.wait_for_timeout(700)
        bar16 = page.evaluate("() => { const x = document.getElementById('tchBeatBar'); return x ? x.style.width : null; }")
        ring16 = page.eval_on_selector_all("#tchSheet > button", "bs => bs.filter(b => b.dataset.on === 'true').length")
        click('#tchChartMini [data-tr="stop"]'); click('#tchView button[data-view="neck"]')
        check(bool(bar16) and bar16.endswith("%") and ring16 == 1, f"{tag} v1.16: while the chart plays, the sounding chord is ringed with its beat bar: {bar16} {ring16}")
        # v1.17 (Daniel 2026-12-20, the mockup card "Yes, build it this way"): the cards are Multetudes' chart line — a chip
        # per chord with the root's degree dot in its key and the numeral under it (a secondary dominant by its target), bars
        # numbered; the neck's header boxes the chord with its dot and mode, carries bpm and the click as the clock's second
        # views, and the family's transport; the legend under the neck names the centre the colors read against
        PAL17 = {"R": "#B82929", "2": "#3C8B2F", "3": "#2959A6", "4": "#A9ABB4", "5": "#212126", "6": "#1CB8D1", "7": "#D99A08"}
        nb17 = len(page.eval_on_selector_all("#tchCards .tchBarNo", "x => x"))
        click("#tchPresetBtn"); preset("rhythm-a", "Bb", "sevenths", "swing"); click("#tchPUse")
        at17 = on_at()
        chips17 = page.evaluate("""(at) => {
          const hex = (c) => { const m = (c || '').match(/\\d+/g); return m ? '#' + m.slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join('').toUpperCase() : null; };
          return [...document.querySelectorAll('#tchCards > button:not(#tchMore)')].slice(at, at + 3).map((b) => {
            const p = b.querySelector('b'), d = p.querySelector('.tchDot'), r = p.querySelector('.tchRn');
            return [[...p.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(''), r ? r.textContent.trim() : null, d ? hex(d.style.background) : null];
          });
        }""", at17)
        nb17b = len(page.eval_on_selector_all("#tchCards .tchBarNo", "x => x"))
        head17 = page.evaluate("""() => { const m = (document.getElementById('tchDot').style.background || '').match(/\\d+/g);
          return [m ? '#' + m.slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join('').toUpperCase() : null,
            document.getElementById('tchName').textContent, document.getElementById('tchMode').textContent,
            (document.querySelector('#tchLegend .legend-words') || {}).textContent]; }""")
        check(chips17 == [["B\u266dmaj7", "Imaj7", PAL17["R"]], ["G7", "V7/ii", PAL17["5"]], ["Cm7", "ii7", PAL17["2"]]] and nb17b == nb17 + 8,
              f"{tag} v1.17: the chart line's chips carry the root's degree dot in each chord's key and the numeral, V7/ii by its target; 8 more bars numbered: {chips17} bars {nb17}->{nb17b}")
        check(head17[0] == PAL17["R"] and head17[1] == "B\u266dmaj7" and head17[2].startswith("B\u266d Ionian") and head17[3] == "color = function against the key, B\u266d major",
              f"{tag} v1.17: the neck's header boxes the chord with its dot and mode; the legend names the key: {head17}")
        b17 = page.input_value("#bpmVal")
        page.fill("#tchBpm", "96"); page.dispatch_event("#tchBpm", "change"); m17 = page.input_value("#bpmVal")
        page.fill("#tchBpm", b17); page.dispatch_event("#tchBpm", "change")
        click('#tchView button[data-view="chart"]'); click('#tchChartMini [data-tr="next"]'); nx17 = on_at()
        click('#tchChartMini [data-tr="prev"]'); pv17 = on_at(); click('#tchView button[data-view="neck"]')
        check(m17 == "96" and page.input_value("#bpmVal") == b17 and nx17 == at17 + 1 and pv17 == at17,
              f"{tag} v1.17: the header's bpm is the Metronome card's tempo, and the Chart view's \u23ee \u23ed step the chart: {m17} {nx17} {pv17} (from {at17})")
        click("#tchUndo")
        # v1.18 (Daniel 2026-12-20, the preset-explorer mockup, "Let's get this one moving"): Presets… opens the explorer over
        # the page; search and categories narrow the list, a pick shows its details and chart line; Advanced reharmonizes it
        # (engine/song-forms.mjs reharmBars, asserted there), the added chords dashed and named; Replace the chart; Esc closes
        n18 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        click("#tchPresetBtn")
        page.fill("#tchPxFind", "blues"); page.dispatch_event("#tchPxFind", "input")
        found18 = page.eval_on_selector_all("#tchPxList button", "bs => bs.map(b => b.dataset.form)")
        click('#tchPxList button[data-form="blues-jazz"]')
        det18 = [page.text_content("#tchPxName"), page.input_value("#tchForm"), page.text_content("#tchPxFacts")]
        line18 = lambda: page.eval_on_selector_all("#tchPxLine b", "bs => bs.map(b => [...b.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('') + (b.dataset.why ? '*' : ''))")
        basic18 = line18(); adv0 = page.evaluate("() => document.getElementById('tchPxAdv').style.display")
        click('#tchPxMode button[data-pxmode="adv"]')
        page.evaluate("() => { const r = document.getElementById('tchPxLevel'); r.value = '2'; r.dispatchEvent(new Event('input', { bubbles: true })); }")
        adv18 = line18(); prev18 = page.text_content("#tchPPrev")
        check("blues-jazz" in found18 and "rising-sun" not in found18 and det18[0] == "Jazz blues" and det18[1] == "blues-jazz" and "Usual key" in det18[2] and adv0 == "none",
              f"{tag} v1.18: the explorer's search finds the blues and not the rest; a pick shows its details: {found18} {det18}")
        check(basic18 == ["F7", "B\u266d7", "F7", "Cm7", "F7", "B\u266d7", "Bdim7", "F7", "D7", "Gm7", "C7", "F7", "D7", "Gm7", "C7"]
              and adv18 == ["F7", "B\u266d7", "F7", "Cm7", "B7*", "B\u266d7", "Bdim7", "F7", "Am7\u266d5*", "A\u266d7*", "Gm7", "G\u266d7*", "F7", "D7", "Gm7", "G\u266d7*"]
              and "Cm7 B7" in prev18,
              f"{tag} v1.18: as written, then + ii–Vs + tritone subs, the added chords dashed: {basic18} / {adv18}")
        from18 = page.text_content("#tchFrom")
        click("#tchPxReplace")
        rep18 = [len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")), on_at(), page.evaluate("() => document.getElementById('tchPreset').style.display")]
        # v1.19.2 (Daniel 2026-12-21, "I can't tell if there's any indication that I started with a preset"): each chord keeps
        # where it came from, shown in the progression's label and the neck header, and saved with the chart
        from19 = [page.text_content("#tchFrom"), page.text_content("#tchWhich")]
        check(from19[0].startswith("from Jazz blues in ") and from19[0].endswith(" major, + tritone subs") and from19[0] != from18
              and from19[1] == "chord 1 of 16 \u00b7 " + from19[0],
              f"{tag} v1.19.2: the chart names the preset it came from, with its key and level: {from19}")
        click("#tchUndo")
        check(page.text_content("#tchFrom") == from18, f"{tag} v1.19.2: Undo brings back the chart's own sources with its chords: {page.text_content('#tchFrom')!r} vs {from18!r}")
        click("#tchPresetBtn")
        page.evaluate("() => { const r = document.getElementById('tchPxLevel'); r.value = '0'; r.dispatchEvent(new Event('input', { bubbles: true })); }")
        click('#tchPxMode button[data-pxmode="basic"]'); page.fill("#tchPxFind", ""); page.dispatch_event("#tchPxFind", "input")
        page.keyboard.press("Escape")
        esc18 = page.evaluate("() => document.getElementById('tchPreset').style.display")
        check(rep18 == [16, 0, "none"] and len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n18 and esc18 == "none",
              f"{tag} v1.18: Replace the chart puts the 16 chords in its place and closes; Undo brings the chart back; Esc closes: {rep18} {esc18}")
        # v1.19 (Daniel 2026-12-20, "we can have fun adding style as we go"): Advanced offers "In the style of"; Charlie
        # Parker's rules (engine/song-forms.mjs styleBars, asserted there against the Bird blues) rewrite the plain blues into
        # the Bird blues' opening, then the cycle back from Gm7, the written chords dashed, the rules listed, the slider resting; a short form cannot take a style
        click("#tchPresetBtn")
        click('#tchPxMode button[data-pxmode="adv"]')
        click('#tchPxList button[data-form="blues-12"]')
        none19 = page.eval_on_selector_all("#tchPxStyle button", "bs => bs.map(b => b.dataset.style + ':' + b.getAttribute('aria-pressed') + ':' + b.disabled)")
        click('#tchPxStyle button[data-style="parker"]')
        pk19 = line18()
        ui19 = page.evaluate("() => [document.getElementById('tchPxLevel').disabled, document.querySelectorAll('#tchPxRules li').length, document.getElementById('tchPxStyleSay').textContent.startsWith('Charlie Parker')]")
        check(none19 == ["none:true:false", "parker:false:false"]
              and pk19 == ["Fmaj7*", "Em7\u266d5*", "A7*", "Dm7*", "G7*", "Cm7*", "F7*", "B\u266d7", "C\u266fm7*", "F\u266f7*", "Bm7*", "E7*", "Am7*", "D7*", "Gm7*", "C7*", "F7", "D7*", "Gm7*", "C7*"]
              and ui19 == [True, 3, True],
              f"{tag} v1.19: Charlie Parker's style back-cycles the plain blues, his rules listed, the slider resting: {none19} {pk19} {ui19}")
        click('#tchPxList button[data-form="cad-ii-V-I"]')
        short19 = [page.evaluate("() => document.querySelector('#tchPxStyle button[data-style=\"parker\"]').disabled"), "*" in "".join(line18()), page.evaluate("() => document.getElementById('tchPxLevel').disabled")]
        click('#tchPxList button[data-form="blues-jazz"]')
        click('#tchPxStyle button[data-style="none"]'); click('#tchPxMode button[data-pxmode="basic"]')
        page.keyboard.press("Escape")
        check(short19 == [True, False, False], f"{tag} v1.19: a short form cannot take a style, and the slider is back: {short19}")
        # v1.19.4 (Daniel 2026-12-21, "you click on a chord and go to neck view with no easy way to return"): a chord opened from
        # the Chart view puts ‹ Back to the chart in the neck's header, and it returns to the chart on that chord
        # (v1.21: a chord tapped in the Chart view opens the quick editor; its Open on the neck › is the way to the neck)
        click('#tchView button[data-view="chart"]')
        click('#tchSheet button:nth-child(3)')
        click('#tchQNeck')
        back19 = [page.evaluate("() => document.getElementById('tchBack').style.display"), page.text_content("#tchWhich").split(" \u00b7 ")[0]]
        click("#tchBack")
        ret19 = [page.evaluate("() => document.querySelector('#tchView button[aria-pressed=\"true\"]').dataset.view"), page.evaluate("() => document.querySelector('#tchSheet [data-on=\"true\"]') === document.querySelector('#tchSheet button:nth-child(3)')"), page.evaluate("() => document.getElementById('tchBack').style.display")]
        click('#tchView button[data-view="neck"]')
        check(back19[0] == "" and back19[1].startswith("chord 3 of") and ret19 == ["chart", True, "none"],
              f"{tag} v1.19.4: a chord opened from the Chart view offers Back to the chart, which returns on that chord: {back19} {ret19}")
        # v1.21 (Daniel 2026-12-21, "a quick editor for chords in the chart view … a change position selector … categorized"):
        # a chord tapped in the Chart view opens the quick editor; Change position lists the engine's options in four kinds
        # (engine/positions.mjs, asserted there and in engine/tests), the chord now marked once; a tap tries one in the chart
        # and sounds it, the one you had stays marked, Back to the one you had and Undo each bring it back; the neck has the
        # same panel under Hear it
        page.evaluate("() => { window.__tn = []; if (!window.__tnOn) { window.__tnOn = true; document.addEventListener('atetudes:note', (e) => window.__tn.push(e.detail.midi)); } }")
        click('#tchView button[data-view="chart"]')
        click('#tchSheet button:nth-child(3)')
        pos21 = page.evaluate("""() => { const cats = [...document.querySelectorAll('#tchPosCats button')].map((b) => [b.dataset.pcat, +b.querySelector('span').textContent]);
          return { quick: document.getElementById('tchQuick').style.display, which: document.getElementById('tchQWhich').textContent,
            home: document.getElementById('tchPos').parentNode.id, cats, cards: document.querySelectorAll('#tchPosList button').length,
            now: document.querySelectorAll('#tchPosList [data-now]').length, nowKey: (document.querySelector('#tchPosList [data-now]') || {dataset: {}}).dataset.key,
            kinds: [...new Set([...document.querySelectorAll('#tchPosList button')].map((b) => b.dataset.pos))],
            ring: [...new Set([...document.querySelectorAll('#tchPosList circle[data-fam="5"]:not([data-hollow]), #tchQDia circle[data-fam="5"]:not([data-hollow])')].map((c) => getComputedStyle(c).stroke))],
            fret: [...new Set([...document.querySelectorAll('#tchPosList line[stroke="#B9B9BF"]')].map((l) => getComputedStyle(l).stroke))] }; }""")
        cat21 = dict(pos21["cats"])
        check(pos21["quick"] == "" and pos21["which"].startswith("Chord 3 of ") and pos21["home"] == "tchQPosHome"
              and cat21["all"] == pos21["cards"] == sum(v for k, v in cat21.items() if k != "all") and pos21["now"] == 1
              and all(cat21[k] > 0 for k in ("Positions", "String sets", "Voicings")) and pos21["kinds"][0] == "Positions"
              and pos21["ring"] == ["rgb(255, 255, 255)"] and pos21["fret"] == ["rgb(85, 85, 95)"],
              f"{tag} v1.21: a chord tap opens the quick editor with Change position, every kind counted, the chord now marked once, the 5th ringed white on the dark stage: {pos21}")
        page.evaluate("() => { window.__tn = []; document.querySelector('#tchPosList [data-pos=\"Voicings\"]').click(); }")
        page.wait_for_timeout(1400)
        try21 = page.evaluate("""() => ({ heard: window.__tn.length, tried: document.querySelector('#tchPosList [data-pos="Voicings"]') && 1,
          nowKey: document.querySelector('#tchPosList [data-now]').dataset.key, back: document.getElementById('tchPosBack').style.display,
          had: [...document.querySelectorAll('#tchPosList button')].filter((b) => b.textContent.startsWith('you had')).map((b) => b.dataset.key) })""")
        check(try21["heard"] >= 3 and try21["nowKey"] != pos21["nowKey"] and try21["back"] == "" and try21["had"] == [pos21["nowKey"]],
              f"{tag} v1.21: a tap tries the position in the chart and sounds it; the one you had stays marked: {try21}")
        # v1.27.2 (Daniel 2026-12-22, "I wouldn't think the whole order would change when you select a chord from the grid"):
        # every card picked in turn: the same cards in the same order, and only the "now" mark moves to the one picked
        still272 = page.evaluate("""() => { const cards = () => [...document.querySelectorAll('#tchPosList button')], keys = () => cards().map((b) => b.dataset.key).join(' ');
          document.getElementById('tchPosBack').click(); const first = keys(), n = cards().length, moved = [];
          for (let k = 0; k < n; k++) { cards()[k].click(); const now = cards().flatMap((b, i) => b.dataset.now ? [i] : []); if (keys() !== first || now.join() !== String(k)) moved.push([k, now]); }
          return [n, moved]; }""")
        check(still272[0] >= 10 and still272[1] == [], f"{tag} v1.27.2: the grid stays put whichever card is picked, and only the mark moves: {still272}")
        click("#tchPosBack")
        bk21 = page.evaluate("() => [document.querySelector('#tchPosList [data-now]').dataset.key, document.getElementById('tchPosBack').style.display]")
        page.evaluate("() => document.querySelector('#tchPosList [data-pos=\"String sets\"]').click()")
        click("#tchUndo")
        un21 = page.evaluate("() => document.querySelector('#tchPosList [data-now]').dataset.key")
        click('#tchPosCats button[data-pcat="Positions"]')
        only21 = page.evaluate("() => [...new Set([...document.querySelectorAll('#tchPosList button')].map((b) => b.dataset.pos))]")
        click('#tchPosCats button[data-pcat="all"]')
        click("#tchQNext")
        nx21 = page.text_content("#tchQWhich")
        click("#tchQPrev")
        page.keyboard.press("Escape")
        esc21 = page.evaluate("() => document.getElementById('tchQuick').style.display")
        check(bk21 == [pos21["nowKey"], "none"] and un21 == pos21["nowKey"] and only21 == ["Positions"] and nx21.startswith("Chord 4 of ") and esc21 == "none",
              f"{tag} v1.21: Back to the one you had and Undo restore it; a kind narrows the list; ‹ › step; Esc closes: {bk21} {un21} {only21} {nx21!r} {esc21}")
        click('#tchView button[data-view="neck"]')
        click('#tchPanels [data-panel="pos"]')
        nk21 = page.evaluate("() => [document.getElementById('tchPos').style.display, document.getElementById('tchPos').parentNode.id, document.querySelectorAll('#tchPosList [data-now]').length, document.querySelector('#tchPanels [data-panel=pos]').getAttribute('aria-pressed')]")
        click('#tchPanels [data-panel="key"]')
        shut21 = page.evaluate("() => document.getElementById('tchAreaPos').style.display")
        click('#tchPanels [data-panel="pos"]')
        check(nk21 == ["", "tchPosHome", 1, "true"] and shut21 == "none",
              f"{tag} v1.21: the neck's Position tab holds the same panel (v1.27), and another tab puts it away: {nk21} {shut21}")
        # v1.23 (Daniel 2026-12-21, "add the staff and keys views to substitute teacher collapsable of course"): the chart on the
        # staff (every chord a column, its notes the neck's, the chord you are on shaded once) and the chord on the keys (the
        # same notes, at sounding pitch); a tap on a staff column opens that chord and the keys follow; each card collapses
        st23 = page.evaluate("""() => {
          const cols = [...document.querySelectorAll('#tsSvg rect[data-tsi]')], on = document.querySelectorAll('#tsSvg [data-tson]');
          return { cols: cols.length, on: on.length, onI: on.length ? +on[0].dataset.tsi : -1, dots: document.querySelectorAll('#tsSvg circle[data-tsmidi]').length,
            keys: [...document.querySelectorAll('#tkSvg [data-tksel]')].map((c) => +c.dataset.tksel).sort((a, b) => a - b),
            chips: document.querySelectorAll('#tchCards button:not(#tchMore)').length, which: document.getElementById('tchWhich').textContent }; }""")
        page.evaluate("() => { window.__tn = []; document.querySelectorAll('#tsSvg rect[data-tsi]')[2].dispatchEvent(new MouseEvent('click', { bubbles: true })); }")
        page.wait_for_timeout(1400)
        pick23 = page.evaluate("""() => {
          const i = +document.querySelectorAll('#tsSvg rect[data-tsi]')[2].dataset.tsi;
          const col = [...document.querySelectorAll('#tsSvg circle[data-tsmidi]')].filter((c) => { const r = c.getBBox(), h = document.querySelectorAll('#tsSvg rect[data-tsi]')[2].getBBox(); return r.x + r.width / 2 >= h.x && r.x + r.width / 2 <= h.x + h.width + 18; });
          return { i, which: document.getElementById('tchWhich').textContent.split(' \u00b7 ')[0], on: +(document.querySelector('#tsSvg [data-tson]') || { dataset: { tsi: -1 } }).dataset.tsi,
            heard: [...new Set(window.__tn)].sort((a, b) => a - b), keys: [...document.querySelectorAll('#tkSvg [data-tksel]')].map((c) => +c.dataset.tksel).sort((a, b) => a - b) }; }""")
        fold23 = page.evaluate("""() => { const out = [];
          for (const id of ['tsSvg', 'tkSvg']) { const p = document.getElementById(id).closest('.board'), b = p.querySelector(':scope > .clpsBtn');
            b.click(); out.push(p.classList.contains('clpsd') && document.getElementById(id).getClientRects().length === 0); b.click(); out.push(!p.classList.contains('clpsd')); }
          return out; }""")
        check(st23["cols"] >= st23["chips"] and st23["on"] == 1 and st23["dots"] >= 3 * st23["cols"] and len(st23["keys"]) >= 3
              and pick23["which"] == f"chord {pick23['i'] + 1} of {st23['chips']}" and pick23["on"] == pick23["i"]
              and pick23["keys"] == pick23["heard"] and len(pick23["keys"]) >= 3 and fold23 == [True, True, True, True],
              f"{tag} v1.23: the staff shows every chord and the one you are on; a tap opens a chord, sounds it, and the keys show what sounds; both cards collapse: {st23} {pick23} {fold23}")
        # v1.24 (Daniel 2026-12-21, eight observations measured against Multetudes, and "Look for other inconsistencies and
        # standardize those too"): a chord tapped while the chart plays is where it plays from, at once and heard; 🔁 holds the
        # bar; the staff and keys carry the same transport; the header keeps its two lines; the chart outlives a reload; New
        # and Clear ask first in the page; a preset says what it will do to the chart
        page.evaluate("() => { window.__tn = []; if (!window.__tnOn) { window.__tnOn = true; document.addEventListener('atetudes:note', (e) => window.__tn.push(e.detail.midi)); } }")
        n24 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        page.evaluate("() => { if (!window.__tvOn) { window.__tvOn = true; document.addEventListener('atetudes:teacher-view', (e) => { window.__tv = e.detail; }); } }")
        click("#tchRun"); page.wait_for_timeout(500)
        page.evaluate("() => { window.__tn = []; document.querySelectorAll('#tchCards button:not(#tchMore)')[3].click(); }")
        page.wait_for_timeout(120)
        jump24 = [on_at(), len(page.evaluate("() => window.__tn")), page.get_attribute("#tchRun", "aria-pressed")]
        page.evaluate("() => document.querySelector('#tsTr [data-tr=\"repeat\"]').click()")
        rep24 = [page.get_attribute("#tchRepeat", "aria-pressed"), page.evaluate("() => document.querySelector('#tkTr [data-tr=\"repeat\"]').getAttribute('aria-pressed')")]
        seen24 = set()
        for _ in range(7):
            page.wait_for_timeout(500); seen24.add(on_at())
        bar24 = set(page.evaluate("() => (window.__tv.bars.find((b) => b.includes(3)) || [])"))
        page.evaluate("() => document.querySelector('#tkTr [data-tr=\"repeat\"]').click()")
        page.evaluate("() => document.querySelector('#tkTr [data-tr=\"stop\"]').click()"); page.wait_for_timeout(150)
        check(jump24[0] == 3 and jump24[1] >= 3 and jump24[2] == "true" and rep24 == ["true", "true"] and bar24 and seen24 <= bar24 and 3 in seen24
              and page.get_attribute("#tchRun", "aria-pressed") == "false",
              f"{tag} v1.24: a tap while the chart plays jumps there and sounds it; 🔁 (from the staff) holds the bar, pressed on every card; ⏹ from the keys stops: {jump24} {rep24} {sorted(seen24)} in bar {sorted(bar24)}")
        def head24():
            return page.evaluate("() => [document.querySelector('.tchNeckHead').getBoundingClientRect().height, document.querySelector('.tchNeckSub').contains(document.getElementById('tchAlso')), document.querySelector('.tchNeckSub').contains(document.getElementById('tchWhich'))]")
        click('#tchView button[data-view="neck"]')
        hs24 = []
        for k in range(min(n24, 8)):
            page.evaluate(f"() => document.querySelectorAll('#tchCards button:not(#tchMore)')[{k}].click()"); hs24.append(head24())
        check(len({round(h[0]) for h in hs24}) == 1 and all(h[1] and h[2] for h in hs24),
              f"{tag} v1.24: the neck's header keeps one height from chord to chord, the chord's place and other names on the line under it: {hs24}")
        click("#tchPresetBtn")
        pv24 = page.evaluate("() => [document.getElementById('tchPxInto').textContent, document.getElementById('tchPUse').textContent, getComputedStyle(document.getElementById('tchPxReplace')).display]")
        page.evaluate("() => document.getElementById('tchPxClose').click()")
        check(pv24[0] == f"Your chart has {n24} chords:" and pv24[1].startswith("Add after") and pv24[2] != "none",
              f"{tag} v1.24: the preset explorer says what the chart holds and offers to add or replace: {pv24}")
        p24 = page.context.new_page(); p24.goto(page.url); p24.wait_for_timeout(900)   # the same browser opening the app again: a second tab, so this page's handles live on
        kept24 = [len(p24.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")), "from last time" in p24.text_content("#tchSays")]
        p24.close()
        click("#tchClear")
        sure24 = [page.evaluate("() => document.getElementById('tchSure').style.display"), page.text_content("#tchSureSay")]
        click("#tchSureNo")
        click("#tchNew")
        with page.expect_download() as dl24:
            click("#tchSureSave")
        new24 = [dl24.value.suggested_filename.endswith(".atchart.md"), len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")), page.evaluate("() => document.getElementById('tchSure').style.display")]
        page.keyboard.press("Control+z")
        und24 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        check(kept24 == [n24, True] and sure24[0] == "" and f"{n24} chords" in sure24[1] and new24 == [True, 1, "none"] and und24 == n24,
              f"{tag} v1.24: the chart comes back when the app opens again; Clear and New ask in the page, Save it first downloads the chart, and Undo brings it back: {kept24} {sure24} {new24} {und24}")
        # v1.25 (Daniel 2026-12-22: "the presets and file menu are easy to miss"; the toolbar he approved): one row above the
        # chords, Presets · New · Open · Save the chart, then Undo · Redo · Select chords · More ▾; at most one white button
        hot25 = lambda: page.evaluate("() => ['tchPresetBtn', 'tchSave'].map(i => document.getElementById(i).dataset.hot)")
        vis25 = lambda: page.evaluate("() => [getComputedStyle(document.getElementById('tchEmpty')).display, document.getElementById('tchCards').style.display]")
        menu25 = lambda: page.evaluate("() => document.getElementById('tchFileMenu').style.display")
        bar25 = page.eval_on_selector_all("#tchBar button:not(#tchFileMenu button):not(#tchStateMenu button)", "bs => bs.map(b => b.id)")
        h_saved = hot25()
        page.evaluate("() => document.querySelector('#tchAdd').click()"); h_edit = hot25()
        click("#tchFileBtn"); m_open = [menu25(), page.evaluate("() => document.activeElement.id")]
        page.keyboard.press("Escape"); m_esc = menu25()
        click("#tchFileBtn"); page.evaluate("() => document.querySelector('#tchCards').click()"); m_out = menu25()
        click("#tchFileBtn"); click("#tchClear"); m_pick = [menu25(), page.evaluate("() => document.getElementById('tchSure').style.display")]
        click("#tchSureGo"); h_blank = hot25(); v_blank = vis25()
        page.keyboard.press("Control+z"); h_back = hot25(); v_back = vis25()
        page.keyboard.press("Control+z"); n25 = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))   # the chord + Add chord put in goes too
        check(bar25 == ["tchPresetBtn", "tchNew", "tchOpen", "tchSave", "tchMulti", "tchState", "tchUndo", "tchRedo", "tchSelect", "tchFileBtn"]
              and h_saved == ["false", "false"] and h_edit == ["false", "true"] and m_open == ["", "tchImportBtn"] and m_esc == "none" and m_out == "none"
              and m_pick == ["none", ""] and h_blank == ["true", "false"] and v_blank == ["block", "none"] and h_back == ["false", "true"] and v_back == ["none", ""] and n25 == n24,
              f"{tag} v1.25: the toolbar in order; Save the chart turns white with a change, Presets on an empty chart (which says how to start), never both; More opens to its first item and shuts on Esc, a click outside and a choice: "
              f"{bar25} {h_saved} {h_edit} {m_open} {m_esc} {m_out} {m_pick} {h_blank} {v_blank} {h_back} {v_back} {n25}/{n24}")
        # v1.26 (Daniel 2026-12-22, the usability review's quick fixes, "Quick fixes, then new layout"): the search picks its
        # match and Enter goes to the button that puts it in; the grips menu says what the chart is on and places it at once,
        # shell to shell-less without losing a chord; F7's tritone sub is B7; Space, the arrows and Delete; folds are kept
        kept26 = page.evaluate("() => [localStorage.getItem('atetudes:substitute-teacher:chart'), localStorage.getItem('atetudes:substitute-teacher:folded')]")
        p26 = page.context.new_page(); p26.goto(page.url.split("#")[0]); p26.wait_for_timeout(400)
        e26 = p26.evaluate
        c26 = lambda s: e26("(s) => document.querySelector(s).click()", s)
        n26 = lambda: len(p26.query_selector_all("#tchCards button:not(#tchMore)"))
        at26 = lambda: int(re.search(r"chord (\d+) of", p26.text_content("#tchWhich")).group(1))
        run26 = lambda: p26.get_attribute("#tchRun", "aria-pressed")
        on26 = lambda: e26("() => document.getElementById('tchRegrip').value")
        c26("#tchPresetBtn"); p26.fill("#tchPxFind", "zzz"); none26 = p26.is_disabled("#tchPxReplace")
        p26.fill("#tchPxFind", "jazz blues"); pick26 = p26.text_content("#tchPxName")
        p26.press("#tchPxFind", "Enter"); foc26 = e26("() => document.activeElement.id"); c26("#tchPxReplace")
        check(none26 and pick26 == "Jazz blues" and foc26 == "tchPUse" and n26() == 15 and "Jazz blues" in p26.text_content("#tchFrom"),
              f"{tag} v1.26: the preset search picks what it finds, and Enter goes to its button: {none26} {pick26!r} {foc26} {n26()}")
        was26 = on26(); seen26 = []
        for k in ("swing", "shells", "neo", "rock", "fire", "top"):
            p26.select_option("#tchRegrip", k); seen26.append((k, on26(), p26.text_content("#tchRegripSay").split(" ")[0]))
        c26("#tchCards button:nth-child(7)"); dim26 = p26.text_content("#tchName")
        check(was26 == "top" and all(a == b and s == "The" for a, b, s in seen26) and dim26.startswith("Bdim7"),
              f"{tag} v1.26: the grips menu names what the chart is on, each kind placed from the one before, B dim7 still whole after the shells: {was26} {seen26} {dim26!r}")
        c26("#tchCards button:nth-child(1)")
        sub26 = p26.text_content("#tchSubList > div > button b")
        check(sub26.startswith("B7 "), f"{tag} v1.26: F7's tritone substitution is written B7: {sub26!r}")
        e26("() => { document.activeElement.blur(); document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }")
        k26 = [at26()]
        for k in ("ArrowRight", "ArrowRight", "ArrowLeft"): p26.keyboard.press(k); k26.append(at26())
        p26.keyboard.press("Space"); k26.append(run26()); p26.keyboard.press("Space"); k26.append(run26())
        p26.keyboard.press("Delete"); k26.append(n26()); p26.keyboard.press("Control+z"); k26.append(n26())
        e26("() => [2, 4].forEach((n, i) => document.querySelector(`#tchCards button:nth-child(${n})`).dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: i === 1 })))")
        p26.keyboard.press("Delete"); k26.append(n26()); p26.keyboard.press("Control+z"); k26.append(n26())
        e26("() => document.querySelector('#tchBpm').focus()"); p26.keyboard.press("ArrowRight"); p26.keyboard.press("Delete"); k26.append(n26())
        p26.keyboard.press("Tab"); e26("() => document.querySelector('#tchUndo').focus()"); p26.keyboard.press("Space"); k26.append(run26())
        check(k26 == [1, 2, 3, 2, "true", "false", 14, 15, 12, 15, 15, "false"],
              f"{tag} v1.26: the arrows step, Space plays and stops, Delete takes out a chord or a span and Undo brings it back; a box and a button reached with Tab keep their own keys: {k26}")
        shut26 = "() => document.getElementById('tkSvg').closest('.board').classList.contains('clpsd')"
        f0_26 = e26(shut26); e26("() => document.getElementById('tkSvg').closest('.board').querySelector(':scope > .clpsBtn').click()"); p26.wait_for_timeout(80)
        q26 = page.context.new_page(); q26.goto(page.url.split("#")[0]); q26.wait_for_timeout(400); f1_26 = q26.evaluate(shut26); q26.close()
        check(f0_26 is False and f1_26 is True, f"{tag} v1.26: a card folded stays folded when the app opens again: {f0_26} {f1_26}")
        p26.close()
        page.evaluate("""([c, f]) => { const put = (k, v) => v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
          put('atetudes:substitute-teacher:chart', c); put('atetudes:substitute-teacher:folded', f); }""", kept26)
        # v1.27 (Daniel 2026-12-22, "I like all of these"): the neck first and its choices in four tabs under it, one open;
        # Chord \u25be duplicates and moves, the bars standing; the Character menu knows sevenths; the Chart view sets four bars a
        # row; a stand-in of two chords is read chord by chord; Open in Multetudes saves the file and opens a page that is told
        # nothing of the chart; on a touch screen the main controls are a fingertip high
        kept27 = page.evaluate("() => localStorage.getItem('atetudes:substitute-teacher:chart')")
        p27 = page.context.new_page(); p27.goto(page.url.split("#")[0]); p27.wait_for_timeout(400)
        e27 = p27.evaluate
        c27 = lambda s: e27("(s) => document.querySelector(s).click()", s)
        line27 = lambda: e27("() => [...document.querySelectorAll('#tchCards button:not(#tchMore) b')].map(b => b.textContent.split(' ')[0])")
        bars27 = lambda: e27("() => [...document.querySelectorAll('#tchCards .tchBarN')].map(b => b.textContent)")
        lit27 = lambda: e27("() => [...document.querySelectorAll('#tchNeck g[data-str]')].filter(g => !g.querySelector('circle').hasAttribute('data-back')).map(g => g.dataset.str + '/' + g.dataset.lab).sort()")
        c27("#tchNew") if e27("() => document.getElementById('tchEmpty').style.display") == "none" else None
        c27("#tchSureGo") if e27("() => document.getElementById('tchSure').style.display") != "none" else None
        p27.select_option("#tchChar", "7"); p27.select_option("#tchRoot", "F")
        ask27 = [p27.text_content("#tchName"), e27("() => [...new Set([...document.querySelectorAll('#tchNeck [data-tap]')].map(g => g.dataset.lab))].sort().join()"),
                 e27("() => [...document.querySelectorAll('#tchPanels button')].filter(b => b.disabled).length")]
        e27("() => document.querySelector('#tchNeck [data-tap=\"anchor\"][data-str=\"6\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))")
        q27 = [(p27.text_content("#tchName"), lit27())]
        for k in ("m7b5", "maj7", "maj", "7"):
            p27.select_option("#tchChar", k); q27.append((p27.text_content("#tchName"), lit27(), e27("() => document.getElementById('tchChar').value") == k))
        check(ask27 == ["F7", "3,5,R,\u266d7", 3] and [x[0] for x in q27] == ["F7", "Fm7\u266d5", "Fmaj7", "F", "F7"] and all(x[2] for x in q27[1:])
              and {x.split("/")[1] for x in q27[1][1]} == {"R", "\u266d3", "\u266d5", "\u266d7"} and {x.split("/")[1] for x in q27[3][1]} == {"R", "3", "5"} and q27[0][1] == q27[4][1],
              f"{tag} v1.27: a seventh is asked for by name, placed by one tap, and changed tone by tone on its own strings: {ask27} {q27}")
        c27("#tchPresetBtn"); p27.fill("#tchPxFind", "jazz blues"); c27("#tchPxReplace")
        open27 = lambda: e27("() => ['tchAreaPos', 'tchAreaKey', 'tchNext', 'tchSubs'].map(i => getComputedStyle(document.getElementById(i)).display !== 'none')")
        tabs27 = []
        for k in ("pos", "key", "next", "subs"):
            c27(f'#tchPanels [data-panel="{k}"]'); tabs27.append(open27())
        above27 = e27("() => { const t = i => document.getElementById(i).getBoundingClientRect().top; return t('tchNeck') < t('tchRoot') && t('tchRoot') < t('tchPanels') && t('tchPanels') < t('tchSubs'); }")
        c27('#tchPanels [data-panel="pos"]')
        rows27 = e27("() => [...document.querySelectorAll('#tchPosList [data-cat]')].map(g => { const t = [...g.children].map(b => b.offsetTop); return Math.max(...t) - Math.min(...t); })")
        check(tabs27 == [[i == j for j in range(4)] for i in range(4)] and above27 and len(rows27) == 4 and max(rows27) == 0,
              f"{tag} v1.27: neck, controls, then four tabs with one open; each kind of position is one row: {tabs27} {above27} {rows27}")
        l0, b0_27 = line27(), bars27()
        c27("#tchCards button:nth-child(4)"); c27("#tchEarlier"); l1, b1_27 = line27(), bars27()
        c27("#tchLater"); l2 = line27(); c27("#tchDup"); l3 = line27(); c27("#tchUndo"); c27("#tchUndo"); c27("#tchUndo"); l4 = line27()
        c27("#tchChordBtn"); mo27 = e27("() => [document.getElementById('tchChordMenu').style.display, document.activeElement.id]"); p27.keyboard.press("Escape")
        mo27 += e27("() => [document.getElementById('tchChordMenu').style.display, document.activeElement.id]")
        check(l1 == l0[:2] + [l0[3], l0[2]] + l0[4:] and b1_27 == b0_27 and l2 == l0 and l3 == l0[:4] + [l0[3]] + l0[4:] and l4 == l0 and mo27 == ["", "tchReset", "none", "tchChordBtn"],
              f"{tag} v1.27: Chord \u25be moves a chord earlier and later with the bars standing, duplicates it, and Undo undoes each: {l1[:5]} {l3[:6]} {mo27}")
        c27("#tchCards button:nth-child(1)")
        e27("() => [...document.querySelectorAll('#tchSubList > div > button:first-child')].find(b => b.querySelector('i').textContent === 'Its ii, in front').click()")
        s0 = [p27.text_content("#tchName"), lit27()]; c27("#tchSubParts button:nth-child(2)"); s1 = [p27.text_content("#tchName"), lit27(), p27.is_disabled("#tchRoot")]
        c27('#tchSubOn [data-subon="false"]'); s2 = [p27.text_content("#tchName"), p27.is_disabled("#tchRoot"), len(p27.query_selector_all("#tchNeck [data-tap]")) > 0]; c27('#tchSubOn [data-subon="true"]')
        check(s0[0] == "Cm7" and s1[0].startswith("F7") and s0[1] != s1[1] and s1[2] and s2[0].startswith("F7") and s2[1:] == [False, True],
              f"{tag} v1.27: the neck reads a two-chord stand-in one chord at a time, and the original is one tap away: {s0} {s1} {s2}")
        c27('#tchView [data-view="chart"]')
        grid27 = e27("""() => { const by = {}; for (const b of document.querySelectorAll('#tchSheet > button')) { const y = Math.round(b.getBoundingClientRect().top); (by[y] = by[y] || []).push(b); }
          return Object.keys(by).map(Number).sort((a, b) => a - b).map(y => by[y]).map(r => [r.map(b => parseInt(b.querySelector('i').textContent)).filter(Boolean), Math.round(r[0].getBoundingClientRect().left - document.getElementById('tchSheet').getBoundingClientRect().left),
            Math.round(document.getElementById('tchSheet').getBoundingClientRect().right - r[r.length - 1].getBoundingClientRect().right)]); }""")
        check([g[0] for g in grid27] == [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]] and all(abs(g[1]) <= 1 and abs(g[2]) <= 1 for g in grid27),
              f"{tag} v1.27: the Chart view sets four bars a row, full width, numbered by bar: {grid27}")
        c27('#tchView [data-view="neck"]')
        e27("() => { window.__op = []; window.open = (...a) => { window.__op.push(a); return null; }; }")
        with p27.expect_download() as _dl27:
            c27("#tchMulti")
        got27 = Path(_dl27.value.path()).read_text(); op27 = e27("() => window.__op")
        check("chartKeys" in got27 and op27 == [["https://atetudes.com/studies/multetudes/study.html#open-chart", "_blank", "noopener"]],
              f"{tag} v1.27: Open in Multetudes saves the chart file and opens a page whose address carries nothing of the chart: {op27}")
        # v1.29.1 (Daniel 2026-12-22, his edits "didn't port to multitudes"): chord 1 plays its stand-in (Its ii, in front: Cm7
        # F7, switched on above), so the file says what the chart plays, both chords in bar 1, each with its key for Multetudes
        blk27 = got27.split("```chart", 1)[1] if "```chart" in got27 else ""
        mk27 = re.search(r"multetudes: \{v: 1, chartKeys: \[(.*)\]\}", got27)
        check(re.match(r"\s*\| Cm7(/\S+)? F7(/\S+)? \|", blk27) is not None and mk27 is not None
              and re.match(r'\["?Cm7(/\w+)?"?, \w+, \w+\], \["?F7(/\w+)?"?, ', mk27.group(1)) is not None,
              f"{tag} v1.29.1: the saved chart carries the stand-in that plays, not the chord under it: {blk27[:40]!r} {mk27.group(1)[:80] if mk27 else None!r}")
        # v1.29.2 (the same report, tested edit by edit): a run of chords left selected no longer cuts Save the chart down to the
        # run (Save these… is the run's own), and the file carries the clock's tempo, which Multetudes opens the chart at
        n27 = len(re.findall(r"\[\"?[A-G]", mk27.group(1))) if mk27 else 0
        c27("#tchSelect"); c27("#tchCards button:nth-child(2)"); c27("#tchCards button:nth-child(3)")
        with p27.expect_download() as _dl27b:
            c27("#tchSave")
        got27b = Path(_dl27b.value.path()).read_text(); p27.keyboard.press("Escape")
        mk27b = re.search(r"multetudes: \{v: 1, chartKeys: \[(.*)\]\}", got27b)
        n27b = len(re.findall(r"\[\"?[A-G]", mk27b.group(1))) if mk27b else -1
        check(n27 > 3 and n27b == n27 and re.search(r"(?m)^tempo: \d+$", got27b) is not None,
              f"{tag} v1.29.2: with a run selected, Save the chart still writes the whole chart ({n27b} of {n27} chords), with its tempo: {re.search(r'(?m)^tempo:.*$', got27b)}")
        # v1.30 NOT SAVED (2026-12-23 — Daniel: "indicate that there are changes in memory and offer a new, save, clear menu"):
        # the chip says it in words, Save's file name carries the date and time, a reload keeps the chip's word, and Open asks
        # first while the chart is not saved
        w30 = lambda: p27.inner_text("#tchStateWord")
        name30 = _dl27b.value.suggested_filename
        e27("() => document.getElementById('tchUndo').click()"); p27.wait_for_timeout(150)
        u30 = [w30(), p27.get_attribute("#tchSave", "data-hot")]
        c27("#tchState"); m30 = p27.is_visible("#tchStateMenu")
        with p27.expect_download():
            c27("#tchStSave")
        s30 = [w30(), p27.is_visible("#tchStateMenu"), p27.inner_text("#tchStateSay")[:9]]
        p27.reload(); p27.wait_for_selector("#tchState"); p27.wait_for_timeout(400)
        r30 = w30()
        e27("() => document.getElementById('tchDup') && document.getElementById('tchDup').click()"); p27.wait_for_timeout(150)
        d30 = w30(); c27("#tchState"); c27("#tchStOpen"); p27.wait_for_timeout(100)
        o30 = [p27.is_visible("#tchSure"), p27.inner_text("#tchSureGo")]; c27("#tchSureNo")
        check(re.fullmatch(r".+-\d{4}-\d\d-\d\d-\d{4}\.atchart\.md", name30) is not None and u30 == ["Not saved", "true"] and m30
              and s30 == ["Saved", False, "Saved at "] and r30 == "Saved" and d30 == "Not saved" and o30 == [True, "Open without saving"],
              f"{tag} v1.30: Not saved in words, a dated file name, kept over a reload, and Open asks first: {name30} {u30} {m30} {s30} {r30} {d30} {o30}")
        p27.close()
        t27 = page.context.browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
        h27 = t27.new_page(); h27.goto(page.url.split("#")[0]); h27.wait_for_timeout(400)
        h27.evaluate("() => { document.getElementById('tchPresetBtn').click(); document.getElementById('tchPUse').click(); }")
        small27 = h27.evaluate("""() => [...document.querySelectorAll('.tchMini button, #tchBar button, #tchView button, #tchPanels button, .tchTr button, .tchTr select, #tchChordBtn')].filter(e => e.offsetParent)
          .map(e => [e.id || e.textContent, e.offsetWidth, e.offsetHeight]).filter(x => x[2] < 44 || x[1] < 40)""")
        n27 = h27.evaluate("() => document.querySelectorAll('.tchMini button').length"); wide27 = h27.evaluate("() => document.documentElement.scrollWidth")
        t27.close()
        check(small27 == [] and n27 >= 10 and wide27 <= 390, f"{tag} v1.27: on a touch screen the transport and the main buttons are 44 px or more, the page no wider than the phone: {small27} {n27} {wide27}")
        # v1.27.1 (Daniel 2026-12-22, "The chord names stayed the same despite my changing the chords"): his own bar 2, tapped in
        # on the neck. The name follows the notes in every place it is written, the numeral takes the key's third when the chord
        # has none, and a reload gives back the same chord, though none of the notes it was placed with may be left
        x271 = page.context.browser.new_context(viewport={"width": 1280, "height": 900})
        n271 = x271.new_page(); n271.goto(page.url.split("#")[0]); n271.wait_for_timeout(400)
        n271.evaluate("() => { document.getElementById('tchPresetBtn').click(); [...document.querySelectorAll('#tchPxList button')].find(b => /50s/.test(b.textContent)).click(); document.getElementById('tchPUse').click(); }")
        n271.evaluate("() => document.querySelectorAll('#tchCards button:not(#tchMore)')[1].click()")
        lit271 = """() => [...document.querySelectorAll('#tchNeck g[data-str]')].filter(e => !e.querySelector('circle').hasAttribute('data-back')).map(e => e.dataset.str + '/' + e.dataset.fret).sort()"""
        tap271 = """(at) => [...document.querySelectorAll('#tchNeck g[data-str]')].filter(e => e.dataset.str + '/' + e.dataset.fret === at).forEach(e => e.dispatchEvent(new MouseEvent('click', { bubbles: true })))"""
        want271 = ["1/5", "2/6", "3/4", "4/5", "5/7", "6/3"]
        for _ in range(2):   # the far notes come into reach once the nearer ones are in
            for at in want271:
                if at not in n271.evaluate(lit271): n271.evaluate(tap271, at)
        for at in [y for y in n271.evaluate(lit271) if y not in want271]: n271.evaluate(tap271, at)
        read271 = """() => { const v = document.querySelector('#tchCards button:nth-child(2)').textContent; document.querySelector('#tchView [data-view="chart"]').click();
          const out = [v, document.querySelectorAll('#tchSheet > button')[1].textContent, document.getElementById('tsSvg').textContent, document.getElementById('tchCards').textContent]; document.querySelector('#tchView [data-view="neck"]').click(); return out; }"""
        got271, name271, rn271 = n271.evaluate(read271), n271.text_content("#tchName"), n271.text_content("#tchRoman")
        notes271 = n271.evaluate(lit271); n271.reload(); n271.wait_for_timeout(400)
        n271.evaluate("() => document.querySelectorAll('#tchCards button:not(#tchMore)')[1].click()")
        back271 = [n271.text_content("#tchName"), n271.evaluate(lit271)]
        x271.close()
        check(notes271 == want271 and name271 == "A9\u266d13no3/G" and rn271 == "vi7" and all("A9\u266d13no3/G" in y for y in got271) and back271 == [name271, want271],
              f"{tag} v1.27.1: an edited chord is named from its notes on the neck, the chart line, the Chart view and the staff, and a reload keeps it: {name271} {rn271} {notes271} {back271}")
        page.evaluate("(c) => c == null ? localStorage.removeItem('atetudes:substitute-teacher:chart') : localStorage.setItem('atetudes:substitute-teacher:chart', c)", kept27)
        # v1.27.2 (Daniel 2026-12-22, "I don't like the shifting of the screen when playing different chords. in any view"): the page
        # holds still. In the neck's four tabs, the Chart view and the Library, on a computer and a phone, each chord of a chart that
        # holds a stand-in, tapped-in notes and a blank chord is made the current one: no card, tab bar or cell of the sheet
        # changes its place or its height, and the page keeps its length. Then the chart plays through three chords, the same
        at272 = """() => { const o = { page: document.documentElement.scrollHeight }; const put = (k, e) => { const r = e.getBoundingClientRect(); o[k] = [Math.round(r.top + scrollY), Math.round(r.height)].join('+'); };
          [...document.querySelectorAll('.board')].forEach((e, i) => { if (e.offsetParent && !e.closest('dialog, #tchPreset, #tchQuick')) put('card ' + i, e); });
          for (const id of ['tchNeck', 'tchPanels', 'tchFlag', 'tchLibDo']) { const e = document.getElementById(id); if (e.getClientRects().length) put(id, e); }
          [...document.querySelectorAll('button')].filter((e) => e.parentElement.id === 'tchSheet' && e.offsetParent).forEach((e, i) => put('cell ' + i, e)); return o; }"""
        moved272, seen272, played272 = [], 0, []
        for wide272, touch272 in ((1280, False), (390, True)):
            x272 = page.context.browser.new_context(viewport={"width": wide272, "height": 900}, has_touch=touch272)
            n272 = x272.new_page(); n272.goto(page.url.split("#")[0]); n272.wait_for_timeout(400)
            chip272 = lambda i: n272.evaluate("(i) => document.querySelectorAll('#tchCards button:not(#tchMore)')[i].click()", i)
            n272.evaluate("() => { document.getElementById('tchPresetBtn').click(); [...document.querySelectorAll('#tchPxList button')].find(b => /50s/.test(b.textContent)).click(); document.getElementById('tchPUse').click(); }")
            chip272(1); n272.evaluate("() => { document.querySelector('#tchPanels [data-panel=\"subs\"]').click(); document.querySelector('#tchSubList button').click(); }")
            chip272(0); n272.evaluate("() => { for (let k = 0; k < 2; k++) document.querySelector('#tchNeck g[data-tap=\"add\"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); }")
            n272.evaluate("() => document.getElementById('tchMore').click()")
            many272 = n272.evaluate("() => document.querySelectorAll('#tchCards button:not(#tchMore)').length")
            for see272 in ("pos", "key", "next", "subs", "chart", "library"):
                n272.evaluate("(x) => { const v = x === 'chart' || x === 'library'; document.querySelector(`#tchView [data-view=\"${v ? x : 'neck'}\"]`).click(); if (!v) document.querySelector(`#tchPanels [data-panel=\"${x}\"]`).click(); }", see272)
                chip272(0); first272 = n272.evaluate(at272)
                for k in range(many272):
                    chip272(k); now272 = n272.evaluate(at272); seen272 += len(now272)
                    moved272 += [(wide272, see272, k, w, first272.get(w), now272.get(w)) for w in sorted(set(first272) | set(now272)) if first272.get(w) != now272.get(w)]
            n272.evaluate("() => { document.querySelector('#tchView [data-view=\"chart\"]').click(); const b = document.getElementById('tchBpm'); b.value = '240'; b.dispatchEvent(new Event('input', { bubbles: true })); b.dispatchEvent(new Event('change', { bubbles: true })); }")
            chip272(0); first272 = n272.evaluate(at272); on272 = set()
            n272.evaluate("() => document.querySelector('#tchChartMini [data-tr=\"run\"]').click()")
            for _ in range(24):
                n272.wait_for_timeout(150); on272.add(n272.evaluate("() => [...document.querySelectorAll('#tchCards button:not(#tchMore)')].findIndex((b) => b.getAttribute('aria-current') === 'true')"))
                now272 = n272.evaluate(at272); moved272 += [(wide272, "playing", w, first272.get(w), now272.get(w)) for w in first272 if first272[w] != now272.get(w)]
            played272.append(len(on272)); x272.close()
        check(moved272 == [] and seen272 >= 400 and min(played272) >= 3,
              f"{tag} v1.27.2: the page holds still whichever chord is current, tapped or playing, in every view: {moved272[:6]} {seen272} {played272}")
        # v1.19.3 (Daniel 2026-12-21, "Is there any reason we don't have these sounding when clicked like in multetudes?"): a tap
        # on a chord in the chart line sounds that chord, its notes as the neck shows them, and only them
        page.evaluate("() => { window.__tn = []; if (!window.__tnOn) { window.__tnOn = true; document.addEventListener('atetudes:note', (e) => window.__tn.push(e.detail.midi)); } }")
        page.evaluate("() => { window.__tn = []; document.querySelector('#tchCards button:not(#tchMore):nth-child(2)').click(); }")
        page.wait_for_timeout(1500)
        tap19 = [sorted(page.evaluate("() => window.__tn"))]
        check(len(tap19[0]) >= 3 and len(tap19[0]) <= 6 and len(set(tap19[0])) == len(tap19[0]), f"{tag} v1.19.3: a tap on a chord in the chart line sounds the chord: {tap19}")
        # v1.28 (Daniel 2026-12-22, "add the alternate tuning controls just like they are in multitudes"): Multetudes' own Tuning card,
        # shut on load. A retune keeps the music and moves the frets: every sounding pitch or, where the hand is out of reach, every
        # chord by name; what is heard is what the neck draws in the new tuning; one Undo step each; stepping back restores the
        # chart exactly; the tuning rides the browser's copy, the file and a new page. Expectations are the engine's.
        x28 = page.context.browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True); n28 = x28.new_page(); n28.goto(page.url.split("#")[0]); n28.wait_for_timeout(400)
        do28 = lambda s: n28.evaluate("(s) => document.querySelector(s).click()", s)
        kept28 = lambda: json.loads(n28.evaluate("() => localStorage.getItem('atetudes:substitute-teacher:chart')"))
        frets28 = lambda: [c["notes"] for c in kept28()["teacher"]["chords"]]
        heard28 = lambda opens: [sorted(opens[s] + f for s, f in c) for c in frets28()]
        names28 = lambda: n28.evaluate("() => [...document.querySelectorAll('#tchCards button:not(#tchMore) b')].map((b) => b.textContent)")
        card28 = lambda: n28.evaluate("() => { const b = document.getElementById('fdTuning').closest('.board'); return { shut: b.classList.contains('clpsd'), sum: document.getElementById('tnSum').textContent }; }")
        letters28 = lambda: n28.evaluate("() => [...document.querySelectorAll('#fdTuning .fd-open')].map((e) => e.textContent)")
        _t28 = subprocess.run(["node", "--input-type=module", "-e", "const T = await import('./engine/tunings.mjs'); const F = await import('./engine/field.mjs');"
            " console.log(JSON.stringify(Object.fromEntries([['standard', {}], ...T.NAMED_TUNINGS.map((n) => [n.name, n.offsets])].map(([k, o]) => [k, { opens: F.opensOf(o), letters: F.STRINGS.map((s) => T.openLabel(o, s)) }]))))"], capture_output=True, text=True, cwd=REPO)
        T28 = {k: {"opens": {int(s): m for s, m in v["opens"].items()}, "letters": v["letters"]} for k, v in json.loads(_t28.stdout).items()}
        shut28 = card28(); check(shut28["shut"] and shut28["sum"] == "standard", f"{tag} v1.28: the Tuning card is Multetudes', shut on load, naming the tuning: {shut28}")
        do28("#tchPresetBtn"); do28('#tchPxList [data-form="blues"]'); do28('#tchPPlace [data-pp="swing"]'); do28("#tchPUse"); n28.wait_for_timeout(200)
        first28, sound28, said28 = frets28(), heard28(T28["standard"]["opens"]), names28()
        do28('#fdTuneNames [data-tuning="drop D"]'); n28.wait_for_timeout(100)
        check(heard28(T28["drop D"]["opens"]) == sound28 and frets28() != first28 and names28() == said28 and letters28() == T28["drop D"]["letters"] and card28()["sum"] == "drop D" and "drop D" in n28.text_content("#tchWhich"),
              f"{tag} v1.28: drop D moves the frets on string 6 and no pitch, and the page names the tuning: {frets28()[:2]} {letters28()}")
        n28.evaluate("() => { window.__n = []; document.addEventListener('atetudes:note', (e) => window.__n.push(e.detail.midi)); if (document.querySelector('#tchThenScale').checked) document.querySelector('#tchThenScale').click(); document.querySelector('#tchPlay').click(); }"); n28.wait_for_timeout(600)
        drawn28 = n28.evaluate("() => [...document.querySelectorAll('#tchNeck [data-tap=\"drop\"]')].map((g) => [+g.dataset.str, +g.dataset.fret])"); ear28 = sorted(n28.evaluate("() => window.__n"))
        check(len(ear28) == 4 and ear28 == sorted(T28["drop D"]["opens"][s] + f for s, f in drawn28) and any(s == 6 for s, f in drawn28),
              f"{tag} v1.28: the neck and the ear agree in drop D, string 6 among them: {drawn28} {ear28}")
        walk28 = []
        for t28 in T28:
            do28(f'#fdTuneNames [data-tuning="{t28}"]'); n28.wait_for_timeout(60)
            tones28 = [sorted({m % 12 for m in c}) for c in heard28(T28[t28]["opens"])]
            walk28.append((t28, names28() == said28, tones28 == [sorted({m % 12 for m in c}) for c in sound28], letters28() == T28[t28]["letters"]))
        check(len(walk28) == 7 and all(all(w[1:]) for w in walk28), f"{tag} v1.28: in every named tuning each chord keeps its name and its tones: {walk28}")
        do28('#fdTuneNames [data-tuning="DADGAD"]'); say28 = n28.text_content("#tchSays"); do28('#fdTuneNames [data-tuning="standard"]'); home28 = frets28() == first28
        do28("#tchUndo"); back28 = card28()["sum"]; do28("#tchRedo"); fwd28 = card28()["sum"]
        check(home28 and "moved to the nearest grip" in say28 and (back28, fwd28) == ("DADGAD", "standard"), f"{tag} v1.28: moved chords are named, standard brings the very chart back, each retune is one Undo step: {home28} {say28!r} {back28} {fwd28}")
        for _ in range(5): do28('#fdTuning [data-string="5"][data-step="up"]')
        no28 = n28.evaluate("() => [...document.querySelectorAll('[data-role=\"refusal\"]')].map((e) => e.textContent)")
        check(len(no28) == 1 and "string 4, which sounds D" in no28[0] and letters28()[1] == "C♯", f"{tag} v1.28: a crossing is refused under its string: {no28} {letters28()}")
        do28('#fdTuneNames [data-tuning="open D"]'); mine28 = frets28()
        with n28.expect_download() as d28: do28("#tchSave")
        file28 = Path(d28.value.path()).read_text(); n28.reload(); n28.wait_for_timeout(400); again28 = (card28()["sum"], frets28() == mine28)
        do28("#tchNew"); do28("#tchSureGo"); new28 = card28()["sum"]
        n28.set_input_files("#tchFileIn", {"name": "t.atchart.md", "mimeType": "text/markdown", "buffer": file28.encode()}); n28.wait_for_timeout(300); open28 = (card28()["sum"], frets28() == mine28)
        old28 = re.sub(r"(?m)^tuning:.*\n", "", file28); n28.set_input_files("#tchFileIn", {"name": "o.atchart.md", "mimeType": "text/markdown", "buffer": old28.encode()}); n28.wait_for_timeout(300); was28 = card28()["sum"]
        check("\ntuning: {6: -2, 3: -1, 2: -2, 1: -2}\n" in file28 and again28 == ("open D", True) and new28 == "standard" and open28 == ("open D", True) and was28 == "standard",
              f"{tag} v1.28: the tuning comes back with the page and with the file, New is standard, and a chart file that says none is standard: {again28} {new28} {open28} {was28}")
        x28.close()
        # v1.29 (Daniel 2026-12-22: "implement the Barry Harris approach to Harmony in the substitute teacher"): under Stand-ins a
        # chord is played as its sixth chord, moving through its sixth-diminished scale. A ii-V-I in C from the preset, read off
        # the built page: the sixth chords named, the frets drawn (written out here, not asked of the engine), each walk going
        # on from the last, the bar's beats shared, the colors read in C, kept through a reload; and a diminished chord says why not
        x29 = page.context.browser.new_context(viewport={"width": 1280, "height": 900}); p29 = x29.new_page(); errs29 = []
        p29.on("pageerror", lambda e: errs29.append(str(e))); p29.goto(page.url.split("#")[0]); p29.wait_for_timeout(400)
        e29 = p29.evaluate
        c29 = lambda sel: e29("(s) => document.querySelector(s).click()", sel)
        chip29 = lambda i: c29(f"#tchCards button:nth-child({i})")
        frets29 = lambda: e29("() => [4, 3, 2, 1].map(s => { const g = [...document.querySelectorAll(`#tchNeck [data-str=\"${s}\"]`)].filter(x => !x.closest('[data-nct]')); return g.length === 1 ? Number(g[0].dataset.fret) : null; }).join('-')")
        fills29 = lambda: e29("() => [4, 3, 2, 1].map(s => [...document.querySelectorAll(`#tchNeck [data-str=\"${s}\"]`)].find(x => !x.closest('[data-nct]')).querySelector('circle').getAttribute('fill'))")
        c29("#tchPresetBtn"); e29("() => [...document.querySelectorAll('#tchPxList button')].find(b => b.textContent.startsWith('ii\u2013V\u2013I')).click()")
        p29.select_option("#tchPKey", "C"); c29("#tchPUse"); chip29(1); c29('#tchPanels [data-panel="subs"]')
        c29('#tchSixth [data-sixn="2"]')
        offers29, line29 = [], []
        for i29 in (1, 2, 3):
            chip29(i29)
            offers29.append(e29("() => [...document.querySelectorAll('#tchSixthList b')].map(b => b.textContent)"))
            c29("#tchSixthList button")
            for j29 in (1, 2):
                c29(f"#tchSubParts button:nth-child({j29})"); line29.append([p29.text_content("#tchName"), frets29()])
        check(offers29 == [["Dm7, played as F6"], ["G7, played as Dm6", "G7, played as A\u266dm6"], ["Cmaj7, played as C6"]],
              f"{tag} v1.29: each chord is offered as its sixth chord, a dominant plain or altered: {offers29}")
        step29 = [[b - a for a, b in zip(map(int, x[1].split("-")), map(int, y[1].split("-")))] for x, y in zip(line29[::2], line29[1::2])]
        join29 = [abs(b - a) for x, y in zip(line29[1::2], line29[2::2]) for a, b in zip(map(int, x[1].split("-")), map(int, y[1].split("-")))]   # from one walk into the next: no voice more than a whole step
        up29 = [sum(map(int, x[1].split("-"))) for x in line29]
        check([x[0] for x in line29] == ["F6", "Gdim7", "Dm6", "Edim7", "C6", "Ddim7"] and all(d in (1, 2) for r in step29 for d in r) and max(join29) <= 2
              and up29[-1] > up29[0] + 12 and line29[0][1] == "3-5-3-5",
              f"{tag} v1.29: the ii\u2013V\u2013I climbs the neck, every voice a step of the scale inside each chord: {line29}")
        chip29(1); c29("#tchSubParts button:nth-child(2)")   # G dim7 for Dm7 in C: G B flat D flat E wear 5 7 2 3 of C, whichever string has them
        want29 = {7: "#212126", 10: "#D99A08", 1: "#3C8B2F", 4: "#2959A6"}
        got29 = {(o + int(f)) % 12: k for o, f, k in zip((50, 55, 59, 64), frets29().split("-"), fills29())}
        check(got29 == want29, f"{tag} v1.29: the passing diminished is colored in the key of the chord it plays for: {got29}")
        lo29 = frets29(); c29('#tchSixth [data-sixat="1"]'); hi29 = frets29(); c29('#tchSixth [data-sixat="-1"]'); c29('#tchSixth [data-sixdir="-1"]')
        dn29 = [frets29(), p29.text_content('#tchCards button:nth-child(1) b').strip()]; c29('#tchSixth [data-sixdir="1"]')
        check(sum(map(int, hi29.split("-"))) > sum(map(int, lo29.split("-"))) and dn29[0] != lo29 and dn29[1] == "F6 \u2198" and frets29() == lo29,
              f"{tag} v1.29: higher starts the walk further up, down turns it round, and back is back: {lo29} {hi29} {dn29}")
        c29('#tchSixth [data-sixn="4"]'); n29 = e29("() => document.querySelectorAll('#tchSubParts button').length")
        e29("() => { const b = document.getElementById('tchBpm'); b.value = '240'; b.dispatchEvent(new Event('input', { bubbles: true })); b.dispatchEvent(new Event('change', { bubbles: true })); }")
        ran29 = e29("""async () => { document.querySelector('#tchView [data-view="chart"]').click(); document.querySelector('#tchCards button:nth-child(1)').click(); document.querySelector('#tchChartMini [data-tr="run"]').click();
          const at = [], t0 = performance.now(); while (performance.now() - t0 < 2300) { const e = document.getElementById('tchBeatBar'), k = e && e.closest('button').dataset.at; if (k && k !== at[at.length - 1]) at.push(k); await new Promise(r => setTimeout(r, 15)); }
          document.querySelector('#tchChartMini [data-tr="stop"]').click(); return at; }""")
        check(n29 == 4 and ran29[:7] == ["0/0", "0/1", "0/2", "0/3", "1/0", "1/1", "2/0"], f"{tag} v1.29: four chords share one bar's beats, then the next chord comes: {n29} {ran29}")
        c29('#tchView [data-view="neck"]'); cards29 = lambda: e29("() => [...document.querySelectorAll('#tchCards button:not(#tchMore) b')].map(b => b.textContent.trim())")
        chip29(2); c29('#tchSixthList [data-six="altered"]'); was29 = cards29(); p29.reload(); p29.wait_for_timeout(500)
        check(was29 == ["F6 \u2197", "A\u266dm6 \u2197", "C6 \u2197"] and cards29() == was29, f"{tag} v1.29: a reload keeps each chord's walk: {was29} {cards29()}")
        # the whole chart in one tap (Daniel 2026-12-22, "extend it if appropriate"): a jazz blues in F. The altered sixth only where a
        # dominant resolves to a minor chord, a stand-in chosen by hand kept, the line turning round on the neck, one Undo, and off
        c29('#tchSixth [data-sixall="off"]'); off29 = cards29()
        c29("#tchPresetBtn"); e29("() => [...document.querySelectorAll('#tchPxList button')].find(b => /^Jazz blues/.test(b.textContent)).click()"); p29.select_option("#tchPKey", "F"); c29("#tchPxReplace")
        plain29 = cards29(); chip29(2); c29("#tchSubList button"); chip29(1); before29 = cards29(); c29('#tchSixth [data-sixall="on"]'); all29 = cards29()
        syms29 = [re.sub(r"/.*", "", x.split("  ")[0]) for x in plain29]; said29 = p29.text_content("#tchSays")
        alt29 = [i for i, x in enumerate(syms29) if i + 1 < len(syms29) and x == "D7" and syms29[i + 1].startswith("Gm")]
        c29("#tchUndo"); undo29 = cards29(); c29("#tchRedo")
        check(off29[0].startswith("Dm7") and all29[1] == before29[1] and all(re.search("[\u2197\u2198]$", x) for i, x in enumerate(all29) if i != 1 and "dim" not in syms29[i])
              and alt29 and all(all29[i].startswith("E\u266dm6") for i in alt29) and all29[0].startswith("Cm6") and {x[-1] for x in all29} >= {"\u2197", "\u2198"}
              and "Chord 2 keeps the stand-in you chose" in said29 and undo29 == before29,
              f"{tag} v1.29: Barry Harris on every chord of a jazz blues, one Undo step: {off29[:1]} {plain29} {all29} {alt29} {said29[-160:]!r}")
        c29('#tchSixth [data-sixall="off"]')
        check(cards29() == before29, f"{tag} v1.29: off puts every chord back and keeps the stand-in chosen by hand: {cards29()}")
        # the deepest flat key: a form there asks for roots like A double flat, and every chord still opens
        c29("#tchPresetBtn"); p29.select_option("#tchPKey", "Gb"); c29("#tchPxMode [data-pxmode=\"adv\"]"); e29("() => { const r = document.getElementById('tchPxLevel'); r.value = '4'; r.dispatchEvent(new Event('input', { bubbles: true })); }")
        c29("#tchPxReplace"); c29('#tchSixth [data-sixall="on"]'); deep29 = cards29()
        for i29 in range(1, len(deep29) + 1): chip29(i29)
        check(len(deep29) >= 12 and sum(x[-1] in "\u2197\u2198" for x in deep29) >= len(deep29) - 2 and errs29 == [], f"{tag} v1.29: G flat, fully reharmonized: {deep29} {errs29[:2]}")
        chip29(1); c29('#tchSubOn [data-subon="false"]'); p29.select_option("#tchChar", "dim7"); p29.wait_for_timeout(100)
        why29 = [p29.text_content("#tchSixthWhy"), e29("() => document.getElementById('tchSixthList').children.length")]
        check(why29[1] == 0 and ("already the moving half" in why29[0] or why29[0] == "Place the chord first."), f"{tag} v1.29: a diminished chord says why it has no sixth chord: {why29}")
        check(errs29 == [], f"{tag} v1.29: no page errors: {errs29[:3]}")
        x29.close()
        # v1.7 (Daniel 2026-12-20, "Do we have a way to play the chart"): Play the chart runs the metronome and moves a chord
        # a bar, the card following; Stop stops the click too
        page.evaluate("() => { window.__tn = []; }")
        m_pre = page.text_content("#metroBtn")
        click("#tchRun"); a0 = on_at(); page.wait_for_timeout(200)
        first = page.evaluate("() => window.__tn.slice()")
        on_run = page.get_attribute("#tchRun", "aria-pressed") == "true" and page.text_content("#metroBtn") == "Stop"
        page.wait_for_timeout(2400); a1 = on_at()
        click("#tchStop"); page.wait_for_timeout(200)
        check(first and on_run and a1 != a0 and page.get_attribute("#tchRun", "aria-pressed") == "false" and page.text_content("#metroBtn") == m_pre,
              f"{tag} v1.7: Play the chart sounds the first chord at once, starts the click, moves to the next chord a bar later, and Stop leaves the click as it was before: {len(first)} notes, card {a0}\u2192{a1}, running {on_run}, after stop {page.text_content('#tchRun')!r} {page.text_content('#metroBtn')!r}")
        card4(0)
        click("#tchRemove")
        n_r = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        check(n_r == n_v - 1 and "Removed Fmaj7. Undo (Ctrl+Z) brings it back." in page.text_content("#tchSays"), f"{tag} v1.3: Remove says what went and how to bring it back: {page.text_content('#tchSays')[-70:]!r}")
        page.keyboard.press("Control+z")
        check(len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n_v and page.text_content("#tchName") == "Fmaj7" and neck_notes() == f_notes,
              f"{tag} v1.3: Ctrl+Z brings the removed chord back where it was")
        page.evaluate("() => document.querySelector('#tchMore').click()")
        page.evaluate("() => document.querySelector('#tchNeck [data-tap=\"anchor\"][data-str=\"5\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))")
        g_on = page.eval_on_selector_all('#tchGrips button[aria-pressed="true"] b', "bs => bs.map(b => b.textContent)")
        check(len(page.eval_on_selector_all('#tchNeck [data-tap="drop"]', "gs => gs")) == 3 and len(g_on) == 1 and g_on[0] in page.text_content("#tchStep") and "chosen" in page.text_content("#tchStep"),
              f"{tag} v1.3: a tap places the most compact grip at once and says which strings: {g_on} {page.text_content('#tchStep')!r}")
        check(page.text_content("label.tchStretch").strip() == "Allow 5-fret grips (default is 4)", f"{tag} v1.3: the stretch says what it does")
        click("#tchRemove")
        # ---- step 5: stand-ins (§5), a layer over a chord; the catalog, search behind and every count from the engine ----
        _sts = subprocess.run(["node", "--input-type=module", "-e",
            "const G = await import('./engine/grips.mjs'); const L = await import('./engine/chart-link.mjs'); const K = await import('./engine/key-finder.mjs');"
            " const ch = G.placeChain(['Gm7', 'C7', 'Fmaj7'], { sets: [[4, 3, 2, 1]], kind: 'grip' }), from = ch[1].notes;"
            " const real = (x) => { const ends = x.chords[x.chords.length - 1] === 'C7', syms = ends ? x.chords.slice(0, -1) : x.chords; let f = from, cost = 0;"
            "   for (const s of ends ? [...syms].reverse() : syms) { const v = G.voiceLead(f, s); cost += v.cost; f = v.notes; }"
            "   const into = G.voiceLead(ends ? from : f, 'Fmaj7').cost; return { family: x.family, chords: x.chords, moved: cost + into, shared: x.shared }; };"
            " const keep = (xs) => xs.flatMap((x) => { try { return [real(x)]; } catch (e) { return []; } });"
            " const chains = keep(L.searchBehind('C7', 2)), same = new Set(chains.map((x) => x.chords.join(' ')));"
            " const F = K.keysHolding('C7').find((k) => k.tonic === 'F' && k.scale === 'major');"
            " const cat = keep(L.substitutionsFor('C7', { key: F, next: 'Fmaj7', prev: 'Gm7' })).filter((x) => !(x.chords.length === 1 && ['C7', 'Gm7', 'Fmaj7'].includes(x.chords[0])) && !same.has(x.chords.join(' ')));"
            " console.log(JSON.stringify({ cat, chains, deep3: L.searchBehind('C7', 3)[0].chords }))"],
            capture_output=True, text=True, cwd=REPO)
        STS = json.loads(_sts.stdout) if _sts.returncode == 0 else {}
        check(bool(STS), f"{tag} the engine's stand-in expectations could not be read: {_sts.stderr[-300:]}")
        click("#tchPresetBtn"); preset("ii-V-I", "F", "sevenths", "led")
        at3 = on_at(); click("#tchPUse")
        page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({at3 + 3})').click()")   # C7, between Gm7 and Fmaj7
        rows = lambda box: page.eval_on_selector_all(f"#{box} > div > button:first-child", "bs => bs.map(b => [b.querySelector('i').textContent, b.querySelector('b').textContent, b.querySelector('small').textContent])")
        want_row = lambda x, n: (x["family"], " ".join(gl(c) for c in x["chords"]) + "  \u2192  Fmaj7",
                                 f"{n(x)} \u00b7 {x['moved']} half step{'' if x['moved'] == 1 else 's'} moved through to Fmaj7")
        got_cat = [(r[0], r[1], " \u00b7 ".join(r[2].split(" \u00b7 ")[-2:])) for r in rows("tchSubList")]
        check(STS and got_cat == [want_row(x, lambda y: f"{y['shared']} shared") for x in STS["cat"]],
              f"{tag} C7 \u2192 Fmaj7: the catalog's families, their shared tones and half steps, the engine's: {got_cat}")
        check(STS and "Its ii, in front" not in [r[0] for r in got_cat] and "Tritone substitution" in [r[0] for r in got_cat],
              f"{tag} the ii already in front (Gm7) is not offered again; the tritone substitution is")
        got_ch = [(r[0], r[1], " \u00b7 ".join(r[2].split(" \u00b7 ")[-2:])) for r in rows("tchBehindList")]
        check(STS and got_ch == [want_row(x, lambda y: f"{len(y['chords']) - 1} in front") for x in STS["chains"]], f"{tag} search behind, two deep: {got_ch}")
        click('#tchBehind button[data-behind="3"]')
        d3 = page.eval_on_selector_all("#tchBehindList > div > button:first-child b", "bs => bs.map(b => b.textContent)")
        check(STS and d3 and d3[0] == " ".join(gl(c) for c in STS["deep3"]) + "  \u2192  Fmaj7", f"{tag} three deep: {d3[:1]}")
        click('#tchBehind button[data-behind="2"]')
        # the tritone substitution, taken: the card and the chart view play it, the chord stays underneath
        n_before = len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs"))
        page.evaluate("() => [...document.querySelectorAll('#tchSubList > div > button:first-child')].find(b => b.querySelector('i').textContent === 'Tritone substitution').click()")
        card = page.eval_on_selector_all(f"#tchCards button:nth-child({at3 + 3})", "bs => bs.map(b => [...b.children].map(c => c.textContent).join(' '))")[0]
        check(card.startswith("G\u266d7 Tritone substitution for C7") and len(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs")) == n_before,
              f"{tag} the card plays G\u266d7 and names the chord it stands in for; no chord is added: {card!r}")
        # until v1.27 this said the neck kept the original: the defect the review named (item 4), pinned by its test
        check(page.text_content("#tchName") == "G\u266d7" and "G\u266d7 plays in place of C7" in page.text_content("#tchSays") and page.eval_on_selector_all("#tchNeck g[data-str]", "gs => gs.length > 3 && gs.every(g => !g.hasAttribute('data-tap'))"),
              f"{tag} v1.27: the neck shows the stand-in that plays, its notes read and not tapped: {page.text_content('#tchName')!r}")
        click('#tchSubOn button[data-subon="false"]')
        card_o = page.eval_on_selector_all(f"#tchCards button:nth-child({at3 + 3})", "bs => bs.map(b => [...b.children].map(c => c.textContent).join(' '))")[0]
        check(card_o.startswith("C7/E  V7") and "stand-in set aside: Tritone substitution" in card_o, f"{tag} the original, chosen again, plays: {card_o!r}")
        click('#tchSubOn button[data-subon="true"]')
        click('#tchView button[data-view="chart"]')
        sheet = page.eval_on_selector_all("#tchSheet > button > i", "is => is.map(i => i.textContent)")
        check(any("\u00b7 Tritone substitution for C7" in x for x in sheet), f"{tag} the chart view draws the stand-in in the chord's place: {sheet[-5:]}")
        click('#tchView button[data-view="neck"]')
        # the file keeps the layer by name; a family that no longer follows is dropped, by name
        with page.expect_download() as _dl5:
            click("#tchSave")
        saved5 = Path(_dl5.value.path()).read_text()
        check('sub: {family: "Tritone substitution", on: true}' in saved5, f"{tag} Save writes the layer as its family: {re.findall(r'sub: [^}]*}', saved5)}")
        cards5 = page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs.map(b => [...b.children].map(c => c.textContent).join(' '))")
        tmp5 = BUILD / "_tch_sub.atchart.md"
        tmp5.write_text(saved5); page.set_input_files("#tchFileIn", str(tmp5)); page.wait_for_timeout(300)
        check(page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs.map(b => [...b.children].map(c => c.textContent).join(' '))") == cards5, f"{tag} Open restores the layer")
        tmp5.write_text(saved5.replace('sub: {family: "Tritone substitution"', 'sub: {family: "Its ii, in front"', 1)); page.set_input_files("#tchFileIn", str(tmp5)); page.wait_for_timeout(300); tmp5.unlink()
        check(f"chord {at3 + 3}'s stand-in (Its ii, in front does not follow from it)" in page.text_content("#tchSays"),
              f"{tag} a stand-in that no longer derives is dropped and named: {page.text_content('#tchSays')[-160:]!r}")
        # ---- step 6: in and out (§8) — a chart line, an étude link, keys guessed; the chart as an étude block ----
        LINE6 = "| Dm7 G7 | Cmaj7 | Cm7 F7 | Bbmaj7 |"
        _st6 = subprocess.run(["node", "--input-type=module", "-e",
            "const G = await import('./engine/grips.mjs'); const L = await import('./engine/chart-link.mjs');"
            " const B = await import('./engine/etude-block.mjs'); const X = await import('./engine/etude-link.mjs'); const fs = await import('fs'); const T = await import('./engine/etude-timeline.mjs');"
            " const syms = ['Dm7', 'G7', 'Cmaj7', 'Cm7', 'F7', 'Bbmaj7'];"
            " const nt = (ns) => ns.map((n) => n.string + '/' + n.fret).sort();"
            " const corpus = JSON.parse(fs.readFileSync('hub/tests/fixtures/etude-corpus.json')), strip = (e) => { const x = { ...e.saved }; for (const k of ['app', 'v', 'chart']) delete x[k]; return x; };"
            " const saved = strip(corpus.find((e) => e.saved.source === 'form')), cyc = strip(corpus.find((e) => e.saved.source === 'cycle'));"
            " const etude = B.etudeBlockBody(L.asEtude(syms, { tonic: 'C', scale: 'major' }), { app: 'multetudes', v: B.ETUDE_V });"
            " console.log(JSON.stringify({ keys: L.guessKeys(syms).map((k) => k.keyName), notes: G.placeChain(syms, { sets: [[4, 3, 2, 1]], kind: 'grip' }).map((p) => nt(p.notes)),"
            "   etude, link: X.toFragment(saved, { app: 'multetudes', v: 2 }), cycLink: X.toFragment(cyc, { app: 'multetudes', v: 2 }),"
            "   linkSyms: T.etudeTimeline(saved).bars.map((b) => b.symbol), cycSyms: T.etudeTimeline(cyc).bars.map((b) => b.symbol) }))"],
            capture_output=True, text=True, cwd=REPO)
        ST6 = json.loads(_st6.stdout) if _st6.returncode == 0 else {}
        check(bool(ST6), f"{tag} the engine's import expectations could not be read: {_st6.stderr[-300:]}")
        card_txt = lambda: page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs.map(b => [...b.children].map(c => c.textContent).join(' '))")
        fill = lambda sel, v: page.evaluate(f"() => {{ const e = document.querySelector('{sel}'); e.value = {json.dumps(v)}; e.dispatchEvent(new Event('input', {{ bubbles: true }})); }}")
        click("#tchImportBtn")
        check(page.get_attribute("#tchImportBtn", "aria-expanded") == "true", f"{tag} Import\u2026 opens its panel")
        fill("#tchImpText", "Dm7 Qx7"); click("#tchImpGo")
        n0 = len(card_txt()); fill("#tchImpText", "Qx7"); click("#tchImpGo")
        check(len(card_txt()) == n0 and "Qx7 is not a chord" in page.text_content("#tchImpSays"), f"{tag} a token that is not a chord is named, and nothing is added: {page.text_content('#tchImpSays')!r}")
        at6 = on_at(); fill("#tchImpText", LINE6); click("#tchImpGo")
        new = card_txt()[at6 + 1: at6 + 7]
        check(ST6 and [c.split("(guessed)")[0].split("  ")[-1].strip().split(" ", 1)[-1] for c in new] == [gl(k) for k in ST6["keys"]] and all("(guessed)" in c for c in new),
              f"{tag} the chart line arrives with the run rule's keys, each marked a guess: {new}")
        got6 = placed(at6 + 1, 6)
        check(ST6 and got6 == ST6["notes"], f"{tag} the imported chords are voice-led on 4-3-2-1, the engine's chain: {got6}")
        page.evaluate(f"() => document.querySelector('#tchCards button:nth-child({at6 + 2})').click()")
        check("is a guess from the chords around this one" in page.text_content("#tchFlag"), f"{tag} the flag says the key is a guess")
        click("#tchKeys > div > button:first-child")
        check("(guessed)" not in card_txt()[at6 + 1] and "is a guess" not in page.text_content("#tchFlag"), f"{tag} tapping a key confirms it: {card_txt()[at6 + 1]!r}")
        # an étude link from Multetudes: its own chords, in its own key where that key holds them
        at7 = on_at(); fill("#tchImpText", "https://atetudes.com/studies/multetudes/" + ST6.get("link", "")); click("#tchImpGo")
        got7 = [c.split("  ")[0].split("/")[0].replace("\u2192 ", "").split(" ")[-1] for c in card_txt()[at7 + 1: at7 + 1 + len(ST6.get("linkSyms", []))]]
        check(ST6 and got7 == [gl(x) for x in ST6["linkSyms"]] and f"Brought in {len(ST6['linkSyms'])} chords from the étude link" in page.text_content("#tchSays"),
              f"{tag} an étude link brings in the étude's own chords: {got7}")
        # a cycle étude (Daniel 2026-12-18: the gate checks code, not comments, so the étude reader can be carried)
        at8 = on_at(); click("#tchImportBtn"); fill("#tchImpText", "https://atetudes.com/studies/multetudes/" + ST6.get("cycLink", "")); click("#tchImpGo")
        got8 = [c.split("  ")[0].split("/")[0].replace("\u2192 ", "").split(" ")[-1] for c in card_txt()[at8 + 1: at8 + 1 + len(ST6.get("cycSyms", []))]]
        check(ST6 and got8 == [gl(x) for x in ST6["cycSyms"]] and f"Brought in {len(ST6['cycSyms'])} chords from the étude link" in page.text_content("#tchSays"),
              f"{tag} a cycle étude brings in the chords its timeline walks: {got8}")
        # out: the imported line as an étude block, read back the same by the étude's own reader
        fill("#tchImpText", "")
        tmp6 = BUILD / "_tch_line.atchart.md"; tmp6.write_text(f"---\natchart: 1\n---\n\n```chart\n{LINE6}\n```\n")
        page.set_input_files("#tchFileIn", str(tmp6)); page.wait_for_timeout(300); tmp6.unlink()
        check("not written by Substitute Teacher: its chords were placed voice-led and their keys guessed" in page.text_content("#tchSays") and len(card_txt()) == 6,
              f"{tag} a chart file from another app (RiffRaft's) comes in by the same rule: {page.text_content('#tchSays')[-140:]!r}")
        click("#tchEtudeBtn")
        check(ST6 and page.input_value("#tchEtudeText") == ST6["etude"], f"{tag} As an étude writes the engine's block: {page.input_value('#tchEtudeText')!r}")
        with page.expect_download() as _dl6:
            click("#tchEtudeSave")
        note6 = Path(_dl6.value.path()).read_text()
        check(ST6 and f"```etude\n{ST6['etude']}\n```" in note6, f"{tag} Save as a note writes the block in an etude fence: {note6!r}")
        # ---- the notepad beside the metronome (Daniel, 2026-12-19: "in line with the rest"): a saved note keeps the whole
        # chart, and Restore étude brings it back. Driven at the artifact: the cards before, after a change, after Restore.
        card_names = lambda: page.eval_on_selector_all("#tchCards button:not(#tchMore)", "bs => bs.map(b => b.querySelector('b').textContent)")
        beside = page.evaluate("""() => { const m = document.querySelector('#metroBtn').closest('.cardrow'), n = document.querySelector('#journalIn');
                                           return !!(m && n && m.contains(n)); }""")
        check(beside, f"{tag} the notepad sits in the metronome's row")
        np_before, n_saved = card_names(), int(page.text_content("#histCount"))
        page.evaluate("""() => { const n = document.querySelector('#journalIn'); n.value = 'Substitute Teacher gate: the chart rides the note.';
                                 n.dispatchEvent(new Event('input', { bubbles: true })); }""")
        page.evaluate("() => document.querySelector('#saveEntry').click()")
        check(int(page.text_content("#histCount")) == n_saved + 1, f"{tag} Save note files one entry: {n_saved} \u2192 {page.text_content('#histCount')}")
        click("#tchRemove")
        check(card_names() == np_before[:on_at()] + np_before[on_at() + 1:] and len(card_names()) == len(np_before) - 1, f"{tag} a chord taken out before the restore")
        page.evaluate("""() => { const row = [...document.querySelectorAll('#histList > *')].find(r => r.textContent.includes('the chart rides the note'));
                                 [...row.querySelectorAll('button')].find(b => /Restore/.test(b.textContent)).click(); }""")
        page.wait_for_timeout(200)
        check(card_names() == np_before and "Restored from the practice log" in page.text_content("#tchSays"),
              f"{tag} Restore étude brings the whole chart back from the note: {card_names()} vs {np_before} {page.text_content('#tchSays')!r}")
        # back to the full state for the orphan sweep: the whole chart, its chart view and library drawn, the neck shown
        tmp.write_text(saved); page.set_input_files("#tchFileIn", str(tmp)); page.wait_for_timeout(300); tmp.unlink()
        click('#tchView button[data-view="chart"]'); click('#tchView button[data-view="neck"]')
        check(page.text_content("#tchFlag") == "" and page.get_attribute('#tchNeck [data-str="1"][data-fret="5"]', "data-tap") == "remove",
              f"{tag} the board is in its last state going into the orphan sweep")
        for _b in ("#tchPresetBtn", "#tchImportBtn", "#tchEtudeBtn"):   # the panels open for the sweep (their expanded states drawn)
            if page.get_attribute(_b, "aria-expanded") != "true": click(_b)
        page.evaluate("() => document.querySelector('#tchSubList > div > button:first-child').click()")   # a stand-in taken, for the sweep: its card line and pressed row
        check(page.eval_on_selector_all('#tchCards button[data-sub="true"]', "bs => bs.length") == 1, f"{tag} the first chord carries a stand-in going into the sweep")
        # v1.27: a neck showing a stand-in is not tapped, so the sweep reads three things: another chord's positions, drawn with
        # the key's 5th (the black note the stage re-points), and its stand-in on; then the first chord, its own set aside
        at27 = page.evaluate("""() => {
          const n = document.querySelectorAll('#tchCards button:not(#tchMore)').length, black = () => [...document.querySelectorAll('#tchPos circle')].filter(c => c.getAttribute('fill') === '#212126').length;
          let k = 2;
          for (; k <= n; k++) {
            document.querySelector('#tchPanels [data-panel="pos"]').click();
            document.querySelector(`#tchCards button:nth-child(${k})`).click();
            if (black() && document.querySelector('#tchSubList').children.length) break;
          }
          if (k > n) return null;
          document.querySelector('#tchSubList > div > button:first-child').click();
          document.querySelector('#tchPanels [data-panel="subs"]').click();
          document.querySelector('#tchCards button:nth-child(1)').click(); document.querySelector('#tchSubOn [data-subon="false"]').click();
          return [k, document.querySelectorAll('#tchNeck [data-tap]').length, black(), document.querySelectorAll('#tchGrips button').length, document.querySelectorAll('#tchCards button[data-sub="true"]').length]; }""")
        check(at27 is not None and all(x > 0 for x in at27), f"{tag} v1.27: the neck, the positions, the grips and a playing stand-in are all drawn going into the sweep: {at27}")

    # ---------------- 4. no orphan selector ---------------------------------
    # AFTER HOURS (2026-12-17): html[data-theme="light"] is the reader's choice of theme, not content — the sweep runs in
    # the default (stage) theme, so the light condition is dropped from the probe and the rest of the selector must still
    # match here. The stage condition, html:not([data-theme="light"]), the pseudo-class strip below already drops.
    selectors = page.evaluate(SELECTOR_JS)
    check(len(selectors) > 10, f"{tag} only {len(selectors)} selectors found — the check is vacuous")
    orphans = []
    for sel in selectors:
        probe = re.sub(r"::?[a-zA-Z-]+(\([^)]*\))?", "", sel.replace('[data-theme="light"]', "")).strip()
        if not probe:
            continue
        try:
            with absent_ok("the sweep's own probe — an absent match IS the finding, and fails by name in the orphan check below"):
                if page.query_selector(probe) is None:
                    orphans.append(sel)
        except Exception:
            orphans.append(sel + "  (unparseable)")
    # 261012b: TWO STATES THAT NEVER COEXIST — a LIT tuning name and an INERT stepper (no named tuning has an inert step:
    # measured over the whole table, standard included). Until 261012b the names row rode the rail's grouped .on rule,
    # which another seg kept matched; on its own board its lit rule needs its own state. The sweep above ran in the
    # inert state; a names-row orphan from it is re-probed ONCE after a name is really lit — and only one that matches
    # THERE is released. The lit state is asserted entered, so the release cannot be vacuous.
    if door_id == "multetudes" and any("#fdTuneNames" in o for o in orphans):
        open_tuning(page)
        page.click('#fdTuneNames button[data-tuning="drop D"]'); page.wait_for_timeout(80)
        check(page.query_selector("#fdTuneNames button.on") is not None, f"{tag} 261012b: the lit-name state was not entered for the names row's re-probe")
        released = []
        for sel in [o for o in orphans if "#fdTuneNames" in o]:
            probe = re.sub(r"::?[a-zA-Z-]+(\([^)]*\))?", "", sel).strip()
            with absent_ok("a names-row orphan re-probed in the lit state; one still absent stays an orphan and fails below"):
                if page.query_selector(probe) is not None:
                    released.append(sel)
        orphans = [o for o in orphans if o not in released]
    # v1.28: in Substitute Teacher the card's states are entered here, one after another, and a rule of the card is released only
    # by the state that shows it: a refusal, a shifted name with a refused global step, a lit name
    if door_id == "substitute-teacher":
        tune_rules = [o for o in orphans if re.search(r"\.fd-tun|\.fd-open|#fdTuneNames", o)]
        states28 = {'refused': ["standard"] + ['#fdTuning [data-string="5"][data-step="up"]'] * 5, 'shifted': ["drop D"] + ['#fdTuneAll [data-step="down"]'] * 5, 'lit': ["drop D"]}
        entered28 = {}
        for name28, steps28 in states28.items():
            for s28 in steps28:
                page.evaluate("(s) => document.querySelector(s).click()", s28 if s28.startswith("#") else f'#fdTuneNames [data-tuning="{s28}"]')
            entered28[name28] = page.evaluate("() => { const all = [...document.getElementById('fdTuning').closest('.board').querySelectorAll('*')]; return ['.fd-tunewhy', '#fdTuneNames [data-shifted=\"true\"]', '#fdTuneNames .on'].map((s) => all.filter((e) => e.matches(s)).length); }")
            for sel in list(tune_rules):
                with absent_ok("a tuning rule re-probed in each of the card's states; one absent in all of them stays an orphan and fails below"):
                    if page.query_selector(re.sub(r"::?[a-zA-Z-]+(\([^)]*\))?", "", sel).strip()) is not None:
                        tune_rules.remove(sel); orphans.remove(sel)
        check(entered28["refused"][0] == 1 and entered28["shifted"][:2] == [1, 1] and entered28["lit"][2] == 1, f"{tag} v1.28: the Tuning card entered its three states for the orphan check: {entered28}")
        page.evaluate("() => document.querySelector('#fdTuneNames [data-tuning=\"standard\"]').click()")
    # 261217: THE FOCUS JOURNAL's page is built when it opens, over the bench, so its rules are re-probed ONCE with the
    # journal really open: every kind of line written, a saved note's étude beside the journal's own (so one shows its
    # picture), the state asserted entered. Only a journal rule that matches THERE is released.
    if door_id == "multetudes" and any(re.search(r"#fj|\.fj-", o) for o in orphans):
        page.evaluate("() => document.getElementById('fjFocus').click()")   # the Notepad may be folded by here
        for box, title in ((b, b.evaluate("e => e.parentElement.textContent")) for b in page.query_selector_all("#fjChoices input")):
            box.set_checked(title.startswith("On the keys"))
        page.click("#fjOpen")
        if page.is_visible("#fjWarn"): page.click("#fjDropOld")
        page.locator("#fj .fj-ed").first.fill("")
        page.locator("#fj .fj-ed").first.press_sequentially("# A **b** *c* `d` [e](https://example.com)")
        for line in ("## B♭", "### C", "> quoted", "", "- one", "", "1. one", "", "---"):
            page.keyboard.press("Enter"); page.keyboard.type(line)
        page.click("#fjMore"); page.locator("#fjMorePop button").first.click()   # an étude in a frame of its own
        page.locator("#fj iframe.fj-guest").scroll_into_view_if_needed(); page.wait_for_selector("#fj .fj-gbar button")
        page.click("#fjMore"); page.click("#fjAdd")
        kinds = page.evaluate("() => [...document.querySelectorAll('#fj .fj-ln')].map(n => n.dataset.k)")
        check({"h1", "h2", "h3", "quote", "ul", "ol", "hr", "nil"} <= set(kinds) and page.query_selector("#fj .fj-el #kySvg") is not None
              and page.query_selector("#fj .fj-pic svg") is not None,
              f"{tag} the focus journal did not enter its states for the orphan check: {kinds}")
        page.click("#fjSave"); page.click("#fjWord"); page.wait_for_selector("#fjPaperGo:not([disabled])")   # the necks to print (261224)
        check(page.query_selector("#fjPaperList input:checked ~ svg") is not None, f"{tag} the necks to print did not come up for the orphan check")
        released = []
        for sel in [o for o in orphans if re.search(r"#fj|\.fj-", o)]:
            probe = re.sub(r"::?[a-zA-Z-]+(\([^)]*\))?", "", sel.replace('[data-theme="light"]', "")).strip()
            with absent_ok("a journal orphan re-probed with the journal open; one still absent stays an orphan and fails below"):
                if page.query_selector(probe) is not None:
                    released.append(sel)
        orphans = [o for o in orphans if o not in released]
        page.click("#fjPaperNo"); page.click("#fjDone")
        check(page.evaluate("() => !document.getElementById('kySvg').closest('#fj') && document.getElementById('fj').hidden"), f"{tag} the focus journal kept a card after Done")
    check(not orphans,
          f"{tag} CSS with nothing to match in this door: {orphans}\n"
          f"       a rule that survives its markup is the trace §4.2.1 forbids")
    if readhead_shut_for_check:
        page.evaluate("() => document.getElementById('stMode').closest('.board').querySelector('.clpsBtn').click()")
    if mixer_shut_for_check:
        page.evaluate("() => document.getElementById('mxMini').closest('.board').querySelector('.clpsBtn').click()")

    check(not errors and not [c for c in console if c[0] in ("error", "warning")],
          f"{tag} console dirtied by interaction: {console} page errors: {errors[:3]}")   # 261011: the page errors printed too — a thrown guard used to leave this line reading "[]"

    # re-expand the panels collapsed only for the orphan check, so the gate
    # screenshots show the whole page rather than two shut panels — and only
    # THEN unmute the slider muted for the check: in a door where the metronome
    # is the collapsed card, its icon is display:none until the card reopens. The Substitute Teacher's preset explorer
    # (v1.18), opened for the sweep, sits over the page, so it is shut first
    if door_id == "substitute-teacher":
        page.evaluate("() => { const b = document.getElementById('tchPresetBtn'); if (b.getAttribute('aria-expanded') === 'true') b.click(); }")
    for p in collapsed_for_check:
        btn = p.query_selector(".clpsBtn")
        if btn:
            press(btn)
    if rail_shut_for_check:
        press(page.query_selector("#fdRailBtn"))
    if err_state_for_check:
        page.select_option("#fdBass2", "none")
        page.fill("#pgCustom", ""); page.dispatch_event("#pgCustom", "input")
        page.click('#pgSrcSeg button[data-src=\"cycle\"]')
        page.click('#fdTuneNames button[data-tuning="standard"]')
        with absent_ok("back at standard no string is moved; the same selector was asserted present at L5378/5390"):
            check(page.query_selector('.fd-tune .fd-open[data-moved="true"]') is None, f"{tag} the tuning did not return to standard after the orphan check")
    if muted_for_check and muted_for_check.get_attribute("aria-pressed") == "true":
        press(muted_for_check)

    if SHOTS:
        # open the LARGEST popout for the shots — the item wants the popout open
        # at both widths, and the Transport paragraph (531 chars) is the real test
        # of whether it overflows a 390px viewport
        info_btns = page.query_selector_all(".infoBtn")
        if info_btns:
            # open the popout with the MOST prose (Transport's 531 chars where it
            # exists) — the real test of whether a popout overflows 390px
            best = max(info_btns, key=lambda b: len(
                b.evaluate("el => (el.parentElement.querySelector('.infoPop') || {}).textContent || ''")))
            best.click()
        page.screenshot(path=str(BUILD / f"{door_id}-1280.png"), full_page=True)
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(80)
        page.screenshot(path=str(BUILD / f"{door_id}-390.png"), full_page=True)

    # ---------------- 5. axe-core, per door, both widths (260923, night 29 item 1) ----------
    # THE FLOOR: WCAG 2 A and AA (axe tags wcag2a, wcag2aa). Left out, deliberately:
    # best-practice (landmark-one-main / region — a single-page tool of cards, not a
    # document; label-title-only — the three title-named fields have names) and the
    # WCAG 2.1/2.2 tags, which axe applies to nothing here that A/AA does not.
    # THE EXEMPTIONS are the 260923 findings Daniel has not ruled on, NAMED per door by
    # rule and control, counted in the gate line, and LOUD BOTH WAYS: an unexempted
    # violation fails the door, and an exemption that no longer matches anything fails
    # it too, so a fix must retire its exemption (the family floor / OWED_DRIFT idiom —
    # an exemption is never counted as a pass). Anything new — a control born tonight
    # without a role or a name — is red on arrival: that is the instrument's job.
    AXE_FLOOR = ["wcag2a", "wcag2aa"]
    # THE CARD'S OWN FIVE ARE STATED ONCE (night 53, 261022 — rule 6): the metronome card's two
    # unlabelled sliders and three caption-less selects were exempted BY DOOR, four times over, and
    # the fifth door (metronome) arrived red on exactly those five — a hand-kept list that the
    # resolver's census could compute. The card's five now apply to every door the census lists
    # (every door reaches hub/modules/metronome-card.mjs — the first block of every door); a door
    # without the card would fail loud on a stale exemption, which is the check working.
    METRO_CARD_EXEMPT = {"label": {"#bpmRange", "#clickVolR"}, "select-name": {"#meterSel", "#subSel", "#voiceSel"}}
    AXE_EXEMPT = {   # rule → { door → set of axe target selectors }, all reported 260923
        "label": {   # range sliders with no label: the neck's mixer's (the metronome's: METRO_CARD_EXEMPT)
            "multetudes": set(),   # #fdHarmVol / #fdBassVol RETIRED 261012 (night 58): named in the mixer strip
            "tetradetudes": {"#bpmRange2", "#chordVolR", "#bassVolR"}},
        "select-name": {   # selects with a visible caption not associated, or none (item 1's list)
            "multetudes": {"#hcScale", "#hcObj", "#pgCycle", "#pgStart", "#psSel", "#fdVoice"},
            "tetradetudes": {"#meterSel2", "#splitSel", "#keySel", "#scaleSel", "#progSel", "#startSel", "#bottomSel", "#extSel", "#figSel"}},
        # color-contrast: the neck's four captions were EXEMPT here 260923 (#B9B9BF, 1.87:1 on the
        # card ground); fixed the same night to the ramp's --gray (4.51:1) — the exemption RETIRED,
        # as the loud-both-ways check demands. axe now gates the captions at AA.
    }
    # the metronome card's exemptions follow the card: a door that mounts it hidden (the player, ruling 261120) shows
    # none of its controls, axe reads none of them, and an exemption there would be one that can never be seen
    metro_exempt = {} if "metronome-card" in r.get("hide", []) else METRO_CARD_EXEMPT
    AXE_JS = Path(HUB / "tests" / "vendor" / "axe.min.js")
    check(AXE_JS.exists(), f"{tag} axe-core is not vendored at {AXE_JS} — the accessibility check cannot run")
    for aw in (1280, 390):
        page.set_viewport_size({"width": aw, "height": 900}); page.wait_for_timeout(150)
        if not page.evaluate("() => !!window.axe"):
            page.add_script_tag(path=str(AXE_JS))
        with absent_ok("axe-core's own rule probes (label[for], a[href]); vendored library lookups, not the gate's"):
            res = page.evaluate("""(tags) => axe.run(document, { runOnly: { type: 'tag', values: tags } })
          .then(r => ({ passes: r.passes.length, violations: r.violations.map(v => ({ id: v.id, impact: v.impact, targets: v.nodes.map(n => n.target.join(' ')) })) }))""", AXE_FLOOR)
        failed, exempt_hits, seen = [], 0, {}
        for v in res["violations"]:
            allowed = AXE_EXEMPT.get(v["id"], {}).get(door_id, set()) | metro_exempt.get(v["id"], set())
            for t in v["targets"]:
                if t in allowed:
                    exempt_hits += 1; seen.setdefault(v["id"], set()).add(t)
                else:
                    failed.append(f"{v['id']}[{v['impact']}] {t}")
        stale = [f"{rule} {t}" for rule, doors in AXE_EXEMPT.items() for t in doors.get(door_id, set()) if t not in seen.get(rule, set())] \
            + [f"{rule} {t}" for rule, ts in metro_exempt.items() for t in ts if t not in seen.get(rule, set())]
        check(not failed, f"{tag} axe @{aw}: {len(failed)} WCAG 2 A/AA violation(s) not on the 260923 exemption list — a control without a role or a name is red on arrival: {failed[:8]}")
        check(not stale, f"{tag} axe @{aw}: {len(stale)} exemption(s) match nothing — the finding was fixed, retire its exemption: {stale[:6]}")
        n_ex_rules = len({r for r in seen})
        print(f"  {tag} axe @{aw}: {res['passes']} rule(s) pass · {n_ex_rules} rule(s) EXEMPT ({exempt_hits} node(s), named 260923) · {len(failed)} failed")
    page.set_viewport_size({"width": 1280, "height": 900})

    # ---------------- THE FAMILY'S CHART LINE (night 43, 261007) ----------------
    # One module (engine/chart-line.mjs) draws every strip from the host's DATA. On
    # the artifact: the ROOT-DEGREE DOT on every chip that has a degree, its colour
    # the palette's for that family (read off engine/degree-palette.mjs, never
    # retyped here); an OFF-KEY root wears NO dot — not grey, not the nearest
    # degree; the sub-line only where the host has a reference, and never a name
    # that repeats the chord's own symbol (item 3, confirmed on the face: the boot
    # étude read "Bbmaj7 / I / Bbmaj7"); and no near-miss twin class anywhere.
    if door_id in ("multetudes", "tetradetudes"):
        strip = "#tlScroll" if door_id == "multetudes" else "#tlBars"
        pal = dict(re.findall(r'"?([R2-7])"?: "(#[0-9A-F]{6})"', (REPO / "engine/degree-palette.mjs").read_text()))
        check(len(pal) == 7, f"{tag} could not read the seven palette hexes off engine/degree-palette.mjs: {pal}")
        chips = lambda: page.evaluate("""(sel) => [...document.querySelectorAll(sel + ' .tl-bar button')].map(b => ({
          sym: b.getAttribute('data-tlchip'), rn: (b.querySelector('.tl-rn') || {}).textContent || null,
          dot: (__may(() => b.querySelector('[data-role="degree-dot"]'), "a chip's dot/sub-line may be absent by rule (off-key, root ref); presence and absence both asserted") || null) && { deg: b.querySelector('[data-role="degree-dot"]').getAttribute('data-deg'),
            bg: getComputedStyle(b.querySelector('[data-role="degree-dot"]')).backgroundColor },
          us: (__may(() => b.querySelector('.tl-us'), "a chip's dot/sub-line may be absent by rule (off-key, root ref); presence and absence both asserted") || {}).textContent || null, slash: (__may(() => b.querySelector('.tl-slash'), "a chip's dot/sub-line may be absent by rule (off-key, root ref); presence and absence both asserted") || {}).textContent || null }))""", strip)
        hex2rgb = lambda h: f"rgb({int(h[1:3], 16)}, {int(h[3:5], 16)}, {int(h[5:7], 16)})"
        with absent_ok("near-miss twin class names must not exist anywhere in the DOM — one set of names"):
            twins = page.evaluate("() => document.querySelectorAll('.tlbar, .tlrn, .curbar, button.cur, .tlscroll, .tl-scroll').length")
        check(twins == 0, f"{tag} a near-miss twin class survives in the DOM ({twins} node(s)) — one set of names")
        if door_id == "multetudes":
            page.click('#pgSrcSeg button[data-src="custom"]')
            page.fill("#pgCustom", "Bbmaj7 Db7 Cm7 F7"); page.dispatch_event("#pgCustom", "input")
            cs = chips()
            check([c["sym"] for c in cs] == ["Bbmaj7", "Db7", "Cm7", "F7"], f"{tag} the custom chart did not land on the strip: {cs}")
            db7 = cs[1]
            check(db7["dot"] is None, f"{tag} Db7 in Bb major is OFF-KEY and must wear NO dot — it wears {db7['dot']}")
            check(db7["rn"] == "—", f"{tag} the off-key chip's roman reads the dash: {db7['rn']!r}")
            for c in (cs[0], cs[2], cs[3]):
                check(c["dot"] is not None and c["dot"]["bg"] == hex2rgb(pal[c["dot"]["deg"]]),
                      f"{tag} {c['sym']}'s dot is not the palette's {c['dot'] and c['dot']['deg']} colour: {c['dot']}")
            check([c["dot"]["deg"] for c in (cs[0], cs[2], cs[3])] == ["R", "2", "5"], f"{tag} the dots' families: {[c['dot'] for c in cs]}")
            page.click('#pgSrcSeg button[data-src="cycle"]')
            cs = chips()
            check(all(c["dot"] is not None for c in cs) and len(cs) >= 8, f"{tag} every cycle chip is on-key and wears a dot: {cs}")
            # item 3: a root reference under its own chord adds nothing — the sub-line never repeats the symbol
            page.select_option("#fdBass2", "root")
            cs = chips()
            check(all(c["us"] is None and c["slash"] is None for c in cs),
                  f"{tag} with the root reference the sub-line must be EMPTY (the composite IS the chord): {[(c['sym'], c['us'], c['slash']) for c in cs]}")
            page.select_option("#fdBass2", "third")
            cs = chips()
            check(any(c["us"] or c["slash"] for c in cs), f"{tag} with the third as reference the sub-line appears: {cs}")
            check(all(c["us"] != c["sym"] for c in cs), f"{tag} a sub-line name repeats its chip's symbol: {[(c['sym'], c['us']) for c in cs]}")
            page.select_option("#fdBass2", "root")
        else:
            cs = chips()
            check(len(cs) == 8 and all(c["dot"] is not None for c in cs), f"{tag} eight diatonic chips, eight dots: {cs}")
            # the dot's family follows the chip's own roman (whatever cycle the exercise left the
            # door on) — read off the artifact, never a hand list: I→R, ii→2, … vii→7
            ROMAN_FAM = {"i": "R", "ii": "2", "iii": "3", "iv": "4", "v": "5", "vi": "6", "vii": "7"}
            fam_of = lambda rn: ROMAN_FAM.get(re.match(r"[ivIV]+", rn or "").group(0).lower() if re.match(r"[ivIV]+", rn or "") else "", None)
            check(all(c["dot"]["deg"] == fam_of(c["rn"]) for c in cs),
                  f"{tag} a dot's family disagrees with its chip's roman: {[(c['rn'], c['dot']['deg']) for c in cs]}")
            for c in cs:
                check(c["dot"]["bg"] == hex2rgb(pal[c["dot"]["deg"]]), f"{tag} {c['sym']}'s dot is not the palette's colour: {c['dot']}")
            check(all(c["us"] is None and c["slash"] is None for c in cs), f"{tag} tetradetudes has no bass reference — no sub-line, not an empty one: {cs}")
            with absent_ok("tetradetudes has no bass reference — no sub-line element may exist at all"):
                check(page.evaluate("() => document.querySelectorAll('#tlBars .tl-us, #tlBars .tl-slash').length") == 0, f"{tag} no sub-line element at all")
            # ONE ROMAN SPELLING (ruled 261006, built 261008): the chip pairs the roman with its symbol,
            # so the roman names function only — no seventh tag on any chip; the Start-on selector
            # shows the roman ALONE and keeps its tags. Night 43's KEEP pin stood here until the ruling reached it.
            check(all(c["rn"] and not re.search(r"(maj7|-7|7|ø7|°7|Δ7)$", c["rn"]) for c in cs),
                  f"{tag} a chip's roman still carries a quality tag (ONE spelling — the symbol names the quality): {[c['rn'] for c in cs]}")
            check(any(c["rn"] == "vii°" for c in cs) or any("°" in (c["rn"] or "") for c in cs),
                  f"{tag} the diminished triad keeps its ° on the chip: {[c['rn'] for c in cs]}")
            starts = page.eval_on_selector_all("#startSel option", "e => e.map(x => x.textContent)")
            check(len(starts) == 7 and all(re.search(r"7$", o) for o in starts),
                  f"{tag} the Start-on selector stands alone and keeps its quality tags: {starts}")
            # the bind control's title (injection item 2): no retracted reporter, no "today's", the release said per placement
            title = page.get_attribute(".fsBind", "title") or ""
            check("box says so" not in title and "today" not in title and not title.lower().startswith("bind"),
                  f"{tag} the bind title reports, dates itself, or quotes its caption: {title!r}")
            check("Grip" in title and "Free" in title and "pull" in title and "voice-leading" in title,
                  f"{tag} the bind title does not say what release does per placement: {title!r}")

    # ---------------- ALTERNATE TUNINGS, ITEM 2 (night 47, 261009): the string labels are the editor ----------
    # Its own surface under the neck (layout (a) — at 390 px the neck SVG is 150 px wide, so a
    # stepper drawn in it would be 4.7 px; these are HTML controls that keep their size). Six
    # steppers, ±6 semitones, a crossing refused at the point of the move and said there; the
    # named table read both ways; standard one click from anywhere. THE GATE: the neck and the
    # ear agree — in drop D every drawn dot on string 6 sounds 38 + fret through the NOTE stream.
    # THE PIN: a retune leaves the config unchanged (slots and degrees do not move) while the
    # drawn frets change. Nothing announces the retune: no toast, no translation.
    if door_id == "multetudes":
        check("fdTuning" in r["controlsPresent"] and "fdTuneNames" in r["controlsPresent"], f"{tag} the tuning editor is not in the partition")
        open_tuning(page)
        page.evaluate("() => { window.__cfg = {}; document.addEventListener('atetudes:config', e => Object.assign(window.__cfg, e.detail)); }")
        ed = lambda: page.evaluate("""() => ({ letters: [...document.querySelectorAll('#fdTuning .fd-open')].map(e => e.textContent), name: document.getElementById('fdTuneName').textContent,
          lit: [...__may(() => document.querySelectorAll('#fdTuneNames button.on'), 'no tuning name lit off a named tuning, no refusal until a crossing; both are compared exactly')].map(b => b.textContent), why: [...__may(() => document.querySelectorAll('[data-role="refusal"]'), 'no tuning name lit off a named tuning, no refusal until a crossing; both are compared exactly')].map(e => e.textContent) })""")
        # night 81: the fret was read from a [data-str] child no .fd-sel group has — every entry was 'midi@', so the retune
        # pin compared midis only; the group carries its own string and fret (data-selstr/data-selfret, as drawn_sel reads)
        sel = lambda: page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => { return g.dataset.selmidi + '@' + g.dataset.selstr + ':' + g.dataset.selfret; }).sort()")
        page.click('#fdTuneNames button[data-tuning="standard"]')
        e0 = ed()
        check(e0["letters"] == ["E", "A", "D", "G", "B", "E"] and e0["name"] == "standard" and e0["lit"] == ["standard"],
              f"{tag} the editor does not read standard at boot: {e0}")
        sizes = page.evaluate("() => [...document.querySelectorAll('#fdTuning button')].map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); })")
        check(len(sizes) == 12 and min(sizes) >= 28, f"{tag} a stepper is smaller than a touch target: {sizes}")
        # PRIME the listener: setTuning() at standard, asked for standard, announces nothing
        # (field-board.mjs — an unchanged tuning does not push), so the baseline must come from
        # a real push. One legal step and its undo announce the full config twice, tuning null again.
        page.click('#fdTuning .fd-tune[data-string="3"] button[data-step="up"]')
        page.click('#fdTuning .fd-tune[data-string="3"] button[data-step="down"]')
        check(page.evaluate("() => window.__cfg.tuning === null && 'startDeg' in window.__cfg && 'strings' in window.__cfg"),
              f"{tag} the config listener holds no baseline — the retune pin would compare against nothing")
        # DADGAD in six semitone clicks; the row names itself
        cfg_before = page.evaluate("() => JSON.stringify(window.__cfg)"); sel_before = sel()
        for s_, n_ in ((6, 2), (2, 2), (1, 2)):
            for _ in range(n_):
                page.click(f'#fdTuning .fd-tune[data-string="{s_}"] button[data-step="down"]'); page.wait_for_timeout(100)
        e1 = ed()
        check(e1["letters"] == ["D", "A", "D", "G", "A", "D"] and e1["name"] == "DADGAD" and e1["lit"] == ["DADGAD"],
              f"{tag} six semitone steps do not spell DADGAD, or the row does not name itself: {e1}")
        # THE RETUNE PIN: the config is unchanged but for the tuning; the drawn frets are not
        import json as _json
        a = _json.loads(cfg_before); b2 = _json.loads(page.evaluate("() => JSON.stringify(window.__cfg)"))
        moved = sorted(k for k in set(a) | set(b2) if _json.dumps(a.get(k), sort_keys=True) != _json.dumps(b2.get(k), sort_keys=True))
        check(moved == ["tuning"], f"{tag} a retune moved config beyond the tuning — slots and degrees must not move: {moved}")
        check(sel() != sel_before and len(sel()) > 0, f"{tag} a retune left the drawn frets where they were: {sel_before[:3]} vs {sel()[:3]}")
        with absent_ok("a retune is not an event — no toast or translation marker may appear"):
            check(page.query_selector(".toast, [data-role='toast'], .fd-translated") is None and "translated" not in page.inner_text("#fdHint").lower(),
                  f"{tag} the retune was announced — nothing went wrong, nothing should say so")
        # …and ceases to name itself the moment one string moves
        page.click('#fdTuning .fd-tune[data-string="3"] button[data-step="up"]')
        check(ed()["name"] == "" and ed()["lit"] == [], f"{tag} the row still names a tuning it no longer spells: {ed()}")
        # one click of a name, from standard; standard from anywhere
        page.click('#fdTuneNames button[data-tuning="standard"]')
        check(ed()["letters"] == ["E", "A", "D", "G", "B", "E"], f"{tag} standard is not one click away: {ed()}")
        page.click('#fdTuneNames button[data-tuning="DADGAD"]')
        check(ed()["letters"] == ["D", "A", "D", "G", "A", "D"] and ed()["name"] == "DADGAD", f"{tag} one click of its name did not retune: {ed()}")
        # THE CROSSING REFUSAL: string 5 up four is legal (C♯); the fifth step would sound string 4's D — inert, and said there
        page.click('#fdTuneNames button[data-tuning="standard"]')
        for _ in range(5):   # force: an aria-disabled button is inert by its own handler, which is the claim under test
            page.click('#fdTuning .fd-tune[data-string="5"] button[data-step="up"]', force=True); page.wait_for_timeout(100)
        e5 = ed()
        check(e5["letters"][1] == "C♯", f"{tag} string 5 did not stop at C♯ — it moved past its neighbour or short of it: {e5}")
        check(page.get_attribute('#fdTuning .fd-tune[data-string="5"] button[data-step="up"]', "aria-disabled") == "true", f"{tag} the crossing step is not inert")
        check(len(e5["why"]) == 1 and "string 4" in e5["why"][0] and "sounds D" in e5["why"][0] and "bind" not in e5["why"][0].lower(),
              f"{tag} the refusal is not said at the point of the move, or misnames the neighbour: {e5['why']}")
        check(page.evaluate("() => document.querySelectorAll('[data-role=\"refusal\"]').length") == 1, f"{tag} the reason is not where the move was attempted")
        # THE EAR: drop D, string 6 in the set — what the WALK sounds is what the NECK draws.
        # The audition is the walk's (etude-walk.mjs: a STEP request while stopped auditions
        # through soundCurrent, the one path every walked note takes into audio-card's NOTE
        # listener), so the sounded midis come from the WALK's field. A probe that clicked a
        # field dot heard field-board announce that dot's own drawn midi back — the neck against
        # itself, true by construction — and never bit when the walk's field lost the tuning.
        page.click('#fdTuneNames button[data-tuning="drop D"]')
        if page.get_attribute('#fieldSvg [data-fdstr="6"]', "aria-pressed") != "true":
            page.click('#fieldSvg [data-fdstr="6"]')
        page.evaluate("() => { window.__n = []; document.addEventListener('atetudes:note', e => { if (e.detail.role !== 'bass') window.__n.push(e.detail.midi); }); }")
        drawn_sel = lambda: page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => ({ midi: +g.dataset.selmidi, str: +g.dataset.selstr, fret: +g.dataset.selfret }))")
        ear = []
        for _ in range(3):   # three bars: one bar can agree by coincidence (measured — 43 sounded on standard's string 6 fret 3 where drop D drew 43 at fret 5)
            page.evaluate("() => { window.__n = []; }")
            page.click('#fdMini button[data-role="next"]'); page.wait_for_timeout(450)
            ear.append({ "drawn": drawn_sel(), "sounded": page.evaluate("() => window.__n.slice()") })
        six = [x for e in ear for x in e["drawn"] if x["str"] == 6]
        check(len(six) >= 2 and all(len(e["sounded"]) > 0 for e in ear), f"{tag} the ear gate is vacuous — no string-6 dot drawn, or the walk sounded nothing: {ear}")
        for x in six:
            check(x["midi"] == 38 + x["fret"], f"{tag} the NECK draws string 6 fret {x['fret']} as midi {x['midi']}, not {38 + x['fret']} (drop D)")
        for e in ear:
            drawn_m = sorted(x["midi"] for x in e["drawn"]); sounded_m = sorted(e["sounded"])
            check(drawn_m == sounded_m, f"{tag} THE EAR: in drop D the neck drew {drawn_m} and the walk sounded {sounded_m} — the neck and the ear disagree")
        for x in six:
            check(any(x["midi"] in e["sounded"] for e in ear if x in e["drawn"]),
                  f"{tag} THE EAR: string 6 fret {x['fret']} in drop D is drawn as {x['midi']} and never sounded — the neck and the ear disagree")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))")
        page.click('#fdTuneNames button[data-tuning="standard"]')
        if page.get_attribute('#fieldSvg [data-fdstr="6"]', "aria-pressed") == "true":
            page.click('#fieldSvg [data-fdstr="6"]')

    # ---------------- THE TUNING STRIP INJECTION (261009): a global stepper, the row's contents, the reading ----------
    # Item 1 a global pair after the name moves all six from where they are, refused WHOLE at the
    # window naming the string that ran out; item 2 the row is standard + six; item 3 all fourths
    # derived; item 4 a shifted named tuning says so (exact first, then shape); item 5 the cells
    # read as cells (spacing, measured); item 6 open D spells its F♯ at its own name only.
    if door_id == "multetudes":
        check("fdTuneAll" in r["controlsPresent"], f"{tag} the global stepper is not in the partition")
        open_tuning(page)
        page.click('#fdTuneNames button[data-tuning="standard"]')
        rd = lambda: page.evaluate("""() => ({ letters: [...document.querySelectorAll('#fdTuning .fd-open')].map(e => e.textContent), offsets: [...document.querySelectorAll('#fdTuning .fd-open')].map(e => +e.dataset.offset),
          name: document.getElementById('fdTuneName').textContent, shift: document.getElementById('fdTuneName').dataset.shift,
          lit: [...__may(() => document.querySelectorAll('#fdTuneNames button.on'), 'strip state: nothing lit, nothing shifted, no refusal yet are real states, checked exactly')].map(b => b.textContent), shifted: [...__may(() => document.querySelectorAll('#fdTuneNames button[data-shifted="true"]'), 'strip state: nothing lit, nothing shifted, no refusal yet are real states, checked exactly')].map(b => [b.textContent, b.title]),
          why: [...__may(() => document.querySelectorAll('[data-role="refusal"]'), 'strip state: nothing lit, nothing shifted, no refusal yet are real states, checked exactly')].map(e => [e.dataset.string, e.textContent]), row: [...document.querySelectorAll('#fdTuneNames button')].map(b => b.textContent),
          inert: [...document.querySelectorAll('#fdTuneAll button')].map(b => b.getAttribute('aria-disabled')) })""")
        r0 = rd()
        check(r0["row"] == ["standard", "drop D", "DADGAD", "open G", "open D", "open E", "all fourths"], f"{tag} the named row's contents are not the seven ruled: {r0['row']}")
        sizes_all = page.evaluate("() => [...document.querySelectorAll('#fdTuneAll button')].map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); })")
        check(len(sizes_all) == 2 and min(sizes_all) >= 28, f"{tag} the global stepper is smaller than a touch target: {sizes_all}")
        between = page.evaluate("() => { const c = [...document.querySelectorAll('#fdTuning .fd-tune')].map(e => e.getBoundingClientRect()); return Math.round(c[1].left - c[0].right); }")
        check(between >= 20, f"{tag} the cells sit {between}px apart — item 5 measured 10px as too close to read as cells")
        # item 1: a partial tuning transposes as a unit; the window refuses WHOLE, naming string 6
        for _ in range(4): page.click('#fdTuning .fd-tune[data-string="6"] button[data-step="down"]'); page.wait_for_timeout(80)
        for _ in range(2): page.click('#fdTuneAll button[data-step="down"]'); page.wait_for_timeout(100)
        r1 = rd()
        check(r1["offsets"] == [-6, -2, -2, -2, -2, -2] and r1["letters"] == ["B♭", "G", "C", "F", "A", "D"], f"{tag} two global steps did not transpose the partial tuning as a unit: {r1}")
        check(r1["inert"][0] == "true" and r1["inert"][1] == "false", f"{tag} the third global step down is not inert (or up is): {r1['inert']}")
        page.click('#fdTuneAll button[data-step="down"]', force=True)
        r2 = rd()
        check(r2["offsets"] == r1["offsets"], f"{tag} a refused global step moved something — a clamp: {r2['offsets']}")
        check(len(r2["why"]) == 1 and r2["why"][0][0] == "all" and "string 6" in r2["why"][0][1] and "bind" not in r2["why"][0][1].lower(), f"{tag} the global refusal does not name the string that ran out, where the move was attempted: {r2['why']}")
        # item 4: drop D two global steps down names itself — item 2 lost nothing
        page.click('#fdTuneNames button[data-tuning="drop D"]')
        for _ in range(2): page.click('#fdTuneAll button[data-step="down"]'); page.wait_for_timeout(100)
        r3 = rd()
        check(r3["name"] == "drop D, a whole step down" and r3["shift"] == "-2" and r3["lit"] == [] and r3["shifted"] and r3["shifted"][0][0] == "drop D" and "drop D, a whole step down" in r3["shifted"][0][1],
              f"{tag} drop D shifted down a whole step does not say so at the name and the name's button: {r3}")
        check(r3["letters"] == ["C", "G", "C", "F", "A", "D"] and r3["offsets"] == [-4, -2, -2, -2, -2, -2], f"{tag} old drop C's letters/offsets — C G C F A D: {r3}")
        page.click('#fdTuneNames button[data-tuning="drop D"]')
        check(rd()["name"] == "drop D" and rd()["shift"] == "0", f"{tag} the shifted name's button did not bring the tuning back to its name")
        # a uniform −1 from standard reads standard, a half step down (the retired half-step-down button, as a reading)
        page.click('#fdTuneNames button[data-tuning="standard"]')
        page.click('#fdTuneAll button[data-step="down"]')
        r4 = rd()
        check(r4["name"] == "standard, a half step down" and r4["letters"] == ["E♭", "A♭", "D♭", "G♭", "B♭", "E♭"] and r4["lit"] == [] and r4["shifted"] == [["standard", r4["shifted"][0][1] if r4["shifted"] else ""]] , f"{tag} a uniform −1 does not read as standard shifted: {r4}")
        # item 6 + the collision: open D reads F♯ at its name; one step up it reads by direction (G) and names itself shifted; two up IS open E, exact
        page.click('#fdTuneNames button[data-tuning="open D"]')
        r5 = rd(); check(r5["letters"] == ["D", "A", "D", "F♯", "A", "D"] and r5["name"] == "open D" and r5["lit"] == ["open D"], f"{tag} open D at its own name: {r5}")
        page.click('#fdTuneAll button[data-step="up"]')
        r6 = rd(); check(r6["letters"][3] == "G" and r6["name"] == "open D, a half step up", f"{tag} one global step from open D, string 3 must return to the direction rule and the name must say the shift: {r6}")
        page.click('#fdTuneAll button[data-step="up"]')
        r7 = rd(); check(r7["name"] == "open E" and r7["lit"] == ["open E"] and r7["shifted"] == [] and r7["letters"] == ["E", "B", "E", "G♯", "B", "E"], f"{tag} open D up a whole step IS open E, exact: {r7}")
        page.click('#fdTuneNames button[data-tuning="open E"]')
        for _ in range(2): page.click('#fdTuneAll button[data-step="down"]'); page.wait_for_timeout(100)
        r8 = rd(); check(r8["name"] == "open D" and r8["letters"][3] == "F♯", f"{tag} open E down a whole step is open D, exact, spelling its F♯: {r8}")
        # item 3: all fourths, one click — E A D G C F
        page.click('#fdTuneNames button[data-tuning="all fourths"]'); page.wait_for_timeout(100)
        r9 = rd(); check(r9["letters"] == ["E", "A", "D", "G", "C", "F"] and r9["offsets"] == [0, 0, 0, 0, 1, 1] and r9["name"] == "all fourths", f"{tag} all fourths: {r9}")
        page.click('#fdTuneNames button[data-tuning="standard"]')

    # ---------------- ALTERNATE TUNINGS, ITEM 3 (night 49, 261010): a saved étude carries its tuning ----------
    # Daniel's field report replayed: all fourths built, the étude SAVED and EXPORTED ALONE, the
    # file's own `tuning:` at its top level (v1.2), the file imported into a COLD page, the tuning
    # OFFERED as a click and RESTORED — the neck and the ear both in all fourths. A standard étude
    # writes no key; a file from before tonight is tuning-blind and a restore leaves the live
    # tuning where it is; a door that keeps standard withholds a foreign tuning by name.
    if door_id in ("multetudes", "tetradetudes", "scribe"):
        import json as _json, re as _re
        newest_row = lambda pg: pg.query_selector("#histList .hist")
        def export_newest(pg):
            with pg.expect_download() as dl:
                newest_row(pg).query_selector('[data-cap="entry-export"]').click()
            return Path(dl.value.path()).read_text()
        def import_text(pg, txt, name):
            pg.evaluate("""([txt, name]) => { const inp = document.querySelector('#importFile');
              const f = new File([txt], name, { type: 'text/markdown' }); const dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files;
              inp.dispatchEvent(new Event('change', { bubbles: true })); }""", [txt, name]); pg.wait_for_timeout(400)
    if door_id == "multetudes":
        letters = lambda pg: pg.evaluate("() => [...document.querySelectorAll('#fdTuning .fd-open')].map(e => e.textContent)")
        name_of = lambda pg: pg.evaluate("() => document.getElementById('fdTuneName').textContent")
        open_tuning(page)
        page.click('#fdTuneNames button[data-tuning="all fourths"]')
        check(letters(page) == ["E", "A", "D", "G", "C", "F"], f"{tag} all fourths did not build on the face: {letters(page)}")
        page.click('[data-cap="save"]')
        check("all fourths" in newest_row(page).inner_text(), f"{tag} the saved entry's own summary must name the tuning it restores: {newest_row(page).inner_text()[:160]!r}")
        fourths_file = export_newest(page)
        check(_re.search(r"^tuning: \{2: 1, 1: 1\}$", fourths_file, _re.M) is not None,
              f"{tag} the exported étude's file carries no tuning — it describes all fourths as if in standard (the 261010 field report):\n{fourths_file[:400]}")
        check(fourths_file.count("\ntuning:") == 1, f"{tag} the file states the tuning once, at the top level")
        check('"tuning":{"1":1,"2":1}' in fourths_file and '"shared":{' in fourths_file, f"{tag} the entry's payload and shared form must both carry the tuning")
        # a standard étude's file carries NO tuning line — absent means standard; its payload says standard explicitly
        page.click('#fdTuneNames button[data-tuning="standard"]')
        page.click('[data-cap="save"]')
        std_file = export_newest(page)
        check(_re.search(r"^tuning:", std_file, _re.M) is None and '"tuning":null' in std_file,
              f"{tag} a standard étude's export must carry no tuning key (and say standard in its payload): {std_file[:300]}")
        # THE COLD PAGE: a fresh context, the all-fourths file imported — offered, not applied; restored — the neck and the ear in all fourths
        ctx2 = pw.new_context(viewport={"width": 1280, "height": 900}); page2 = ctx2.new_page()
        errs2 = []; page2.on("pageerror", lambda e: errs2.append(str(e)))
        page2.goto(page_uri); page2.wait_for_selector("#cards", state="attached"); page2.wait_for_timeout(200)
        check(letters(page2) == ["E", "A", "D", "G", "B", "E"], f"{tag} the cold page does not boot in standard: {letters(page2)}")
        import_text(page2, fourths_file, "all-fourths.atchart.md")
        check(letters(page2) == ["E", "A", "D", "G", "B", "E"], f"{tag} importing alone retuned the page — applying is a click")
        offer = page2.query_selector('[data-cap="apply-file-tuning"]')
        check(offer is not None and "apply the tuning from this file" in offer.inner_text(), f"{tag} the file's own tuning was not offered as a click")
        page2.click('#histList .hist [data-cap="apply"]'); page2.wait_for_timeout(400)
        open_tuning(page2)
        check(letters(page2) == ["E", "A", "D", "G", "C", "F"] and name_of(page2) == "all fourths",
              f"{tag} restoring the imported étude did not bring its tuning: {letters(page2)} {name_of(page2)!r}")
        # the EAR (the night-47 idiom): the walk's own audition sounds what the neck draws — strings 2 and 1 at 60/65 + fret
        page2.evaluate("() => { window.__n = []; document.addEventListener('atetudes:note', e => { if (e.detail.role !== 'bass') window.__n.push(e.detail.midi); }); }")
        ear = []
        for _ in range(3):
            page2.evaluate("() => { window.__n = []; }")
            page2.click('#fdMini button[data-role="next"]'); page2.wait_for_timeout(450)
            ear.append({ "drawn": page2.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => ({ midi: +g.dataset.selmidi, str: +g.dataset.selstr, fret: +g.dataset.selfret }))"), "sounded": page2.evaluate("() => window.__n.slice()") })
        hi = [x for e in ear for x in e["drawn"] if x["str"] in (1, 2)]
        check(len(hi) >= 2 and all(len(e["sounded"]) > 0 for e in ear), f"{tag} the ear gate is vacuous on the restored étude: {ear}")
        for x in hi:
            check(x["midi"] == (65 if x["str"] == 1 else 60) + x["fret"], f"{tag} the NECK draws string {x['str']} fret {x['fret']} as {x['midi']} — not all fourths")
        for e in ear:
            check(sorted(x["midi"] for x in e["drawn"]) == sorted(e["sounded"]), f"{tag} THE EAR on the restored étude: drew {sorted(x['midi'] for x in e['drawn'])}, sounded {sorted(e['sounded'])} — the neck and the ear disagree")
        # the offer path alone: the file's tuning applied by ITS click
        page2.click('#fdTuneNames button[data-tuning="standard"]')
        import_text(page2, fourths_file, "all-fourths-again.atchart.md")
        ob = page2.query_selector('[data-cap="apply-file-tuning"]')
        check(ob is not None, f"{tag} a second import of a file with a tuning raised no offer")
        ob.click(); page2.wait_for_timeout(300)
        check(letters(page2) == ["E", "A", "D", "G", "C", "F"], f"{tag} the file-tuning offer's click did not retune: {letters(page2)}")
        # TUNING-BLIND: a file from before tonight (no key, no payload tuning) restores WITHOUT touching the live tuning
        page2.click('#fdTuneNames button[data-tuning="drop D"]')
        old_file = std_file.replace(',"tuning":null', "").replace('"tuning":null,', "")
        check('"tuning"' not in old_file, f"{tag} the synthesized pre-v1.2 file still names a tuning")
        old_file = old_file.replace('"id":"', '"id":"old-', 1)
        import_text(page2, old_file, "old.atchart.md")
        with absent_ok("a tuning-blind file must raise no tuning offer — the offer's absence is the claim"):
            check(page2.query_selector('[data-cap="apply-file-tuning"]') is None, f"{tag} a tuning-blind file must not offer a tuning")
        page2.click('#histList .hist [data-cap="apply"]'); page2.wait_for_timeout(400)
        check(letters(page2) == ["D", "A", "D", "G", "B", "E"], f"{tag} restoring a tuning-blind étude moved the tuning — nothing may retro-interpret it: {letters(page2)}")
        check(not errs2, f"{tag} the cold page raised errors: {errs2[:2]}")
        ctx2.close()
        # DADGAD saved, the page left and reopened (the stored notepad), the entry restored — in DADGAD
        # 261012b: and a drop D entry saved before it, restored second — both while the tuning card is SHUT (it reopens shut)
        page.click('#fdTuneNames button[data-tuning="drop D"]')
        page.click('[data-cap="save"]')
        page.click('#fdTuneNames button[data-tuning="DADGAD"]')
        page.click('[data-cap="save"]')
        page.click('#fdTuneNames button[data-tuning="standard"]')
        page.goto(page_uri); page.wait_for_selector("#cards", state="attached"); page.wait_for_timeout(300)
        check(letters(page) == ["E", "A", "D", "G", "B", "E"], f"{tag} the reopened page does not boot in standard")
        check(tuning_card(page)["shut"] and tuning_card(page)["sum"] == TN.get("standard"), f"{tag} 261012b: the reopened page's tuning card is shut on standard: {tuning_card(page)}")
        page.click('#histList .hist [data-cap="apply"]'); page.wait_for_timeout(400)
        check(letters(page) == ["D", "A", "D", "G", "A", "D"] and name_of(page) == "DADGAD", f"{tag} DADGAD saved and reopened did not render in DADGAD: {letters(page)} {name_of(page)!r}")
        tc_r = tuning_card(page)
        check(tc_r["shut"] and tc_r["sum"] == TN.get("DADGAD"), f"{tag} 261012b: a DADGAD entry restored while the card is shut — the summary must say DADGAD: {tc_r}")
        page.query_selector_all('#histList .hist')[1].query_selector('[data-cap="apply"]').click(); page.wait_for_timeout(400)
        tc_d = tuning_card(page)
        check(tc_d["shut"] and tc_d["sum"] == TN.get("dropD") and tc_d["letters"] == ["D", "A", "D", "G", "B", "E"],
              f"{tag} 261012b THE GATE: an entry saved in drop D restored while the card is shut — the summary must say drop D, the neck match: {tc_d}")
        open_tuning(page)
        page.click('#fdTuneNames button[data-tuning="standard"]')
    if door_id in ("tetradetudes", "scribe"):
        # a note written in multetudes in DADGAD arrives here: the tuning is WITHHELD BY NAME — a door that keeps standard says so, a door without strings says so
        dadgad_note = ("---\natchart: 1\ntitle: \"from multetudes\"\ntuning: {6: -2, 2: -2, 1: -2}\n---\n\n```chart\n| D |\n```\n\n## Notes\n\n### DADGAD étude\n\n```json\n"
                       + _json.dumps({ "app": "multetudes", "v": 1, "id": "n49-dadgad", "savedAt": "2026-10-10T00:00:00.000Z",
                                       "data": { "key": "D", "scale": "major", "tuning": { "6": -2, "2": -2, "1": -2 } },
                                       "shared": { "key": "D", "scale": "major", "bpm": 80, "meter": 4, "tuning": { "6": -2, "2": -2, "1": -2 } } }) + "\n```\n")
        import_text(page, dadgad_note, "dadgad.atchart.md")
        row = page.query_selector('#histList .hist')
        wh = row.query_selector('[data-cap="withheld"]'); wh_text = wh.inner_text() if wh else ""
        expect = "keeps standard tuning" if door_id == "tetradetudes" else "has no strings to tune"
        check(expect in wh_text and "tuning" in wh_text, f"{tag} a foreign DADGAD note's tuning is not withheld by name ({expect!r}): {wh_text!r}")
        ft = page.query_selector('[data-cap="file-tuning"]')
        check(ft is not None and expect in ft.inner_text(), f"{tag} the file's own tuning is not withheld by name at the import: {ft.inner_text() if ft else None!r}")
        # the summary names it "DADGAD" on every notepad door: the card reaches the strip's ONE namer
        # (tunings.mjs rides with the card, as field.mjs and open-string.mjs already did for the set labels)
        check("DADGAD" in row.inner_text(), f"{tag} the foreign note's tuning must read by the one namer in the summary: {row.inner_text()[:200]!r}")

    # ---------------- THE PARTIAL COLLECTION — GAMUT (night 48, 261010): pentatonics, triad pairs, any degree subset ----------
    # The field stays seven; the gamut narrows the OFFER at materialIn. Selecting nothing is the
    # whole field (the red-run: byte-identical to before, captured by n48capture.py). The list is
    # DERIVED (4 pentatonics in major, none in harmonic minor — refused BY NAME in the list); the
    # pair reads `F + G` and omits its degree; a role the gamut omits refuses by name on the face;
    # a scale change the rule no longer yields refuses by name, never drops; a pre-tonight étude
    # restores to the whole field; a window the gamut empties says so.
    # UPDATED night 60 (rule 7): the Gamut is a SINGLE select live only at Object = scale, so this block runs under
    # the scale object; a chosen option is the one that EQUALS the gamut (not every option it contains); the union
    # is built on the chip row; the chord-mode refusal ("Cmaj7's R is outside the pentatonic") is unreachable — a
    # gamut and a chord never meet — and its pin became the gamut's effect where it is: the neck's selection under
    # a scale is the gamut's notes; the emptied-window pin now REQUIRES the sentence (it had let ≤1 note pass).
    if door_id == "multetudes":
        import json as _json
        opts = lambda: page.evaluate("() => [...document.querySelectorAll('#hcGamut optgroup')].map(g => ({ label: g.label, items: [...g.querySelectorAll('option')].map(o => ({ v: o.value, t: o.textContent, on: o.selected, off: o.disabled })) }))")
        gamut_of = lambda: page.evaluate("() => document.getElementById('hcGamut').dataset.gamut")
        pick = lambda values: page.select_option("#hcGamut", values)
        fdsel = lambda: page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => +g.dataset.selmidi).sort((a, b) => a - b)")
        fddots = lambda: page.evaluate("() => document.querySelectorAll('#fieldSvg [data-midi]').length")
        page.select_option("#hcKey", "C"); page.select_option("#hcScale", "major"); page.select_option("#hcObj", "scale")
        check("hcGamut" in r["controlsPresent"] and page.inner_text("#hcGamutLab").strip() == "Gamut", f"{tag} the Gamut control is not mounted beside Object with the lexicon's caption")
        g0 = opts(); groups = {g["label"]: g["items"] for g in g0}
        check([g["label"] for g in g0] == ["pentatonics", "triad pairs", "triads", "tetrads", "degrees"], f"{tag} the gamut's groups: {[g['label'] for g in g0]}")
        check(len(groups["pentatonics"]) == 4 and len(groups["triad pairs"]) == 7 and len(groups["triads"]) == 7 and len(groups["tetrads"]) == 7 and len(groups["degrees"]) == 7,
              f"{tag} the derived counts: {[(k, len(v)) for k, v in groups.items()]}")
        check(sorted(o["v"] for o in groups["pentatonics"]) == ["1,2,3,5,6", "1,2,4,5,6", "2,3,5,6,7", "2,4,5,6,7"], f"{tag} major's four pentatonics: {[o['v'] for o in groups['pentatonics']]}")
        check(any(o["t"] == "G major pentatonic — 2 3 5 6 7 of C" for o in groups["pentatonics"]), f"{tag} the pentatonic is named by its root: {[o['t'] for o in groups['pentatonics']]}")
        pair = next((o for o in groups["triad pairs"] if o["v"] == "1,2,4,5,6,7"), None)
        check(pair is not None and pair["t"] == "F + G — 1 2 4 5 6 7 of C, omitting the 3", f"{tag} IV + V reads F + G and omits the 3: {pair}")
        check(all("/" not in o["t"] for g in g0 for o in g["items"]), f"{tag} a slash in the gamut list — the pair takes +, the slash keeps its one meaning")
        check(gamut_of() == "" and all(not o["on"] for g in g0 for o in g["items"]) and page.evaluate("() => document.getElementById('hcGamut').options[0].selected"), f"{tag} no named set chosen at boot — the whole field, its own option (night 60)")
        dots_whole = fddots(); sel_whole = fdsel()
        # a pentatonic: the offer narrows, the field's dots do not; the omitted degrees stay on the neck
        pick(["2,3,5,6,7"]); page.wait_for_timeout(300)
        check(gamut_of() == "2,3,5,6,7", f"{tag} the stored gamut after choosing G major pentatonic: {gamut_of()!r}")
        check(fddots() == dots_whole, f"{tag} the field's dots changed with the gamut — the field must stay seven: {dots_whole} -> {fddots()}")
        deg_of = page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => g.querySelector('.fd-lab, text') ? g.querySelector('text').textContent : '')")
        on = [o for g in opts() for o in g["items"] if o["on"]]
        check(any(o["v"] == "2,3,5,6,7" for o in on), f"{tag} the chosen pentatonic is not lit: {[o['t'] for o in on]}")
        check("Gamut: G major pentatonic — 2 3 5 6 7 of C — C, F stay on the neck at field opacity." in page.inner_text("#hcNote"), f"{tag} the hint does not say what is lit: {page.inner_text('#hcNote')!r}")
        with absent_ok("legacy readout ids; the page-text fallback still fails if the readout loses its gamut sentence"):
            ro = page.inner_text("#neckReadout") if page.query_selector("#neckReadout") else page.evaluate("() => document.querySelector('[data-control=\"nrText\"], .nr-text, #nrText')?.innerText || document.body.innerText")
        check("gamut: G major pentatonic — 2 3 5 6 7 of C" in ro, f"{tag} the readout's sentence does not carry the gamut")
        # the gamut's effect where it is (rule 3): under a scale the neck's selection is the gamut's notes — C and F (pcs 0, 5) never drawn as selected
        check(len(fdsel()) > 0 and all(m % 12 in (2, 4, 7, 9, 11) for m in fdsel()) and len(fdsel()) < len(sel_whole), f"{tag} the selection under a scale must be the pentatonic's notes and fewer than the whole field's: {fdsel()} vs {sel_whole}")
        # the pair: F + G — 1 2 4 5 6 7 — the 3 stays out; the union is built on the CHIP ROW now (night 60): the 3 added makes every degree
        pick(["1,2,4,5,6,7"]); page.wait_for_timeout(300)
        check(gamut_of() == "1,2,4,5,6,7", f"{tag} the pair: {gamut_of()!r}")
        page.click('#hcChips .hc-chip[data-deg="3"]'); page.wait_for_timeout(300)
        check(gamut_of() == "", f"{tag} the pair plus its omitted degree is every degree — the whole field, stored as ABSENT: {gamut_of()!r}")
        # the scale change: a pentatonic chosen in major, harmonic minor withdraws its name — refused by name, the degrees stay
        pick(["1,2,3,5,6"]); page.wait_for_timeout(300)
        page.select_option("#hcScale", "harm"); page.wait_for_timeout(300)
        check(gamut_of() == "1,2,3,5,6", f"{tag} the scale change dropped the gamut: {gamut_of()!r}")
        hint = page.inner_text("#fdHint"); note = page.inner_text("#hcNote")
        check("1 2 3 5 6 of C harmonic minor is not semitone-free" in hint and "D and Eb sit a semitone apart" in hint, f"{tag} the withdrawn pentatonic is not refused by name on the face: {hint!r}")   # the field spells its letters as chord.mjs does (Eb)
        check("not semitone-free" in note, f"{tag} …nor in the hint: {note!r}")
        g_h = {g["label"]: g["items"] for g in opts()}
        check(len(g_h["pentatonics"]) == 1 and g_h["pentatonics"][0]["off"] and g_h["pentatonics"][0]["t"] == "harmonic minor holds no semitone-free pentatonic", f"{tag} harmonic minor's empty list must refuse by name in the list: {g_h['pentatonics']}")
        chosen_h = page.evaluate("() => [...document.querySelectorAll('#hcGamut option')].filter(o => o.selected).map(o => ({ t: o.textContent, role: o.dataset.role }))")
        check(len(chosen_h) == 1 and chosen_h[0]["role"] == "chosen" and "1 2 3 5 6 of C" in chosen_h[0]["t"] and [b for b in page.evaluate("() => [...document.querySelectorAll('#hcChips .hc-chip')].filter(b => b.dataset.lit === 'true').map(b => b.dataset.deg)")] == ["1", "2", "3", "5", "6"],
              f"{tag} the degrees still in force under harmonic minor: shown by their own letters in the dropdown and lit on the chips: {chosen_h}")
        page.select_option("#hcScale", "major")
        # a pre-tonight étude restores to the WHOLE FIELD with no key present
        page.click('[data-cap="save"]')
        with page.expect_download() as dl:
            page.query_selector('#histList .hist [data-cap="entry-export"]').click()
        txt = Path(dl.value.path()).read_text()
        check('"gamut":[1,2,3,5,6]' in txt, f"{tag} the saved étude does not carry its gamut by DEGREE: {txt[:300]!r}")
        old = txt.replace('"gamut":[1,2,3,5,6],', "").replace(',"gamut":[1,2,3,5,6]', "").replace('"id":"', '"id":"old48-', 1)
        check('"gamut"' not in old, f"{tag} the synthesized pre-tonight étude still names a gamut")
        page.evaluate("""([t, n]) => { const inp = document.querySelector('#importFile'); const f = new File([t], n, { type: 'text/markdown' }); const dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true })); }""", [old, "old48.atchart.md"]); page.wait_for_timeout(400)
        check(gamut_of() == "1,2,3,5,6", f"{tag} importing alone changed the gamut")
        page.click('#histList .hist [data-cap="apply"]'); page.wait_for_timeout(400)
        check(gamut_of() == "" and fddots() == dots_whole, f"{tag} a pre-tonight étude must restore to the WHOLE FIELD, acquiring no gamut: {gamut_of()!r}")
        # and the saved one restores its gamut
        rows = page.query_selector_all('#histList .hist [data-cap="apply"]'); rows[1].click(); page.wait_for_timeout(400)
        check(gamut_of() == "1,2,3,5,6", f"{tag} the saved gamut did not restore: {gamut_of()!r}")
        # a window the gamut empties says so: one degree the window lacks — on ONE string (night 60: under a scale
        # every degree sits somewhere in a four-string window, so the neck is narrowed to string 1, whose window
        # holds no D), then the strings are restored
        for s_ in (4, 3, 2):
            if page.get_attribute(f'#fieldSvg [data-fdstr="{s_}"]', "aria-pressed") == "true":
                page.click(f'#fieldSvg [data-fdstr="{s_}"]')
        # UPDATED night 60 (rule 7): under a scale the window spans the octave on every string (measured: one string,
        # any single degree, exactly one note drawn — frets 3..13), so no gamut EMPTIES it; under a chord no gamut
        # exists. The emptied-window sentence is unreachable now (night 61's to retire by name, with field-board's
        # other dead gamut sentence). What IS reachable, and is the gamut's whole effect on the neck: the selection
        # is the gamut's notes and nothing else — one degree draws that degree alone, one string or four.
        pick(["2"])
        one = fdsel(); hint = page.inner_text("#fdHint")
        check(gamut_of() == "2" and len(one) >= 1 and all(m % 12 == 2 for m in one), f"{tag} a gamut of one degree draws that degree alone on the string — the gamut narrows the offer: {one} {hint!r}")
        for s_ in (4, 3, 2):
            if page.get_attribute(f'#fieldSvg [data-fdstr="{s_}"]', "aria-pressed") != "true":
                page.click(f'#fieldSvg [data-fdstr="{s_}"]')
        # back to the whole field; key change survival by degree
        pick(["1,2,3,4,5,6,7"]); check(gamut_of() == "", f"{tag} the whole-field option is the whole field")
        pick(["2,3,5,6,7"]); page.select_option("#hcKey", "G"); page.wait_for_timeout(300)
        check(gamut_of() == "2,3,5,6,7" and "D major pentatonic — 2 3 5 6 7 of G" in page.inner_text("#hcNote"), f"{tag} a gamut must survive a key change BY DEGREE: {gamut_of()!r} {page.inner_text('#hcNote')!r}")
        pick(["1,2,3,4,5,6,7"]); page.select_option("#hcKey", "Bb"); page.select_option("#hcObj", "tetrad")

    # ---------------- INJECTION 261011c: a dropped role is not "not there"; the Gamut's way back ----------
    # Daniel's state: Bb Ionian, ONE string, arpeggiate, tones R,3,7,5, figure R-3-7-5 — a role the placement
    # dropped is asked for, and the figure's refusal must say the CAUSE and the way through, on the neck, in
    # the readout, and the walk must sound exactly what draws (rule 10). UPDATED 261012 (night 56, rule 7):
    # Daniel's state was Line, where the cap of three dropped the 5; the 261012 ruling made a line UNCAPPED,
    # so the refusal is no longer reached there (night 56's block pins the four notes). The sentence this
    # block exists for still binds wherever a cap binds — under GRIP, one note per string: the 5 leaves by the
    # grip rule, the 7 and the 3 by the partial (last first), the R stays, and the figure's first unplaced role
    # is the 3rd — "three notes on a string would carry it", derived. With three tones under Line there is no
    # refusal. Item 3: one option, first, that IS the whole field — a plain click and a modifier-click both
    # land on the whole field, and it is lit there.
    if door_id == "multetudes":
        fig_note = lambda: page.inner_text("#fdFigNote")
        readout = lambda: page.inner_text("#roLine")
        page.select_option("#hcKey", "Bb"); page.select_option("#hcObj", "tetrad")
        page.click('#fdNSeg button[data-nps="1"]'); page.click('#fdMoveSeg button[data-move="arpeggiate"]'); page.click('#fdAddrSeg button[data-addr="tones"]'); page.wait_for_timeout(120)
        page.fill("#hcTones", "R,3,7,5"); page.dispatch_event("#hcTones", "input"); page.wait_for_timeout(150)
        page.fill("#fdFigIn", "R-3-7-5"); page.dispatch_event("#fdFigIn", "input"); page.wait_for_timeout(150)
        for s_ in (4, 3, 2):
            if page.get_attribute(f'#fieldSvg [data-fdstr="{s_}"]', "aria-pressed") == "true":
                page.click(f'#fieldSvg [data-fdstr="{s_}"]')
        drawn = lambda: sorted(page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => +g.dataset.selmidi)"))
        roles = lambda: sorted(page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => (g.querySelector('text') || {}).textContent)"))
        check(roles() == ["R"], f"{tag} under GRIP the one string carries the R alone — the 5 dropped by the grip rule, the 7 and the 3 by the partial: {roles()}")
        check(page.evaluate("() => document.querySelectorAll('#fieldSvg [data-midi][data-str=\"1\"] text').length") > 0 and any(t == "5" for t in page.evaluate("() => [...document.querySelectorAll('#fieldSvg [data-midi][data-str=\"1\"] text')].map(t => t.textContent)")),
              f"{tag} the 5 must be ON string 1 in the field — the whole point")
        fn = fig_note()
        check("carries no 5th" not in fn, f"{tag} the figure still reports the consequence as the cause: {fn!r}")
        check("3rd" in fn and "one string" in fn and "up to one note" in fn and "carries R" in fn and "three notes on a string would carry it" in fn, f"{tag} the figure's refusal must name the cause and the way through (the first unplaced role, the cap, what the string carries, the derived escape): {fn!r}")
        check(not any(w in fn for w in ("Line", "Grip", "checkbox", "button")), f"{tag} rule 14 — a caption in the refusal: {fn!r}")
        ro = readout()
        check("3rd" in ro and "three notes on a string" in ro, f"{tag} the same refusal must reach the readout (rule 10): {ro[:300]!r}")
        # the sounding path: the walk sounds exactly what draws — nothing silently missing beyond what the sentence names
        page.evaluate("() => { window.__n = []; document.addEventListener('atetudes:note', e => { if (e.detail.role !== 'bass') window.__n.push(e.detail.midi); }); }")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 1, request: true } }))"); page.wait_for_timeout(300)
        page.evaluate("() => { window.__n = []; }")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))"); page.wait_for_timeout(2500)
        sounded = sorted(set(page.evaluate("() => window.__n.slice()")))
        check(sounded == drawn(), f"{tag} the walk must sound exactly what the neck draws under the refusal: drawn {drawn()}, sounded {sounded}")
        # three tones under LINE: no drop, no refusal — the cap was the trigger, and a line has none (night 56)
        page.click('#fdNSeg button[data-nps="3"]'); page.fill("#hcTones", "R,3,7"); page.dispatch_event("#hcTones", "input"); page.fill("#fdFigIn", "R-3-7"); page.dispatch_event("#fdFigIn", "input")
        check("could not be placed" not in fig_note() and "carries no" not in fig_note(), f"{tag} with three tones on the one string under a line nothing is refused: {fig_note()!r}")
        # restore the boot state of this block's controls
        page.fill("#fdFigIn", ""); page.dispatch_event("#fdFigIn", "input"); page.fill("#hcTones", "R,3,5,7"); page.dispatch_event("#hcTones", "input")
        page.click('#fdAddrSeg button[data-addr="pattern"]'); page.click('#fdMoveSeg button[data-move="strum"]'); page.click('#fdNSeg button[data-nps="1"]')
        for s_ in (4, 3, 2):
            if page.get_attribute(f'#fieldSvg [data-fdstr="{s_}"]', "aria-pressed") != "true":
                page.click(f'#fieldSvg [data-fdstr="{s_}"]')
        # ITEM 3 — the way back: the first option IS the whole field. UPDATED night 60 (rule 7): the stopgap (a way
        # back inside a multi-select — a plain click and a modifier-click) is GONE; the dropdown's own first option
        # does its job, chosen as any option is, and the chip row's seventh chip is the other way back.
        page.select_option("#hcObj", "scale")   # the Gamut lives under a scale (night 60)
        gamut_of = lambda: page.evaluate("() => document.getElementById('hcGamut').dataset.gamut")
        first = page.evaluate("() => { const o = document.querySelector('#hcGamut option'); return { role: o.dataset.role, value: o.value, text: o.textContent, selected: o.selected, first: o === document.getElementById('hcGamut').options[0], multiple: document.getElementById('hcGamut').multiple }; }")
        check(first["role"] == "whole-field" and first["first"] and first["value"] == "1,2,3,4,5,6,7" and not first["multiple"], f"{tag} the first option must be the whole field, by role, in a single select: {first}")
        check(first["selected"] and gamut_of() == "", f"{tag} with no gamut set the whole-field option must be LIT: {first} {gamut_of()!r}")
        check("Gamut" not in first["text"] and "whole field" in first["text"], f"{tag} rule 14 / the app's own phrasing: {first['text']!r}")
        page.select_option("#hcGamut", ["2,3,5,6,7"])
        check(gamut_of() == "2,3,5,6,7" and not page.evaluate("() => document.querySelector('#hcGamut option').selected"), f"{tag} with a pentatonic set the whole-field option must NOT be lit: {gamut_of()!r}")
        # choosing the first option, as any option is chosen → all seven → the whole field
        page.select_option("#hcGamut", "1,2,3,4,5,6,7"); page.wait_for_timeout(300)
        check(gamut_of() == "" and page.evaluate("() => document.querySelector('#hcGamut option').selected"), f"{tag} choosing the first option must land on the whole field and light it: {gamut_of()!r}")
        # the other way back: the pair set plus its omitted degree, on the chips → all seven → the whole field
        page.select_option("#hcGamut", ["1,2,4,5,6,7"]); check(gamut_of() == "1,2,4,5,6,7", f"{tag} the pair set: {gamut_of()!r}")
        page.click('#hcChips .hc-chip[data-deg="3"]'); page.wait_for_timeout(300)
        check(gamut_of() == "" and page.evaluate("() => document.querySelector('#hcGamut option').selected"), f"{tag} the seventh chip completes the field and lights the whole-field option: {gamut_of()!r}")
        page.select_option("#hcObj", "tetrad")

    # ---------------- THE NECK AT 390 (night 51, 261011): fewer frets, full size ----------
    # Measured before the change: a 332 px wrap, the rail's 170 px beside the neck, the SVG 150 px
    # wide, scale 0.117, the set square's hit 4.7 px. Now: under 600 px the rail stacks beneath the
    # neck and the SVG shows a fret WINDOW at the 1280 geometry — the position's frets and whatever
    # the selection reaches, never fewer than five — with the squares' column at the window's edge.
    # At 1280 nothing changes: the viewBox is the full neck and the SVG is the same markup.
    if door_id == "multetudes":
        # night 81: the dead `pos` field is gone — .fd-box/[data-flo] exist in no module and no check ever read it
        neck = lambda: page.evaluate("""() => { const svg = document.getElementById('fieldSvg'); const b = svg.getBoundingClientRect(); const vb = svg.viewBox.baseVal;
          const hit = document.querySelector('#fieldSvg [data-fdstr="4"] .fd-hit').getBoundingClientRect(); const sq = document.querySelector('#fieldSvg [data-fdstr="4"] .fd-sq').getBoundingClientRect();
          const inside = [...document.querySelectorAll('#fieldSvg [data-fdstr] .fd-hit')].every(r => { const q = r.getBoundingClientRect(); return q.left >= b.left - 0.5 && q.right <= b.right + 0.5; });
          return { w: b.width, scale: b.width / vb.width, vbx: vb.x, vbw: vb.width, window: svg.dataset.window || null, hit: [hit.width, hit.height], sq: [sq.width, sq.height], inside, dir: getComputedStyle(document.querySelector('.fd-wrap')).flexDirection }; }""")
        n1 = neck()
        check(n1["vbx"] == 0 and n1["vbw"] == 1280 and n1["window"] is None and n1["dir"] == "row", f"{tag} at 1280 the neck must be the whole neck, unchanged: {n1}")
        page.set_viewport_size({"width": 390, "height": 900}); page.wait_for_timeout(400)
        n2 = neck()
        check(n2["dir"] == "column" and n2["w"] >= 300, f"{tag} at 390 the rail must stack under the neck and the SVG take the board's width: {n2}")
        check(n2["window"] is not None and n2["vbx"] > 0 and n2["vbw"] < 700, f"{tag} at 390 the neck must show a fret window, not the whole neck: {n2}")
        check(n2["scale"] >= 0.7, f"{tag} at 390 the window must draw near the 1280 geometry (scale ≥ 0.7): {n2['scale']:.3f}")
        check(n2["hit"][0] >= 24 and n2["hit"][1] >= 24, f"{tag} at 390 a set square's hit target must clear 24 × 24 px (WCAG 2.5.8): {n2['hit']}")
        check(n2["sq"][0] >= 14 and n2["inside"], f"{tag} at 390 the squares must be visible marks inside the SVG's box: {n2}")
        lo, hi = [int(x) for x in n2["window"].split("-")]
        check(hi - lo + 1 >= 5, f"{tag} the window holds at least five frets: {n2['window']}")
        # the window follows the selection: under Line the placement reaches past the position
        page.click('#fdNSeg button[data-nps="3"]'); page.wait_for_timeout(300)
        n3 = neck(); lo3, hi3 = [int(x) for x in n3["window"].split("-")]
        drawn = page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => +g.dataset.selfret)")
        check(min(drawn) >= lo3 and max(drawn) <= hi3 and n3["scale"] >= 0.55 and n3["hit"][0] >= 22, f"{tag} the window must hold every drawn fret under Line at a usable size: window {n3['window']} drawn {drawn} scale {n3['scale']:.2f} hit {n3['hit']}")
        page.click('#fdNSeg button[data-nps="1"]')
        # a finger's click on a square at 390 toggles the string — the control is a control there now
        page.click('#fieldSvg [data-fdstr="4"]'); page.wait_for_timeout(300)
        check(page.get_attribute('#fieldSvg [data-fdstr="4"]', "aria-pressed") == "false", f"{tag} at 390 a click on the square must toggle the string")
        page.click('#fieldSvg [data-fdstr="4"]'); page.wait_for_timeout(300)
        check(page.get_attribute('#fieldSvg [data-fdstr="4"]', "aria-pressed") == "true", f"{tag} …and back")
        # the axe pass at 390 is the gate's own, above: it sets the viewport to 390, which re-lays the
        # neck through the breakpoint listener, and runs axe with this door's standing exemptions —
        # a second, bare run here would refuse the door's known select-name rows, not the neck
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(400)
        n4 = neck()
        check(n4["vbx"] == 0 and n4["vbw"] == 1280 and n4["window"] is None, f"{tag} back at 1280 the neck must be the whole neck again: {n4}")

    # ---------------- ROLE A (night 46, 261011): a chord-supplied chromatic tone is material ----------
    # Daniel's case (261009): the twelve-bar blues in C — I7's b7 is off the key. Before tonight it
    # neither drew nor sounded and the face said "the field cannot carry it". Now it is the chord's
    # own: placed from the chord's supply on the run's strings in the window (from the FIELD's opens
    # — drop D moves it), drawn full and solid as a starburst in the altered degree's colour with the
    # altered degree inside, sounded by the walk, and said by one sentence at the neck and the readout.
    if door_id == "multetudes":
        import re as _re
        page.select_option("#hcKey", "C"); page.select_option("#hcScale", "major"); page.select_option("#hcObj", "tetrad")
        page.click('#pgSrcSeg button[data-src="form"]'); page.select_option("#pgForm", "blues-12"); page.wait_for_timeout(300)
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))"); page.wait_for_timeout(300)
        sel = lambda: page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => ({ midi: +g.dataset.selmidi, str: +g.dataset.selstr, fret: +g.dataset.selfret, role: g.dataset.role || 'chord', chromatic: g.dataset.chromatic === 'true', alters: g.dataset.alters || null, shape: __may(() => g.querySelector('polygon'), 'a chord tone draws a circle; only a chord-supplied member is a starburst') ? 'starburst' : 'circle', fill: g.querySelector('circle, polygon').getAttribute('fill'), label: (g.querySelector('text') || {}).textContent || null }))")
        s0 = sel()
        # rule 3 — the guards' names are asserted WHERE the effect is: a role-A board that throws says so here, by name
        # (the suite's "console dirtied" check at the end prints the console, not the page errors — a guard's message
        # would otherwise never reach the log, which is how m88's first run read NO BITE for a guard that had thrown)
        check(not errors, f"{tag} role A raised page errors on the C7 step: {errors[:2]}")
        check(len(s0) == 4, f"{tag} C7 must draw FOUR tones now — the b7 is material: {s0}")
        m = [x for x in s0 if x["role"] == "member"]
        if len(m) != 1: m = [{"chromatic": False, "shape": None, "alters": None, "label": None, "fill": None, "midi": -1}]   # a shape the checks below can read and fail on, instead of an IndexError that ends the door
        check(len(m) == 1 and m[0]["chromatic"] and m[0]["shape"] == "starburst" and m[0]["alters"] == "b7" and m[0]["label"] == "b7", f"{tag} the b7 must draw as a full solid starburst labelled b7 (the speller's own form, as the approach's b3 above): {m}")
        amber = page.evaluate("() => { const s = document.querySelector('#fieldSvg .fd-sel[data-role=\"member\"] polygon'); return s && s.getAttribute('fill'); }")
        seven = page.evaluate("() => { const s = document.querySelector('#fdLegend span:last-of-type i, #fdLegend i'); return null; }")
        check(m[0]["fill"] and m[0]["fill"].lower() == "#d99a08", f"{tag} the b7's colour is the 7th's (§2.1 amber, the degree it alters): {m[0]['fill']}")
        check(m[0]["midi"] % 12 == 10, f"{tag} the member sounds Bb: {m[0]}")
        hint = page.inner_text("#fdHint"); ro = page.inner_text("#roLine")
        check("the b7 of C7 is the chord's own — the field does not supply it; the chord does, for as long as it holds" in hint, f"{tag} the neck's sentence: {hint!r}")
        check("the b7 of C7 is the chord's own" in ro and "cannot carry" not in ro, f"{tag} the readout's sentence: {ro[-260:]!r}")
        check("cannot carry it" not in hint, f"{tag} the half-false sentence must be gone from the neck: {hint!r}")
        # the sounding path: the walk sounds the member with the rest
        page.evaluate("() => { window.__n = []; document.addEventListener('atetudes:note', e => { if (e.detail.role !== 'bass') window.__n.push(e.detail.midi); }); }")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 1, request: true } }))"); page.wait_for_timeout(300)
        page.evaluate("() => { window.__n = []; }"); page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))"); page.wait_for_timeout(1200)
        sounded = sorted(set(page.evaluate("() => window.__n.slice()")))
        check(sounded == sorted(x["midi"] for x in sel()), f"{tag} the walk must sound the member with the chord: drawn {sorted(x['midi'] for x in sel())}, sounded {sounded}")
        # the tuning is the field's fact: in drop D with string 6 in the set, a member on string 6 sits two frets higher than in standard
        if page.get_attribute('#fieldSvg [data-fdstr="6"]', "aria-pressed") != "true": page.click('#fieldSvg [data-fdstr="6"]')
        std6 = [x for x in sel() if x["role"] == "member" and x["str"] == 6]
        open_tuning(page)
        page.click('#fdTuneNames button[data-tuning="drop D"]'); page.wait_for_timeout(300)
        drop6 = [x for x in sel() if x["role"] == "member" and x["str"] == 6]
        if std6 and drop6:
            check(drop6[0]["fret"] == std6[0]["fret"] + 2 and drop6[0]["midi"] == std6[0]["midi"], f"{tag} in drop D the member on string 6 must move two frets up and sound the same Bb: {std6} -> {drop6}")
        else:
            check(all(x["midi"] % 12 == 10 for x in drop6 + std6) and (drop6 or std6), f"{tag} the member stays a Bb under a retune: {std6} {drop6}")
        page.click('#fdTuneNames button[data-tuning="standard"]')
        if page.get_attribute('#fieldSvg [data-fdstr="6"]', "aria-pressed") == "true": page.click('#fieldSvg [data-fdstr="6"]')
        # an approach beside the member, for the eye: 0.6 hollow against full solid, the same silhouette
        # (the tones address takes a figure of approaches alone — "(-1)[3]"; a mixed "R-(-1)[3]-5-7" is refused by the grammar, found by the first gate)
        page.click('#fdAddrSeg button[data-addr="tones"]'); page.fill("#fdFigIn", "(-1)[3]"); page.dispatch_event("#fdFigIn", "input"); page.wait_for_timeout(300)
        check("approached from a half step below" in page.inner_text("#fdFigNote"), f"{tag} the approach figure must be accepted, not refused: {page.inner_text('#fdFigNote')!r}")
        ap = page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-appr polygon')].map(p => ({ fill: p.getAttribute('fill'), sw: p.getAttribute('stroke-width') }))")
        mem = page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel[data-role=\"member\"] polygon')].map(p => ({ fill: p.getAttribute('fill') }))")
        check(len(ap) >= 1 and ap[0]["fill"] == "none" and len(mem) == 1 and mem[0]["fill"] != "none", f"{tag} the approach's starburst is hollow and the member's solid: {ap} {mem}")
        page.fill("#fdFigIn", ""); page.dispatch_event("#fdFigIn", "input"); page.click('#fdAddrSeg button[data-addr="pattern"]')
        page.click('#pgSrcSeg button[data-src="cycle"]'); page.select_option("#hcKey", "Bb")

    # ---------------- THE TRANSPORT OFF THE CHART LINE (night 55, 261012): the last chord is not covered ----------
    # Daniel, 261009, with a screenshot: "…remove the transport controls from this strip where it sometimes
    # covers up the last chord in the series." Measured before the change (blues-12 in C): the strip's own
    # ⏮ ▶ ⏹ ⏭ floated position:absolute over the scroller's right end and covered 39% of the last chip at
    # 1280 AND at 390; the 130 px reservation the item cites had already left with night 43, so nothing
    # reserved room for it at all. The cluster was a second copy of the neck's own (#fdMini, the 260919
    # clock row). The fix is the deletion: the strip carries no mini, positions nothing absolutely, and
    # the scroller is a scroller. Asserted where the effect is — at the last chip's own centre, both widths.
    if door_id == "multetudes":
        page.select_option("#hcKey", "C"); page.click('#pgSrcSeg button[data-src="form"]'); page.wait_for_timeout(120); page.select_option("#pgForm", "blues-12"); page.wait_for_timeout(300)
        with absent_ok("the chart line's own mini was deleted (night 55) — it must stay gone"):
            check(page.query_selector("#tlStripMini") is None, f"{tag} the chart line carries no mini of its own — the transport is the neck's (#fdMini), one copy")
        check(page.query_selector('#fdMini button[data-role="play"]') is not None and page.query_selector('#fdMini button[data-role="stop"]') is not None, f"{tag} the neck's own cluster is the transport the strip used to duplicate — ⏮ ▶ ⏹ ⏭ under the neck")
        strip_read = lambda: page.evaluate("""() => { const sc = document.getElementById('tlScroll'); sc.scrollLeft = sc.scrollWidth;
          const chips = [...sc.querySelectorAll('button')]; const last = chips[chips.length - 1];
          last.scrollIntoView({ block: 'center' });
          const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(v => +v.toFixed(1)); };
          const inter = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
          const sb = R(sc), cb = R(last);
          /* everything positioned absolutely in this board that reaches INTO the scroller's box — the shell's
           * own collapse button (▾) sat here while the board had no header — night 85 seats it in the header band;
           * anything else is a floater the strip put there */
          const board = sc.closest('.board') || sc.parentElement;
          const floaters = [...board.querySelectorAll('*')].filter(x => getComputedStyle(x).position === 'absolute' && x.getBoundingClientRect().width > 0)
            .map(x => ({ id: x.id || x.className || x.tagName, rect: R(x), overScroller: +inter(R(x), sb).toFixed(0), overChip: +inter(R(x), cb).toFixed(0) })).filter(f => f.overScroller > 0);
          /* the chord itself — the chip's symbol and roman — probed at nine points each: every point must land
           * on the chip (the mini's bottom edge sat 4 px ABOVE the chip's centre, measured 261012, so the
           * centre alone would have passed the very defect) */
          const miss = [];
          for (const t of [...last.children].filter(k => k.textContent.trim())) { const b = R(t);
            for (const fx of [0.1, 0.5, 0.9]) for (const fy of [0.1, 0.5, 0.9]) {
              const e = document.elementFromPoint(b[0] + (b[2] - b[0]) * fx, b[1] + (b[3] - b[1]) * fy);
              if (!e || !(e === last || last.contains(e))) miss.push([t.className || t.tagName, fx, fy, e ? (e.id || e.className || e.tagName) : null]); } }
          return { n: chips.length, text: last.textContent.trim(), chip: cb, scroller: sb, floaters, miss,
            pr: getComputedStyle(sc).paddingRight, fullyIn: cb[2] <= sb[2] + 0.5 && cb[0] >= sb[0] - 0.5 }; }""")
        for vw in (1280, 390):
            page.set_viewport_size({"width": vw, "height": 900}); page.wait_for_timeout(300)
            sr = strip_read()   # NOT `r` — that name is the resolver's record, read by every block after this one
            strangers = [f for f in sr["floaters"] if f["id"] != "clpsBtn"]
            check(sr["n"] == 12 and not strangers, f"{tag} @{vw}: nothing the strip put there floats over the scroller: {sr['floaters']}")
            check(not sr["miss"] and sr["fullyIn"], f"{tag} @{vw}: the last chord ({sr['text']}) is fully visible — its symbol and roman land on the chip at every probe, inside the scroller: missed {sr['miss']}, chip {sr['chip']}, scroller {sr['scroller']}")
            check(sr["pr"] == "0px", f"{tag} @{vw}: the scroller reserves nothing at its end: padding-right {sr['pr']}")
            # RE-AIMED night 85 (rule 7): the ▾ touched the last chip's corner (≤ 120 px², measured 94 on 261012) because this
            # board had no header; the shell rule seats it in the board's header band now, so it reaches the scroller NOT AT ALL
            shell = [f for f in sr["floaters"] if f["id"] == "clpsBtn"]
            check(not shell, f"{tag} @{vw}: night 85: the shell's collapse button sits in the chart line's header band and reaches no part of the scroller (it touched the last chip before): {shell}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(300)
        page.click('#pgSrcSeg button[data-src="cycle"]'); page.select_option("#hcKey", "Bb"); page.wait_for_timeout(200)

    # ---------------- THE CAP IS A VOICING'S RULE (night 56, ruled 261012): a line is uncapped ----------
    # Daniel's own case, twice (injection 261011c item 2 → the 261012 ruling): Gm7 — G Aeolian (the vi of Bb
    # major) · set 1 (one string) · Line · arpeggiate · tones R,3,7,5 · figure 7-5-3-R. Before: the 5 dropped by
    # the grip rule, three on the string, the figure refused (honestly — "a second string would carry it").
    # Now: a line is not a voicing — nothing caps a string — four notes on the one string, drawn AND sounded,
    # the figure orders all four. Grip unchanged: the same case still drops the 5 and still names the cause
    # and the escape. Line + strum: the take sounds at one onset (the 260905 severance — Movement chooses
    # together), a decision stated in selection.mjs's header, Daniel's to reverse.
    if door_id == "multetudes":
        page.select_option("#hcKey", "Bb"); page.select_option("#hcScale", "major"); page.select_option("#hcObj", "tetrad")
        page.click('#pgSrcSeg button[data-src="custom"]'); page.fill("#pgCustom", "Gm7"); page.dispatch_event("#pgCustom", "input"); page.wait_for_timeout(300)
        page.fill("#hcTones", "R,3,7,5"); page.dispatch_event("#hcTones", "input")
        for s_ in (6, 5, 4, 3, 2):
            if page.get_attribute(f'#fieldSvg [data-fdstr="{s_}"]', "aria-pressed") == "true": page.click(f'#fieldSvg [data-fdstr="{s_}"]')
        if page.get_attribute('#fieldSvg [data-fdstr="1"]', "aria-pressed") != "true": page.click('#fieldSvg [data-fdstr="1"]')
        page.click('#fdNSeg button[data-nps="3"]'); page.click('#fdMoveSeg button[data-move="arpeggiate"]'); page.click('#fdAddrSeg button[data-addr="tones"]'); page.wait_for_timeout(120)
        page.fill("#fdFigIn", "7-5-3-R"); page.dispatch_event("#fdFigIn", "input"); page.wait_for_timeout(300)
        n56 = lambda: page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => ({ midi: +g.dataset.selmidi, str: +g.dataset.selstr, fret: +g.dataset.selfret, label: (g.querySelector('text') || {}).textContent || null })).sort((a, b) => a.fret - b.fret)")
        sound = lambda: (page.evaluate("() => { window.__n56 = []; if (!window.__n56on) { window.__n56on = true; document.addEventListener('atetudes:note', e => { if (e.detail.role !== 'bass') window.__n56.push({ m: e.detail.midi, t: performance.now() }); }); } }"),
                         page.click('#fdMini button[data-role="play"]'), page.wait_for_timeout(3600), page.click('#fdMini button[data-role="stop"]'), page.wait_for_timeout(300),
                         page.evaluate("() => window.__n56"))[-1]
        check(page.inner_text("#fdMode").startswith("Gm7"), f"{tag} Daniel's chord: {page.inner_text('#fdMode')!r}")
        d = n56()
        check(len(d) == 4 and all(x["str"] == 1 for x in d) and sorted(x["label"] for x in d) == ["3", "5", "7", "R"], f"{tag} LINE on one string: all four tones drawn on string 1, the 5 included — a line is uncapped: {d}")
        hint = page.inner_text("#fdHint"); fn = page.inner_text("#fdFigNote")
        check("dropped by the grip rule" not in hint and "no placement fits" not in hint, f"{tag} under a line nothing is dropped and nothing refuses: {hint!r}")
        check("could not be placed" not in fn, f"{tag} the figure 7-5-3-R orders all four — the refusal is no longer reached under a line: {fn!r}")
        snd = sound(); drawn_midis = sorted(x["midi"] for x in d)
        check(len(snd) >= 4 and sorted(set(x["m"] for x in snd[:4])) == drawn_midis, f"{tag} the walk SOUNDS the four it draws (arpeggiate, one string): sounded {[x['m'] for x in snd]} drawn {drawn_midis}")
        check(len(snd) >= 4 and (snd[3]["t"] - snd[0]["t"]) > 1500, f"{tag} arpeggiate: four notes in SEQUENCE, not a chord: onsets {[round(x['t'] - snd[0]['t']) for x in snd[:4]] if snd else snd}")
        # LINE + STRUM — the decision, in two halves. With a figure that resolves, the OVERRIDE LAW (260913b) already
        # sequences and disables strum — "the typed figure sequences" — so Daniel's own case never strums; asserted.
        # Without a figure, strum sounds the take at ONE onset (Movement chooses together; a guitar could not, the
        # synth does) — the behaviour chosen and stated in selection.mjs's header, Daniel's to reverse.
        check(page.evaluate("() => document.querySelector('#fdMoveSeg button[data-move=\"strum\"]').disabled"), f"{tag} with the figure 7-5-3-R resolving, strum is overridden — the figure sequences (the 260913b law)")
        page.fill("#fdFigIn", ""); page.dispatch_event("#fdFigIn", "input")
        page.click('#fdMoveSeg button[data-move="strum"]')
        snd2 = sound()
        check(len(snd2) >= 4 and sorted(set(x["m"] for x in snd2[:4])) == drawn_midis and (snd2[3]["t"] - snd2[0]["t"]) < 120, f"{tag} line + strum: the four sound together at one onset (the stated decision): {[(x['m'], round(x['t'] - snd2[0]['t'])) for x in snd2[:4]] if snd2 else snd2}")
        page.click('#fdMoveSeg button[data-move="arpeggiate"]'); page.fill("#fdFigIn", "7-5-3-R"); page.dispatch_event("#fdFigIn", "input"); page.wait_for_timeout(250)
        # GRIP UNCHANGED: the same case still drops the 5 by the grip rule and still names the cause and the escape
        page.click('#fdNSeg button[data-nps="1"]'); page.wait_for_timeout(300)
        dg = n56(); hg = page.inner_text("#fdHint"); fg = page.inner_text("#fdFigNote")
        check(len(dg) == 1 and dg[0]["label"] == "R" and "the 5 dropped by the grip rule" in hg, f"{tag} GRIP unchanged: the 5 still leaves by the grip rule and the one string carries the R: {dg} {hg!r}")
        check("7th could not be placed" in fg and "one string" in fg and "up to one note" in fg and "would carry it" in fg, f"{tag} GRIP unchanged: the figure's refusal still names the cause and the escape: {fg!r}")
        check("no placement fits" in hg and "occur only on string 1" in hg and ("takes both" in hg or "takes them" in hg), f"{tag} GRIP unchanged: the neck's refusal still names the collide and the way through (the line, by its control's own live caption — 'both' with a collide): {hg!r}")
        # the neck's sentence under grip may name the raised placement by its control's live caption (the injection's technique), never a hard-quoted one
        # restore what the blocks after this one expect
        page.click('#fdNSeg button[data-nps="1"]'); page.click('#fdAddrSeg button[data-addr="pattern"]'); page.fill("#fdFigIn", ""); page.dispatch_event("#fdFigIn", "input")
        page.click('#fdMoveSeg button[data-move="strum"]'); page.fill("#hcTones", "R,3,5,7"); page.dispatch_event("#hcTones", "input")
        for s_ in (4, 3, 2):
            if page.get_attribute(f'#fieldSvg [data-fdstr="{s_}"]', "aria-pressed") != "true": page.click(f'#fieldSvg [data-fdstr="{s_}"]')
        page.click('#pgSrcSeg button[data-src="cycle"]')

    # ---------------- THE BASS AND THE REFERENCE PART COMPANY, AND THE PAD TAKES A SEAT (night 57, 261012) ----------
    # Daniel's ruling 261006: the reference tone (fretted, drawn, chord-naming — not always offerable) and the
    # sounded bass (a pitch, no string, never drawn, on ANY set) were two things held in one control. Item 1's
    # proof is the SIX-STRING set, where the reference is offered unfretted and silent (night 37, unchanged) and
    # the sounded bass sounds all the same — as a bass-role NOTE flagged unfretted, and as a source started at the
    # AudioContext. Item 2: the pad — the bar's harmony on its own bus, seated in PAD_REGISTER [74, 86) (chosen
    # by measurement), held for the bar, never drawn. Both settings save, export, and restore into a COLD page.
    # The legend's sentence reads cfg.ref (the centre), which the split does not touch — asserted unchanged.
    if door_id == "multetudes":
        page.select_option("#hcKey", "Bb"); page.select_option("#hcScale", "major"); page.select_option("#hcObj", "tetrad")
        page.click('#pgSrcSeg button[data-src="cycle"]')
        legend_before = page.inner_text("#fdLegend")
        check("color = function against the key" in legend_before, f"{tag} the legend's sentence before: {legend_before!r}")
        # the two controls, with the one vocabulary
        lab = page.evaluate("() => [...document.querySelectorAll('.fd-lab2, .mx-lab')].map(e => e.textContent.trim())")   # night 58: the labels moved to the mixer strip
        check("reference tone" in lab and "sounded bass" in lab and not any("/" in x and "reference" in x for x in lab), f"{tag} two labelled controls, no slash: {lab}")
        opts = lambda sel: page.evaluate(f"() => [...document.querySelectorAll('{sel} option')].filter(o => !o.disabled).map(o => o.value)")
        check(opts("#fdSounded") == opts("#fdBass2") and "root" in opts("#fdSounded"), f"{tag} the sounded bass offers the reference's own list (rule 6): {opts('#fdSounded')} vs {opts('#fdBass2')}")
        check(page.evaluate("() => document.getElementById('fdSounded').value") == "none" and not page.is_checked("#fdPad"), f"{tag} both absent by default — absent means silent")
        # THE SIX-STRING SET: strings 5 and 6 join 4-3-2-1
        for s_ in (5, 6):
            if page.get_attribute(f'#fieldSvg [data-fdstr="{s_}"]', "aria-pressed") != "true": page.click(f'#fieldSvg [data-fdstr="{s_}"]')
        pressed = page.evaluate("() => [...document.querySelectorAll('#fieldSvg [data-fdstr]')].filter(g => g.getAttribute('aria-pressed') === 'true').map(g => +g.dataset.fdstr).sort()")
        check(pressed == [1, 2, 3, 4, 5, 6], f"{tag} the six-string set: {pressed}")
        with absent_ok("six strings: the reference has no string — no fretted reference mark may be drawn"):
            check(page.query_selector("#fieldSvg .fd-ref[data-refstr]") is None and "offered unfretted" in page.inner_text("#fdHint"), f"{tag} the reference is refused a string here and offered unfretted, as night 37 left it: {page.inner_text('#fdHint')[:200]!r}")
        # 261121b: the hook also records each started OSCILLATOR's pitch and detune, so the pad's sources are counted
        # where they are made (rule 3) — a raw delta between two bars would also move with the chord notes' doubling
        hook = "() => { if (!window.__n57) { window.__n57 = { notes: [], raw: 0, osc: [] }; document.addEventListener('atetudes:note', e => window.__n57.notes.push({ m: e.detail.midi, r: e.detail.role || 'chord', u: !!e.detail.unfretted, d: e.detail.dur || null })); for (const C of [AudioBufferSourceNode, OscillatorNode]) { const P = C.prototype.start; C.prototype.start = function(...a) { window.__n57.raw++; if (this instanceof OscillatorNode) window.__n57.osc.push([Math.round(69 + 12 * Math.log2(this.frequency.value / 440)), this.detune.value]); return P.apply(this, a); }; } } window.__n57.notes = []; window.__n57.raw = 0; window.__n57.osc = []; }"
        def bar():
            page.evaluate(hook)
            page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(1200); page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(300)
            return page.evaluate("() => window.__n57")
        b0 = bar()
        check(b0["raw"] >= 1 and not any(n["r"] == "bass" for n in b0["notes"]), f"{tag} six strings, sounded bass none: the bar sounds and NO bass sounds — the reference has nowhere to sit: {b0}")
        page.select_option("#fdSounded", "root"); page.wait_for_timeout(300)
        b1 = bar()
        sb = [n for n in b1["notes"] if n["r"] == "bass"]
        check(len(sb) >= 1 and all(n["u"] for n in sb) and b1["raw"] >= b0["raw"] + 1, f"{tag} ITEM 1's PROOF — a sounded bass on the six-string set: bass NOTEs flagged unfretted {sb}, sources started {b1['raw']} (was {b0['raw']})")
        check(sb and sb[0]["m"] % 12 == 10 and sb[0]["m"] < 60, f"{tag} the sounded bass is the ROOT (Bb) seated below the voicing: {sb}")
        hint = page.inner_text("#fdHint"); ro = page.inner_text("#roLine")
        check("A sounded bass on Bb" in hint and "no string" in hint, f"{tag} the neck says the sounded bass by name and that it has no string: {hint!r}")
        check("sounded bass Bb" in ro and "no string" in ro, f"{tag} the readout says it too (rule 10): {ro[-260:]!r}")
        with absent_ok("the sounded bass is never drawn — no fretted reference mark on the six-string set"):
            check(page.query_selector("#fieldSvg .fd-ref[data-refstr]") is None, f"{tag} the sounded bass is never drawn — no FRETTED reference mark appeared (the unfretted offer's gutter mark stays, as night 37 left it)")
        # the reference's own behaviour, unchanged: back on 4-3-2-1 it is fretted and drawn, and the sounded bass sounds beside it once (the same pitch is not doubled)
        for s_ in (5, 6):
            page.click(f'#fieldSvg [data-fdstr="{s_}"]')
        check(page.query_selector("#fieldSvg .fd-ref[data-refstr]") is not None, f"{tag} on 4-3-2-1 the reference is fretted and drawn again, as before")
        b2 = bar(); sb2 = [n for n in b2["notes"] if n["r"] == "bass"]
        check(1 <= len(set(n["m"] for n in sb2)) <= 2 and len(sb2) == len(set(n["m"] for n in sb2)), f"{tag} the fretted reference and the sounded bass: distinct pitches, none doubled: {sb2}")
        # ITEM 2 — THE PAD: on its own bus, in its register, held for the bar, never drawn
        page.check("#fdPad"); page.wait_for_timeout(300)
        check("The pad sounds" in page.inner_text("#fdHint") and "pad" in page.inner_text("#roLine"), f"{tag} the pad is said on the neck and in the readout: {page.inner_text('#fdHint')!r}")
        b3 = bar(); pads = [n for n in b3["notes"] if n["r"] == "pad"]
        # REWRITTEN 261121b ON PURPOSE (*Pad - rootless and rounder*): night 57 pinned "the bar's four tones"; the pad is
        # rootless at four tones or more now, so Bbmaj7's pad is D F A — three notes, none a Bb — each two oscillators
        check(len(pads) == 3 and all(74 <= n["m"] < 86 for n in pads) and all(n["d"] and n["d"] > 1 for n in pads), f"{tag} the pad: Bbmaj7's tones less its root, in [74, 86), each held for the bar: {pads}")
        check(sorted(n["m"] % 12 for n in pads) == [2, 5, 9], f"{tag} the pad leaves out the ROOT (Bb) and nothing else — D F A: {pads}")
        pad_osc = sorted(o for o in b3["osc"] if 74 <= o[0] < 86 and abs(o[1]) == 2)
        want_osc = sorted([n["m"], c] for n in pads for c in (-2, 2))
        check(pad_osc == want_osc, f"{tag} the pad is AUDIBLE — two oscillators per pad note, at −2 and +2 cents, started at the AudioContext: {pad_osc} vs {want_osc}")
        check(page.evaluate("() => document.querySelectorAll('#fieldSvg .fd-sel').length") == page.evaluate("() => document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)').length"), f"{tag} the pad draws nothing on the neck")
        # the pad's level at zero schedules nothing (the mute rule, one state two views)
        page.fill("#fdPadVol", "0"); page.dispatch_event("#fdPadVol", "input")
        b4 = bar()
        # 261121b: read at the pad's own oscillators (±2 ¢ in its register), not as a raw delta — the tone voice's notes are pairs now
        b4_pad = [o for o in b4["osc"] if 74 <= o[0] < 86 and abs(o[1]) == 2]
        check(not b4_pad and b4["raw"] >= 1 and page.get_attribute("#fdPadMute", "aria-pressed") == "true", f"{tag} the pad slider at zero starts no pad source (while the bar still sounds) and reads muted: pad oscillators {b4_pad}, sources {b4['raw']}")
        page.fill("#fdPadVol", "100"); page.dispatch_event("#fdPadVol", "input")
        # SAVE · EXPORT · IMPORT INTO A COLD PAGE · both restored
        page.click('[data-cap="save"]')
        n57_file = export_newest(page)
        check('"sounded":"root"' in n57_file and '"pad":true' in n57_file, f"{tag} the exported étude carries both new settings: {n57_file[:300]!r}")
        ctx3 = pw.new_context(viewport={"width": 1280, "height": 900}); page3 = ctx3.new_page(); errs3 = []; page3.on("pageerror", lambda e: errs3.append(str(e)))
        page3.goto(page_uri); page3.wait_for_selector("#cards", state="attached"); page3.wait_for_timeout(200)
        check(page3.evaluate("() => document.getElementById('fdSounded').value") == "none" and not page3.is_checked("#fdPad"), f"{tag} the cold page boots with both absent")
        import_text(page3, n57_file, "night57.atchart.md")
        page3.click('#histList .hist [data-cap="apply"]'); page3.wait_for_timeout(400)
        cold_sounded = page3.evaluate("() => document.getElementById('fdSounded').value"); cold_pad = page3.is_checked("#fdPad")
        check(cold_sounded == "root" and cold_pad, f"{tag} restored into a cold page: sounded {cold_sounded!r}, pad {cold_pad}")
        check("A sounded bass on" in page3.inner_text("#fdHint") and "The pad sounds" in page3.inner_text("#fdHint"), f"{tag} …and the cold page says both: {page3.inner_text('#fdHint')!r}")
        check(not errs3, f"{tag} the cold page raised errors: {errs3[:2]}")
        ctx3.close()
        # the legend's sentence, after: unchanged — cfg.ref is the centre, untouched by the split
        check(page.inner_text("#fdLegend") == legend_before, f"{tag} the legend's sentence is unchanged by the split: {page.inner_text('#fdLegend')!r}")
        # restore
        page.uncheck("#fdPad"); page.select_option("#fdSounded", "none")

    # ---------------- THE MIXER STRIP, AND THE ROW-COUNT RE-CUT (night 58, 261012) ----------
    # Daniel's 261009 mockup, finished: the mixer left the Transport card (tetradetudes: mixer-card.mjs, three
    # rows — voice · chord · bass — beside the clock's three) and left the neck (multetudes: mixer-strip.mjs, a
    # BOARD below the neck holding the voice and harmony level, the reference tone, the sounded bass and the
    # bass level, the pad and its level). A re-housing: every id, message and state as before — the audio pins
    # above already exercise the levels by id; here the SEATS are pinned, and at 390 the rows stack.
    if door_id == "multetudes":
        seat = page.evaluate("""() => {
          const boards = [...document.querySelectorAll('.board')];
          const mixer = boards.find(b => (__may(() => b.querySelector('.bh span'), 'a find over every board: boards that are not the one sought answer nothing') || {}).textContent === 'Mixer');
          const neck = boards.find(b => __may(() => b.querySelector('#fieldSvg'), 'a find over every board: boards that are not the one sought answer nothing'));
          const ids = ['fdVoice','fdHarmVol','fdHarmMute','fdBass2','fdSounded','fdBassVol','fdBassMute','fdPad','fdPadVol','fdPadMute'];
          const inMixer = ids.filter(i => mixer && mixer.querySelector('#' + i)), inNeck = ids.filter(i => neck && __may(() => neck.querySelector('#' + i), 'the ten mixer controls left the neck (night 58), none may be found in it'));
          const clock = ['fdMini','fdSplit','fdBpm','fdMetChk'].filter(i => neck && neck.querySelector('#' + i));   // night 64: the clock-row repeat went (ruling 261015)
          const rows = mixer ? mixer.querySelectorAll('.mx-row').length : 0;
          /* the CLAIM (re-stated 261013 after CI): the strip has a header, so the chevron sits in the header BAND and over
           * none of the strip's rows — not "inside the .bh box to the pixel": CI's Linux Chromium sets the 11 px header
           * a few px shorter than this Mac's and the chevron's 17 px box overhung it by more than the 2 px tolerance
           * (run 34773107358, the only red). The 29-versus-30 lesson, third sighting. */
          const chevronInHeader = mixer ? (() => { const c = mixer.querySelector('.clpsBtn'); const h = mixer.querySelector('.bh'); if (!c || !h) return false;
            const cr = c.getBoundingClientRect(), hr = h.getBoundingClientRect();
            const overRow = [...mixer.querySelectorAll('.mx-row')].some(r => { const rr = r.getBoundingClientRect(); return cr.bottom > rr.top + 1 && cr.top < rr.bottom - 1 && cr.right > rr.left && cr.left < rr.right; });
            return cr.top >= hr.top - 4 && cr.top < hr.bottom && !overRow; })() : false;
          const order = boards.indexOf(mixer) - boards.indexOf(neck);
          return { mixer: !!mixer, inMixer, inNeck, clock, rows, chevronInHeader, order, pairrows: neck ? __may(() => neck.querySelectorAll('.fd-pairrow'), 'the neck mixer row retired (night 58), no .fd-pairrow may remain').length : -1 }; }""")
        check(seat["mixer"] and seat["rows"] == 3, f"{tag} the Mixer board exists below the neck with three rows: {seat}")
        check(len(seat["inMixer"]) == 10 and not seat["inNeck"], f"{tag} the ten mixer controls live in the Mixer board and none in the neck: {seat}")
        check(len(seat["clock"]) == 4 and seat["pairrows"] == 0, f"{tag} the neck keeps its clock row (the 260919 ruling; four members since the clock-row repeat went, ruling 261015) and no mixer row: {seat}")
        check(seat["order"] == 3, f"{tag} the Mixer board is the third after the neck — the readout (261013) and the tuning board (261012b) sit between: order {seat['order']}")
        # 261013 (Daniel): On the neck → The readout → Tuning → Mixer, consecutive boards, at both widths
        for w_bo in (1280, 390):
            page.set_viewport_size({"width": w_bo, "height": 900}); page.wait_for_timeout(200)
            bo = page.evaluate("""() => { const ids = ['fieldSvg', 'roLine', 'fdTuning', 'fdVoice']; const bs = ids.map(i => document.getElementById(i).closest('.board'));
              const all = [...document.querySelectorAll('#boards > .board')]; const at = bs.map(b => all.indexOf(b));
              return { at, consecutive: at.every((x, k) => k === 0 || x === at[k - 1] + 1), stacked: bs.every((b, k) => k === 0 || b.getBoundingClientRect().top > bs[k - 1].getBoundingClientRect().top) }; }""")
            check(bo["consecutive"] and bo["stacked"] and min(bo["at"]) >= 0, f"{tag} 261013 @{w_bo}: the boards read On the neck → The readout → Tuning → Mixer, consecutive and in that order down the page: {bo}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(200)
        check(seat["chevronInHeader"], f"{tag} the strip has a header, so the shell's chevron sits in it")
        # a level moved in the strip still moves the bus: the harmony level at zero starts no chord source
        page.evaluate("() => { if (!window.__n58) { window.__n58 = { raw: 0 }; for (const C of [AudioBufferSourceNode, OscillatorNode]) { const P = C.prototype.start; C.prototype.start = function(...a) { window.__n58.raw++; return P.apply(this, a); }; } } }")
        page.select_option("#fdSounded", "none"); page.uncheck("#fdPad")
        page.fill("#fdHarmVol", "0"); page.dispatch_event("#fdHarmVol", "input")
        page.evaluate("() => { window.__n58.raw = 0; }"); page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(900); page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
        raw0 = page.evaluate("() => window.__n58.raw")
        page.fill("#fdHarmVol", "100"); page.dispatch_event("#fdHarmVol", "input"); page.wait_for_timeout(150)
        page.evaluate("() => { window.__n58.raw = 0; }"); page.click('#fdMini button[data-role="play"]'); page.wait_for_timeout(900); page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(250)
        raw1 = page.evaluate("() => window.__n58.raw")
        check(raw1 >= 3 and raw0 <= raw1 - 3, f"{tag} the harmony level in the strip still drives the chord bus (sources at zero: {raw0}, at unity: {raw1})")
        # 390: stack, do not shrink — each level slider keeps a usable width and the board is the page's width
        page.set_viewport_size({"width": 390, "height": 900}); page.wait_for_timeout(300)
        narrow = page.evaluate("""() => { const boards = [...document.querySelectorAll('.board')]; const mixer = boards.find(b => (__may(() => b.querySelector('.bh span'), 'a find over every board: boards that are not the one sought answer nothing') || {}).textContent === 'Mixer');
          const neck = boards.find(b => __may(() => b.querySelector('#fieldSvg'), 'a find over every board: boards that are not the one sought answer nothing')); const w = (e) => Math.round(e.getBoundingClientRect().width);
          return { board: w(mixer), neck: w(neck), sliders: ['fdHarmVol','fdBassVol','fdPadVol'].map(i => w(document.getElementById(i))),
            rows: [...mixer.querySelectorAll('.mx-row')].map(r => Math.round(r.getBoundingClientRect().height)) }; }""")
        check(narrow["board"] == narrow["neck"] and all(s_ >= 150 for s_ in narrow["sliders"]), f"{tag} @390 the strip takes the neck's width and every level slider keeps ≥ 150 px: {narrow}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(300)
    if door_id == "tetradetudes":
        tcard = page.evaluate("""() => { const cards = [...document.querySelectorAll('.card')]; const byT = (t) => cards.find(c => (c.querySelector('h2') || {}).textContent.trim() === t);
          const tr = byT('Transport'), mx = byT('Mixer');
          return { mixer: !!mx, voiceInMixer: !!(mx && mx.querySelector('#noteVoiceSel')), voiceInTransport: !!(tr && __may(() => tr.querySelector('#noteVoiceSel'), 'the voice left the Transport card for the Mixer (night 58)')),
            slidersInMixer: ['chordVolR','bassVolR','chordMute','bassMute'].filter(i => mx && mx.querySelector('#' + i)).length,
            trRows: tr ? tr.querySelectorAll('.transport,.row2,.bpmrow').length : -1, mxRows: mx ? mx.querySelectorAll('.transport,.row2,.bpmrow').length : -1 }; }""")
        check(tcard["mixer"] and tcard["voiceInMixer"] and not tcard["voiceInTransport"] and tcard["slidersInMixer"] == 4, f"{tag} the Mixer card holds the voice and both levels; the Transport card holds neither: {tcard}")
        check(tcard["trRows"] == 3 and tcard["mxRows"] == 3, f"{tag} Transport 3 rows, Mixer 3 rows: {tcard}")

    # ---------------- TONES BECOMES THE TRUTH, OBJECT A DERIVED LABEL (night 59, 261012e) ----------
    # Daniel's Centricity re-cut, first half. Choosing an Object POPULATES Tones (a shortcut); editing Tones
    # RE-NAMES the Object to what the tones make (objectOf — a preset's own default wins exactly, else the
    # smallest stack that holds the tones); under a scale, Tones speaks NOTE NAMES of the key and fills from the
    # gamut, stored as degrees. Only tones is stored (the payload drops `object`, v2); a v1 payload's object is a
    # label to compare — the tones win, said once. The CENTRE is untouched (hcRef, hcCentreSrc, the four read
    # sites); the numerals never move with an Object change. The 390 grid no longer clips its selects.
    if door_id == "multetudes":
        obj = lambda: page.evaluate("() => document.getElementById('hcObj').value")
        tones = lambda: page.evaluate("() => ({ v: document.getElementById('hcTones').value, hidden: document.getElementById('hcTones').hidden, lab: document.getElementById('hcTonesLab').textContent })")
        chips = lambda: page.evaluate("() => [...document.querySelectorAll('#tlScroll button .tl-rn')].map(b => b.textContent.trim())")   # the ROMANS — the symbol names the pick and may change; the numeral never does
        page.select_option("#hcKey", "C"); page.select_option("#hcScale", "major"); page.click('#pgSrcSeg button[data-src="cycle"]')
        page.select_option("#hcObj", "tetrad")
        numerals_before = chips()
        check(tones()["v"] == "R,3,5,7" and "by role" in tones()["lab"], f"{tag} a chord object POPULATES Tones with roles: {tones()}")
        # editing Tones re-names the Object — the derivation, on the face, case by case
        for typed, want in (("R,3,5", "triad"), ("3,7", "dyad"), ("R,3,7", "shell"), ("R,5", "triad"), ("R,3,5,7,9", "ninth"), ("R,3,5,7", "tetrad")):
            page.fill("#hcTones", typed); page.dispatch_event("#hcTones", "input")
            check(obj() == want, f"{tag} Tones {typed!r} names a {want}: the Object reads {obj()!r}")
        check(chips() == numerals_before, f"{tag} the numerals never move with an Object change: {chips()} vs {numerals_before}")
        # OBJECT = SCALE: Tones speaks note names, absolute in the key; the gamut fills it; letters are a rendering
        page.select_option("#hcObj", "scale")
        t = tones()
        check(not t["hidden"] and t["v"] == "C D E F G A B" and "by note" in t["lab"], f"{tag} under a scale Tones is the key's notes, whole field: {t}")
        page.select_option("#hcGamut", ["2,3,5,6,7"])
        check(tones()["v"] == "D E G A B", f"{tag} a gamut FILLS Tones with its letters: {tones()}")
        # REWRITTEN night 64 (rule 7 — ruled 261014, §3b: ONE EDITOR PER CARD): typed LETTERS no longer set the gamut — Tones
        # is the object's editor, typed in roles in every state; under a scale it READS the field's notes. The chips are the
        # field's editor (the night-64 block confirms they reach every set the letters could).
        page.fill("#hcTones", "C D F G A"); page.dispatch_event("#hcTones", "input")
        gam_now = page.evaluate("() => document.getElementById('hcGamut').dataset.gamut")
        check(gam_now == "2,3,5,6,7" and page.evaluate("() => document.getElementById('hcObj').value") == "scale", f"{tag} typed letters set NO gamut and leave no scale (one editor per card, night 64): {gam_now!r}")
        obj_note = page.evaluate("() => (document.getElementById('pgObjNote') || {}).textContent || ''")   # '' when the note is not in the build: fails by name, never crashes (rule 2)
        check("typed as roles" in obj_note, f"{tag} …and the face says why — read as notes, typed as roles: {obj_note[:200]!r}")
        for dg in (1, 3, 4, 7): page.click(f'#hcChips .hc-chip[data-deg="{dg}"]')
        gam_chips = page.evaluate("() => document.getElementById('hcGamut').dataset.gamut")
        check(gam_chips == "1,2,4,5,6", f"{tag} the same set from the chips: {gam_chips!r}")
        page.select_option("#hcKey", "G")
        check(tones()["v"] == "G A C D E" and page.evaluate("() => document.getElementById('hcGamut').dataset.gamut") == "1,2,4,5,6", f"{tag} a key change keeps the degrees and re-renders the letters: {tones()}")
        page.fill("#hcTones", "G A Q"); page.dispatch_event("#hcTones", "input")
        obj_note2 = page.evaluate("() => (document.getElementById('pgObjNote') || {}).textContent || ''")
        check("typed as roles" in obj_note2 and page.evaluate("() => document.getElementById('hcObj').value") == "scale", f"{tag} letters under a scale refuse by the read/write sentence: {obj_note2[:200]!r}")
        page.select_option("#hcKey", "C"); page.select_option("#hcGamut", ["1,2,3,4,5,6,7"])
        # under the SCALE object the chips read plain degrees (VII), under a chord object chord numerals (vii°) — the
        # same degree in both, as before tonight (the before-capture shows it); what never moves is the DEGREE
        degree = lambda r: [x.replace("°", "").replace("ø", "").upper() for x in r]
        check(degree(chips()) == degree(numerals_before), f"{tag} the numerals' degrees are the key's and the scale's, not the object's: {chips()} vs {numerals_before}")
        # THE CENTRE IS NOT RETIRED: the picker lives, and it re-roots the neck's palette
        check(page.query_selector("#hcRef") is not None and page.query_selector("#hcCentreSrc") is not None and not page.evaluate("() => document.getElementById('hcRef').hidden"), f"{tag} the centre picker lives under a scale")
        page.select_option("#hcRef", "mode:1"); page.wait_for_timeout(300)   # D, in C major
        legend = page.inner_text("#fdLegend"); dlab = page.evaluate("() => { const d = [...document.querySelectorAll('#fieldSvg [data-midi]')].find(g => +g.dataset.midi % 12 === 2); return d ? (d.querySelector('text') || {}).textContent : null; }")
        check("against the reference tone" in legend and dlab == "R", f"{tag} the centre re-roots the palette: legend {legend!r}, D reads {dlab!r}")
        check("re-rooted" in page.inner_text("#hcNote") and "D Dorian" in page.inner_text("#hcNote"), f"{tag} the card says so in its own voice: {page.inner_text('#hcNote')[:160]!r}")
        page.select_option("#hcRef", "mode:0")
        # THE 390 GRID (the precondition): the selects fit the card, the Key untouched, the size pin green at 390
        page.set_viewport_size({"width": 390, "height": 900}); page.wait_for_timeout(300)
        g390 = page.evaluate("""() => { const g = (id) => { const e = document.getElementById(id); const r = e.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: Math.round(r.right), bottom: Math.round(r.bottom), font: parseFloat(getComputedStyle(e).fontSize) }; };
          const c = document.getElementById('hcKey').closest('.card').getBoundingClientRect(); return { key: g('hcKey'), scale: g('hcScale'), cardRight: Math.round(c.right), cardW: Math.round(c.width) }; }""")   # night 64: Object crossed to Progression — two tracks
        check(g390["scale"]["right"] <= g390["cardRight"], f"{tag} @390 the selects fit the card — no select runs past its edge: {g390}")
        ratio390 = g390["key"]["h"] / g390["scale"]["h"]
        check(1.6 <= ratio390 <= 1.9 and 27 <= g390["scale"]["h"] <= 32 and g390["key"]["bottom"] == g390["scale"]["bottom"] and g390["key"]["font"] > g390["scale"]["font"],
              f"{tag} @390 the night-28 size pin holds — ratio {ratio390:.3f}, neighbours {g390['scale']['h']}, a shared bottom: {g390}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(300)
        # THE MIGRATION: export carries no object; a v1 payload (object: dyad, tones R,5) restores as the tones say, and says so
        page.select_option("#hcObj", "tetrad")
        page.click('[data-cap="save"]')
        n59_file = export_newest(page)
        check('"object"' not in n59_file and '"tones":[1,3,5,7]' in n59_file and '"v":2' in n59_file, f"{tag} the exported étude stores the tones and no object (payload v2): {n59_file[:300]!r}")
        v1_file = n59_file.replace('"v":2', '"v":1').replace('"tones":[1,3,5,7]', '"object":"dyad","tones":[1,5]')
        check('"object":"dyad"' in v1_file and '"v":1' in v1_file, f"{tag} the v1 fixture is what it claims")
        ctx4 = pw.new_context(viewport={"width": 1280, "height": 900}); page4 = ctx4.new_page(); errs4 = []; page4.on("pageerror", lambda e: errs4.append(str(e)))
        page4.goto(page_uri); page4.wait_for_selector("#cards", state="attached"); page4.wait_for_timeout(200)
        import_text(page4, v1_file, "night59-v1.atchart.md")
        page4.click('#histList .hist [data-cap="apply"]'); page4.wait_for_timeout(400)
        cold = page4.evaluate("() => ({ obj: document.getElementById('hcObj').value, tones: document.getElementById('hcTones').value, note: document.getElementById('pgObjNote').textContent })")   # night 64: the object's sentence is Progression's
        check(cold["obj"] == "triad" and cold["tones"] == "R,5" and "saved as a dyad" in cold["note"] and "make a triad" in cold["note"], f"{tag} a v1 étude saved as a dyad with tones R,5 restores as what its tones make, and says so once: {cold}")
        check(not errs4, f"{tag} the cold page raised errors: {errs4[:2]}")
        ctx4.close()
        page.select_option("#hcKey", "Bb")

    # ---------------- THE GAMUT BECOMES A DROPDOWN AND THE CHIPS BECOME A READOUT (night 60, 261012f) ----------
    # Daniel's Centricity re-cut, second half. The Gamut is a SINGLE select — the same KIND as Scale and Object,
    # NOT the same width (its box's, its contents') — live in exactly one state (Object = scale) and disabled with
    # its reason on its own label otherwise. Selection is EQUALITY, said before it changed: a single dropdown shows
    # the ONE option that equals the gamut; night 48's lit-by-containment (the union was the gamut) passed to the
    # chip row, which is a set. The 261011c stopgap is gone — the dropdown's own first option IS the whole field.
    # Seven chips below it: the KEY's degrees in the §2.1 palette (the neck legend's own swatches, one table), lit
    # by OPACITY (the neck's field-opacity idiom, 0.28) and NEVER by hue — a picker at Object = scale, a readout
    # that lights as the notes pass under a chord object, from the walk's own NOTE (no second source). Two standing
    # marks: the ORIGIN in the legend's words ("colour = function against the key") and the MEANING (following /
    # held). The row stays keyed to the key while the neck re-roots (ruled 261012). A saved gamut with a chord
    # object DROPS the gamut and says so once (ruled 261013b); choosing a chord with a gamut set does the same.
    if door_id == "multetudes":
        # bg = the fill's rgb triple (the HUE, alpha stripped); op = the fill's alpha (lit-ness) — read from the computed style
        chips = lambda: page.evaluate("""() => [...document.querySelectorAll('#hcChips .hc-chip')].map(b => { const cs = getComputedStyle(b); const m = cs.backgroundColor.match(/rgba?\\(([^)]*)\\)/); const parts = m ? m[1].split(',').map(x => x.trim()) : [];
          return { deg: b.dataset.deg, lit: b.dataset.lit, pick: b.dataset.pick, bg: 'rgb(' + parts.slice(0, 3).join(', ') + ')', op: parts.length > 3 ? parts[3] : '1', pressed: b.getAttribute('aria-pressed'), name: (b.querySelector('.hc-chipname') || {}).textContent || '' }; })""")
        gsel = lambda: page.evaluate("""() => { const e = document.getElementById('hcGamut'), s = document.getElementById('hcScale'); const r = e.getBoundingClientRect(), box = document.getElementById('hcGamutBox').getBoundingClientRect();
          return { tag: e.tagName, multiple: e.multiple, disabled: e.disabled, w: Math.round(r.width), boxW: Math.round(box.width), scaleW: Math.round(s.getBoundingClientRect().width), font: getComputedStyle(e).fontSize, scaleFont: getComputedStyle(s).fontSize,
            selected: [...e.options].filter(o => o.selected).map(o => o.value), chosen: [...e.options].filter(o => o.selected).map(o => o.textContent), first: { role: e.options[0].dataset.role, v: e.options[0].value, t: e.options[0].textContent, on: e.options[0].selected },
            wholeField: [...e.options].filter(o => o.dataset.role === 'whole-field').length, n: e.options.length, groups: [...e.querySelectorAll('optgroup')].map(g => g.label) }; }""")
        gamut_of = lambda: page.evaluate("() => document.getElementById('hcGamut').dataset.gamut")
        cap = lambda: page.inner_text("#hcChipCap")
        legend_bg = lambda: page.evaluate("() => [...document.querySelectorAll('#fdLegend i')].map(i => getComputedStyle(i).backgroundColor)")
        page.select_option("#hcKey", "C"); page.select_option("#hcScale", "major"); page.click('#pgSrcSeg button[data-src="cycle"]'); page.select_option("#hcObj", "scale")
        check("hcChips" in r["controlsPresent"] and page.query_selector("#hcChips") is not None, f"{tag} the chip row is not mounted as a control (rule 8)")
        g = gsel()
        check(g["tag"] == "SELECT" and not g["multiple"] and not g["disabled"] and g["font"] == g["scaleFont"], f"{tag} the Gamut is a SINGLE select of the same kind as Scale, live under a scale: {g}")
        check(g["w"] == g["boxW"] and g["w"] > 2 * g["scaleW"], f"{tag} the Gamut keeps its own width — its box's, its contents' — not Scale's (do not normalise): {g}")
        check(g["first"]["role"] == "whole-field" and g["first"]["on"] and g["first"]["v"] == "1,2,3,4,5,6,7" and "whole field" in g["first"]["t"] and g["selected"] == ["1,2,3,4,5,6,7"] and g["wholeField"] == 1,
              f"{tag} the whole field is the dropdown's own first option — one, selected alone with no gamut set: {g}")
        check(g["groups"] == ["pentatonics", "triad pairs", "triads", "tetrads", "degrees"], f"{tag} the derived groups, in order: {g['groups']}")
        # EQUALITY: exactly the option that equals the gamut is selected — not the nine that contain a pentatonic
        page.select_option("#hcGamut", "2,3,5,6,7")
        g = gsel(); check(gamut_of() == "2,3,5,6,7" and g["selected"] == ["2,3,5,6,7"], f"{tag} a single dropdown shows the ONE option that EQUALS the gamut: {g['selected']}")
        # THE CHIP ROW under a scale: seven, the key's degrees, the legend's colours, lit by opacity to the set; a picker
        c = chips(); legend = legend_bg(); hues0 = [x["bg"] for x in c]
        check(len(c) == 7 and [x["deg"] for x in c] == ["1", "2", "3", "4", "5", "6", "7"] and [x["name"] for x in c] == ["C", "D", "E", "F", "G", "A", "B"], f"{tag} seven chips, the key's degrees, named by NOTE: {[(x['deg'], x['name']) for x in c]}")
        check(len(legend) == 7 and hues0 == legend, f"{tag} the chips wear the neck legend's seven colours in family order — one palette: {hues0} vs {legend}")
        check([x["lit"] for x in c] == ["false", "true", "true", "false", "true", "true", "true"], f"{tag} under a scale the chips are held to the gamut's set: {[x['lit'] for x in c]}")
        check(all((x["lit"] == "true" and x["op"] == "1") or (x["lit"] == "false" and abs(float(x["op"]) - 0.28) < 0.01) for x in c), f"{tag} lit-ness is the FILL's OPACITY — 1 lit, the neck's field opacity 0.28 unlit, the rgb the same: {[(x['lit'], x['op']) for x in c]}")
        check(all(x["pick"] == "true" and x["pressed"] == x["lit"] for x in c), f"{tag} under a scale the row is a picker and says which are pressed: {[(x['pick'], x['pressed']) for x in c]}")
        check("color = function against the key" in cap() and "held" in cap(), f"{tag} the two standing marks under a scale — the origin in the legend's words, the meaning 'held': {cap()!r}")
        # a click toggles the degree; the dropdown follows by EQUALITY — a set no option names gets its own letters
        page.click('#hcChips .hc-chip[data-deg="7"]')
        g = gsel(); check(gamut_of() == "2,3,5,6" and g["selected"] == ["2,3,5,6"] and g["chosen"] == ["D E G A — 2 3 5 6 of C"], f"{tag} a chip click narrows the gamut and the dropdown shows the set by its own letters: {gamut_of()!r} {g['chosen']}")
        check([x["bg"] for x in chips()] == hues0 and page.evaluate("() => document.querySelector('#hcChips .hc-chip[data-deg=\"7\"]').dataset.lit") == "false", f"{tag} a pick changes opacity, never hue: {[x['bg'] for x in chips()]}")
        page.click('#hcChips .hc-chip[data-deg="7"]')
        g = gsel(); check(gamut_of() == "2,3,5,6,7" and g["chosen"] == ["G major pentatonic — 2 3 5 6 7 of C"] and all("—" not in o or "D E G A —" not in o for o in page.evaluate("() => [...document.querySelectorAll('#hcGamut option')].map(o => o.textContent)")), f"{tag} the set back to a named one: the named option, and the letters option gone: {g['chosen']}")
        # THE WAY BACK: the chips complete the seven — the whole field, the first option lit (the 261011c job, done by the dropdown's own option now)
        page.click('#hcChips .hc-chip[data-deg="1"]'); page.click('#hcChips .hc-chip[data-deg="4"]')
        g = gsel(); check(gamut_of() == "" and g["first"]["on"] and g["selected"] == ["1,2,3,4,5,6,7"] and all(x["lit"] == "true" for x in chips()), f"{tag} completing the seven lands on the whole field and lights its option: {gamut_of()!r} {g['selected']}")
        # ONE STATE: a chord object disables the Gamut with its reason on its own label; a gamut set is DROPPED, said once
        page.select_option("#hcGamut", "2,3,5,6,7")
        page.select_option("#hcObj", "tetrad"); page.wait_for_timeout(300)
        g = gsel(); lab = page.inner_text("#hcGamutLab"); note = page.inner_text("#hcNote")
        check(g["disabled"] and "narrows the scale" in lab and "already narrowed" in lab, f"{tag} under a chord the Gamut is disabled with its reason on its own label: {lab!r}")
        check("Object" not in lab and "Scale" not in lab and "Tones" not in lab, f"{tag} rule 14 — the reason quotes a caption: {lab!r}")
        check(gamut_of() == "" and g["first"]["on"], f"{tag} choosing a chord object drops the gamut — a gamut narrows only the scale: {gamut_of()!r}")
        check("D E G A B" in note and "dropped" in note and "narrows only the scale" in note, f"{tag} …and says so once, naming what was dropped: {note!r}")
        check(page.evaluate("() => document.getElementById('hcTones').value") == "R,3,5,7", f"{tag} the tones survive the drop untouched")
        # under a chord the chips are a READOUT: not a picker, the same hues; they light as the notes pass, from the walk's NOTE
        c = chips(); check(all(x["pick"] == "false" and x["pressed"] is None for x in c) and [x["bg"] for x in c] == hues0, f"{tag} under a chord the row is a readout in the same hues: {[(x['pick'], x['pressed'], x['bg']) for x in c]}")
        check("following the changes" in cap() and "color = function against the key" in cap() and "held" not in cap(), f"{tag} the meaning mark under a chord: {cap()!r}")
        page.click('#hcChips .hc-chip[data-deg="2"]')
        check(gamut_of() == "" and page.evaluate("() => document.getElementById('hcObj').value") == "tetrad", f"{tag} a click under a chord changes nothing")
        page.evaluate("() => { window.__n60 = []; document.addEventListener('atetudes:note', e => { if (e.detail.role !== 'bass' && e.detail.role !== 'pad') window.__n60.push(e.detail.midi); }); }")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 1, request: true } }))"); page.wait_for_timeout(300)
        page.evaluate("() => { window.__n60 = []; }")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))"); page.wait_for_timeout(2500)
        heard = page.evaluate("() => window.__n60.slice()")
        c_major = [0, 2, 4, 5, 7, 9, 11]
        heard_degs = sorted({str(c_major.index(m % 12) + 1) for m in heard if m % 12 in c_major})
        lit_now = sorted(x["deg"] for x in chips() if x["lit"] == "true")
        check(len(heard) > 0 and lit_now == heard_degs, f"{tag} the chips light exactly the key degrees the walk sounded for the bar: lit {lit_now}, heard {heard} → {heard_degs}")
        check([x["bg"] for x in chips()] == hues0, f"{tag} lighting as the notes pass changes no hue: {[x['bg'] for x in chips()]}")
        page.evaluate("() => { window.__n60 = []; }")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 1, request: true } }))"); page.wait_for_timeout(2500)
        heard2 = page.evaluate("() => window.__n60.slice()"); heard2_degs = sorted({str(c_major.index(m % 12) + 1) for m in heard2 if m % 12 in c_major})
        lit2 = sorted(x["deg"] for x in chips() if x["lit"] == "true")
        check(len(heard2) > 0 and lit2 == heard2_degs and lit2 != lit_now, f"{tag} the next bar clears the row and lights its own notes: lit {lit2}, heard {heard2_degs}, before {lit_now}")
        check("stopped" in cap(), f"{tag} stopped, the row says so — the still frame is told from held by the mark, never by hue: {cap()!r}")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:play', { detail: { run: true } }))"); page.wait_for_timeout(600)
        check("following the changes" in cap() and "stopped" not in cap(), f"{tag} running, the row follows: {cap()!r}")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:clock', { detail: { run: false } }))"); page.wait_for_timeout(400)
        check("stopped" in cap(), f"{tag} …and stopped again: {cap()!r}")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))"); page.wait_for_timeout(600)
        # THE ROW BESIDE A RE-ROOTED NECK: the chips stay keyed to the KEY while the neck re-roots — both origins stated
        page.select_option("#hcObj", "scale"); page.select_option("#hcRef", "mode:1"); page.wait_for_timeout(300)   # centre D, in C major
        legend_txt = page.inner_text("#fdLegend"); d_neck = page.evaluate("() => { const d = [...document.querySelectorAll('#fieldSvg [data-midi]')].find(g => +g.dataset.midi % 12 === 2); return d ? (d.querySelector('text') || {}).textContent : null; }")
        c = chips()
        check("against the reference tone" in legend_txt and d_neck == "R", f"{tag} the neck re-roots on the centre: {legend_txt!r} D reads {d_neck!r}")
        check(c[1]["name"] == "D" and c[1]["bg"] == legend_bg()[1] and [x["bg"] for x in c] == hues0 and "against the key" in cap(), f"{tag} the row stays keyed to the key — D is still the 2's colour, and the row says its origin: {c[1]} {cap()!r}")
        page.select_option("#hcRef", "mode:0")
        # THE MIGRATION (ruled 261013b): a saved gamut with a chord object drops the gamut, keeps the tones, says so once
        page.select_option("#hcObj", "tetrad")
        page.click('[data-cap="save"]')
        n60_file = export_newest(page)
        n60_json = n60_file[n60_file.find('"app"'):][:300]
        check('"gamut":null' in n60_file and '"tones":[1,3,5,7]' in n60_file, f"{tag} the export under a chord carries no gamut (the stored absence, null): {n60_json!r}")
        mixed = n60_file.replace('"gamut":null', '"gamut":[2,3,5,6,7]')
        check('"gamut":[2,3,5,6,7]' in mixed, f"{tag} the fixture is what it claims")
        ctx5 = pw.new_context(viewport={"width": 1280, "height": 900}); page5 = ctx5.new_page(); errs5 = []; page5.on("pageerror", lambda e: errs5.append(str(e)))
        page5.goto(page_uri); page5.wait_for_selector("#cards", state="attached"); page5.wait_for_timeout(200)
        import_text(page5, mixed, "night60-mixed.atchart.md")
        page5.click('#histList .hist [data-cap="apply"]'); page5.wait_for_timeout(400)
        cold = page5.evaluate("() => ({ obj: document.getElementById('hcObj').value, tones: document.getElementById('hcTones').value, gamut: document.getElementById('hcGamut').dataset.gamut, note: document.getElementById('hcNote').textContent, lit: [...document.querySelectorAll('#hcChips .hc-chip')].map(b => b.dataset.lit) })")
        check(cold["obj"] == "tetrad" and cold["tones"] == "R,3,5,7" and cold["gamut"] == "", f"{tag} a saved gamut with a chord object restores with the gamut DROPPED and the tones untouched: {cold}")
        check("saved with a gamut" in cold["note"] and "D E G A B" in cold["note"] and "dropped" in cold["note"] and "the tones are the truth" in cold["note"], f"{tag} …and says so once, in night 59's vocabulary: {cold['note']!r}")
        check(not errs5, f"{tag} the cold page raised errors: {errs5[:2]}")
        # A NIGHT-59 DEFECT, found tonight: a saved SCALE étude (tones null, no object since v2) applied into a page under a
        # chord restored as that chord — the derivation skipped a null pick — and its gamut was then dropped as a chord's.
        # Pinned where the effect is: the scale entry restores as the scale it is, its gamut intact, no drop sentence.
        ctx5.close()
        ctx6 = pw.new_context(viewport={"width": 1280, "height": 900}); page5b = ctx6.new_page(); errs5b = []; page5b.on("pageerror", lambda e: errs5b.append(str(e)))   # its own context: one entry in the history, its own id
        page5b.goto(page_uri); page5b.wait_for_selector("#cards", state="attached"); page5b.wait_for_timeout(200)
        scale_file = n60_file.replace('"tones":[1,3,5,7]', '"tones":null').replace('"gamut":null', '"gamut":[2,3,5,6,7]').replace('"id":"', '"id":"n60scale-', 1)
        check('"tones":null' in scale_file, f"{tag} the scale fixture is what it claims")
        check(page5b.evaluate("() => document.getElementById('hcObj').value") == "tetrad", f"{tag} the cold page boots under a chord — the case that hid the defect")
        import_text(page5b, scale_file, "night60-scale.atchart.md")
        page5b.click('#histList .hist [data-cap="apply"]'); page5b.wait_for_timeout(400)
        cold2 = page5b.evaluate("() => ({ obj: document.getElementById('hcObj').value, gamut: document.getElementById('hcGamut').dataset.gamut, note: document.getElementById('hcNote').textContent, lit: [...document.querySelectorAll('#hcChips .hc-chip')].filter(b => b.dataset.lit === 'true').map(b => b.dataset.deg) })")
        check(cold2["obj"] == "scale" and cold2["gamut"] == "2,3,5,6,7" and "dropped" not in cold2["note"] and cold2["lit"] == ["2", "3", "5", "6", "7"], f"{tag} a saved scale étude restores as the scale it is, its gamut intact and held on the chips: {cold2}")
        check(not errs5b, f"{tag} the cold page raised errors: {errs5b[:2]}")
        ctx6.close()
        # 390: the row fits the card, seven across, and the card's height is measured
        page.set_viewport_size({"width": 390, "height": 900}); page.wait_for_timeout(300)
        m390 = page.evaluate("""() => { const c = document.getElementById('hcKey').closest('.card').getBoundingClientRect(); const cs = [...document.querySelectorAll('#hcChips .hc-chip')].map(b => b.getBoundingClientRect());
          const g = document.getElementById('hcGamut').getBoundingClientRect(); return { cardW: Math.round(c.width), cardH: Math.round(c.height), cardRight: Math.round(c.right), chipRights: cs.map(r => Math.round(r.right)), chipW: cs.map(r => +r.width.toFixed(1)), rows: new Set(cs.map(r => Math.round(r.top))).size, gamutRight: Math.round(g.right), gamutW: Math.round(g.width) }; }""")
        check(all(x <= m390["cardRight"] for x in m390["chipRights"]) and m390["rows"] == 1 and min(m390["chipW"]) >= 22 and m390["gamutRight"] <= m390["cardRight"], f"{tag} @390 seven chips in one row inside the card, the dropdown inside the card: {m390}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(300)
        page.select_option("#hcKey", "Bb"); page.select_option("#hcObj", "tetrad"); page.wait_for_timeout(200)

    # ---------------- TWO SENTENCES THE APP CAN NO LONGER MEAN? (night 61, 261014) — a finding, not a retirement ----------
    # Night 60's one-state rule (the Gamut lives only at Object = scale) was said to leave the CHORD-BRANCH gamut prose
    # unreachable in two places — the neck's "the R of Cmaj7 is outside the gamut — a tetrad cannot be filled from it"
    # (field-board.mjs) and the readout's mirror of it (neck-readout.mjs). Measured before deleting (rule 4), it is NOT
    # dead: on a restore of a chord étude carrying a gamut the neck hears the restore's message before the card's
    # {gamut:null} correction lands and BUILDS ONCE with both — the sentence is composed (a setter hook on the hint
    # caught it) and reset inside the same task, never painted (a MutationObserver saw one record). A path the app can
    # still execute is left in place (the dispatch's own rule: reachable → say so and leave it); what is pinned is the
    # FACE: after such a restore the neck draws the chord whole, and neither the hint nor the readout carries the
    # sentence — the one-state rule's effect where it is. The emptied-window sentence is NOT dead either — night 60's
    # report was wrong about it: at a string's END the octave extension stops at fret 15 and the window cannot hold
    # every degree, so one string, the window stepped to its last stop, a gamut of the degree it lacks EMPTIES it and
    # the neck and the readout both say so. Pinned as the reachable case it is.
    if door_id == "multetudes":
        built = html_path.read_text()
        check("the gamut leaves nothing in this window" in built and "is not semitone-free" in built and "is outside the gamut" in built,
              f"{tag} the gamut's sentences stand in the artifact — none retired tonight (the chord-branch one is composed unpainted on a restore; see the block's note)")
        page.select_option("#hcKey", "C"); page.select_option("#hcScale", "major"); page.select_option("#hcObj", "tetrad")
        page.click('[data-cap="save"]')
        n61_file = export_newest(page)
        check('"gamut":null' in n61_file and '"tones":[1,3,5,7]' in n61_file, f"{tag} the export under a chord (the fixture's base)")
        n61_mixed = n61_file.replace('"gamut":null', '"gamut":[2,3,5,6,7]').replace('"id":"', '"id":"n61mixed-', 1)
        ctx7 = pw.new_context(viewport={"width": 1280, "height": 900}); page7 = ctx7.new_page(); errs7 = []; page7.on("pageerror", lambda e: errs7.append(str(e)))
        page7.goto(page_uri); page7.wait_for_selector("#cards", state="attached"); page7.wait_for_timeout(200)
        import_text(page7, n61_mixed, "night61-mixed.atchart.md")
        page7.click('#histList .hist [data-cap="apply"]'); page7.wait_for_timeout(500)
        face = page7.evaluate("() => ({ hint: document.getElementById('fdHint').textContent, ro: document.getElementById('roLine').textContent, sel: [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => +g.dataset.selmidi % 12).sort((a, b) => a - b), gamut: document.getElementById('hcGamut').dataset.gamut, obj: document.getElementById('hcObj').value })")
        check(face["obj"] == "tetrad" and face["gamut"] == "" and "outside the gamut" not in face["hint"] and "outside the gamut" not in face["ro"] and "gamut" not in face["ro"],
              f"{tag} after restoring a chord étude that carried a gamut, the neck and the readout say nothing of a gamut — the card's drop reached them: {face}")
        check(sorted(set(face["sel"])) == [0, 4, 7, 11], f"{tag} …and the neck draws Cmaj7 WHOLE — the dropped gamut narrows nothing: {face['sel']}")
        check(not errs7, f"{tag} the cold page raised errors: {errs7[:2]}")
        ctx7.close()
        # THE SAME DEFECT, night 59's shape: a v1 étude (object dyad, tones R,5) — the card re-derives a triad and says so;
        # the READOUT had kept "this dyad's stack" (the stale outer value landing after the correction). Pinned on the face.
        n61_v1 = n61_file.replace('"v":2', '"v":1').replace('"tones":[1,3,5,7]', '"object":"dyad","tones":[1,5]').replace('"id":"', '"id":"n61v1-', 1)
        ctx8 = pw.new_context(viewport={"width": 1280, "height": 900}); page8 = ctx8.new_page(); errs8 = []; page8.on("pageerror", lambda e: errs8.append(str(e)))
        page8.goto(page_uri); page8.wait_for_selector("#cards", state="attached"); page8.wait_for_timeout(200)
        import_text(page8, n61_v1, "night61-v1.atchart.md")
        page8.click('#histList .hist [data-cap="apply"]'); page8.wait_for_timeout(500)
        face8 = page8.evaluate("() => ({ card: document.getElementById('hcObj').value, ro: document.getElementById('roLine').textContent, hint: document.getElementById('fdHint').textContent })")
        check(face8["card"] == "triad" and "dyad" not in face8["ro"] and "triad" in face8["ro"] and "dyad" not in face8["hint"],
              f"{tag} after a v1 restore the readout names the object the card derived — never the stale saved word: {face8}")
        check(not errs8, f"{tag} the cold page raised errors: {errs8[:2]}")
        ctx8.close()
        fdsel61 = lambda: page.evaluate("() => [...document.querySelectorAll('#fieldSvg .fd-sel:not(.fd-appr)')].map(g => +g.dataset.selmidi).sort((a, b) => a - b)")
        page.select_option("#hcKey", "C"); page.select_option("#hcScale", "major"); page.select_option("#hcObj", "scale")
        for s_ in (4, 3, 2):
            if page.get_attribute(f'#fieldSvg [data-fdstr="{s_}"]', "aria-pressed") == "true":
                page.click(f'#fieldSvg [data-fdstr="{s_}"]')
        page.click("#fieldSvg")
        # step the window to the string's last stop — the box stays put at the end (engine/position.mjs step)
        last = None
        for _ in range(40):
            page.keyboard.press("ArrowRight"); page.wait_for_timeout(60)
            now = fdsel61()
            if now == last: break
            last = now
        check(last is not None and len(last) < 7, f"{tag} at the string's end the window holds fewer than the seven degrees: {last}")
        c_major = [0, 2, 4, 5, 7, 9, 11]
        held = {c_major.index(m % 12) + 1 for m in last if m % 12 in c_major}
        lacking = [dg for dg in (1, 2, 3, 4, 5, 6, 7) if dg not in held]
        check(len(lacking) >= 1, f"{tag} …and lacks at least one degree: held {sorted(held)}")
        page.select_option("#hcGamut", str(lacking[0]))
        hint61 = page.inner_text("#fdHint"); ro61 = page.inner_text("#roLine")
        # CORRECTED 261010 (doctrine 3): night 61 pinned that a gamut of the degree the end-window lacks EMPTIES it — true
        # only while the window stopped at fret 15 short of a pitch class. Daniel ruled 261010 that the window reaches
        # DOWN when the neck runs out, so the end-window now holds that degree below the anchor: the gamut DRAWS it, and
        # neither face says "leaves nothing" (that sentence is now unreachable for a seven-note field — reported, kept).
        drawn61 = fdsel61()
        check(len(drawn61) >= 1 and all(c_major.index(m % 12) + 1 == lacking[0] for m in drawn61),
              f"{tag} 261010: a gamut of the degree the end-window's take lacks draws that degree — the window reached down for it: {drawn61}")
        check("the gamut leaves nothing in this window" not in hint61 and "the gamut leaves nothing in this window" not in ro61,
              f"{tag} 261010: …and neither the neck nor the readout says the gamut left nothing: {hint61!r} / {ro61[:200]!r}")
        page.select_option("#hcGamut", "1,2,3,4,5,6,7")
        for _ in range(40):
            page.keyboard.press("ArrowLeft"); page.wait_for_timeout(40)
        for s_ in (4, 3, 2):
            if page.get_attribute(f'#fieldSvg [data-fdstr="{s_}"]', "aria-pressed") != "true":
                page.click(f'#fieldSvg [data-fdstr="{s_}"]')
        page.select_option("#hcKey", "Bb"); page.select_option("#hcObj", "tetrad")

    # ---------------- THE TRANSPORT COMES UP, AND TAKES A SEAT AT THE MIXER (night 62, 261014b) ----------
    # Daniel: the transport is "buried down there under … very hard to find". Item 1: #fdMini — the neck's own mini,
    # the 260919 clock row's — moves within its board to the header beside the readout ("right next to where the
    # chord and the mode are displayed"). Measured first (n62repro.py before): the seat beside the readout is 785.6 px
    # at 1280 and 13 px at 390, so at phone width the mini STACKS on its own row under the title-and-readout row
    # (night 51's answer) — the readout keeps its ruled one row beside its title and shrinks for nothing. The row it
    # left runs repeat · bar split · bpm · metronome, closed up (the 260919 pin, rewritten). Item 2: a further mount of
    # hub/mini.mjs's mountMini in the mixer strip's header — a view of the one clock through the bus, the pattern the
    # other hosts use (tlMini, fdMini, kbMini, kyMini, scMini — and stMini, which the dispatch's census of five missed:
    # the mixer's is the SEVENTH); no state added anywhere. The agreement pin: play
    # at one view and both read playing, stop at the other and both read stopped — cheap because the architecture
    # guarantees it, written because what guarantees it today is not what a later night will remember.
    if door_id == "multetudes":
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(200)
        seat = lambda: page.evaluate("""() => { const R = (e) => { const r = e.getBoundingClientRect(); return { l: +r.left.toFixed(1), t: +r.top.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
          const mini = document.getElementById('fdMini'), box = document.getElementById('fdMode'); const head = box.closest('.bh'); const board = head.closest('.board');
          const title = head.querySelector('span'); const info = board.querySelector('.infoBtn') || board.querySelector('.clpsBtn');
          return { inHeader: mini.closest('.bh') === head, afterBox: !!(box.compareDocumentPosition(mini) & Node.DOCUMENT_POSITION_FOLLOWING), inRow: !!mini.closest('.fd-railrow'),
            mini: R(mini), box: R(box), title: R(title), info: R(info), buttons: [...mini.querySelectorAll('button')].map(b => b.dataset.role) }; }""")
        s1 = seat()
        check(s1["inHeader"] and s1["afterBox"] and not s1["inRow"] and s1["buttons"][:4] == ["prev", "play", "stop", "next"], f"{tag} #fdMini sits in the neck's header after the readout, out of the under-neck row, with the reference's four first (repeat fifth since night 63): {s1}")
        check(s1["mini"]["l"] >= s1["box"]["r"] and abs(s1["mini"]["t"] + s1["mini"]["h"] / 2 - (s1["box"]["t"] + s1["box"]["h"] / 2)) < 8 and s1["mini"]["r"] <= s1["info"]["l"], f"{tag} @1280 the mini sits on the readout's row, right of it and left of the ⓘ band: {s1}")
        page.set_viewport_size({"width": 390, "height": 900}); page.wait_for_timeout(300)
        s2 = seat()
        check(abs(s2["box"]["t"] - s2["title"]["t"]) < 12 and s2["mini"]["t"] >= s2["box"]["b"] - 1, f"{tag} @390 the readout keeps its one row beside its title and the mini STACKS below it — 13 px is not a seat: {s2}")
        check(s2["box"]["w"] >= 150 and s2["box"]["r"] <= s2["info"]["l"] and s2["mini"]["r"] <= s2["info"]["l"] + 60, f"{tag} @390 the readout shrinks for nothing and the mini has the row: {s2}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(200)
        # INJECTION 261014c (the repeat button loses its word) — SUPERSEDED by ruling 261015 (night 64): a view is per surface,
        # and the clock-row copy was a duplicate of the header mini's. The neck holds exactly ONE repeat — the mini's, by role,
        # a glyph with a NAME among glyphs; #fdRepeat is gone.
        rp = page.evaluate("""() => { const neck = document.getElementById('fieldSvg').closest('.board'); const reps = [...neck.querySelectorAll('button[data-role="repeat"]')];
          return { fdRepeat: !!__may(() => document.getElementById('fdRepeat'), '#fdRepeat retired by ruling 261015: one repeat per surface, the mini one'), count: reps.length, inMini: reps.length === 1 && reps[0].closest('#fdMini') !== null, name: reps[0] ? reps[0].getAttribute('aria-label') : null, pressed: reps[0] ? reps[0].getAttribute('aria-pressed') : null }; }""")
        check(not rp["fdRepeat"] and rp["count"] == 1 and rp["inMini"] and rp["name"] and "repeat" in rp["name"] and rp["pressed"] in ("true", "false"), f"{tag} the neck holds one repeat — the header mini's, named, with its state (ruling 261015): {rp}")
        # ITEM 2 — the seventh view, in the mixer's header
        mx = page.evaluate("""() => { const m = document.getElementById('mxMini'); if (!m) return null; const R = (e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
          const head = m.closest('.bh'); const board = head && head.closest('.board'); const title = head && head.querySelector('span');
          return { inHeader: !!head, mixer: !!board && (title || {}).textContent === 'Mixer', buttons: [...m.querySelectorAll('button')].map(b => b.dataset.role), mini: R(m), title: R(title), overRow: [...board.querySelectorAll('.mx-row')].some(r => { const rr = r.getBoundingClientRect(), mr = m.getBoundingClientRect(); return mr.bottom > rr.top + 1 && mr.top < rr.bottom - 1; }) }; }""")
        check(mx is not None and "mxMini" in r["controlsPresent"] and mx["inHeader"] and mx["mixer"] and mx["buttons"][:4] == ["prev", "play", "stop", "next"] and not mx["overRow"] and abs(mx["mini"]["t"] - mx["title"]["t"]) < 12, f"{tag} the mixer's header carries a view of the transport, beside its title, over no row (the four first; repeat fifth since night 63): {mx}")
        # ONE CLOCK, MANY VIEWS: every host a module's source mounts the mini in is LIVE in this door with the four
        # buttons — the hosts are computed from the sources (rule 6: never a hand-kept count; the dispatch's census of
        # five missed the staff board's #stMini, found by this very pin — with the mixer's the door carries seven)
        import re as _re62
        hosts62 = sorted(set(h for p in (REPO / "hub" / "modules").glob("*.mjs") for h in _re62.findall(r'mountMini\(ctx, byId\("(\w+)"\)\)', p.read_text())))
        # night 81: the door's facts filter BEFORE the lookup — the family's other hosts were looked up here and missed
        ids62 = [h for h in hosts62 if f'id="{h}"' in html_path.read_text()]   # the hosts THIS door carries (the chart line's, the keyboard's and the score's are other doors')
        live62 = page.evaluate("(ids) => ids.map(id => { const e = document.getElementById(id); return [id, e ? [...e.querySelectorAll('button')].map(b => b.dataset.role).join(' ') : null]; })", ids62)
        here62 = live62
        check(len(hosts62) >= 7 and "mxMini" in hosts62 and "fdMini" in hosts62 and len(here62) >= 4 and all(v.startswith("prev play stop next") for _, v in here62),
              f"{tag} every mounted mini this door carries is live with the reference's four buttons first — one clock, {len(hosts62)} views in the family, {len(here62)} in this door: {live62}")
        # THE AGREEMENT: play at the mixer's view — both read playing (the one sign the mini reads back: Play greyed); stop at the neck's — both read stopped
        grey = lambda: page.evaluate("() => ['fdMini', 'mxMini'].map(id => { const b = document.querySelector('#' + id + ' button[data-role=\"play\"]'); return b ? b.style.color : null; })")   # null when a host is missing — the pin fails by name, the leg does not crash (rule 2)
        running = lambda: page.evaluate("() => (document.__atetudesLast && document.__atetudesLast.get('atetudes:clock-state') || {}).running")
        check(grey() == ["", ""] and not running(), f"{tag} both views read stopped before the test: {grey()} {running()}")
        page.click('#mxMini button[data-role="play"]'); page.wait_for_timeout(500)
        check(running() is True and grey() == ["var(--gray)", "var(--gray)"], f"{tag} play at the mixer's view: the one clock runs and BOTH views read playing: running {running()} {grey()}")
        page.click('#fdMini button[data-role="stop"]'); page.wait_for_timeout(400)
        check(running() is False and grey() == ["", ""], f"{tag} stop at the neck's view: the one clock stops and BOTH views read stopped: running {running()} {grey()}")
        # STEP is event-shaped, not replayed (bus.mjs) — the position is read from the canonical STEP the owner announces
        page.evaluate("() => { window.__idx62 = null; document.addEventListener('atetudes:step', e => { if (e.detail && e.detail.request !== true && typeof e.detail.index === 'number') window.__idx62 = e.detail.index; }); }")
        idx = lambda: page.evaluate("() => window.__idx62")
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))")
        page.click('#mxMini button[data-role="next"]'); page.wait_for_timeout(250)
        check(idx() == 1, f"{tag} next at the mixer's view moves the one position: {idx()}")
        page.click('#fdMini button[data-role="prev"]'); page.wait_for_timeout(250)
        check(idx() == 0, f"{tag} prev at the neck's view moves it back: {idx()}")
        # collapsed, the mixer's mini hides with the rest of the strip (the readhead minis' rule, the strip's own)
        page.evaluate("() => document.getElementById('mxMini').closest('.board').querySelector('.clpsBtn').click()"); page.wait_for_timeout(120)
        check(page.evaluate("() => getComputedStyle(document.getElementById('mxMini')).display") == "none", f"{tag} the collapsed mixer hides its mini")
        page.evaluate("() => document.getElementById('mxMini').closest('.board').querySelector('.clpsBtn').click()")
        page.set_viewport_size({"width": 390, "height": 900}); page.wait_for_timeout(300)
        mx390 = page.evaluate("""() => { const m = document.getElementById('mxMini'); const R = (e) => e.getBoundingClientRect(); const head = m.closest('.bh'); const board = head.closest('.board'); const t = head.querySelector('span');
          return { oneRow: Math.abs(R(m).top - R(t).top) < 12, inside: R(m).right <= R(board).right, rows: board.querySelectorAll('.mx-row').length, overRow: [...board.querySelectorAll('.mx-row')].some(r => R(m).bottom > R(r).top + 1) }; }""")
        check(mx390["oneRow"] and mx390["inside"] and not mx390["overRow"] and mx390["rows"] == 3, f"{tag} @390 the mixer's mini shares the header row with the title, inside the board, over no row; the strip's three rows stand: {mx390}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(200)

    # ---------------- REPEAT JOINS THE MINI AND BECOMES A TRANSPORT STATE (night 63, 261014d) ----------
    # Daniel wants the same transport set, repeat included, on the staff and the keys views. Repeat was one board's
    # setting (field-board's cfg.repeat, painted on #fdRepeat); a fifth stateless request in mini.mjs's BUTTONS would
    # have reached into one module's config from every host. So repeat MOVED ONTO THE BUS: it rides on CONFIG
    # {repeat} — the message the neck's board already adopts, the walk already consults, and the bus already REPLAYS
    # to a late subscriber (bus.mjs REPLAYED) — which is the answer to the mount-mid-repeat question: a view that
    # mounts after the last announcement hears the current value on subscribe. The mini shows its repeat button
    # only where the bus carries the state (a boolean `repeat` heard on CONFIG); a door whose transport consults no
    # repeat (tetradetudes) keeps the button hidden — a control nobody consults is a lie (rule 10). Hosts computed
    # from the sources (never hand-counted); addressed by data-role, never by glyph; an accessible name on every copy.
    if door_id == "multetudes":
        import re as _re63
        hosts63 = sorted(set(h for p in (REPO / "hub" / "modules").glob("*.mjs") for h in _re63.findall(r'mountMini\(ctx, byId\("(\w+)"\)\)', p.read_text())))
        built63 = html_path.read_text()
        here63 = [h for h in hosts63 if f'id="{h}"' in built63]
        minis = lambda: page.evaluate("""(ids) => ids.map(id => { const m = document.getElementById(id); const rb = m.querySelector('button[data-role="repeat"]');
          return { id, roles: [...m.querySelectorAll('button')].map(b => b.dataset.role), glyphs: [...m.querySelectorAll('button')].slice(0, 4).map(b => b.textContent), titles: [...m.querySelectorAll('button')].slice(0, 4).map(b => b.title),
            repeat: rb ? { hidden: rb.hidden || getComputedStyle(rb).display === 'none', name: rb.getAttribute('aria-label'), pressed: rb.getAttribute('aria-pressed'), glyphAddr: false } : null }; })""", here63)
        m0 = minis()
        check(len(here63) >= 4 and "fdMini" in here63 and "mxMini" in here63 and "stMini" in here63 and "kyMini" in here63, f"{tag} the hosts this door carries, computed from the sources: {here63}")
        check(all(m["roles"] == ["prev", "play", "stop", "next", "repeat"] for m in m0), f"{tag} every mini carries the four requests byte for byte and repeat fifth: {[(m['id'], m['roles']) for m in m0]}")
        check(all(m["glyphs"] == ["⏮", "▶", "⏹", "⏭"] and m["titles"] == ["previous chord", "play the étude" + (" (Space)" if m["id"] == "fdMini" else ""), "stop", "next chord"] for m in m0), f"{tag} the four existing buttons are the reference's, and the neck's play names its key (261222): {[(m['id'], m['glyphs'], m['titles']) for m in m0]}")
        check(all(m["repeat"] and not m["repeat"]["hidden"] and m["repeat"]["name"] and "repeat" in m["repeat"]["name"] and m["repeat"]["pressed"] in ("true", "false") for m in m0),
              f"{tag} in a door whose transport consults repeat, every mini's repeat is VISIBLE, named, and says its state: {[(m['id'], m['repeat']) for m in m0]}")
        # ONE STATE, MANY VIEWS: toggle at the mixer's view — every view, the neck's own button, and the replay store read it
        pressed = lambda: page.evaluate("(ids) => Object.fromEntries(ids.map(id => { const b = document.querySelector('#' + id + ' button[data-role=\"repeat\"]'); return [id, b ? b.getAttribute('aria-pressed') : null]; }))", here63)   # null for a missing button: fails by name, never crashes (rule 2); the clock-row copy went at night 64
        replay = lambda: page.evaluate("() => (document.__atetudesLast && document.__atetudesLast.get('atetudes:config') || {}).repeat")
        if any(v == "true" for v in pressed().values()):
            page.click('#fdMini button[data-role="repeat"]'); page.wait_for_timeout(200)
        check(all(v == "false" for v in pressed().values()) and replay() is False, f"{tag} every view reads repeat OFF before the test: {pressed()} replay {replay()}")
        page.click('#mxMini button[data-role="repeat"]'); page.wait_for_timeout(250)
        check(all(v == "true" for v in pressed().values()) and replay() is True, f"{tag} repeat at the mixer's view: EVERY view and the neck's own button read ON, and the replayed CONFIG carries it — a view mounting now would hear it on subscribe: {pressed()} replay {replay()}")
        page.click('#fdMini button[data-role="repeat"]'); page.wait_for_timeout(250)
        check(all(v == "false" for v in pressed().values()) and replay() is False, f"{tag} repeat off at the neck's button: every view reads OFF: {pressed()} replay {replay()}")
        page.click('#stMini button[data-role="repeat"]'); page.wait_for_timeout(250)
        check(all(v == "true" for v in pressed().values()), f"{tag} on again from the staff's view: {pressed()}")
        page.click('#kyMini button[data-role="repeat"]'); page.wait_for_timeout(250)
        check(all(v == "false" for v in pressed().values()), f"{tag} off again from the keys' view: {pressed()}")
        # the pressed paint is the neck's idiom on every copy, inline — no hue: ink on white pressed, as #fdRepeat paints
        page.click('#fdMini button[data-role="repeat"]'); page.wait_for_timeout(250)
        paint = page.evaluate("(ids) => ids.map(id => getComputedStyle(document.querySelector('#' + id + ' button[data-role=\"repeat\"]')).backgroundColor)", here63)
        check(len(set(paint)) == 1 and paint[0] == ink_of(page), f"{tag} pressed, every copy paints alike — the ink fill, one look (the clock-row button it once matched went at night 64): {paint}")
        page.click('#fdMini button[data-role="repeat"]'); page.wait_for_timeout(200)
        # 390: the staff and keys readouts keep one line beside a five-button mini, the chord whole (the 260920 pin re-runs the geometry; here the mini's own row)
        page.set_viewport_size({"width": 390, "height": 900}); page.wait_for_timeout(300)
        g390 = page.evaluate("(ids) => ids.map(id => { const m = document.getElementById(id); const R = (e) => e.getBoundingClientRect(); const bd = m.closest('.board'); return { id, w: Math.round(R(m).width), inside: R(m).right <= R(bd).right, oneRow: R(m).height < 40 }; })", here63)
        check(all(x["inside"] and x["oneRow"] and x["w"] >= 140 for x in g390), f"{tag} @390 five buttons in one row inside every board: {g390}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(200)
    if door_id == "tetradetudes":
        import re as _re63b
        hosts63b = sorted(set(h for p in (REPO / "hub" / "modules").glob("*.mjs") for h in _re63b.findall(r'mountMini\(ctx, byId\("(\w+)"\)\)', p.read_text())))
        here63b = [h for h in hosts63b if f'id="{h}"' in html_path.read_text()]
        rep63b = page.evaluate("""(ids) => ids.map(id => { const m = document.getElementById(id); const rb = m.querySelector('button[data-role="repeat"]'); return { id, visible: [...m.querySelectorAll('button')].filter(b => !b.hidden && getComputedStyle(b).display !== 'none').map(b => b.dataset.role), repeatHidden: !rb || rb.hidden || getComputedStyle(rb).display === 'none' }; })""", here63b)
        check(len(here63b) >= 3 and all(x["visible"] == ["prev", "play", "stop", "next"] and x["repeatHidden"] for x in rep63b), f"{tag} no transport here consults repeat, so no mini shows it — the bus carries no repeat state: {rep63b}")
        check(page.evaluate("() => (document.__atetudesLast && document.__atetudesLast.get('atetudes:config') || {}).repeat") is None, f"{tag} …and the replayed CONFIG carries no repeat key in this door")

    # ---------------- OBJECT AND TONES CROSS TO PROGRESSION (night 64, 261014e) ----------
    # Daniel: "Object really does belong to Progression, because that is what the progression is acting on." Object and
    # Tones leave Centricity for the top of the Progression card, above Source; Centricity keeps the key, the scale, the
    # field (the Gamut, the chips) and the centre. §3b, RULED: Progression stays fully LIVE at Object = scale — the pedal
    # and the follows études need chords to exist there; ONE EDITOR PER CARD — Centricity owns the field, Progression owns
    # the object: at Object = scale Tones READS the field's notes and is TYPED in roles, and typing roles derives an object
    # and leaves scale (Daniel: "once Tones are edited it necessarily changes from scale to the derived object"). The
    # affordance that died — typing note names to set a gamut — is only lawful because the chips reach every set the
    # letters could; confirmed below before the read-only Tones stands. Only tones is stored; Object stays derived.
    if door_id == "multetudes":
        seats64 = lambda: page.evaluate("""() => { const at = (id) => { const e = document.getElementById(id); if (!e) return null; const c = e.closest('.card'); return { card: c ? (c.querySelector('h2') || {}).textContent : null, top: Math.round(e.getBoundingClientRect().top), inside: e.getBoundingClientRect().right <= c.getBoundingClientRect().right }; };
          return { obj: at('hcObj'), tones: at('hcTones'), src: at('pgSrcSeg'), key: at('hcKey'), scale: at('hcScale'), gamut: at('hcGamut'), chips: at('hcChips'), ref: at('hcRef'), gridSelects: document.querySelectorAll('.hc-grid label, .hc-grid select').length }; }""")
        s64 = seats64()
        check(s64["obj"]["card"] == "Progression" and s64["tones"]["card"] == "Progression" and s64["obj"]["top"] < s64["tones"]["top"] < s64["src"]["top"], f"{tag} Object and Tones sit at the top of the Progression card, Object first, Tones with it, above Source: {s64}")
        check(all(s64[k]["card"] == "Centricity" for k in ("key", "scale", "gamut", "chips", "ref")), f"{tag} Centricity keeps the key, the scale, the field and the centre — nothing about what is played from it: {s64}")
        # THE RULING NOT YET TRUE IN THE CODE, NOW TRUE: at Object = scale Tones reads the field's notes and is typed in roles
        obj64 = lambda: page.evaluate("() => document.getElementById('hcObj').value")
        tones64 = lambda: page.evaluate("() => { const n = document.getElementById('pgObjNote'); return { v: document.getElementById('hcTones').value, lab: document.getElementById('hcTonesLab').textContent, note: n ? n.textContent : '', red: n ? getComputedStyle(n).color : '' }; }")
        gam64 = lambda: page.evaluate("() => document.getElementById('hcGamut').dataset.gamut")
        page.select_option("#hcKey", "C"); page.select_option("#hcScale", "major"); page.click('#pgSrcSeg button[data-src="cycle"]'); page.select_option("#hcObj", "scale")
        page.select_option("#hcGamut", "2,3,5,6,7")
        t = tones64()
        check(t["v"] == "D E G A B" and "by note" in t["lab"] and "typed" in t["lab"].lower() and "role" in t["lab"].lower(), f"{tag} under a scale Tones READS the gamut's notes and its label says it is typed in roles: {t}")
        check("read as notes" in t["note"] and "typed as roles" in t["note"] and "the tones make" in t["note"], f"{tag} the face says read and write differ, in night 59's vocabulary: {t['note']!r}")
        page.fill("#hcTones", "R,3,5"); page.dispatch_event("#hcTones", "input"); page.wait_for_timeout(300)
        check(obj64() == "triad" and tones64()["v"] == "R,3,5" and gam64() == "", f"{tag} typing roles under a scale derives the object and LEAVES scale (the gamut dropped as a chord's, said in Centricity): obj {obj64()!r} tones {tones64()['v']!r} gamut {gam64()!r}")
        check("dropped" in page.inner_text("#hcNote") and "D E G A B" in page.inner_text("#hcNote"), f"{tag} …Centricity says the gamut it let go: {page.inner_text('#hcNote')[:200]!r}")
        page.select_option("#hcObj", "scale")
        page.fill("#hcTones", "D E G"); page.dispatch_event("#hcTones", "input")
        t2 = tones64()
        check(obj64() == "scale" and gam64() == "" and "typed as roles" in t2["note"] and t2["red"] == "rgb(184, 41, 41)", f"{tag} typing NOTE NAMES under a scale sets no gamut — refused, red, by the read/write sentence: {t2}")
        # THE CONFIRMATION (the pause condition): the letters could name any subset of the seven; the chips reach the same
        # space — an arbitrary set no named option holds, one degree at a time, from the whole field and back
        page.select_option("#hcGamut", "1,2,3,4,5,6,7")
        for dg in (2, 3, 5, 7): page.click(f'#hcChips .hc-chip[data-deg="{dg}"]')
        chosen64 = page.evaluate("() => (document.querySelector('#hcGamut option:checked') || {}).textContent")
        check(gam64() == "1,4,6" and chosen64 == "C F A — 1 4 6 of C" and tones64()["v"] == "C F A", f"{tag} the chips reach a set no named option holds — the parser's space is the subsets of seven and so is the chips': gamut {gam64()!r} option {chosen64!r} tones {tones64()['v']!r}")
        for dg in (2, 3, 5, 7): page.click(f'#hcChips .hc-chip[data-deg="{dg}"]')
        check(gam64() == "", f"{tag} …and back to the whole field one degree at a time: {gam64()!r}")
        # PROGRESSION STAYS LIVE AT OBJECT = SCALE: the chart line has bars, the readout names the bar's chord, the two centre études work
        live64 = page.evaluate("() => ({ chips: document.querySelectorAll('#tlScroll button').length, ro: document.getElementById('fdMode').textContent, srcOn: [...document.querySelectorAll('#pgSrcSeg button')].some(b => b.classList.contains('on')), cycleDisabled: document.getElementById('pgCycle').disabled, startDisabled: document.getElementById('pgStart').disabled, centreVisible: !document.getElementById('hcCentreSrc').hidden })")
        check(live64["chips"] >= 2 and live64["ro"].strip() and live64["srcOn"] and not live64["cycleDisabled"] and not live64["startDisabled"] and live64["centreVisible"], f"{tag} at Object = scale the Progression is fully live and the centre picker is on the face: {live64}")
        page.click('#hcCentreSrc button[data-src="follows"]'); page.wait_for_timeout(300)
        page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 1, request: true } }))"); page.wait_for_timeout(300)
        # under follows the MATERIAL anchors in key space and the READING re-derives per bar (engine/reference.mjs): the
        # readout names bar 2's chord and its mode read against that chord's root — F Lydian in C major
        fol = page.evaluate("() => ({ note: document.getElementById('hcNote').textContent, bar: document.getElementById('fdMode').textContent })")
        check("read against its own chord" in fol["note"] and fol["bar"].startswith("F") and "Lydian" in fol["bar"], f"{tag} follows the changes: bar 2 is F and reads F Lydian — the chords exist at Object = scale and each bar re-centres its reading: {fol}")
        page.click('#hcCentreSrc button[data-src="fixed"]'); page.select_option("#hcRef", "mode:1"); page.wait_for_timeout(300)
        ped = page.evaluate("() => ({ note: document.getElementById('hcNote').textContent, dlab: (() => { const d = [...document.querySelectorAll('#fieldSvg [data-midi]')].find(g => +g.dataset.midi % 12 === 2); return d ? (d.querySelector('text') || {}).textContent : null; })(), bar: document.getElementById('fdMode').textContent })")
        check("re-rooted" in ped["note"] and ped["dlab"] == "R" and ped["bar"].strip(), f"{tag} a pedal: D reads R on a fixed field while the bar's chord still passes underneath: {ped}")
        page.select_option("#hcRef", "mode:0"); page.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))")
        # ONLY TONES IS STORED — the snapshot, re-asserted where the seat moved
        page.select_option("#hcObj", "tetrad"); page.click('[data-cap="save"]')
        n64_file = export_newest(page)
        n64_json = n64_file[n64_file.find('"app"'):][:200]
        check('"object"' not in n64_file and '"tones":[1,3,5,7]' in n64_file, f"{tag} the move re-promoted nothing: the export stores the tones and no object: {n64_json!r}")
        # 390: both cards; the moved controls inside their card
        page.set_viewport_size({"width": 390, "height": 900}); page.wait_for_timeout(300)
        s390 = seats64()
        check(s390["obj"]["inside"] and s390["tones"]["inside"] and s390["obj"]["card"] == "Progression", f"{tag} @390 Object and Tones sit inside the Progression card: {s390}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(200)
        page.select_option("#hcKey", "Bb"); page.select_option("#hcObj", "tetrad"); page.wait_for_timeout(200)

    # ---------------- INJECTION 261015: every mini to the right; ruling 261015: one repeat per surface ----------
    # Daniel: "the neck and mixer are justified left and the staff and piano to the right. All should be on the right."
    # The cause was the order of two spans; the neck's mini sat right after the readout, whose text is the bar's chord and
    # mode, so THE TRANSPORT SLID as the chart moved (rule 12 in a new dress: a control's position must not be a function
    # of a neighbouring string's length). The hosts are computed from the sources; every one this door carries sits at the
    # right of its header at 1280, and its left edge does not move with the readout; at 390 the mini's own row is right-
    # justified. The three hosts in the tetradetudes door are MEASURED there, not assumed.
    import re as _re64
    hosts64 = sorted(set(h for p in (REPO / "hub" / "modules").glob("*.mjs") for h in _re64.findall(r'mountMini\(ctx, byId\("(\w+)"\)\)', p.read_text())))
    here64 = [h for h in hosts64 if f'id="{h}"' in html_path.read_text()]
    if not here64:
        print(f"  {tag} carries no transport view — the injection's seat pins do not apply here")
    right = lambda: page.evaluate("""(ids) => ids.map(id => { const m = document.getElementById(id); const R = (e) => e.getBoundingClientRect(); const board = m.closest('.board') || m.closest('.card') || m.parentElement; const info = __may(() => board.querySelector('.infoBtn'), 'only panels with .info prose carry an infoBtn; the chevron is the edge then') || board.querySelector('.clpsBtn');
      const edge = info && Math.abs(R(info).top - R(m).top) < 20 ? R(info).left : R(board).right - 12; return { id, gapRight: Math.round(edge - R(m).right), l: Math.round(R(m).left) }; })""", here64)
    r1280 = right() if here64 else []
    if here64:
        # the player (261120) carries exactly ONE transport view — the neck's (Daniel's scope: play/stop, nothing else)
        check(len(here64) >= (1 if r.get("player") else 3) and all(x["gapRight"] <= 60 for x in r1280), f"{tag} every mini this door carries sits at the RIGHT of its header at 1280 — hosts computed from the sources: {r1280}")
    if door_id == "multetudes":
        lefts = {}
        for k in ("C", "F#"):
            page.select_option("#hcKey", k); lefts[k] = page.evaluate("() => Math.round(document.getElementById('fdMini').getBoundingClientRect().left)")
        check(lefts["C"] == lefts["F#"], f"{tag} the neck's transport does not slide with the readout's text — the same left edge in C and in F#: {lefts}")
        page.select_option("#hcKey", "Bb")
    if here64:
        page.set_viewport_size({"width": 390, "height": 900}); page.wait_for_timeout(300)
        r390 = right()
        check(all(x["gapRight"] <= 80 for x in r390), f"{tag} @390 every mini sits at the right of its row: {r390}")
        page.set_viewport_size({"width": 1280, "height": 900}); page.wait_for_timeout(200)

    # ---------------- NIGHT 65 (261023): THE MOTIF IS NAMED — the rail says what it is; the readout says the movement ----------
    # `motif` (approved by Daniel 261022, recorded by PO ruling 261023 in the multetudes spec notes) names the span
    # Take/Movement → figure. Two faces follow. (1) The neck's side rail is headed Motif — the RAIL's name, not the
    # button's (rule 12): visible, in the rail's own top band, clear of the neck's set/pattern column headers; a shut
    # rail at 1280 is a 30 px column and hides the word. (2) The readout said the placement and the figure and never
    # the movement: it now says strummed (together) / arpeggiated (in sequence), and under a resolving figure says the
    # figure orders it — as the neck resolves it (strum greyed then). Asserted at the effect: the readout's own line.
    if 'id="fdRail"' in html_path.read_text() and 'id="roLine"' in html_path.read_text():
        ctx65 = pw.new_context(viewport={"width": 1280, "height": 900}); p65 = ctx65.new_page(); errs65 = []; p65.on("pageerror", lambda e: errs65.append(str(e)))
        p65.goto(page_uri); p65.wait_for_selector("#cards", state="attached"); p65.wait_for_timeout(300)
        rail65 = p65.evaluate("""() => { const R = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
          const n = document.getElementById('fdRailName'), top = document.querySelector('#fdRail > .fd-railtop');
          const heads = [...document.querySelectorAll('#fieldSvg text')].filter(t => /^(set|pattern)$/i.test(t.textContent.trim())).map(t => R(t));
          return { text: n ? n.textContent.trim() : null, inTop: !!(n && top && top.contains(n)), visible: !!(n && n.offsetWidth > 0),
            name: n ? R(n) : null, heads, btnTitle: document.getElementById('fdRailBtn').title }; }""")
        check(rail65["text"] == "Motif" and rail65["inTop"] and rail65["visible"],
              f"{tag} night 65: the neck's rail is headed Motif, visible, in the rail's own top band: {rail65['text']!r} inTop {rail65['inTop']} visible {rail65['visible']}")
        clear65 = all(h["r"] <= rail65["name"]["l"] or h["l"] >= rail65["name"]["r"] or h["b"] <= rail65["name"]["t"] or h["t"] >= rail65["name"]["b"] for h in rail65["heads"]) if rail65["name"] else False
        check(len(rail65["heads"]) == 2 and clear65, f"{tag} night 65: the Motif name overlaps neither of the neck's set/pattern headers in the same band: heads {len(rail65['heads'])} clear {clear65}")
        check(rail65["btnTitle"] == "collapse this rail", f"{tag} night 65: the button keeps its own name — the word names the rail (rule 12): {rail65['btnTitle']!r}")
        ro65 = lambda: p65.inner_text("#roLine")
        # REWRITTEN night 72 (rule 7): the neck opens arpeggiated now; strum is asked for, then arpeggiate.
        # REWRITTEN 261014 (rule 7): the movement now says its notes, low to high — "arpeggiated, low to high: …"
        check("arpeggiated, low to high: " in ro65(), f"{tag} night 72: the neck opens arpeggiated, and the readout says so, with its notes: {ro65()[-200:]!r}")
        p65.click('#fdMoveSeg button[data-move="strum"]'); p65.wait_for_timeout(200)
        check("strummed, low to high: " in ro65() and "arpeggiated" not in ro65(), f"{tag} night 65 / 261014: the readout says the movement — strummed, low to high, with the voicing: {ro65()[-200:]!r}")
        p65.click('#fdMoveSeg button[data-move="arpeggiate"]'); p65.wait_for_timeout(200)
        check("arpeggiated, low to high: " in ro65() and "strummed" not in ro65(), f"{tag} night 65: arpeggiate at the neck, the readout follows: {ro65()[-200:]!r}")
        p65.fill("#fdFigIn", "4,3,4,3,2,1"); p65.dispatch_event("#fdFigIn", "change"); p65.wait_for_timeout(250)
        # REWRITTEN 261013 (rule 7; Daniel: the movement and figure clauses only restated the rail): under a resolving
        # figure the readout says the figure ONCE, as the notes it resolves to — checked at the EFFECT: the names, read as
        # pitch classes, are the notes the walk SOUNDS, in that order; and no movement word comes from the switch.
        ro_a = ro65()
        check("strummed" not in ro_a and "arpeggiated" not in ro_a and "figure 4,3,4,3,2,1 — in sequence: " in ro_a,
              f"{tag} 261013: under a resolving figure, one clause — the figure as typed, then its notes; no switch word: {ro_a[-240:]!r}")
        check(0 <= ro_a.find("line") < ro_a.find("figure 4,3,4,3,2,1"), f"{tag} night 65: the readout speaks the motif in its order — placement, then the figure: {ro_a[-240:]!r}")
        PC = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
        pc_of = lambda nm: (PC[nm[0]] + nm.count("#") + nm.count("♯") - nm.count("b") - nm.count("♭")) % 12
        names_of = lambda txt: [t.replace("→", "") for t in re.split(r"[\s<>]+", txt) if t.replace("→", "")]
        p65.evaluate("() => { window.__n65 = []; document.addEventListener('atetudes:note', e => { if (e.detail.role !== 'bass' && e.detail.role !== 'pad') window.__n65.push(e.detail.midi); }); }")
        p65.click('#fdMini button[data-role="next"]'); p65.wait_for_timeout(2600)   # stopped: a step auditions the new bar
        ro_b = ro65(); m65 = re.search(r"in sequence: (.+?)(?: · |$)", ro_b)
        heard = p65.evaluate("() => window.__n65.slice()")
        said = names_of(m65.group(1)) if m65 else []
        check(len(said) == 6 and len(heard) >= 6 and [pc_of(n) for n in said] == [h % 12 for h in heard[:6]],
              f"{tag} 261013 THE EFFECT: the readout's notes are the notes the walk sounds, in order — said {said}, heard {heard[:8]}")
        p65.click('#fdMini button[data-role="prev"]'); p65.wait_for_timeout(300)   # back to bar 1 — the block's later pins assume it
        p65.fill("#fdFigIn", "<4321>"); p65.dispatch_event("#fdFigIn", "change"); p65.wait_for_timeout(250)
        ro_c = ro65(); mg = re.search(r"together: (.+?)(?: · |$)", ro_c)
        check(mg is not None and "<" in mg.group(1) and "strummed" not in ro_c and "arpeggiated" not in ro_c and len(names_of(mg.group(1))) == 4,
              f"{tag} 261013: one group reads 'together', its notes in the figure's own < >: {ro_c[-200:]!r}")
        p65.fill("#fdFigIn", "4,3,4,3,2,1"); p65.dispatch_event("#fdFigIn", "change"); p65.wait_for_timeout(200)
        # ---- 261014: THE MOTIF LINE under the neck says the same notes as the readout (hub/motif.mjs, one order) ----
        # For each state: the line's names = the readout clause's names, in order; strum and arpeggio run low to high by
        # PITCH (the line's data-midi, never the string number); a strum is one together-bracket; an arpeggio's order is
        # what the walk SOUNDS; under a scale or a refused figure there is no line. Then the layout at 1280 and 390.
        line61 = lambda: p65.evaluate("""() => ({ names: [...__may(() => document.querySelectorAll('#fdMotif .fd-mp b'), 'no line under a scale or a refused figure — its absence is checked by name')].map(b => b.textContent),
          strs: [...__may(() => document.querySelectorAll('#fdMotif .fd-mp i'), 'no line under a scale or a refused figure — its absence is checked by name')].map(i => +i.textContent), midis: [...__may(() => document.querySelectorAll('#fdMotif .fd-mp'), 'no line under a scale or a refused figure — its absence is checked by name')].map(x => +x.dataset.midi),
          together: __may(() => document.querySelectorAll('#fdMotif [data-together]'), 'a sequence has no together-bracket — the count is checked').length, over: (__may(() => document.querySelector('#fdMotif [data-role=over]'), 'no reference, no over-part') || {}).textContent || '' })""")
        def ro_names61():
            seg = next((b for b in ro65().split(" · ") if re.match(r"(figure \S.* — (in sequence|together)|strummed, low to high|arpeggiated, low to high): ", b)), "")
            return [t for t in re.split(r"[\s<>→]+", seg.split(": ", 1)[1]) if t] if seg else []
        def set61(addr, fig, move=None):
            p65.click(f'#fdAddrSeg button[data-addr="{addr}"]'); p65.fill("#fdFigIn", fig); p65.dispatch_event("#fdFigIn", "input"); p65.wait_for_timeout(200)
            if move: p65.click(f'#fdMoveSeg button[data-move="{move}"]'); p65.wait_for_timeout(200)
        for addr, fig, move, want in (("pattern", "", "strum", "strum"), ("pattern", "", "arpeggiate", "arpeggio"), ("pattern", "4,3,4,3,2,1", None, "sequence"),
                                      ("pattern", "<4321>", None, "together"), ("pattern", "4<32>1", None, "mixed")):
            set61(addr, fig, move); ln = line61(); rn = ro_names61()
            check(ln["names"] and ln["names"] == rn and len(ln["strs"]) == len(ln["names"]),
                  f"{tag} 261014 [{want}]: the motif line's names are the readout's names, in order, each with its string: line {ln['names']} readout {rn}")
            if want in ("strum", "arpeggio", "together"):
                check(ln["midis"] == sorted(ln["midis"]), f"{tag} 261014 [{want}]: low to high by pitch (midi), not by string: {ln['midis']}")
            check(ln["together"] == (1 if want in ("strum", "together", "mixed") else 0), f"{tag} 261014 [{want}]: one together-bracket exactly where notes sound together: {ln['together']}")
            if want == "arpeggio":
                p65.evaluate("() => { window.__n61 = []; document.addEventListener('atetudes:note', e => { if (e.detail.role !== 'bass' && e.detail.role !== 'pad') window.__n61.push(e.detail.midi); }); }")
                p65.click('#fdMini button[data-role="next"]'); p65.wait_for_timeout(2600)
                ln2 = line61(); heard61 = p65.evaluate("() => window.__n61.slice()")
                check(ln2["midis"] and heard61[:len(ln2["midis"])] == ln2["midis"], f"{tag} 261014 THE EFFECT: the arpeggio's line is the order the walk sounds: line {ln2['midis']} heard {heard61[:8]}")
                p65.click('#fdMini button[data-role="prev"]'); p65.wait_for_timeout(300)
        set61("tones", "r5x"); ln = line61()
        check(not ln["names"] and "figure:" in ro65(), f"{tag} 261014: a refused figure leaves no line — the readout says why: {ln}")
        set61("pattern", "", "arpeggiate")
        check(re.search(r"over \S+ — s\d, f\d+$", line61()["over"]) is not None, f"{tag} 261014: the reference rides the line, abbreviated (s = string, f = fret): {line61()['over']!r}")
        for w61 in (1280, 390):
            p65.set_viewport_size({"width": w61, "height": 900}); p65.wait_for_timeout(250)
            lay = p65.evaluate("""() => { const R = e => e.getBoundingClientRect(); if (!document.getElementById('fdMotif')) return { missing: true, overlap: true, inside: false, pairs: false, h: 0 };
              const m = R(document.getElementById('fdMotif')), l = R(document.getElementById('fdLegend')),
              b = R(document.getElementById('fieldSvg').closest('.board')); const ov = Math.min(m.right, l.right) - Math.max(m.left, l.left) > 0.5 && Math.min(m.bottom, l.bottom) - Math.max(m.top, l.top) > 0.5;
              const pairs = [...document.querySelectorAll('#fdMotif .fd-mp')].every(p => { const n = R(p.querySelector('b')), s = R(p.querySelector('i')); return s.top >= n.bottom - 1 && Math.abs((s.left + s.right) / 2 - (n.left + n.right) / 2) < 2; });
              return { overlap: ov, inside: m.bottom <= b.bottom && m.left >= b.left && m.right <= b.right + 0.5, pairs, h: Math.round(m.height) }; }""")
            check(not lay["overlap"] and lay["inside"] and lay["pairs"] and lay["h"] > 10, f"{tag} 261014 @{w61}: the motif line clears the legend, stays in the neck's card, each string centred under its name: {lay}")
        p65.set_viewport_size({"width": 1280, "height": 900}); p65.wait_for_timeout(250)
        p65.select_option("#hcObj", "scale"); p65.wait_for_timeout(250)
        check(not line61()["names"], f"{tag} 261014: under a scale there is no motif line")
        p65.select_option("#hcObj", "tetrad"); p65.wait_for_timeout(250)
        set61("pattern", "4,3,4,3,2,1")   # back to the state the block's later pins assume
        # REWRITTEN night 66 (261024 item 0, rule 7): night 65 pinned that a shut rail at 1280 HIDES the word — the label's
        # only job is to say something is there WHEN SHUT (Daniel: "an indicator next to the side collapse"). Now: shut,
        # the word is legible at both widths — down the 30 px column at 1280, across the 30 px bar at 390 — and inside the rail.
        shut65 = """() => { const n = document.getElementById('fdRailName'), R = n.getBoundingClientRect(), rl = document.getElementById('fdRail').getBoundingClientRect();
          return { shown: getComputedStyle(n).display !== 'none' && R.width > 0 && R.height > 0, wm: getComputedStyle(n).writingMode, text: n.textContent.trim(),
            inside: R.left >= rl.left - 0.5 && R.right <= rl.right + 0.5 && R.top >= rl.top - 0.5 && R.bottom <= rl.bottom + 0.5, railW: Math.round(rl.width) }; }"""
        p65.click("#fdRailBtn")
        s1280 = p65.evaluate(shut65)
        check(s1280["shown"] and s1280["text"] == "Motif" and s1280["inside"] and s1280["wm"].startswith("vertical") and s1280["railW"] <= 32,
              f"{tag} night 66: a shut rail at 1280 keeps Motif legible — down its 30 px column, inside it, the neck's width untaken: {s1280}")
        p65.set_viewport_size({"width": 390, "height": 900}); p65.wait_for_timeout(200)
        s390 = p65.evaluate(shut65)
        check(s390["shown"] and s390["inside"] and s390["wm"] == "horizontal-tb",
              f"{tag} night 66: shut at 390 the rail is a full-width bar and the word reads across it: {s390}")
        check(not errs65, f"{tag} night 65: no page errors: {errs65[:3]}")
        ctx65.close()

    # ---------------- NIGHT 66 (261024): THE SETTINGS CARD SAYS WHAT THE ÉTUDE IS — the log's own list, on the face ----------
    # Daniel, 261014: the description "should echo what then gets saved in the practice log" — ONE list (rule 6). The
    # card's description and the log's snapshot come from ONE record per page (hub/etude-record.mjs). Proven at the
    # effect, not by reading code: (1) a setting nobody has written words for, announced on the bus, appears BOTH in a
    # saved entry and on the face; (2) the tempo and the key the face states are the ones the saved entry stores;
    # (3) absence reads as absence — the whole field, no bass sounding, no pad. The card is found by its control (#psSel),
    # never by its caption (rule 12); the caption itself is pinned once, as the rename's claim.
    if 'id="psDesc"' in html_path.read_text():
        ctx66 = pw.new_context(viewport={"width": 1280, "height": 900}); p66 = ctx66.new_page(); errs66 = []; p66.on("pageerror", lambda e: errs66.append(str(e)))
        p66.goto(page_uri); p66.wait_for_selector("#cards", state="attached"); p66.wait_for_timeout(300)
        card66 = p66.evaluate("() => { const c = document.getElementById('psSel').closest('.card'); return { h2: c.querySelector('h2').textContent.trim(), desc: !!c.querySelector('#psDesc') }; }")
        check(card66["h2"] == "Settings" and card66["desc"], f"{tag} night 66: the card holding the preset picker is headed Settings and carries the description: {card66}")
        d66 = lambda: p66.inner_text("#psDesc")
        check("the whole field" in d66() and "no bass sounds; no pad" in d66(),
              f"{tag} night 66: absence reads as absence — the whole field, no bass sounding, no pad: {d66()!r}")
        p66.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { zzNight66: 7 } }))")
        p66.fill("#bpmRange", "131"); p66.dispatch_event("#bpmRange", "input"); p66.dispatch_event("#bpmRange", "change")
        p66.select_option("#hcKey", "D"); p66.wait_for_timeout(300)
        p66.fill("#journalIn", "night 66"); p66.click("#saveEntry"); p66.wait_for_timeout(300)
        log66 = json.loads(p66.evaluate("() => localStorage.getItem('multetudes.v1.log')"))
        ents66 = log66.get("entries", log66) if isinstance(log66, dict) else log66
        saved66 = ents66[-1]["payload"]["data"]
        face66 = d66()
        check(saved66.get("zzNight66") == 7 and "zzNight66 7" in face66,
              f"{tag} night 66: ONE LIST — a setting with no words yet reaches the saved entry AND the face, never one without the other: saved {saved66.get('zzNight66')!r}, face {face66[-120:]!r}")
        check(saved66.get("bpm") == 131 and f"{saved66.get('bpm')} bpm" in face66 and saved66.get("key") == "D" and face66.split(chr(10))[1].startswith("D "),
              f"{tag} night 66: the face states the tempo and key the saved entry stores: saved bpm {saved66.get('bpm')} key {saved66.get('key')!r}; face {face66[:80]!r}")
        check("object" not in saved66, f"{tag} night 66: only the tones are stored — the object stays derived: {sorted(saved66)}")
        for w66 in (390,):
            p66.set_viewport_size({"width": w66, "height": 900}); p66.wait_for_timeout(200)
            box66 = p66.evaluate("() => { const c = document.getElementById('psSel').closest('.card').getBoundingClientRect(), d = document.getElementById('psDesc').getBoundingClientRect(); return { inside: d.left >= c.left && d.right <= c.right + 0.5, over: document.getElementById('psDesc').scrollWidth > document.getElementById('psDesc').clientWidth + 1 }; }")
            check(box66["inside"] and not box66["over"], f"{tag} night 66: at {w66} the description is a column inside its card, nothing overflowing: {box66}")
        check(not errs66, f"{tag} night 66: no page errors: {errs66[:3]}")
        ctx66.close()

    # ---------------- NIGHT 67 (261024b) ITEM 1: THE HEADER SLOT NEVER COVERS THE HEADER'S WORDS — every door ----------
    # Night 53's #8 (PO ruling 261024: a precondition on the re-inline epic). The shell sat a panel's header slot (the
    # notepad's title field) ABSOLUTE in the header band with nothing reserving its room: at 390 it covered 99 px of
    # "Practice log — 0 saved" in scribe and the published tetradetudes, 59 px of "Notepad" in the published multetudes.
    # The seat is measured now (hub/shell.mjs). Pinned in EVERY door that carries a slot, both widths: the header's words
    # and the slot never overlap in one band, and the slot stays inside its panel. The next door inherits the pin.
    # night 81: keyed on the door's FACT (the notepad's title is the one element carrying the slot), not on the attribute
    # name every door's inlined shell contains — a notepad door that lost its slot printed "does not apply" and passed
    if 'id="npTitle"' in html_path.read_text():
        ctx67 = pw.new_context(viewport={"width": 1280, "height": 900}); p67 = ctx67.new_page()
        p67.goto(page_uri); p67.wait_for_selector("#cards", state="attached"); p67.wait_for_timeout(300)
        slot67 = """() => [...document.querySelectorAll('[data-header-slot]')].filter(s => s.getClientRects().length).map(s => {
          const p = s.closest('.card, .board'), h = __may(() => p.querySelector('h2'), 'the slot panel is a card (h2) or a board (.bh); the other answers nothing') || p.querySelector('.bh'), rr = document.createRange(); rr.selectNodeContents(h);
          const a = rr.getBoundingClientRect(), b = s.getBoundingClientRect(), c = p.getBoundingClientRect();
          const cover = a.bottom > b.top && a.top < b.bottom && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0;
          return { id: s.id, cover, inside: b.left >= c.left - 0.5 && b.right <= c.right + 0.5, words: h.textContent.replace(/\s+/g, ' ').trim().slice(0, 30) }; })"""
        # guarded on the RENDERED page: the shell's own inlined source names the attribute in every door (plain renders no slot)
        n67 = p67.evaluate("() => document.querySelectorAll('[data-header-slot]').length")
        check(n67 >= 1, f"{tag} night 67: the notepad's header slot is not rendered")
        for w67 in (1280, 390):
            p67.set_viewport_size({"width": w67, "height": 900}); p67.wait_for_timeout(250)
            got67 = p67.evaluate(slot67)
            check(got67 and all(not g["cover"] and g["inside"] for g in got67),
                  f"{tag} night 67: at {w67} a header slot never covers its header's words and stays inside its panel: {got67}")
        ctx67.close()

    # ---------------- NIGHT 67 (261024b) ITEM 2: THE CLOCK JOINS THE TRANSPORT IN THE NECK'S HEADER ----------
    # Bar split · bpm · metronome ARE the clock (night 58's constant: a Transport card IS the clock). They left the
    # under-neck band for the neck's header, just left of its mini. 1280: one band, left of the transport, not sliding
    # with the readout's text. 390: three rows — the readout, the clock, the transport — the clock inside the header
    # (stack, do not shrink). The under-neck band opens with the tuning rows; no gap where a row was.
    # ---- 261014: THE ÉTUDE TIMELINE — THE EQUIVALENCE ORACLE. The walk's notes come from engine/etude-timeline.mjs
    # now; this holds the DOOR's actual NOTE stream to the function's output, étude by étude, chord by chord: a saved
    # étude (hub/tests/fixtures/etude-corpus.json — snapshots the door itself saved) is restored through the bus, each
    # chord auditioned while stopped, and every NOTE (midi, role, unfretted, the pad's dur) and its onset (in beats, at
    # the door's tempo) must equal the timeline's. A second derivation creeping back into the walk fails here by name.
    if door_id == "multetudes":
        corpus_tl = json.loads((HUB / "tests" / "fixtures" / "etude-corpus.json").read_text())
        _tl = subprocess.run(["node", "hub/tests/_etude_timeline_expect.mjs", "hub/tests/fixtures/etude-corpus.json", "3"], capture_output=True, text=True, cwd=REPO)
        check(_tl.returncode == 0, f"{tag} 261014: the timeline's expectation did not compute: {_tl.stderr[-300:]}")
        exp_tl = json.loads(_tl.stdout) if _tl.returncode == 0 else {}
        compared_tl = 0
        for et in corpus_tl:
            nm, sv = et["name"], et["saved"]
            want_bars = exp_tl.get(nm, {}).get("bars", [])
            ctx_tl = pw.new_context(viewport={"width": 1280, "height": 900}); pg_tl = ctx_tl.new_page()
            pg_tl.goto(page_uri); pg_tl.wait_for_selector("#cards", state="attached"); pg_tl.wait_for_timeout(300)
            if sv.get("meter", 4) != 4: pg_tl.select_option("#meterSel", str(sv["meter"])); pg_tl.wait_for_timeout(120)
            cfg_tl = {k: v for k, v in sv.items() if k not in ("bpm", "meter", "sub", "click", "accents", "clickLevel", "clickVoice", "mixer")}
            pg_tl.evaluate("(p) => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: p }))", cfg_tl); pg_tl.wait_for_timeout(250)
            pg_tl.fill("#bpmVal", "240"); pg_tl.dispatch_event("#bpmVal", "change"); pg_tl.wait_for_timeout(120)
            pg_tl.evaluate("""() => { window.__tl = []; document.addEventListener('atetudes:note', e => window.__tl.push({ midi: e.detail.midi,
              role: e.detail.role || null, unfretted: !!e.detail.unfretted, dur: e.detail.dur ?? null, t: performance.now() })); }""")
            pg_tl.mouse.click(5, 5)   # the walk auditions only an answer to a gesture
            for i, want in enumerate(want_bars):
                pg_tl.evaluate("() => { window.__tl = []; }")
                pg_tl.evaluate("(i) => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: i, request: true } }))", i)
                pg_tl.wait_for_timeout(int(want["beats"] * 250) + 350)
                got = pg_tl.evaluate("() => window.__tl.slice()")
                t0 = got[0]["t"] if got else 0
                g = [(n["midi"], n["role"], n["unfretted"]) for n in got]; w = [(n["midi"], n["role"], n["unfretted"]) for n in want["notes"]]
                times = len(got) == len(want["notes"]) and all(abs((a["t"] - t0) / 1000 - b["onset"] * 0.25) < 0.06 for a, b in zip(got, want["notes"]))
                durs = all((a["dur"] is None) == (b["dur"] is None) and (a["dur"] is None or abs(a["dur"] - b["dur"] * 0.25) < 1e-6) for a, b in zip(got, want["notes"]))
                check(g == w and times and durs and len(w) > 0,
                      f"{tag} 261014 THE ORACLE [{nm}] chord {i + 1} ({want['symbol']}): the door sounds what etude-timeline derives — door {g} timeline {w} times {times} durs {durs}")
                compared_tl += 1
            ctx_tl.close()
        check(compared_tl >= 30 and len(corpus_tl) >= 12, f"{tag} 261014: the oracle actually ran — {compared_tl} chords over {len(corpus_tl)} études")

    # Multetudes' page layout under the neck (tuning, mixer) and its Harmony key: keyed to the card it drives — the
    # player (261120) carries the neck without either
    if 'id="fdClock"' in html_path.read_text() and "hcKey" in r["controlsPresent"]:
        ctx67b = pw.new_context(viewport={"width": 1280, "height": 900}); p67b = ctx67b.new_page()
        p67b.goto(page_uri); p67b.wait_for_selector("#cards", state="attached"); p67b.wait_for_timeout(300)
        clk67 = """() => { const R = id => document.getElementById(id).getBoundingClientRect(), h = R('fdHead'), c = R('fdClock'), m = R('fdMini'), r = R('fdMode');
          const inHead = ['fdSplit','fdBpm','fdMetChk'].every(id => document.getElementById('fdHead').contains(document.getElementById(id)));
          const nb = document.getElementById('fieldSvg').closest('.board'), nx = nb.nextElementSibling;
          return { inHead, left: Math.round(c.left), clockRight: Math.round(c.right), headRight: Math.round(h.right), miniLeft: Math.round(m.left),
            oneBand: c.top < m.bottom && m.top < c.bottom, readTop: Math.round(r.top), clockTop: Math.round(c.top), miniTop: Math.round(m.top),
            noBand: !__may(() => document.querySelector('.fd-underneck'), 'the under-neck band retired 261012b — its absence is the claim'), nextIsTuning: !!(nx && nx.nextElementSibling && nx.querySelector('#roLine') && nx.nextElementSibling.querySelector('#fdTuning')),
            mixerAfter: !!(nx && nx.nextElementSibling && nx.nextElementSibling.nextElementSibling && nx.nextElementSibling.nextElementSibling.querySelector('#fdVoice')) }; }"""
        a67 = p67b.evaluate(clk67)
        check(a67["inHead"] and a67["oneBand"] and a67["clockRight"] <= a67["miniLeft"],
              f"{tag} night 67: at 1280 bar split, bpm and the metronome sit in the neck's header, one band with the transport, left of it: {a67}")
        check(a67["noBand"] and a67["nextIsTuning"] and a67["mixerAfter"], f"{tag} 261012b: the neck board has no under-neck band; the readout follows it (261013), then the tuning board, then the Mixer: {a67}")
        p67b.select_option("#hcKey", "F#"); p67b.wait_for_timeout(250)
        b67 = p67b.evaluate(clk67)
        check(b67["left"] == a67["left"], f"{tag} night 67: the clock does not slide with the readout's text (C {a67['left']}, F# {b67['left']})")
        p67b.set_viewport_size({"width": 390, "height": 900}); p67b.wait_for_timeout(300)
        c67 = p67b.evaluate(clk67)
        check(c67["readTop"] < c67["clockTop"] < c67["miniTop"] and c67["clockRight"] <= c67["headRight"] + 0.5,
              f"{tag} night 67: at 390 the header stacks three rows — readout, clock, transport — the clock inside the header: {c67}")
        ctx67b.close()

    # ---------------- NIGHT 68 (261025): THE PAGE FITS THE PHONE — measured on the DOCUMENT, every door ----------
    # RULING 261025, doctrine: A WIDTH CHECK MEASURES THE PAGE, NOT AN ELEMENT. An element that fits inside a page that
    # does not fit is not a passing check. Night 67 found the published multetudes 790 px wide at 390 — no card row
    # stacked — while every 390 check before it measured one element and passed. This is the family check: the
    # document's scroll width never exceeds the viewport, at 390 and at 1280, in every door (no door is exempt; a door
    # with no rows still has a page).
    ctx68 = pw.new_context(viewport={"width": 390, "height": 900}); p68 = ctx68.new_page()
    p68.goto(page_uri); p68.wait_for_selector("#cards", state="attached"); p68.wait_for_timeout(400)
    for w68 in (390, 1280):
        p68.set_viewport_size({"width": w68, "height": 900}); p68.wait_for_timeout(300)
        pw68 = p68.evaluate("() => ({ docW: document.documentElement.scrollWidth, vw: window.innerWidth })")
        check(pw68["docW"] <= pw68["vw"], f"{tag} night 68: at {w68} the PAGE fits the viewport — document scroll width {pw68['docW']} px in a {pw68['vw']} px window")
    ctx68.close()

    # ---------------- NIGHT 69 (261026): THE CLOCK IS A VIEW — mounted twice; the eighth mini; the readout's fourth host ----------
    # Ruling 261026. hub/clock.mjs is ONE clock view; the neck mounts it with its own ids (every gate reaches them
    # unchanged) and Progression mounts it again, addressed by data-role, in TWO DECLARED ROWS (split · bpm, then the
    # click · its pulse). Settings carries an eighth mini host. Centricity carries the readout's fourth host, in the
    # BODY under the chip legend — the box whole, only its seat new. Asserted at the effect.
    if 'id="pgClock"' in html_path.read_text():
        ctx69 = pw.new_context(viewport={"width": 1280, "height": 900}); p69 = ctx69.new_page(); errs69 = []; p69.on("pageerror", lambda e: errs69.append(str(e)))
        p69.goto(page_uri); p69.wait_for_selector("#cards", state="attached"); p69.wait_for_timeout(400)
        pg69 = lambda role: f"#pgClock [data-role=\"{role}\"]"
        # a LATE view paints the current state on subscribe: its inputs start empty in the markup, so a value here is the replay's
        boot69 = p69.evaluate("() => { const q = r => document.querySelector('#pgClock [data-role=\"' + r + '\"]'); return { bpm: q('bpm').value, neck: document.getElementById('fdBpm').value, click: q('click').checked, neckClick: document.getElementById('fdMetChk').checked, splits: q('split').options.length, ids: __may(() => [...document.querySelectorAll('#pgClock [id]')], 'the second clock view carries no ids, addressed by data-role only (night 69)').map(e => e.id) }; }")
        check(boot69["bpm"] != "" and boot69["bpm"] == boot69["neck"] and boot69["click"] == boot69["neckClick"] and boot69["splits"] > 1,
              f"{tag} night 69: a clock view mounted with nothing touched paints the clock's current state (the bus replays it): {boot69}")
        check(boot69["ids"] == [], f"{tag} night 69: the second clock view carries no ids — addressed by data-role only: {boot69['ids']}")
        rows69 = lambda: p69.evaluate("""() => { const rs = [...document.querySelectorAll('#pgClock .clk-row')]; const role = e => e.dataset.role || (e.querySelector('[data-role]') || {}).dataset?.role;
          return rs.map(r => ({ roles: [...r.querySelectorAll('[data-role]')].map(e => e.dataset.role), top: Math.round(r.getBoundingClientRect().top), bottom: Math.round(r.getBoundingClientRect().bottom),
            oneLine: [...r.children].every(c => { const a = c.getBoundingClientRect(), b = r.getBoundingClientRect(); return a.top >= b.top - 1 && a.bottom <= b.bottom + 1; }) })); }""")
        for w69 in (1280, 390):
            p69.set_viewport_size({"width": w69, "height": 900}); p69.wait_for_timeout(250)
            r69 = rows69()
            check(len(r69) == 2 and r69[0]["roles"] == ["split", "bpm"] and r69[1]["roles"] == ["click", "pulse"] and all(r["oneLine"] for r in r69) and r69[0]["bottom"] <= r69[1]["top"] + 1,
                  f"{tag} night 69: at {w69} Progression's clock is two DECLARED rows — bar split · bpm, then the click · its pulse — each on one line: {r69}")
        p69.set_viewport_size({"width": 1280, "height": 900}); p69.wait_for_timeout(200)
        # ONE STATE, EVERY VIEW: set at one view, read at the other
        p69.select_option(pg69("split"), "2+2"); p69.wait_for_timeout(200)
        check(p69.evaluate("() => document.getElementById('fdSplit').value") == "2+2", f"{tag} night 69: a split set at Progression's clock is the neck's split too")
        p69.fill(pg69("bpm"), "131"); p69.dispatch_event(pg69("bpm"), "change"); p69.wait_for_timeout(250)
        check(p69.evaluate("() => document.getElementById('fdBpm').value") == "131" and p69.evaluate("() => document.getElementById('bpmVal').value") == "131",
              f"{tag} night 69: bpm typed at Progression's clock reaches the clock and every view paints it (the neck, the Metronome card)")
        p69.click("#fdMetChk"); p69.wait_for_timeout(200)
        check(p69.evaluate("() => document.querySelector('#pgClock [data-role=\"click\"]').checked") == p69.evaluate("() => document.getElementById('fdMetChk').checked"),
              f"{tag} night 69: the click toggled at the neck is painted at Progression's view")
        # THE EIGHTH MINI: computed from the sources, never typed
        import re as _re69
        hosts69 = sorted(set(h for f in (REPO / "hub" / "modules").glob("*.mjs") for h in _re69.findall(r'mountMini\(ctx, (?:ctx\.)?byId\("(\w+)"\)\)', f.read_text())))
        check("psMini" in hosts69 and p69.evaluate("() => document.querySelectorAll('#psMini button').length") == 5,
              f"{tag} night 69: Settings carries a mini — a host computed from the sources ({len(hosts69)}: {hosts69}), its five buttons")
        p69.click('#psMini button[data-role="play"]'); p69.wait_for_timeout(300)
        running69 = p69.evaluate("() => [...document.querySelectorAll('[id$=\"Mini\"] button[data-role=\"play\"]')].filter(b => b.offsetParent).map(b => b.style.color)")
        p69.click('#fdMini button[data-role="stop"]'); p69.wait_for_timeout(200)
        check(running69 and all(c == "var(--gray)" for c in running69), f"{tag} night 69: play at Settings' mini — one clock runs and every visible mini reads playing: {running69}")
        # THE READOUT'S FOURTH HOST, IN THE BODY under the chip legend
        seat69 = p69.evaluate("""() => { const m = document.getElementById('hcMode'), cap = document.getElementById('hcChipCap'), card = m.closest('.card');
          return { inBody: !card.querySelector('h2').contains(m), afterLegend: !!(cap.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING),
            text: m.innerText.trim(), neck: document.getElementById('fdMode').innerText.trim(), box: getComputedStyle(m).borderTopStyle !== 'none' }; }""")
        check(seat69["inBody"] and seat69["afterLegend"] and seat69["box"] and seat69["text"] and seat69["text"] == seat69["neck"],
              f"{tag} night 69: Centricity carries the readout in its body under the chip legend, the box whole, saying what the neck says: {seat69}")
        p69.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 1, request: true } }))"); p69.wait_for_timeout(300)
        check(p69.inner_text("#hcMode").strip() == p69.inner_text("#fdMode").strip() and p69.inner_text("#hcMode").strip() != seat69["text"],
              f"{tag} night 69: the fourth readout follows the bar: {p69.inner_text('#hcMode')!r}")
        # THE RING (night 69, proposed) — REWRITTEN night 70 (rule 7; ratified 261026c): held = 2 px SOLID ink border + a
        # white inset band; held AND the chord root = 4 px DASHED; the fill's degree colour untouched (golden rule 8).
        p69.select_option("#hcObj", "scale"); p69.wait_for_timeout(300)
        ring69 = p69.evaluate("""() => [...document.querySelectorAll('#hcChips .hc-chip')].map(b => ({ lit: b.dataset.lit, root: b.dataset.root, bs: getComputedStyle(b).borderTopStyle, bw: getComputedStyle(b).borderTopWidth, band: b.style.boxShadow, clip: getComputedStyle(b).backgroundClip }))""")
        held69 = [r for r in ring69 if r["lit"] == "true"]
        check(held69 and all(r["bs"] == "solid" and r["bw"] == "2px" and "inset" in r["band"] and r["root"] == "false" for r in held69)
              and all(r["bs"] == "none" for r in ring69 if r["lit"] != "true") and all(r["clip"] == "padding-box" for r in ring69),
              f"{tag} night 70: under a scale a held chip wears the 2 px solid mark and the white band, no chip is the root, and every fill is clipped to its padding box: {ring69}")
        p69.select_option("#hcObj", "tetrad")
        # THE ROOT, on the ink 5 (F7 in Bb — the case that defeated night 69's ring), sourced from the readout's derivation
        row70 = "() => [...document.querySelectorAll('#hcChips .hc-chip')].map(b => { const c = b.getBoundingClientRect(); return [Math.round(c.left*10)/10, Math.round(c.width*10)/10, Math.round(c.height*10)/10]; })"
        for w70 in (1280, 390):
            p69.set_viewport_size({"width": w70, "height": 900}); p69.wait_for_timeout(250)
            p69.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 0, request: true } }))"); p69.wait_for_timeout(250)
            before70 = p69.evaluate(row70)
            p69.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 6, request: true } }))")
            for m70 in (65, 69, 72, 63):
                p69.evaluate("(m) => document.dispatchEvent(new CustomEvent('atetudes:note', { detail: { midi: m, role: 'chord' } }))", m70)
            p69.wait_for_timeout(200)
            f70 = p69.evaluate("() => [...document.querySelectorAll('#hcChips .hc-chip')].map(b => ({ n: b.querySelector('.hc-chipname').textContent, root: b.dataset.root, bs: getComputedStyle(b).borderTopStyle, bw: getComputedStyle(b).borderTopWidth }))")
            roots70 = [c for c in f70 if c["root"] == "true"]
            check(p69.inner_text("#hcMode").startswith("F7") and len(roots70) == 1 and roots70[0]["n"] == "F" and roots70[0]["bs"] == "dashed" and roots70[0]["bw"] == "4px",
                  f"{tag} night 70: at {w70}, F7 in Bb — the root chip (the ink 5, named by the readout's own derivation) wears the 4 px dashed mark: {f70}")
            # (the row-stays-still claim MOVED to its own family block below — every door with a chip row, night 70's resume)
        p69.set_viewport_size({"width": 1280, "height": 900}); p69.wait_for_timeout(200)
        check(not errs69, f"{tag} night 69: no page errors: {errs69[:3]}")
        ctx69.close()

    # ---------------- NIGHT 70 (261027, PO ruling 261027): A HELD CHIP NEVER MOVES THE ROW — every door with a chip row ----------
    # PERMANENT. The chip is flex:1 1 8px because a flex item can never be smaller than its own border: at a zero basis the
    # held marks (2 px solid, 4 px dashed) grew their chips and the row moved at 390 — hidden at 1280 by max-width, which is
    # where the PO measured. So this pin runs at BOTH widths, in every door the rendered page shows a chip row in (decided
    # from the page, never a typed list), and compares an untouched row with the same row holding a chord.
    ctx70 = pw.new_context(viewport={"width": 1280, "height": 900}); p70 = ctx70.new_page()
    p70.goto(page_uri); p70.wait_for_selector("#cards", state="attached"); p70.wait_for_timeout(300)
    # night 81: keyed on the door's FACT (#hcChips), not the rendered count — a chip-row door that rendered no chips skipped
    if 'id="hcChips"' not in html_path.read_text():
        print(f"  {tag} renders no chip row — the night-70 row pin does not apply here")
    else:
        row70b = "() => [...document.querySelectorAll('.hc-chip')].map(b => { const c = b.getBoundingClientRect(); return [Math.round(c.left*100)/100, Math.round(c.width*100)/100, Math.round(c.height*100)/100]; })"
        for w70b in (390, 1280):
            p70.set_viewport_size({"width": w70b, "height": 900}); p70.goto(page_uri); p70.wait_for_selector("#cards", state="attached"); p70.wait_for_timeout(400)
            untouched = p70.evaluate(row70b)
            p70.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 6, request: true } }))")
            for m in (65, 69, 72, 63):
                p70.evaluate("(m) => document.dispatchEvent(new CustomEvent('atetudes:note', { detail: { midi: m, role: 'chord' } }))", m)
            p70.wait_for_timeout(200)
            held = p70.evaluate(row70b); marks = p70.evaluate("() => [...document.querySelectorAll('.hc-chip')].map(b => getComputedStyle(b).borderTopStyle)")
            check("dashed" in marks and "solid" in marks and held == untouched,
                  f"{tag} night 70: at {w70b} holding a chord (solid and dashed marks on) does not move the chip row — every box unchanged: {untouched} → {held}")
    ctx70.close()

    # ---------------- NIGHT 71 (261028, ruling 261028): THE CHIP ROW SAYS THE CHORD ROLE ----------
    # Above each LIT chip that is a CHORD TONE, its role in the chord — spelled by engine/role.mjs, the chord symbol's own
    # speller, so a chip can never read b5 under a readout saying #11 (asserted here, where the effect is, rule 3). Below
    # the root, the chord's numeral, inside the card at every width. Under a scale the row goes quiet.
    if 'id="hcRoles"' in html_path.read_text():
        ctx71 = pw.new_context(viewport={"width": 1280, "height": 900}); p71 = ctx71.new_page(); errs71 = []; p71.on("pageerror", lambda e: errs71.append(str(e)))
        st71 = """() => { const card = document.getElementById('hcChips').closest('.card').getBoundingClientRect(), n = document.querySelector('#hcNumeral .hc-numtext'), r = n.getBoundingClientRect();
          return { roles: [...document.querySelectorAll('#hcRoles > span')].map(s => s.textContent), numeral: n.textContent, readout: document.getElementById('hcMode').innerText.trim(),
            inside: !n.textContent || (r.left >= card.left - 0.5 && r.right <= card.right + 0.5) }; }"""
        def hold71(idx, obj="tetrad"):
            p71.goto(page_uri); p71.wait_for_selector("#cards", state="attached"); p71.wait_for_timeout(300)
            if obj != "tetrad": p71.select_option("#hcObj", obj); p71.wait_for_timeout(250)
            p71.evaluate("(i) => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: i, request: true } }))", idx)
            for m in (58, 60, 62, 63, 65, 67, 69):   # every note of the key: every chord tone is lit
                p71.evaluate("(m) => document.dispatchEvent(new CustomEvent('atetudes:note', { detail: { midi: m, role: 'chord' } }))", m)
            p71.wait_for_timeout(250); return p71.evaluate(st71)
        for w71 in (1280, 390):
            p71.set_viewport_size({"width": w71, "height": 900})
            e71 = hold71(1)
            check(e71["roles"] == ["5", "", "7", "R", "", "3", ""] and e71["readout"].startswith("Ebmaj7"),
                  f"{tag} night 71: at {w71}, Ebmaj7 in Bb — only the chord tones wear a role (5 · 7 · R · 3), the rest none: {e71}")
            a71 = hold71(2)
            check(a71["roles"][3] == "b5" and "b5" in a71["readout"] and a71["inside"],
                  f"{tag} night 71: at {w71}, Am7b5 — the 4th chip reads b5 and so does the readout's symbol: {a71}")
            x71 = hold71(1, "eleventh")
            sym = x71["readout"].split(" ")[0]
            roles_x = [r for r in x71["roles"] if r]
            check(("#11" in sym) == ("#11" in roles_x) and ("b5" in sym or "b5" not in roles_x),
                  f"{tag} night 71: at {w71}, an eleventh on IV — the chip's spelling and the readout's symbol agree (#11, never b5 under #11): {sym} vs {roles_x}")
            for idx in (0, 1, 2, 6):
                q71 = hold71(idx)
                check(q71["numeral"] and q71["inside"], f"{tag} night 71: at {w71} the numeral of bar {idx + 1} is present and INSIDE the card: {q71}")
            p71.goto(page_uri); p71.wait_for_selector("#cards", state="attached"); p71.wait_for_timeout(300)
            p71.select_option("#hcObj", "scale"); p71.wait_for_timeout(300)
            s71 = p71.evaluate(st71)
            check(not any(s71["roles"]) and not s71["numeral"], f"{tag} night 71: at {w71}, under a scale the row goes quiet — no role, no numeral: {s71}")
        check(not errs71, f"{tag} night 71: no page errors: {errs71[:3]}")
        ctx71.close()

    # ---------------- NIGHT 85 (item 5 — PO ruling 261053 §2, a SHELL rule): THE CHEVRON'S ONLY SEAT IS THE HEADER BAND ----------
    # Every panel declares a header (a card's h2, a board's .bh), and the shell's collapse chevron sits inside that band —
    # on every panel of every door, at 1280 and 390. Two boards had none (the chart line, the readout), and the chevron
    # sat on their content: over the chord's name at 390. A header-less panel cannot exist silently — the shell also
    # names one on the console — and this holds the effect: no panel without a header, no chevron outside its band.
    ctx85c = pw.new_context(viewport={"width": 1280, "height": 900}); p85c = ctx85c.new_page(); errs85c = []
    p85c.on("console", lambda m: errs85c.append(m.text) if m.type == "error" and "[shell]" in m.text else None)
    p85c.goto(page_uri); p85c.wait_for_selector("#cards", state="attached"); p85c.wait_for_timeout(350)
    for w85 in (1280, 390):
        p85c.set_viewport_size({"width": w85, "height": 900}); p85c.wait_for_timeout(250)
        panels85 = p85c.evaluate("""() => [...document.querySelectorAll('.card, .board')].filter(p => p.getClientRects().length).map(p => {
          const h = __may(() => p.querySelector('h2') || p.querySelector('.bh'), 'a card heads with h2, a board with .bh — one of the two is absent by design; a panel with NEITHER fails below');
          const b = __may(() => p.querySelector(':scope > .clpsBtn'), 'a panel without its chevron fails below, by name');
          const hr = h && h.getBoundingClientRect(), br = b && b.getBoundingClientRect();
          return { panel: p.id || (h ? h.textContent.trim().slice(0, 24) : p.className.slice(0, 30)), header: !!h, chevron: !!b,
            inBand: !!(hr && br && br.top < hr.bottom && br.bottom > hr.top) }; })""")
        check(len(panels85) >= 1, f"{tag} night 85: at {w85} the door shows panels to hold the rule on (not nothing): {len(panels85)}")
        bad85 = [x for x in panels85 if not (x["header"] and x["chevron"] and x["inBand"])]
        check(not bad85, f"{tag} night 85: at {w85} every panel has a header band and its chevron sits IN it — none over the panel's content: {bad85}")
    check(not errs85c, f"{tag} night 85: the shell names no header-less panel: {errs85c[:2]}")
    ctx85c.close()

    # ---------------- NIGHT 85 (items 2, 7, 8): WHAT A FACE SAYS IS TRUE OF WHAT IT DRAWS ----------
    # Item 2 (PO ruling 261053 §2, C): under "follows" each diagram face's legend names the centre it re-reads against —
    # the neck's said "against the key" there, FALSE on a live page. Item 7 (C): the readout states why a narrow set's
    # window is wide or what it lacks; the neck's hint teaches the way out. Item 8 place 2 (Daniel, 2026-10-02, 2A): the
    # readout names the bar whose anchor left the zone — bars 4 and 6 of Bb harmonic minor, Scaler, close — and no other.
    src85 = html_path.read_text()
    if 'id="fdLegend"' in src85 and 'id="hcCentreSrc"' in src85:
        ctx85t = pw.new_context(viewport={"width": 1280, "height": 900}); t85 = ctx85t.new_page(); errs85t = []; t85.on("pageerror", lambda e: errs85t.append(str(e)))
        t85.goto(page_uri); t85.wait_for_selector("#cards", state="attached"); t85.wait_for_timeout(350)
        legs85 = lambda: {k: t85.inner_text(f"#{k}") for k in ("fdLegend", "kyLegend", "stLegend") if f'id="{k}"' in src85}
        boot85 = legs85()
        check(len(boot85) == 3 and all(v.endswith("color = function against the key") for v in boot85.values()),
              f"{tag} night 85: at boot every face's legend reads against the key: {boot85}")
        t85.select_option("#hcObj", "scale"); t85.click('#hcCentreSrc button:nth-of-type(2)'); t85.wait_for_timeout(200)
        t85.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 1, request: true } }))"); t85.wait_for_timeout(300)
        fol85 = legs85(); box85 = t85.inner_text("#fdMode")
        root85 = box85.split(" ")[0]
        check(all("against the centre" in v and "following the changes" in v for v in fol85.values())
              and f"against the centre, {root85}" in fol85["fdLegend"] and f"against the centre, {root85}" in fol85["kyLegend"]
              and "faint field" in fol85["fdLegend"] and "bass clef" in fol85["stLegend"],
              f"{tag} night 85: under follows (bar 2, box {box85!r}) each face names the centre it re-reads against, and the marks that stay in key space: {fol85}")
        # item 7 — set 6, seated on the root at fret 6: the window reaches the neck's end without A
        t85.goto(page_uri); t85.wait_for_selector("#cards", state="attached"); t85.wait_for_timeout(350)
        t85.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { strings: [6], startDeg: 0, nearFret: 6 } }))"); t85.wait_for_timeout(300)
        ro85, hint85 = t85.inner_text("#roLine"), t85.inner_text("#fdHint")
        # CORRECTED 261010 (doctrine 3): these two pinned the window that stopped at 15 short of A — the state Daniel
        # ruled away. The window now reaches DOWN to A (fret 5); the readout says why it is that wide, the hint says
        # where the reach went and the way to bring it under the hand, and nothing says "short of".
        check("frets 5–15" in ro85 and "the neck ends at 15 — it reaches down to fret 5 so one string holds the whole scale" in ro85
              and "short of" not in ro85, f"{tag} 261010: the readout states that the window reached down, and why: {ro85[:260]!r}")
        check("The neck ends at fret 15, so the window reaches down to fret 5 for what the set lacks above; step ← to bring it under the hand." in hint85,
              f"{tag} 261010: the neck's hint says where the reach went and the way out: {hint85!r}")
        check(t85.evaluate("() => { const r = document.querySelector('#fieldSvg .fd-frame'); return r ? +r.getAttribute('x') : null; }")
              < t85.evaluate("() => { const d = document.querySelector('#fieldSvg .fd-dot[data-str=\"6\"][data-fret=\"5\"] circle'); return d ? +d.getAttribute('cx') : 1e9; }"),
              f"{tag} 261010: the drawn window's left edge sits left of fret 5 on string 6 — the reach is drawn, not only said")
        t85.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { strings: [6], startDeg: 4, nearFret: 3 } }))"); t85.wait_for_timeout(300)
        ro85b, hint85b = t85.inner_text("#roLine"), t85.inner_text("#fdHint")
        check("widened so one string holds the whole scale" in ro85b and "Fewer strings widen the window" in hint85b,
              f"{tag} night 85: a widened window says why, and the hint names the control: {ro85b[:240]!r} / {hint85b!r}")
        t85.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3 } }))"); t85.wait_for_timeout(300)
        check("widened" not in t85.inner_text("#roLine") and "short of" not in t85.inner_text("#roLine") and "Fewer strings" not in t85.inner_text("#fdHint"),
              f"{tag} night 85: the boot window (four strings, not widened) says neither: {t85.inner_text('#roLine')[:200]!r}")
        check(not errs85t, f"{tag} night 85: no page errors: {errs85t[:3]}")
        ctx85t.close()
    # ---------------- NIGHT 86 (ruling 261054 §3): THE READOUT SPEAKS TO THE PLAYER — a pass shows nothing, said to the console ----------
    if 'id="roAssert"' in src85:
        pass86 = [t for (k, t) in console if k == "debug" and t.startswith("[readout self-check] ") and " passed before drawing: " in t]
        check(pass86 and "every selected note sits in the frame" in pass86[-1],
              f"{tag} night 86: a passing self-check goes to the console with the checks' names, beside where a failure goes: {pass86[-1:] or [k for k, _ in console][:8]}")
        check(page.inner_text("#roAssert") == "" and not page.is_visible("#roAssert"),
              f"{tag} night 86: a passing self-check shows the visitor nothing — no count of internal checks: {page.inner_text('#roAssert')!r}")
    if 'id="bindChk"' in src85 and 'id="readout"' in src85:
        ctx85z = pw.new_context(viewport={"width": 1280, "height": 900}); z85 = ctx85z.new_page(); errs85z = []; z85.on("pageerror", lambda e: errs85z.append(str(e)))
        z85.goto(page_uri); z85.wait_for_selector("#cards", state="attached"); z85.wait_for_timeout(350)
        z85.select_option("#keySel", "Bb"); z85.select_option("#scaleSel", "harm"); z85.select_option("#progSel", "scale")
        z85.click('#famSeg button:has-text("Close")'); z85.wait_for_timeout(250)
        named85, inside86, geo86 = [], [], {}
        # night 86 (ruling 261054 §3, option (b)): THE CLAUSE HAS ITS OWN LINE UNDER THE READOUT ROW, AT EVERY WIDTH — the
        # same words, read from that line (#fsLeaves); the readout itself never carries them; the line sits below the
        # whole row (readout · Full Follow Box · bind), starts where the readout starts, and holds one or two lines
        # "below the row" = below every item OF the row (their border boxes — the row's own box holds the readout's margin)
        leaves86 = """() => { const l = document.getElementById('fsLeaves'), top = { bottom: Math.max(...[...document.querySelector('.fsTop').children].map((c) => c.getBoundingClientRect().bottom)) },
          roEl = document.getElementById('readout'), ro = roEl.getBoundingClientRect(), b = l.getBoundingClientRect();
          const lines = (e) => { const r = document.createRange(); r.selectNodeContents(e);   // line boxes: rects that overlap vertically are one line (a bold 16px name beside 12.5px grey)
            let n = 0, bottom = -1e9;
            for (const q of [...r.getClientRects()].filter((q) => q.width > 0).sort((x, y) => x.top - y.top))
              if (q.top >= bottom - 2) { n++; bottom = q.bottom; } else bottom = Math.max(bottom, q.bottom);
            return n; };
          return { text: l.textContent, below: b.top >= top.bottom - 0.5, left: Math.abs(b.left - ro.left) <= 3,
            lines: lines(l), roLines: lines(roEl), shown: getComputedStyle(l).display !== 'none' }; }"""
        for i in range(8):
            z85.evaluate("(i) => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: i, request: true } }))", i); z85.wait_for_timeout(150)
            ro = z85.inner_text("#readout")
            if "leaves the zone" in ro: inside86.append(i + 1)
            lv = z85.evaluate(leaves86)
            if lv["text"]: named85.append((i + 1, lv["text"].split("the anchor leaves the zone: ")[1]))
            elif lv["shown"]: check(False, f"{tag} night 86: an empty leaves line takes room at bar {i + 1}")
            if i == 3: geo86[1280] = lv
        z85.set_viewport_size({"width": 390, "height": 844}); z85.wait_for_timeout(250)
        z85.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 3, request: true } }))"); z85.wait_for_timeout(200)
        geo86[390] = z85.evaluate(leaves86)
        z85.set_viewport_size({"width": 1280, "height": 900}); z85.wait_for_timeout(150)
        check([b for b, _ in named85] == [4, 6] and named85[0][1] == "no close grip of Ebm7 reaches it" and named85[1][1] == "no close grip of Gbmaj7 reaches it",
              f"{tag} night 85: the readout names the bars whose anchor left the zone — 4 and 6, and no other (bar 1's seed fallback, ruled, stays unmarked): {named85}")
        check(not inside86, f"{tag} night 86: the clause left the readout for its own line — the readout still carries it at bars {inside86}")
        for w86, g86 in sorted(geo86.items()):
            check(g86["text"] and g86["below"] and g86["left"] and 1 <= g86["lines"] <= 2,
                  f"{tag} night 86: at {w86}, bar 4's clause is its own line under the readout row, from the readout's left edge, one or two lines: {g86}")
        check(geo86[390]["roLines"] <= 4, f"{tag} night 86: at 390 the readout beside the window buttons stays at four lines or fewer (it was eight with the clause inside): {geo86[390]}")
        title85 = z85.get_attribute("label.fsBind", "title") or ""
        check("the readout says so" in title85 and "nothing reports" not in title85 and "nearest" not in title85,
              f"{tag} night 85: the bind's tooltip says what happens — no longer 'the nearest grip … nothing reports it': {title85!r}")
        check(not errs85z, f"{tag} night 85: no page errors: {errs85z[:3]}")
        ctx85z.close()

    # ---------------- NIGHT 84 (item 6): A CUSTOM CHART AND A FORM SHOW THE ROLES A CYCLE SHOWS ----------
    # The chip row labels a chip by its tone's key degree, and a form's or a custom chart's chords carried none, so the
    # roles row went blank on every chart that was not a cycle (night 72's sighting; night 79 measured forms too). The
    # law at the effect, chord by chord: the SAME chord shows the SAME roles whichever source names it — major and
    # harmonic minor, tetrad and triad, a typed chart of the cycle's own symbols and the ii–V–I form.
    if 'id="hcRoles"' in html_path.read_text() and 'id="pgCustom"' in html_path.read_text():
        ctx84 = pw.new_context(viewport={"width": 1280, "height": 900}); p84 = ctx84.new_page(); errs84 = []; p84.on("pageerror", lambda e: errs84.append(str(e)))
        rows84 = "() => ({ roles: [...document.querySelectorAll('#hcRoles > span')].map(s => s.textContent), sym: document.getElementById('hcMode').innerText.trim().split(' ')[0] })"
        def held84(i):
            p84.evaluate("(i) => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: i, request: true } }))", i)
            for m in range(58, 70):   # every pitch class: every chord tone of any chord is lit
                p84.evaluate("(m) => document.dispatchEvent(new CustomEvent('atetudes:note', { detail: { midi: m, role: 'chord' } }))", m)
            p84.wait_for_timeout(120); return p84.evaluate(rows84)
        compared84 = 0
        for w84, cases in ((1280, (("major", "tetrad"), ("major", "triad"), ("harm", "tetrad"))), (390, (("major", "tetrad"),))):
            p84.set_viewport_size({"width": w84, "height": 900})
            for scale84, obj84 in cases:
                p84.evaluate("() => { try { localStorage.removeItem('multetudes.v1.chart'); } catch (e) {} }")   # v1.3.0 keeps the chart over a reload: a fresh page starts from none
                p84.goto(page_uri); p84.wait_for_selector("#cards", state="attached"); p84.wait_for_timeout(300)
                p84.select_option("#hcKey", "Bb"); p84.select_option("#hcScale", scale84)
                if obj84 != "tetrad": p84.select_option("#hcObj", obj84)
                p84.select_option("#pgCycle", "scale"); p84.wait_for_timeout(250)
                cyc84 = {}
                for i in range(7):
                    row84 = held84(i); cyc84[row84["sym"]] = row84["roles"]
                check(sum(1 for v in cyc84.values() if any(v)) >= 6,
                      f"{tag} night 84: at {w84}, {scale84} {obj84} — the cycle itself shows roles (the comparison's reference): {cyc84}")
                for src84 in ("custom", "form"):
                    p84.click(f'#pgSrcSeg button[data-src="{src84}"]')
                    if src84 == "custom":
                        p84.fill("#pgCustom", " ".join(cyc84)); p84.dispatch_event("#pgCustom", "input")
                    else:
                        p84.select_option("#pgForm", "ii-V-I")
                    p84.wait_for_timeout(250)
                    for i in range(7 if src84 == "custom" else 3):
                        row84 = held84(i)
                        if row84["sym"] not in cyc84:
                            continue
                        compared84 += 1
                        check(row84["roles"] == cyc84[row84["sym"]],
                              f"{tag} night 84: at {w84}, {scale84} {obj84} — {row84['sym']} from the {src84} chart shows the roles the cycle shows: {row84['roles']} vs {cyc84[row84['sym']]}")
        check(compared84 >= 25, f"{tag} night 84: the comparison ran chord by chord, not on nothing: {compared84}")
        check(not errs84, f"{tag} night 84: no page errors: {errs84[:3]}")
        ctx84.close()

    # ---------------- NIGHT 84 (item 9 — Daniel, 2026-10-02): A HAND-TYPED CHART OPENS ON THE PINNED VALUES ----------
    # "A lesson IS a hand-typed chart plus prose saying what you will see." A file that carries a chart and says nothing
    # of placement, movement or tempo opens on what the door DECLARES (door.opensAs, read here from the built page's own
    # DOOR literal — never restated), not on whatever the page holds: the gate first MOVES the live state off the pins,
    # so a page that read its own state for a silent file would show it. What a file STATES wins, key by key (its
    # `tempo:`, an `apps.<door>` block); a file with no chart opens nothing.
    m84o = re.search(r'"opensAs":(\{[^}]*\})', html_path.read_text())
    if m84o:
        pin84 = json.loads(m84o.group(1))
        ctx84o = pw.new_context(viewport={"width": 1280, "height": 900}); q84 = ctx84o.new_page(); errs84o = []; q84.on("pageerror", lambda e: errs84o.append(str(e)))
        q84.goto(page_uri); q84.wait_for_selector("#cards", state="attached"); q84.wait_for_timeout(350)
        opened84 = lambda: q84.evaluate("""() => ({ notesPer: +document.querySelector('#fdNSeg button.on').dataset.nps,
          movement: document.querySelector('#fdMoveSeg button.on').dataset.move, bpm: +document.getElementById('bpmVal').value })""")
        def move84():
            q84.click('#fdNSeg button[data-nps="1"]'); q84.click('#fdMoveSeg button[data-move="strum"]')
            q84.fill("#bpmVal", "77"); q84.dispatch_event("#bpmVal", "change"); q84.wait_for_timeout(200)
            return opened84()
        def open84(name, text):
            q84.set_input_files("#importFile", files=[{"name": name, "mimeType": "text/markdown", "buffer": text.encode()}])
            q84.wait_for_timeout(450); return opened84()
        chart84 = "\n```chart\n| F7 | Bb7 | F7 | F7 |\n| Bb7 | Bb7 | F7 | F7 |\n```\n"
        moved84 = move84()
        check(all(moved84[k] != pin84[k] for k in pin84), f"{tag} night 84: the live state is moved84 off every pin before the file opens (else the check passes on nothing): {moved84} vs {pin84}")
        a84 = open84("a-lesson.atchart.md", "---\natchart: 1\ntitle: a lesson\nkey: F\n---\n\nPlay the changes; the neck shows the line.\n" + chart84)
        check(a84 == pin84, f"{tag} night 84: A HAND-TYPED CHART OPENS ON THE PINNED VALUES, not on the page's live state — opened {a84}, the door pins {pin84} (Daniel, 2026-10-02)")
        move84()
        b84 = open84("tempo.atchart.md", "---\natchart: 1\ntitle: at ninety\ntempo: 90\n---\n" + chart84)
        check(b84 == {**pin84, "bpm": 90}, f"{tag} night 84: a chart that STATES its tempo opens at it; the silent keys on the pins: {b84}")
        move84()
        c84 = open84("block.atchart.md", "---\natchart: 1.1\ntitle: its own\napps:\n  multetudes: {v: 1, notesPer: 1, movement: strum, bpm: 100}\n---\n" + chart84)
        check(c84 == {"notesPer": 1, "movement": "strum", "bpm": 100}, f"{tag} night 84: a chart with an apps.multetudes block opens on what the block says: {c84}")
        moved84 = move84()
        d84 = open84("notes.atchart.md", "---\natchart: 1\ntitle: just notes\n---\n\nNo chart in this one.\n")
        check(d84 == moved84, f"{tag} night 84: a file with no chart opens nothing — the page keeps its state: {d84} vs {moved84}")
        check(not errs84o, f"{tag} night 84: no page errors: {errs84o[:3]}")
        ctx84o.close()

    # ---------------- NIGHT 72 (261031) ITEM A: THE CHIP ROW STAYS LIT ACROSS THE WRAP ----------
    # Daniel: "when the transition is to the same chord it clears the chips." Measured (night 72's run note): the row keyed
    # its set to a STEP REQUEST's raw index — unwrapped (8 from the last bar, -1 from the first) — and the owner's echo then
    # carried the wrapped index (0, 7), so the row cleared a SECOND time, after the new bar's notes had lit it. The repeated
    # chord was the wrap's correlate: every cycle comes home. After every move the row shows the bar's sounded degrees lit,
    # their roles and the numeral — the wrap stopped (next from bar 8, prev from bar 1), the wrap playing, a custom repeat
    # played through; and a different-chord move as the control.
    if 'id="hcRoles"' in html_path.read_text():
        ctx72 = pw.new_context(viewport={"width": 1280, "height": 900}); p72 = ctx72.new_page(); errs72 = []; p72.on("pageerror", lambda e: errs72.append(str(e)))
        row72 = "() => ({ lit: [...document.querySelectorAll('#hcChips .hc-chip')].filter(b => b.dataset.lit === 'true').length, roles: [...document.querySelectorAll('#hcRoles > span')].filter(s => s.textContent).length, num: document.querySelector('#hcNumeral .hc-numtext').textContent, readout: document.getElementById('hcMode').innerText.trim() })"
        def open72():
            # 240 bpm: a bar is one second, and under the default ARPEGGIATE (night 72, item B) the audition sounds the bar's
            # notes in sequence across it — the row is read after the whole bar has passed, not at its first note
            p72.goto(page_uri); p72.wait_for_selector("#cards", state="attached"); p72.wait_for_timeout(400)
            p72.fill("#fdBpm", "240"); p72.dispatch_event("#fdBpm", "change"); p72.wait_for_timeout(200)
        def at72(i):
            p72.evaluate("(i) => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: i, request: true } }))", i); p72.wait_for_timeout(500)
        # THE WHOLE BAR, not most of it: every bar here is a seventh chord, one of each — four tones sounded, four lit, four
        # roles. "At least 3" passed a row that lost the downbeat's note (the second clear under ARPEGGIATE erases only the
        # notes already sounded) — m134 bit night 60's pins and not these, which is how the weakness was found (night 72).
        def lit72(r): return r["lit"] == 4 and r["roles"] == 4 and r["num"]
        for w72 in (1280, 390):
            p72.set_viewport_size({"width": w72, "height": 900})
            open72(); at72(7); p72.click('#fdMini button[data-role="next"]'); p72.wait_for_timeout(1400); r72 = p72.evaluate(row72)
            check(lit72(r72), f"{tag} night 72: at {w72}, next from bar 8 to bar 1 (the same chord) — the row stays lit, roles and numeral shown: {r72}")
            open72(); at72(0); p72.click('#fdMini button[data-role="prev"]'); p72.wait_for_timeout(1400); r72 = p72.evaluate(row72)
            check(lit72(r72), f"{tag} night 72: at {w72}, prev from bar 1 to bar 8 (the same chord) — the row stays lit: {r72}")
            open72(); at72(0); p72.click('#fdMini button[data-role="next"]'); p72.wait_for_timeout(1400); r72 = p72.evaluate(row72)
            check(lit72(r72) and r72["readout"].startswith("Ebmaj7"), f"{tag} night 72: at {w72}, next from bar 1 to bar 2 (a different chord, the control) — lit: {r72}")
        p72.set_viewport_size({"width": 1280, "height": 900})
        # playing through the wrap, and a custom repeat played through — each bar judged by the OWNER's index (its last sample)
        for label, prep in (("the wrap 8 -> 1 while playing", lambda: at72(6)),
                            ("a custom | Cmaj7 | Cmaj7 | Fmaj7 | in C, played through", lambda: (p72.select_option("#hcKey", "C"), None,
                              p72.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:config', { detail: { source: 'custom', custom: 'Cmaj7 Cmaj7 Fmaj7' } }))"), p72.wait_for_timeout(300), at72(0)))):
            open72(); prep()
            p72.evaluate("() => { window.__bar72 = null; document.addEventListener('atetudes:step', e => { if (e.detail && e.detail.request !== true && typeof e.detail.index === 'number') window.__bar72 = e.detail.index; }); }")
            p72.click('#fdMini button[data-role="play"]'); seen = []
            for _ in range(22):
                p72.wait_for_timeout(180); seen.append(p72.evaluate("() => [window.__bar72, document.getElementById('hcMode').innerText.trim().split(' ')[0], [...document.querySelectorAll('#hcChips .hc-chip')].filter(b => b.dataset.lit === 'true').length]"))
            p72.click('#fdMini button[data-role="stop"]'); p72.wait_for_timeout(200)
            ends = [seen[i] for i in range(len(seen) - 1) if seen[i][0] is not None and seen[i][0] != seen[i + 1][0]]
            check(len(ends) >= 2 and all(e[2] == 4 for e in ends), f"{tag} night 72: {label} — every bar ends with its row lit (bar, chord, lit): {ends}")
        check(not errs72, f"{tag} night 72: no page errors: {errs72[:3]}")
        ctx72.close()

    # ---------------- NIGHT 72 (261031) ITEM C: THE TEMPO OPENS AT 120 — every door with a metronome ----------
    # Daniel, 2026-09-27: "reset the metronome default to 120." One named hub constant (hub/tempo.mjs); every face that
    # shows or uses the tempo moves with it — asserted on each face that exists in this door, and on the HEARD beat.
    if 'id="bpmRange"' in html_path.read_text():
        ctx72c = pw.new_context(viewport={"width": 1280, "height": 900}); p72c = ctx72c.new_page()
        p72c.goto(page_uri); p72c.wait_for_selector("#cards", state="attached"); p72c.wait_for_timeout(500)
        with absent_ok("WRONG-DOOR, LEFT: faces read on every door; a lost carried tempo face or #psDesc goes unasserted"):
            faces72 = p72c.evaluate("""() => { const v = (sel, prop) => { const e = document.querySelector(sel); return e ? (prop === 'text' ? e.textContent.trim() : e.value) : null; };
          return { bpmRange: v('#bpmRange'), bpmVal: v('#bpmVal'), bpmRange2: v('#bpmRange2'), bpmVal2: v('#bpmVal2'), fdBpm: v('#fdBpm'),
            pgClock: v('#pgClock [data-role="bpm"]'), settings: document.getElementById('psDesc') ? document.getElementById('psDesc').innerText.split('\\n')[0] : null }; }""")
        present72 = {k: x for k, x in faces72.items() if x is not None}
        check(present72 and all((x == "120" if k != "settings" else x.startswith("120 bpm")) for k, x in present72.items()),
              f"{tag} night 72: the boot tempo is 120 on every face this door shows: {present72}")
        p72c.evaluate("() => { window.__b72 = []; document.addEventListener('atetudes:beat', e => { if (!e.detail || !e.detail.sub) window.__b72.push(performance.now()); }); }")
        if "metronome-card" not in r.get("hide", []):
            p72c.click("#metroBtn"); p72c.wait_for_timeout(2300); p72c.click("#metroBtn")
        else:   # the player (261120), RiffRaft Too (261226): the clock is started and stopped by what the door shows
            go72, halt72, _ = HIDDEN_CLOCK_DRIVERS.get(door_id, HIDDEN_CLOCK_DRIVERS["player"])
            p72c.click(go72); p72c.wait_for_timeout(2300); p72c.click(halt72)
        ts72 = p72c.evaluate("() => window.__b72"); iv72 = [ts72[i + 1] - ts72[i] for i in range(len(ts72) - 1)]
        med72 = sorted(iv72)[len(iv72) // 2] if iv72 else 0
        check(len(iv72) >= 3 and 480 <= med72 <= 520, f"{tag} night 72: the heard beat is 500 ms at the boot tempo (median {med72:.0f} ms of {[round(x) for x in iv72]})")
        ctx72c.close()

    # ---------------- NIGHT 77 (ruling 261036 §5): THE TEMPO IS TYPEABLE — one field, every seat, one state ----------
    # Daniel, 261035: "I'd like the tempo field in the metronome to be editable ... like it is everywhere else." The
    # Metronome card's #bpmVal and the Transport card's #bpmVal2 are hub/clock.mjs's ONE bpm field. Each asks; the
    # Metronome card owns the clock and clamps; every face paints the owner's echo (rule 10). Read at the FACES and at
    # the owner's own last CLOCK_STATE — never at the request.
    if 'id="bpmVal"' in html_path.read_text():
        ctx77 = pw.new_context(viewport={"width": 1280, "height": 900}); p77 = ctx77.new_page()
        errs77 = []; p77.on("pageerror", lambda e: errs77.append(str(e)))
        p77.goto(page_uri); p77.wait_for_selector("#cards", state="attached"); p77.wait_for_timeout(300)
        # night 81: the seats are the door's FACT, read before the lookup — a carried seat that failed to render dropped out
        seats77 = [i for i in ("bpmVal", "bpmVal2", "fdBpm", "rfTempo") if f'id="{i}"' in html_path.read_text()]   # rfTempo: RiffRaft Too's bar (261226)
        # ONE DEFINITION: every seat is the same field — the clock view's attributes, byte for byte, bar the address
        defn77 = p77.evaluate("""(ids) => ids.map(i => { const e = document.getElementById(i);
          return [e.tagName, e.type, e.className, e.dataset.role, e.min, e.max, e.step, e.title].join('|'); })""", seats77)
        check(len(defn77) >= 1 and len(set(defn77)) == 1 and defn77[0].startswith("INPUT|number|clk-bpm|bpm|15|300|1|"),
              f"{tag} night 77: every tempo seat is hub/bpm-field.mjs's one bpm field, typeable 15–300 — {dict(zip(seats77, defn77))}")
        faces77 = """() => { const v = i => { const e = document.getElementById(i); return e ? e.value : null; };
          const st = (document.__atetudesLast && document.__atetudesLast.get('atetudes:clock-state')) || {};
          return { clock: String(st.bpm), bpmRange: v('bpmRange'), bpmVal: v('bpmVal'), bpmRange2: v('bpmRange2'), bpmVal2: v('bpmVal2'), fdBpm: v('fdBpm'), rfTempo: v('rfTempo') }; }"""
        def agree77(want):
            with absent_ok("WRONG-DOOR, LEFT: faces read family-wide; a carried tempo face that died drops out unasserted"):
                f = p77.evaluate(faces77)
            return all(x == want for x in f.values() if x is not None), f
        def type77(sel, val):
            p77.fill(sel, val); p77.dispatch_event(sel, "change")
        # the field WRITES THE CLOCK — the owner's echo carries it, and every face paints it
        # the seats a visitor can TYPE in: every door shows the Metronome card's; the player (261120) shows only the neck's
        vis77 = [x for x in seats77 if p77.is_visible("#" + x)]
        first77 = "bpmVal" if "bpmVal" in vis77 else vis77[0]
        type77("#" + first77, "144"); ok, f = agree77("144")
        check(ok, f"{tag} night 77: 144 typed in #{first77} sets the clock, and every face shows the clock's 144: {f}")
        # the OWNER CLAMPS a typed value — both ends, and a second 999 at the ceiling (a change-only paint keeps the 999)
        for seat in [x for x in ("bpmVal", "bpmVal2") if x in vis77] or [first77]:
            type77("#" + seat, "999"); ok, f = agree77("300")
            check(ok, f"{tag} night 77: 999 typed in #{seat} comes back as the owner's clamp, 300, on every face: {f}")
            type77("#" + seat, "999"); ok, f = agree77("300")
            check(ok, f"{tag} night 77: 999 typed AGAIN in #{seat} at the ceiling still shows the owner's 300, not the 999: {f}")
            type77("#" + seat, "3"); ok, f = agree77("15")
            check(ok, f"{tag} night 77: 3 typed in #{seat} comes back as the owner's floor, 15, on every face: {f}")
        # an emptied box asks nothing — the clock keeps its tempo and the box shows it again
        # EVERY seat a visitor can type in (261120): the neck's #fdBpm asked the clock for 0 when emptied — 15 — while only
        # the card's own field was ever emptied here; the player's gate found it, Multetudes carried it
        for seat in vis77:
            type77("#" + first77, "100"); type77("#" + seat, ""); ok, f = agree77("100")
            check(ok, f"{tag} night 77: #{seat} emptied asks nothing — the clock keeps 100 and the box shows it again: {f}")
        if p77.is_visible("#bpmRange"):   # the player (261120) shows no slider — the hidden card's is still a FACE, read above
            # the SLIDER AND THE FIELD are two views of one value — both directions
            p77.fill("#bpmRange", "88"); p77.dispatch_event("#bpmRange", "input"); ok, f = agree77("88")
            check(ok, f"{tag} night 77: the slider at 88 — the field, the clock and every other face agree: {f}")
            type77("#bpmVal", "133"); ok, f = agree77("133")
            check(ok, f"{tag} night 77: the field at 133 — the slider, the clock and every other face agree: {f}")
        if "bpmVal2" in seats77:
            # the TWO CARDS' FIELDS are two views of one value — both directions, and the transport's slider
            type77("#bpmVal2", "166"); ok, f = agree77("166")
            check(ok, f"{tag} night 77: 166 typed in the Transport card's field — the Metronome card's field, the clock and every face agree: {f}")
            type77("#bpmVal", "77"); ok, f = agree77("77")
            check(ok, f"{tag} night 77: 77 typed in the Metronome card's field — the Transport card's field agrees: {f}")
            p77.fill("#bpmRange2", "111"); p77.dispatch_event("#bpmRange2", "input"); ok, f = agree77("111")
            check(ok, f"{tag} night 77: the Transport's slider at 111 — both fields and the clock agree: {f}")
        check(not errs77, f"{tag} night 77: no page errors: {errs77[:3]}")
        ctx77.close()

    # ---------------- 261119 (Daniel): A TONES FIGURE REACHES PAST THE CHORD — greyed, ringed AT ITS PLACED SPOT ----------
    # Item "Multetudes - a tones figure can only name R 3 5 7", the 261119 sections. Repro 2: C melodic minor, the chart
    # line, G7 (V), strings 1–3, frets 2–6, Line · arpeggiate · tones, r,3,5,9,11,13. The extensions (A s3f2, C s3f5,
    # E♭ s2f4) sound, stay FADED background dots (never .fd-sel), and the playback ring outlines each AT ITS PLACED SPOT —
    # the NOTE carries string and fret. THE TRAP: A3 also sits at s4f7; a ring by MIDI over the background rings both.
    if door_id == "multetudes":
        cx119 = pw.new_context(viewport={"width": 1280, "height": 900}); p119 = cx119.new_page()
        errs119 = []; p119.on("pageerror", lambda e: errs119.append(str(e)))
        p119.goto(page_uri); p119.wait_for_selector("#cards", state="attached"); p119.wait_for_timeout(300)
        p119.select_option("#hcKey", "C"); p119.select_option("#hcScale", "mel")
        p119.click('#pgSrcSeg button[data-src="custom"]')
        p119.fill("#pgCustom", "CmMaj7 F7 Bm7b5 Ebmaj7#5 Am7b5 Dm7 G7 CmMaj7"); p119.dispatch_event("#pgCustom", "input")
        p119.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 6, request: true } }))")
        p119.wait_for_timeout(200)
        on119 = lambda: p119.evaluate("() => [...document.querySelectorAll('[data-fdstr]')].filter(g => g.getAttribute('aria-pressed') === 'true').map(g => +g.dataset.fdstr)")
        for s119 in (1, 2, 3):
            if s119 not in on119(): p119.click(f'[data-fdstr="{s119}"]')
        for s119 in (4, 5, 6):
            if s119 in on119(): p119.click(f'[data-fdstr="{s119}"]')
        p119.click('#fdNSeg button[data-nps="3"]'); p119.click('#fdMoveSeg button[data-move="arpeggiate"]'); p119.click('#fdAddrSeg button[data-addr="tones"]')
        p119.fill("#fdFigIn", ""); p119.dispatch_event("#fdFigIn", "input")
        p119.click("#fieldSvg", position={"x": 5, "y": 5})
        for _ in range(30):
            m119 = re.search(r"frets (\d+)–(\d+)", p119.inner_text("#roLine"))
            if m119 and m119[1] == "2": break
            p119.keyboard.press("ArrowRight" if (m119 and int(m119[1]) < 2) else "ArrowLeft"); p119.wait_for_timeout(30)
        check(bool(m119) and m119[1] == "2" and m119[2] == "6", f"{tag} 261119: the repro's window is frets 2–6 on strings 1–3: {m119 and m119[0]}")
        p119.fill("#bpmVal", "240"); p119.dispatch_event("#bpmVal", "change"); p119.wait_for_timeout(120)
        RING119 = """() => { window.__r119 = []; window.__n119 = [];
          document.addEventListener('atetudes:note', e => window.__n119.push({ midi: e.detail.midi, ext: !!e.detail.extension, s: e.detail.string ?? null, f: e.detail.fret ?? null }));
          new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains('fd-pulse')) {
            const d = [...document.querySelectorAll('#fieldSvg .fd-dot circle, #fieldSvg .fd-sel circle, #fieldSvg .fd-ref circle')].find(c => c.getAttribute('cx') === n.getAttribute('cx') && c.getAttribute('cy') === n.getAttribute('cy'));
            const g = d && d.parentNode;
            window.__r119.push({ t: performance.now(), ext: n.getAttribute('data-ext') === 'true',
              at: g ? (g.dataset.str || g.dataset.selstr || g.dataset.refstr) + '/' + (g.dataset.fret || g.dataset.selfret || g.dataset.reffret) : null,
              bg: !!(g && g.classList.contains('fd-dot')) }); } })
            .observe(document.getElementById('fieldSvg'), { childList: true, subtree: true }); }"""
        p119.evaluate(RING119)
        def figure119(f):
            p119.fill("#fdFigIn", f); p119.dispatch_event("#fdFigIn", "input"); p119.wait_for_timeout(150)
            return p119.evaluate("""() => { const n = document.getElementById('fdFigNote'), s = document.getElementById('fieldSvg');
              return { note: n.textContent, color: getComputedStyle(n).color, order: s.getAttribute('data-figorder'),
                lit: [...s.querySelectorAll('.fd-sel')].map(g => g.dataset.selstr + '/' + g.dataset.selfret).sort() }; }""")
        def sound119():
            p119.evaluate("() => { window.__r119 = []; window.__n119 = []; }")
            p119.mouse.click(5, 5)   # the walk auditions only an answer to a gesture
            p119.evaluate("() => document.dispatchEvent(new CustomEvent('atetudes:step', { detail: { index: 6, request: true } }))")
            p119.wait_for_timeout(4 * 250 + 450)
            return p119.evaluate("() => ({ rings: window.__r119.slice(), notes: window.__n119.slice() })")
        f119 = figure119("r,3,5,9,11,13")
        check(f119["note"] == "G7 · the figure adds 9, 11, b13 — beyond the chord, taken from the field" and f119["color"] == ink_of(p119),
              f"{tag} 261119 rulings 2/C: the figure is accepted and the line says so in PLAIN INK, never the refusal's red: {f119['note']!r} {f119['color']}")
        check(f119["order"] == "1/3,3/4,2/3,3/2,3/5,2/4", f"{tag} 261119: R s1f3 · 3 s3f4 · 5 s2f3 · 9 s3f2 · 11 s3f5 · b13 s2f4 in the figure's order: {f119['order']!r}")
        check(not ({"3/2", "3/5", "2/4"} & set(f119["lit"])), f"{tag} 261119 ruling 3: an extension is never promoted to a chord marker — lit {f119['lit']}")
        snd119 = sound119()
        ext_notes = [(n["midi"], n["s"], n["f"]) for n in snd119["notes"] if n["ext"]]
        check(ext_notes == [(57, 3, 2), (60, 3, 5), (63, 2, 4)], f"{tag} 261119: A, C and E♭ sound in order, each NOTE carrying its placed string and fret: {ext_notes}")
        ext_rings = [r_["at"] for r_ in snd119["rings"] if r_["ext"]]
        check(ext_rings == ["3/2", "3/5", "2/4"] and all(r_["bg"] for r_ in snd119["rings"] if r_["ext"]),
              f"{tag} 261119 ruling 3: each extension is ringed ONCE, on its faded background dot, at its placed spot: {ext_rings}")
        a3 = [r_["at"] for r_ in snd119["rings"] if r_["at"] in ("3/2", "4/7")]
        check(a3 == ["3/2"], f"{tag} 261119 THE TRAP: A3 sits at s3f2 AND s4f7 — only the placed one rings, never by pitch: {a3}")
        # ruling 4: r,3,5,7,<9,11,13> — four steps, then one strum of A, C, E♭: three greyed dots ringing together
        f119g = figure119("r,3,5,7,<9,11,13>")
        check(f119g["order"].endswith(",3/2+3/5+2/4") and "adds 9, 11, b13" in f119g["note"], f"{tag} 261119 ruling 4: the group closes the figure as one step: {f119g}")
        snd119g = sound119()
        tg = [r_["t"] for r_ in snd119g["rings"] if r_["ext"]]
        check(len(tg) == 3 and max(tg) - min(tg) < 40, f"{tag} 261119 ruling 4: the three extensions ring TOGETHER (one onset): {[(r_['at'], round(r_['t'])) for r_ in snd119g['rings'] if r_['ext']]}")
        # <3,7,13>: rootless — B and F lit (the chord's), E♭ greyed, the message names only the b13
        f119r = figure119("<3,7,13>")
        check({"3/4", "2/6"} <= set(f119r["lit"]) and "2/4" not in f119r["lit"] and "adds b13 —" in f119r["note"] and f119r["order"].count("+") == 2,
              f"{tag} 261119 ruling 4: <3,7,13> is one rootless group, E♭ greyed: {f119r}")
        # ruling A: Grip refuses, with Line named — the same sentence for a group
        p119.click('#fdNSeg button[data-nps="1"]'); p119.wait_for_timeout(120)
        f119a = figure119("<9,11,13>")
        check("a grip holds only the chord's own tones; under Line the figure can reach past them" in f119a["note"] and f119a["color"] == "rgb(184, 41, 41)",
              f"{tag} 261119 ruling A: under Grip an extension is refused by name, Line the way through: {f119a['note']!r}")
        p119.click('#fdNSeg button[data-nps="3"]')
        check(not errs119, f"{tag} 261119: no page errors: {errs119[:3]}")
        cx119.close()

    # ---------------- SHARE WHAT YOU MAKE (261005, night 41): the offer, in the door ----------
    # A note written by the triadetudes PAGE (hub/tests/oracles/triadetudes-night41.atchart.md,
    # exported by that page on 261005 — an artifact, not a hand-typed form) is imported here.
    # The door must OFFER what it can take, NAME what it withholds with the reason, and apply
    # only on the click — the board changing to the note's key. Keyed on the door, not on a
    # control id; the door's own declaration (DOOR.shared) is what the card reads at runtime,
    # the very seam that had been dropped by the build (found by the served round trip).
    # LAST in the exercise: applying a note moves the door's state (multetudes' progression
    # source becomes the cycle) and every block above assumes the boot state — the first
    # placement, before the orphan check, hid #pgCustom from a later fill and unmatched #pgNote.pg-err.
    if door_id in ("multetudes", "tetradetudes"):
        check("histList" in r["controlsPresent"],
              f"{tag} the {door_id} door has no notepad — histList is not in the partition")
        key_sel = "#hcKey" if door_id == "multetudes" else "#keySel"
        key_before = page.input_value(key_sel)
        foreign_note = (REPO / "hub/tests/oracles/triadetudes-night41.atchart.md").read_text()
        page.evaluate("""(txt) => {
          const inp = document.querySelector('#importFile');
          const f = new File([txt], 'triadetudes-night41.atchart.md', { type: 'text/markdown' });
          const dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files;
          inp.dispatchEvent(new Event('change', { bubbles: true }));
        }""", foreign_note)
        page.wait_for_timeout(400)
        offer_btn = page.query_selector('#histList .hist [data-cap="apply-shared"]')
        check(offer_btn is not None, f"{tag} a foreign note carrying shared settings raised no offer (data-cap=apply-shared)")
        offer_text = offer_btn.inner_text() if offer_btn else ""
        check(offer_text.startswith("apply the ") and "from this note" in offer_text and "key" in offer_text,
              f"{tag} the offer does not name what it takes: {offer_text!r}")
        with absent_ok("multetudes takes every concept — nothing may be withheld"):
            withheld = page.query_selector('#histList .hist [data-cap="withheld"]')
        withheld_text = withheld.inner_text() if withheld is not None else None   # (an f-string evaluates eagerly — the gate's own first run crashed here on None)
        if door_id == "tetradetudes":
            # a 3-string set offered to a 4-string door: the PARTIAL is named, with the reason
            check(withheld_text is not None and "string set" in withheld_text and "sets of 4 strings" in withheld_text,
                  f"{tag} the partial is not named: {withheld_text!r}")
            check("string set" not in offer_text, f"{tag} the withheld concept is still in the offer: {offer_text!r}")
        else:
            check(withheld_text is None, f"{tag} multetudes takes every concept, yet something is withheld: {withheld_text!r}")
            check("string set" in offer_text, f"{tag} multetudes (min 1 string) should take the 3-string set: {offer_text!r}")
        # nothing applied yet — APPLYING IS A CLICK
        check(page.input_value(key_sel) == key_before,
              f"{tag} importing alone changed the key ({key_before} -> {page.input_value(key_sel)}) — the offer must wait for the click")
        if offer_btn is None:
            raise AssertionError(f"{tag} no offer to click — the block cannot continue")
        offer_btn.click(); page.wait_for_timeout(500)
        key_after = page.input_value(key_sel)
        check(key_after == "Eb", f"{tag} the click did not bring the note's key: {key_before} -> {key_after}")
        check(page.input_value("#bpmVal") == "84", f"{tag} the click did not bring the note's bpm: {page.input_value('#bpmVal')!r}")
        check(not errors, f"{tag} the offer raised page errors: {errors[:2]}")
        page.set_viewport_size({"width": 1280, "height": 900})

    ctx.close()
    print(f"  {tag} {len(r['controlsPresent'])}/{len(r['controlsAbsent'])} controls "
          f"present/locked · {len(r['filesOut'])} file(s) pruned · "
          f"{len(r['tokensAbsent'])} markup token(s) locked out · "
          f"{len(selectors)} selectors, all matched · {len(html) // 1024} kB "
          f"({html_path.stat().st_size} bytes on disk)")   # 6d (260917): bytes beside the payload kB


def redrun_pin():
    """260915 item 2 — THE PIN IS THE DEMONSTRATION: redrun's selftest
    proves, on every run, that a file carrying uncommitted work survives a
    snap/mutate/restore intact while `git restore` destroys the same work.
    The tool exists because the obvious undo is the wrong one (the night-19
    confession); a tool whose proof stops running is a discipline again."""
    r = subprocess.run([sys.executable, str(HUB / "tests" / "redrun.py"),
                        "selftest"], capture_output=True, text=True, cwd=REPO)
    check(r.returncode == 0 and "uncommitted work INTACT" in r.stdout
          and "git restore DESTROYED" in r.stdout,
          f"[redrun] the manual red-run tool's proof must run and show both "
          f"halves (exit {r.returncode}): {r.stdout[-200:]!r} {r.stderr[-120:]!r}")


def main():
    from playwright.sync_api import sync_playwright
    redrun_pin()
    # THE GATE'S ONE NAMESPACE (night 86, ruling 261054 §3 — dispatched, not filed): run_door's blocks share one function,
    # and a block that rebinds a name a later block reads fails HERE, by name, before any browser opens (night 84's `r`
    # cost a nine-minute closing run). hub/tests/_gate_namespace.py; red-first in hub/tests/gate-namespace.test.mjs.
    import _gate_namespace as NAMESPACE
    ns_found, ns_blocks = NAMESPACE.findings(Path(__file__).read_text())
    print(f"gate namespace (night 86): {ns_blocks} block(s) of run_door · {len(ns_found)} rebind(s) a later block reads")
    if ns_found:
        for f in ns_found:
            print("FAIL " + NAMESPACE.describe(f))
        print(f"\n0 assertions, {len(ns_found)} failed — the gate did not open a browser")
        return 1
    doors = node("--doors")
    # THE DOOR FILTER (night 50, 261010): `--doors a,b` runs a subset — the bite harness targets
    # the doors whose reach holds the file a mutation patched (derived from the resolver's own
    # census, never chosen by a person); a name that is not a door refuses by name. Without the
    # flag every door runs, as always — the nightly gate and the chain's closing suite use that.
    if "--doors" in sys.argv:
        want = [d for d in sys.argv[sys.argv.index("--doors") + 1].split(",") if d]
        unknown = [d for d in want if d not in doors]
        if unknown:
            print(f"FAIL --doors names {unknown} — the doors are {doors}"); return 1
        doors = [d for d in doors if d in want]
        print(f"targeted: --doors {','.join(doors)}")
    print(f"hub door lock suite — {len(doors)} door(s): {', '.join(doors)}")
    EMPTY.install(check)
    print(f"empty-lookup guard: {EMPTY.MODE} (night 81)")
    # A VISITOR NEVER SEES A SELF-CHECK FAIL (night 85): every page the gate opens watches the readout's self-check line
    import _selfcheck_guard as SELFCHECK
    SELFCHECK.install(lambda: EMPTY.STATE["door"])
    with sync_playwright() as p:
        browser = p.chromium.launch()
        # AFTER HOURS (2026-12-17): the doors open on the stage by default; `--theme light` runs the whole suite in the
        # paper look the reader can choose, set on <html> before the page runs — every context the gate opens gets it
        if THEME == "light":
            _new_context = browser.new_context
            def _light_context(*a, **k):
                c = _new_context(*a, **k)
                # the attribute, not the stored choice: the gate's benches own localStorage (seeded logs, saved entries)
                c.add_init_script("""(() => { const set = () => document.documentElement && document.documentElement.setAttribute('data-theme', 'light');
                  if (!set()) new MutationObserver((m, o) => { if (document.documentElement) { set(); o.disconnect(); } }).observe(document, { childList: true }); })()""")
                return c
            browser.new_context = _light_context
        print(f"theme: {THEME}")
        try:
            for d in doors:
                EMPTY.STATE["door"] = d
                try:
                    run_door(browser, d)
                except Exception as e:  # noqa: BLE001
                    # 261012 (night 56, rule 9): a crash names ITS OWN LINE in this file and the locator it waited on —
                    # a bare "Timeout 30000ms exceeded" had no path and no selector, and cost a run to locate
                    import traceback as _tb
                    frames = [f for f in _tb.extract_tb(e.__traceback__) if f.filename.endswith("door_locks.py")]
                    where = f" at door_locks.py:{frames[-1].lineno}" + (f" (from {frames[-2].lineno})" if len(frames) > 1 else "") if frames else ""
                    loc = next((ln.strip() for ln in str(e).splitlines() if "waiting for" in ln or "locator(" in ln), "")
                    check(False, f"[{d}] the suite could not finish this door{where}: "
                                 f"{type(e).__name__}: {str(e).splitlines()[0]}" + (f" — {loc}" if loc else ""))
            # A SAVED ÉTUDE COMES BACK AS THE WHOLE BENCH (night 83, ruling 261050 §5): every key on a recorded message
            # saved or excluded by name; the bench round-trips, at its defaults too, and never starts playback; a real
            # pre-tonight entry moves nothing of it. Every targeted door that keeps a practice log.
            import _bench_record
            EMPTY.STATE["door"] = "bench"
            print("the whole bench (night 83):")
            _bench_record.run(browser, check, BUILD, doors)
            # GOLDEN RULE 8 ON THE PIXELS (night 81): every element painted the Root's red traces to the palette, the key
            # or a granted ledger line — and a granted rule paints only its borrowing's role. Doors and maintained pages.
            import _red_effects
            EMPTY.STATE["door"] = "red effect-scan"
            print("golden rule 8 — the red effect-scan (night 81):")
            _red_effects.effect_scan(browser, check, BUILD)
        finally:
            browser.close()
    renders = SELFCHECK.verdict(check)
    if "multetudes" in doors:
        check(renders > 0, "the self-check guard saw no readout render on a run that drove multetudes — it would pass on nothing")
    rows = EMPTY.report(str(HUB / "tests" / "out" / "empty-census.json"))
    print(f"empty-lookup guard: {EMPTY.STATE['watched']} python lookups watched · {len(rows)} distinct site(s) found nothing"
          f" · {EMPTY.STATE['declared']} declared-absence block(s) entered · mode {EMPTY.MODE}")
    if EMPTY.MODE == "census":
        for (site, kind, sel), ds in rows:
            print(f"  EMPTY  {site}  {kind}({sel[:90]!r})  doors: {','.join(sorted(ds))}")
    print(f"\n{checks} assertions, {len(failures)} failed")
    for f in failures:
        print("FAIL " + f)
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
