# The At-Etudes Sitebuilder

Daniel's decision, 2026-12-16: atetudes.com leaves Hugo for a plain-HTML site, edited in place by a local Sitebuilder
like the ones for littleorangefish.org and northalabamamentalhealthcoalition.org.

## The model

- **The folder is the site.** Plain HTML and CSS pages at their public paths, with no build step. Header and footer are
  repeated in every page as marked shared regions; the editor keeps them identical.
- **The editor is local.** `edit.command` starts `_editor/editor.py` (Python standard library only) with `overlay.js` and
  `overlay.css`. It serves the site on localhost. Click text to edit it, click an image to replace it, point at a link to
  change it. A save writes only the words touched. There is Undo and a Changes list.
- **Desks** do structured jobs: they write pages and data files the same way.
- **Publishing is two buttons.** *Publish to staging* runs `--check`, commits, and pushes `staging`. *Go live* promotes
  `staging` to `main` after a typed confirmation. The push uses Daniel's own git login.
- **GitHub Pages via Actions** uploads the public site only, and fails if a private file reaches the upload.

## What At-Etudes adds

- **The site lives in `site/`**, because the repo root also holds the engine, hub and generators. The editor serves `site/`.
- **Generated files are locked.** Study files, `site/tools/**`, `site/embed/**` and embedded études are never offered for
  editing, and `--check` fails if one differs from its source.
- **Every gate runs on staging.** A push to `staging` runs the full set and does not deploy. Only `main` deploys.

## Five rules

1. **Every published URL survives.** `tools/url_ledger.txt` lists them and CI fails by name on a missing one. Taxonomy pages
   that Hugo made and nothing links to may become redirect stubs; the ledger marks which.
2. **Never hand-edit a generated page.** The lock enforces it, not care.
3. **Musical data reaches the site only as app payloads.** The Slog desk accepts étude links the apps produced, never typed notes.
4. **Charter §5 and §6 hold.** Studies stay single files. The editor runs only on Daniel's Mac, so the public site has no
   server, accounts or uploads.
5. **Verification is unchanged.** Changed pages are rendered in Chromium at 1280 and 390 px and looked at before Go live.

## Steps

### 1. The URL ledger

Build the Hugo site and record every published path in `tools/url_ledger.txt`. `tools/check_urls.py` fails, by name, on a
missing one; it runs in `tools/check.py` and in CI. **Done when** it is green on the Hugo build and fails when a page is removed.

### 2. The plain-HTML site

Convert `content/` once into hand-owned HTML in `site/` at the same paths, with chrome drawn from the study pages: ground
`#ECECEE`, white cards, ink `#212126`, gray `#73737A`, hairline `#D8D8DC`, Helvetica, 10px radius. Degree colours stay
musical only. Étude fences become the embed markup they render today. `tools/feeds.py` writes the feeds and the sitemap.
Every check reads `site/`. Hugo, Hextra and Go leave the repo and CI. **Done when** every gate passes without Hugo installed
and every page has been looked at at 1280 and 390 px.

### 3. The editor

Copy the LOF editor to `_editor/`, on port 8030 (LOF 8010, NAMHC 8020), without LOF's desks. **Done when** Daniel edits a
sentence on the landing page, publishes to staging, sees CI green, and goes live.

### 4. The Slog desk

- New post from a title. The slug is fixed at first publish, since URLs are permanent.
- Write and format in place; paste an image (click to enlarge) or an audio file.
- *Insert étude*: paste a link copied from an app. The desk checks it with the engine's `playable()` and refuses typed changes.
- Tags. The desk rewrites the Slog list, tag pages, feeds and sitemap. Drafts stay out of all of them until published.

**Done when** Daniel writes and publishes a post with one étude and one image from the desk.

**Built 2026-12-18** (Daniel asked for it with a way to hide and delete posts, and an Obsidian plugin). A post's source is
Markdown in `slog/<slug>.md` (never uploaded); `tools/slog_post.py` is the one writer of its page, the Slog list and its
ledger line, and its étude locks are re-recorded when it is written. The **Slog** button lists every post (Live, On
staging, Not published, Hidden, Taken down) with Open, Edit, Hide/Show and Delete or Take down; **+ New post** and **Edit
post** open the writer (Markdown with a toolbar, Insert picture, Insert étude from an app's link). A post that never went
live is deleted (copied to `notes/archive/slog/` first); a live one is **taken down**: its address becomes a redirect to
the Slog (Daniel, 2026-12-18), its ledger line becomes `redirect`, and a changelog line is written. Publish commits `site/`,
`slog/`, the ledger, the locks and the changelog. The Obsidian plugin (`obsidian/atetudes-slog/`) sends a note to the same
writer and can publish to staging; Go live stays here.

### 5. The Studies desk

- Lists each study with its published version and the built version in `hub/build/` or `publications/`.
- *Ingest* copies the built file byte for byte to `site/studies/<slug>/study.html`, refreshes its card with
  `tools/capture_cards.py`, and adds the changelog line. It never opens a study for editing.

**Done when** a real study goes from the desk to live with the studies check green and its card looked at.

## After Hours and search (2026-12-16/17)

Daniel picked the **After Hours** look for the whole site: a black stage, huge white type, and a full-width neck where the
notes are the only colour. It replaces the gray-and-white chrome of step 2. The home neck relights when a chord in the cycle
of fourths is chosen; every neck, chord row and cover is drawn by `tools/site_art.mjs` from the engine, with assertions, and
`--check` fails if a file differs. The share image `site/assets/og.png` is drawn by `tools/og_card.py` from the same art.

**Search** is static. `tools/feeds.py` writes `site/assets/search-index.json` from the pages, adding the words inside each
app from `tools/search_words.json` (pinned to each study's sha256 by `tools/search_words.py`). `site/assets/site.js` opens it
on `/` or the magnifier and forgives small typos. No server.

## Shared code

This is the third copy of the editor (LOF, NAMHC, At-Etudes). A fix in one usually belongs in all three. Extract a shared
core only if a fix has to be made three times.
