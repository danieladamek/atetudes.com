# Roadmap

The queue, in order. Take the top unfinished line unless Daniel names another. When something ships, remove its line
here and add one to `CHANGELOG.md`. The old backlog is kept, for reference only, in the untracked
`notes/archive/2026-vault/Backlog/`.

3. **Sitebuilder 3: the editor.** Edit in place on this Mac; Publish to staging; Go live.
4. **Slog desk.** Built 2026-12-18 (posts, pictures, études from app links, tags, hide, delete, take down, Obsidian plugin). Still to do: audio files in a post.
5. **Studies desk.** Take in a built study byte for byte, refresh its card, write the changelog line.
6. **Open Mic: the Share page.** How to share an étude by file or by link.
7. **Platetudes.** The print library: each PDF with an HTML twin. Daniel names the URL before it publishes.
8. RiffRaft, the family door. A complete new build inside AtEtudes (Daniel 261217): hub door riffraft, one offline file at /tools/riffraft/, riffs saved as .atchart.md (changes in the chart block, notes in a midi-loop fence), web first. Five steps: skeleton door → capture → tracks and step input → family interop → publish in place of the pinned copy after a parity check. The old obsidian-riffraft repo is frozen. Spec: docs/riffraft-door.md.
9. **Overnight mutation run, targeted;** then door conversions: metronome → modes-from-pentatonic-boxes → triadetudes.
10. **Diminetudes: publish.**
11. **Notepad: the fenced block** renders as a card.
12. **Focus journal: elements from the journal** (Daniel, 2026-12-16). The second direction: build an element inside the journal and insert it there. `hub/focus-elements.mjs` is the list a new element joins, and a section can already hold an element with settings of its own. Since 2026-12-17 a whole étude, from any app, can be added and set up inside the journal (`hub/focus-guests.mjs`); smaller elements come one at a time.
13. **Print books follow the key-center color rule** (Daniel, 2026-12-18, Spec v1.8 §2.1). The print generators (generators/cycle3.py, drop2_study.py, shells_ch1.py and any other `deg_color(lab)`) color each chord against its own root; rebuild them to color by the key center with the role as the label, re-render and inspect every PDF.

Plan for 3–5 (1 and 2 are done): `docs/sitebuilder.md`.

## Future features

Ideas Daniel wants kept in view. Not in the queue yet; each needs its own plan and his OK before work starts.

### Sound engine

Daniel, 2026-12-20. A sound engine run from the site that both the web apps and locally run applications can connect to.
The basic sounds always work; online, a visitor can pick from a much fuller synth engine and sound library, to hear the
voices move in a sound that resonates with them. Most useful for RiffRaft Too, and for every app that plays.

- **Charter §5 tension.** The single-file promise stands: every app keeps its built-in voices and plays offline from a
  double-click, with no runtime network calls. The online engine and library can only be an optional layer on top, so
  this needs a §5 decision (the proposed tool tier, or an amendment) before it is built.
- **Not designed yet.** No engine, transport or library format is chosen. Start from the current voices (pad, tone,
  pluck, sustain, bass), which Daniel picked by ear.

## Surfaces

| Surface | Address | Holds |
|---|---|---|
| Gallery | `/` and `/studies/` | The studies |
| Tools | `/tools/` | RiffRaft, and the home for bigger tools. A tool tier that may leave the single-file promise (charter §5) is a **proposed option, not an amendment** |
| Open Mic | `/blog/` | The Slog, and later the Share page |
| Platetudes | Daniel to name | The print library |

A surface joins the site's header when its first page is live.
