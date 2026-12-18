# Roadmap

The queue, in order. Take the top unfinished line unless Daniel names another. When something ships, remove its line
here and add one to `CHANGELOG.md`. The old backlog is kept, for reference only, in the untracked
`notes/archive/2026-vault/Backlog/`.

3. **Sitebuilder 3: the editor.** Edit in place on this Mac; Publish to staging; Go live.
4. **Slog desk.** New post, études pasted from app links, images, audio, tags; lists and feeds rebuilt.
5. **Studies desk.** Take in a built study byte for byte, refresh its card, write the changelog line.
6. **Open Mic: the Share page.** How to share an étude by file or by link.
7. **Platetudes.** The print library: each PDF with an HTML twin. Daniel names the URL before it publishes.
8. **Substitute Teacher.** A new chord-chart app at /studies/substitute-teacher/ (Daniel 261218: before RiffRaft). Build a chart chord by chord on the neck, each chord with its own key and mode; next chord voice-led, borrowed or pivoting; substitutions; presets and Campfire Chords open chords; a grid-diagram chart view, vertical or horizontal. Plan: docs/substitute-teacher.md. Waits for Daniel's OK on the plan.
9. RiffRaft, the family door. A complete new build inside AtEtudes (Daniel 261217): hub door riffraft, one offline file at /tools/riffraft/, riffs saved as .atchart.md (changes in the chart block, notes in a midi-loop fence), web first. Five steps: skeleton door → capture → tracks and step input → family interop → publish in place of the pinned copy after a parity check. The old obsidian-riffraft repo is frozen. Spec: docs/riffraft-door.md.
10. **Overnight mutation run, targeted;** then door conversions: metronome → modes-from-pentatonic-boxes → triadetudes.
11. **Diminetudes: publish.**
12. **Notepad: the fenced block** renders as a card.
13. **Focus journal: elements from the journal** (Daniel, 2026-12-16). The second direction: build an element inside the journal and insert it there. `hub/focus-elements.mjs` is the list a new element joins, and a section can already hold an element with settings of its own. Since 2026-12-17 a whole étude, from any app, can be added and set up inside the journal (`hub/focus-guests.mjs`); smaller elements come one at a time.

Plan for 3–5 (1 and 2 are done): `docs/sitebuilder.md`.

## Surfaces

| Surface | Address | Holds |
|---|---|---|
| Gallery | `/` and `/studies/` | The studies |
| Tools | `/tools/` | RiffRaft, and the home for bigger tools. A tool tier that may leave the single-file promise (charter §5) is a **proposed option, not an amendment** |
| Open Mic | `/blog/` | The Slog, and later the Share page |
| Platetudes | Daniel to name | The print library |

A surface joins the site's header when its first page is live.
