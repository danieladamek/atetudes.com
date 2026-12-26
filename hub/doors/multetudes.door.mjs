/* MULTETUDES — one tool that holds many études.
 *
 * Built as a hub door from birth (multetudes-prd.md §5, the one hard
 * instruction). Child 0 measured the kill condition on the widest lock the
 * build had (414.5 kB · 32 modules · 45 ms, zero errors — Update Log
 * 260827.1); it did not fire, and that measurement is FINISHED.
 *
 * THE SURFACE (v0.0.4, 2026-08-29 — the identical-to-v0.9 ruling, Daniel
 * 2026-08-28): the door now builds v0.9's page. Two declared rows (the row
 * primitive, hub/tools/build.mjs) — Metronome beside the journal at 1fr 3fr,
 * Harmony · Progression · Presets at 2fr 1fr 1fr — then the chart line, ONE
 * neck, the readout, the étude, the keys.
 *
 * WHAT THIS VERSION STOPS MOUNTING, stated because a door that quietly stops
 * mounting components is §4.4's silent divergence (also in Update Log
 * 260829.x): the SEVEN tetrad-pass modules are out — material:"tetrad" left
 * the lock (fretboard-stage, harmony-panel, shape-motion, chord-timeline,
 * score-board, keyboard-strip) and transport:true with it (transport-card).
 * The reasons, per component: v0.9 has ONE neck, and the two-necks keep-both
 * ruling was superseded 2026-08-28 by identical-to-v0.9 once the kill
 * measurement was done; the tetrad boards (timeline, staff, keys) and the
 * transport's walk all derive from tetradPass, which the field path does not
 * drive — mounted, they would render a disconnected C-major tetrad cycle,
 * which is not inert, it is WRONG. Multetudes' On The Neck is field-board;
 * its staff and keys are its own boards (register entries — the family
 * components were NOT modified to fit); the transport returns with child 7's
 * progression and walk.
 *
 * The lock:
 *   field: true            On The Neck (field-board) — children 0–3a.
 *   notepad: true          The Practice Log (the family's own notepad-card,
 *                          unmodified), placed by row into v0.9's notepad seat
 *                          — the pad/log split is a register entry (the CSS
 *                          ownership wall; see the divergence register).
 *   audio: true            the hub's ears — dots, keys and staff still sound.
 *   surface: "multetudes"  v0.9's cards and boards: harmony-card,
 *                          progression-card (LIVE — child 7), presets-card,
 *                          timeline-strip (the chart line, live; owns the
 *                          position), readout-strip, staff-board (end to
 *                          end), keys-board, and etude-walk — the transport
 *                          the header below promised back, returned with
 *                          child 7's progression and walk as stated.
 */
