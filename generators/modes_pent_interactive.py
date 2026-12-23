#!/usr/bin/env python3
"""Interactive single-file HTML edition of Modes from Pentatonics — the page's v2, in the family's interface (any key).

Importing the base generator (modes_pent) re-runs ALL of its assertions and
rebuilds the canonical PDF first. This script then DERIVES the five boxes in
all 12 chromatic keys (properly spelled), re-running the full assertion suite
per key, and materializes every dot for both the major and relative-minor
hearing into one self-contained HTML. The JS computes no music.

Box numbering (RATIFIED, matches the print edition): Box 1 anchors on the
RELATIVE MINOR root on the low E string; numbering is fixed per key and does
NOT change with the hearing toggle. (Internal derivation nums anchor on the
major root; MIN_NUM in the template maps them to display numbers.) The stack
displays boxes in neck order, lowest frets first.

Regression: the C-key derivation must reproduce the base generator's five box
shapes exactly (up to the octave placement of one pattern).
"""
import json
import re
import subprocess
from pathlib import Path

import modes_pent as mp   # side effect: asserts everything + rebuilds the PDF
import atetudes_bridge as bridge   # night 39: the engine and the hub cards, inlined byte-faithful

# ---------------- spelling ----------------
LETTERS = "CDEFGAB"
NAT = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
ACC = {-2: "bb", -1: "b", 0: "", 1: "#", 2: "##"}
KEYS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]
MAJOR = [0, 2, 4, 5, 7, 9, 11]

def spell_major(tonic):
    l0 = tonic[0]
    pc0 = (NAT[l0] + {"": 0, "#": 1, "b": -1}[tonic[1:]]) % 12
    names, pcs = [], []
    for i, step in enumerate(MAJOR):
        L = LETTERS[(LETTERS.index(l0) + i) % 7]
        pc = (pc0 + step) % 12
        d = (pc - NAT[L]) % 12
        if d > 2:
            d -= 12
        names.append(L + ACC[d])
        pcs.append(pc)
    return names, pcs

def hexc(rgb):
    return "#%02X%02X%02X" % tuple(round(v * 255) for v in rgb)

# THE SPEC'S HEXES (§2.1), read from the engine's one palette. The print generator states them as 0-1 RGB, which rounds to
# a neighbouring hex (#3D8C2E for #3C8B2F); the Spec lists both side by side, at most 5 of 255 apart (amber).
HEX = bridge.degree_colors()

def dot_side(lab):
    color, printed = HEX[lab.strip("b#")], hexc(mp.DEG_COLOR[lab])
    off = max(abs(int(color[i:i + 2], 16) - int(printed[i:i + 2], 16)) for i in (1, 3, 5))
    assert off <= 5, f"degree {lab}: the print palette ({printed}) is not the Spec's {color}"
    return {"lab": lab, "color": color, "dark": lab in mp.LIGHT_MARKS}

# ---------------- the fourth column (Daniel, 2026-12-22: "extend this beyond the Major scale") ----------------
# A pentatonic leaves two gaps, and each can be filled two ways: 4 or #4, 7 or b7. That is four modes from each home. The
# print edition (modes_pent) draws the three that belong to a major scale; the fourth, #4 with b7, is melodic minor.
GAPS = ((5, 6), (11, 10))              # the two gaps, from the major home: 4 or #4, 7 or b7
SETS_PC = mp.SETS_PC + [({6}, {10})]
assert sorted((min(a), min(b)) for a, b in SETS_PC) == sorted((a, b) for a in GAPS[0] for b in GAPS[1]), "the columns are not every way to fill the gaps"
MEL_MINOR = [0, 2, 3, 5, 7, 9, 11]
PARENT = 7                             # its tonic: a 5th above the major home (E melodic minor for A)
ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"]
_mel = frozenset((PARENT + d) % 12 for d in MEL_MINOR)
assert (PARENT + MEL_MINOR[3]) % 12 == 0 and (PARENT + MEL_MINOR[1]) % 12 == 9, "Lydian dominant is the 4th mode, Dorian b2 the 2nd"
MODE_PCS = {**mp.MODE_PCS, "Lydian dominant": set(_mel), "Dorian b2": set(_mel)}
TOP = mp.TOP + [("Lydian dominant", "IV7", "#4", "b7", "#11 · b7")]
BOT = mp.BOT + [("Dorian b2", "ii-7", "6", "b2", "b9 · 13")]
for (red, gold), top, bot in zip(SETS_PC, TOP, BOT):      # the numbers on the buttons are the notes' own, from each home
    assert (mp.IVL_C[min(red)], mp.IVL_C[min(gold)], mp.IVL_A[min(red)], mp.IVL_A[min(gold)]) == (*top[2:4], *bot[2:4]), f"{top[0]} / {bot[0]}: wrong added degrees"

# ---------------- per-key derivation (assertions re-run per key) ----------------
OPENS = mp.OPENS
PENT_DEG = [0, 2, 4, 7, 9]            # major-pent degrees: R 2 3 5 6

def derive_key(key):
    names7, pcs7 = spell_major(key)
    pc0 = pcs7[0]
    keymap = dict(zip(pcs7, names7))
    def alter(name, delta):
        n = {"bb": -2, "b": -1, "": 0, "#": 1, "##": 2}[name[1:]]
        return name[0] + ACC[n + delta]
    keymap[(pc0 + 6) % 12] = alter(names7[3], +1)    # the #4 family (Lydian)
    keymap[(pc0 + 10) % 12] = alter(names7[6], -1)   # the b7 family (Mixolydian side)
    pent = {(pc0 + d) % 12 for d in PENT_DEG}
    tr = lambda m: {(pc + pc0) % 12: v for pc, v in m.items()}
    ivl_C = tr(mp.IVL_C)               # labels vs the major root
    ivl_A = tr(mp.IVL_A)               # labels vs the relative-minor root
    sets_pc = [({(p + pc0) % 12 for p in r}, {(p + pc0) % 12 for p in g})
               for r, g in SETS_PC]
    mode_pcs = {m: {(p + pc0) % 12 for p in s} for m, s in MODE_PCS.items()}

    def spp(o):
        fs = [f for f in range(0, 19) if (o + f) % 12 in pent]
        return list(zip(fs, fs[1:]))

    def build_box(anchor):
        pair0 = next(pq for pq in spp(OPENS[0]) if pq[0] == anchor)
        mid = sum(pair0) / 2
        return [min(spp(o), key=lambda pq: (abs(sum(pq) / 2 - mid), pq[0]))
                for o in OPENS]

    boxes = {}
    for num, d in enumerate(PENT_DEG, start=1):        # Box 1 anchors on the major root
        apc = (pc0 + d) % 12
        a = ((apc - OPENS[0] - 1) % 12) + 1            # low-E anchor fret in 1..12
        box = build_box(a)
        pcs_box = {(o + f) % 12 for o, pq in zip(OPENS, box) for f in pq}
        assert pcs_box == pent, f"{key} box {num}: pcs != pentatonic"
        assert max(q for _, q in box) - min(p for p, _ in box) <= 4, f"{key} box {num} span"
        bmin = min(p for p, _ in box)
        bmax = max(q for _, q in box)
        lo, extra = bmin - 1, 0
        if lo < 0:                     # box sits at the nut: no fret -1 —
            lo, extra = 0, 1           # recover coverage one fret to the right
        window = list(range(lo, bmax + 1 + extra))
        sets = []
        for si, (red, gold) in enumerate(sets_pc):
            dots, sounded = [], set()
            for s, o in enumerate(OPENS):
                for f in box[s]:
                    pc = (o + f) % 12
                    dots.append({"s": s, "f": f, "kind": "pent", "midi": o + f,
                                 "note": keymap[pc],
                                 "C": dot_side(ivl_C[pc]), "A": dot_side(ivl_A[pc])})
                    sounded.add(pc)
                for f in window:
                    pc = (o + f) % 12
                    if pc in red or pc in gold:
                        dots.append({"s": s, "f": f,
                                     "kind": "red" if pc in red else "gold",
                                     "midi": o + f, "note": keymap[pc],
                                     "C": dot_side(ivl_C[pc]), "A": dot_side(ivl_A[pc])})
                        sounded.add(pc)
            # ONE PLACE PER PITCH (Daniel, 2026-12-23): the window's extra fret can find a mode tone the box already has on the
            # next string, the same note and not its octave. The copy that goes is the one outside the pentatonic's own frets.
            for m in {d["midi"] for d in dots}:
                same = [d for d in dots if d["midi"] == m]
                if len(same) > 1:
                    spare = [d for d in same if not bmin <= d["f"] <= bmax]
                    assert len(same) == 2 and len(spare) == 1 and spare[0]["kind"] != "pent", f"{key} box {num} set {si}: which copy of {m} goes?"
                    dots.remove(spare[0])
            assert len({d["midi"] for d in dots}) == len(dots), f"{key} box {num} set {si}: a pitch twice"
            assert {(OPENS[d["s"]] + d["f"]) % 12 for d in dots} == sounded, f"{key} box {num} set {si}: a note was lost"
            for table in (TOP, BOT):
                mode = table[si][0]
                assert sounded == mode_pcs[mode], f"{key} box {num} {mode}: wrong window"
            for kind in ("red", "gold"):
                n = sum(1 for d in dots if d["kind"] == kind)
                assert n >= 2, f"{key} box {num} set {si}: {kind} x{n}"
            added = [(d["s"], d["f"]) for d in dots if d["kind"] != "pent"]
            comps, seen = [], set()
            for start in added:
                if start in seen:
                    continue
                comp, stack = [], [start]
                seen.add(start)
                while stack:
                    cur = stack.pop()
                    comp.append(cur)
                    for nb in added:
                        if nb not in seen and max(abs(nb[0] - cur[0]), abs(nb[1] - cur[1])) == 1:
                            seen.add(nb)
                            stack.append(nb)
                comps.append(sorted(comp))
            sets.append({"dots": dots, "loops": comps})
        used = {d["f"] for one in sets for d in one["dots"]}          # one window for all four modes, so a box never moves with the mode
        boxes[num] = {"window": [f for f in window if min(used) <= f <= max(used)], "sets": sets}
    order = sorted(boxes, key=lambda n: boxes[n]["window"][0])
    # THE WHOLE NECK (2026-12-22): every place the pentatonic and the mode tones fall, frets 0 to NECK. `tones` says what
    # each is once per key, with its kind in each of the four sets (null = not in that mode); `field` is [string, fret, tone].
    tones, seat = [], {}
    for pc in sorted(pent | set().union(*(r | g for r, g in sets_pc)), key=lambda q: (q - pc0) % 12):
        seat[pc] = len(tones)
        tones.append({"note": keymap[pc], "C": dot_side(ivl_C[pc]), "A": dot_side(ivl_A[pc]),
                      "kind": ["pent" if pc in pent else "red" if pc in r else "gold" if pc in g else None
                               for r, g in sets_pc]})
    field = [[s, f, seat[(o + f) % 12]] for s, o in enumerate(OPENS) for f in range(NECK + 1) if (o + f) % 12 in seat]
    at = {(s, f): tones[t] for s, f, t in field}
    for num, box in boxes.items():                     # the neck and the boxes are one derivation, note for note
        for si, setd in enumerate(box["sets"]):
            for d in setd["dots"]:
                t = at[(d["s"], d["f"])]
                assert (t["note"], t["C"], t["A"], t["kind"][si]) == (d["note"], d["C"], d["A"], d["kind"]), \
                    f"{key} box {num} set {si}: the neck disagrees at string {d['s']} fret {d['f']}"
    for si in range(len(SETS_PC)):
        for table in (TOP, BOT):
            assert {(OPENS[s] + f) % 12 for s, f, t in field if tones[t]["kind"][si]} == mode_pcs[table[si][0]], \
                f"{key} set {si}: the neck is not the mode"
    # THE SCALE EACH MODE COMES FROM (Daniel, 2026-12-22), found, not stated: the one major or melodic minor scale with these
    # seven notes, and which of its modes each home makes. The roman numeral beside it must name the same degree.
    parents = []
    for si, (r, g) in enumerate(sets_pc):
        pcs = pent | r | g
        found = [(t, name, [(t + d) % 12 for d in steps]) for name, steps in (("major", MAJOR), ("melodic minor", MEL_MINOR))
                 for t in range(12) if {(t + d) % 12 for d in steps} == pcs]
        assert len(found) == 1, f"{key} set {si}: {len(found)} parent scales"
        tonic, name, scale = found[0]
        words = {}
        for side, home, table in (("C", pc0, TOP), ("A", (pc0 + 9) % 12, BOT)):
            n = scale.index(home) + 1
            assert re.match("[ivIV]+", table[si][1]).group().upper() == ROMAN[n - 1], f"{key} {table[si][0]}: {table[si][1]} is not degree {n}"
            words[side] = f"{n}{ {1: 'st', 2: 'nd', 3: 'rd'}.get(n, 'th')} mode of {keymap[tonic]} {name}"
        parents.append(words)
    return {"maj": key, "min": keymap[(pc0 + 9) % 12], "parents": parents,
            "order": order, "boxes": boxes, "tones": tones, "field": field}

