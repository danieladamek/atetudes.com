/* TETRADETUDES — door #1, built as a door from birth (family spec §5.4).
 *
 * THE LOCK IS SMALLER THAN THE SCOPING NOTE PROPOSED, and the resolver is the
 * reason. The proposal was
 *
 *   { material, families:["drop2","drop3","close"], narrator, notepad,
 *     metronome, guideTones }
 *
 * and four of those six keys are refused today, by name:
 *
 *   families    no module requires it — all three families live inside
 *               engine/tetrad-voicings.mjs, so the key cannot drive a reach-set
 *               at module granularity. It is runtime config, not a lock. Making
 *               it a real lock key needs the generator split one-module-per-
 *               family, which is child 5's problem (the `-lite` pruning proof)
 *               rather than something to fake here.
 *   narrator    child 4; the module does not exist yet
 *   guideTones  child 4; likewise
 *   metronome   metronome-card requires {} — EVERY door reaches it, so locking
 *               it would state a choice no door actually has
 *
 * `audio: true` joined the lock on 2026-08-17, the day `hub/modules/audio-card.mjs`
 * existed to require it — which is the rule working in the other direction, and
 * the reason `plain` and `scribe` stay silent and carry no audio code at all.
 *
 * This is §4.2.1's fail-closed law working, not an obstacle: *a lock key that
 * matches no module is an error naming the known ones, because a door that
 * ships smaller and quieter than intended is the one failure mode a door must
 * not have.* Each key joins the lock on the day a module requires it, and the
 * suite fails until it does.
 */
