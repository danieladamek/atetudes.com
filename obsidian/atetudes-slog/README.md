# At-Etudes Slog (Obsidian plugin)

Publish a note from the Block Universe vault to the Slog (atetudes.com/blog/) through the At-Etudes Sitebuilder.

- **Publish this note to the Slog…** (command palette, the ribbon's send icon, or a note's ⋯ menu) opens a window with
  the title, address, date, description, tags and whether the post is listed, and what the Sitebuilder found in the note:
  pictures, études (checked by the player's own test), links.
- **Preview in the Sitebuilder** saves the post there and opens it in the browser. **Publish to staging** saves it and runs
  the Sitebuilder's Publish to staging. Going live is never done here: Go live stays in the Sitebuilder.
- The Sitebuilder must be running (edit.command). If it isn't, the window offers to start it.
- After the first send the note gets `slug:` and `slog-id:` properties. The slug is the post's permanent address.

Write the note as usual: `##` headings, paragraphs, lists, quotes and callouts, links, pasted pictures (give each a
description after a bar: `![[Pasted image ….png|what it shows]]`), and études as an `etude` block (Copy note block), a
pasted player (Copy embed code) or a "Play this étude" link on a line of its own. Anything else (tables, footnotes, other
HTML) is refused with its line number. The conversion is `tools/slog_post.py`.

## Install

Copy `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/atetudes-slog/`, then turn on
At-Etudes Slog in Settings → Community plugins. Its settings hold the Sitebuilder's address (http://localhost:8030) and the
AtEtudes folder, relative to the vault, used only to start the Sitebuilder.

Plain JavaScript, no build step.
