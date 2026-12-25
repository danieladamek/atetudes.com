#!/usr/bin/env python3
"""bite.py — proves the stage-2 assertions FAIL when they should.

Same discipline as the stage-1 harness: a green suite is evidence of nothing
until it has been seen to go red for the reason it claims to guard. Each
mutation is applied, the doors are rebuilt, the suite is run, the failure is
matched against the message it must produce, and everything is reverted.

The mutations that matter here are the CSS/markup ones — stage 1 already
proved the script half.

usage:  python3 hub/tests/bite.py
"""
import argparse
import datetime
import signal
import subprocess
import json
import sys
from pathlib import Path

HUB = Path(__file__).resolve().parent.parent
REPO = HUB.parent
results = []

# ---- THE HARNESS SURVIVES A CLOSED LID (260913, item 0) ----
# A killed run must leave (a) a line-buffered log holding everything up to
# the kill and (b) CLEAN SOURCES. try/finally covers exceptions and Ctrl-C;
# it does not cover a closing terminal — SIGHUP/SIGTERM land here instead.
LOG = {"fh": None, "path": None}
LIVE = {"path": None, "original": None, "mutation": None,   # the one patched file
        "touched": set(),      # every path this mutation patched — the census reads it to target the doors (night 50)
        "scratch": []}         # files a mutation CREATED in the tree — unlinked by the signal handler too (night 50)


def log_line(text):
    print(text)
    if LOG["fh"]:
        LOG["fh"].write(text + "\n")
        LOG["fh"].flush()


def open_log(path):
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    LOG["fh"] = open(p, "a", buffering=1)
    LOG["path"] = p
    return p


class PatchedPath:
    """pathlib.Path proxy: write_text also tracks the LIVE mutation, so a
    signal handler can restore the file a dying process would abandon. The
    36 mutation bodies stay byte-identical — they call p.write_text as
    they always did."""
    def __init__(self, p, original):
        self._p = p
        self._original = original

    def write_text(self, text):
        r = self._p.write_text(text)
        if text == self._original:
            LIVE["path"] = None; LIVE["original"] = None
        else:
            LIVE["path"] = self._p; LIVE["original"] = self._original
        LIVE["touched"].add(str(self._p.relative_to(REPO)))
        return r

    def __getattr__(self, name):
        return getattr(self._p, name)

    def __truediv__(self, other):
        return self._p / other

    def __str__(self):
        return str(self._p)


def _die_clean(signum, frame):
    name = {signal.SIGTERM: "SIGTERM", signal.SIGHUP: "SIGHUP",
            signal.SIGINT: "SIGINT"}.get(signum, str(signum))
    if LIVE["path"] is not None:
        LIVE["path"].write_text(LIVE["original"])
        log_line(f"KILLED ({name}) during {LIVE['mutation'] or '?'} — "
                 f"RESTORED {LIVE['path']}")
    else:
        log_line(f"KILLED ({name}) between mutations — sources were clean")
    for sp in LIVE["scratch"]:   # a file the harness CREATED in the source tree leaves with it (night 50: the tuner-card leak)
        try: Path(sp).unlink(); log_line(f"KILLED ({name}) — REMOVED the scratch module {sp}")
        except FileNotFoundError: pass
    log_line(f"log: {LOG['path']}")
    sys.exit(128 + (signum if isinstance(signum, int) else 15))


for _sig in (signal.SIGTERM, signal.SIGHUP, signal.SIGINT):
    signal.signal(_sig, _die_clean)


def sh(*args):
    return subprocess.run(args, capture_output=True, text=True, cwd=REPO)


def build():
    """A mutation that breaks the BUILD must not be mistaken for one the suite
    caught, and must never leave the suite running against stale artifacts —
    which is what happened the first time mutation 4 was written."""
    r = sh("node", "hub/tools/build.mjs")
    if r.returncode != 0:
        raise broken_from(r)
    return r



# ---------------- THE MUTATION RECORD (night 75; simplified 2026-09-30, Daniel's ruling) ----------------
# Each mutation's last verdict, tracked in git. `--new` reads it to choose what to run: every mutation absent from it or
# whose last verdict is not BITES. A full run (optional — an audit nobody is required to run) rewrites it whole; a green
# `--new` run MERGES the verdicts that bit, so the record keeps up without full runs. The overnight chain, its schedule
# (the scheduler) and its trigger hashes were retired by the same ruling: a 9.5-hour audit was blocking every
# small change; the gates plus each change's own mutations are the proof that matters.
CHAIN_RECORD = REPO / "hub" / "tests" / "chain-record.json"


def load_chain_record():
    try:
        return json.loads(CHAIN_RECORD.read_text())
    except (OSError, ValueError):
        return None


def write_chain_record(verdicts, green, kind, existing_names):
    """kind "full": the record is these verdicts. kind "new": these verdicts are merged over the record's — only those
    that BITE (a NO BITE stays unrecorded, so the next --new retries it). Either way, verdicts of mutations that no
    longer exist in the harness are dropped (computed from the harness, never by hand)."""
    head = sh("git", "rev-parse", "HEAD").stdout.strip()
    dirty = bool(sh("git", "status", "--porcelain").stdout.strip())
    if kind == "full":
        merged = dict(verdicts)
    else:
        merged = dict((load_chain_record() or {}).get("verdicts", {}))
        merged.update({k: v for k, v in verdicts.items() if v == "BITES"})
    merged = {k: v for k, v in merged.items() if k in existing_names}
    CHAIN_RECORD.write_text(json.dumps({
        "updated_at": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "last_run": kind, "commit": head, "tree_dirty_at_run": dirty, "suite_green_after": green,
        "total": len(merged), "bites": sum(v == "BITES" for v in merged.values()),
        "verdicts": dict(sorted(merged.items())),
    }, indent=1, ensure_ascii=False) + "\n")

class BuildBroken(Exception):
    """a broken build, carrying its WHOLE error output as .full (night 71, ruling 261029b). The message stays one line
    for the log; a mutation that must read WHY the build broke reads .full. Until night 71 the harness kept only the
    LAST line — Node's version banner — so every load-time refusal read as a bare "Node.js v20…": a pin whose effect is
    a module refusing to load was unverifiable (m132 recorded NO BITE on a refusal that fired)."""
    def __init__(self, line, full):
        super().__init__(line); self.full = full


def broken_from(r):
    err = (r.stderr or "").strip()
    return BuildBroken(err.splitlines()[-1] if err else "build failed", err + "\n" + (r.stdout or ""))


# THE GUARD (rule 3, night 71): the fix itself asserted, at import — a harness that regresses to one line refuses to run
class _R:
    returncode = 1
    stdout = ""
    stderr = "file:///x/engine/role.mjs:58\n    throw new Error(\"role: an interval named a role\")\n\nError: role: an interval named a role\n\nNode.js v20.11.0"
_g = broken_from(_R())
assert "role: an interval named a role" in _g.full and str(_g).startswith("Node.js"), \
    "bite.py: a broken build must keep its WHOLE error output (.full) — the last line alone is Node's banner"
del _g, _R


# THE REACH CENSUS (night 50, 261010): which doors a mutation can move. Measured first — the
# rebuild of every door costs 0.27 s, the engine suite 4.7 s, the door gate 371 s, so a mutation
# that runs the gate is 97 % gate, and the gate is four doors run whole. The resolver already
# knows which files each door reaches (`filesIn`); a mutation that patched hub/modules/field-board.mjs
# can move no assertion in plain's gate. DERIVED, never chosen: the doors are the union of every
# door reaching any file the mutation patched; a file outside every door's reach (the build, the
# shell, a tool, a door file, a test) runs every door; a mutation that patched nothing through
# patch() (m6 writes its own module) runs every door. The chain's closing suite runs every door.
REACH = {"doors": None, "of": {}}

def reach_census():
    if REACH["doors"] is not None: return
    REACH["doors"] = json.loads(sh("node", "hub/tools/resolve.mjs", "--doors").stdout)   # a JSON array, as door_locks reads it
    for door in REACH["doors"]:
        j = json.loads(sh("node", "hub/tools/resolve.mjs", door, "--json").stdout)
        for f in j["filesIn"] + [f"hub/doors/{door}.door.mjs"]:
            REACH["of"].setdefault(f, set()).add(door)

def refuse_strays():
    """an untracked module in hub/modules/ is a scratch file some killed step left (the 261010
    tuner-card leak): the chain refuses to start and names it; nothing here removes it"""
    strays = sh("git", "ls-files", "--others", "--exclude-standard", "hub/modules").stdout.split()
    if strays:
        log_line(f"REFUSED TO START: untracked module(s) in hub/modules/ — {', '.join(strays)} — a scratch file a killed step left; remove or track it first")
    return bool(strays)

def doors_for(touched):
    """the doors whose reach holds a touched file, or every door — with the reason"""
    reach_census()
    if not touched: return REACH["doors"], "every door — the mutation patched nothing through patch()"
    outside = [f for f in touched if f not in REACH["of"]]
    if outside: return REACH["doors"], f"every door — {', '.join(outside)} is outside every door's reach"
    doors = [d for d in REACH["doors"] if any(d in REACH["of"][f] for f in touched)]
    return doors, "reach of " + ", ".join(sorted(touched))

def suite(every=False):
    """the door gate, targeted to the doors the live mutation can move (every door when asked)"""
    if every or PREFLIGHT["on"]:
        return sh("python3", "hub/tests/door_locks.py")
    doors, why = doors_for(LIVE["touched"])
    log_line(f"  gate     {','.join(doors)}  ({why})")
    return sh("python3", "hub/tests/door_locks.py", "--doors", ",".join(doors))


def fail_lines(r, n=6):
    """THE SUITE NAMES ITS REASON (261009 — the ear gate's lesson, second sighting): a leg that
    stakes its verdict on the door suite being GREEN is the one place a failure unrelated to the
    mutation can surface, and "suite green: False" alone says nothing. m6 read exactly that on the
    injection's chain while the same body passed standalone: order- or load-dependent, and the log
    could not say which. The FAIL lines ride in every such record."""
    return [ln.strip()[:160] for ln in (r.stdout + r.stderr).splitlines() if ln.startswith("FAIL") or "Traceback" in ln][:n]


def conformance():
    """the engine's host-conformance suite — the gate for a mutation of a HAND-AUTHORED
    page, which no door pin reads (night 35: the card-carrier pin lives there)"""
    return sh("node", "--test", "engine/tests/host-conformance.test.mjs")


def words():
    """the Shape & Motion panel's WORDS suite (night 42) — the corpus pin that the family
    clause is a pure function of the family key, and the one-source pin for the placement
    strings; headless, seconds, the gate for a mutation of shape-motion.mjs's sentences"""
    return sh("node", "--test", "engine/tests/shape-motion-words.test.mjs")


def chartline():
    """the family's chart line suite (night 43) — engine/tests/chart-line.test.mjs over the
    DOM stub, plus host-conformance's chart-line host list and ownership pins; headless"""
    return sh("node", "--test", "engine/tests/chart-line.test.mjs", "engine/tests/host-conformance.test.mjs")


def romans():
    """the roman spellings' suites (261008c) — roman.test.mjs (the reduction and its agreement with
    progression.mjs over every diatonic tetrad) and progression.test.mjs (the chip line pins);
    headless, seconds"""
    return sh("node", "--test", "engine/tests/roman.test.mjs", "engine/tests/progression.test.mjs")


def record(name, ok, detail):
    results.append((ok, name, detail))
    log_line(("  BITES    " if ok else "  NO BITE  ") + name + " — " + detail)


PREFLIGHT = {"on": False, "rotted": [], "checked": 0}


def patch(path, find, replace):
    p = REPO / path
    original = p.read_text()
    if PREFLIGHT["on"]:
        # THE ANCHOR PREFLIGHT (260902): validate only — return a
        # byte-identical triple so the mutation body runs without mutating,
        # and every anchor (m5 carries two) is checked in one sub-second pass
        PREFLIGHT["checked"] += 1
        if find not in original:
            PREFLIGHT["rotted"].append(f"{path}: {find.strip()[:70]!r}")
        return p, original, original
    assert find in original, f"mutation anchor not found in {path}"
    log_line(f"  patch    {path} :: {find.strip().splitlines()[0][:60]!r}")
    return PatchedPath(p, original), original, original.replace(find, replace, 1)


