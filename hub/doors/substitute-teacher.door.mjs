/* SUBSTITUTE TEACHER — the chord-chart door (Daniel, 2026-12-17 brief; plan docs/substitute-teacher.md, v3, 2026-12-18).
 *
 * Build steps 2–3: the single-chord flow on the neck (plan §1), the next chord voice-led from it (§2), the chart of
 * cards with their links (§4), and the Chart view of grid diagrams with the chord library (§4b); the chart saves and
 * opens as an .atchart.md file. Presets, Campfire Chords, stand-ins, imports and the étude block are in.
 *
 *   surface: "substitute-teacher"   reaches hub/modules/st-board.mjs — the flow, the neck, the key list
 *   audio                           the family's ears (the chord, then its mode)
 *
 * PUBLISHED 2026-12-18 at /studies/substitute-teacher/ (permanent).
 */
export default {
  id: "substitute-teacher",
  /* what a note written here carries beside its own chart, and what this door may take from a foreign note: the clock's
   * two concepts, as the metronome and Scribe (2026-12-19), and the guitar's tuning. A chart is not a shared concept; it rides the note whole. */
  shared: { carries: ["bpm", "meter", "tuning"] },   // tuning joined 2026-12-22, with its card (v1.28)
  lock: {
    surface: "substitute-teacher",
    notepad: true,
    audio: true,
  },
  /* THE NOTEPAD BESIDE THE METRONOME (Daniel, 2026-12-19: "in line with the rest"), as Multetudes seats it: the pad rides
   * row 1 under its "Notepad" heading; the Practice log stays at the module's own mount, the page foot. A saved note keeps
   * the whole chart (the board announces it as CONFIG_CHANGED.teacher) and Restore étude brings it back. */
  rows: [
    { template: "1fr 3fr", cards: ["metronome-card", { part: "notepad-card#pad", heading: "Notepad" }] },
  ],
  present: {
    title: "The Substitute Teacher",
    blurb: "build a chord chart on the neck, one chord at a time, each in its own key · v1.30.0",
    footer: "The Substitute Teacher · At-Etudes. Works offline; nothing you make leaves this computer.",
  },
};