export default {
  id: "multetudes",
  /* SHARED SETTINGS (261005): what this door can take from another app's note — the card
   * derives the offer from this and the vocabulary; a set of any size 1–6 is a real set here */
  shared: { carries: ["key", "scale", "progression", "startOn", "stringSet", "tuning", "bpm", "meter"], stringSet: { min: 1 } },   // tuning joined 261010 (night 49)
  /* WHAT A HAND-TYPED CHART OPENS AS (night 84 — Daniel, 2026-10-02): a file that carries a chart and says nothing of
   * these opens on THESE, forever — never on the app's live defaults, which move (night 72 moved all three). His
   * reason: a lesson IS a hand-typed chart plus prose saying what you will see, and a lesson that silently stops
   * matching is the worst kind. The `.atchart` v1.2 tuning clause is the precedent ("tuning-blind, not
   * tuning-standard, and nothing may retro-interpret them"). LITERALS, by rule: never DEFAULT_BPM, never the neck's
   * boot config — the values a silent file opens on may not follow a live default (hub/tests/opens-as.test.mjs pins
   * them; moving one is Daniel's ruling, not an edit). The format names the same values (docs/atchart-format.md —
   * the wording drafted night 84, awaiting his approval). What the file STATES wins: its own `tempo:`, or an
   * `apps.multetudes` block's keys. */
  opensAs: { notesPer: 3, movement: "arpeggiate", bpm: 120 },
  /* WHERE AN ÉTUDE OF THIS DOOR PLAYS AND OPENS (261120 — child 4 of the étude embed epic): Settings → Copy embed code
   * writes an iframe of `player` and a plain fallback link to `open`, each carrying the étude's #etude= fragment. Both
   * addresses are PERMANENT from the first paste. THE HEIGHT IS MEASURED AND GATED, NEVER CHOSEN (re-measured 261120 for
   * *Player - the chart line travels with the neck*: the chart line under the neck, the sequence above the legend). The
   * player's natural height, the TALLEST CHORD of each of the 11 linkable corpus études: 631–746 px at 360 wide, 648–753
   * at 390, 639–737 at 500, 511–599 at 650, 521–609 at 700, 533–615 at 900, 590–661 at 1280; Daniel's 21-note figure
   * 573–744. So 760. hub/tests/player_door.py loads every one at every width and FAILS if the player outgrows this —
   * red on the old 660. A typed figure can be any length, so no constant fits every étude: this one fits the corpus and
   * the longest figure we have been shown, and the gate names the étude that outgrows it. hugo.yaml's
   * params.etudeEmbedHeight follows it (tools/check_site.py holds them equal). */
  embed: { player: "https://atetudes.com/embed/multetudes/", open: "https://atetudes.com/studies/multetudes/study.html", height: 760 },
  lock: {
    field: true,
    notepad: true,
    audio: true,
    surface: "multetudes",
  },
  /* THE DECLARED ROWS (v0.9's grid): placement of what the lock reached —
   * the resolver refuses a row naming anything it does not reach. */
  /* THE JOURNAL SPLIT (register entry 4, ruled 2026-08-28): the PAD part
   * rides row 1 under v0.9's own "Notepad" heading; the module's remainder —
   * the Practice log header and the history — stays at the module's own
   * mount, which is the page foot (boards, order 90). One module, one
   * surface, one state; the split is PLACEMENT, and the family ruling that
   * the log and the notepad are one item is about identity, untouched. */
  rows: [
    { template: "1fr 3fr",
      cards: ["metronome-card", { part: "notepad-card#pad", heading: "Notepad" }] },
    /* 261026 (night 69, ruling 261026 §4 — LOAD-BEARING): 2fr 1fr 1fr → 3fr 2fr 2fr. At 2fr 1fr 1fr Progression's header
     * has 185 px usable and the clock's first row needs ~214, so bpm broke to its own line; at 3fr 2fr 2fr it has 255.
     * Centricity narrows 562 → 482 — approved explicitly. Not the shelf's white space (1280 heights), untouched. */
    { template: "3fr 2fr 2fr", cards: ["harmony-card", "progression-card", "presets-card"] },
  ],
  present: {
    title: "Multetudes",
    /* v0.0.1 (260827, child 0): the skeleton — the kill condition measured,
     * did not fire. v0.0.2 (260827, child 2): the free string set. v0.0.3
     * (260828, child 3a): the selection rail over engine/selection.mjs.
     * v0.0.4 (260829, the surface): v0.9's page — declared rows, one neck,
     * the harmony/progression/presets cards, the chart line, the readout,
     * the étude and the keys; the tetrad-pass modules unmounted (see above). */
    /* v0.5.0 (260918, night 24 — the approach note): the (…) refusal is
     * lifted — CR-1 ruled the rule for chromatic notes and Design Spec §2.6
     * specifies the mark (0.6 of the host radius, hollow; violet when
     * chromatic, the degree colour when diatonic; no ring, no label, the
     * slur under the dots; drawn while the figure is live, the ordinary
     * pulse on play), engraved on the staff as cue-size heads; the guards
     * name the missing role (item 1). The degree DOT beside the chord name
     * in the readout and on every chip; --red means the key and nothing
     * else (item 2, register 35); the palette stated once (2a). The
     * reference picks the NEAREST note across the free strings (item 3). */
    /* v0.4.3 (260918, night 23 — the light night): the Key selector in bold
     * red, the degree palette's own R (item 1); the harmonic readout moved
     * up beside Repeat, boxed, larger, bold, reading the chord AND its mode
     * for every object (item 2 — register 33 records the one un-gating).
     * Two UI items, no engine change, no carried module. */
    /* v0.4.2 (260917, night 22 — the tones and the neck; Daniel's v0.4.0
     * review completed): the title describes what is in the pad (item 0);
     * tone selection for every stacked object in the figure's notation
     * (item 1), Shell its preset (2); the bass root by default, chosen from
     * the object's tones (3); the Centricity bass window closed (4,
     * register 31); each passing chord names its mode beside voice (5);
     * row collapse, the chevron naming its row (6a — the shell's third
     * move); the centre reversal recorded (register 32). */
    /* v0.4.1 (260916, night 21 — the notepad, from Daniel's v0.4.0 review):
     * Restore never silently overwrites unsaved pad text (the same confirm
     * row as Clear, worded for restoring — item 1, live); the title field
     * is REAL — pre-populated with the standing default and the single
     * source of the name for the export file and each entry (item 2); every
     * practice-log entry exports on its own, named from that title, through
     * the one download path (item 3). The row-collapse (item 4) is PROPOSED,
     * not built — the shell did not move. */
    /* v0.4.0 (260915, THE STABLE PASS — the reconciled family baseline):
     * every door wears this version at the freeze. OWED_DRIFT emptied (the
     * four owed modules re-inlined/republished), the 260830 marker drift
     * cleared, the house skin is v0.9's (register entry 3, landed), the
     * privacy sentence in plain words, the page title in the visitor's
     * words. Declared only because the debt is actually gone. */
    /* v0.3.0 (260914, centricity): the centre gets a SOURCE — fixed (a
     * pedal under the moving chords) or follows (each bar re-centres),
     * completing the 260831 deferral (register 26); the Harmony card
     * renamed CENTRICITY (register 27); 9th/11th/13th chords with depth
     * as data and the grip's NAMED drop said on the face (register 28);
     * the notepad title persists with the pad (ruled, overruling v0.9).
     * v0.2.1 (260913b, the centre): scale mode's centre made to work —
     * the bass against it, figures addressing degrees from it (the 9/11/13
     * compounds), movement back once a figure resolves, Placement's
     * boundary kept loud (register 25); the notepad's title in the header
     * band via the shell's first slot; the sliders paired; the neck ring
     * riding livePulses.
     * v0.2.0 (260913, the interface pass): the wireframe lands — Take on
     * the rail as the all-tones checkbox (D8), Harmony one row, the
     * under-neck block (bpm and the bass as second views, the transport
     * mini, the repeat toggle), the chips carrying roman AND slash, and
     * the ruled vocabulary all the way down: strum / arpeggiate on the
     * movement, the engine's old strum flag renamed bed (register 24).
     * v0.1.0 (260911, the publish): the first public edition — served at
     * atetudes.com/studies/multetudes/. The footer's "Not a published study"
     * went with it: it was true until this build and false the moment the
     * file landed in static/studies/, which is §4.4's silent divergence
     * pointed at the reader. Version scheme follows tetradetudes, whose
     * v0.1.x line likewise began at its publish.
     * v0.0.5 (260901, child 7): the progression — cycle · form · custom,
     * the bar count derived, the chart line and the étude staff live end to
     * end, typed changes through parseChord, the chart round trip closed,
     * and the walk (Play walks the bars through the family's own bus
     * contract). */
    /* v0.5.1 (260919, night 25 — the layout pass and the prose trim): the readout
     * into the neck's header, the clock closes ranks, the hint keeps reason and
     * affordance while the readout says what is; the approach sentence names its
     * centre. No engine change. */
    /* v0.5.2 (260920, night 26 — one rule applied twice): one OPEN_MIDI (field.mjs),
     * one chromatic speller (chord.mjs), two more palette copies retired, and the
     * harmonic readout on every étude representation as ONE component (hub/readout.mjs)
     * with the minis in flow beside it. */
    /* v0.5.3 (260922, night 28 — the Key field wears its weight): the Centricity
     * card's Key select at 18px bold red, ~1.75× its neighbours, bottom-aligned,
     * its caption dropped and the select named. A light night. */
    /* v0.5.4 (260923, night 29 — axe joins the locks; the set squares become
     * controls): role, name, pressed state, hit target, hover/focus in ink,
     * Enter/Space; the accessibility floor gated per door at both widths. */
    /* v0.5.5 (260924, night 30 — the board stops lying about what it placed):
     * no doubled tone under a cap, the loss loud on the window in Daniel's
     * words, one-of-each draws its partial in every view, the captions at AA. */
    /* v0.5.6 (260925, night 31 — the speller and the reach): rule C spells a
     * chromatic note as its fewest-accidental neighbour's alteration (one
     * double accidental across the app's 432 spellings, was 55); an approach
     * must be reachable — within the field's largest scale step of the window. */
    /* v0.5.7 (261005, night 41): SHARE WHAT YOU MAKE — a note carries the family's shared
     * config beside its own settings; a foreign note is OFFERED here (any set of one or more
     * strings), applied only by the click. */
    /* v0.5.8 (261007, night 43): the chart line's drawing moved into engine/chart-line.mjs, the
     * family's; the sub-line no longer repeats the chord under a root reference (item 3). */
    /* v0.6.0 (261009, night 47 — alternate tunings item 2): the string labels are the editor —
     * six steppers under the neck, ±6 semitones each, a crossing refused at the point of the
     * move; the named table (drop D · DADGAD · open G · open D · open E · half-step down ·
     * whole-step down · drop C) read both ways; back to standard in one click. The design
     * survives a retune silently: slots and degrees do not move, only the drawn frets do. */
    /* v0.6.30 (261056, night 85): the readout's self-check states today's law — a chord's own off-key tone is lawful
     * (night 46), so "assertion failed" no longer showed on every blues and minor ii–V–i; a visitor who meets a real
     * failure reads what is wrong and what to do, and the check's name goes to the console. The refusal over placed
     * notes is one line UNDER the neck (Daniel, 2026-10-02, amending 260922b). The chart line and the readout have
     * header rows — the shell's chevron sits only in a header now. Each diagram face's legend names its centre under
     * "follows" (the neck's said "the key", false). The readout says why a narrow set's window is wide, or what it
     * lacks; the hint teaches the way out. */
    /* v0.6.29 (261055, night 84 — 1.0's defects): a FORM or CUSTOM chart's chips wear their roles, as a cycle's do (the
     * chord tones carry their key degree at the source, engine/progression.mjs); a HAND-TYPED CHART OPENS ON THE PINNED
     * VALUES (opensAs above — Daniel, 2026-10-02), never on the page's live state; the engine refuses, by name, the two
     * narrowings it used to make in silence (a duplicate figure slot; a chord with more than four tones). */
    /* v0.6.28 (261052, night 83): A SAVED ÉTUDE COMES BACK AS THE WHOLE BENCH (Daniel, 2026-10-01, ruling 261050 §5) —
     * the practice log keeps the metronome's subdivision, accents, click voice, level and mute, and the mixer strip's
     * voice and levels; the record names what it excludes (the clock's run state and owner, the armed audio), never what
     * it keeps. The strip's sliders are views of the mix (a restore moves them), and its sounded bass and pad are said
     * at boot. An entry saved before tonight is bench-blind: it restores only what it has — the click stays muted.
     * The Settings card says the click and the mix. */
    /* v0.6.27 (261047, night 80): Save is no longer the Root's red — the shell's .transport button.primary had painted it
     * red under Play's grant; Daniel narrowed the grant to Play by role ("nobody decided Save should be red — a selector
     * did"), and every other .primary is weight and neutral ink (Spec v1.5 §7 rule 8). */
    /* v0.6.26 (261041, night 78): the Root's red leaves the furniture where the Spec already rules it (golden rule 8:
     * "emphasis is weight and neutral ink") — the timeline's current bar, the clock's pulse and the staff's current-chord
     * band are neutral ink; the stage's root ring reads the palette. Play, the first-beat lamp and the alarms wait on Daniel. */
    /* v0.6.25 (261037, night 77): the tempo is typeable in the Metronome card — its readout is the family's one bpm
     * field (hub/bpm-field.mjs), the neck's box already was; the card owns the clock and clamps (15–300). */
    /* v0.6.24 (261031, night 72): the chip row stays lit across the wrap (it keyed to a request's unwrapped index); the
     * neck opens on Line, arpeggiated (Daniel 2026-09-27, register 11 amended); the tempo opens at 120 (hub/tempo.mjs). */
    /* v0.6.23 (261028, night 71): the chip row says the chord role — each lit chord tone's role above its chip,
     * spelled by engine/role.mjs's stackRole (the chord symbol's own speller; ruling 261028), the chord's numeral under
     * the root spelled by the roman grammar (engine/numeral.mjs; ruling 261029b: IVmaj7, ii7, viiø7), clamped inside the
     * card; quiet under a scale. */
    /* v0.6.22 (261027, night 70): the chip row's ratified mark — held a 2 px solid ink border and a white band, the
     * chord root 4 px dashed (the root from the readout's own derivation); the chip's flex basis 8 px (PO ruling
     * 261027) so a held chord never moves the row. The unheld row is unchanged. */
    /* v0.6.21 (261026, night 69): the clock is a view (hub/clock.mjs) — the neck unchanged, Progression carries a
     * second view in two declared rows; Settings an eighth mini; Centricity the readout's fourth host under the chips
     * and a held chip's ring (proposed); row 2 re-proportioned 3fr 2fr 2fr. */
    /* v0.6.20 (261025, night 68 — approved by Daniel 261025 having seen the full-page shots): the card rows stack below 600 px (the row
     * primitive's stack rule); at 390 the page was 790 px wide. Nothing at 1280 moved (pixel-identical). */
    /* v0.6.19 (261024b, night 67): the clock (bar split · bpm · metronome) joins the transport in the neck's header;
     * the shell's header slot is seated by measurement — it stacks under the header's words at phone width. */
    /* v0.6.1 (261009, the tuning-strip injection): a global stepper moves all six strings from where
     * they are; the named row is six (the stepper is half-step down, whole-step down and drop C; open E
     * stays by ruling; all fourths added); a shifted named tuning says so; open D spells its F♯. */
    /* v0.6.2 (261010, night 49 — alternate tunings item 3): a saved étude carries its tuning — the
     * snapshot keeps it, the file states it (.atchart v1.2), the import offers it, a restore brings it back. */
    /* v0.6.3 (261010, night 48 — the partial collection): GAMUT — a pentatonic, a triad pair, any
     * degree subset narrows what the window offers; the field stays seven; nothing chosen is the whole field. */
    /* v0.6.4 (injection 261011c): a role the placement dropped is named as such by the figure — the cause and
     * the way through, never "this selection carries no 5th" with the 5 on the string; the gamut list's
     * first option is the whole field, the obvious way back (a stopgap; the control's own shape is night 54's). */
    /* v0.6.5 (261011, night 51 — the neck at 390): under 600 px the rail stacks beneath the neck and the SVG shows
     * a fret window at full size — the position's frets and what the selection reaches, never fewer than five —
     * with the set squares at the window's edge; 1280 unchanged. */
    /* v0.6.6 (261011, night 46 — CR-1 role A, §2.6's material clause ratified 261010): a chord-supplied
     * chromatic tone is MATERIAL — the b7 of C7 in C draws full, solid, a starburst in the 7th's amber,
     * spelled by its chord (Bb, never A#), placed from the field's own tuning, sounded by the walk; the
     * neck and the readout say "the chord's own — the field does not supply it; the chord does". */
    /* v0.6.7 (261012, night 55 — the transport off the chart line): the strip's floating ⏮ ▶ ⏹ ⏭ — a
     * second copy of the neck's own cluster, covering the last chord of a long progression — is
     * deleted with its absolute positioning; the chart line is chips only, the transport is the neck's. */
    /* v0.6.8 (261012, night 56 — the cap is a voicing's rule, ruled 261012): under Line nothing caps a
     * string — Daniel's Gm7 on one string draws and sounds all four tones in sequence; Grip keeps its
     * cap and its refusal; Line + strum sounds its take at one onset (stated, Daniel's to reverse). */
    /* v0.6.9 (261012, night 57 — the accompaniment arc, both items): the reference tone and the sounded
     * bass are two controls (the reference fretted, drawn and chord-naming as before; the sounded bass a
     * pitch with no string, on any set — the six-string set included); the pad — the bar's harmony on its
     * own bus, seated above the guitar's register by measurement, held for the bar, never drawn — with its
     * own level; both settings saved, exported and restored. The rows sit under the neck until night 58's strip. */
    /* v0.6.10 (261012, night 58 — the mixer strip): the voice and the harmony level, the reference tone, the
     * sounded bass and the bass level, the pad and its level leave the neck for a board of their own below it
     * (mixer-strip.mjs); the neck keeps its clock row and its tuning rows. Daniel's 261009 mockup, finished. */
    /* v0.6.11 (261013, night 59 — the Centricity re-cut, first half): Tones is the stored truth and Object the
     * name the tones make (a preset's own default wins exactly, else the smallest stack that holds them); under
     * a scale Tones speaks the key's note names and fills from the gamut; only tones is stored (payload v2, a v1
     * étude's object read as a label and the tones said to win, once); the 390 grid no longer clips its selects. */
    /* v0.6.12 (261013, night 60 — the Centricity re-cut, second half): the Gamut is a single dropdown of the
     * same kind as Scale and Object, live only under a scale (disabled with its reason otherwise), choosing the
     * one option that equals the gamut; the whole field is its own first option (the 261011c stopgap gone);
     * seven key-degree chips below it in the palette, lit by opacity — a picker under a scale, a readout of the
     * notes passing under a chord — with two standing marks (against the key; following / held); a saved gamut
     * under a chord object is dropped and said (ruled 261013b). */
    /* v0.6.13 (261014, night 61): a correction the Centricity card makes while hearing a message (the object the
     * tones make, a gamut dropped under a chord) is announced after that message has reached everyone — the
     * readout had kept the stale object and the dropped gamut, painted, while the card and the neck said otherwise. */
    /* v0.6.14 (261014b, night 62 — the transport comes up): the neck's own mini moves from the under-neck row to
     * the header beside the readout (on its own row at phone width — stack, do not shrink); a seventh view of the
     * one clock takes a seat in the mixer strip's header. No transport behaviour, no state, no family constant. */
    /* v0.6.15 (261014d, night 63 — repeat joins the mini): repeat is the transport's state on the bus (CONFIG
     * {repeat}, replayed), shown and set from every transport view — the neck's own button one view among them. */
    /* v0.6.18 (261024, night 66): Presets becomes Settings — the card describes the étude from the one record the
     * practice log saves (hub/etude-record.mjs); the shut Motif rail keeps its word. */
    /* v0.6.17 (261023, night 65 — the motif is named): the neck's side rail is headed Motif (the span
     * Take/Movement → figure, approved by Daniel 261022), and the readout says the movement it omitted. */
    /* v0.6.16 (261014e, night 64 — the étude section re-staged, part one): Object and Tones cross from Centricity to
     * the top of Progression; one editor per card — Tones reads the field's notes under a scale and is typed in
     * roles, typing roles leaves scale; every mini sits right (injection 261015); the clock-row repeat, a duplicate of
     * the header mini's, is gone (ruling 261015). */
    /* v1.0.0 (261057, night 86 — DANIEL CALLED IT): "a visitor on a phone or a laptop can derive an étude, hear it, read
     * it, save it and get it back unchanged — and nothing they can see is mislabelled, unusable or silently lost". Every
     * defect FOUND is fixed; the gate drives what it drives — not a claim that nothing is wrong. Measured first: nothing
     * reads this string (it is printed into #doorTag, never read back; an entry carries its payload schema v: 2 at the
     * fixed multetudes.v1.log), and entries saved by the published v0.6.30 reopen exactly as they did (the bench gate,
     * hub/tests/v0630-entries.json; m157). Tonight's page moves: the readout's pass line goes to the console. */
    /* v1.1.0 (261009 — Daniel's ruling, motion-grammar §11): tones inside < > sound together — a group is ONE step of
     * the subdivision, no roll, no internal order, so <r357> is the strum; both alphabets; no approaches into a group
     * yet (refused by name). And the bracket path's errors no longer read "figure: figure —". */
    /* v1.1.1 (261009, Daniel): the order bracket writes a group's step as <k>, once per string it touches — {1,<2>,3}. */
    /* v1.1.2 (261010, Daniel): the bar split is ONE law — every chord takes the next slot, the cycle carried across
     * bars (a two-chord bar used to play 2+2 under every split); "as charted" is the first option and the load
     * default, said at boot by the walk (the orphan item's owner) and re-said on a meter change. */
    /* v1.1.3 (261010, Daniel): the window reaches DOWN when the neck runs out (upward first, as 2026-09-07) — the
     * reach is `reachLo`, the anchor's start stays `fLo`; and when the window is why a role is absent, the figure
     * says so, with the note and where it sits. */
    /* v1.1.4 (261012b, Daniel): the tuning gets its own card under the neck, above the Mixer — shut on every load, its
     * summary naming the live tuning ("Tuning · standard" / "drop D" / "custom"), rewritten while shut; the neck's
     * standing "click the numbers…" line left the hint for the neck's ⓘ, reworded. */
    /* v1.1.5 (261012b, Daniel): every card's ⓘ says how a take is saved; the notepad's ⓘ says what Save, the log and the
     * .atchart.md file do; the placeholder reads "Type your session notes here in plain text."; the column head is gone. */
    /* v1.1.6 (261012d, Daniel): the tuning card says "Tuning" once — the shut summary is the name alone ("standard",
     * "drop D", "custom"), and the steppers row lost its "tuning" label; "named" stays. */
    /* v1.1.7 (261012d, ruled by Daniel): the ⓘ takes its seat — 261012b's save sentence gave the Mixer an ⓘ that lay over
     * its mini's repeat button; a header given an ⓘ now reserves ⓘ + chevron. */
    /* v1.1.8 (261013, Daniel): each card's ⓘ explains that card — what it's for and how to use it — and only the
     * notepad's speaks of saving (261012b's every-card save sentence removed); the readout sits under the neck. */
    /* v1.1.9 (261013, Daniel): the readout says the figure once — as typed, then this bar's notes in the order it sounds
     * them (a group in its < >, an approach dim with an arrow); the switch's movement word only when there is no figure. */
    /* v1.1.10 (261014, Daniel): the motif line under the neck — the notes in sounding order in large type, each string
     * under its name, then "over Eb — s5, f6"; a strum or one group low to high under a thin together-bracket; the
     * readout's strum and arpeggio clauses name their notes low to high. */
    /* v1.1.11 (261014): carried along — engine/atchart.mjs refuses a repeat sign with no bar to carry it (a trailing |:,
     * an orphan :|), by name, instead of dropping it. */
    /* v1.1.12 (261014, Daniel): the étude timeline — what a chord sounds is engine/etude-timeline.mjs's pure barAt now;
     * the walk keeps only its timing and bus duties. Nothing sounds different: the NOTE stream is byte-identical. */
    /* v1.1.13 (261014, Daniel): carried along — the Settings card's describer moved from hub/ to engine/ (bundle 2.1.0);
     * nothing visible changed: its words are identical for every corpus étude. */
    /* v1.1.14 (261022, Daniel): the étude block — Settings → Copy note block writes the étude's settings as a fenced
     * etude block (docs/etude-block-format.md v1, engine/etude-block.mjs); a block pasted beside it restores the bench. */
    /* v1.1.15 (261119, Daniel): a tones figure reaches past the chord — 9, 11, 13 the chord does not hold sound from the
     * field under Line, stay greyed on the neck, ring at their placed spot as they pass; a plain-ink line names them */
    /* v1.1.16 (261120): the neck's bpm box, emptied, asks nothing — it had asked the clock for 0, which clamped to 15
     * (found by the player door's gate). Nothing else visible: the neck, the walk and the chart line now also serve the
     * player door (hub/doors/player.door.mjs), and that changed only code paths this page never takes. */
    /* v1.1.17 (261120, Daniel — child 4 of the étude embed epic): a link to an étude (#etude=…, the player's Open in
     * Multetudes) opens it on the bench, every setting at once, and the link is then cleared; a refused one says why and
     * the bench opens as usual. Settings → Copy embed code copies a player of the étude for a web page — an iframe and a
     * plain link — and is disabled, saying why, for an étude with typed changes. */
    /* v1.1.18 (261120, Daniel — *Player - the chart line travels with the neck*): under the neck, the note sequence is its
     * own line ABOVE the colour legend at every width, so it no longer jumps between the legend's row and the next as
     * its width changes chord to chord; the legend is always the last line. Copy embed code's height is 760 (re-measured
     * with the player's chart line). */
    /* v1.1.19 (261120, Daniel — *Player - the @ mark replaces the card title, and the header holds its shape*): the
     * player's card title is the logo's red @, linking to atetudes.com, and its chord readout is seated at the étude's
     * longest, so no chord moves the transport or the neck. Multetudes itself renders as before. */
    /* v1.1.20 (261121, Daniel — *Player - the object comes from the tones, so a 9th chord plays as a 9th*): the object is
     * the name the tones make in every door, not only where the Progression card is mounted (hub/object-of-tones.mjs) —
     * the player plays a 9th, 11th, 13th or scale étude as Multetudes does. Multetudes' own bus traffic is unchanged. */
    /* v1.1.21 (261121b, Daniel — *Pad - rootless and rounder, held through the barline* and *Voices - tone, pluck,
     * sustain and bass, as picked by ear*): the five synth voices are the ones he picked by ear on the audition pages —
     * the pad rootless at four tones or more, rounder, lower, slower, half the level, ±2 ¢, held through the barline;
     * tone and sustain detuned, every note voice's filter following the note, a softer and shorter pluck, softer
     * drawbars, the bass a sine and its octave (engine/voices.mjs). Stored études and the mixer's levels mean what
     * they meant. */
    /* v1.1.22 (261123, Daniel — *Player - the frame fits the étude, no white space under it*): Copy embed code measures
     * this étude in the real player at every width from 300 to 1300 px (a couple of seconds, once per étude) and writes
     * a frame whose height follows its column's width, with one measured number beneath it for a host that drops the
     * width-following part (hub/embed-fit.mjs); embed.height below stays the general height — the fence's no-script
     * height, and the code's height when the player cannot be reached. */
    /* v1.1.23 (261217, Daniel — *the Focus journal*): Focus, beside the two copy buttons, opens a page to write on: a
     * paragraph that describes the étude, then the cards the player chose, live, each over room to write. It
     * carries the notepad and any number of études, one up at a time. It saves as a page that opens offline and plays
     * them all, or as a Markdown note (hub/modules/focus-journal.mjs). */
    /* v1.1.24 (261217, Daniel — *"only from multetudes. Is that correct?"* and *"better delineation of new études"*): a
     * journal holds études of every app, each its own app in a frame (hub/focus-guests.mjs); "Add another étude" ends the
     * page; a numeral and a change of paper set each étude apart. */
    /* v1.1.25 (261217, Daniel — *"content is lost. Need a warning and save option"*): a new journal asks before it takes
     * a started one's place: save it, add to it, or say so; Undo brings it back, and two tabs never write over each other. */
    /* v1.1.26 (261217, Daniel — *"Is there a reason the MD format for Obsidian can't include the embedded code"*): the
     * journal's Markdown note carries a live player of each étude, as Copy embed code writes it. And
     * *"put the focus button in the same place on every application"*: it left Settings for the end of the Notepad's row. */
    /* v1.1.27 (2026-12-19, Daniel — *"Don't see a Focus journal in there yet"* in Substitute Teacher): the journal takes
     * Substitute Teacher's études as guests (hub/focus-guests.mjs GUESTS). */
    /* v1.2.3 (2026-12-22, Daniel picked it from the Substitute Teacher review): opened on #open-chart, the page greets with
     * one Open your chart button, the end of Substitute Teacher's Open in Multetudes (progression-card). */
    /* v1.2.2 (2026-12-21, Daniel: "I should be able to include 7th's right?" — r113137 on Em in C refused the 7): a
     * figure's 7 over a chord that holds no seventh sounds the key's 7th from the field, as 9, 11 and 13 do
     * (selection.mjs stepOf). */
    /* v1.2.1 (2026-12-21, Daniel imported Substitute Teacher's notepad export and saw nothing happen): an import now
     * says what it did: a file with no chords names the button that writes a chart; a chart with keys says it is the
     * progression now (progression-card). */
    /* v1.2.0 (2026-12-21, Daniel — "let's start the Moving Substitute Teacher changes into Multetudes"; the handoff ruled BY
     * FILE 2026-12-20): MODES FROM THE CHART. A chart file whose Multetudes entry carries `chartKeys` (Substitute Teacher
     * writes one on every Save) opens through the notepad's Import as the progression, in its first key, with Modes from
     * the chart on (Progression card): each chord plays and lights the key the chart gave it — its field, its mode named
     * in the readout, its chip's roman — through progression.mjs keyAt, in every board and the walk. The window stays the
     * home key's position (the window law); a whole-tone or diminished key, or a chord edited away, falls back by name. */
    /* v1.2.4 (2026-12-22, Daniel): the space bar starts and stops the étude, as in Substitute Teacher (hub/space-play.mjs) */
    /* v1.3.1 (2026-12-23, Daniel: "having the first item in the slog be the users editable current session Slog"): the Focus
     * journal opens from the Slog's box (hub/journal-box.mjs), may begin with words alone, and marks what was last saved */
    /* v1.4.0 (2026-12-24, Daniel: "Both PDF and word would be good", "the user should pick or be given the option to pick"): the
     * Focus journal saves as a PDF and a Word file, each étude drawn for paper, with the necks the player ticks
     * (engine/paper.mjs, hub/paper-figures.mjs). And a journal with a scale étude and a chord étude opens: two restores in
     * one turn no longer set the Progression card's corrections against each other (hub/bus.mjs announceAfter) */
    /* v1.5.0 (2026-12-26, Daniel 261226 on RiffRaft Too: "be piped out to a focus journal as well"): RiffRaft Too joins the
     * journal's apps (hub/focus-guests.mjs); a riff plays in it as its roll and Play bar, and prints as its roll */
    blurb: "one tool that holds many études · v1.5.0",
    footer: "A hub door built from hub/doors/multetudes.door.mjs · At-Etudes. " +
      "Color is function against the key — or the reference, when one re-roots the field — or the centre, when it follows the changes; under Modes from the chart, against each chord's own key. " +
      "The bracket right of the string numbers is the figure's order (child 3b).",
  },
};