NECK = 17                              # the last fret drawn, the same in every key so the neck never changes size
KEYDATA = {k: derive_key(k) for k in KEYS}
assert max(f for k in KEYDATA.values() for b in k["boxes"].values() for f in b["window"]) <= NECK, "a box runs off the neck"
assert max(len(b["window"]) for k in KEYDATA.values() for b in k["boxes"].values()) <= 6, "a box wider than the page draws (BOXW)"

# regression: C-key patterns must reproduce the base generator's shapes
c_shapes = {tuple(tuple(pq) for pq in
                  [(p % 12, q if q - p <= 4 else q) for p, q in
                   [((pr[0]) % 12, (pr[0]) % 12 + (pr[1] - pr[0])) for pr in box]])
            for box in ()}  # (structural check below instead)
def shape_of(box):
    base = min(p for p, _ in box)
    return tuple((p - base, q - base) for p, q in box)
mp_shapes = {shape_of(b) for b in mp.BOX_SHAPES.values()}
my_shapes = set()
for num in KEYDATA["C"]["boxes"]:
    win = KEYDATA["C"]["boxes"][num]["window"]
    pent_dots = [d for d in KEYDATA["C"]["boxes"][num]["sets"][0]["dots"] if d["kind"] == "pent"]
    per_s = {}
    for d in pent_dots:
        per_s.setdefault(d["s"], []).append(d["f"])
    box = [tuple(sorted(per_s[s])) for s in range(6)]
    my_shapes.add(shape_of(box))
assert my_shapes == mp_shapes, "C-key regression failed: shapes differ from the book"
print(f"derived {len(KEYS)} keys x 5 boxes x {len(SETS_PC)} sets, all asserted; "
      f"C-key shapes match the book ({len(mp_shapes)}/5)")

# ---------------- the chords in each scale (Daniel, 2026-12-23: "chords from the scale", and a pad from them) ----------------
# Named by the engine, by degree from the major home, one table for all twelve keys (scale_chords.mjs refuses if two keys
# disagree). Every role is checked here against the notes themselves, by pitch class.
def _pc(n):
    return (NAT[n[0]] + {"bb": -2, "b": -1, "": 0, "#": 1, "##": 2}[n[1:]]) % 12

def scale_chords(si):
    scales = []
    for k in KEYDATA.values():
        at = LETTERS.index(k["maj"][0])
        scales.append(sorted((t["note"] for t in k["tones"] if t["kind"][si]), key=lambda n: (LETTERS.index(n[0]) - at) % 7))
        assert [n[0] for n in scales[-1]] == [LETTERS[(at + i) % 7] for i in range(7)], f"{k['maj']} set {si}: not seven letters"
    run = subprocess.run(["node", str(Path(__file__).resolve().parent / "scale_chords.mjs")], input=json.dumps(scales), capture_output=True, text=True)
    assert run.returncode == 0, f"scale_chords.mjs: {run.stderr.strip()[:300]}"
    got = json.loads(run.stdout)
    assert len(got["stacks"]) == 99 and len(got["row"]) == 7, "not every choice of three notes or more, or not seven chords"
    said = [(root, int(mask), roles) for mask, (root, _, roles) in got["stacks"].items()] + [(i, mask, roles) for i, (mask, _, roles) in enumerate(got["row"])]
    for scale in scales:
        for root, mask, roles in said:
            notes = [n for i, n in enumerate(scale) if mask >> i & 1]
            assert len(notes) == len(roles) and mask >> root & 1, f"{scale[root]}: roles do not fit"
            for n, role in zip(notes, roles):
                deg = role.lstrip("b#")
                want = (0 if deg == "R" else MAJOR[(int(deg) - 1) % 7]) + role.count("#") - role.count("b")
                assert (_pc(n) - _pc(scale[root]) - want) % 12 == 0, f"{n} is not the {role} of {scale[root]}"
    return got

CHORDS = [scale_chords(si) for si in range(len(SETS_PC))]
print("chords: " + " | ".join(" ".join(KEYDATA["A"]["maj"] * (i == 0) + ("" if i == 0 else str(i + 1)) + c[1] for i, c in enumerate(x["row"])) for x in CHORDS)
      + f" · {sum(len(x['stacks']) for x in CHORDS)} stacks named, every role checked in 12 keys")

sets_meta = []
for si in range(len(SETS_PC)):
    m, fn, rd, gd, tn = TOP[si]
    mm, mfn, mrd, mgd, mtn = BOT[si]
    sets_meta.append({
        "C": {"mode": m, "func": fn, "adds": [dot_side(rd), dot_side(gd)], "tens": tn},
        "A": {"mode": mm, "func": mfn, "adds": [dot_side(mrd), dot_side(mgd)], "tens": mtn},
        "maj": m, "min": mm,
    })

DATA = {"keydata": KEYDATA, "keys": KEYS, "sets": sets_meta, "chords": CHORDS, "neck": NECK, "fam": HEX,
        "ink": "#212126", "gray": "#73737A", "light": "#CCCCCE"}