export default {
  id: "tetradetudes",
  /* SHARED SETTINGS (261005): this door's sets are four strings (STRING_SETS) — a
   * three-string set from triadetudes is named as withheld, never guessed at */
  shared: { carries: ["key", "scale", "progression", "startOn", "stringSet", "bpm", "meter"], stringSet: { size: 4 } },
  lock: {
    material: "tetrad",
    notepad: true,
    audio: true,
    transport: true,
  },
  present: {
    title: "Tetradetudes",
    /* the version rides the tag, as every sibling's does (Triadetudes v0.8.7,
     * Metronome v1.4.0). v0.1.0 was the deliberate FIRST release: the family
     * versions conservatively — Triadetudes is more mature and still pre-1.0 —
     * and this door's own roadmap (child 4's narrator and guide-tones) is not
     * built yet, so 1.0.0 would overclaim. v0.1.1 (2026-08-19): metroOwner
     * carried — the transport owns the clock it starts. v0.1.2 (2026-08-19):
     * the ATTACK message — the first chord of a cold Play sounds; the walk's
     * sound no longer rides the step owner's render echo. v0.1.3 (2026-08-19):
     * shell parity N1/N2/N5 — cards share a row height, Play is red, the piano
     * keys sound when pressed. v0.1.4 (2026-08-19): chord.mjs reads +M7 (the
     * first carrier re-inline, census-driven — 260819.6). v0.1.5 (2026-08-20):
     * N4 — the high E is uppercase (E–B–G–D), the procedure's first customer.
     * v0.1.6 (2026-08-20): the metronome's Sound button works — the click's
     * on/off is the clock owner's state (CLOCK_STATE.click), the transport
     * checkbox its second view. v0.1.7 (2026-08-20): one mute icon per slider
     * (chord, bass, click Vol) — v0.8.7's mute-is-the-slider-at-zero rule made
     * universal; the mute-chords checkbox and the Sound button retired into
     * it; the chord slider is called chord (chordLabel retired — one value
     * across every door is a fact with no variation). v0.1.8 (2026-08-20): the
     * card grammar — four rows, no row spent on a checkbox: accents, metronome,
     * count-in and voice ride the right end of rows that already exist.
     * v0.1.9 (2026-08-20): the neck sounds — clicking any dot announces NOTE
     * (floor F3; the triad's every-dot-sounds idiom); the zone drag keeps its
     * pointerdown, a moved drag suppresses the click. v0.1.10 (2026-08-20):
     * the box looks draggable — a corner grip at bottom-left sets the LEFT
     * edge (the box grows rightward), seed renders solid and consequence
     * dashed, and the soft wall says so when a block chord reaches below the
     * anchor (box.brokeLeft, tinted overhang; grip-only by derivation).
     * v0.1.11 (2026-08-20): binding, opt-in — the bind toggle hard-anchors
     * the anchor voice to the three zone notes (the triad's pivot model,
     * measurements 260820); the grip and arrows write scale TRIPLES now
     * (e5ba874 un-flattened at the user's seam); a bar with no anchored
     * shape reaches outside and the hint counts it. Off = the pinned path.
     * v0.4.0 (260915, THE STABLE PASS — the reconciled family baseline):
     * every door wears this version at the freeze. OWED_DRIFT emptied (the
     * four owed modules re-inlined/republished), the 260830 marker drift
     * cleared, the house skin is v0.9's (register entry 3, landed), the
     * privacy sentence in plain words, the page title in the visitor's
     * words. Declared only because the debt is actually gone.
     * (tetradetudes' own line ended at v0.1.13; from the freeze the four
     * doors share the family baseline version.)
     * v0.1.12 (2026-08-21): THE WINDOW IS A POSITION (ratified family law) —
     * the box IS the zone's span, one rigid dashed rectangle that dragging
     * TRANSLATES; binding is the default; the overhang, anchor strip,
     * brokeLeft and every reporter deleted. A note outside is a stretch in
     * full colour, and that is the teaching. v0.1.13 (2026-08-21): the
     * metronome range is 15–300 bpm (Daniel's call, first modification under
     * the foundational-components ruling; the transport mirror moves with
     * it, the tap clamp widens in metronome.mjs, re-inlined per census). */
    /* v0.4.1 (260916, night 21): carried along — the notepad surface it
     * shares moved (Restore confirms over unsaved text; the title is
     * pre-populated and names each entry; entries export on their own).
     * Nothing of this door's own changed. */
    /* v0.5.0 (260918, night 24): carried along — the palette stated once, the
     * chip strip's selection on outline + fill, motion.mjs's exported names. */
    /* v0.4.2 (260917, night 22): carried along — the shell moved (row collapse,
     * the chevron naming its row) and the notepad surface again (item 0). */
    /* v0.6.0 (261002, night 38): ONE ADDRESS FAMILY — the figure's pattern address is
     * real string numbers (multetudes' own), slots retired to a saved-étude alias; a set
     * change refuses a stale figure by name and OFFERS the shift. Multetudes unmoved. */
    /* v0.6.18 (261056, night 85): the readout names the bar whose anchor left the zone because no grip of its chord
     * reaches it (Daniel, 2026-10-02, amending 2026-08-21 narrowly: the box still never stretches and never reports);
     * Free says the zone still pulls the first chord (one sentence, true bound or not), and the bind's tooltip says
     * what happens. The shell's chevron sits only in a header. */
    /* v0.6.17 (261055, night 84): nothing on this face moves — the engine it carries refuses, by name, two narrowings it
     * used to make in silence (the silent-failure audit, places 1 and 3: a figure slot two notes share; a chord with
     * more than four tones). No shipped path reaches either; the bytes re-inline. */
    /* v0.6.16 (261052, night 83): A SAVED ÉTUDE COMES BACK AS THE WHOLE BENCH (Daniel, 2026-10-01, ruling 261050 §5) —
     * the practice log keeps the metronome's subdivision, accents, click voice, level and mute, the Mixer card's voice
     * and levels, and the Transport card's bar split and count-in (orphans too: the split rode only the step request, the
     * count-in nothing). The Mixer card's sliders are views of the mix. Restoring never starts playback; an entry saved
     * before tonight restores only what it has — the click stays muted. */
    /* v0.6.15 (261048, night 81): the score's current-chord highlight is neutral ink — it was the Root's red at 6% alpha
     * (an rgba form of it), invisible to a hex-only check, found by the effect-scan's design review (Spec §7 rule 8). */
    /* v0.6.14 (261047, night 80): Save is ink, Play keeps the Root's red by role (Spec v1.5 §7 rule 8, borrowing 1);
     * the Centricity panel's Build up / Break down segment is removed (Daniel, 2026-10-01) — its six-week promise of typed
     * charts is now the post-1.0 item "tetradetudes takes typed charts". */
    /* v0.6.13 (261041, night 78): the Root's red leaves the furniture where the Spec already rules it (golden rule 8) —
     * the timeline's current bar is neutral ink; the stage's root ring reads the palette. */
    /* v0.6.12 (261037, night 77): the tempo is typeable in the Metronome card and the Transport card — both readouts
     * are the family's one bpm field (hub/bpm-field.mjs), both painted from the one clock. */
    /* v0.6.11 (261031, night 72): the tempo opens at 120 — the hub's one default (hub/tempo.mjs, Daniel 2026-09-27),
     * read by the shared metronome card and this door's transport card. Nothing else on this face moved. */
    /* v0.6.10 (261027, night 70): bytes only — the mini's source gained a comment (why the clock is markup and the
     * mini a mount); the shared readout's derivation was lifted into an exported function. Nothing on this face moved. */
    /* v0.6.9 (261024b, night 67): the shell's header slot is seated by measurement — at 390 the log's title field
     * no longer covers "Practice log — 0 saved" (99 px did before); nothing else on this face moved. */
    /* v0.6.1 (261005, night 41): SHARE WHAT YOU MAKE — a note carries the family's shared
     * config (key · scale · progression · start-on · string set · bpm · meter) beside its own
     * settings; a foreign note is OFFERED here (four-string sets only — a partial is named). */
    /* v0.6.2 (261006, night 42 — ruling 260907): WORDS. Close and drop-3 say in the panel
     * that they reach past a hand position (a fact about the family, never a measurement of
     * the pass); bound, Grip and Free are said to reach the same grip. The voicings, the
     * box and #fsBoxHint are exactly as they were. */
    /* v0.6.3 (261007, night 43): the chart line is the family's — engine/chart-line.mjs draws
     * it; the root-degree dot on every chip; the near-miss twin class names retired. */
    /* v0.6.4 (261008, injection 261006): the chip's roman reads function only (vii°, the
     * Start-on selector keeps viiø7); the Grip/Free sentence names the tie rules; the bind
     * control's title says what release does per placement, and no longer says the box reports. */
    /* v0.6.5 (261012, night 58 — the row-count re-cut): the mixer leaves the Transport card for a Mixer card
     * of its own (voice · chord · bass); the Transport card is the clock (play · BPM · sig). ROW_COUNTS re-cut
     * across the family; every id, message and state as before. */
    /* v0.6.6 (261014d, night 63): hub/mini.mjs gained repeat as the transport's state on the bus; this door's
     * transport consults no repeat, so its three transport views keep the button hidden — nothing here changes on
     * the face; the build moves because the shared mini does. */
    /* v0.6.8 (261024, night 66): the notepad's snapshot moved to hub/etude-record.mjs, the one record the
     * Settings card also reads — the saved entry is byte-for-byte the same shape; nothing on this face moved. */
    /* v0.6.7 (261014e, night 64): the bus gained announceAfter and the readout grammar right-justifies a mini's own
     * row — shared files; nothing on this door's face moves. */
    /* v0.6.19 (261057, night 86): the zone clause has its own line under the readout row, at every width (ruling
     * 261054 §3, option (b)) — the same words; at 390 the readout beside the window buttons stays at four lines. */
    /* v0.6.20 (261012b): carried along — the shell gained a declared start-collapsed and a shut panel's summary that
     * follows its one-liner; nothing on this door declares either, so nothing here looks or behaves differently. */
    /* v0.6.21 (261012b, Daniel): every card's ⓘ says how a take is saved; the notepad's ⓘ, its new placeholder, and no
     * column head — the shared notepad card. */
    /* v0.6.22 (261012d, ruled by Daniel): the ⓘ takes its seat — 261012b's save sentence put an ⓘ over the ⏭ of the
     * keys' and the étude's minis; the minis sit left of ⓘ + chevron now. */
    /* v0.6.23 (261013, Daniel): each card's ⓘ explains that card; only the notepad's speaks of saving. */
    /* v0.6.24 (261014): carried along — the chart parser refuses a repeat sign with no bar to carry it. */
    /* v0.6.25 (261121b, Daniel's picks by ear): carried along — the shared voices (engine/voices.mjs) are the ones he
     * picked on the audition pages: tone and sustain detuned, filters that follow the note, a softer and shorter pluck,
     * softer drawbars, the bass a sine and its octave. This door has no pad; nothing on its face moves. */
    /* v0.6.26 (261217, Daniel): a Focus button — this étude in a focus journal (hub/modules/focus-door.mjs). */
    /* v0.6.27 (261217, Daniel): Focus journal sits at the end of the Notepad's row, as in every app. */
    /* v0.6.28 (261218, Daniel): colour is function against the KEY, the number the role in the chord — the neck's
     * voicing, the staff's heads, the keys' dots and the root rings no longer recolour against each chord's root. */
    /* v0.6.29 (2026-12-22, Daniel): the space bar starts and stops the étude, as in Substitute Teacher (hub/space-play.mjs) */
    blurb: "four voices, moving as little as they have to — hub door #1 · v0.6.29",
    footer: "A hub door built from hub/doors/tetradetudes.door.mjs · At-Etudes.",
  },
};
