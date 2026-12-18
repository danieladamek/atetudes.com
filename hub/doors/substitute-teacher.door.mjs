/* SUBSTITUTE TEACHER — the chord-chart door (Daniel, 2026-12-17 brief; plan docs/substitute-teacher.md, v3, 2026-12-18).
 *
 * Build step 2: the single-chord flow on the neck (plan §1). Root and character → tap a note → a grip in reach →
 * the keys that hold it, with the mode → tap the key's notes in and out, renamed by read-back → save and open the
 * chord as an .atchart.md file. The chart, the next chord, presets and substitutions are later steps.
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
    blurb: "build a chord on the neck, then find every key that holds it · step 2 of the build: one chord · v0.1.0",
    footer: "A hub door built from hub/doors/substitute-teacher.door.mjs · At-Etudes. Not yet a published study.",
  },
};
