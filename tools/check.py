#!/usr/bin/env python3
"""check.py — EVERY GATE, ONE COMMAND (2026-09-30, Daniel's ruling: a change closes on the gates).

  python3 tools/check.py            engine · hub · the door gate in every door · urls · art · search · feeds · check_site · check_studies · check_tools ·
                                    generator identity · the CI path partition   (~7–8 min)
  python3 tools/check.py --doors plain,scribe
                                    the same, with the door gate limited to the named doors

Runs every gate even when one fails, so one run shows everything; prints each gate's verdict and seconds, the failing
lines of any that failed, and the log paths. Exit 0 only when every gate is green. Nothing here is new — it is the
gates that already exist, in the order a close runs them. Mutations (hub/tests/bite.py) are separate and opt-in.
"""
import argparse
import datetime
import subprocess
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
OUT = REPO / "hub" / "tests" / "out"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--doors", default=None, help="comma-separated doors for the door gate (default: every door)")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    stamp = datetime.datetime.now().strftime("%m%d-%H%M%S")
    door_cmd = ["python3", "hub/tests/door_locks.py"] + (["--doors", a.doors] if a.doors else [])
    gates = [
        ("engine", ["sh", "-c", "node --test engine/tests/*.test.mjs"]),   # 261119: Node 22 refuses a bare directory — the gate failed before it tested anything
        ("hub", ["sh", "-c", "node --test hub/tests/*.test.mjs"]),
        ("build", ["node", "hub/tools/build.mjs"]),
        ("doors", door_cmd),
        ("player", ["python3", "hub/tests/player_door.py"]),   # 261120: the player door's own Done when, cross-origin
        ("link", ["python3", "hub/tests/multetudes_link.py"]),   # 261120: Multetudes opens a link, copies embed code
        ("focus", ["python3", "hub/tests/focus_journal.py"]),   # 261217: the focus journal — written, saved, opened again offline
        ("focus-apps", ["python3", "hub/tests/focus_apps.py"]),   # 261217: one journal, études of every app, live and saved
        ("foot", ["python3", "hub/tests/neck_foot.py"]),   # 261120: the sequence above the legend, still through every chord
        ("key-colours", ["python3", "hub/tests/key_colours.py"]),   # 261218: every lit note in the three early studies wears its degree in the KEY
        ("modes-boxes", ["python3", "hub/tests/modes_boxes.py"]),   # 261222: Modes from Pentatonic Boxes, neck = box = data in every key and mode, and nothing moves
        ("journal-file", ["node", "tools/slog_journal.mjs", "--check"]),   # 261223: the Slog's journal box is what its sources make
        ("journal-box", ["python3", "hub/tests/journal_box.py"]),   # 261223: your journal, first on the Slog: written, kept, saved, opened, never lost
        ("journal-paper", ["python3", "hub/tests/journal_paper.py"]),   # 261224: the Focus journal as a PDF and a Word file: the notes printed are the engine's
        ("space", ["python3", "hub/tests/space_play.py"]),   # 261222: the space bar starts and stops, in every app with a play control
        ("open-audio", ["python3", "hub/tests/open_audio.py"]),   # 261229: Open audio worked by hand: ends drag, Undo undoes, a line has no chords, a beatbox is drums
        ("color-spelling", ["python3", "tools/color_spelling.py"]),   # 261218: "color", never "colour", in what a visitor reads (Daniel)
    ("parity", ["python3", "hub/tests/player_parity.py"]),   # 261121: the player plays what Multetudes plays, every object
        ("voices", ["python3", "hub/tests/voice_render.py"]),   # 261121b: the voices, offline-rendered — the pad holds the barline, no click, the ceiling
        ("urls", ["python3", "tools/check_urls.py"]),                # the URL ledger: no published address disappears
        ("art", ["node", "tools/site_art.mjs", "--check"]),          # the cover art is what the engine derives
        ("neck", ["node", "tools/neck_demo.mjs", "--check"]),        # the home neck's payload is what the engine derives
        ("search", ["python3", "tools/search_words.py", "--check"]), # search has read every study as it is published now
        ("songs", ["node", "tools/song_library.mjs", "--check"]),    # 261220: the Song Library — chords only, the title rule, the record, the copies (charter §6)
        ("feeds", ["python3", "tools/feeds.py", "--check"]),         # the feeds, the sitemap and the search index say what the pages say
        ("check_site", ["python3", "tools/check_site.py"]),          # the site: links, CNAME, .nojekyll, deploy records
        ("fence", ["python3", "tools/etude_fence.py"]),
        ("guides", ["python3", "tools/user_guides.py", "--check"]),  # 261221: every app has a user guide, and it keeps up with its app              # 261120: an étude block becomes a player; bad/custom fails
        ("slog", ["python3", "tools/slog_post.py", "--selftest"]),   # 261218: the Slog desk's one writer: Markdown to a post, refusals by line
        ("check_studies", ["python3", "tools/check_studies.py"]),    # the locks: every study, player and étude as published
        ("check_tools", ["python3", "tools/check_tools.py", "--offline"]),  # the pinned tools, and each one offline from file://
        ("generators", ["python3", "tools/generator_identity.py"]),  # moved out of check_site (night 82): the app's subject
        ("paths", ["python3", "tools/paths.py", "check"]),           # every tracked path in exactly one CI set (night 82)
    ]
    results = []
    for name, cmd in gates:
        log = OUT / f"check-{stamp}-{name}.log"
        t = time.time()
        r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True)
        secs = time.time() - t
        log.write_text(r.stdout + r.stderr)
        results.append((name, r.returncode, secs, log))
        print(f"{'GREEN' if r.returncode == 0 else 'RED  '}  {name:<10} {secs:6.1f} s   {log.relative_to(REPO)}", flush=True)
        if r.returncode:
            bad = [ln for ln in (r.stdout + r.stderr).splitlines()
                   if ln.startswith(("FAIL", "not ok", "PROBLEM", "Error", "error")) or "✖" in ln][:8]
            for ln in bad:
                print("         " + ln[:200])
    red = [n for n, rc, _, _ in results if rc]
    print(("ALL GREEN" if not red else f"RED: {', '.join(red)}") + f" — {sum(s for _, _, s, _ in results):.0f} s total")
    return 1 if red else 0


if __name__ == "__main__":
    sys.exit(main())
