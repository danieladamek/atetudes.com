---
project: AtEtudes
title: Substitute Teacher — design plan (draft for Daniel's OK)
date: 2026-12-17
status: draft v3, every question answered (2026-12-18); nothing built
---

# Substitute Teacher — design plan

**What it is.** A chord-chart workshop on the neck. You build a chart one chord at a time (or from a preset), and every
chord carries its own key. So a chart can leave the key, borrow, pivot, take a substitute, and still say exactly what
each chord *is* and how it got there. It turns into an étude when you're done.

**Daniel's rulings, 2026-12-18.** (1) A new app, not fitted to the August PRD: harvest its salient ideas only.
(2) The URL is under `/studies/`. (3) Colour reads against the chord root while you build, and **switches to the key
once the key is determined**. (4) Add **whole tone and diminished** to the key finder. (5) Reach is four frets, with
**exceptions on request**. (6) It goes on the roadmap **before RiffRaft**. And a new requirement: a **chord-chart view
of grid diagrams** (section 4b), its own view, with the neck vertical or horizontal.

**How this relates to the August PRD.** The 2026-08-08 Substitute Teacher PRD (`notes/archive/2026-vault/specs/
substitute-teacher-prd.md`) imagined a real-book reader first: import a lead sheet, then re-voice and substitute. Your
new brief starts from the other end: **build on the neck first**, and its §9.1 note from 2026-08-14 (symbol → string
and fret → chord in scale context → frame → mode → form constrained by mode and position) is almost exactly the
single-chord flow below. Ruled: this is a new app. Ideas harvested from the August PRD: substitutions as a layer
that never edits the original; voicings never stored, only the choice; `.atchart.md` as the file; the one-button shell
pass for a whole chart; the family/rationale/cost shape of the substitution catalog; Open as étude as a lens rather than
a handoff; the empty library (charter §6). Staff notation, lead lines and MIDI input are not part of this app.

Mockups: the mockups (project files `substitute-teacher/mockups/f1…f10`) (1280 px) and four phone frames (390 px). Every note, name, key, mode, voice-leading
count and open-chord shape in them was derived by the existing engine and asserted (3,272 assertions,
project files `substitute-teacher/source/st_payload.mjs`); the page that draws them types no music.

---

## 1. The single-chord flow (f1–f4b)

1. **Root and character** (f1). Pick a root and a character: major, minor, diminished, augmented, sus2, sus4.
   The neck lights every tone of that triad on all six strings, coloured against the chord's root (R, 3, 5).
2. **Place** (f2). Tap any lit note. The app offers the grips through that note that a hand can reach (four frets, by
   default), on every adjacent three-string set. Each thumbnail reads back its strings and inversion. Lock one.
   For B♭ at string 4, fret 8 it finds three: 6-5-4 1st inversion, 5-4-3 2nd inversion, 4-3-2 root position.
3. **Key** (f3). The app lists every key that holds the chord, across major, harmonic minor and melodic minor, with
   the roman numeral and the mode the chord root makes there. A B♭ triad lives in seven:
   E♭ major (V, Mixolydian) · F major (IV, Lydian) · B♭ major (I, Ionian) · D harmonic minor (VI, Lydian ♯2) ·
   E♭ harmonic minor (V, Phrygian dominant) · E♭ melodic minor (V, Mixolydian ♭6) · F melodic minor (IV, Lydian dominant).
   Moving through the list repaints the dimmed scale inside the box around the grip. ▶ plays the chord, then its mode.
   **This is the mode reveal and the mode audition in one place.**
4. **Colour** (f4). Tap dimmed notes to bring them in or out. The chord is **renamed by reading its notes back**
   (B♭ + A on string 1 = B♭maj7), and the list of keys that still hold it narrows as you go (B♭maj7 is in three).
5. **Two notes on one string** (f4b) are allowed. The app says so once, in plain grey ("this is an arpeggio, not a
   grip"), and Play becomes Arpeggiate. No red, no blocking.
6. **Lock** the chord. It becomes card 1 of the chart.

## 2. The next chord (f5)

"Duplicate and move" opens four tabs, all voice-led from the grip you have. The rings (Spec §2.3's neutral ring, the
moving voice) mark which notes will move for the highlighted option.

- **In the key.** The other six diatonic chords, each with how many voices move and how far. Only grips in reach are offered.
  From the B♭maj7 grip in F, Gm7 and Dm7 move two voices four half steps; C7 moves all four.
- **Borrowed.** Chords from the parallel minor that F major does not have: B♭m7, E♭7, D♭maj7, A♭maj7, Cm7.
- **Change key.** The keys the current chord also lives in, as pivots (B♭maj7 is also I in B♭ and VI in D harmonic minor).
- **Start fresh.** The single-chord flow again. The chart still records the relationship it can read (for example
  "a whole step down, no common key"), so nothing is ever unlabelled.

## 3. Presets and cadences (f8)

Pick a form (I–vi–ii–V, ii–V–I, I–IV–V, minor ii–V–i, cycle of fourths, twelve-bar blues; all already in
`structures.mjs` or resolved through `resolveRoman`), a key, and triads / sevenths / shells. Then placement:

- **Voice-led on one string set** (the DP optimiser, minimum movement).
- **I'll place each one:** walk the single-chord flow for each chord, so the chart can jump all over the neck.
- **Campfire Chords:** open position (section 6).

Each chord keeps every power of the single-chord flow afterwards: re-place it, re-key it, add tones, substitute.

## 4. The chart (f6)

- **Four chords to a line, horizontally**, with a Rows / Column switch for the books' vertical layout.
- Each card: symbol, roman numeral, its key, the mode, and **the link from the chord before it**, written out:
  "ii7 → V7 in F · 2 voices move", "borrowed iv7 (F minor)", "pivot: IV in F = I in B♭".
- A **key change** gets a marker over the card ("→ B♭ major") and a white rule on its edge.
- Above the cards, the big neck shows the current chord. The **Scale dimmer** (the one already on the home page and
  every app) fades the surround to zero. Step through with the scale off, stop on a chord, bring its mode up.
- **Colour: key / chord.** Ruled: while a chord is being built, colour reads against its root, so the surround *is*
  the mode. Once its key is determined, colour switches to the key (the home neck's rule: colour = function in the
  key, the number = the note's role in the chord). The chord reading stays one tap away.

## 4b. The chord chart view (f10v, f10h)

A view of its own, switched from the animated neck (**Neck | Chart**): every chord of the chart at once, as grid
diagrams, four bars to a line, the way a printed chord chart reads.

- **The neck turns.** *Vertical*: the familiar chord box (Spec §2.3: strings up and down, "3fr" beside the first
  fret, a thick nut when it starts at fret 1, × over muted strings, hollow open-string circles in the degree colour).
  *Horizontal*: a short slice of the site's neck, string 1 on top.
- Each diagram: symbol, roman numeral, bar number, its key; key changes marked over the bar ("→ B♭ major").
- Colour follows the same Key / Chord switch as the neck view.
- It is the view that prints (and Print is the house page grammar: landscape, four bars a row) and the one a
  Campfire Chords chart naturally lives in.
- Tapping a diagram opens that chord in the neck view.

## 5. Substitutions (f7)

Tap any chord to see stand-ins, grouped by family, each with its reason, the tones it shares with the original, and
how many half steps it moves through to the next chord:

| Family | Example for C7 → Fmaj7 | Shared | Moved |
|---|---|---|---|
| Tritone substitution | G♭7 | 2 (the guide tones) | 5 |
| Back-cycling, fourths behind | D7 G7 C7 | 4 | 19 |
| Backdoor | B♭m7 E♭7 | 2 | 11 |
| Diminished | E°7 (C7♭9 without its root) | 3 | 5 |
| Parallel (modal interchange) | Cm7 | 3 | 5 |
| Its ii, in front | Gm7 C7 (hidden here: Gm7 is already in front) | 4 | 9 |

"Search behind" is back-cycling and ii–V insertion run backwards from a target: pick a target chord, ask how far
back, and the app offers the chains that land on it. The August PRD's catalog adds chromatic approach, the
diminished rotations and the upper-structure reading; same shape, later.

Substitutions are a **layer**, never an edit: the original chord stays, and you toggle between them.

## 6. Campfire Chords (f9)

Open chords are **found by a rule, not a table**: frets 0–3, root in the bass, every chord tone, no gaps between
sounded strings, four fingers at most, the most open strings. The rule finds G 320003, C x32010, D xx0232,
Em 022000, Am x02210, E 022100, A x02220, Dm xx0231, G7 320001, D7 xx0212, Am7 x02010 on its own.

Then **build on them**: move one finger to bring in a scale tone. C → Cadd9 x32030, D → Dsus4 xx0233,
G → G6 320000, each found as the smallest single-finger move. The ring marks the finger that moved. Presets:
I–IV–V, I–vi–IV–V, ii–V–I, blues, in the open keys. It doubles as the songwriting sketchpad.

## 7. The engine logic that keeps meaning intact

**State is relationships, never frets** (the relative-state doctrine). A chord is stored as:

| Field | Example | Notes |
|---|---|---|
| root, character, added tones | B♭, major, +7 | degrees against the chord root |
| key | F major | the user's choice from the derived list |
| seat | strings 4-3-2-1, bass = R | slot + degree; frets are derived |
| link | diatonic · borrowed · pivot · substitute of #n · free | how it relates to the chord before |

Everything else is derived and asserted every time it is drawn:

1. **Colour = function against the chord root.** Chord tones and surround alike. Accidentals come from the mode
   (♯4 in Lydian, ♭6 in Mixolydian ♭6), the family colour from the step. Never a status signal.
2. **The key list is computed, not tabled:** every (tonic, scale) whose pitch classes hold the chord's. Scales:
   major, harmonic minor, melodic minor, **whole tone and diminished** (both already in `collection.mjs`; their
   symmetric rotations are each offered, per Spec §2.5).
3. **A chord's name is read back** from its notes through `parseChord` (the reference-tone rule). A stack the
   vocabulary cannot name stays honestly unnamed.
4. **Added tones come only from the locked key.** A tone outside it means choosing a new key (or, later, a
   chromatic tone drawn as the Spec §2.6 starburst).
5. **Voice leading** reuses the engines: `triadCandidates`, `tetradCandidates`, the shells, the DP optimiser. Every
   move asserts chord-tone membership and its voice-movement count.
6. **Reach** is a predicate on the control: four frets. A wider grip is not offered unless you ask for it
   ("allow a stretch" on that chord), and then it is marked as a stretch, as `reference.mjs` already does.
7. **The roman numeral and the link** are read off (chord, key, previous chord, previous key), never typed.

Reused as they stand: `chord.mjs`, `field.mjs` (scales and mode names), `triad-voicings`, `tetrad-voicings`,
`tetrad-sequence`, `progression` and `structures`, `reference.mjs` (read-back naming), `selection.mjs`,
the field dimmer, the transport and voices. New engine work: the key finder, the link classifier, the substitution
catalog, the open-position finder, and grips through a tapped note.

## 8. In and out

- **In:** an `.atchart.md` file (from any app, RiffRaft included, since RiffRaft's door saves riffs in that format
  with the changes in the chart block), an étude link, a typed line (`| Fmaj7 Dm7 | Gm7 C7 |`), a Multetudes progression.
  Imported chords arrive with their keys guessed by the key finder, and you confirm or change them.
- **Out:** `.atchart.md` with an app namespace holding each chord's key, seat, added tones and link (the config,
  never the notes). Since 2026-12-21 the same file carries Multetudes' own entry, `chartKeys`: each chord's key as
  `[chord, tonic, scale]` in the chart's order (null for a chord with no key). Multetudes' Import plays it with
  **Modes from the chart**: each chord in its key, its mode derived (`engine/progression.mjs` keyAt); a whole-tone or
  diminished key, or a chord edited away, falls back to the home key by name. **Open as étude:** a section becomes a Multetudes-style étude (arpeggios, lines, the figure
  chain) through the étude block. Print later.
- Charter §5 holds: one offline file, a hub door built like the others. §6 holds: nothing leaves the browser except
  files you save.

## 9. Build order, once you OK the design

1. **Engine first, no UI:** key finder, grips through a note, read-back naming of added tones, the link classifier,
   open-position finder. Tests in `engine/tests/`.
2. **The door skeleton** at `/studies/substitute-teacher/`, After Hours, the single-chord flow (f1–f4b), save/open `.atchart.md`.
3. **Next chord, the chart and the chart view** (f5, f6, f10), voice-leading and the dimmer stepping.
4. **Presets and Campfire Chords** (f8, f9).
5. **Substitutions** (f7).
6. **Imports, Open as étude, publish** after a parity check.

Each step ends rendered at 1280 and 390, with its assertions counted.

## 10. Settled 2026-12-18 (second round)

1. **The colour switch waits for a tap.** When a chord's key is set, the neck keeps the chord-root colours until you
   switch. A chord whose key is set but still shows chord colours carries a quiet flag in neutral ink ("colours read
   against B♭, not F major"), never a degree colour.
2. **Diminished and whole tone** name a chord by its degree in the collection, not a roman numeral.
3. **The chord library** is a page of the chart view, one toggle away (**Chart | Library**): roots down the side,
   characters across, every diagram derived by the open-chord rule (and by the reach rule where no open form exists),
   vertical or horizontal like the chart.