# ---------------------------------------------------------------- mutation 1
# The shipped study styles #journalIn at page level. That is exactly the shape
# of CSS a door cannot prune, so the resolver must refuse it.
def m1_shell_styles_a_module():
    p, original, mutated = patch("hub/shell.mjs",
        ".hint{font-size:11.5px;",
        "#journalIn{min-height:210px}\n.hint{font-size:11.5px;")
    try:
        p.write_text(mutated)
        r = sh("node", "hub/tools/resolve.mjs", "plain")
        hit = "journalIn" in r.stderr and "only notepad-card ships" in r.stderr
        record("a notepad rule left in the shell's stylesheet",
               r.returncode != 0 and hit,
               "resolver exit %d; named the token and its owner: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 2
# One module reaching into another's markup. Whichever is pruned first, the
# rule is wrong.
def m2_module_styles_another_module():
    p, original, mutated = patch("hub/modules/metronome-card.mjs",
        ".metrolabel{font-size:12px;color:#9C9CA4}",
        ".metrolabel{font-size:12px;color:#9C9CA4}\n.jcol{color:red}")
    try:
        p.write_text(mutated)
        r = sh("node", "hub/tools/resolve.mjs", "scribe")
        hit = "jcol" in r.stderr and "notepad-card" in r.stderr
        record("a module styling another module's markup",
               r.returncode != 0 and hit,
               "resolver exit %d; named both sides: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 3
# THE ONE THE GATE IS ABOUT. The build ships every module's styles regardless
# of what the lock reached — the page still looks and behaves correctly, and
# only the artifact catches it.
def m3_styles_shipped_regardless_of_reach():
    p, original, mutated = patch("hub/tools/build.mjs",
        '+ mods.map((m) => m.styles ?? "").join("\\n");',
        '+ ALL_MODULE_STYLES.join("\\n");')
    inject = ("async function build(id) {",
              "async function build(id) {\n"
              "  const ALL_MODULE_STYLES = [];\n"
              "  for (const f of (await import('node:fs')).readdirSync(join(HUB, 'modules'))) {\n"
              "    const ns = await import(pathToFileURL(join(HUB, 'modules', f)).href);\n"
              "    ALL_MODULE_STYLES.push(Object.values(ns)[0].styles ?? '');\n  }")
    try:
        p.write_text(mutated.replace(*inject, 1))
        build()
        r = suite()
        orphan = "CSS with nothing to match in this door" in r.stdout
        token = "belongs to a module this lock prunes" in r.stdout
        ctrl = "rendered controls != the set derived from the lock" not in r.stdout
        record("every module's styles shipped, whatever the lock reached",
               r.returncode != 0 and orphan and token,
               "suite exit %d; orphan check bit: %s; token grep bit: %s; the "
               "control partition stayed green (only the artifact caught it): %s"
               % (r.returncode, orphan, token, ctrl))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 4
# The markup half of the same failure: a pruned module's DOM shipped anyway.
def m4_markup_shipped_regardless_of_reach():
    p, original, mutated = patch("hub/tools/build.mjs",
        "  const markup = shell.SHELL_MARKUP",
        "  slots.boards.push('<div class=\"board\"><div id=\"journalIn\" "
        "data-control=\"journalIn\"></div></div>');\n"
        "  const markup = shell.SHELL_MARKUP")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        token = "journalIn" in r.stdout and "belongs to a module this lock prunes" in r.stdout
        ctrl = "unclaimed (rendered by nothing the lock reaches): ['journalIn']" in r.stdout \
            or "rendered controls != the set derived from the lock" in r.stdout
        record("a pruned module's markup shipped anyway",
               r.returncode != 0 and token and ctrl,
               "suite exit %d; markup grep bit: %s; the partition also bit: %s"
               % (r.returncode, token, ctrl))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 5
# §4.2.1's carry-forward, banned in this item before the codebase grows a use.
def m5_dynamic_import_and_lookup_by_string():
    p, original, mutated = patch("hub/modules/metronome-card.mjs",
        "  mount(ctx) {", "  async load() { return import('./notepad-card.mjs'); },\n  mount(ctx) {")
    try:
        p.write_text(mutated)
        r = sh("node", "hub/tools/resolve.mjs", "plain")
        hit = "dynamic import()" in r.stderr
        record("a dynamic import() added to a module",
               r.returncode != 0 and hit,
               "resolver exit %d; refused by name: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)
    p, original, mutated = patch("hub/modules/metronome-card.mjs",
        "  mount(ctx) {", '  probe() { return window["notepadCard"]; },\n  mount(ctx) {')
    try:
        p.write_text(mutated)
        r = sh("node", "hub/tools/resolve.mjs", "plain")
        hit = "lookup-by-string" in r.stderr
        record("a lookup-by-string on a global",
               r.returncode != 0 and hit,
               "resolver exit %d; refused by name: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 6
# THE POSITIVE ONE, now with markup and styles: a new module appears and lands
# in exactly the doors whose lock reaches it, with no door file edited.
def m6_new_module_no_door_edited():
    if PREFLIGHT["on"]:
        return   # no patch() anchors to check, and the preflight must not
                 # write real files (0d — a sandbox without delete rights
                 # turned the leftover into a FALSE ROT)
    new = REPO / "hub/modules/tuner-card.mjs"
    doors_before = {d: (REPO / f"hub/doors/{d}.door.mjs").read_text() for d in ("plain", "scribe")}
    LIVE["scratch"].append(str(new))   # a kill removes it too (night 50)
    try:
        new.write_text(
            '/* added by hub/tests/bite.py — no door file is edited for this. */\n'
            'export const tunerCard = {\n'
            '  id: "tuner-card",\n'
            '  requires: { notepad: true },\n'
            '  mount_point: "cards",\n'
            '  controls: ["tunerA"],\n'
            '  markup: `<h2>Tuner</h2><div class="tunerbox">'
            '<button id="tunerA" data-control="tunerA">A 440</button></div>`,\n'
            '  styles: `.tunerbox{padding:2px}`,\n'
            '  mount(ctx) { ctx.byId("tunerA").addEventListener("click", () => {}); },\n'
            '};\n')
        build()
        got = {d: (REPO / f"hub/build/{d}.html").read_text() for d in ("plain", "scribe")}
        ok = "tunerbox" in got["scribe"] and "tunerbox" not in got["plain"]
        untouched = all((REPO / f"hub/doors/{d}.door.mjs").read_text() == doors_before[d]
                        for d in doors_before)
        r = suite()
        record("a new module with markup and styles, no door edited",
               ok and untouched and r.returncode == 0,
               "scribe has it:%s plain does not:%s; doors unchanged:%s; suite green:%s%s"
               % ("tunerbox" in got["scribe"], "tunerbox" not in got["plain"],
                  untouched, r.returncode == 0, "" if r.returncode == 0 else "; the suite said: %s" % fail_lines(r)))
    finally:
        new.unlink(missing_ok=True)
        LIVE["scratch"] = [s for s in LIVE["scratch"] if s != str(new)]
        build()   # the built doors carried the scratch card until the NEXT mutation rebuilt (night 50, measured: a run
                  # that ended here left three doors with a phantom Tuner in hub/build); a step that adds a file ends by
                  # removing its every trace, and a rebuild costs 0.27 s


# ---------------------------------------------------------------- mutation 7
# THE CARD GRAMMAR (260820.4): a checkbox-only row reappears — accents back in
# a row of its own. The live-DOM predicate must name it. (The row keeps its
# rowEnd wrapper so the shell's shared token still ships from two modules —
# stripping it breaks the BUILD instead, which is the resolver's bite, not
# this suite's.)
def m7_checkbox_only_row_returns():
    p, original, mutated = patch("hub/modules/metronome-card.mjs",
        '    <div class="rowEnd"><label class="chk"><input type="checkbox" id="accChk" data-control="accChk" checked> accents</label></div>\n  </div>',
        '  </div>\n  <div class="transport"><span class="rowEnd"><label class="chk"><input type="checkbox" id="accChk" data-control="accChk" checked> accents</label></span></div>')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        only = "renders ONLY checkboxes" in r.stdout
        count = "row groups, not 4" in r.stdout
        record("a checkbox-only row back in the metronome card",
               r.returncode != 0 and only and count,
               "suite exit %d; the only-checkboxes predicate bit: %s; the row count bit: %s"
               % (r.returncode, only, count))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 8
# The item's trap, half one: accents MOVED and DIED — the checkbox renders but
# the lamp stops reading it. The gate exercises the box, not its presence.
def m8_moved_accents_dead():
    p, original, mutated = patch("hub/modules/metronome-card.mjs",
        '      const acc = byId("accChk").checked;',
        '      const acc = true;')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "the moved control is dead" in r.stdout
        record("the accents checkbox no longer read by the lamp",
               r.returncode != 0 and hit,
               "suite exit %d; caught exercising the box, not counting it: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 9
# The trap, half two: the voice select MOVED and DIED — the audio card stops
# taking the mixer's voice. pluck must fail to reach a buffer source.
def m9_moved_voice_dead():
    p, original, mutated = patch("hub/modules/audio-card.mjs",
        '      if (typeof m.voice === "string" && NOTE_VOICE_NAMES.includes(m.voice)) voice = m.voice;',
        '      /* voice pinned */')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "the moved voice select is dead" in r.stdout
        record("the voice select no longer drives the audio path",
               r.returncode != 0 and hit,
               "suite exit %d; caught on the node type (pluck != buffer source): %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 10
# MULTETUDES child 0: the field board stops re-deriving when the key changes.
# The page still loads, renders a correct-looking C-major field, and errors
# nowhere — only the door gate's field block (independent arithmetic against
# the rendered artifact, after a key change) may catch it.
def m10_field_frozen_on_key_change():
    p, original, mutated = patch("hub/modules/field-board.mjs",
        "      if (changed) build();",
        "      /* frozen */")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        # re-sited 260919: the neck's header box is the neck's own face (the readout
        # re-derives from the bus and follows the key even with the neck frozen)
        hit = ("the field did not re-derive" in r.stdout
               or "the neck's dots did not follow the key" in r.stdout)   # re-sited 260920: the dots the neck draws
        record("the field no longer re-derives on a key change",
               r.returncode != 0 and hit,
               "suite exit %d; caught on the artifact (dots or hint), not the handler: %s"
               % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 11
# MULTETUDES child 0: the field's derivation walk quietly loses a string. The
# module's own load-time assertion (walk vs closed-form count, different
# arithmetic) must throw at mount, and the gate must go red on the artifact —
# the assertion is seen to fail, not assumed able to.
def m11_field_walk_loses_a_string():
    p, original, mutated = patch("hub/modules/field-board.mjs",
        "  const dots = [];\n  for (let s = 1; s <= 6; s++)",
        "  const dots = [];\n  for (let s = 1; s <= 5; s++)")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "the field renders" in r.stdout or "field-board: string" in r.stdout \
            or "page errors" in r.stdout
        record("the field walk loses a string",
               r.returncode != 0 and hit,
               "suite exit %d; the load assertion reached the gate: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 12
# MULTETUDES child 2: a set change RESETS the window instead of translating
# it. The page loads clean and looks right; only the gate's stepped-then-
# toggled sequence (the design's start degree read off the hint) can see it.
def m12_set_change_resets_the_design():
    # anchor re-aimed 260911 (item 6 split the reanchor line and named the
    # forced follow between it and the cfg write)
    p, original, mutated = patch("hub/modules/field-board.mjs",
        "      cfg = { ...cfg, strings: next, startDeg: moved.startDeg, nearFret: moved.fLo };",
        "      cfg = { ...cfg, strings: next, startDeg: 0, nearFret: 5 };")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "RESET the design" in r.stdout
        record("a set change resets the window's design",
               r.returncode != 0 and hit,
               "suite exit %d; the translation gate bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 13
# MULTETUDES child 2: the setIndex migration loses its restored-snapshot guard
# and a LIVE shape-half announcement hijacks the field's six-string run — the
# defect the cold-load debugging actually found (mount order is import order).
def m13_live_setindex_hijacks_the_field():
    p, original, mutated = patch("hub/modules/field-board.mjs",
        '      } else if ("setIndex" in m && !("strings" in m) && "key" in m',
        '      } else if ("setIndex" in m && !("strings" in m)')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "hijacked the field" in r.stdout or "derived label is not in the readout" in r.stdout
        record("a live shape-half setIndex hijacks the field",
               r.returncode != 0 and hit,
               "suite exit %d; the coexistence gate bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 14
# MULTETUDES child 3a: TAKE COLLAPSES INTO PLACEMENT — choosing Line forces
# the arpeggio. The page renders plausibly (more dots, all of them real chord
# tones); only the artifact comparison of addresses across the Line click can
# see that the ceiling CAUSED what it may only PERMIT.
def m14_take_collapses_into_placement():
    p, original, mutated = patch("hub/modules/field-board.mjs",
        '        const r = cfg.take === "all"',
        '        const r = (cfg.take === "all" || cfg.notesPer > 1)')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "Take and Placement have collapsed" in r.stdout
        record("choosing Line forces the arpeggio",
               r.returncode != 0 and hit,
               "suite exit %d; the address comparison bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 15
# MULTETUDES child 3a: THE SCALE MATERIAL SILENTLY HALVED — the category error
# that already shipped once in the prototype. Placement applied to a scale
# looks tidy on the neck; the recipe counts (R15's 12-18, R5's six) are what
# catch it.
def m15_scale_material_silently_halved():
    p, original, mutated = patch("hub/modules/field-board.mjs",
        "        sel = scaleTake(pool).notes;",
        "        sel = scaleTake(pool, { reach: 1 }).notes;")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "R15: the six-string scale box offers" in r.stdout or "R5:" in r.stdout
        record("the scale material silently halved",
               r.returncode != 0 and hit,
               "suite exit %d; the recipe counts bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 16
FIND16 = '      cards: ["metronome-card", { part: "notepad-card#pad", heading: "Notepad" }] },\n    /* 261026 (night 69, ruling 261026 §4 — LOAD-BEARING): 2fr 1fr 1fr → 3fr 2fr 2fr. At 2fr 1fr 1fr Progression\'s header\n     * has 185 px usable and the clock\'s first row needs ~214, so bpm broke to its own line; at 3fr 2fr 2fr it has 255.\n     * Centricity narrows 562 → 482 — approved explicitly. Not the shelf\'s white space (1280 heights), untouched. */\n    { template: "3fr 2fr 2fr", cards: ["harmony-card", "progression-card", "presets-card"] },'
REPL16 = '      cards: ["metronome-card", "harmony-card"] },\n    /* 261026 (night 69, ruling 261026 §4 — LOAD-BEARING): 2fr 1fr 1fr → 3fr 2fr 2fr. At 2fr 1fr 1fr Progression\'s header\n     * has 185 px usable and the clock\'s first row needs ~214, so bpm broke to its own line; at 3fr 2fr 2fr it has 255.\n     * Centricity narrows 562 → 482 — approved explicitly. Not the shelf\'s white space (1280 heights), untouched. */\n    { template: "3fr 2fr 2fr", cards: [{ part: "notepad-card#pad", heading: "Notepad" }, "progression-card", "presets-card"] },'
# MULTETUDES surface: a card moved between rows. The first red run of the diff
# gate proved width ratios alone measure nothing here — the seating identity
# check (who sits in each row, read off each card's own controls) is what must
# bite, and this keeps it mutation-proven.
def m16_card_moved_between_rows():
    # re-anchored 261026 (night 69): row 2's template became 3fr 2fr 2fr with its reason comment between the rows, so the
    # anchor is the whole span from row 1's cards to row 2's — the same swap: harmony into row 1, the pad into row 2.
    p, original, mutated = patch("hub/doors/multetudes.door.mjs",
        FIND16,
        REPL16)
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "the rows seat the wrong cards" in r.stdout
        record("a card moved between rows",
               r.returncode != 0 and hit,
               "suite exit %d; the seating identity check bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 17
# MULTETUDES parts: a part moved between seats — the pad falls back into the
# module's own seat, so the log rides row 1 and the page foot loses its board.
# The page renders plausibly (everything present, just seated wrong); only the
# part-level seating identity can see it — last night's lesson, one level down.
def m17_part_moved_between_seats():
    p, original, mutated = patch("hub/doors/multetudes.door.mjs",
        '      cards: ["metronome-card", { part: "notepad-card#pad", heading: "Notepad" }] },',
        '      cards: ["metronome-card", "notepad-card"] },')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        # ("the log rides it" was a dead OR-arm — found by the grep preflight
        # on its own first run, 260905; the living arm carries the bite)
        hit = ("under v0.9's 'Notepad' header" in r.stdout) \
            and "not seated at the page foot" in r.stdout
        record("a part moved between seats",
               r.returncode != 0 and hit,
               "suite exit %d; the part-seating identity bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 18
# MULTETUDES child 3b: THE REPEAT STOPS BEING THE ORDINAL — every repeat of a
# string plays its first note again. The page renders plausibly (a figure, a
# polyline, a bracket); only the artifact's ordered addresses can see that
# step 3 never reached string 4's second note.
def m18_repeat_stops_being_the_ordinal():
    p, original, mutated = patch("engine/selection.mjs",
        "      const k = (used[s] || 0) % onStr.length;      // A REPEAT IS THE ORDINAL, wrapping\n"
        "      used[s] = (used[s] || 0) + 1;\n"
        "      order.push(onStr[k]);",
        "      order.push(onStr[0]);")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "must play string 4's two notes low->high" in r.stdout
        record("the repeat stops being the ordinal",
               r.returncode != 0 and hit,
               "suite exit %d; the ordered-address hook bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m19_chord_reroots_at_the_window():
    # the 260831 defect, reintroduced IN ITS CHILD-7 FORM (the anchor rotted
    # on 260901 when the progression took ownership of the chord, exactly as
    # the night-5 comment predicted): the chord rooted at the WINDOW'S anchor
    # degree instead of the progression's bar boots the door on Gm7 where the
    # ruling (register 11) and v0.9 hold the B-flat tetrad block. The
    # strengthened boot-block pin must still bite.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        # anchor re-aimed 260917 (item 1: the pick threads as tonePick(cfg))
        "      const cur = chordAt(prog, index, fld, cfg.object, pickOf(cfg));",
        "      const cur = chordAt({ chords: [{ kind: \"diatonic\", degree: pos.startDeg }], bars: [[0]] }, 0, fld, cfg.object, pickOf(cfg));")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "the boot block is not v0.9's B\u266d tetrad" in r.stdout
        record("the chord reroots at the window's anchor degree",
               r.returncode != 0 and hit,
               "suite exit %d; the boot-block pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m20_reference_refusal_goes_silent():
    # child 5's law: both reference strings taken is a fact the FACE must say.
    # Silence the hint's refusal clause and the by-name pin must bite.
    # ANCHOR REWRITTEN 260919 (night 25 item 3, rule 7): the hint was trimmed to
    # reason and affordance; the refusal clause now leads its line, no leading space.
    # ANCHOR RE-AIMED 261001 (night 37, item 2): both strings taken is an OFFER now, said by
    # name in its own clause; silence THAT clause and the by-name pin must bite.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        '          : refP.offer ? `Reference offered unfretted: ${refP.reason} — drawn below the strings, sounding nothing. `',
        '          : refP.offer ? ""')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "must OFFER the reference unfretted BY NAME on the face" in r.stdout
        record("the reference refusal goes silent",
               r.returncode != 0 and hit,
               "suite exit %d; the by-name refusal pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m21_typed_romans_stop_resolving():
    # child 7's typed path: the custom line tries resolveRoman before
    # parseChord. Sever the roman path and "ii7 V7 Imaj7" refuses instead of
    # resolving — no load assertion covers typed romans (the load block pins
    # the FORM path), so only the door gate's identified pin can bite.
    p, original, mutated = patch("engine/progression.mjs",
        "        const r = resolveRoman(tok, key, scale);",
        "        const r = null;")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "typed romans must resolve by the case rule" in r.stdout
        record("typed romans stop resolving",
               r.returncode != 0 and hit,
               "suite exit %d; the case-rule surface pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m22_the_figure_never_reaches_the_sound():
    # Daniel's 260902 headline finding, reintroduced: every scheduled event
    # at time zero — the selection sounds at the chord change and the figure
    # is derived, drawn, asserted and discarded. Only a pin that reads the
    # TIMES can bite; a count of NOTE announcements passes this mutation.
    p, original, mutated = patch("engine/progression.mjs",
        "const events = seq.map((nt, k) => ({ midi: nt.midi, at: together ? 0 : k * step }));",
        "const events = seq.map((nt) => ({ midi: nt.midi, at: 0 }));")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "divide the chord's span evenly" in r.stdout
        record("the figure never reaches the sound",
               r.returncode != 0 and hit,
               "suite exit %d; the TIMES pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m23_the_walk_goes_deaf_to_the_window():
    # 260903's class guard: the walk and the board derive the same selection
    # from SHARED CONFIG (§4.2.3 — never from each other's state). Deafen the
    # walk to the window — the brief's hypothesized mechanism, reintroduced
    # for real — and the sound≡sight pin must name the diverging midis when
    # the gate steps the window.
    # (anchor re-aimed 260907: the octave amendment added `strings:` to the
    # call — caught by the preflight in one second, its third live save.
    # 260904's note stands: the deaf window is 8–12, clear of the corpus.)
    p, original, mutated = patch("hub/modules/etude-walk.mjs",
        """      const pos = positionOf({ field: fld, anchorString: Math.max(...run.strings),
        startDegree: cfg.startDeg, nearFret: cfg.nearFret, strings: run.strings });""",
        """      const pos = positionOf({ field: fld, anchorString: Math.max(...run.strings),
        startDegree: 0, nearFret: 1, strings: run.strings });""")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        # (260904: the pin's message moved with the subset correction — the
        # GREP target rotted where the anchor did not; the preflight checks
        # anchors only, so this species still costs a run to find)
        hit = "SOUND must be a SUBSET of SIGHT" in r.stdout
        record("the walk goes deaf to the window",
               r.returncode != 0 and hit,
               "suite exit %d; the sound-equals-sight pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m24_the_boot_refuses_its_second_bar():
    # 260904's placement pin guards the first-run experience: every bar of
    # the boot progression places. Regress the boot to the old 6th-at-the-
    # fifth window (the owner of startDeg/nearFret is field-board's default)
    # and bar 2's E-flat maj7 refuses again — the pin must name the bar.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        "      strings: [4, 3, 2, 1], startDeg: 4, nearFret: 3,",
        "      strings: [4, 3, 2, 1], startDeg: 5, nearFret: 5,")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "must place its " in r.stdout and "grip whole" in r.stdout   # night 72: the refusal case runs under an explicit Grip; both words literal in the gate
        record("the boot refuses its second bar",
               r.returncode != 0 and hit,
               "suite exit %d; the boot-placement pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m25_take_does_movement_duty_again():
    # Daniel's 260905 model correction, regressed: the walk derives the
    # spread from the MATERIAL again ("The Take field ... is doing movement
    # (partial) duty here which it shouldn't be"). The decoupling pins must
    # name the forbidden coupling from the sound itself.
    p, original, mutated = patch("hub/modules/etude-walk.mjs",
        # anchor re-aimed 260913 (item 2's word ruling: arpeggio -> arpeggiate)
        'const spread = cfg.object === "scale" || cfg.movement === "arpeggiate";',
        'const spread = cfg.object === "scale" || cfg.take === "all";')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "must not forbid the movement" in r.stdout or "not decide the movement" in r.stdout
        record("Take does movement duty again",
               r.returncode != 0 and hit,
               "suite exit %d; a decoupling pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m26_the_second_sounding_path_returns():
    # 260905 item 3's cause, reintroduced: the strip's step echo loses its
    # attack flag and audio-card sounds its disconnected tetrad pass on
    # every echo — straight into WebAudio, invisible to the NOTE stream.
    # Only the AudioContext-level pin can bite.
    p, original, mutated = patch("hub/modules/timeline-strip.mjs",
        "      announce(d, STEP_CHANGED, { index, attack: true });",
        "      announce(d, STEP_CHANGED, { index });")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        # re-aimed 260910: the silence pin it watched was REWRITTEN into the
        # audition's stronger form — under this mutation the echo is plain,
        # so the foreign pass sounds AND the audition goes deaf, and either
        # face of that bites
        hit = ("auditions the DRAWN selection" in r.stdout
               or "only sounding path" in r.stdout
               or "sounded == drawn == raw starts" in r.stdout)
        record("the second sounding path returns",
               r.returncode != 0 and hit,
               "suite exit %d; the AudioContext pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m27_the_cap_stops_covering():
    # 260906 item 1: the coverage matching disabled — the cap reverts to
    # fret order and Daniel's F voices as two 3rds again. The F-case pin
    # names the duplicate from the artifact.
    # RE-AIMED 260924 (night 30, rule 7): disabling the whole matching now trips the
    # engine's own load-time pin ("every-occurrence in a 4-5 fret window must double a
    # string somewhere") before the suite can run — under the ruled law a fully capped
    # take places nothing. The coverage is broken more precisely: the augmenting path is
    # removed, so a duplicate keeps a slot an uncovered tone could take (Daniel's F loses
    # its R) — the module loads, and the coverage pin bites.
    p, original, mutated = patch("engine/selection.mjs",
        "      if (slotPc[i] === null || tryPlace(slotPc[i], seen)) { slotPc[i] = pc; return true; }",
        "      if (slotPc[i] === null) { slotPc[i] = pc; return true; }")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        # measured 260924: without the augmenting path Daniel's F still voices R 3 5 — the
        # old coverage pin stays green — but the capped case and the uncapped window both
        # move (a tone the matching could have covered goes uncovered); those pins bite.
        hit = ("never two 3rds" in r.stdout or "duplicate held a slot" in r.stdout
               or "string 3 SILENT" in r.stdout or "an uncapped window is unchanged" in r.stdout)
        record("the cap stops covering (the augmenting path removed)",
               r.returncode != 0 and hit,
               "suite exit %d; a coverage pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m28_the_board_goes_deaf_to_the_window():
    # 260906 item 3's class guard: the BOARD deaf to the window (m23's twin,
    # the other side of the pair) — the board draws a different selection
    # than the engine derives for the shared config; the board≡engine pin
    # names the bar and both selections.
    # (anchor re-aimed 260907 with the octave amendment's call-site change)
    p, original, mutated = patch("hub/modules/field-board.mjs",
        """      const pos = positionOf({ field: fld, anchorString: anchor,
        startDegree: cfg.startDeg, nearFret: cfg.nearFret, strings: run.strings });""",
        """      const pos = positionOf({ field: fld, anchorString: anchor,
        startDegree: 0, nearFret: 1, strings: run.strings });""")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "the board must draw the engine's own" in r.stdout
        record("the board goes deaf to the window",
               r.returncode != 0 and hit,
               "suite exit %d; the board-equals-engine pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m29_the_reference_loses_its_role():
    # 260906 item 2, regressed: the reference event drops its bass role and
    # rides the chord bus again — the bass slider controls nothing. The
    # AudioContext slider pins must bite (engine load assertions do not
    # cover the role tag).
    p, original, mutated = patch("engine/progression.mjs",
        'if (refMidi != null) events.unshift({ midi: refMidi, at: 0, role: "bass" });',
        'if (refMidi != null) events.unshift({ midi: refMidi, at: 0 });')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "must drop EXACTLY the reference" in r.stdout \
            or "leave the reference ALONE sounding" in r.stdout
        record("the reference loses its role",
               r.returncode != 0 and hit,
               "suite exit %d; a bass-slider pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m30_the_window_forgets_the_octave():
    # the 2026-09-07 amendment regressed: the anchor-only proxy restored
    # (the widening loop removed) — three-string boxes lose a pitch class
    # again and Daniel's F loses its root. The octave pin reads the classes
    # off the drawn dots and must name the count.
    p, original, mutated = patch("engine/position.mjs",
        "    let got = covers(fHi);\n    while (got.size < fld.pcs.length && fHi < 15) { fHi++; got = covers(fHi); }",
        "    let got = covers(fHi);   // proxy restored: no widening")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "the SET covers the octave" in r.stdout or "the octave window holds the R" in r.stdout
        record("the window forgets the octave",
               r.returncode != 0 and hit,
               "suite exit %d; the octave pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m31_a_bar_dies_without_a_reason():
    # 260908's whole point: a bar that shows neither dots nor a visible
    # on-neck reason is the defect Daniel found six mornings running.
    # Remove the neck's refusal element and the playthrough matrix must
    # name the dead bars.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        # ANCHOR RE-SITED 260923 (night 30, rule 7): the gate reads "something is wrong with what was placed"
        # RE-SITED night 85: the refusal over PLACED notes moved under the neck; a DEAD bar is the nothing-placed case,
        # whose absence is still drawn in the window (260908) — removing it is what kills a bar's reason
        '      } else if (cfg.object !== "scale" && selMsg && wrong) {',
        '      } else if (false) {')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "bars are DEAD" in r.stdout
        record("a bar dies without a reason",
               r.returncode != 0 and hit,
               "suite exit %d; the playthrough matrix bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m32_the_override_goes_silent_again():
    # 260909 item 3: a typed figure rules the walk (260901, kept) — but the
    # override must be LOUD. Mutate the figRules derivation to never fire
    # and the matrix's contradiction leg must catch block standing raised
    # and real under a ruling figure.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        # anchor re-aimed 260913b (item 4b widened the rule to scales)
        '      const figRules = !fig.err && !!(fig.order && fig.order.length);',
        '      const figRules = false;   // the override silent again')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "a ruling figure DISABLES block" in r.stdout
        record("the override goes silent again",
               r.returncode != 0 and hit,
               "suite exit %d; the contradiction leg bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m33_the_audition_goes_silent():
    # 260910 item 1: a stopped chip click must sound the walk's own drawn
    # selection. Mutate the audition branch to never fire and the audition
    # pins (sounded == drawn == raw starts, at the AudioContext) must name
    # the silence — the defect Daniel reported, restored.
    p, original, mutated = patch("hub/modules/etude-walk.mjs",
        "      } else if (!armed && wantAudition && m.attack === true) {",
        "      } else if (false) {   // the audition silent again")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "auditions the DRAWN selection" in r.stdout or "sounded == drawn == raw starts" in r.stdout
        record("the audition goes silent",
               r.returncode != 0 and hit,
               "suite exit %d; an audition pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m34_the_figure_tolerates_junk_again():
    # 260910 item 2: the junk refusal removed — the character scan skips
    # unknown characters instead of naming them, restoring the eleventh
    # silence ("R,Q" keeps the R, drops the Q). The named-refusal pins must
    # bite on both alphabets.
    p, original, mutated = patch("engine/selection.mjs",
        # anchor re-aimed 260913b (item 4b restructured the tokenizer;
        # the tones junk refusal is one line in the greedy scan)
        # anchor re-aimed 260917 (item 1: the tones tokenizer is parseTones,
        # shared by the figure and the selection — one refusal, one anchor)
        '    return { tones: null, err: `"${ch}" is not a tone — tones are R, 3, 5, 7, 9, 11, 13`,\n      patternDigit: "12468".includes(ch) };',
        '    { i += 1; continue; }   // tolerant again: junk vanishes without a word')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "refused BY NAME on the face" in r.stdout or "refuses junk by name" in r.stdout
        record("the figure tolerates junk again",
               r.returncode != 0 and hit,
               "suite exit %d; the named-refusal pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m35_the_engine_refusal_swallowed_again():
    # 260911 item 3: score-board's bare catch used to discard the engine's
    # named refusal and draw something else. No config in a 108-cell sweep
    # makes figureEvents throw through the door's own controls (the zone
    # machinery keeps approaches playable), so the plumbing is proven by
    # INJECTION: make figureEvents refuse by name, and the healthy-artifact
    # pin must fail SHOWING the refusal text drawn in the bar — the reason
    # travelled from the throw to the pixels.
    p, original, mutated = patch("engine/figure.mjs",
        '  const order = playback === "strum" ? null : orderFigure(parsed, step, address, ctx);',
        '  if (playback !== "block" && parsed)\n'
        '    throw new Error("motion: no playable position for midi 0 (m35 injection)");\n'
        '  const order = playback === "strum" ? null : orderFigure(parsed, step, address, ctx);')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        # grep targets are corpus-checked by the preflight, so both live in
        # real sources: the board's own prefix, and the engine's refusal
        # family that the injection borrows its wording from
        hit = ("the figure cannot sound here" in r.stdout
               and "no playable position for midi" in r.stdout)
        record("the engine refusal swallowed again (injected)",
               r.returncode != 0 and hit,
               "suite exit %d; the refusal REACHED the bar's pixels: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m36_repeat_stops_repeating():
    # 260913 item 4: the repeat boundary blanked — the walk advances as if
    # the toggle did not exist, and the zero-advance / same-chord pins must
    # name it at the AudioContext and the echo stream.
    p, original, mutated = patch("hub/modules/etude-walk.mjs",
        "        if (cfg.repeat) {",
        "        if (false) {   // repeat dead")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = ("ZERO advance echoes" in r.stdout
               or "the SAME chord's notes came round again" in r.stdout)
        record("repeat stops repeating",
               r.returncode != 0 and hit,
               "suite exit %d; a repeat pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 37
def m37_restore_overwrites_the_pad_again():
    # 260916 item 1: Restore's guard removed — the pad is overwritten in
    # silence, exactly as Daniel lost work during the v0.4.0 review. The
    # door pin must name the overwrite at the pad, not at the row.
    # ANCHOR UPDATED 260917 (item 0b moved the confirm into the row; 6c made
    # the predicate DIRTY) — the mutation is the same: the guard removed.
    p, original, mutated = patch("engine/notepad-surface.mjs",
        '          if (padDirty()) rowConfirmShow(acts, applyEntry);',
        '          if (false) rowConfirmShow(acts, applyEntry);   // silent again')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "Restore overwrote unsaved pad text" in r.stdout
        record("Restore silently overwrites unsaved pad text again",
               r.returncode != 0 and hit,
               "suite exit %d; the item-1 pin bit at the pad: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 38
def m38_a_tone_the_object_cannot_hold_slips_through():
    # 260917 item 1: the pick's guard removed — "R,3,13" under a tetrad would
    # be accepted in silence; the door pin must name the refusal on the face.
    # ANCHOR RE-AIMED after the first run (260917): removing the guard whole
    # broke the BUILD — selection.mjs's own load assertion (a dyad of [2,7]
    # must refuse) threw at import, so the engine refused the mutation before
    # any door pin could. The mutation now accepts every degree 1–13 for
    # every object: [2,7] still refuses at load, and a tetrad's "R,3,13"
    # slips through — exactly the silence the door pin must name.
    p, original, mutated = patch("engine/selection.mjs",
        "    if (!degrees.includes(d))\n      throw new Error(`objectOffsets: ${roleWord(d)} is not a tone of a ${object}",
        "    if (!objectDegrees(\"thirteenth\").includes(d))\n      throw new Error(`objectOffsets: ${roleWord(d)} is not a tone of a ${object}")
    try:
        p.write_text(mutated)
        # RE-TARGETED 261013 (night 59): the FACE no longer reaches this refusal — the object is derived from the
        # tones, so the pair a board hands objectOffsets is consistent by construction — but the engine still
        # refuses a mismatched pair by name, and the 260917 engine pins say so. The mutation bites THERE now.
        r = sh("node", "--test", "engine/tests/selection.test.mjs")
        hit = "is not a tone of a" in (r.stdout + r.stderr) or "refuses" in (r.stdout + r.stderr)
        record("a tone the object cannot hold slips through unrefused",
               r.returncode != 0 and hit,
               "engine exit %d; the 260917 refusal pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 39
def m39_the_row_stops_moving_as_one():
    # 260917 6a: the chevron collapses its card alone again — on an equal-
    # height row nothing visibly shrinks and the title lies about its scope.
    p, original, mutated = patch("hub/shell.mjs",
        "      for (const m of mates) {                    // the row moves as one",
        "      for (const m of []) {                       // the row does NOT move")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "collapsing one card collapsed its whole row" in r.stdout
        record("the row stops collapsing as one",
               r.returncode != 0 and hit,
               "suite exit %d; the 6a row pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 40
def m40_every_approach_goes_violet():
    # 260918 item 1: the FUNCTION channel collapses — a diatonic scale-step
    # approach is painted violet; the §2.6 colour pin for the diatonic case bites.
    p, original, mutated = patch("engine/selection.mjs",
        "      const chromatic = keyDeg < 0;",
        "      const chromatic = true;   // every approach violet")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "a DIATONIC approach keeps its degree colour" in r.stdout
        record("every approach painted violet (the diatonic case loses its degree)",
               r.returncode != 0 and hit,
               "suite exit %d; the diatonic colour pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 41
def m41_no_approach_goes_violet():
    # 260918 item 1: the other way — a chromatic approach painted in a degree
    # colour it does not have; the chromatic colour pin bites.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        # ANCHOR RE-AIMED 260930 (night 36, v1.4): violet is retired; the chromatic
        # colour is the ALTERED degree's. The mutation paints it with the degree
        # the note is NOT (its diatonic neighbour index clamped) — the colour pin bites.
        "        const famOfAp = ap.chromatic ? FAM[altered(ap.midi).deg] : FAM[ap.deg];",
        "        const famOfAp = FAM[Math.max(0, ap.deg)];   // a chromatic one wears a degree colour it does not have")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "a CHROMATIC approach wears the ALTERED degree's colour" in r.stdout
        record("a chromatic approach wears a degree colour it does not have (the altered-degree pin)",
               r.returncode != 0 and hit,
               "suite exit %d; the chromatic colour pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 42
def m42_a_state_clause_returns_to_the_hint():
    # 260919 item 3: a dropped state clause creeps back into the hint — the
    # same configuration narrated twice again; the trim pin must name it.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        '      byId("fdHint").textContent = (\n        (selMsg ? `${selMsg}. ` : "") +',   # re-targeted 261012b (the expression is wrapped for its .trim())
        '      byId("fdHint").textContent = (\n        `Strings ${run.label} · ` + (selMsg ? `${selMsg}. ` : "") +')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "the hint no longer narrates state" in r.stdout
        record("a state clause returns to the hint (narrated twice again)",
               r.returncode != 0 and hit,
               "suite exit %d; the prose-split pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutations 43–46
# 260921 (night 27 item 2): THE PIN-INDEPENDENCE SWEEP. Four unifications landed in
# four nights (the palette, OPEN_MIDI, the speller, the readout); each is mutated
# here so the pins around it are proven to fail for the reason they exist.
def m43_a_readout_copies_the_necks_box():
    # the readout's paint becomes a COPIER: every instance but the neck's reads
    # the neck's box text. The three still agree, so an agreement-only pin would
    # pass; the detached-box pin (and the source pin) must bite.
    p, original, mutated = patch("hub/readout.mjs",
        '    text.textContent = "";\n    if (now.err) { text.textContent = now.err; return; }',   # re-anchored night 70: the paint now reads chordNow's result
        '    text.textContent = "";\n    if (host.id !== "fdMode") { const n = d.getElementById("fdMode"); text.textContent = n ? n.textContent : ""; return; }\n    if (now.err) { text.textContent = now.err; return; }')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "DETACHED the other two still derive" in r.stdout or "reaches for no one's DOM" in r.stdout
        record("a readout copies the neck's box (agreement without independence)",
               r.returncode != 0 and hit,
               "suite exit %d; the detached-box or the source pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m44_the_palettes_R_drifts_by_one():
    # the one palette drifts by a single hex digit: nothing visible to the eye,
    # and until tonight no pin read R's hex off anything rendered.
    # re-aimed 261007 (night 43): the seven hexes moved into engine/degree-palette.mjs
    # so the family's chart line can paint the dot on every carrier; hub/palette.mjs binds
    p, original, mutated = patch("engine/degree-palette.mjs",
        'R: "#B82929"',
        'R: "#B82928"')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "wear the Spec's colours" in r.stdout
        record("the palette's R drifts by one hex digit",
               r.returncode != 0 and hit,
               "suite exit %d; the §2.1 colour pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m45_a_second_tuning_is_declared():
    # tetrad-sequence states the six numbers again — the night-26 defect returning;
    # the built-page pin ("states the tuning as a literal") must bite.
    # re-aimed 261008 (night 44): the import line carries opensOf beside the default now
    p, original, mutated = patch("engine/tetrad-sequence.mjs",
        'import { OPEN_MIDI, opensOf } from "./field.mjs";',
        'import { opensOf } from "./field.mjs";\nexport const OPEN_MIDI = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "states the tuning as a literal" in r.stdout
        record("a second tuning is declared (the copy returns)",
               r.returncode != 0 and hit,
               "suite exit %d; the one-declaration pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m46_a_flat_key_spells_sharp():
    # the speller's direction inverted: F major spells G#; both doors' F pins bite.
    # ANCHOR RE-SITED 260924 (night 31, rule 7): under rule C the key signature decides only
    # the LAST tiebreak (F major's pc 1: D♭ vs C♯ tie on accidentals and distance; the
    # parent's flat side picks D♭). Inverting the parent's side spells F major's chromatics
    # sharp — the same meaning, the same F-major pins in both doors.
    p, original, mutated = patch("engine/chord.mjs",
        '  const parentFlat = scaleNotes(parentKey, "major").some((n) => n.name.includes("b"));',
        '  const parentFlat = !scaleNotes(parentKey, "major").some((n) => n.name.includes("b"));')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        # grep re-sited 260925: the score's F-major pin was reworded for rule C ("no sharps, no doubles")
        hit = "from the key signature" in r.stdout and ("no sharps, no doubles" in r.stdout or r.stdout.count("from the key signature") >= 2)
        record("a flat key spells sharp (the speller's direction inverted)",
               r.returncode != 0 and hit,
               "suite exit %d; the F-major pins bit in both doors: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutations 47–48
# 260923 (night 29): THE PAIRING — the axe check must catch the set squares' own
# defect class: a control born without a name, or without a role.
def m47_a_set_square_loses_its_name():
    # MEASURED 260923 before writing: with the aria-label AND the <title> gone, axe's
    # button-name stays silent — the numeral inside the square names a role=button
    # from content ("1"). The instrument cannot see the name's QUALITY; the door's own
    # square pin ("string N …") is what watches it. The pairing is axe + the pin.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        '          "aria-label": `string ${s}` + (on ? " — in the set" : " — not in the set") }, svg);',
        '          }, svg);   /* no name */')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "every set square is a named button" in r.stdout
        record("a set square loses its accessible name (the numeral is all that names it)",
               r.returncode != 0 and hit,
               "suite exit %d; the square's name pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m48_a_set_square_loses_its_role():
    p, original, mutated = patch("hub/modules/field-board.mjs",
        '        const g = el("g", { class: "fd-str", "data-fdstr": s, role: "button", tabindex: "0",',
        '        const g = el("g", { class: "fd-str", "data-fdstr": s, tabindex: "0",')
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "not on the 260923 exemption list" in r.stdout or "every set square is a named button" in r.stdout
        record("a set square loses its role (a focusable thing that is nothing)",
               r.returncode != 0 and hit,
               "suite exit %d; the axe gate or the square pin named it: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutations 49–50
# 260923 (night 30): the board stops lying about what it placed.
def m49_the_leftover_pass_runs_under_a_cap():
    # the ruled gate removed: the leftover pass doubles the 5 again on the capped case
    p, original, mutated = patch("engine/selection.mjs",
        "  if (!anyCapped)\n    for (const s of strings)",
        "  if (true)\n    for (const s of strings)")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "the doubled 5 is gone, string 3 SILENT" in r.stdout
        record("the leftover pass runs under a cap (the doubled 5 returns)",
               r.returncode != 0 and hit,
               "suite exit %d; the silent-string pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m50_the_loss_goes_quiet_again():
    # the render gate reverts to "nothing placed": the capped loss falls back to the hint
    p, original, mutated = patch("hub/modules/field-board.mjs",
        "      const wrong = !sel.length || !!lossMsg;",
        "      const wrong = !sel.length;")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "LOUD on the window" in r.stdout
        record("the capped loss goes quiet again (gated on nothing placed)",
               r.returncode != 0 and hit,
               "suite exit %d; the loud-on-the-window pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutations 51–52
# 260924 (night 31): the speller and the reach.
def m51_the_reach_is_unbounded_again():
    # the reach removed: an approach may land anywhere on the neck again; the refusal pin bites
    p, original, mutated = patch("engine/selection.mjs",
        "      const lo = ctx.pos.fLo - reach, hi = ctx.pos.fHi + reach;",
        "      const lo = -Infinity, hi = Infinity;")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "the reach REFUSES by name on the face" in r.stdout
        record("the reach is unbounded again (an approach anywhere on the neck)",
               r.returncode != 0 and hit,
               "suite exit %d; the reach refusal pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m52_the_speller_keeps_the_letter_again():
    # rule C's first tiebreak inverted: the MORE-accidental neighbour wins — the old law's doubles return
    p, original, mutated = patch("engine/chord.mjs",
        "      if (cost(below) !== cost(above)) name = cost(below) < cost(above) ? below : above;   // fewest accidentals",
        "      if (cost(below) !== cost(above)) name = cost(below) > cost(above) ? below : above;   // MOST accidentals")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "spells D♭ on every bar of the staff" in r.stdout or "spell D♭ G♭ E B♭" in r.stdout
        record("the speller prefers the more-accidental neighbour (the doubles return)",
               r.returncode != 0 and hit,
               "suite exit %d; a rule-C pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 53
# 260929 (night 35): the hand-authored studies carry notepad-card.mjs's bytes
# VERBATIM (host-conformance's card-carrier pin, in the build's own
# assemblies). A word drifts in the metronome study's carried placeholder (its column head until 261012b) —
# the drift an "edit the copy, not the module" slip would make.
def m53_a_carried_card_drifts_in_a_hand_page():
    p, original, mutated = patch("site/studies/metronome/study.html",
        'placeholder="Type your session notes here in plain text."',   # repointed 261012b: the column head it patched is gone
        'placeholder="Type your session notes here in plain prose."')
    try:
        p.write_text(mutated)
        # no build(): the mutated file is not a build input; the gate is the engine's
        r = conformance()
        hit = "[metronome] carries hub/modules/notepad-card.mjs but its markup matches none of the build's assemblies" in (r.stdout + r.stderr)
        record("a carried card drifts one word in a hand-authored page",
               r.returncode != 0 and hit,
               "conformance exit %d; the card-carrier pin named the page and the card: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 54
# 260930 (night 36, v1.4): SHAPE carries chromaticity. The chromatic approach
# reverts to a circle — colour intact, silhouette gone — and the shape pin bites.
def m54_the_chromatic_approach_loses_its_shape():
    p, original, mutated = patch("hub/modules/field-board.mjs",
        "        if (ap.chromatic)\n          el(\"polygon\", { points: starburst(fx(ap.fret), fy(ap.string), 13 * 0.6), fill: \"none\",",
        "        if (false)\n          el(\"polygon\", { points: starburst(fx(ap.fret), fy(ap.string), 13 * 0.6), fill: \"none\",")
    try:
        p.write_text(mutated)
        build()
        r = suite()
        hit = "a CHROMATIC approach is a STARBURST" in r.stdout
        record("the chromatic approach loses its shape (a circle in the right colour)",
               r.returncode != 0 and hit,
               "suite exit %d; the shape pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutations 55–59
# 261006 (night 42, ruling 260907): WORDS. The family says what it costs; Grip and Free
# stop lying while bound. The licence for item 1 is thin — the clause must be a pure
# function of the family key — so the first mutation is the slide the ruling names:
# a fret smuggled into the sentence. The suite must fail AND name the sentence.
def m55_the_family_clause_reads_a_fret():
    p, original, mutated = patch("hub/modules/shape-motion.mjs",
        "  const cost = familyCostClause(cfg.families[0]);",
        "  const cost = familyCostClause(cfg.families[0]) && familyCostClause(cfg.families[0]) + (cfg.zone && cfg.zone.frets ? ` — this bar reached fret ${cfg.zone.frets[0]}` : \"\");")
    try:
        p.write_text(mutated)
        r = words()
        out = r.stdout + r.stderr
        hit = "VARIED across the corpus" in out and "this bar reached fret" in out
        record("the family clause reads a fret (the 08-21 slide) — a reporter returns",
               r.returncode != 0 and hit,
               "words exit %d; the corpus pin named the varying sentence: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m56_the_cost_clause_reaches_drop2():
    p, original, mutated = patch("hub/modules/shape-motion.mjs",
        "const FAMILY_COST = {\n  close:",
        "const FAMILY_COST = {\n  drop2: \"drop-2 voicings reach past a hand position — that is the shape, not a fit to find\",\n  close:")
    try:
        p.write_text(mutated)
        r = words()
        hit = "drop-2 fits a position" in (r.stdout + r.stderr) or "drop-2 says nothing" in (r.stdout + r.stderr)
        record("the cost clause is emitted for drop-2, which fits",
               r.returncode != 0 and hit,
               "words exit %d; the stated-only-when-true pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m57_the_bound_and_unbound_sentences_swap():
    p, original, mutated = patch("hub/modules/shape-motion.mjs",
        "export const placementDependency = (bound) => bound\n",
        "export const placementDependency = (bound) => !bound\n")
    try:
        p.write_text(mutated)
        r = words()
        hit_w = "the false sentence is gone" in (r.stdout + r.stderr) or "the dependency is stated" in (r.stdout + r.stderr)
        build()
        g = suite()
        hit_g = "does not say Grip and Free reach the same grip" in g.stdout or "still claims a release" in g.stdout
        record("the bound and unbound dependency sentences swap — the panel lies again, the other way",
               r.returncode != 0 and hit_w and g.returncode != 0 and hit_g,
               "words exit %d (%s); suite exit %d, the artifact's narration pin bit: %s" % (r.returncode, hit_w, g.returncode, hit_g))
    finally:
        p.write_text(original)


def m58_a_placement_site_drifts_from_the_source():
    p, original, mutated = patch("hub/modules/shape-motion.mjs",
        "        title: placementWords(p, bound) })),",
        "        title: p === \"free\" ? \"the grip chosen by smoothest voice-leading, anchor released\" : placementWords(p, bound) })),")
    try:
        p.write_text(mutated)
        r = words()
        out = r.stdout + r.stderr
        hit_w = "reads placementWords(p, bound)" in out or "is written ONCE" in out
        build()
        g = suite()
        hit_g = "the Free button's title is not the narration's Free words" in g.stdout
        record("the Free button's title is written by hand again — three sites, two sources",
               r.returncode != 0 and hit_w and g.returncode != 0 and hit_g,
               "words exit %d (%s); suite exit %d, rule-10 pin on the artifact: %s" % (r.returncode, hit_w, g.returncode, hit_g))
    finally:
        p.write_text(original)


def m59_the_set_and_zone_move_and_the_clause_does_not():
    """a POSITIVE mutation: it bites by staying GREEN. The panel's own defaults move to the
    high set and a placed, moved zone — nothing about the family changed, so the clause
    must not; the corpus pin must pass exactly as before."""
    p, original, mutated = patch("hub/modules/shape-motion.mjs",
        "    const cfg = { setIndex: 0, families:",
        "    const cfg = { setIndex: 2, families:")
    mutated = mutated.replace("      zone: null };", "      zone: { string: 4, frets: [6, 8, 9], bind: false } };", 1)
    assert mutated != original and "zone: { string: 4, frets: [6, 8, 9], bind: false } };" in mutated or PREFLIGHT["on"]
    try:
        p.write_text(mutated)
        r = words()
        record("a set change, a zone move and a bind release leave the family clause byte-identical (positive: green is the bite)",
               r.returncode == 0,
               "words exit %d — the clause did not move with the set, the zone or the bind" % r.returncode)
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutations 60–65
# 261007 (night 43): THE FAMILY'S CHART LINE — one module, data in. The dot is derived
# from the degree and painted from the one palette; an off-key root wears none; the
# sub-line exists only where the host has a reference and never repeats the chord's own
# symbol; the position owner is the host's, unchanged. The positive one: a spelling
# change must not change which chips get a dot.
def m60_the_off_key_root_wears_a_dot():
    p, original, mutated = patch("engine/chart-line.mjs",
        "      if (Number.isInteger(c.degree) && c.degree >= 0 && c.degree < FAM.length) {",
        "      if (true) {")
    try:
        p.write_text(mutated)
        r = chartline()
        hit_u = "off-key, no dot" in (r.stdout + r.stderr) or "three chips have a degree" in (r.stdout + r.stderr)
        build()
        g = suite()
        hit_g = "OFF-KEY and must wear NO dot" in g.stdout
        record("an off-key root wears a dot (the nearest degree's colour, or a lie)",
               r.returncode != 0 and hit_u and g.returncode != 0 and hit_g,
               "chart-line exit %d (%s); suite exit %d, the artifact's off-key pin bit: %s" % (r.returncode, hit_u, g.returncode, hit_g))
    finally:
        p.write_text(original)


def m61_the_dots_colour_comes_from_elsewhere():
    p, original, mutated = patch("engine/chart-line.mjs",
        "        dot.style.background = FAM_COLOR[FAM[c.degree]]; b.appendChild(dot);",
        "        dot.style.background = [\"#B82929\", \"#3C8B2F\", \"#2959A6\", \"#A9ABB4\", \"#212126\", \"#1CB8D1\", \"#D99A08\"][(c.degree + 1) % 7]; b.appendChild(dot);")
    try:
        p.write_text(mutated)
        r = chartline()
        hit_u = "the dot's colour IS the palette's" in (r.stdout + r.stderr)
        build()
        g = suite()
        hit_g = "is not the palette's" in g.stdout
        record("the dot's colour is taken from anywhere but FAM_COLOR[FAM[degree]] (a restated map, off by one)",
               r.returncode != 0 and hit_u and g.returncode != 0 and hit_g,
               "chart-line exit %d (%s); suite exit %d, the artifact's colour pin bit: %s" % (r.returncode, hit_u, g.returncode, hit_g))
    finally:
        p.write_text(original)


def m62_the_sub_line_repeats_the_chord():
    # item 3 undone: the composite's name is written even when it IS the chord's symbol —
    # "Bbmaj7 / I / Bbmaj7" on every bar of the boot étude, as Daniel's screenshot showed
    p, original, mutated = patch("hub/modules/timeline-strip.mjs",
        "            if (comp.name && comp.name !== c.symbol) chip.us = comp.name;",
        "            if (comp.name) chip.us = comp.name;")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the sub-line must be EMPTY (the composite IS the chord)" in g.stdout or "a sub-line name repeats its chip's symbol" in g.stdout
        record("the sub-line repeats the chord's own symbol again (item 3 undone)",
               g.returncode != 0 and hit,
               "suite exit %d; the root-reference pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m63_a_host_with_no_reference_gets_a_sub_line():
    # re-aimed 261008 (the 261006 ruling): the chip line reduces the roman now
    p, original, mutated = patch("hub/modules/chord-timeline.mjs",
        "          ({ symbol: s.symbol, degree: s.degree, roman: functionRoman(s.roman), beats: pat[k] })));",
        "          ({ symbol: s.symbol, degree: s.degree, roman: functionRoman(s.roman), beats: pat[k], us: s.rootName + \" over nothing\" })));")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "has no bass reference — no sub-line" in g.stdout or "no sub-line element at all" in g.stdout
        record("a host with no bass reference is given a sub-line (a reference invented to fill it)",
               g.returncode != 0 and hit,
               "suite exit %d; the no-reference pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m64_the_asking_strip_becomes_a_second_owner():
    # a §4.4 divergence with a timer on it: the tetradetudes strip quietly answers requests
    # itself on a page whose transport already owns the position
    p, original, mutated = patch("hub/modules/chord-timeline.mjs",
        "      if (m.request !== true && typeof m.index === \"number\") { step = m.index; render(); }",
        "      if (typeof m.index === \"number\") { step = m.index; render(); }   // answers requests too\n      if (m.request === true && typeof m.index === \"number\") { step = m.index; render(); }")
    try:
        p.write_text(mutated)
        r = chartline()
        hit = "ASKS — it must never answer or adopt a request" in (r.stdout + r.stderr)
        record("the position owner changed on a page that already has one (the asking strip answers)",
               r.returncode != 0 and hit,
               "chart-line/host exit %d; the ownership pin named the second owner: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m65_the_spelling_changes_and_the_dots_do_not():
    """a POSITIVE mutation: it bites by staying GREEN. The tetradetudes strip hands the
    module Multetudes' spelling of the roman instead of its own; the dots — derived from
    the degree, never the spelling — must not change, and the suite says so by passing
    every dot pin. (The gate's own KEEP pin on the spelling is the one line expected to
    move, so it is the one line excluded from the verdict.)"""
    # re-aimed 261008 (the 261006 ruling): the chip reduces through functionRoman now; the positive
    # mutation hands it the FULL roman back — the tags return, the dots must not move
    p, original, mutated = patch("hub/modules/chord-timeline.mjs",
        "          ({ symbol: s.symbol, degree: s.degree, roman: functionRoman(s.roman), beats: pat[k] })));",
        "          ({ symbol: s.symbol, degree: s.degree, roman: s.roman, beats: pat[k] })));")
    try:
        p.write_text(mutated)
        r = chartline()
        build()
        g = suite()
        fails = [l for l in g.stdout.splitlines() if l.startswith("FAIL")]
        only_spelling = all("still carries a quality tag" in l for l in fails)
        dots_ok = "eight diatonic chips, eight dots" not in g.stdout and "is not the palette's colour" not in g.stdout
        record("the roman's spelling changes and the dots do not (positive: green on every dot pin is the bite)",
               r.returncode == 0 and only_spelling and dots_ok,
               "chart-line exit %d; suite fails: %s — only the spelling pin moved: %s" % (r.returncode, [l[:80] for l in fails], only_spelling))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutations 66–67
# 261008 (injection 261006): a sentence that names a cause with zero instances must fail;
# the retracted reporter must not return to the bind control's title.
def m66_the_fallback_clause_returns():
    p, original, mutated = patch("hub/modules/shape-motion.mjs",
        # RE-ANCHORED night 85 (4A's bound sentence — it names the ties AND the bar no grip anchors)
        "mostly reach the same grip — they part where their two tie rules pick different anchored candidates, mostly in drop-3, and on a bar no grip anchors, where only ${PLACE_LABEL.grip} still pulls toward the zone — releasing",
        "mostly reach the same grip (a bar with no candidate on the zone excepted) — releasing")
    try:
        p.write_text(mutated)
        r = words()
        hit = "a cause with zero instances" in (r.stdout + r.stderr)
        record("the parenthetical names the empty-pool fallback again — a cause that measures zero",
               r.returncode != 0 and hit,
               "words exit %d; the corpus pin named the zero-instance cause: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m67_the_box_says_so_again():
    p, original, mutated = patch("hub/modules/fretboard-stage.mjs",
        "leaves the zone — the readout says so. Released,",   # re-anchored night 85: the READOUT names the bar; the box never reports
        "leaves the zone and the box says so. Released,")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the bind title reports, dates itself, or quotes its caption" in g.stdout
        record("the bind title claims the box reports (the 2026-08-21 retraction, contradicted by a tooltip)",
               g.returncode != 0 and hit,
               "suite exit %d; the title pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutations 68–71
# 261008c: the roman names the TRIAD — case for the third, ° or + for the fifth.
def m68_the_plus_drops_from_the_reduction():
    p, original, mutated = patch("engine/roman.mjs",
        '  return m[0] + (/^[ø°o]/.test(tag) ? "°" : /^\\+/.test(tag) ? "+" : "");',
        '  return m[0] + (/^[ø°o]/.test(tag) ? "°" : "");')
    try:
        p.write_text(mutated)
        r = romans()
        out = r.stdout + r.stderr
        # the module's own load-time self-check refuses first ("III+7 → III+"), before any test sentence prints
        hit = "the augmented fifth keeps its +" in out or "Ebmaj7#5" in out or "III+7 → III+" in out
        record("the + drops from the reduction — Ebmaj7#5 reads III, a major triad, again",
               r.returncode != 0 and hit,
               "romans exit %d; the pin named the augmented chord: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m69_the_fifth_reads_only_under_a_minor_third_again():
    p, original, mutated = patch("engine/progression.mjs",
        '    return (third === 3 ? base.toLowerCase() : base) + (fifth === 6 ? "°" : fifth === 8 ? "+" : "");',
        '    return (third === 3 ? base.toLowerCase() : base) + (third === 3 && fifth === 6 ? "°" : "");')
    try:
        p.write_text(mutated)
        r = romans()
        out = r.stdout + r.stderr
        hit = "III+" in out
        record("the fifth's reading is conditional on the third again (progression.mjs's old line)",
               r.returncode != 0 and hit,
               "romans exit %d; the agreement or the chip-line pin named III+: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m70_the_degree_and_plus_swap():
    p, original, mutated = patch("engine/progression.mjs",
        '(fifth === 6 ? "°" : fifth === 8 ? "+" : "")',
        '(fifth === 6 ? "+" : fifth === 8 ? "°" : "")')
    try:
        p.write_text(mutated)
        r = romans()
        out = r.stdout + r.stderr
        hit = "vii" in out and ("III+" in out or "°" in out)
        record("° and + swapped — the diminished wears the augmented's mark",
               r.returncode != 0 and hit,
               "romans exit %d; the pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m71_a_perfect_fifth_gains_no_mark():
    """POSITIVE: the two fifth checks change places — semantically the same line; a perfect
    fifth gains no mark, and every roman pin stays green. Green is the bite."""
    p, original, mutated = patch("engine/progression.mjs",
        '(fifth === 6 ? "°" : fifth === 8 ? "+" : "")',
        '(fifth === 8 ? "+" : fifth === 6 ? "°" : "")')
    try:
        p.write_text(mutated)
        r = romans()
        record("a chord with a perfect fifth gains no mark (positive: the checks reordered, every roman pin green)",
               r.returncode == 0,
               "romans exit %d" % r.returncode)
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutation 72
# 261009 (night 45): the struck colour function returns to a published page — one approach
# painted by the raw hex again. The sweep is BY VALUE; the pin on the artifact must bite.
def m72_violet_returns_to_a_published_page():
    p, original, mutated = patch("site/studies/triadetudes/study.html",
        '      const col=chrom?chromaticColour(ev.midi):FAM_COLOR[ivlOf(((ev.midi%12)+12)%12,ref,ch.q).fam];\n      if(chrom) el("polygon",{points:starburst(fx(ev.fret),fy(ev.string),14*0.6),fill:"#fff",',
        '      const col=chrom?"#" + ["78", "47", "A8"].join(""):FAM_COLOR[ivlOf(((ev.midi%12)+12)%12,ref,ch.q).fam];\n      if(chrom) el("polygon",{points:starburst(fx(ev.fret),fy(ev.string),14*0.6),fill:"#fff",')
    try:
        # the value must be ON THE PAGE for the pin to see it — the join above keeps THIS file sweep-clean
        p.write_text(mutated.replace('"#" + ["78", "47", "A8"].join("")', '"#' + "7847" + 'A8"'))
        r = conformance()
        hit = "paints by the struck v1.3 rule" in (r.stdout + r.stderr)
        record("the struck violet returns to a published page (one approach painted by the raw hex)",
               r.returncode != 0 and hit,
               "conformance exit %d; the by-value pin named the page: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


# ---------------------------------------------------------------- mutations 73–75
# 261009 (night 47, alternate tunings item 2): the crossing refusal gone; a second table for the
# name; a board that builds its field WITHOUT the tuning — the neck draws drop D, the ear sounds
# standard, the plausible wrong answer this feature can produce.
def m73_the_crossing_is_no_longer_refused():
    p, original, mutated = patch("engine/tunings.mjs",
        "    if (dir > 0 ? midi >= nm : midi <= nm)\n      return { ok: false, reason:",
        "    if (false)\n      return { ok: false, reason:")
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/tunings.test.mjs")
        hit = "names the neighbour" in (r.stdout + r.stderr) or "crossing refusal" in (r.stdout + r.stderr) or r.returncode != 0
        record("a crossing step is no longer refused — the throw is reached one layer down",
               r.returncode != 0 and hit,
               "tunings exit %d; the refusal pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m74_the_row_names_itself_from_a_second_list():
    p, original, mutated = patch("hub/modules/field-board.mjs",
        "      const current = nameOf(cfg.tuning), reading = readTuning(cfg.tuning), said = describeTuning(cfg.tuning);",
        "      const current = (totalOffsets(cfg.tuning)[6] === -2 && totalOffsets(cfg.tuning)[1] === -2) ? \"DADGAD\" : nameOf(cfg.tuning), reading = readTuning(cfg.tuning), said = describeTuning(cfg.tuning);   // a second reading")
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/tunings.test.mjs")
        hit = "second table" in (r.stdout + r.stderr)
        record("the row names itself from a second list (DADGAD spelled in a board)",
               r.returncode != 0 and hit,
               "tunings exit %d; the one-table pin named the board: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m75_the_walk_sounds_standard_under_drop_D():
    # the walk builds its field without the tuning: the neck draws drop D, the ear sounds standard
    p, original, mutated = patch("hub/modules/etude-walk.mjs",
        "      const fld = field({ key: cfg.key, scale: cfg.scale, tuning: cfg.tuning,   // the tuning is the field's fact (night 47)",
        "      const fld = field({ key: cfg.key, scale: cfg.scale,")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the neck and the ear disagree" in g.stdout
        record("the walk sounds standard under drop D (its field built without the tuning) — the neck and the ear disagree",
               g.returncode != 0 and hit,
               "suite exit %d; the ear gate bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m76_the_global_step_clamps():
    # a refused global step moves the five strings that can and skips the sixth — the clamp the injection forbids
    p, original, mutated = patch("engine/tunings.mjs",
        "  const r = canStepAll(tuning, dir);\n  if (!r.ok) throw new Error(`tunings: refused — ${r.reason}`);\n  const t = totalOffsets(tuning);\n  for (const s of STRINGS) t[s] += dir;",
        "  const t = totalOffsets(tuning);\n  for (const s of STRINGS) t[s] = Math.max(-TUNING_RANGE, Math.min(TUNING_RANGE, t[s] + dir));   // clamped")
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/tunings.test.mjs")
        hit = "refused whole" in (r.stdout + r.stderr) or "transposes as a unit" in (r.stdout + r.stderr)
        record("the global step clamps — five strings move and the sixth is skipped",
               r.returncode != 0 and hit, "tunings exit %d; the whole-move pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m77_shape_is_read_before_exact():
    # the reading checks SHAPE first: open D and open E share a shape, so one of them is named wrongly
    p, original, mutated = patch("engine/tunings.mjs",
        "  const exact = nameOf(tuning);\n  if (exact !== null) return { name: exact, shift: 0 };\n  const t = totalOffsets(tuning), shape = shapeOf(t);",
        "  const t = totalOffsets(tuning), shape = shapeOf(t);   // shape first")
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/tunings.test.mjs")
        out = r.stdout + r.stderr
        hit = ("open E" in out and "open D" in out) and ("exact" in out)
        record("the reading checks shape before exact — open D / open E collide",
               r.returncode != 0 and hit, "tunings exit %d; the pin named the open D / open E pair: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m78_a_second_spelling_override_creeps_in():
    # a second per-string spelling added quietly (open G's sixth string) — a NEW DECISION must arrive as one
    p, original, mutated = patch("engine/tunings.mjs",
        '  { name: "open G",      offsets: { 6: -2, 5: -2, 1: -2 } },',
        '  { name: "open G",      offsets: { 6: -2, 5: -2, 1: -2 }, spell: { 6: "D" } },')
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/tunings.test.mjs")
        out = r.stdout + r.stderr
        hit = "open G" in out and ("second" in out or "new decision" in out.lower() or "not ruled" in out)
        record("a second spelling override creeps into the table (open G)",
               r.returncode != 0 and hit, "tunings exit %d; the count pin named the tuning: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m79_the_snapshot_strips_the_tuning_again():
    # the field report's exact line: the export describes the étude AS IF IN STANDARD
    # re-anchored 261052 (night 83): the record absorbs whole messages less what it EXCLUDES by name — so the tuning
    # stripped from the snapshot is the tuning named as excluded (re-anchored 261024 and 261013 before that)
    p, original, mutated = patch("hub/etude-record.mjs",
        '    dyad: "derived — the object\'s legacy alias (night 59)",\n',
        '    dyad: "derived — the object\'s legacy alias (night 59)",\n    tuning: "(the tuning stripped again)",\n')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the file carries no tuning" in g.stdout or "as if in standard" in g.stdout
        record("the snapshot strips the tuning again — the exported étude reads as if in standard (the 261010 field report)",
               g.returncode != 0 and hit, "suite exit %d; the round-trip pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m80_the_parser_passes_a_crossed_tuning_through():
    # the file's door stops refusing: a malformed map is carried as an unknown key would be — survival, not agreement
    p, original, mutated = patch("engine/atchart.mjs",
        '  try { opensOf(m); } catch (e) { throw new Error("tuning: " + String(e.message || e).replace(/^field: /, "")); }',
        '  // (well-formedness not checked)')
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/atchart.test.mjs")
        hit = "REFUSED BY NAME" in (r.stdout + r.stderr)
        record("the parser passes a malformed tuning through — a crossing, a bad string, an offset outside the window all load",
               r.returncode != 0 and hit, "atchart exit %d; the refusal pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m81_the_shared_form_drops_the_tuning():
    # tuning no longer travels between doors: the vocabulary has it, the door's map does not
    p, original, mutated = patch("hub/modules/notepad-card.mjs",
        "              if (Object.keys(t).length) out.tuning = t;",
        "              // (tuning not mapped)")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "shared form" in g.stdout and "tuning" in g.stdout
        record("the door's shared map drops the tuning — a DADGAD note arrives in another door as standard",
               g.returncode != 0 and hit, "suite exit %d; the shared-tuning pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m82_the_predicate_ignores_the_gamut():
    # materialIn offers the whole field whatever the gamut says — the omitted degrees come back into the material
    p, original, mutated = patch("engine/position.mjs",
        "export const inGamut = (gamut, keyDeg) => gamut == null || gamut.includes(keyDeg + 1);",
        "export const inGamut = (gamut, keyDeg) => true;   // (the gamut ignored)")
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/gamut.test.mjs")
        hit = "narrows" in (r.stdout + r.stderr) or "the same notes, filtered" in (r.stdout + r.stderr)
        record("the predicate ignores the gamut — the window offers the whole field", r.returncode != 0 and hit,
               "gamut exit %d; the filter pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m83_the_pentatonic_rule_admits_a_semitone():
    # the anhemitonic rule stops refusing: harmonic minor gains pentatonics, major gains more than four
    p, original, mutated = patch("engine/gamut.mjs",
        "  const semitone = (a, b) => { const d = ((pcs[b] - pcs[a]) % 12 + 12) % 12; return d === 1 || d === 11; };",
        "  const semitone = (a, b) => false;   // (no semitone refused)")
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/gamut.test.mjs")
        out = r.stdout + r.stderr
        hit = "4 / 4 / 0" in out or "harm" in out
        record("the pentatonic rule admits a semitone — harmonic minor holds pentatonics it cannot", r.returncode != 0 and hit,
               "gamut exit %d; the count pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m84_a_restored_etude_acquires_a_gamut():
    # the notepad's restore no longer says "absent means the whole field": a pre-tonight étude keeps whatever gamut is live
    p, original, mutated = patch("hub/etude-record.mjs",   # re-anchored 261052 (night 83): the restore moved into the record
        '      announce(doc, CONFIG_CHANGED, { ...config, gamut: "gamut" in config ? config.gamut : null });',
        "      announce(doc, CONFIG_CHANGED, config);")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "WHOLE FIELD, acquiring no gamut" in g.stdout
        record("a pre-tonight étude restores and keeps the live gamut — absent no longer means the whole field", g.returncode != 0 and hit,
               "suite exit %d; the restore pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m85_the_omitted_role_places_quietly():
    # a role the gamut omits is no longer named on the face — three notes drawn and called a tetrad.
    # RE-TARGETED night 60 (rule 7): the chord-mode sentence ("the R of Cmaj7 is outside the gamut") is unreachable
    # once the Gamut is live only at Object = scale — a gamut and a chord object never meet on the face — and so is
    # the emptied-window sentence (under a scale the window spans the octave). Both stay in field-board.mjs,
    # untouched tonight, for night 61 to retire by name. The species — the gamut's effect on the neck, never quietly
    # lost — survives where the neck READS the gamut: the offer is narrowed by it (night 48's own line). Forget it,
    # and the neck draws the whole field under a pentatonic; the night-48 pins for the selection under a scale bite.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        "      const pool = materialIn(pos, run.strings, fld, cfg.gamut);   // the gamut narrows the offer (night 48)",
        "      const pool = materialIn(pos, run.strings, fld, null);   // (the gamut forgotten by the neck)")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the selection under a scale must be the pentatonic's notes" in g.stdout or "draws that degree alone" in g.stdout
        record("the neck forgets the gamut — the whole field offered under a pentatonic, the omitted notes drawn as material", g.returncode != 0 and hit,
               "suite exit %d; the narrowing pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m86_the_figure_reports_the_consequence_again():
    # the resolver stops reaching the placement's drop: "this selection carries no 5th" while the 5 sits on the string
    p, original, mutated = patch("engine/selection.mjs",
        "        if (ab && Array.isArray(ab.dropped) && ab.dropped.includes(tok))\n          return { order: null, err: droppedRoleSentence(tok === \"R\" ? 1 : Number(tok), ab) };",
        "        // (the drop not reached)")
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/selection.test.mjs")
        hit = "consequence as the cause" in (r.stdout + r.stderr)
        record("the figure reports the consequence as the cause again — 'carries no 5th' with the 5 on the string",
               r.returncode != 0 and hit, "selection exit %d; the cause-and-escape pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m87_the_whole_field_option_goes_dark():
    # the lighting predicate forgets that null contains every degree: the first option is dark in the state it represents.
    # RE-TARGETED night 60 (rule 7), twice: with a SINGLE select the first option cannot go dark — a select with no option
    # marked shows its first, and the first is the whole field (m87's first re-target, "null equals nothing", ran and
    # did NOT bite for exactly that reason: bite-n60-singles-0913.log). The species survives inverted: the whole-field
    # option shows while the gamut is a SET — an unnamed set (built on the chips) not appended by its own letters leaves
    # nothing to match, and the browser shows the whole field over a gamut of four. The letters pin must bite.
    p, original, mutated = patch("hub/modules/harmony-card.mjs",
        "        if (!matched && cfg.gamut) {",
        "        if (false) {   // (the unnamed set not shown — the whole field stands in for it)")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the dropdown shows the set by its own letters" in g.stdout
        record("the whole-field option shows over a set no option names — the dropdown lies while the gamut is four degrees",
               g.returncode != 0 and hit, "suite exit %d; the letters pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m88_a_member_reaches_the_neck_without_its_role():
    # the supply forgets the membership flag: an off-field note reaches the neck without a role — the guard must throw
    p, original, mutated = patch("engine/selection.mjs",
        "        out.push({ string: s, fret, midi, deg: null, keyDeg: -1, role: t.role, member: true, chromatic: true, name: t.name });   // `name`: the chord's own spelling (B♭, not A♯)",
        "        out.push({ string: s, fret, midi, deg: null, keyDeg: -1, role: t.role, name: t.name });   // (no membership)")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "without a role" in g.stdout and "CR-1" in g.stdout
        record("a chord-supplied tone reaches the neck without its role — the guard throws, naming the missing role",
               g.returncode != 0 and hit, "suite exit %d; the guard bit by name: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m89_the_supply_reads_standard_tuning():
    # the chord's supply computes frets from the module's default instead of the field's opens: drop D draws the b7 two frets wrong
    p, original, mutated = patch("engine/selection.mjs",
        "        const midi = fld.opens[s] + fret;\n        if (mod12(midi) !== mod12(t.pc)) continue;",
        "        const midi = OPEN_MIDI[s] + fret;\n        if (mod12(midi) !== mod12(t.pc)) continue;")
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/selection.test.mjs", "engine/tests/tuning.test.mjs")
        hit = "never standard" in (r.stdout + r.stderr) or "reads the constant as THE tuning" in (r.stdout + r.stderr) or "OPEN_MIDI is not defined" in (r.stdout + r.stderr)
        record("the chord's supply reads standard tuning — drop D places the b7 two frets wrong",
               r.returncode != 0 and hit, "engine exit %d; the tuning pin bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m90_the_field_cannot_carry_it_returns():
    # the neck's sentence reverts to the half-false one
    p, original, mutated = patch("hub/modules/field-board.mjs",
        "          parts.push(chordSuppliedSentence(labels, cur.symbol));",
        "          parts.push(`the ${cur.offKey.join(\" and \")} of ${cur.symbol} is not in the key — the field cannot carry it`);")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the neck's sentence" in g.stdout or "half-false sentence" in g.stdout
        record("'the field cannot carry it' returns to the neck — half-false under role A",
               g.returncode != 0 and hit, "suite exit %d; the sentence pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m91_an_overlay_returns_to_the_chart_line():
    # night 55: something floats over the scroller's right end again — the shape of the deleted mini
    # (position:absolute, top right, z-index 5, the mini's own 122 × 22) — and the last chord of a long
    # progression is covered. The gate asserts at the last chip's own centre, both widths; it must bite.
    p, original, mutated = patch("hub/modules/timeline-strip.mjs",
        '  styles: chartLineStyles("#tlScroll", { subline: true }),',
        '  styles: chartLineStyles("#tlScroll", { subline: true }) + `#tlScroll::after{content:"";position:absolute;top:8px;right:12px;width:122px;height:22px;z-index:5;background:#fff}`,')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "is fully visible" in g.stdout or "floats over the scroller" in g.stdout
        record("an overlay returns to the chart line's right end — the last chord is covered again",
               g.returncode != 0 and hit, "suite exit %d; the last-chip pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m92_the_cap_returns_under_line():
    # night 56: the placement's cap forgets the ruling — a line is capped at its stored value again (three on a
    # string): Daniel's case draws three, the 5 leaves, the figure refuses. The engine test AND the gate must bite.
    p, original, mutated = patch("engine/selection.mjs",
        "  return notesPer === 1 ? 1 : UNCAPPED;",
        "  return notesPer;   // (the cap binds every placement again)")
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/selection.test.mjs")
        eng = r.returncode != 0 and "NIGHT 56" in (r.stdout + r.stderr)
        build()
        g = suite()
        hit = "a line is uncapped" in g.stdout or "the refusal is no longer reached" in g.stdout
        record("the cap returns under a line — three on the string, the 5 dropped, the figure refused again",
               eng and g.returncode != 0 and hit, "engine bit: %s; suite exit %d; the line pin bit: %s" % (eng, g.returncode, hit))
    finally:
        p.write_text(original)

def m93_the_snapshot_allowlist_forgets_the_new_settings():
    # night 57: the field board's CONFIG allowlist — the list that lost the tuning once — drops the two new
    # settings: the cold page's restore no longer brings the sounded bass or the pad. The gate's cold-page pin must bite.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        '"movement", "bass", "sounded", "pad", "source",',
        '"movement", "bass", "source",')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "restored into a cold page" in g.stdout or "the cold page says both" in g.stdout
        record("the snapshot allowlist forgets the sounded bass and the pad — a cold restore loses both",
               g.returncode != 0 and hit, "suite exit %d; the cold-page pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m94_the_sounded_bass_needs_a_string_again():
    # night 57: the walk couples the sounded bass to the reference's FRETTED note again — silent wherever the
    # reference is refused, which is the six-string set, which is the whole point. Item 1's proof must bite.
    p, original, mutated = patch("hub/modules/etude-walk.mjs",
        "        if (sb.pc != null) soundedMidi = bassSeat(Math.min(...sel.map((x) => x.midi)), sb.pc);",
        "        if (sb.pc != null && refMidi != null) soundedMidi = bassSeat(Math.min(...sel.map((x) => x.midi)), sb.pc);   // (coupled to the fretted reference again)")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "ITEM 1's PROOF" in g.stdout
        record("the sounded bass needs a fretted reference again — silent on the six-string set",
               g.returncode != 0 and hit, "suite exit %d; item 1's proof bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m95_a_mixer_row_returns_to_the_transport_card():
    # night 58: a level row sneaks back into the Transport card's markup — the clock carries a mixer row again.
    # The family constant (host-conformance, static, all six pages) and the door gate's DOM pin must both bite.
    p, original, mutated = patch("hub/modules/transport-card.mjs",
        '  <div class="clpsum">The étude\'s walk — Play joins the grid at the next bar.</div>',
        '  <div class="bpmrow"><span class="trLab">a level that came back</span><input type="range" min="0" max="100" value="100"></div>\n  <div class="clpsum">The étude\'s walk — Play joins the grid at the next bar.</div>')
    # night 77 (ruling 261037 §1): the published page is RESTORED TO ITS OWN BYTES afterwards — it was restored by copying
    # a rebuild over it, which equals the page only when the tree equals what was published
    published = REPO / "site/studies/tetradetudes/study.html"
    published_bytes = published.read_bytes()
    try:
        p.write_text(mutated)
        build()
        import shutil
        shutil.copyfile(str(REPO / "hub/build/tetradetudes.html"), str(published))   # the static pin reads the published page
        r = sh("node", "--test", "engine/tests/host-conformance.test.mjs")
        stat = r.returncode != 0 and "row groups" in (r.stdout + r.stderr)
        g = suite()
        hit = "the transport card renders" in g.stdout
        record("a mixer row returns to the Transport card — four rows where the clock is three",
               stat and g.returncode != 0 and hit, "constant bit: %s; suite exit %d; the DOM pin bit: %s" % (stat, g.returncode, hit))
    finally:
        p.write_text(original)
        build()
        published.write_bytes(published_bytes)

def m96_the_derivation_forgets_the_presets():
    # night 59: objectOf forgets that a preset's own default names it — R,3,7 comes back as a tetrad narrowed to three,
    # 3,7 as a tetrad narrowed to two. The engine test AND the gate's derivation cases must bite.
    p, original, mutated = patch("engine/selection.mjs",
        '  for (const preset of ["dyad", "shell"]) if (same(sorted, [...defaultPick(preset)].sort((a, b) => a - b))) return preset;',
        '  // (the presets forgotten)')
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/selection.test.mjs")
        eng = r.returncode != 0 and "NIGHT 59" in (r.stdout + r.stderr)
        build()
        g = suite()
        hit = "names a shell" in g.stdout or "names a dyad" in g.stdout
        record("the derivation forgets the presets — R,3,7 is no longer a shell, 3,7 no longer a dyad",
               eng and g.returncode != 0 and hit, "engine bit: %s; suite exit %d; the derivation pin bit: %s" % (eng, g.returncode, hit))
    finally:
        p.write_text(original)


def m98_a_chip_hue_follows_lit_ness():
    # night 60: lit-ness leaks into the HUE — an unlit chip goes silver. Golden rule 8; the palette pin must bite.
    p, original, mutated = patch("hub/modules/harmony-card.mjs",
        '        b.dataset.lit = String(isLit); b.dataset.pick = String(isScale);',
        '        b.dataset.lit = String(isLit); b.dataset.pick = String(isScale); b.style.background = isLit ? FAM_COLOR[fam] : "#A9ABB4";   // (a hue for a state)')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "wear the neck legend's seven colours" in g.stdout or "never hue" in g.stdout
        record("a chip's hue follows its lit-ness — an unlit chip goes silver, and silver is the 4th",
               g.returncode != 0 and hit, "suite exit %d; the hue pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m99_the_dropped_gamut_goes_unsaid():
    # night 60: a saved gamut with a chord object is dropped SILENTLY on restore — the removal CLAUDE.md forbids. The sentence pin must bite.
    p, original, mutated = patch("hub/modules/harmony-card.mjs",
        '        dropped = { letters: letterOfGamut(cfg.gamut), saved: "gamut" in m };',
        '        dropped = null;   // (dropped without a word)')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "says so once, in night 59's vocabulary" in g.stdout
        record("the dropped gamut goes unsaid — a restore removes it without a word",
               g.returncode != 0 and hit, "suite exit %d; the sentence pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m100_the_derivation_skips_a_null_pick():
    # night 60 (the night-59 defect, re-armed): the card derives the object only from an ARRAY of tones — a saved scale
    # étude (tones null) restores as whatever the page was under. The scale-restore pin must bite.
    # re-anchored night 64: the derivation crossed to Progression with the object
    p, original, mutated = patch("hub/modules/progression-card.mjs",
        '      if ("tones" in m || "dyad" in m) {\n        const derived = objectOf(tonePick(cfg));',
        '      if (("tones" in m || "dyad" in m) && Array.isArray(tonePick(cfg))) {   // (null skipped again)\n        const derived = objectOf(tonePick(cfg));')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "restores as the scale it is" in g.stdout
        record("the derivation skips a null pick — a saved scale étude restores as the chord the page was under",
               g.returncode != 0 and hit, "suite exit %d; the scale-restore pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m101_the_emptied_window_goes_unsaid():
    # night 61: the gamut's REACHABLE absence — a window the gamut empties at a string's end — stops being said; the
    # neck draws nothing and says nothing. The night-61 pin at the string's end must bite.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        '        if (!pool.length) gm.push("the gamut leaves nothing in this window");',
        "        // (the emptied window not said)")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "EMPTIES it, and the neck says so" in g.stdout
        record("the emptied window goes unsaid — the neck draws nothing at the string's end and says nothing",
               g.returncode != 0 and hit, "suite exit %d; the end-window pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m102_the_dropped_gamut_never_reaches_the_neck():
    # night 61: the card drops a restored gamut under a chord but no longer ANNOUNCES the drop — the neck keeps the gamut
    # the card let go (§4.4's silent divergence: the chord partial, "outside the gamut" painted). The face pin must bite.
    p, original, mutated = patch("hub/modules/harmony-card.mjs",
        "        announceAfter(d, CONFIG_CHANGED, { gamut: null });",
        "        // (the drop kept to the card)")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "say nothing of a gamut" in g.stdout or "draws Cmaj7 WHOLE" in g.stdout
        record("the dropped gamut never reaches the neck — the card lets it go and the neck keeps narrowing by it",
               g.returncode != 0 and hit, "suite exit %d; the face pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m103_a_correction_lands_inside_the_dispatch_again():
    # night 61: the card's corrections go back to being announced from INSIDE its listener — the readout hears them
    # before the message they correct and keeps the stale value (the dyad over a triad; the dropped gamut). Both face pins must bite.
    # re-anchored night 64: the deferred correction is the bus's one helper now (two cards use it)
    p, original, mutated = patch("hub/bus.mjs",
        "  doc.defaultView.queueMicrotask(() => announce(doc, name, detail));",
        "  announce(doc, name, detail);   // (inside the dispatch again)")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "never the stale saved word" in g.stdout or "say nothing of a gamut" in g.stdout
        record("a correction lands inside the dispatch again — the readout keeps the stale object and the dropped gamut",
               g.returncode != 0 and hit, "suite exit %d; the face pins bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m104_the_mixer_loses_its_view():
    # night 62: the mixer strip's mount of the mini (the seventh view) is gone — the seat is empty; the agreement pin (both views) must bite.
    p, original, mutated = patch("hub/modules/mixer-strip.mjs",
        '    mountMini(ctx, byId("mxMini"));',
        '    // (no view at the mixer)')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "carries a view of the transport" in g.stdout or "both views read stopped before" in g.stdout
        record("the mixer loses its view — the seat is empty and the two views cannot agree",
               g.returncode != 0 and hit, "suite exit %d; the mixer-view pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m105_the_neck_mini_shrinks_the_readout_at_390():
    # night 62: the neck's own stacking rule goes — the shell's grid seats the mini BESIDE the readout at phone width,
    # the readout shrinking to its ellipsis and the title taking its own row. The 390 stack pin must bite.
    # (first form removed only the mini's own-row rule and did NOT bite — the neck's other three rules still held the
    #  readout on the title's row and the shell dropped the mini to the next row; the whole block is the mutation)
    # RE-TARGETED night 63: the stack lives in the shell's readhead grammar now (every board with a mini); the mutation
    # puts the mini back beside the readout there — the neck's 390 pin (and the 260920 chord-whole pin) must bite.
    # (a mutation of the mini's own row rule did NOT bite: at 390 a 158 px cluster never fits beside a ≥140 px box in a
    #  266 px header, so it wraps by geometry. The shrink the grammar guards against is the BOX's floor — remove it and
    #  the box shrinks to sit beside the mini, the chord clipped: the neck's stack pin and the chord-whole pin bite.)
    p, original, mutated = patch("hub/tools/build.mjs",
        "  .board .bh.readhead .readbox{flex:1 1 140px}",
        "  .board .bh.readhead .readbox{flex:1 1 0;min-width:0}   /* (no floor — the box shrinks beside the mini) */")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "13 px is not a seat" in g.stdout or "shrinks for nothing" in g.stdout or "the chord whole" in g.stdout
        record("the neck's mini shrinks the readout at 390 — beside it instead of below it",
               g.returncode != 0 and hit, "suite exit %d; the stack pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m106_the_repeat_button_loses_its_name():
    # injection 261014c: the glyph-only repeat button loses its name. FOUND (bite-m106b, doors-m106-probe-0914.log): axe does
    # NOT fail a button whose only content is an emoji — a glyph is text to the button-name rule — and `title` is a name
    # too; so the injection's premise ("axe will say so") holds for a bare slider, not for a text glyph. What holds the
    # explicit word on this button is the gate's own name pin (a glyph with a NAME — the aria-label). The mutation removes
    # both attributes; the pin must bite.
    # re-anchored night 64 (ruling 261015): the clock-row button went; the name lives on the mini's repeat, in every host
    p, original, mutated = patch("hub/mini.mjs",
        '      b.setAttribute("aria-label", title); b.setAttribute("aria-pressed", "false"); b.hidden = true;',
        '      b.setAttribute("aria-pressed", "false"); b.hidden = true;   // (nameless)')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "is VISIBLE, named" in g.stdout or "named, with its state" in g.stdout
        record("the repeat button loses its name — a glyph alone, nothing for a reader to read",
               g.returncode != 0 and hit, "suite exit %d; the name pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m107_the_mini_keeps_repeat_to_itself():
    # night 63: a mini's repeat toggles a PRIVATE copy — painted on its own button, announced to no one. The fork
    # night 55 deleted, arriving as state: the agreement pin (every view reads it) must bite.
    p, original, mutated = patch("hub/mini.mjs",
        '      else if (role === "repeat") announce(d, CONFIG_CHANGED, { repeat: !repeat });',
        '      else if (role === "repeat") { repeat = !repeat; sync(); }   // (kept to itself)')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "EVERY view and the neck's own button read ON" in g.stdout
        record("the mini keeps repeat to itself — one view toggles, the others and the walk never hear",
               g.returncode != 0 and hit, "suite exit %d; the agreement pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m108_the_mini_stops_hearing_repeat():
    # night 63: the mini no longer reads repeat from CONFIG — the neck's own button toggles and no view follows, and a
    # late-mounted view would boot blind. The agreement pin (off at the neck's button, every view off) must bite.
    p, original, mutated = patch("hub/mini.mjs",
        '    if (m && typeof m.repeat === "boolean") { repeat = m.repeat; sync(); }',
        '    // (repeat unheard)')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        # night 64's close: a deaf mini never SHOWS repeat, and the 260913 walk-repeat leg (which runs first) names that
        # instead of hanging on the click — its line is the bite this mutation reaches first.
        hit = "every view reads OFF" in g.stdout or "EVERY view and the neck's own button read ON" in g.stdout or "is VISIBLE, named" in g.stdout \
            or "HIDES repeat" in g.stdout
        record("the mini stops hearing repeat — the neck toggles and no view follows",
               g.returncode != 0 and hit, "suite exit %d; the agreement pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m109_typing_roles_under_a_scale_stays_scale():
    # night 64 (ruled §3b): typed roles no longer leave scale — the derived object is thrown away under a scale. The exit pin
    # must bite. FIRST FORM (the handler alone) did NOT bite: the card's own listener re-derives the object from the announced
    # tones and corrects it — the exit is enforced at two sites, so the mutation closes both.
    p, original, mutated = patch("hub/modules/progression-card.mjs",
        "      cfg = { ...cfg, tones: pick, object: derived }; push();   // the object is the name the tones make",
        '      cfg = { ...cfg, tones: pick, object: cfg.object === "scale" ? "scale" : derived }; push();   // (no exit from scale)')
    p2, original2, mutated2 = patch("hub/modules/progression-card.mjs",
        "        if (derived !== cfg.object) {\n          if (\"object\" in m && m.object !== derived && m.object !== \"scale\") migrated = { saved: m.object, derived };",
        "        if (derived !== cfg.object && cfg.object !== \"scale\") {   // (a scale never re-derives)\n          if (\"object\" in m && m.object !== derived && m.object !== \"scale\") migrated = { saved: m.object, derived };")
    try:
        p.write_text(mutated); p.write_text(p.read_text().replace(original2[original2.index("        if (derived !== cfg.object) {"):original2.index("        if (derived !== cfg.object) {") + len("        if (derived !== cfg.object) {\n          if (\"object\" in m && m.object !== derived && m.object !== \"scale\") migrated = { saved: m.object, derived };")], "        if (derived !== cfg.object && cfg.object !== \"scale\") {   // (a scale never re-derives)\n          if (\"object\" in m && m.object !== derived && m.object !== \"scale\") migrated = { saved: m.object, derived };"))
        build()
        g = suite()
        hit = "derives the object and LEAVES scale" in g.stdout
        record("typing roles under a scale stays scale — the ruled exit is gone",
               g.returncode != 0 and hit, "suite exit %d; the exit pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m110_the_neck_transport_slides_again():
    # injection 261015: the neck's mini goes back before the header's spacer — it sits after the readout and slides with its text.
    # re-anchored 261024b (night 67): the clock now sits between the spacer and the mini, so the mutation removes the
    # spacer — the clock and the transport then pack against the readout and slide with its text.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        '<span class="headspace"></span>',
        '')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "does not slide with the readout" in g.stdout or "sits at the RIGHT of its header" in g.stdout
        record("the neck's transport slides again — seated after the readout, its place a function of the chord's name",
               g.returncode != 0 and hit, "suite exit %d; the position pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m111_the_motif_rail_goes_nameless_again():
    # night 65: the rail loses its name — a bare chevron again, the motif's parts with no whole. The rail-name pin must bite.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        '<span class="fd-railname" id="fdRailName">Motif</span>',
        '<span class="fd-railname" id="fdRailName"></span>')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the neck's rail is headed Motif" in g.stdout
        record("the motif's rail goes nameless again — the parts with no whole",
               g.returncode != 0 and hit, "suite exit %d; the rail-name pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m112_the_readout_forgets_the_movement():
    # night 65: the readout's switch-driven movement clause is dropped — it speaks two thirds of the motif again (strum and
    # arpeggiate unsaid unless a figure orders the notes). The movement pin must bite.
    p, original, mutated = patch("hub/modules/neck-readout.mjs",
        '        else if (cfg.object !== "scale")\n          bits.push(/^arpeggi/',
        '        else if (false)   // (the movement unsaid)\n          bits.push(/^arpeggi/')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the readout says the movement" in g.stdout or "the readout follows" in g.stdout
        record("the readout forgets the movement — two thirds of the motif, again",
               g.returncode != 0 and hit, "suite exit %d; the movement pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m113_the_settings_card_reads_its_own_list():
    # night 66: the card describes its OWN merge of the bus (a second reader) instead of the log's record — no clock in it. The one-list pin must bite.
    p, original, mutated = patch('hub/modules/presets-card.mjs',
        'for (const { part, text } of describe(record.snapshot())) {',
        'for (const { part, text } of describe(live)) {   // (a second reader)')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the face states the tempo and key the saved entry stores" in g.stdout or "ONE LIST" in g.stdout
        record("the Settings card reads its own list — a second reader beside the log's",
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m114_a_setting_without_words_leaves_the_face():
    # night 66: describe drops the keys it has no words for — a later setting would reach the log and never the face. The one-list pin must bite.
    p, original, mutated = patch('engine/etude-describe.mjs',   # moved from hub/ 261014 (bundle 2.1.0)
        '  if (also.length) say(',
        '  if (false) say(')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "ONE LIST" in g.stdout
        record('a setting without words leaves the face — in the log, not on the card',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m115_the_shut_rail_hides_its_name_again():
    # night 66: night 65's hide returns — a shut rail at 1280 hides Motif, the label's only job defeated. The fold pin must bite.
    p, original, mutated = patch('hub/modules/field-board.mjs',
        '.fd-rail.fd-shut>.fd-railtop>.fd-railname{writing-mode:vertical-rl;order:2}',
        '.fd-rail.fd-shut>.fd-railtop>.fd-railname{display:none}')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "keeps Motif legible" in g.stdout
        record('the shut rail hides its name again — nothing says the motif is there',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m116_the_header_slot_sits_on_the_words_again():
    # night 67: the shell seats the header slot absolute whatever the band's width — night 53's #8 returns. The pin must bite.
    p, original, mutated = patch("hub/shell.mjs",
        '          slot.style.position = "static"; slot.style.margin = "2px 0 8px"; slot.style.maxWidth = "100%";',
        '          /* (the slot stays on the words) */')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "a header slot never covers its header's words" in g.stdout
        record("the header slot sits on the words again — the title field over the log's header at phone width",
               g.returncode != 0 and hit, "suite exit %d; the slot pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m117_the_clock_overruns_the_header_at_390():
    # night 67: the clock's phone-width row loses its wrap — it runs out of the header instead of stacking. The pin must bite.
    p, original, mutated = patch("hub/modules/field-board.mjs",
        "@media (max-width:480px){.fd-headclock{flex:1 1 100%;min-width:0;flex-wrap:wrap;row-gap:6px;margin:6px 0 0}}",
        "@media (max-width:480px){.fd-headclock{flex:1 1 100%;margin:6px 0 0}}")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the header stacks three rows" in g.stdout
        record("the clock overruns the neck's header at 390 — shrunk out of its box instead of stacked",
               g.returncode != 0 and hit, "suite exit %d; the stack pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m118_the_rows_stop_stacking_at_390():
    # night 68: the row primitive loses its stack rule — every row holds its template at 390 and the PAGE overflows
    # (the published multetudes was 790 px wide). The page-width check must bite.
    p, original, mutated = patch("hub/tools/build.mjs",
        "@media (max-width:600px){.cardrow{grid-template-columns:1fr!important}}",
        "/* (the rows no longer stack) */")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the PAGE fits the viewport" in g.stdout
        record("the rows stop stacking at 390 — the page runs off the side of the phone",
               g.returncode != 0 and hit, "suite exit %d; the page-width check bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m119_a_late_clock_view_paints_nothing():
    # night 69: the clock view stops painting bpm from the clock's echo — a view mounted late shows an empty box. The late-mount pin must bite.
    p, original, mutated = patch('hub/clock.mjs',
        '    if (typeof m.bpm === "number") bpm.value = m.bpm;',
        '    // (bpm unpainted)')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "paints the clock's current state" in g.stdout
        record("a late clock view paints nothing — an empty bpm box beside the neck's 72",
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m120_the_declared_break_is_left_to_flex():
    # night 69: Progression's clock loses its declared rows — one run, wherever flex breaks it. The two-rows pin must bite.
    p, original, mutated = patch('hub/clock.mjs',
        '  return rows === 2\n',
        '  return false\n')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "two DECLARED rows" in g.stdout
        record('the declared break is left to flex — the clock wraps wherever it lands',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m121_the_eighth_mini_is_never_mounted():
    # night 69: Settings seats a mini host and never mounts it — an empty span. The eighth-host pin must bite.
    p, original, mutated = patch('hub/modules/presets-card.mjs',
        '    mountMini(ctx, ctx.byId("psMini"));\n',
        '\n')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "Settings carries a mini" in g.stdout
        record('the eighth mini is never mounted — a seat with no transport in it',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m122_the_held_chip_loses_its_ring():
    # night 69: the ring is dropped — held and unheld read alike again. The ring pin must bite.
    p, original, mutated = patch('hub/modules/harmony-card.mjs',
        '        b.style.boxShadow = isLit ? "inset 0 0 0 2px #fff" : "";',   # re-anchored night 70: the ring became the ratified mark's white band
        '        b.style.boxShadow = "";')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the white band" in g.stdout
        record('the held chip loses its ring — held and unheld alike again',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m123_the_fourth_readout_is_never_mounted():
    # night 69: Centricity seats the readout box and never mounts it — an empty box. The fourth-host pin must bite.
    p, original, mutated = patch('hub/modules/harmony-card.mjs',
        '    mountReadout(ctx, ctx.byId("hcMode"));   // night 69: the readout\'s fourth host\n',
        '\n')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "carries the readout in its body" in g.stdout
        record('the fourth readout is never mounted — an empty box under the chips',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m124_the_held_chip_loses_its_solid_mark():
    # night 70: a held chip that is not the root wears no border — held and unheld alike again. The mark pin must bite.
    p, original, mutated = patch('hub/modules/harmony-card.mjs',
        'b.style.border = isLit ? (isRoot ? "4px dashed var(--ink)" : "2px solid var(--ink)") : "";',
        'b.style.border = isLit ? (isRoot ? "4px dashed var(--ink)" : "") : "";')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "wears the 2 px solid mark" in g.stdout
        record('the held chip loses its solid mark — held reads as unheld',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m125_the_root_is_solid_like_the_rest():
    # night 70: the root's dash becomes solid — the root reads as merely held. The root pin must bite.
    p, original, mutated = patch('hub/modules/harmony-card.mjs',
        '(isRoot ? "4px dashed var(--ink)"',
        '(isRoot ? "4px solid var(--ink)"')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "wears the 4 px dashed mark" in g.stdout
        record('the root is solid like the rest — no texture tells it apart',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m126_the_fill_paints_under_the_border():
    # night 70: background-clip:padding-box is dropped — the fill paints under the border and the dashed ink ring vanishes on the ink 5. The clip pin must bite.
    p, original, mutated = patch('hub/modules/harmony-card.mjs',
        'box-sizing:border-box;background-clip:padding-box;',
        'box-sizing:border-box;')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "clipped to its padding box" in g.stdout
        record('the fill paints under the border — the dashed root disappears on the ink 5',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m127_the_chip_basis_returns_to_zero():
    # night 70: the chip's flex basis goes back to 0 — held chips grow and the row moves at 390. The row pin must bite.
    p, original, mutated = patch('hub/modules/harmony-card.mjs',
        '.hc-chip{flex:1 1 8px;',
        '.hc-chip{flex:1 1 0;')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "does not move the chip row" in g.stdout
        record('the chip basis returns to zero — the row moves at 390 when a chord is held',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m128_a_tension_wears_a_role():
    # night 71: a lit chip that is NOT a chord tone wears a role — the presence cue spent. The chord-tones-only pin must bite.
    p, original, mutated = patch('hub/modules/harmony-card.mjs',
        's.textContent = on.includes(i + 1) && roleAt.has(i) ? roleAt.get(i) : "";',
        's.textContent = on.includes(i + 1) ? (roleAt.get(i) || "9") : "";')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "only the chord tones wear a role" in g.stdout
        record('a tension wears a role — every lit chip labelled, the presence cue spent',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m129_the_chip_spells_by_interval_alone():
    # night 71: the chip spells its role from the interval alone (the old context-free table) — b5 under a readout saying #11. The agreement pin must bite.
    p, original, mutated = patch('hub/modules/harmony-card.mjs',
        'roleAt.set(t.keyDeg, stackRole(t.role === "R" ? 1 : Number(t.role), (((t.pc - cur.rootPc) % 12) + 12) % 12));',
        'roleAt.set(t.keyDeg, { 0: "R", 1: "b9", 2: "9", 3: "b3", 4: "3", 5: "11", 6: "b5", 7: "5", 8: "#5", 9: "6", 10: "b7", 11: "7" }[(((t.pc - cur.rootPc) % 12) + 12) % 12]);')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the chip\'s spelling and the readout\'s symbol agree" in g.stdout
        record('the chip spells by interval alone — b5 under a readout saying #11',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m130_the_numeral_escapes_the_card():
    # night 71: the numeral is placed past the row's edge — it runs out of the card. The inside-the-card pin must bite.
    p, original, mutated = patch('hub/modules/harmony-card.mjs',
        'num.style.left = Math.max(0, Math.min(box.width - w, centre - w / 2)) + "px";',
        'num.style.left = (centre - w / 2 + 600) + "px";')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "is present and INSIDE the card" in g.stdout
        record("the numeral escapes the card — pushed past the row's edge",
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m131_the_row_speaks_under_a_scale():
    # night 71: the numeral is shown under a scale — the row does not go quiet. The quiet pin must bite.
    p, original, mutated = patch('hub/modules/harmony-card.mjs',
        'const showNum = !isScale && cur && rootDeg >= 0',
        'const showNum = cur && rootDeg >= 0')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the row goes quiet" in g.stdout
        record('the row speaks under a scale — a numeral with no chord',
               g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m132_spellrole_loses_the_degree():
    # night 71 — THE DOCTRINE: stackRole ignores the stack degree and spells from the interval alone. Its own load-time
    # assertion ("an interval named a role") must refuse the module, so the build breaks and says why.
    p, original, mutated = patch("engine/role.mjs",
        "  const ref = MAJOR[(degree - 1) % 7];",
        "  const ref = MAJOR[[0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6][((semitones % 12) + 12) % 12]];   // (the degree ignored: the interval alone)")
    try:
        p.write_text(mutated)
        try:
            build(); hit = False; why = "the build went through"
        except BuildBroken as e:
            why = e.full; hit = "role:" in why or "stackRole" in why   # the WHOLE output (night 71 — the last line was Node's banner)
        record("stackRole loses the degree — the interval alone names the role",
               hit, "the build refused: %s" % next((l.strip() for l in why.splitlines() if "role:" in l), why.strip().splitlines()[-1] if why.strip() else "")[:140])
    finally:
        p.write_text(original)


def m133_the_numeral_does_not_parse():
    # night 71 (ruling 261029b): the numeral writes the minor seventh "-7" (the chord-symbol speller's habit) — a roman the
    # grammar rejects. The numeral module's own load-time parse check must refuse it, so the build breaks and says why.
    p, original, mutated = patch("engine/numeral.mjs",
        "  else if (seventh === 10 || seventh === 9) out += \"7\";",
        "  else if (seventh === 10 || seventh === 9) out += minor && fifth === 7 ? \"-7\" : \"7\";   // (the speller's -7)")
    try:
        p.write_text(mutated)
        try:
            build(); hit = False; why = "the build went through"
        except BuildBroken as e:
            why = e.full; hit = "numeral:" in why
        record("the numeral does not parse — ii-7, a roman the grammar rejects",
               hit, "the build refused: %s" % next((l.strip() for l in why.splitlines() if "numeral:" in l), "")[:140])
    finally:
        p.write_text(original)


def m134_the_row_clears_again_at_the_wrap():
    # night 72: the owed echo clears the row a second time — the wrap (next from bar 8, prev from bar 1, playing home)
    # leaves the chip row dark while the card names the chord. The wrap pins must bite.
    p, original, mutated = patch("hub/modules/harmony-card.mjs",
        "      if (echoOwed) { echoOwed = false; litIndex = m.index; return; }\n",
        "      echoOwed = false;   // (the echo clears again)\n")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "night 72" in g.stdout and ("the row stays lit" in g.stdout or "every bar ends with its row lit" in g.stdout)
        record("the row clears again at the wrap — dark on the bar the card names",
               g.returncode != 0 and hit, "suite exit %d; the wrap pins bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m135_the_neck_opens_on_grip_again():
    # night 72: the OWNER's placement default goes back to Grip (register 11's lesson: a mirror's default is masked by the replay, so the owner is mutated). The boot pin must bite.
    p, original, mutated = patch('hub/modules/field-board.mjs',
        'object: "tetrad", take: "one", notesPer: 3, tones: [1, 3, 5, 7], bass: "root", sounded: "none", pad: false,',
        'object: "tetrad", take: "one", notesPer: 1, tones: [1, 3, 5, 7], bass: "root", sounded: "none", pad: false,')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "placed as a line and arpeggiated" in g.stdout
        record("the neck opens on Grip again — the owner's default reverted",
               g.returncode != 0 and hit, "suite exit %d; the boot pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m136_the_neck_opens_strummed_again():
    # night 72: the OWNER's movement default goes back to strum. The boot pin must bite.
    p, original, mutated = patch('hub/modules/field-board.mjs',
        '      movement: "arpeggiate", repeat: false, centreSrc: "fixed",',
        '      movement: "strum", repeat: false, centreSrc: "fixed",')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "placed as a line and arpeggiated" in g.stdout or "the neck opens arpeggiated" in g.stdout
        record("the neck opens strummed again — the owner's movement reverted",
               g.returncode != 0 and hit, "suite exit %d; the boot pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m137_the_tempo_constant_moves():
    # night 72: the ONE constant moves (120 -> 90) — every face must move with it, so the boot-tempo pin must bite: proof
    # that no face still types its own number.
    p, original, mutated = patch("hub/tempo.mjs", "export const DEFAULT_BPM = 120;", "export const DEFAULT_BPM = 90;")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the boot tempo is 120" in g.stdout
        record("the tempo constant moves — every face must follow it",
               g.returncode != 0 and hit, "suite exit %d; the tempo pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m138_the_card_types_its_own_tempo_again():
    # RE-AIMED night 77 (rule 7 — updated, not deleted): night 72's subject was the mount's paint from the constant over a
    # pinned 72; night 77 retired that stopgap and the markup takes the constant itself. The same failure, re-aimed at
    # what replaced it: the card's markup types its own 72 again, on the slider and the field. The boot-tempo pin must bite.
    p, original, mutated = patch("hub/modules/metronome-card.mjs",
        '    <input type="range" id="bpmRange" data-control="bpmRange" min="15" max="300" value="${DEFAULT_BPM}">\n'
        '    ${bpmField({ id: "bpmVal", value: DEFAULT_BPM })}\n',
        '    <input type="range" id="bpmRange" data-control="bpmRange" min="15" max="300" value="72">\n'
        '    ${bpmField({ id: "bpmVal", value: 72 })}\n')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "the boot tempo is 120" in g.stdout
        record("the card types its own tempo again — the face shows a typed 72 while the clock runs at 120",
               g.returncode != 0 and hit, "suite exit %d; the tempo pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def register_lists():
    """the register's own answer (rule 6): the pre-hub carriers of the cards, split maintained / frozen"""
    r = sh("node", "--input-type=module", "-e",
           'import { preHubCarriersOf, maintainedCarriersOf } from "./engine/tests/_carriers.mjs";'
           'console.log(JSON.stringify({ all: preHubCarriersOf("notepad-surface"), kept: maintainedCarriersOf("notepad-surface") }))')
    j = json.loads(r.stdout.strip().splitlines()[-1])
    return j["kept"], [s for s in j["all"] if s not in j["kept"]]


def m140_the_card_rows_drift():
    # night 77 (ruling 261036 §4) — THE TWO-SIDED RED. The metronome card's pinned rows change by one byte. The pin must
    # BITE on every MAINTAINED carrier, each named, and must NOT bite on the frozen one — which must print EXMT with R3's
    # reason instead. A mutation that proved only the first half would prove nothing about the scope that moved.
    p, original, mutated = patch("hub/modules/metronome-card.mjs",
        '    <span class="metrolabel">BPM</span>\n', '    <span class="metrolabel">BPM </span>\n')
    if PREFLIGHT["on"]:
        return
    try:
        p.write_text(mutated)
        r = conformance()
        conf_out = r.stdout + r.stderr
        kept, frozen = register_lists()
        # re-sited night 77b: the EXMT line moved with the drift scope into engine/tests/_carriers.mjs (driftScope)
        assert "exempt, not passing: " in (REPO / "engine/tests/_carriers.mjs").read_text(), "m140's EXMT target rotted"
        bit = {s: f"[{s}] carries hub/modules/metronome-card.mjs" in conf_out for s in kept}
        spared = {s: f"[{s}] carries hub/modules/metronome-card.mjs" not in conf_out and f"EXMT  {s} · §4.3 card carriers" in conf_out
                  for s in frozen}
        ok = r.returncode != 0 and len(kept) >= 3 and all(bit.values()) and len(frozen) >= 1 and all(spared.values())
        record("the card's pinned rows drift — bites on every maintained carrier, spares the frozen one out loud",
               ok, "conformance exit %d; bit on %s; frozen spared with EXMT %s" % (r.returncode, bit, spared))
    finally:
        p.write_text(original)


def m141_the_freeze_goes_unrecorded():
    # night 77 (ruling 261036 §6): the register stops recording what the freeze costs — the exemption would live on with
    # no words for what it withholds. The register's divergence pin must bite.
    p, original, mutated = patch("engine/tests/_family.mjs", "    diverges: [\n", "    _diverges_dropped: [\n")
    if PREFLIGHT["on"]:
        return
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/family-register.test.mjs")
        reg_out = r.stdout + r.stderr
        target = "is frozen but records no divergence"
        assert target in (REPO / "engine/tests/family-register.test.mjs").read_text(), "m141's target rotted"
        hit = r.returncode != 0 and target in reg_out
        record("the freeze goes unrecorded — the register's divergence pin", hit, "register exit %d; bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)

def m142_the_field_does_not_write_the_clock():
    # night 77 (ruling 261036 §5): the Metronome card's field stops asking — a typed tempo never reaches the clock. The field-writes-the-clock pin must bite.
    p, original, mutated = patch('hub/modules/metronome-card.mjs',
        '      if (Number.isFinite(v)) announce(d, CLOCK, { bpm: v });\n',
        '      if (false && Number.isFinite(v)) announce(d, CLOCK, { bpm: v });   // (the field no longer asks)\n')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "sets the clock, and every face shows the clock's 144" in g.stdout
        record('the field does not write the clock', g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m143_a_typed_tempo_is_not_clamped():
    # night 77 (ruling 261036 §5): the owner stops clamping — a typed 999 runs the clock at 999. The typed-clamp pin must bite.
    p, original, mutated = patch('hub/modules/metronome-card.mjs',
        '      Math.max(+byId("bpmRange").min, Math.min(+byId("bpmRange").max, v));\n',
        '      v;   // (the clamp removed)\n')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "comes back as the owner's clamp, 300, on every face" in g.stdout
        record('a typed out-of-range tempo is not clamped', g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m144_the_slider_and_the_field_disagree():
    # night 77 (ruling 261036 §5): the owner's paint forgets the field — the slider moves and the field keeps its old number. The slider-and-field pin must bite.
    p, original, mutated = patch('hub/modules/metronome-card.mjs',
        '    const paintBpm = (v) => { byId("bpmRange").value = v; byId("bpmVal").value = v; };\n',
        '    const paintBpm = (v) => { byId("bpmRange").value = v; };   // (the field left out)\n')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = 'the slider at 88 — the field, the clock and every other face agree' in g.stdout
        record('the slider and the field disagree', g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m145_the_two_cards_fields_disagree():
    # night 77 (ruling 261036 §5): the Transport card's field stops painting the owner's echo — two tempo boxes on one page show two numbers. The two-fields pin must bite.
    p, original, mutated = patch('hub/modules/transport-card.mjs',
        '      if (typeof m.bpm === "number") { bpm = m.bpm; byId("bpmRange2").value = bpm; byId("bpmVal2").value = bpm; }\n',
        '      if (typeof m.bpm === "number") { bpm = m.bpm; byId("bpmRange2").value = bpm; }   // (the field left out)\n')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "typed in the Metronome card's field — the Transport card's field agrees" in g.stdout
        record("the two cards' fields disagree", g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m146_the_transport_paints_only_on_a_change():
    # night 77 (ruling 261036 §5): the Transport card paints the echo only when the tempo changed — a second 999 at the ceiling stays 999 in its box. The ceiling pin must bite.
    p, original, mutated = patch('hub/modules/transport-card.mjs',
        '      if (typeof m.bpm === "number") { bpm = m.bpm;',
        '      if (typeof m.bpm === "number" && m.bpm !== bpm) { bpm = m.bpm;')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "at the ceiling still shows the owner's 300, not the 999" in g.stdout
        record('the transport paints the echo only on a change', g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m147_a_seat_forks_the_field():
    # night 77 (ruling 261036 §5): the Transport card types its own tempo box instead of seating the one field — a second definition. The one-definition pin must bite.
    p, original, mutated = patch('hub/modules/transport-card.mjs',
        '    ${bpmField({ id: "bpmVal2", value: DEFAULT_BPM })}\n',
        '    <input type="number" id="bpmVal2" data-control="bpmVal2" min="15" max="300" value="${DEFAULT_BPM}">\n')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "every tempo seat is hub/bpm-field.mjs's one bpm field" in g.stdout
        record('a seat forks the field', g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m148_an_emptied_box_asks_for_zero():
    # night 77 (ruling 261036 §5): an emptied field is read as 0 — clearing the box sets the clock to the floor. The emptied-box pin must bite.
    p, original, mutated = patch('hub/modules/metronome-card.mjs',
        '      const v = e.target.value === "" ? NaN : +e.target.value;\n      if (Number.isFinite(v)) announce(d, CLOCK, { bpm: v });\n      else paintBpm(core.bpm);',
        '      const v = +e.target.value;   // (an empty box read as 0)\n      if (Number.isFinite(v)) announce(d, CLOCK, { bpm: v });\n      else paintBpm(core.bpm);')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = 'an emptied field asks nothing — the clock keeps 100' in g.stdout
        record('an emptied box asks for zero', g.returncode != 0 and hit, "suite exit %d; the pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


def m149_a_maintained_page_loses_the_field_look():
    # night 77: a maintained hand carrier loses the one bpm field's look — its box would ship unstyled. host-conformance's
    # carriage pin for hub/bpm-field.mjs's rule must bite, naming the page.
    p, original, mutated = patch("site/studies/triadetudes/study.html",
        ".clk-bpm{font:inherit;font-size:12.5px;width:58px;",
        ".clk-bpm{font:inherit;font-size:12px;width:58px;")
    if PREFLIGHT["on"]:
        return
    try:
        p.write_text(mutated)
        r = conformance()
        out = r.stdout + r.stderr
        target = "seats the one bpm field but does not carry hub/bpm-field.mjs's .clk-bpm rule verbatim"
        assert target in (REPO / "engine/tests/host-conformance.test.mjs").read_text(), "m149's target rotted"
        hit = r.returncode != 0 and ("[triadetudes] " + target) in out
        record("a maintained page loses the field's look — the carriage pin", hit, "conformance exit %d; bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m150_a_maintained_generator_drifts():
    # night 77 (rule 16's sweep): generator identity now exempts the frozen study by the register. The other half must
    # still hold — a MAINTAINED generator that stops reproducing its published page is named, and the frozen one is
    # still printed EXMT, never a pass. Both halves, or no bite.
    p, original, mutated = patch("generators/modes_pent_interactive.py",
        "function metroToggle() { met.on = !met.on; met.borrowed = false; clock(); }\n",
        "function metroToggle() { met.on = !met.on; met.borrowed = false; clock();  }\n")
    if PREFLIGHT["on"]:
        return
    try:
        p.write_text(mutated)
        r = sh("python3", "tools/generator_identity.py")
        gen_out = r.stdout + r.stderr
        kept, frozen = register_lists()
        named = "modes-from-pentatonic-boxes/study.html is NOT what modes_pent_interactive.py emits" in gen_out
        spared = all(f"EXMT  {s} · generator identity — exempt, not passing: R3:" in gen_out for s in frozen) and len(frozen) >= 1
        record("a maintained generator drifts — named, while the frozen one is still printed exempt",
               r.returncode != 0 and named and spared, "identity exit %d; modes named: %s; frozen EXMT: %s" % (r.returncode, named, spared))
    finally:
        p.write_text(original)


def m151_the_drift_scope_binds_the_frozen_page():
    # night 77b (ruling 261037 §2): driftScope — the ONE place every drift pin is scoped — stops exempting the frozen study.
    # Its own self-test must bite (the drift pins alone would stay green: the frozen page has not moved).
    p, original, mutated = patch("engine/tests/_carriers.mjs",
        "  const bound = carriers.filter(isMaintained), exempt = carriers.filter((s) => !isMaintained(s));",
        "  const bound = carriers, exempt = [];   // (the freeze forgotten)")
    if PREFLIGHT["on"]:
        return
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/carrier-census.test.mjs")
        cen_out = r.stdout + r.stderr
        target = "driftScope exempts exactly the register's frozen studies"
        assert target in (REPO / "engine/tests/carrier-census.test.mjs").read_text(), "m151's target rotted"
        hit = r.returncode != 0 and target in cen_out
        record("the drift scope binds the frozen page — driftScope's self-test", hit, "census exit %d; bit: %s" % (r.returncode, hit))
    finally:
        p.write_text(original)


def m152_a_drift_pin_bypasses_the_scope():
    # night 77b: the census pin iterates its raw carrier list instead of driftScope's — and a maintained page drifts.
    # The pin must still name the maintained page (the subject narrowed; the assertion did not).
    p, original, mutated = patch("engine/metronome.mjs", "2:[0.5],", "2:[0.50],")
    if PREFLIGHT["on"]:
        return
    try:
        p.write_text(mutated)
        r = sh("node", "--test", "engine/tests/carrier-census.test.mjs", "engine/tests/metronome.test.mjs")
        out = r.stdout + r.stderr
        kept, frozen = register_lists()
        named = all(f"{s}/study.html" in out for s in ("metronome", "triadetudes"))
        spared = all(f"{s}/study.html has DRIFTED" not in out and f"{s}/study.html is missing" not in out for s in frozen)
        record("a maintained page drifts from engine/metronome.mjs — named, while the frozen one is spared",
               r.returncode != 0 and named and spared, "exit %d; maintained named: %s; frozen spared: %s" % (r.returncode, named, spared))
    finally:
        p.write_text(original)

def m97_the_snapshot_stores_the_object_again():
    # night 59: the notepad's snapshot keeps the derived label — a saved étude stores `object` again. The export pin must bite.
    # re-anchored 261052 (night 83): the record names what it excludes — the object stored again is its exclusion dropped
    p, original, mutated = patch("hub/etude-record.mjs",
        '    object: "derived — the name the tones make (selection.mjs objectOf); only the tones are stored (night 59)",\n',
        "")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "stores the tones and no object" in g.stdout
        record("the snapshot stores the derived object again — only tones is stored, or it is not",
               g.returncode != 0 and hit, "suite exit %d; the export pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)







# ---------------- NIGHT 83 (ruling 261050 §5): A SAVED ÉTUDE COMES BACK AS THE WHOLE BENCH ----------------
def m153_the_record_keeps_a_list_again():
    # the record cherry-picks the clock's message again — bpm and meter, by hand, and the rest dropped in silence. The
    # bench gate's key check must bite: a key on a recorded message is neither saved nor named as excluded.
    p, original, mutated = patch("hub/etude-record.mjs",
        "        if (PLACE[name] === null) Object.assign(out, kept);\n",
        "        if (PLACE[name] === null) Object.assign(out, name === CLOCK_STATE ? { bpm: kept.bpm, meter: kept.meter } : kept);   // (a hand-kept list again)\n")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "is NEITHER saved NOR named as excluded" in g.stdout
        record("the record keeps a hand-written list again — a key neither saved nor excluded", g.returncode != 0 and hit,
               "suite exit %d; the key check bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m154_a_restored_etude_starts_playing():
    # the record "completes" the round trip for the run state: `running` is saved and restored as a run request — an
    # étude saved while playing starts playing on load, the one defect here a user would hate. The bench gate must bite.
    p, original, mutated = patch("hub/etude-record.mjs",
        "      const req = keep(CLOCK_STATE, clock);\n",
        "      const req = { ...keep(CLOCK_STATE, clock), ...(typeof clock.running === 'boolean' ? { run: clock.running } : {}) };   // (the run state routed home)\n")
    mutated = mutated.replace(
        '    running: "transient — LOADING AN ÉTUDE MAY NOT START PLAYBACK (ruling 261050 §5)",\n', "", 1)
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "LOADING AN ÉTUDE MAY NOT START PLAYBACK — an entry saved while playing was restored" in g.stdout
        record("a restored étude starts playing — running saved and routed home", g.returncode != 0 and hit,
               "suite exit %d; the no-playback pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m155_silence_restores_the_default():
    # an entry from before tonight is read as "the defaults": a click it never recorded is restored ON — Daniel's ruling
    # (2026-10-02) the other way round. The bench gate's pre-tonight entry must bite.
    p, original, mutated = patch("hub/etude-record.mjs",
        "      const req = keep(CLOCK_STATE, clock);\n",
        "      const req = { click: true, ...keep(CLOCK_STATE, clock) };   // (silence read as the default)\n")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "AN ENTRY FROM BEFORE TONIGHT RESTORES ONLY WHAT IT HAS" in g.stdout
        record("an old entry resets the bench — silence restores the default", g.returncode != 0 and hit,
               "suite exit %d; the bench-blind pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m156_a_silent_chart_opens_on_the_live_state():
    # night 84 (Daniel, 2026-10-02): the notepad stops applying the door's pinned values, so a hand-typed chart opens on
    # whatever the page holds — the app reading its own live state for a file that is silent. The gate MOVES the live
    # state off the pins before it opens the fixture, so the door gate's opens-as pin must bite.
    p, original, mutated = patch("hub/modules/notepad-card.mjs",
        "    const pin = ctx.door.opensAs;\n",
        "    const pin = null;   // (a silent file takes the page's live state)\n")
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "A HAND-TYPED CHART OPENS ON THE PINNED VALUES, not on the page's live state" in g.stdout
        record("a silent chart opens on the live state — the pinned values not applied", g.returncode != 0 and hit,
               "suite exit %d; the opens-as pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)

def m157_the_log_moves_with_the_version():
    # night 86 (dispatch 261057 item 0 — the day Multetudes became 1.0): the practice log's address follows the app's
    # version, the classic "start clean at 1.0" — and every étude a visitor saved before the bump is silently gone. The
    # audit found nothing that reads the version today; this is the fault a version jump would bring. The bench gate's
    # REAL entries, saved by the published page at its fixed address, must bite.
    p, original, mutated = patch("hub/modules/notepad-card.mjs",
        '    const KEY = doorId + ".v1.log";',
        '    const KEY = doorId + ".v" + ((String((ctx.door.present || {}).blurb || "").match(/v(\\d+\\.\\d+\\.\\d+)/) || [])[1] || "1") + ".log";   // (the address follows the version)')
    try:
        p.write_text(mutated)
        build()
        g = suite()
        hit = "AN ENTRY SAVED BEFORE TONIGHT OPENS EXACTLY AS IT DID" in g.stdout
        record("the practice log moves with the app version — an étude saved before the bump is gone", g.returncode != 0 and hit,
               "suite exit %d; the saved-before-tonight pin bit: %s" % (g.returncode, hit))
    finally:
        p.write_text(original)


MUTATIONS = None      # bound in main() — the one list, preflighted then run


def preflight(fns):
    """Every anchor checked against its file BEFORE any mutation runs. Two of
    the last three nights lost a full ~80-minute harness run to a rotted
    anchor (m16, then m19); the 260830 rot guard made rot visible at the end
    of the run — this makes it visible at the START. Subprocess helpers are
    stubbed and patch() returns byte-identical writes, so the bodies run
    without side effects and multi-patch mutations are covered whole."""
    import types
    g = globals()
    real = {k: g[k] for k in ("sh", "build", "suite", "record")}
    fake = types.SimpleNamespace(returncode=0, stdout="", stderr="")
    g["sh"] = lambda *a, **k: fake
    g["build"] = lambda *a, **k: None
    g["suite"] = lambda *a, **k: fake
    g["record"] = lambda *a, **k: None
    # 0d: a leftover tuner-card from a kill or a no-delete sandbox is
    # cleaned idempotently; a FAILED delete is an ENVIRONMENT note, never
    # rot — false rot is the noise this preflight exists to remove
    try:
        (REPO / "hub/modules/tuner-card.mjs").unlink(missing_ok=True)
    except OSError as e:
        log_line(f"  ENVIRONMENT  cannot delete leftover tuner-card.mjs ({e}) — "
                 "m6 may misreport until it is removed by hand")
    # THE PREFLIGHT WRITES NOTHING PUBLISHED (night 77, PO ruling 261037 §1): it runs every mutation's body, and m95's
    # body copied hub/build over the published tetradetudes page — unstubbed, so every full chain's START overwrote a
    # permanent URL's bytes with whatever was built, indistinguishable afterwards from a deliberate ingest. Invisible for
    # seven weeks because build and page are normally equal. The guard does not trust the stubs to be complete: every
    # published page is hashed before and after, and a changed one is RESTORED and refuses the run by name.
    import hashlib
    STATIC = REPO / "site"
    def _pub():
        return {f: f.read_bytes() for f in sorted(STATIC.rglob("*")) if f.is_file()}
    pub_before = _pub()
    # the stub itself: file copies are writes like build() is — m95's copyfile was the one left live
    import shutil as _sh
    real_copies = {k: getattr(_sh, k) for k in ("copyfile", "copy", "copy2", "copytree")}
    for k in real_copies:
        setattr(_sh, k, lambda *a, **kw: None)
    PREFLIGHT["on"] = True
    try:
        for fn in fns:
            try:
                fn()
            except Exception as e:  # noqa: BLE001 — a crash here is rot too
                PREFLIGHT["rotted"].append(f"{fn.__name__}: preflight crashed: {e}")
    finally:
        PREFLIGHT["on"] = False
        for k, v in real.items():
            g[k] = v
        for k, v in real_copies.items():
            setattr(_sh, k, v)
        pub_after = _pub()
        for f in sorted(set(pub_before) | set(pub_after)):
            if pub_before.get(f) != pub_after.get(f):
                if f in pub_before:
                    f.write_bytes(pub_before[f])
                else:
                    f.unlink()
                PREFLIGHT["rotted"].append(f"THE PREFLIGHT WROTE A PUBLISHED FILE: {f.relative_to(REPO)} "
                                           f"(restored to its bytes before the preflight) — stub whatever wrote it")
        log_line(f"published-file guard: {len(pub_before)} file(s) under site/ hashed before and after the preflight")
    # THE GREP-TARGET PREFLIGHT (260905, the carried item): m23's expected
    # message rotted when a pin was renamed, and the anchor pass cannot see
    # it. Cheap version, no suite run: every `"…" in r.stdout` literal in
    # this file's own source must appear somewhere in door_locks.py — a
    # renamed pin message now fails HERE, in a second, by name.
    import re as _re
    src = (REPO / "hub" / "tests" / "bite.py").read_text()
    gates = (REPO / "hub" / "tests" / "door_locks.py").read_text()
    # both sides normalised past Python's own seams: f-string line wraps and
    # quote boundaries dissolve, whitespace collapses. Targets that quote
    # RUNTIME values (interpolated lists etc.) are skipped — the check is for
    # renamed pin messages (the m23 rot), not for output simulation.
    norm = lambda t: _re.sub(r"\s+", " ", t.replace('\\u266d', '\u266d')
        .replace('f"', '').replace('"', ''))
    # module load-assertion texts surface through the gate's output too
    # (m11 greps field-board's own error), so the searched corpus is the
    # gate PLUS every hub module and engine source
    from pathlib import Path as _P
    corpus = [gates]
    for pat in ("hub/modules", "engine"):
        for p in sorted((_P(REPO) / pat).glob("*.mjs")):
            corpus.append(p.read_text())
    gates_n = norm("\n".join(corpus))
    greps = [g for g in _re.findall(r'"([^"\n]{12,})" in r\.stdout', src)
             if "['" not in g and "…" not in g]
    for gtext in greps:
        if norm(gtext) not in gates_n:
            PREFLIGHT["rotted"].append(f"grep target not in door_locks.py: {gtext!r}")
    if PREFLIGHT["rotted"]:
        print(f"ANCHOR PREFLIGHT: {len(PREFLIGHT['rotted'])} rotted "
              f"(of {PREFLIGHT['checked']} anchors + {len(greps)} grep targets) — fix first:")
        for r in PREFLIGHT["rotted"]:
            print("  ROTTED  " + r)
        sys.exit(1)
    print(f"anchor preflight: {PREFLIGHT['checked']} anchors and {len(greps)} grep targets checked, none rotted\n")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--log", default=None,
        help="line-buffered log path (default hub/tests/out/bite-<stamp>.log)")
    ap.add_argument("--new", action="store_true",
        help="run ONLY the mutations hub/tests/chain-record.json has not recorded as biting (a change's own new ones); a "
             "green run merges what bit into the record. Without --new every mutation runs — an optional audit (~9.5 h).")
    args = ap.parse_args()
    stamp = datetime.datetime.now().strftime("%m%d-%H%M")
    logp = open_log(args.log or (HUB / "tests" / "out" / f"bite-{stamp}.log"))
    log_line(f"log: {logp}")
    log_line("hub bite harness — every stage-2 assertion must be seen to fail\n")
    # THE ACCOUNT PREFLIGHT (night 53, 261022 — item 0a): the chain is the night's longest step and
    # its commit can only land under the account that owns origin. Night 58 learned that at hour six.
    # tools/preflight.py derives the expected handle from origin's URL and REFUSES; the chain does
    # not start on a refusal. It never switches the account — that is the human's (night 58's ruling).
    pf = sh("python3", str(REPO / "tools" / "preflight.py"), "account")
    log_line("preflight " + (pf.stdout + pf.stderr).strip())
    if pf.returncode:
        log_line("the chain does not start — the account preflight refused (see the line above)")
        return 2
    fns = (m1_shell_styles_a_module, m2_module_styles_another_module,
               m3_styles_shipped_regardless_of_reach, m4_markup_shipped_regardless_of_reach,
               m5_dynamic_import_and_lookup_by_string, m6_new_module_no_door_edited,
               m7_checkbox_only_row_returns, m8_moved_accents_dead, m9_moved_voice_dead,
               m10_field_frozen_on_key_change, m11_field_walk_loses_a_string,
               m12_set_change_resets_the_design, m13_live_setindex_hijacks_the_field,
               m14_take_collapses_into_placement, m15_scale_material_silently_halved,
               m16_card_moved_between_rows, m17_part_moved_between_seats,
               m18_repeat_stops_being_the_ordinal, m19_chord_reroots_at_the_window,
               m20_reference_refusal_goes_silent, m21_typed_romans_stop_resolving,
               m22_the_figure_never_reaches_the_sound, m23_the_walk_goes_deaf_to_the_window,
               m24_the_boot_refuses_its_second_bar, m25_take_does_movement_duty_again,
               m26_the_second_sounding_path_returns, m27_the_cap_stops_covering,
               m28_the_board_goes_deaf_to_the_window, m29_the_reference_loses_its_role,
               m30_the_window_forgets_the_octave, m31_a_bar_dies_without_a_reason,
               m32_the_override_goes_silent_again, m33_the_audition_goes_silent,
               m34_the_figure_tolerates_junk_again, m35_the_engine_refusal_swallowed_again,
               m36_repeat_stops_repeating, m37_restore_overwrites_the_pad_again,
               m38_a_tone_the_object_cannot_hold_slips_through, m39_the_row_stops_moving_as_one,
               m40_every_approach_goes_violet, m41_no_approach_goes_violet,
               m42_a_state_clause_returns_to_the_hint, m43_a_readout_copies_the_necks_box,
               m44_the_palettes_R_drifts_by_one, m45_a_second_tuning_is_declared, m46_a_flat_key_spells_sharp,
               m47_a_set_square_loses_its_name, m48_a_set_square_loses_its_role,
               m49_the_leftover_pass_runs_under_a_cap, m50_the_loss_goes_quiet_again,
               m51_the_reach_is_unbounded_again, m52_the_speller_keeps_the_letter_again,
               m53_a_carried_card_drifts_in_a_hand_page, m54_the_chromatic_approach_loses_its_shape,
               m55_the_family_clause_reads_a_fret, m56_the_cost_clause_reaches_drop2,
               m57_the_bound_and_unbound_sentences_swap, m58_a_placement_site_drifts_from_the_source,
               m59_the_set_and_zone_move_and_the_clause_does_not,
               m60_the_off_key_root_wears_a_dot, m61_the_dots_colour_comes_from_elsewhere,
               m62_the_sub_line_repeats_the_chord, m63_a_host_with_no_reference_gets_a_sub_line,
               m64_the_asking_strip_becomes_a_second_owner, m65_the_spelling_changes_and_the_dots_do_not,
               m66_the_fallback_clause_returns, m67_the_box_says_so_again,
               m68_the_plus_drops_from_the_reduction, m69_the_fifth_reads_only_under_a_minor_third_again,
               m70_the_degree_and_plus_swap, m71_a_perfect_fifth_gains_no_mark,
               m72_violet_returns_to_a_published_page,
               m73_the_crossing_is_no_longer_refused, m74_the_row_names_itself_from_a_second_list,
               m75_the_walk_sounds_standard_under_drop_D,
               m76_the_global_step_clamps, m77_shape_is_read_before_exact, m78_a_second_spelling_override_creeps_in,
               m79_the_snapshot_strips_the_tuning_again, m80_the_parser_passes_a_crossed_tuning_through, m81_the_shared_form_drops_the_tuning,
               m82_the_predicate_ignores_the_gamut, m83_the_pentatonic_rule_admits_a_semitone, m84_a_restored_etude_acquires_a_gamut, m85_the_omitted_role_places_quietly,
               m86_the_figure_reports_the_consequence_again, m87_the_whole_field_option_goes_dark,
               m88_a_member_reaches_the_neck_without_its_role, m89_the_supply_reads_standard_tuning, m90_the_field_cannot_carry_it_returns,
               m91_an_overlay_returns_to_the_chart_line, m92_the_cap_returns_under_line,
               m93_the_snapshot_allowlist_forgets_the_new_settings, m94_the_sounded_bass_needs_a_string_again,
               m95_a_mixer_row_returns_to_the_transport_card,
               m96_the_derivation_forgets_the_presets, m97_the_snapshot_stores_the_object_again,
               m98_a_chip_hue_follows_lit_ness, m99_the_dropped_gamut_goes_unsaid, m100_the_derivation_skips_a_null_pick,
               m101_the_emptied_window_goes_unsaid, m102_the_dropped_gamut_never_reaches_the_neck,
               m103_a_correction_lands_inside_the_dispatch_again, m104_the_mixer_loses_its_view, m105_the_neck_mini_shrinks_the_readout_at_390,
               m106_the_repeat_button_loses_its_name, m107_the_mini_keeps_repeat_to_itself, m108_the_mini_stops_hearing_repeat,
               m109_typing_roles_under_a_scale_stays_scale, m110_the_neck_transport_slides_again,
               m111_the_motif_rail_goes_nameless_again, m112_the_readout_forgets_the_movement,
               m113_the_settings_card_reads_its_own_list, m114_a_setting_without_words_leaves_the_face,
               m115_the_shut_rail_hides_its_name_again, m116_the_header_slot_sits_on_the_words_again,
               m117_the_clock_overruns_the_header_at_390, m118_the_rows_stop_stacking_at_390,
               m119_a_late_clock_view_paints_nothing, m120_the_declared_break_is_left_to_flex, m121_the_eighth_mini_is_never_mounted,
               m122_the_held_chip_loses_its_ring, m123_the_fourth_readout_is_never_mounted,
               m124_the_held_chip_loses_its_solid_mark, m125_the_root_is_solid_like_the_rest,
               m126_the_fill_paints_under_the_border, m127_the_chip_basis_returns_to_zero,
               m128_a_tension_wears_a_role, m129_the_chip_spells_by_interval_alone, m130_the_numeral_escapes_the_card,
               m131_the_row_speaks_under_a_scale, m132_spellrole_loses_the_degree,
               m133_the_numeral_does_not_parse, m134_the_row_clears_again_at_the_wrap,
               m135_the_neck_opens_on_grip_again, m136_the_neck_opens_strummed_again,
               m137_the_tempo_constant_moves, m138_the_card_types_its_own_tempo_again,
               m140_the_card_rows_drift, m141_the_freeze_goes_unrecorded,
               m142_the_field_does_not_write_the_clock, m143_a_typed_tempo_is_not_clamped,
               m144_the_slider_and_the_field_disagree, m145_the_two_cards_fields_disagree,
               m146_the_transport_paints_only_on_a_change, m147_a_seat_forks_the_field, m148_an_emptied_box_asks_for_zero,
               m149_a_maintained_page_loses_the_field_look, m150_a_maintained_generator_drifts,
               m151_the_drift_scope_binds_the_frozen_page, m152_a_drift_pin_bypasses_the_scope,
               m153_the_record_keeps_a_list_again, m154_a_restored_etude_starts_playing, m155_silence_restores_the_default,
               m156_a_silent_chart_opens_on_the_live_state, m157_the_log_moves_with_the_version)
    # WHAT RUNS: everything, or with --new only what the record has not seen bite. Nothing is excluded on a claim about
    # what it depends on — the record is the only input.
    existing = {f.__name__ for f in fns}
    if args.new:
        rec = (load_chain_record() or {}).get("verdicts", {})
        fns = tuple(f for f in fns if rec.get(f.__name__) != "BITES")
        log_line(f"--new: {len(fns)} mutation(s) not yet recorded as biting: {[f.__name__ for f in fns]}")
        if not fns:
            log_line("nothing to run — no build, no gate (run the gates themselves with tools/check.py)")
            return 0
    preflight(fns)
    # THE TREE MUST BE CLEAN OF STRAYS (night 50): a module in hub/modules/ that git does not track
    # is a scratch file some killed step left behind (the 261010 tuner-card leak — three built doors
    # carried a phantom card). Refuse to start and name it; nothing here removes it.
    if refuse_strays():
        return 1
    reach_census()
    build()   # the chain starts from a build of THIS tree, whatever a killed step left in hub/build (night 50)
    log_line(f"reach census: {len(REACH['doors'])} doors, {len(REACH['of'])} reached files\n")
    verdicts = {}
    for fn in fns:
        LIVE["mutation"] = fn.__name__; LIVE["touched"] = set()
        n_before = len(results)
        try:
            fn()
        except BuildBroken as e:
            record(fn.__name__, False, "the BUILD broke, so the suite never ran "
                   "against this mutation: " + str(e))
        except AssertionError as e:
            record(fn.__name__, False, "the mutation anchor rotted — the harness "
                   "must be updated with the code it mutates: " + str(e))
        verdicts[fn.__name__] = "BITES" if all(ok for ok, _, _ in results[n_before:]) and len(results) > n_before else "NO BITE"
    LIVE["mutation"] = None; LIVE["touched"] = set()
    build()
    r = suite(every=True)
    green = r.returncode == 0
    log_line("\nreverted and rebuilt: suite %s" % ("GREEN" if green else "RED — SOURCES MAY BE DIRTY: %s" % fail_lines(r)))
    bad = [n for ok, n, _ in results if not ok]
    log_line("%d/%d mutations behaved as required" % (len(results) - len(bad), len(results)))
    log_line(f"log: {LOG['path']}")
    for n in bad:
        print("  DID NOT BITE: " + n)
    if green:
        write_chain_record(verdicts, green, "new" if args.new else "full", existing)
        log_line(f"record written: {CHAIN_RECORD.relative_to(REPO)} — {'merged the verdicts that bit' if args.new else 'rewritten whole'}")
    else:
        log_line("record NOT written — the suite was not green after the run")
    return 0 if green and not bad else 1


if __name__ == "__main__":
    sys.exit(main())
