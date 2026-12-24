# hub/ — the door build

Phase B's one new build (family spec §5). A **door is a build target**: its locked config
determines which modules are reachable, and therefore which script, markup and styles get inlined
into its published single file.

Stage 1 proved the mechanism on throwaway modules (§4.2.1). Stage 2 — this directory — proved it on
**real modules that contribute CSS and markup**, which is where the kill condition could still have
fired. It did not.

```bash
node hub/tools/resolve.mjs plain      # what the lock reaches, and what it does not
node hub/tools/build.mjs              # hub/build/{plain,scribe}.html
python3 hub/tests/door_locks.py --shots   # the lock assertions + file:// offline check
python3 hub/tests/bite.py             # proves every assertion fails when it should
```

## Layout

```
hub/
├── shell.mjs           page grammar + the layout CONTAINERS + boot(). Mounts a list
│                       it does not write; never names a module; renders no control.
├── bus.mjs             the door's MESSAGE CONTRACT (§4.2.3): modules announce a
│                       plain value and derive from what they hear. No module
│                       reaches another's state, so pruning a sender makes a
│                       SMALLER door, not a broken one. Not a contribution —
│                       reached through the imports of the modules that use it
├── focus-elements.mjs  WHAT A FOCUS JOURNAL CAN EMBED (261217): one entry per element, the only list. A new
│                       element is a new entry; a journal keeps the entries a build does not know
├── prose-editor.mjs    Markdown formatted as it is typed, for the focus journal
├── notes-record.mjs    what the notepad offers another card: read it, or file entries in its log
├── focus-seam.mjs      what every app brings to a focus journal: its button, and its cards when framed in one
├── focus-guests.mjs    the apps a journal can hold, where their pages come from, and the frame
├── modules/            contributions: { id, requires, controls, markup, styles, mount }
│   ├── metronome-card.mjs   the family constant — requires {}, every door reaches it
│   ├── notepad-card.mjs     the gate case — wraps engine/notepad-surface.mjs and owns
│   │                        the markup and styles the shipped study holds page-level
│   ├── harmony-panel.mjs    the HARMONY strip in the reference page's form: Key,
│   │                        Scale, mode segment, Progression, Start on, the bass
│   │                        select. Owns the harmony half of the config
│   ├── shape-motion.mjs     the SHAPE & MOTION strip — the one sanctioned
│   │                        divergence: string set, voicing FAMILY (the tetrad
│   │                        twin of triad inversion), placement, root rings.
│   │                        Owns the shape half of the config
│   ├── score-board.mjs      "The étude — end to end": the reference's grand-staff
│   │                        score at four voices, every notehead derived
│   ├── keyboard-strip.mjs   the reference's C2–C6 keyboard strip
│   ├── fretboard-stage.mjs  the neck, the dots, the armed rings, the three CSS
│   │                        transitions. Keyed by engine/voice-identity.mjs so the
│   │                        nodes survive a chord change and the dots GLIDE
│   ├── chord-timeline.mjs   the roman-numeral pass; sequence-as-navigation
│   ├── transport-card.mjs   the reference's Transport card: ◀ Play ▶, tempo,
│   │                        meter, bar split, the checkbox row, AND THE MIXER
│   │                        (there is no separate Sound card). Owns no clock:
│   │                        it subscribes to the metronome's grid and walks
│   │                        engine/transport.mjs along it
│   ├── focus-journal.mjs    the focus journal's page (261217): the picker, the sections, the saves
│   │                        (PDF and Word, 261224: hub/paper-save.mjs asks which necks and prints or writes;
│   │                        hub/paper-figures.mjs reads the apps' boards; engine/paper.mjs, docx.mjs, qr.mjs)
│   └── audio-card.mjs       THE HUB'S EARS, with no surface of its own (mounted
│                            `hidden`): the AudioContext (created on the first
│                            gesture, never on load), the buses, the realisation
│                            of engine/voices.mjs. It listens for MIXER, BEAT and
│                            STEP; the controls that drive it live in Transport
├── doors/*.door.mjs    THE DOOR DECLARATION — { id, lock, present }. Nothing else.
├── tools/resolve.mjs   lock → reach-set → control partition → style ownership
├── tools/build.mjs     reach-set → one self-contained HTML file
├── tests/door_locks.py the CI lock assertions (mirror of engine/tests/host-conformance)
├── tests/bite.py       seven mutations, each of which must turn the suite red
└── build/              artifacts + screenshots — gitignored, regenerable by definition
```

`engine/` stays DOM-free. A module that owns markup or styles lives here and wraps an engine
module; that split is what makes CSS prunable from a lock.

A contribution names one of **four mount points**: `cards` (the clock row), `strips` (the
reference's full-width `.card.strip` material strips — Harmony, Shape & Motion, the timeline),
`boards` (the drawing boards and the log), or `hidden` (script with no surface — the audio
realiser — which gets no container and so can never be an empty box).

A contribution may also declare **`order`** (default 0, stable within a tie) to say where it
belongs down the page. Without it the page order is an accident of filename — which is not a
fact any module should be asserting, and on Tetradetudes it put the configuration below the
neck it configures.

## What the doors demonstrate

| door | lock | ships | size |
|---|---|---|---|
| `scribe` | `{notepad: true}` | metronome + notepad, 12 files | 148 kB |
| `plain` | `{notepad: false}` | metronome only, 3 files | 21 kB |
| `tetradetudes` | `{material:"tetrad", notepad:true, audio:true, transport:true}` | door #1 — the whole reference page at four voices: nine panels, 29 files | 314 kB |
| `player` | `{field:true, audio:true, surface:"player"}` + `hide` | the embed player (261120): the neck, the chord, play/stop and tempo from an `#etude=` link; the metronome card and chart line mounted hidden, 49 files | 667 kB |
| `substitute-teacher` | `{surface:"substitute-teacher", audio:true}` | the chord-chart tool, build step 2 (261218): one chord on the neck — root and character, a grip in reach through a tapped note, every key that holds it with its mode, tones tapped in by read-back, Save/Open as `.atchart.md`; `modules/teacher-board.mjs` | 407 kB |

The plain door drops six engine modules (notepad, markdown, palette, structures, atchart, chord)
along with the card, plus 39 markup/style tokens. Its built file contains no trace of any of it —
greped on the artifact, in all three forms a module can survive as: script, element, selector.

## The CSS rule, and why there is no style manifest

A stylesheet is one flat namespace, so a pruned module's rules can be left behind and a kept
module's rules can be taken away. A per-door style manifest would "solve" that, and would be the
hand-maintained list this project has now found nine times. Instead:

1. **A module rule must name at least one token only that module ships** — so it ships exactly when
   something it can match does.
2. **No rule may name a token only another module ships** — the shell's rules included. This is what
   catches `#journalIn` styled by the page, which is the shape of CSS the shipped study has today.
3. **Grammar is promoted, not declared**: a token is page grammar when the shell mentions it or when
   two or more modules do. `.row2`, `.chk` and `.bpmrow` live in the metronome card today because
   exactly one module uses them; the second user moves them up, with the evidence.
4. **Containers are the shell's**, and their styles ship only for mount points a door fills —
   otherwise `.board` outlives the last module that asked for a board.

The authoritative check is none of the above. It is in `tests/door_locks.py` and needs no static
analysis at all: **every CSS selector in a built file must match something in that door's DOM**
once the door has been exercised. It found real dead CSS in the shipped study on its first run
(`.hist .sum`, which `notepad-surface.mjs` never creates).
