/* SUBSTITUTE TEACHER — the chord-chart door (Daniel, 2026-12-17 brief; plan docs/substitute-teacher.md, v3, 2026-12-18).
 *
 * Build steps 2–3: the single-chord flow on the neck (plan §1), the next chord voice-led from it (§2), the chart of
 * cards with their links (§4), and the Chart view of grid diagrams with the chord library (§4b); the chart saves and
 * opens as an .atchart.md file. Presets, Campfire Chords, substitutions and imports are later steps.
 *
 *   surface: "substitute-teacher"   reaches hub/modules/st-board.mjs — the flow, the neck, the key list
 *   audio                           the family's ears (the chord, then its mode)
 *
 * NOT PUBLISHED: /studies/substitute-teacher/ is permanent from the first publish, which waits for Daniel's OK.
 */
export default {
  id: "substitute-teacher",
  lock: {
    surface: "substitute-teacher",
    audio: true,
  },
  present: {
    title: "Substitute Teacher",
    blurb: "build a chord chart on the neck, one chord at a time, each in its own key · step 4 of the build: presets and Campfire Chords · v0.3.0",
    footer: "A hub door built from hub/doors/substitute-teacher.door.mjs · At-Etudes. Not yet a published study.",
  },
};
