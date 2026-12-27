# Roadmap

The queue, in order. Take the top unfinished line unless Daniel names another. When something ships, remove its line
here and add one to `CHANGELOG.md`. The old backlog is kept, for reference only, in the untracked
`notes/archive/2026-vault/Backlog/`.

3. **Sitebuilder 3: the editor.** Edit in place on this Mac; Publish to staging; Go live.
4. **Slog desk.** Built 2026-12-18 (posts, pictures, études from app links, tags, hide, delete, take down, Obsidian plugin). Still to do: audio files in a post.
5. **Studies desk.** Take in a built study byte for byte, refresh its card, write the changelog line.
6. **Open Mic: the Share page.** How to share an étude by file or by link.
7. **Platetudes.** The print library: each PDF with an HTML twin. Daniel names the URL before it publishes.
8. RiffRaft Too, the family door. A complete new build inside AtEtudes (Daniel 261217; named 261217): hub door riffraft-too, one offline file at /studies/riffraft-too/ (listed on Tools; moved from /tools/ 261226 so the Focus journal finds it, address to be confirmed by Daniel at publish) (the original RiffRaft stays at /tools/riffraft/, unchanged), riffs saved as .atchart.md (changes in the chart block, notes in a midi-loop fence), web first. Five steps: skeleton door → capture → tracks and step input → family interop → publish after a parity check. Steps 1 and 2 done (branch riffraft-door): play, record and edit work, rebuilt 261226 in the Recorder layout with the notepad and a Focus journal button (the journal joins at publish); step 3 done 261226: tracks, mixer, step input, MIDI files; step 4 done 261226: the chord lane, Comp, charts, MIDI out. Step 5 (publish) prepared on the branch 261226: waits for Daniel's OK to merge. When the published apps are next rebuilt, the audio card can use hub/voice-out.mjs. The old obsidian-riffraft repo is frozen. Spec: docs/riffraft-door.md.
9. **Overnight mutation run, targeted;** then door conversions: metronome → modes-from-pentatonic-boxes → triadetudes.
10. **Diminetudes: publish.**
11. **Notepad: the fenced block** renders as a card.
12. **Focus journal: elements from the journal** (Daniel, 2026-12-16). The second direction: build an element inside the journal and insert it there. `hub/focus-elements.mjs` is the list a new element joins, and a section can already hold an element with settings of its own. Since 2026-12-17 a whole étude, from any app, can be added and set up inside the journal (`hub/focus-guests.mjs`); smaller elements come one at a time.
13. **Print books follow the key-center color rule** (Daniel, 2026-12-18, Spec v1.8 §2.1). The print generators (generators/cycle3.py, drop2_study.py, shells_ch1.py and any other `deg_color(lab)`) color each chord against its own root; rebuild them to color by the key center with the role as the label, re-render and inspect every PDF.
14. **At-Etudes for Obsidian** (Daniel, 2026-12-27: one plugin for four apps, each block as light as possible). `obsidian/at-etudes`. Step 1, the Multetudes `etude` block, is built on a branch and waits for Daniel's try in his vault. Then: the RiffRaft Too block; the Substitute Teacher and Pentatonic Boxes blocks (two short formats, Copy note block in three apps); then submission to the community directory (own repository, license, Daniel's OK).

Plan for 3–5 (1 and 2 are done): `docs/sitebuilder.md`.

## Surfaces

| Surface | Address | Holds |
|---|---|---|
| Gallery | `/` and `/studies/` | The studies |
| Tools | `/tools/` | RiffRaft, and the home for bigger tools. A tool tier that may leave the single-file promise (charter §5) is a **proposed option, not an amendment** |
| Open Mic | `/blog/` | The Slog, and later the Share page |
| Platetudes | Daniel to name | The print library |

A surface joins the site's header when its first page is live.