# THE PAGE (v2, 2026-12-22, Daniel: "consistent with the family of tools", keeping "its education value"). It is laid out by
# the doors' own shell (bridge.door_page): metronome and notepad first, then the key and the mode beside the mixer, then the
# neck, then the five boxes, then the practice log. What the page teaches is unchanged and said in this order: a pentatonic
# box you know, plus two notes, is a mode; the same notes heard from the other home are another. The page is an OUTPUT:
# fixes go here, never in the published file.
VERSION = "2.1.2"
TEMPLATE = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Modes from Pentatonic Boxes — Interactive Guitar Fretboard Map</title>
<meta name="description" content="Learn the modes the easy way: every mode is a guitar pentatonic box you already know, plus two notes. Interactive fretboard map in every key — see it, flip it, hear it.">
<meta property="og:title" content="Modes from Pentatonic Boxes">
<meta property="og:description" content="Every mode is a guitar pentatonic box plus two notes. An interactive fretboard map in every key — see it, flip it, hear it.">
<script id="themeBoot">__THEME_BOOT__</script>
<style>
/* ===== the doors' page grammar: hub/shell.mjs, hub/card-shell.mjs, hub/readout-grammar.mjs, hub/tools/build.mjs (the bridge) ===== */
__DOOR_CSS__
/* ===== hub/modules/notepad-card.mjs · styles, VERBATIM (the bridge) — host-conformance pins these bytes ===== */
__NOTEPAD_CSS__
/* ===== hub/modules/metronome-card.mjs · styles, VERBATIM (the bridge) ===== */
__METRONOME_CSS__
/* ===== hub/bpm-field.mjs · the one bpm field's look, VERBATIM (the bridge) ===== */
__CLOCK_FIELD_CSS__
/* ===== hub/modules/theme-switch.mjs · styles, VERBATIM (the bridge) ===== */
__THEME_CSS__
/* ===== this page's own ===== */
#notepadCard #noteCol{padding-left:0}
#notepadCard #npTitle{width:336px}   /* this page's name is long; a field that clips its value does not visibly hold it */
.cardrow>.card{min-width:0}
.mini{display:inline-flex;gap:4px;flex:0 0 auto}
.mini button{font:inherit;font-size:11px;min-width:29px;padding:3px 8px;border:1px solid var(--line);border-radius:6px;
  background:var(--field,#fff);color:var(--ink);cursor:pointer;letter-spacing:0;text-transform:none;font-weight:normal}
.mini button:hover{border-color:var(--ink)}
.mini button[aria-pressed="true"]{background:var(--ink);color:var(--onink,#fff);border-color:var(--ink)}
.mxLab{font-size:12px;color:var(--gray);width:36px}
.mxVal{font-size:13px;width:30px;text-align:right}
.mxTop{align-items:center} .mxTop select{margin-left:4px} .row2.mxTop>.rowEnd{align-items:center}
.lab{font-size:12px;color:var(--gray)}
/* the key and the mode */
.cent{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:14px 30px}
.cent .lab{margin:0 0 4px}
/* the key: the family's red tile (hub/modules/harmony-card.mjs #hcKey). Here home moves with the mode, so the tile shows the home
   heard, and the list under it, a real select laid over the tile, names each key by both its homes */
.keyrow{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.keytile{position:relative;flex:0 0 auto;width:72px;height:52px;border-radius:8px;display:flex;align-items:center;justify-content:center;gap:7px;font-size:20px;font-weight:bold}
#hcKey{background:var(--red);color:#fff}   /* the key, under the family's own name for it: the one control golden rule 8 lets wear the Root's red */
.keytile::after{content:"";width:7px;height:7px;border:solid #fff;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg)}
.keytile select{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer;font-size:16px}
.keytile:focus-within{outline:2px solid var(--ink);outline-offset:2px}
.keysay{font-size:13px;line-height:18px;color:var(--gray)} .keysay b{display:block;color:var(--ink);white-space:nowrap}
#setSeg{display:grid;grid-template-columns:78px repeat(4,minmax(0,1fr));gap:6px}
#setSeg .home{font-size:11px;line-height:1.3;color:var(--gray);align-self:center}
#setSeg .home b{display:block;font-size:13px;color:var(--ink);white-space:nowrap}
#setSeg button{display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:5px;padding:8px 2px;font-size:13px;line-height:16px;font-weight:600}
#setSeg .nm{display:flex;flex-direction:column;justify-content:center;min-height:32px} #setSeg .nm small{font-size:11.5px;line-height:14px;font-weight:600}
#setSeg button.same{border-color:var(--ink)}
.chips{display:inline-flex;gap:4px}
.chip{display:inline-flex;align-items:center;justify-content:center;width:21px;height:21px;font-size:10.5px;font-weight:700;line-height:1;color:#fff}
.chip.sq{border-radius:4px} .chip.ci{border-radius:50%}
.chip.dark{color:#212126}
.sameline{font-size:11.5px;color:var(--gray);line-height:1.45;margin-top:8px}
.cap .capname{font-size:22px;font-weight:bold;letter-spacing:-.2px;line-height:28px;height:28px;white-space:nowrap}
.cap .fn{font-size:13px;font-weight:600;color:var(--gray);line-height:18px;height:18px;white-space:nowrap}
.cap .sum{display:flex;gap:10px;margin-top:10px}
.cap .part{min-width:0}
.cap .part .chips{gap:5px}
.cap .part.out{opacity:.35}
.cap .tile{display:flex;flex-direction:column;align-items:center;gap:4px;width:34px;font-size:12px;font-weight:600;line-height:16px}
.cap .tile .chip{width:30px;height:30px;font-size:13px}
.cap .plus{font-size:20px;line-height:30px;color:var(--gray)}
.cap .what{font-size:11.5px;color:var(--gray);line-height:16px;margin-top:5px}
#meltSeg{margin-top:12px}
/* the neck */
#neck{width:100%;overflow:hidden;touch-action:pan-y}
#neck svg{display:block;width:100%}
.neckbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:2px 0 8px}
#boxSeg button{min-width:66px}
#boxSeg button small{font-size:11px;font-weight:normal;opacity:.75;margin-left:4px}
.headclock{display:inline-flex;align-items:center;gap:8px;flex:0 0 auto;font-weight:normal;text-transform:none;letter-spacing:0}
.headclock .chk{margin:0;font-size:12px;color:var(--gray)}
.legend button{font:inherit;color:inherit;background:none;border:0;padding:2px 0;cursor:pointer}
.legend button:hover,.legend button[aria-pressed="true"]{color:var(--ink)}
.legend button[aria-pressed="true"]{font-weight:bold;text-decoration:underline;text-underline-offset:3px}
.dot{cursor:pointer;transition:opacity .15s}
.dot .mk{transition:fill .3s}
.dot.dim{opacity:.22}
.ring{fill:none;stroke:var(--ink);stroke-width:2.4;opacity:0;pointer-events:none;transition:opacity .15s}
.dot.hot .ring{opacity:1}
.nomelt .added{display:none}
.frame{fill:none;stroke:#73737A;stroke-width:1.6;pointer-events:none}
.loop{fill:none;stroke:#73737A;stroke-width:1.8;pointer-events:none}
/* the boxes */
.boxbody{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px 28px;align-items:start;user-select:none;-webkit-user-select:none}   /* left the box and what plays it, right the mode and its chords, the places along the foot */
.bleft{display:flex;flex-direction:column;gap:10px;min-width:0}
.boxfig svg{max-width:100%;height:auto;display:block;margin:0 auto}
.addcol{display:flex;gap:16px} .pctl{height:30px;display:flex;align-items:center;white-space:nowrap}   /* the switch for the two added notes sits with them (Daniel, 2026-12-23) */
/* under a box's mode name: the home it is heard from, and what its neck shows and plays, two switches in two halves */
.boxbar{display:flex;align-items:center;justify-content:space-between;gap:8px}
.boxbar button{position:relative;min-height:32px!important}   /* a finger gets 44px, below; the button stays the size it reads best */
.boxbar .hear{display:inline-flex;gap:0;flex:0 0 auto}
.boxbar .hear button{min-width:74px;margin:0;border-radius:0} .boxbar .hear button:first-child{border-radius:8px 0 0 8px} .boxbar .hear button:last-child{border-radius:0 8px 8px 0;border-left:0}
.boxbar .view button{min-width:0;padding-left:11px;padding-right:11px} .boxbar button:disabled{opacity:.4;cursor:default}
/* everything a box sounds, in one strip under its neck (Daniel, 2026-12-23: "get all the transport elements together") */
.plays{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid var(--line);border-radius:10px;overflow:hidden}
.plays button{font:inherit;font-size:13px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:38px;padding:0 4px;border:0;background:none;color:var(--ink);cursor:pointer}
.plays button+button{border-left:1px solid var(--line)} .plays button:disabled,.chordsay button:disabled{opacity:.4;cursor:default}
.plays button:hover:enabled{background:var(--line)} .plays svg{fill:currentColor;flex:none} .plays .halt{display:none}
.plays .playing{background:var(--ink)!important;color:var(--onink,#fff)} .plays .playing .go{display:none} .plays .playing .halt{display:inline}
/* the tiles pick notes, the row picks one of the scale's seven chords. A picked tile wears a ring; no color changes to say so */
button.tile{border:0;background:none;color:inherit;font-family:inherit;padding:0;cursor:pointer}
button.tile[aria-pressed=true] .chip{box-shadow:0 0 0 2px var(--field,#fff),0 0 0 4px var(--ink)!important}
button.tile:focus-visible{outline:2px solid var(--gray);outline-offset:5px;border-radius:6px}
.picking button.tile[aria-pressed=false]{opacity:.38} .picking .cap .part.out{opacity:1}
.dot.off{opacity:.14}
.chordbox{margin-top:12px} .chordbox .lab{margin-bottom:6px}
.chordrow{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
.chordrow button{font:inherit;font-size:12.5px;font-weight:600;height:32px;padding:0 4px;border:1px solid var(--line);border-radius:8px;background:none;color:var(--ink);cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
.chordrow button:hover{border-color:var(--ink)} .chordrow button.on{background:var(--ink);color:var(--onink,#fff);border-color:var(--ink)}
.chordrow i{width:7px;height:7px;border-radius:50%;flex:none}
.chordsay{display:flex;align-items:center;gap:10px;height:44px;margin-top:8px} .chordsay div{flex:0 0 232px;line-height:17px}   /* room for the longest line, so Clear stays by the name and never moves */
.chordsay b{display:block;font-size:17px;line-height:22px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis} .chordsay span{font-size:11.5px;color:var(--gray);white-space:nowrap}
.chordsay button{font:inherit;font-size:13px;font-weight:600;min-height:32px;padding:0 11px;border:0;border-radius:999px;background:none;color:var(--ink);cursor:pointer} .chordsay button:hover:enabled{background:var(--line)}
.falls{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px 16px;border-top:1px solid var(--line);padding-top:10px;font-size:13px;line-height:21px}
.falls .lab{grid-column:1/-1} .falls .ln{margin-top:4px;min-height:21px;white-space:nowrap} .falls .ln .chip{margin-right:3px;vertical-align:middle}
.falls .ln.out{opacity:.35} .falls .muted{color:var(--gray)}
.boxrow.cur{border-color:var(--gray)}
@media (max-width:900px){.cent{grid-template-columns:minmax(0,1fr)}.modesrow{grid-template-columns:1fr!important}}
@media (min-width:1180px){.chordrow{grid-template-columns:repeat(7,minmax(0,1fr))} .falls{grid-template-columns:auto repeat(3,minmax(0,1fr));align-items:center;column-gap:24px} .falls .lab{grid-column:auto} .falls .ln{margin:0}}
@media (max-width:900px){.addcol{flex-direction:column;gap:4px}}
@media (max-width:760px){.boxbody{grid-template-columns:minmax(0,1fr)} .falls{grid-template-columns:minmax(0,1fr)}}
@media (max-width:600px){
  #setSeg{grid-template-columns:repeat(4,minmax(0,1fr))} #setSeg button{font-size:12.5px} #setSeg .home{grid-column:1/-1;display:flex;gap:4px;align-items:baseline;font-size:12px} #setSeg .home+button~.home{margin-top:4px}
  .cap .sum{gap:6px} .cap .part .chips{gap:2px} .cap .tile{width:32px} .cap .tile .chip{width:28px;height:28px}
  #boxSeg{flex:1 1 100%} #boxSeg button{flex:1 1 0;min-width:0;padding:5px 0} #boxSeg button small{display:block;margin:0}
  .headclock{flex:1 1 100%} #npTitle{max-width:100%}
}
@media (max-width:480px){.board .bh.readhead .readbox{flex:1 1 100%;font-size:13.5px}}
@media (pointer:coarse){.seg button,.mini button,.transport button,.legend button,.card select,.headclock .clk-bpm,.chk{min-height:44px}
  .boxbar button::after{content:"";position:absolute;inset:-6px 0}
  .mini button{min-width:44px;font-size:14px}.legend button{min-width:36px}
  .plays button,.chordsay button{min-height:44px} .chordrow button{height:40px}}
__STAGE_CSS__
</style>
</head>
<body>
<div class="wrap">
<header>
__THEME_TOGGLE__
  <h1>Modes from Pentatonic Boxes</h1>
  <div class="tag">every mode is a pentatonic box you already know, plus two notes · v__VERSION__</div>
</header>
<div class="cardrow" style="grid-template-columns:1fr 3fr">
  <div class="card metro">
    <h2>Metronome</h2>
    <!-- ===== hub/modules/metronome-card.mjs · the four row groups, VERBATIM (the bridge) ===== -->
__METRONOME_ROWS__    <!-- ===== /hub/modules/metronome-card.mjs ===== -->
    <div class="clpsum">A metronome on its own clock, with or without the boxes.</div>
    <div class="hint info">A full metronome on its own clock. When a box plays, it plays eighth notes on this clock, two to a beat. Tick <b>metronome</b> on the neck to hear the click with the boxes, or start it here first. (Shared component: __METRONOME_GUARANTEE__.)</div>
  </div>
  <div class="card" id="notepadCard">
    <h2>Notepad</h2>
    <!-- ===== hub/modules/notepad-card.mjs · the PAD part, VERBATIM — seated beside the metronome as the multetudes door seats it (the bridge) ===== -->
    __NOTEPAD_PAD__
    <!-- ===== /hub/modules/notepad-card.mjs#pad ===== -->
    <div class="hint info">Type here as you practice. Save note files it in the Practice log at the bottom of the page with this map's key, mode, box and tempo, and clears the pad; Restore map on any saved note brings the map back to that moment. Notes stay in this browser on this computer. Export writes one <b>.atchart.md</b> any At-Etudes app can open.</div>
  </div>
</div>
<div class="cardrow modesrow" style="grid-template-columns:minmax(0,1fr) 262px">
  <div class="card" id="mixer" style="order:2">
    <h2>Mixer</h2>
    <div class="row2 mxTop">
      <div><label class="chk" title="the note voice: tone, pluck (plucked string), sustain">voice <select id="noteVoiceSel"></select></label></div>
      <div class="rowEnd"><label class="chk" title="hold the home note under everything; one drone at a time"><input type="checkbox" id="droneChk"> drone</label></div>
    </div>
    <div class="bpmrow" title="the notes' level; muted is this slider at zero">
      <button id="notesMute" class="muteBtn">🔊</button><span class="mxLab">notes</span>
      <input type="range" id="notesVolR" min="0" max="100" value="100" aria-label="notes level"><span class="mxVal" id="notesVolVal">100</span>
    </div>
    <div class="bpmrow" title="the drone's level; muted is this slider at zero">
      <button id="droneMute" class="muteBtn">🔊</button><span class="mxLab">drone</span>
      <input type="range" id="droneVolR" min="0" max="100" value="100" aria-label="drone level"><span class="mxVal" id="droneVolVal">100</span>
    </div>
    <div class="clpsum">What sounds: the voice, the drone, and each one's level.</div>
    <div class="hint info">What sounds, and how loud. The <b>drone</b> holds the home note under everything you play, which is the surest way to hear a mode as a mode: the same notes over a different home are a different sound. It follows the home you chose; each box has a drone of its own that follows that box, and a pad that holds a chord; the pad takes the drone's level. With the notes muted, the boxes still light in time and you play them.</div>
  </div>
  <div class="card" id="centricity" style="order:1">
    <h2>Centricity</h2>
    <div class="cent">
      <div>
        <div class="lab">Home</div>
        <div class="keyrow"><div class="keytile" id="hcKey"><span id="keyHome" aria-hidden="true"></span><select id="keySel" aria-label="Key, by its major and its minor home" title="choose the key"></select></div>
          <div class="keysay"><b id="keyPair"></b>one pentatonic, two homes</div></div>
        <div class="lab">Mode, and the two notes it adds to the pentatonic</div>
        <div class="seg" id="setSeg"></div>
        <div class="sameline">One above the other: the same notes on the neck, heard from a different home.</div>
      </div>
      <div>
        <div id="caption" class="cap">
          <div class="capname" id="capName"></div>
          <div class="fn" id="capFn"></div>
          <div class="sum">
            <div class="part" id="capCore"></div><div class="plus">+</div><div class="part" id="capAdd"></div>
          </div>
        </div>
        <div class="seg" id="meltSeg"><button data-melt="out">pentatonic only</button><button data-melt="in">with the mode tones</button></div>
      </div>
    </div>
    <div class="hint info">Every mode is a pentatonic scale you already know, plus two notes. The red tile is home. Tap it to pick a key: the five boxes of that major pentatonic, which is also its relative minor's, appear on the neck. Pick a mode to see which two notes turn those boxes into it. There are four, because the pentatonic leaves two gaps and each can be filled two ways: 4 or #4, 7 or b7. The first three are modes of a major scale. The fourth, <b>Lydian dominant</b> or <b>Dorian b2</b> from the minor home, is the sound of melodic minor in the same five boxes. The line under the mode's name says which scale it comes from. Then compare the mode directly above or below: nothing moves on the neck, but the home note changes, on the red tile too, so every note changes its number and its color. <b>Pentatonic only</b> takes the two notes away again, on the neck, in the boxes and in what plays.</div>
  </div>
</div>
<div class="board" id="neckBoard">
  <div class="bh readhead"><span>On the neck</span><div class="readbox"><span class="readtext" id="neckRead"></span></div><span class="headspace"></span>
    <span class="headclock"><span class="clk-lab">bpm</span><input type="number" class="clk-bpm" id="neckBpm" min="15" max="300" step="1" aria-label="tempo, beats a minute" title="the tempo — one state, every view; the Metronome card owns the clock">
      <label class="chk" title="hear the click while the boxes play"><input type="checkbox" id="neckClick"> metronome</label><span class="clk-pulse" id="neckPulse"></span></span>
    <span class="mini" id="neckMini"><button id="prevBtn" title="the box below" aria-label="the box below">⏮</button><button id="tourBtn" title="play all five boxes, up the neck" aria-label="play all five boxes, up the neck" aria-pressed="false">▶</button><button id="stopBtn" title="stop" aria-label="stop">⏹</button><button id="nextBtn" title="the box above" aria-label="the box above">⏭</button><button id="repeatBtn" title="repeat this box" aria-label="repeat this box" aria-pressed="false">🔁</button></span></div>
  <div class="neckbar"><span class="lab">Box</span><div class="seg" id="boxSeg"></div></div>
  <div id="neck"></div>
  <div class="legend" id="legend"></div>
  <div class="hint info">The whole neck, with one box lit and framed; the faint notes are the rest of the mode, so you can see how each box joins the next. Squares are the pentatonic you already know; circles in dashed loops are the two mode tones. ▶ plays the five boxes up the neck and 🔁 stays on the lit one. Tap a note to hear it, rest the pointer on one to light its degree everywhere, or tap a color under the neck to keep it lit. Color is function against the home note, never pitch: change the home and the same notes change color.</div>
</div>
<div id="boxes"></div>
<div class="board" id="logBoard">
  <!-- ===== hub/modules/notepad-card.mjs · the markup without the pad part, VERBATIM (the build's own assembly) ===== -->__NOTEPAD_BOARD__
  <!-- ===== /hub/modules/notepad-card.mjs ===== -->
  <div class="hint info">Your saved notes, newest first, each with the map as it stood. Restore map brings it back, Export saves that one note as a file, Delete removes it.</div>
</div>
<footer>Square = the pentatonic core; circle in a dashed loop = a mode tone. Box numbers match the print edition: Box 1 is rooted on the relative minor's root, and the numbers never change with the hearing. Works offline; nothing you make leaves this computer.</footer>
</div>
<script>
/* ===== engine/*.mjs, inlined by generators/atetudes_bridge.py in the hand-inline convention —
   the carrier census (engine/tests/_carriers.mjs) detects these and pins them verbatim ===== */
__ENGINE__
const DATA = __DATA__;
const $ = (id) => document.getElementById(id);
const state = { key: "A", set: 0, root: "C", melt: true, bpm: 140, cur: 5, repeat: false };   // cur: the lit box, by its derivation number (5 = Box 1)
const NOTE_PC = { "C":0,"C#":1,"Db":1,"D":2,"D#":3,"Eb":3,"E":4,"F":5,"F#":6,"Gb":6,
                  "G":7,"G#":8,"Ab":8,"A":9,"A#":10,"Bb":10,"B":11,"Cb":11,"B#":0 };
const SVGNS = "http://www.w3.org/2000/svg";
/* The screen stays on while this page sounds — hub/wake-lock.mjs's keepAwake, verbatim (the bridge) */
__WAKE_LOCK__
const awake = keepAwake(document);
/* The space bar starts and stops — hub/space-play.mjs's spacePlays, verbatim (the bridge) */
__SPACE_PLAY__
/* The ▾ and the ⓘ on every panel, and the faint notes' dimmer — hub/card-shell.mjs and hub/field-dimmer.mjs, verbatim (the bridge) */
__INIT_COLLAPSE__
__INIT_INFO__
__FIELD_DIMMER__

function el(tag, attrs, parent) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function make(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
function kd() { return DATA.keydata[state.key]; }
function family(lab) { return lab.replace(/[b#]/g, ""); }
function homeOf(root) { return root === "C" ? kd().maj : kd().min; }
function heardName(root) { return homeOf(root) + (root === "C" ? " major" : " minor"); }
/** a key by both its homes: "A major / F# minor" */
function keyPair(k) { return DATA.keydata[k].maj + " major / " + DATA.keydata[k].min + " minor"; }
function modeName(root) { return homeOf(root) + " " + DATA.sets[state.set][root].mode; }
// Ratified numbering (matches the print edition): Box 1 anchors on the RELATIVE MINOR root; numbering is fixed per key
// and never changes with the hearing. The derivation numbers anchor on the major root; this maps them.
const MIN_NUM = { 5: 1, 1: 2, 2: 3, 3: 4, 4: 5 };
function dispNum(num) { return MIN_NUM[num]; }

/* ===== sound: engine/voices.mjs's descriptions, realised as hub/modules/audio-card.mjs realises them ===== */
const { NOTE_VOICES, NOTE_VOICE_NAMES, clickSpec, cutoffOf, envelopeOf, hzOf, oscillatorsOf, pluckSamples } = M_VOICES;
let audio = null, notesBus = null, droneBus = null, NOISE_BUF = null;
const mix = { voice: NOTE_VOICE_NAMES[0], notes: 1, drone: 1 };
const strings = new Map(), waves = new Map();
function ac() {
  if (!audio) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio = new Ctor();
    notesBus = audio.createGain(); notesBus.gain.value = mix.notes; notesBus.connect(audio.destination);
    droneBus = audio.createGain(); droneBus.gain.value = mix.drone; droneBus.connect(audio.destination);
  }
  if (audio.state === "suspended") audio.resume();
  return audio;
}
function tone(midi, at, dur) {
  if (mix.notes === 0) return;
  const spec = NOTE_VOICES[mix.voice], { points, start, stop } = envelopeOf(spec, at, dur, 0.24);
  const f = audio.createBiquadFilter(), g = audio.createGain();
  f.type = spec.filter.type; f.frequency.value = cutoffOf(spec.filter, midi); f.Q.value = spec.filter.q;
  let srcs, k = 1;
  if (spec.source.kind === "pluck") {
    if (!strings.has(midi)) {
      const wave = pluckSamples(midi, audio.sampleRate, 1.2, spec.source), buf = audio.createBuffer(1, wave.length, audio.sampleRate);
      buf.getChannelData(0).set(wave); strings.set(midi, buf);
    }
    const src = audio.createBufferSource(); src.buffer = strings.get(midi); srcs = [src];
  } else {
    const o = oscillatorsOf(spec.source); k = o.level;
    srcs = o.cents.map((c) => {
      const src = audio.createOscillator();
      if (spec.source.kind === "wave") {
        const p = spec.source.partials;
        if (!waves.has(p)) waves.set(p, audio.createPeriodicWave(new Float32Array(p.length), Float32Array.from(p)));
        src.setPeriodicWave(waves.get(p));
      } else src.type = spec.source.type;
      src.frequency.value = hzOf(midi); src.detune.value = c;
      return src;
    });
  }
  for (const p of points) {
    if (p.kind === "set") g.gain.setValueAtTime(p.value * k, p.at);
    else if (p.kind === "linear") g.gain.linearRampToValueAtTime(p.value * k, p.at);
    else g.gain.exponentialRampToValueAtTime(Math.max(1e-5, p.value * k), p.at);
  }
  f.connect(g).connect(notesBus);
  for (const src of srcs) { src.connect(f); src.start(start); src.stop(stop); }
}
function play(midi) { const a = ac(); if (a) tone(midi, a.currentTime + 0.01, 0.7); }

/* ---- the drone: the home note, sustained. One at a time: null | "global" (the home chosen above) | a box (its own hearing) ---- */
let droneNodes = null, droneSrc = null;
function droneRootMidi() {
  if (droneSrc === null) return null;
  return 40 + ((NOTE_PC[homeOf(droneSrc === "global" ? state.root : boxState[droneSrc].root)] - 4 + 12) % 12);   // low register, E2..D#3
}
function startDrone(m) {
  if (droneNodes && droneNodes.m === m) return;   // already sounding the right home
  const a = ac(); if (!a) return;
  stopDrone(true);
  const t = a.currentTime, g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.085, t + 0.6);
  const mk = (midi, vol, type) => {
    const o = a.createOscillator(), og = a.createGain();
    o.type = type; o.frequency.value = hzOf(midi);
    og.gain.value = vol; o.connect(og).connect(g); o.start(t);
    return o;
  };
  const os = [mk(m, 0.62, "sine"), mk(m + 12, 0.22, "triangle"), mk(m + 19, 0.28, "sine")];
  g.connect(droneBus);
  droneNodes = { g, os, m };
}
function stopDrone(hard) {
  if (!droneNodes) return;
  const d = droneNodes, t = audio.currentTime; droneNodes = null;
  d.g.gain.cancelScheduledValues(t);
  d.g.gain.setValueAtTime(d.g.gain.value, t);
  d.g.gain.linearRampToValueAtTime(0.0001, t + (hard ? 0.03 : 0.4));
  d.os.forEach(o => o.stop(t + (hard ? 0.06 : 0.5)));
}
function syncDrone() {
  const m = droneRootMidi();
  m === null ? stopDrone(false) : startDrone(m);
  $("droneChk").checked = droneSrc === "global";
  for (const s of slots) { const on = droneSrc === s.num; s.drone.classList.toggle("playing", on); s.drone.setAttribute("aria-pressed", String(on)); }
  awake("drone", droneSrc !== null);
  syncPad();
}
function setDroneSrc(src) { droneSrc = droneSrc === src ? null : src; syncDrone(); }

/* ---- the pad: a box's chord, sustained, one box at a time (Daniel, 2026-12-23). Multetudes' pad voice, seated by the engine
   (padSeat), with one low note: the chord's own root, or, while a drone sounds, the drone's home note, never both ---- */
let padNodes = null, padSrc = null;
function stopPad() {
  if (!padNodes) return;
  const p = padNodes, t = audio.currentTime; padNodes = null;
  p.g.gain.cancelScheduledValues(t); p.g.gain.setValueAtTime(p.g.gain.value, t); p.g.gain.linearRampToValueAtTime(0, t + 0.5);
  for (const o of p.os) o.stop(t + 0.6);
}
function syncPad() {
  const c = padSrc === null ? null : chordOf(boxState[padSrc]);
  if (!c || !c.name) { padSrc = null; stopPad(); }
  else {
    const pcOf = (n) => M_CHORD.pcOf(n), pcs = c.picked.map((t) => pcOf(t.note)), root = pcOf(c.root), low = droneSrc === null, key = [pcs, root, low].join("/");
    if (!padNodes || padNodes.key !== key) {
      const a = ac(); if (!a) return;
      stopPad();
      const { PAD_VOICE: V, PAD_PARTIALS, PAD_LEVEL, padSeat } = M_VOICES, t = a.currentTime, g = a.createGain(), f = a.createBiquadFilter(), os = [];
      if (!waves.has(PAD_PARTIALS)) waves.set(PAD_PARTIALS, a.createPeriodicWave(new Float32Array(PAD_PARTIALS.length), Float32Array.from(PAD_PARTIALS)));
      f.type = V.filter.type; f.frequency.value = V.filter.freq; f.Q.value = V.filter.q;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.5); f.connect(g).connect(droneBus);
      const add = (midi, level, cents) => { const o = a.createOscillator(), v = a.createGain(); o.setPeriodicWave(waves.get(PAD_PARTIALS)); o.frequency.value = hzOf(midi); o.detune.value = cents; v.gain.value = level; o.connect(v).connect(f); o.start(t); os.push(o); };
      for (const m of padSeat(pcs, root)) for (const cents of [-2, 2]) add(m, PAD_LEVEL / 2, cents);
      if (low) { const m = 40 + (root - 4 + 12) % 12; add(m, 0.07, 0); add(m + 12, 0.045, 0); }   // the drone's own register, E2..D#3
      padNodes = { g, os, key };
    }
  }
  awake("pad", padSrc !== null);
  paintPad();
}
function paintPad() {
  for (const s of slots) { const has = !!s.num && !!chordOf(boxState[s.num]).name, on = padSrc === s.num;
    s.pad.disabled = !has; s.pad.title = has ? "hold this chord while you play; one pad at a time" : "pick a chord first"; s.pad.setAttribute("aria-label", s.pad.title); s.pad.classList.toggle("playing", on); s.pad.setAttribute("aria-pressed", String(on)); }
}

/* ===== the neck and the boxes: one drawing vocabulary (Spec §2.2: core = rounded square, added = circle in a dashed loop) ===== */
/** one note. `r` is the mark's half-width; a square is a little narrower than a circle, as the print edition draws them */
function drawDot(parent, d, cx, cy, r, root, onHover) {
  const side = d[root], g = el("g", { class: "dot" }, parent), sq = r * 0.92;
  g.__rec = d;
  if (d.kind === "pent") {
    el("rect", { class: "mk", x: cx - sq, y: cy - sq, width: 2 * sq, height: 2 * sq, rx: r * 0.23, fill: side.color }, g);
    el("rect", { class: "ring", x: cx - r * 1.2, y: cy - r * 1.2, width: r * 2.4, height: r * 2.4, rx: r * 0.43 }, g);
  } else {
    el("circle", { class: "mk", cx, cy, r, fill: side.color }, g);
    el("circle", { class: "ring", cx, cy, r: r * 1.34 }, g);
  }
  g.__lb = el("text", { class: "lb", x: cx, y: cy + r * 0.37, "text-anchor": "middle", "font-family": "Helvetica", "font-weight": "bold" }, g);
  g.__title = el("title", {}, g);
  g.__r = r;
  wearHome(g, root);
  g.addEventListener("mouseenter", () => onHover(g.__lab));
  g.addEventListener("mouseleave", () => onHover(null));
  g.addEventListener("click", () => play(d.midi));
  return g;
}
/** the same physical note, against a home: its color, its number, its name */
function wearHome(g, root) {
  const side = g.__rec[root];
  g.querySelector(".mk").setAttribute("fill", side.color);
  g.__lb.textContent = g.__lab = side.lab;   // __lab: its degree at home, which stays when the text says a chord's role
  g.__lb.setAttribute("fill", side.dark ? "#212126" : "#fff");
  g.__lb.setAttribute("font-size", (side.lab.length > 1 ? 0.92 : 1.06) * g.__r);
  g.__title.textContent = g.__rec.note + " — " + side.lab + " of " + heardName(root);
}
function drawLoops(parent, loops, X, Y, r) {
  const pad = r * 1.37, dash = (r * 0.47) + " " + (r * 0.34);
  for (const comp of loops) {
    const pts = comp.map(([s, f]) => [X(f), Y(s)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const [x1, y1] = pts[0], [x2, y2] = pts[pts.length - 1];
    const L = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    el("rect", { class: "loop", x: -L / 2 - pad, y: -pad, width: L + 2 * pad, height: 2 * pad, rx: pad, "stroke-dasharray": dash,
      transform: "translate(" + (x1 + x2) / 2 + "," + (y1 + y2) / 2 + ") rotate(" + ang + ")" }, parent);
  }
}
const INLAYS = [3, 5, 7, 9, 12, 15, 17];
let boxState = {}, neckDots = [], neckAt = new Map(), neckW = 0;

function drawNeck() {
  const host = $("neck"), W = Math.max(280, Math.floor(host.clientWidth || 1120));
  neckW = W;
  host.textContent = "";
  const N = DATA.neck, x0 = Math.max(26, W * 0.034), FW = (W - x0 - 14) / N, SS = Math.max(21, Math.min(30, FW * 0.6)), r = Math.min(12, FW * 0.42, SS * 0.42);
  const top = 26, X = (f) => f === 0 ? x0 - Math.min(16, r + 4) : x0 + (f - 0.5) * FW, Y = (s) => top + (5 - s) * SS, foot = Y(0), H = foot + 46;
  const svg = el("svg", { id: "neckSvg", viewBox: `0 0 ${W} ${H}`, height: H, role: "img", "aria-label": "the whole neck, with one box lit" }, host);
  for (let f = 0; f <= N; f++)
    el("line", { x1: x0 + f * FW, y1: Y(5) - 8, x2: x0 + f * FW, y2: foot + 8, stroke: f ? "#D8D8DC" : "#212126", "stroke-width": f ? 1.2 : 4 }, svg);
  for (let s = 0; s < 6; s++)
    el("line", { x1: x0, y1: Y(s), x2: x0 + N * FW, y2: Y(s), stroke: "#B9B9BF", "stroke-width": s < 3 ? 1.8 : 1.1 }, svg);
  for (const f of INLAYS) for (const dx of f === 12 ? [-5, 5] : [0]) el("circle", { cx: X(f) + dx, cy: foot + 27, r: 3, fill: "#D8D8DC" }, svg);
  for (const f of INLAYS) el("text", { x: X(f), y: foot + 43, "text-anchor": "middle", fill: "#73737A", "font-size": 11, "font-family": "Helvetica" }, svg).textContent = f;
  const bs = boxState[state.cur], setd = kd().boxes[state.cur].sets[state.set];
  const lit = new Set(setd.dots.map((d) => d.s + ":" + d.f));
  const faint = el("g", { "data-nct": "", style: "opacity:var(--nct,1);transition:opacity .15s" }, svg);
  const field = el("g", { opacity: 0.3 }, faint), box = el("g", {}, svg), midi0 = [40, 45, 50, 55, 59, 64];
  neckDots = []; neckAt = new Map();
  const loops = el("g", { class: "added" }, box);
  drawLoops(loops, setd.loops, X, Y, r);
  for (const [s, f, ti] of kd().field) {
    const t = kd().tones[ti], kind = t.kind[state.set], on = lit.has(s + ":" + f);
    if (!kind) continue;
    const d = { s, f, kind, note: t.note, C: t.C, A: t.A, midi: midi0[s] + f };
    const layer = on ? box : field, host2 = kind === "pent" ? layer : layer.querySelector(":scope > .addedDots") || el("g", { class: "added addedDots" }, layer);
    const g = drawDot(host2, d, X(f), Y(s), on ? r : r * 0.86, bs.root, hover);
    neckDots.push(g); if (on) neckAt.set(s + ":" + f, g);
  }
  const shown = setd.dots.filter((d) => bs.melt || d.kind === "pent").map((d) => d.f);
  const lo = X(Math.min(...shown)) - r - 7, hi = X(Math.max(...shown)) + r + 7;
  el("rect", { class: "frame", x: Math.max(1, lo), y: Y(5) - r - 7, width: Math.min(W - 1, hi) - Math.max(1, lo), height: 5 * SS + 2 * r + 14, rx: 9 }, svg);
  svg.classList.toggle("nomelt", !bs.melt);
  const read = $("neckRead"), dot = make("span", "readdot"); dot.style.background = DATA.fam.R;
  read.replaceChildren(dot, make("span", "readchord", bs.melt ? modeName(bs.root) : heardName(bs.root) + " pentatonic"), make("span", "readmode", " — Box " + dispNum(state.cur)));
  legendWords.textContent = "color = function against " + homeOf(bs.root) + ", the home note";
}

/* the five boxes, in neck order: five boards that stay where they are; a new key or mode redraws what is inside them */
const FW = 58, SS = 28, SC = FW / 30, BOXW = FW * 6;   // every box is drawn on the widest box's ground (six frets), so none changes size with the key
const slots = [];
function buildSlots() {
  for (let i = 0; i < 5; i++) {
    const row = make("div", "board boxrow"), head = make("div", "bh readhead"), title = make("span", "boxtitle"), read = make("div", "readbox"), text = make("span", "readtext");
    read.append(text);
    head.append(title, read);
    /* under the mode's name: whose home it is heard from (Daniel, 2026-12-22), and what the neck shows and plays (2026-12-23) */
    const group = (cls, words) => { const g = make("div", cls); g.setAttribute("role", "group"); g.setAttribute("aria-label", words); return g; };
    const bar = make("div", "boxbar"), seg = group("seg hear", "hear this box from"), look = group("seg hear view", "what the neck shows and plays"), plays = group("plays", "play this box");
    const homes = ["C", "A"].map((root) => { const b = make("button"); b.dataset.act = "root"; b.dataset.root = root; b.title = "hear this box from this home"; seg.append(b);
      b.addEventListener("click", () => { boxState[slot.num].root = root; updateBox(slot.num); if (droneSrc === slot.num) syncDrone(); }); return b; });
    const views = [["scale", "Pentatonic", "show and play the pentatonic, with its mode tones when they are on"], ["chord", "Chord", "show and play the chord you picked"]].map(([view, word, title]) => {
      const b = make("button", "", word); b.dataset.view = view; b.title = title; look.append(b);
      b.addEventListener("click", () => { boxState[slot.num].view = view; paintChord(slot); if (walk && walk.num === slot.num) rewalk(); }); return b; });
    const [up, down, pad, drone] = [["up", "Up", "play this box, low to high"], ["down", "Down", "play this box, high to low"], ["pad", "Pad", ""], ["drone", "Drone", "hold this box's home note; one drone at a time"]].map(([act, word, title]) => {
      const b = make("button"), g = el("svg", { viewBox: "0 0 10 10", width: 10, height: 10, "aria-hidden": "true" }, b);
      el("path", { class: "go", d: "M1.5 .6 9.3 5 1.5 9.4Z" }, g); el("path", { class: "halt", d: "M1 1H9V9H1Z" }, g);
      b.append(word); b.dataset.act = act; b.title = title; b.setAttribute("aria-label", title); b.setAttribute("aria-pressed", "false"); plays.append(b); return b; });
    bar.append(seg, look);
    const body = make("div", "boxbody"), left = make("div", "bleft"), right = make("div"), fig = make("div", "boxfig"), ctl = make("div", "pctl"), lines = make("div", "falls");
    const label = make("label", "chk"), melt = make("input"); melt.type = "checkbox"; melt.dataset.act = "melt"; label.title = "this box with or without its two mode tones; what plays follows"; label.append(melt, " mode tones"); ctl.append(label);
    const cap = make("div", "cap"), sum = make("div", "sum"), say = { name: make("div", "capname"), fn: make("div", "fn"), core: make("div", "part"), add: make("div", "part"), pick: (note) => pickNote(slot, note) };
    const addcol = make("div", "addcol"); addcol.append(say.add, ctl);
    sum.append(say.core, make("div", "plus", "+"), addcol); cap.append(say.name, say.fn, sum);
    /* the chords in the scale, and the one that is picked */
    const chordBox = make("div", "chordbox"), chordRow = make("div", "chordrow"), chordSay = make("div", "chordsay"), words = make("div"), chord = { name: make("b"), why: make("span"), clear: make("button", "", "Clear"), row: [] };
    for (let k = 0; k < 7; k++) { const b = make("button"), dot = make("i"), name = make("span"); b.append(dot, name); chordRow.append(b); chord.row.push({ b, dot, name }); b.addEventListener("click", () => pickChord(slot, k)); }
    chord.clear.title = "let the chord go"; chord.clear.addEventListener("click", () => setPick(slot, 0, null));
    words.append(chord.name, chord.why); chordSay.append(words, chord.clear); chordBox.append(make("div", "lab", "chords from this scale"), chordRow, chordSay);
    left.append(bar, fig, plays); right.append(cap, chordBox); body.append(left, right, lines); row.append(head, body);
    const about = make("div", "hint info"); about.textContent = "One box, large, with the mode it makes, the scale that mode comes from, and where its home note and its two mode tones fall. Choose the other home, under the mode's name, to see the same shape change its numbers and colors, or take the mode tones out and play only the pentatonic you know. Tap one of the scale's chords, or tap the colored tiles to build one: the box lights it, and each note keeps its color and shows its number in the chord. Pentatonic and Chord choose what the neck shows; Up and Down play that, on the metronome's tempo. Pad holds the chord while you play either one over it, with the chord's root underneath, or the home note when a drone is on. Pressing again stops.";
    row.append(about);
    const slot = { row, title, text, up, down, pad, fig, lines, homes, views, melt, drone, chord, cap: say, num: 0, dots: [], svg: null };
    melt.addEventListener("change", () => { boxState[slot.num].melt = melt.checked; updateBox(slot.num); if (walk && walk.num === slot.num) rewalk(); });
    drone.addEventListener("click", () => setDroneSrc(slot.num));
    pad.addEventListener("click", () => { padSrc = padSrc === slot.num ? null : slot.num; syncPad(); });
    up.addEventListener("click", () => playBox(slot.num, 1));
    down.addEventListener("click", () => playBox(slot.num, -1));
    slots.push(slot); $("boxes").append(row);
  }
}
const slotOf = (num) => slots.find((s) => s.num === num);

/** a new key, mode or home: everything is drawn again, in place */
function buildBoxes() {
  const kept = slots.map((s) => boxState[s.num] || {}), padAt = slots.findIndex((s) => s.num === padSrc); boxState = {};
  if (padSrc !== null) padSrc = kd().order[padAt];
  kd().order.forEach((num, i) => {
    const { pick = 0, from = null, view = "scale" } = kept[i];   // a picked chord stays in its row of the page, kept by degree, so it follows the key and the mode
    boxState[num] = { root: state.root, melt: state.melt, pick, from, view };
    const slot = slots[i], box = kd().boxes[num], setd = box.sets[state.set];
    slot.num = num; slot.dots = []; slot.fig.textContent = "";
    const W = FW * box.window.length, foot = 14 + SS * 5, H = foot + 40, X = (f) => (f - box.window[0]) * FW + FW / 2, Y = (s) => 14 + 5 + (5 - s) * SS;
    const svg = slot.svg = el("svg", { width: BOXW + 8, height: H, viewBox: (W - BOXW) / 2 - 4 + " 0 " + (BOXW + 8) + " " + H }, slot.fig);
    for (let s = 0; s < 6; s++) el("line", { x1: 0, y1: Y(s), x2: W, y2: Y(s), stroke: "#B9B9BF", "stroke-width": s < 3 ? 1.8 : 1.1 }, svg);
    for (let j = 0; j <= box.window.length; j++) {
      const nut = box.window[0] + j === 1;   // the line below fret 1
      el("line", { x1: j * FW, y1: Y(5), x2: j * FW, y2: Y(0), stroke: nut ? "#212126" : "#D8D8DC", "stroke-width": nut ? 4 : 1.6 }, svg);
    }
    for (const f of box.window) {
      el("text", { x: X(f), y: H - 5, "text-anchor": "middle", fill: "#73737A", "font-size": 12, "font-family": "Helvetica" }, svg).textContent = f;
      if (INLAYS.includes(f)) for (const y of f === 12 ? [1.5, 3.5] : [2.5]) el("circle", { cx: X(f), cy: Y(0) - y * SS, r: 5, fill: "#D8D8DC" }, svg);
    }
    const added = el("g", { class: "added" }, svg);
    drawLoops(added, setd.loops, X, Y, 6.6 * SC);
    for (const d of setd.dots) slot.dots.push(drawDot(d.kind === "pent" ? svg : added, d, X(d.f), Y(d.s), 6.6 * SC, state.root, hover));
  });
  refresh();
}

let stickyFam = null;
function applyFam(fam) {
  for (const g of [...neckDots, ...slots.flatMap((s) => s.dots)]) {
    const mine = family(g.__lab) === fam;
    g.classList.toggle("hot", fam !== null && mine);
    g.classList.toggle("dim", fam !== null && !mine);
  }
}
function hover(lab) { applyFam(lab ? family(lab) : stickyFam); }

const ORDER = ["R", "b2", "2", "b3", "3", "4", "#4", "5", "b6", "6", "b7", "7"];
const STRNUM = ["6th", "5th", "4th", "3rd", "2nd", "1st"];
function chip(side, shape) { const c = make("span", "chip " + shape + (side.dark ? " dark" : ""), side.lab); c.style.background = side.color; return c; }
/** the box's notes as the page speaks of them: one per degree, in order, with every place it falls */
function degrees(num, root) {
  const by = new Map();
  for (const d of kd().boxes[num].sets[state.set].dots) { const k = d[root].lab; if (!by.has(k)) by.set(k, { side: d[root], note: d.note, kind: d.kind, at: [] }); by.get(k).at.push(d); }
  return ORDER.filter((l) => by.has(l)).map((l) => by.get(l));
}
/** a mode said whole: its name, the scale it comes from, and the pentatonic plus two notes. The Centricity card says it, and so does every box */
function sayMode(to, root, all, melt) {
  const meta = DATA.sets[state.set][root];
  to.name.textContent = modeName(root); to.fn.textContent = meta.func + " · " + kd().parents[state.set][root];
  const part = (host, ds, shape, words) => {
    const row = make("div", "chips");
    for (const d of ds) { const t = make(to.pick ? "button" : "span", "tile"); t.append(chip(d.side, shape), d.note); if (to.pick) { t.dataset.note = d.note; t.addEventListener("click", () => to.pick(d.note)); } row.append(t); }
    host.replaceChildren(row, make("div", "what", words));
  };
  part(to.core, all.filter((d) => d.kind === "pent"), "sq", heardName(root) + " pentatonic");
  part(to.add, all.filter((d) => d.kind !== "pent"), "ci", meta.tens);
  to.add.classList.toggle("out", !melt);
}
function updateBox(num) {
  const s = slotOf(num), bs = boxState[num];
  s.title.textContent = "Box " + dispNum(num);
  const core = kd().boxes[num].sets[state.set].dots.filter((d) => d.kind === "pent").map((d) => d.f);
  const dot = make("span", "readdot"); dot.style.background = DATA.fam.R;
  s.text.replaceChildren(dot, make("span", "readchord", bs.melt ? modeName(bs.root) : heardName(bs.root) + " pentatonic"), make("span", "readmode", " — frets " + Math.min(...core) + "–" + Math.max(...core)));
  s.homes.forEach((b) => { b.textContent = heardName(b.dataset.root); b.classList.toggle("on", b.dataset.root === bs.root); b.setAttribute("aria-pressed", String(b.dataset.root === bs.root)); });
  s.melt.checked = bs.melt;
  const all = degrees(num, bs.root), added = all.filter((d) => d.kind !== "pent");
  sayMode(s.cap, bs.root, all, bs.melt);
  const line = (out, ...kids) => { const n = make("div", "ln" + (out ? " out" : "")); n.append(...kids); return n; };
  const places = (d) => d.at.map((x) => STRNUM[x.s] + "·" + (x.f === 0 ? "open" : x.f + "fr")).join(",  ");
  const home = all.find((d) => d.side.lab === "R");
  s.lines.replaceChildren(
    make("div", "lab", "where home and the mode tones fall"),
    ...[home, ...added].map((d) => line(!bs.melt && d.kind !== "pent", chip(d.side, d.kind === "pent" ? "sq" : "ci"), make("b", "", " " + d.note), make("span", "muted", " — " + places(d)))));
  paintChord(s); if (padSrc === num) syncPad();
  if (num === state.cur) drawNeck();
  applyFam(stickyFam);
}

/* ===== a chord in a box (Daniel, 2026-12-23): the tiles or the row pick it, the neck lights it, the pad holds it. DATA.chords names
   every choice of three notes or more, by degree from the major home. A note's color stays its degree in the key; its number, while
   the chord is shown, is its role in the chord (Spec §2.1). ===== */
/** the seven notes, by letter from the major home: bit i of a pick is scaleNotes()[i] */
function scaleNotes() { const at = "CDEFGAB".indexOf(kd().maj[0]), by = (t) => ("CDEFGAB".indexOf(t.note[0]) - at + 7) % 7; return kd().tones.filter((t) => t.kind[state.set]).sort((a, b) => by(a) - by(b)); }
function chordOf(bs) {
  const ns = scaleNotes(), picked = ns.filter((_, i) => bs.pick >> i & 1), of = DATA.chords[state.set], row = bs.from === null ? null : of.row[bs.from], [root, suffix, roles] = row ? [bs.from, row[1], row[2]] : of.stacks[bs.pick] || [];
  return { picked, root: roles ? ns[root].note : null, name: roles ? ns[root].note + suffix : null, roles: roles ? new Map(picked.map((t, i) => [t.note, roles[i]])) : null };
}
const showsChord = (bs) => bs.pick !== 0 && bs.view === "chord";
/** a new pick: the first one turns the neck to the chord; after that the view stays where it was put */
function setPick(slot, pick, from) {
  const bs = boxState[slot.num]; if (!bs.pick) bs.view = "chord"; bs.pick = pick; bs.from = from; if (!pick) bs.view = "scale";
  paintChord(slot); syncPad(); if (walk && walk.num === slot.num) rewalk();
}
function pickNote(slot, note) { setPick(slot, boxState[slot.num].pick ^ 1 << scaleNotes().findIndex((t) => t.note === note), null); }
function pickChord(slot, k) {   // the row starts at the home heard
  const bs = boxState[slot.num], ns = scaleNotes(), i = (ns.findIndex((t) => t[bs.root].lab === "R") + k) % 7, [mask] = DATA.chords[state.set].row[i];
  if (bs.pick === mask && bs.from === i) { setPick(slot, 0, null); return; }
  setPick(slot, mask, i); if (padSrc === null && !walk) strum(slot.num);
}
/** the chord once, low to high from its lowest root in the box */
function strum(num) {
  const a = ac(), c = chordOf(boxState[num]), ds = kd().boxes[num].sets[state.set].dots.slice().sort((x, y) => x.midi - y.midi), heard = new Set(); if (!a) return;
  for (const d of ds.slice(ds.findIndex((d) => d.note === c.root))) if (c.roles.has(d.note) && !heard.has(d.note)) { tone(d.midi, a.currentTime + 0.02 + heard.size * 0.09, 1.1); heard.add(d.note); }
}
function paintChord(slot) {
  const bs = boxState[slot.num], shown = showsChord(bs), c = chordOf(bs), on = new Set(c.picked.map((t) => t.note)), ns = scaleNotes(), home = ns.findIndex((t) => t[bs.root].lab === "R"), added = c.picked.filter((t) => t.kind[state.set] !== "pent");
  const press = (b, yes) => { b.classList.toggle("on", yes); b.setAttribute("aria-pressed", String(yes)); };
  slot.row.classList.toggle("picking", shown);
  for (const b of slot.views) { press(b, b.dataset.view === (shown ? "chord" : "scale")); b.disabled = b.dataset.view === "chord" && !bs.pick; }
  for (const t of slot.row.querySelectorAll("button.tile")) t.setAttribute("aria-pressed", String(on.has(t.dataset.note)));
  slot.chord.row.forEach(({ b, dot, name }, k) => {
    const i = (home + k) % 7, [mask, suffix] = DATA.chords[state.set].row[i], side = ns[i][bs.root];
    dot.style.background = side.color; dot.style.boxShadow = side.lab === "5" ? "0 0 0 1px " + DATA.fam[4] : ""; name.textContent = ns[i].note + suffix; press(b, bs.pick === mask && (bs.from === i || bs.from === null && c.root === ns[i].note)); });
  slot.chord.name.textContent = c.name || (bs.pick ? c.picked.map((t) => t.note).join(" + ") : "Pick a chord");
  slot.chord.why.textContent = c.name ? (added.length ? "needs the added " + added.map((t) => `${t.note} (${t[bs.root].lab})`).join(" and ") : "all inside the pentatonic") : bs.pick ? "three notes or more make a chord" : "or tap the colored tiles";
  slot.chord.clear.disabled = !bs.pick;
  slot.svg.classList.toggle("nomelt", !bs.melt && !(shown && added.length));   // a chord that needs a mode tone shows it, whatever the box is set to
  for (const g of slot.dots) {
    const { note } = g.__rec, role = shown && c.roles && c.roles.get(note);
    wearHome(g, bs.root); g.classList.toggle("off", shown && !on.has(note));
    if (role) { g.__lb.textContent = role; g.__lb.setAttribute("font-size", (role.length > 1 ? 0.88 : 1.06) * g.__r); g.__title.textContent = `${note} — ${role} of ${c.name}, ${g.__lab} of ${heardName(bs.root)}`; }
  }
  paintPad();
}
/** everything that names the key, the mode and the lit box */
function refresh() {
  for (const num of kd().order) if (num !== state.cur) updateBox(num);
  updateBox(state.cur);
  const all = degrees(state.cur, state.root);
  sayMode({ name: $("capName"), fn: $("capFn"), core: $("capCore"), add: $("capAdd") }, state.root, all, state.melt);
  const press = (b, on) => { b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); };
  $("keySel").value = state.key; $("keyHome").textContent = homeOf(state.root); $("keyPair").textContent = keyPair(state.key);
  for (const b of $("meltSeg").children) press(b, (b.dataset.melt === "in") === state.melt);
  for (const b of $("setSeg").querySelectorAll("button")) {
    const here = +b.dataset.set === state.set; press(b, here && b.dataset.root === state.root); b.classList.toggle("same", here && b.dataset.root !== state.root);
  }
  for (const h of $("setSeg").querySelectorAll(".home b")) h.textContent = heardName(h.dataset.root);
  $("boxSeg").replaceChildren(...kd().order.map((num) => {
    const core = kd().boxes[num].sets[0].dots.filter((d) => d.kind === "pent").map((d) => d.f), b = make("button", "", String(dispNum(num)));
    b.dataset.box = num; b.title = "light Box " + dispNum(num); b.append(make("small", "", Math.min(...core) + "–" + Math.max(...core)));
    b.addEventListener("click", () => goBox(num)); return b;
  }));
  markBox(); syncDrone();
}
function markBox() {
  for (const b of $("boxSeg").children) { const on = +b.dataset.box === state.cur; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
  for (const s of slots) s.row.classList.toggle("cur", s.num === state.cur);
}
function lightBox(num) { if (num === state.cur) return; state.cur = num; drawNeck(); applyFam(stickyFam); markBox(); }
/** the lit box is chosen: a pass that is playing goes there too */
function goBox(num) { lightBox(num); if (walk) { walk.repeatOf = null; if (walk.tour || state.repeat) { walk.num = num; rewalk(); } else stopWalk(); } }
function stepBox(by) { const o = kd().order; goBox(o[(o.indexOf(state.cur) + by + 5) % 5]); }

/* ===== the clock and the pass: engine/metronome.mjs's core is the one clock. The click is one voice on it and the boxes are
   another, two eighth notes to a beat, so what plays is always on the click, and a new tempo reaches both. ===== */
const { createMetroCore, createTapTempo } = M_METRONOME;
const METRO = createMetroCore({ bpm: state.bpm, meter: 4 });
const tapTempo = createTapTempo();
const met = { on: false, withBoxes: false, borrowed: false, accent: true, voice: "beep", vol: 0.8, stash: 0.8 };   // borrowed: the pass started the click, and stops it
let pumpTimer = null, walk = null;

function* notesOf(num, dir, asChord) {   // one box, low to high or back: the notes, then a rest to the next beat and one beat more
  const bs = boxState[num], chord = asChord && showsChord(bs) && new Set(chordOf(bs).picked.map((t) => t.note)), ds = kd().boxes[num].sets[state.set].dots.filter((d) => chord ? chord.has(d.note) : bs.melt || d.kind === "pent").sort((a, b) => dir * (a.midi - b.midi));
  for (const d of ds) yield { num, d };
  for (let i = ds.length % 2 ? 3 : 2; i > 0; i--) yield { num, d: null };
}
function* passOf(w) {
  const o = kd().order;
  if (!w.tour) { do yield* notesOf(w.num, w.dir, true); while (state.repeat); return; }
  for (let i = o.indexOf(w.num); i < 5; ) { w.num = o[i]; yield* notesOf(o[i], 1); if (!state.repeat) i++; }
}
function rewalk() { if (walk) walk.steps = passOf(walk); }
function startWalk(w) {
  const a = ac(); if (!a) return;
  if (walk) stopWalk();
  walk = w; rewalk();
  if (met.withBoxes && !met.on) { met.on = met.borrowed = true; }
  clock(); paintPlay();
}
function stopWalk() {
  if (!walk) return;
  for (const t of walk.timers) clearTimeout(t);
  for (const g of document.querySelectorAll(".dot.sounding")) g.classList.remove("sounding", "hot");
  walk = null; applyFam(stickyFam);
  if (met.borrowed) { met.on = met.borrowed = false; }
  clock(); paintPlay();
}
function tour() {   // ▶: every box, lowest first, up the neck; with repeat on, the lit box
  if (walk && walk.tour) { stopWalk(); return; }
  startWalk({ tour: true, num: state.repeat ? state.cur : kd().order[0], home: state.repeat ? null : state.cur, dir: 1, timers: [] });
}
function playBox(num, dir) {
  if (walk && !walk.tour && walk.num === num && walk.dir === dir) { stopWalk(); return; }
  startWalk({ tour: false, num, dir, home: null, timers: [] });
}
function walkBeat(time, beat) {   // this beat's two eighths
  for (const at of [time, time + beat / 2]) {
    const { value, done } = walk.steps.next(), w = walk, wait = Math.max(0, (at - audio.currentTime) * 1000);
    if (done) { w.timers.push(setTimeout(() => { if (walk !== w) return; stopWalk(); if (w.home !== null) lightBox(w.home); }, wait)); w.steps = (function* () { while (true) yield null; })(); return; }
    if (!value) continue;
    if (value.d) tone(value.d.midi, at, Math.min(0.65, beat * 0.85));
    w.timers.push(setTimeout(() => { if (walk === w) flash(value, beat * 450); }, wait));
    if (w.timers.length > 64) w.timers.splice(0, 32);
  }
}
function flash({ num, d }, ms) {   // one thing moves: the ring on the note that sounds, on the neck and in its box
  if (num !== state.cur) lightBox(num);
  if (!d) return;
  const s = slotOf(num), gs = [neckAt.get(d.s + ":" + d.f), s && s.dots.find((g) => g.__rec === d)].filter(Boolean);
  for (const g of gs) g.classList.add("sounding", "hot");
  setTimeout(() => { for (const g of gs) { g.classList.remove("sounding"); if (stickyFam === null || family(g.__lab) !== stickyFam) g.classList.remove("hot"); } }, Math.min(190, ms));
}
function paintPlay() {
  const touring = !!(walk && walk.tour), b = $("tourBtn");
  b.classList.toggle("playing", touring); b.dataset.on = String(touring);
  for (const s of slots) for (const [btn, dir] of [[s.up, 1], [s.down, -1]]) { const on = !!walk && !walk.tour && walk.num === s.num && walk.dir === dir; btn.classList.toggle("playing", on); btn.setAttribute("aria-pressed", String(on)); }
  $("repeatBtn").setAttribute("aria-pressed", String(state.repeat));
  awake("tour", !!walk);
}
function noiseBuf(a) {
  if (!NOISE_BUF) { NOISE_BUF = a.createBuffer(1, Math.floor(a.sampleRate * 0.06), a.sampleRate);
    const d = NOISE_BUF.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return NOISE_BUF;
}
function click(when, level) {
  const a = ac(); if (!a || met.vol <= 0) return;
  const t = when || a.currentTime;
  const spec = clickSpec(met.voice, level, { accents: met.accent, vol: met.vol });
  const g = a.createGain();
  g.gain.setValueAtTime(spec.gain, t); g.gain.exponentialRampToValueAtTime(0.0005, t + spec.dur);
  g.connect(a.destination);
  if (spec.noise) { const s = a.createBufferSource(); s.buffer = noiseBuf(a); const f = a.createBiquadFilter();
    f.type = "highpass"; f.frequency.value = spec.hp; s.connect(f).connect(g); s.start(t); s.stop(t + spec.dur + 0.01); }
  else { const o = a.createOscillator(); o.type = spec.type; o.frequency.value = spec.freq; o.connect(g); o.start(t); o.stop(t + spec.dur + 0.01); }
}
function renderLamp() {
  const w = $("beatLamp"); w.textContent = "";
  for (let i = 0; i < METRO.meter; i++) w.appendChild(document.createElement("span"));
}
function light(beat) {
  const dots = $("beatLamp").children;
  for (let i = 0; i < dots.length; i++) dots[i].className = (i === 0 && met.accent ? "acc " : "") + (i === beat ? "on" : "");
  const p = $("neckPulse");
  p.style.background = beat < 0 ? "" : "var(--ink)";
  if (beat >= 0) setTimeout(() => { p.style.background = ""; }, 90);
}
function pumpBeats() {
  const a = ac(); if (!a) return;
  for (const ev of METRO.pump(a.currentTime, 0.12)) {
    if (met.on) click(ev.time, ev.sub ? -1 : ev.beat === 0 ? 2 : 0);
    if (ev.sub) continue;
    if (walk) walkBeat(ev.time, 60 / METRO.bpm);
    if (METRO.meter !== $("beatLamp").children.length) renderLamp();
    setTimeout(() => { if (METRO.running) light(ev.beat); }, Math.max(0, (ev.time - a.currentTime) * 1000));
  }
}
/** the clock runs while the click or a pass wants it */
function clock() {
  const want = met.on || !!walk;
  if (want && !METRO.running) { const a = ac(); if (a) { METRO.setBpm(state.bpm); METRO.start(a.currentTime + 0.08); pumpTimer = setInterval(pumpBeats, 25); } }
  if (!want && METRO.running) { METRO.stop(); clearInterval(pumpTimer); pumpTimer = null; light(-1); }
  awake("metro", met.on);
  syncMetro();
}
function metroToggle() { met.on = !met.on; met.borrowed = false; clock(); }
function setBpm(v) {
  const r = $("bpmRange");
  if (Number.isFinite(v)) { state.bpm = Math.max(+r.min, Math.min(+r.max, v)); METRO.setBpm(state.bpm); }
  syncMetro();
}
function syncMetro() {
  $("metroBtn").textContent = met.on ? "Stop" : "Start";
  $("bpmRange").value = $("bpmVal").value = $("neckBpm").value = state.bpm;   // one tempo, three faces
  $("neckClick").checked = met.withBoxes;
  const b = $("clickMute"), on = met.vol > 0;
  b.textContent = on ? "🔊" : "🔇"; b.setAttribute("aria-pressed", String(!on));
  b.title = on ? "mute the click — the slider to zero" : "unmute — restore the click level";
  $("clickVolR").value = Math.round(met.vol * 100);
  $("clickVolVal").textContent = Math.round(met.vol * 100);
}

/* ===== the controls ===== */
buildSlots();
for (const k of DATA.keys) { const o = make("option", "", keyPair(k)); o.value = k; $("keySel").append(o); }
$("keySel").addEventListener("change", (e) => { state.key = e.target.value; buildBoxes(); rekey(); });
for (const root of ["C", "A"]) {
  const home = make("div", "home"), name = make("b"); name.dataset.root = root; home.append("from", name); $("setSeg").append(home);
  DATA.sets.forEach((s, i) => {
    const b = make("button"), chips = make("span", "chips"), name = make("span", "nm"), [first, ...more] = s[root].mode.split(" ");
    name.append(first); if (more.length) name.append(" ", make("small", "", more.join(" "))); b.append(name);
    b.dataset.set = i; b.dataset.root = root; chips.append(...s[root].adds.map((d) => chip(d, "ci"))); b.append(chips);
    b.addEventListener("click", () => {
      const sameNotes = state.set === i; state.set = i; state.root = root;
      if (sameNotes) { for (const n of kd().order) boxState[n].root = root; refresh(); } else { buildBoxes(); rekey(); }
    });
    $("setSeg").append(b);
  });
}
/** the notes changed under a pass: it takes the new ones from the top of the box it is on */
function rekey() { if (walk) { if (walk.tour && !kd().order.includes(walk.num)) walk.num = kd().order[0]; rewalk(); } }
function setAllMelt(on) { state.melt = on; for (const num of kd().order) boxState[num].melt = on; refresh(); if (walk) rewalk(); }
for (const b of $("meltSeg").children) b.addEventListener("click", () => setAllMelt(b.dataset.melt === "in"));
$("tourBtn").addEventListener("click", tour);
$("stopBtn").addEventListener("click", () => { stopWalk(); if (met.on) metroToggle(); padSrc = null; syncPad(); });
$("prevBtn").addEventListener("click", () => stepBox(-1));
$("nextBtn").addEventListener("click", () => stepBox(1));
$("repeatBtn").addEventListener("click", () => { state.repeat = !state.repeat; paintPlay(); });
spacePlays(document, () => document.getElementById("tourBtn"), () => { if (walk) stopWalk(); else tour(); });   // the space bar is this button (2026-12-22, Daniel), and stops whatever box is playing
const legendWords = make("span", "legend-words");
for (const fam of "R234567") {   // the legend's own order
  const color = DATA.fam[fam];
  const s = make("span"), b = make("button"), i = make("i"); i.setAttribute("style", "background:" + color); b.append(i, fam); b.dataset.fam = fam; b.title = "keep every " + fam + " lit"; b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", () => { stickyFam = stickyFam === fam ? null : fam;
    for (const x of $("legend").querySelectorAll("button")) x.setAttribute("aria-pressed", String(x.dataset.fam === stickyFam)); applyFam(stickyFam); });
  s.append(b); $("legend").append(s);
}
$("legend").append(legendWords);
for (const n of NOTE_VOICE_NAMES) { const o = make("option", "", n); o.value = n; $("noteVoiceSel").append(o); }
$("noteVoiceSel").addEventListener("change", (e) => { mix.voice = e.target.value; });
$("droneChk").addEventListener("change", () => setDroneSrc("global"));
for (const [bus, word] of [["notes", "the notes"], ["drone", "the drone"]]) {   // one mute icon per slider: muted is the slider at zero
  let stash = 1;
  const btn = $(bus + "Mute"), range = $(bus + "VolR");
  const set = (v) => { if (v > 0) stash = v; mix[bus] = v; range.value = $(bus + "VolVal").textContent = Math.round(v * 100);
    btn.textContent = v ? "🔊" : "🔇"; btn.setAttribute("aria-pressed", String(!v)); btn.title = v ? "mute " + word : "unmute " + word; btn.setAttribute("aria-label", btn.title);
    const node = bus === "notes" ? notesBus : droneBus; if (node) node.gain.setTargetAtTime(v, audio.currentTime, 0.02); };
  btn.addEventListener("click", () => set(mix[bus] ? 0 : stash));
  range.addEventListener("input", () => set(+range.value / 100));
  set(1);
}
$("metroBtn").addEventListener("click", metroToggle);
$("tapBtn").addEventListener("click", () => { const b = tapTempo(performance.now() / 1000); if (b) setBpm(b); });
$("bpmRange").addEventListener("input", (e) => setBpm(+e.target.value));
for (const id of ["bpmVal", "neckBpm"]) $(id).addEventListener("change", (e) => setBpm(e.target.value === "" ? NaN : +e.target.value));   // an emptied box asks nothing and gets the tempo painted back
$("neckClick").addEventListener("change", (e) => { met.withBoxes = e.target.checked;
  if (walk && met.withBoxes && !met.on) met.on = met.borrowed = true; else if (!met.withBoxes && met.borrowed) met.on = met.borrowed = false;
  clock(); });
$("meterSel").addEventListener("change", e => { METRO.setMeter(+e.target.value); if (!METRO.running) renderLamp(); });
$("subSel").addEventListener("change", e => METRO.setSub(+e.target.value));
$("voiceSel").addEventListener("change", e => { met.voice = e.target.value; click(); });
$("accChk").addEventListener("change", e => { met.accent = e.target.checked; light(-1); });
$("clickMute").addEventListener("click", () => {
  if (met.vol > 0) { met.stash = met.vol; met.vol = 0; } else met.vol = met.stash > 0 ? met.stash : 0.8;
  syncMetro(); });
$("clickVolR").addEventListener("input", e => { met.vol = +e.target.value / 100; if (met.vol > 0) met.stash = met.vol; syncMetro(); });
renderLamp(); light(-1); syncMetro();

/* ===== the notepad (night 39): engine/notepad-surface.mjs over hub/modules/notepad-card.mjs's markup.
   This block is what is HOST — the adapter, the storage key, the file's name. The surface does the
   rest and FAILS LOUDLY by capability name if a mount is missing. snapshot() carries what this map
   actually has: the key, the box set (and its major/minor face), the lit box, the tempo. ===== */
const NP_KEY = "modes-from-pentatonic-boxes.v1.notepad";
const npTyped = () => (document.getElementById("npTitle").value || "").trim();
const npFallback = () => "modes-from-pentatonic-boxes journal — " + new Date().toISOString().slice(0, 10);
const npSafeName = (t) => t.replace(/[\\/:*?"<>|]+/g, "").replace(/[\s—–-]+/g, "-").replace(/^-+|-+$/g, "");
const numOf = (shown) => +Object.keys(MIN_NUM).find((n) => MIN_NUM[n] === shown);
const chordWords = (b) => { if (!b.pick) return ""; const ns = scaleNotes().map((t) => t.note), at = b.from ?? 0, order = ns.map((_, i) => (at + i) % 7).filter((i) => b.pick >> i & 1);
  return ` ${b.view === "chord" ? "chord" : "under"} ${b.from === null ? "*" : ""}${order.map((i) => ns[i]).join("+")}`; };
function chordFrom(words) {   // the same words read back; notes this map does not have, or a row chord it does not know, are no chord
  const m = /^ (chord|under) (\*?)([A-G#b+]+)$/.exec(words || ""), ns = scaleNotes().map((t) => t.note), at = m ? m[3].split("+").map((n) => ns.indexOf(n)) : [-1];
  if (at.includes(-1)) return {};
  const pick = at.reduce((x, i) => x | 1 << i, 0), from = m[2] || DATA.chords[state.set].row[at[0]][0] !== pick ? null : at[0];
  return { pick, from, view: m[1] === "chord" ? "chord" : "scale" };
}
const HOST = { app: "modes-from-pentatonic-boxes", version: 1,
  nouns: { item: "note", apply: "Restore map" },
  /* a box flipped on its own (261217: a journal keeps the map as it stands) is said only when it differs from the rest,
     so a map that is all one way saves exactly what it always did: { box: "its hearing, its mode tones" }. The lit box
     (v2) is said only when it is not Box 1, for the same reason; a note from before v2 has none and lights Box 1. A box's
     chord (v2.1) follows its two words: "C in chord B+D#+F#+A" shown, "C in under B+D#+F#+A" with the pentatonic over it. A chord
     from the row starts on its root; a hand-picked one starts with "*". */
  snapshot: () => { const own = Object.entries(boxState).filter(([, b]) => b.root !== state.root || b.melt !== state.melt || b.pick);
    return { key: state.key, set: state.set, root: state.root, bpm: state.bpm, ...(state.melt ? {} : { tones: false }),
      ...(dispNum(state.cur) === 1 ? {} : { box: dispNum(state.cur) }),
      ...(own.length ? { boxes: Object.fromEntries(own.map(([n, b]) => ["box" + dispNum(n), `${b.root} ${b.melt ? "in" : "out"}${chordWords(b)}`])) } : {}) }; },
  apply: (data) => {
    if (!data || typeof data !== "object") return;
    stopWalk();
    if (DATA.keys.includes(data.key)) state.key = data.key;
    if (Number.isInteger(data.set) && data.set >= 0 && data.set < DATA.sets.length) state.set = data.set;
    if (data.root === "C" || data.root === "A") state.root = data.root;
    if (typeof data.bpm === "number") setBpm(data.bpm);
    state.melt = data.tones !== false;
    state.cur = numOf(Number.isInteger(data.box) && data.box >= 1 && data.box <= 5 ? data.box : 1);
    padSrc = null; boxState = {}; buildBoxes();
    for (const num of kd().order) { const m = /^([CA]) (in|out)( .+)?$/.exec((data.boxes || {})["box" + dispNum(num)] || ""); if (m) { Object.assign(boxState[num], { root: m[1], melt: m[2] === "in" }, chordFrom(m[3])); updateBox(num); } }
  },
  summarize: (d) => { const s = d && typeof d === "object" && DATA.sets[d.set ?? 0], k = s && DATA.keydata[d.key]; if (!k) return "no map attached";
    return `${d.root === "A" ? k.min : k.maj} ${s[d.root === "A" ? "A" : "C"].mode} · ${d.key} major boxes${d.tones === false ? ", pentatonic only" : ""} · Box ${d.box || 1} · ${d.bpm} bpm`; },
  /* SHARE WHAT YOU MAKE (261005, night 41): this map's shared form — a major key and a tempo;
     it takes a key in any spelling (by pitch class, into its own list) and a tempo; a scale is
     major by nature here, a box set is not a string set */
  shared: {
    to: (d) => ({ key: d.key, scale: "major", bpm: d.bpm }),
    canTake: (concept, value) => {
      const { SHARED, pcOfKey } = M_SHARED_CONFIG;
      if (concept === "key") return DATA.keys.some(k => ((pcOfKey(k) % 12) + 12) % 12 === ((pcOfKey(value) % 12) + 12) % 12) ? true : "no box set is drawn in that key";
      if (concept === "bpm") return true;
      if (concept === "scale") return "this map is major keys only — the modes are the boxes";
      return "this map has no " + SHARED[concept].label;
    },
    apply: (take) => {
      const { pcOfKey } = M_SHARED_CONFIG;
      if ("key" in take) { const k = DATA.keys.find(k => ((pcOfKey(k) % 12) + 12) % 12 === ((pcOfKey(take.key) % 12) + 12) % 12); if (k) state.key = k; }
      if ("bpm" in take) setBpm(take.bpm);
      buildBoxes(); rekey();
    } } };
const NOTE = M_NOTEPAD_SURFACE.createNotepadSurface({
  adapter: HOST,
  storage: { load: () => localStorage.getItem(NP_KEY), save: (str) => localStorage.setItem(NP_KEY, str) },
  migrate: () => null,
  els: { pad: document.getElementById("journalIn"), title: document.getElementById("npTitle"),
    saveBtn: document.getElementById("saveEntry"), clearBtn: document.getElementById("clearPad"),
    confirmRoot: document.getElementById("clearConfirm"), confirmSave: document.getElementById("clearSave"),
    confirmDiscard: document.getElementById("clearDiscard"), confirmCancel: document.getElementById("clearCancel"),
    exportBtn: document.getElementById("exportLog"), copyBtn: document.getElementById("copyBtn"),
    paletteBtn: document.getElementById("paletteBtn"), paletteRoot: document.getElementById("paletteRoot"),
    importBtn: document.getElementById("importBtn"), importFile: document.getElementById("importFile"),
    msg: document.getElementById("saveMsg"), importMsg: document.getElementById("importMsg"),
    exportMsg: document.getElementById("exportMsg"), copyMsg: document.getElementById("copyMsg"),
    list: document.getElementById("histList"), count: document.getElementById("histCount"),
    storeNote: document.getElementById("storeNote"), controls: document.getElementById("journalControls"),
    handoff: document.getElementById("handoffNote") },
  file: { get title() { return npTyped() || npFallback(); },
    name: (stem) => npSafeName(stem !== undefined ? String(stem).trim() || npFallback() : npTyped() || npFallback()) + ".atchart.md" },
  emptyHint: "No notes yet. Pick a key and a mode, jot the idea, save it — the note keeps the map.",
  onApplied: () => window.scrollTo({ top: 0, behavior: "smooth" }),
});
$("npTitle").placeholder = npFallback();
buildBoxes();
fieldDimmer(document, document.getElementById("neck"));
initInfo(document);
initCollapse(document);
new ResizeObserver(() => { if ($("neck").clientWidth && Math.floor($("neck").clientWidth) !== neckW) { drawNeck(); applyFam(stickyFam); } }).observe($("neck"));
/* After Hours or light — hub/stage.mjs's wireThemeToggle, verbatim (the bridge) */
__THEME_WIRE__
wireThemeToggle(document, document.getElementById("themeBtn"));
/* Focus — hub/focus-seam.mjs's focusSeam, verbatim (the bridge): this map in a focus journal, and the button to it */
__FOCUS_SEAM__
focusSeam({ doc: document, app: HOST.app, v: HOST.version, title: "Modes from Pentatonic Boxes",
  snapshot: () => HOST.snapshot(), apply: (d) => HOST.apply(d),
  stop: () => { stopWalk(); if (met.on) metroToggle(); padSrc = null; syncPad(); if (droneSrc !== null) setDroneSrc(droneSrc); },
  name: (d) => `${d.root === "A" ? DATA.keydata[d.key].min : DATA.keydata[d.key].maj} ${DATA.sets[d.set][d.root].mode} from the pentatonic boxes`,
  say: (d) => { const k = DATA.keydata[d.key], m = DATA.sets[d.set][d.root], home = d.root === "A" ? k.min : k.maj, deg = (l) => l.replace("b", "♭").replace("#", "♯").replace("2", "2nd").replace("3", "3rd").replace(/([4-7])$/, "$1th");
    return (`These are the five pentatonic boxes of ${k.maj} major and ${k.min} minor, in order up the neck. Adding the ${deg(m.adds[0].lab)} and the ${deg(m.adds[1].lab)} to each box turns it into ${home} ${m.mode.replace("b2", "♭2")}. ` +
      `Squares are the pentatonic you already know; circles are the two added mode tones. Colors show each note’s function against ${home}. It is set at ${d.bpm} beats a minute, played in eighth notes.`).replace(/([A-G])b\b/g, "$1♭").replace(/([A-G])#/g, "$1♯"); },
  cards: [1, 2, 3, 4, 5].map((n) => ({ id: "box-" + n, title: "Box " + n, hint: "the box, its notes and its play buttons", chosen: n === 1,
      find: () => [...document.querySelectorAll("#boxes .boxrow")].find((r) => r.querySelector(".boxtitle").textContent === "Box " + n) }))
    .concat([{ id: "neck", title: "On the neck", hint: "the whole neck, with one box lit", find: () => $("neckBoard") },
      { id: "centricity", title: "Centricity", hint: "the key, the mode and its two added notes", find: () => $("centricity") },
      { id: "caption", title: "The mode’s name", hint: "the mode, as a pentatonic plus two notes", find: () => document.getElementById("caption") },
      { id: "metronome", title: "Metronome", hint: "the click, and the tempo the boxes play at", find: () => document.querySelector(".card.metro") }]),
  bury: ["header", "footer", "#notepadCard", "#logBoard"], read: M_ETUDE_LINK.fromFragment, notes: () => NOTE.getDoc() });
</script>
</body>
</html>
"""

DOOR = bridge.door_page()
ST = bridge.stage_bits()
S = ST["stage"]
STAGE_CSS = "\n".join([
    bridge.stage_rules(f"{S} #neck", ["inkLine", "grayText", "midLine", "paleLine", "inlay"]),
    bridge.stage_rules(f"{S} #boxes", ["inkLine", "grayText", "midLine", "paleLine", "inlay"]),
    f'{S} .dot .mk[fill="{HEX["5"]}"]{{stroke:#FFFFFF;stroke-width:1.5px}}',   # Spec §2.3's ring, on squares and circles alike
    f'{S} .chip[style*="{HEX["5"]}"],{S} .chip[style*="33, 33, 38"]{{box-shadow:0 0 0 1.5px #FFFFFF}}',
    f"{S} .frame{{stroke:#C6C6CD}} {S} .loop{{stroke:#9A9AA3}}",
])
html = (TEMPLATE
        .replace("__THEME_BOOT__", ST["boot"])
        .replace("__VERSION__", VERSION)
        .replace("__DOOR_CSS__", DOOR["css"].strip("\n"))
        .replace("__THEME_CSS__", ST["styles"].strip("\n"))
        .replace("__STAGE_CSS__", STAGE_CSS)
        .replace("__THEME_TOGGLE__", ST["markup"])
        .replace("__THEME_WIRE__", ST["wire"])
        .replace("__FOCUS_SEAM__", ST["seam"])
        .replace("__WAKE_LOCK__", bridge.wake_lock())
        .replace("__SPACE_PLAY__", bridge.space_play())
        .replace("__INIT_COLLAPSE__", DOOR["js"]["initCollapse"])
        .replace("__INIT_INFO__", DOOR["js"]["initInfo"])
        .replace("__FIELD_DIMMER__", DOOR["js"]["fieldDimmer"])
        .replace("__NOTEPAD_CSS__", bridge.card_styles("notepad-card").strip("\n"))
        .replace("__METRONOME_CSS__", bridge.card_styles("metronome-card").strip("\n"))
        .replace("__CLOCK_FIELD_CSS__", bridge.clock_field_css())
        .replace("__METRONOME_ROWS__", bridge.metronome_rows())
        .replace("__METRONOME_GUARANTEE__", bridge.metronome_guarantee())
        .replace("__NOTEPAD_PAD__", bridge.card_part("notepad-card", "pad"))
        .replace("__NOTEPAD_BOARD__", bridge.card_markup("notepad-card", seated=("pad",)))
        .replace("__ENGINE__", bridge.engine_inline(["notepad-surface", "metronome", "voices", "etude-link"]))
        .replace("__DATA__", json.dumps(DATA)))
# where this output is PUBLISHED — tools/generator_identity.py asserts the page is byte-identical to what this emits
PUBLISHED = "site/studies/modes-from-pentatonic-boxes/study.html"
out = "Modes_From_Pentatonics_Interactive.html"
with open(out, "w") as f:
    f.write(html)
n_dots = sum(len(b["sets"][s]["dots"]) for k in KEYDATA.values()
             for b in k["boxes"].values() for s in range(len(SETS_PC)))
print(f"{out}: {len(html)/1e6:.2f} MB · 12 keys · {n_dots} dots emitted, and a neck of {NECK} frets per key")
