# 🎵 At-Etudes: working contract (v3)

One product: the Python generators and JavaScript engine that derive the charts and apps, and **atetudes.com**, the site
that publishes them. Repo `danieladamek/atetudes.com`.

## How work flows

- **Daniel asks in a project thread.** That thread builds it, renders and inspects it, commits on a branch, and pushes the branch.
- **Merging to `main` deploys the site.** A merge to `main`, or anything else going live, waits for Daniel's OK in the thread.
- **`ROADMAP.md` is the queue**, in order. **`CHANGELOG.md` is the log**: one line per shipped change, newest first,
  `YYYY-MM-DD — what changed (commit)`.
- Evidence (renders, screenshots, counts) goes in the thread. There is no other paperwork.

## Verification doctrine

Three rules, each earned more than once. They are about what you assert, whether the assertion
ran, and whether it was asserting the right thing.

**1. Assert on the artifact, not the representation.**
Assert against the thing the user actually has, not the thing the code finds convenient. Bytes on
disk over parsed objects; rendered content over content length; the built file over the config.
Derived four times independently: length-based view fingerprints gave six false alarms where
content-based ones did not; a comment-stripping grep would have failed permissive and silently
weakened a charter guarantee; structural round-trips passed while byte-identity found parse-time
defaults corrupting every existing v1 file; and the door build's CSS rule reached the same
conclusion from a different direction — the authoritative check is on the artifact and needs no
static analysis.

**2. A gate must be able to prove it ran, not merely that it did not fail.**
A check that does not run is indistinguishable from one that passed. Prefer assertion counts that
move, and artifacts you can look at, over green. Three instances: a grep that matched prose
instead of code; a build that dropped a re-export list in silence so the symbol read `undefined`
at runtime; and a gate block keyed to a control id that no longer existed, which skipped silently
while the suite stayed green. If you change a harness, show the count moved.

**3. A test can pin a bug — when a defect is found, the test covering it is a suspect, not an
authority.**
Read the existing tests in that area first and ask which of them is asserting the defect. Correct
those, watch them fail, then fix the code. A test titled "the transport joins on the very next
beat" kept a defect alive under a 444-test green suite — a defect a listener heard in one bar.

## The Spec is law

Load `docs/design-language-and-engine-spec.md` before writing any chart code. Its §7 golden rules, in brief:

1. **Never hand-place notes.** Derive all musical content from pitch-class math and named
   voice-leading rules; assert correctness (ascending stacks, chord-tone membership, exact
   voice-movement counts) before drawing. Print derived data for review.
2. **Degree color code everywhere** (dots, noteheads, key text): R `#B82929` · 2/9 `#3C8B2F` ·
   3 `#2959A6` · 4/11 `#A9ABB4` · 5 `#212126` · 6/13 `#1CB8D1` · 7 `#D99A08`. Flats/sharps
   share the family color. Dark text on the light marks (4/11 silver, 6/13 cyan, 7 amber),
   white elsewhere. **Color = function vs. the key center, never absolute pitch; the number on a note is its role in the chord.** The
   perfect intervals are the achromatic family: 5 = black pillar, 4 = its silver inversion.
3. **Scale charts:** core notes = rounded squares; added notes = circles in dashed gray loops;
   neighboring added notes (incl. diagonal) share one rotated capsule; loops under dots.
4. **Layout:** landscape Letter; every music row = four bars justified full width; light gray
   bar numbers/lines; legend in footer; identical conventions on every page.
5. **Piano materials:** grand staff via verovio (dummy-measure justification trick, colored
   noteheads), keyboard strips aligned over their chords, LH/RH split bass/treble; reuse guitar
   top-set drop-2 pitches for spread voicings.
6. **Always render to PNG and inspect before delivering**; rebuild books from section scripts
   plus an assembly script with cover and grouped TOC.
7. **Voice-leading engines available:** cycling 4ths (hold R+3; 5→R, 7→3 fall), cycling 6ths
   (7 falls to new R), cycling 3rds (R rises to new 7), guide-tone swap, DP-optimized tune
   etudes (min voice movement + position continuity, one string set).

Start from the existing engines (`piano_engine.py`, the drop-2 computation, the DP optimizer); never reimplement them. Fix a
style at generator level, then re-render everything it touches.

## Repository map

```
docs/            THE LAW: the Spec, the charter, the file formats. Also sitebuilder.md, the site plan
engine/  hub/    the JavaScript engine, and the door modules the apps are built from (hub/tools/build.mjs)
generators/      the Python chart engines: the source of truth for the PDFs and generated studies
site/            atetudes.com itself: plain HTML, served exactly as it stands. No build step
  studies/<slug>/study.html · embed/ · tools/<slug>/    generated or pinned: LOCKED, never edited
_editor/         the At-Etudes Sitebuilder (double-click edit.command, port 8030). Never uploaded
tools/           the gates; tools/check.py runs them all
publications/    built PDFs and HTML (untracked, rebuildable)
notes/           untracked: scratch in working/, history in archive/
```

Old comments that cite `notes/specs/…`, `notes/Backlog/…` or `notes/canon/…` now mean `notes/archive/2026-vault/…`.
`SITELOG.md` is frozen history.

## The site

- **Studies are published byte-identical.** Fix the generator or the app and publish again; never edit the page. Each stays
  one self-contained file that works offline (charter §5). `site/embed/`, `site/tools/<slug>/` and every étude in a post are
  locked the same way. After publishing a new build, record it: `python3 tools/site_locks.py update <path>`.
- **Daniel edits words, links and pictures in the Sitebuilder**; threads edit `site/` directly. After changing a page run
  `python3 tools/feeds.py` (RSS and sitemap), then `python3 _editor/editor.py --check`.
- **`staging` runs every gate and never deploys.** Only `main` deploys. Go live in the Sitebuilder is Daniel's button.
- **Musical data reaches the site only as generator or engine payloads**, with their assertions. What a visitor types is
  data, not authored content; everything derived from it passes the same assertions (charter §7).
- **Degree colours mean musical function only.** The site's look is **After Hours** (Daniel, 2026-12-16): a black stage
  `#0B0B0E`, panels `#17171C`, white type, Helvetica, and the notes as the only colour. Notes reach a page only as
  engine-drawn art (`tools/site_art.mjs`, checked by `--check`) or as the colour code itself; never as decoration. Slog
  posts read on white. Study pages keep their own look: they never load the site's CSS.
- **Every app has a user guide** at `/guides/<app>/`, linked as "User guide" beside Open and Download (Daniel, 2026-12-21). Its
  words are a site page; its pictures, live figures ("Try it here") and complete example are recipes in `tools/guides/<app>.json`,
  done in the published app by `python3 tools/user_guides.py review <app>`, never drawn or typed by hand. **A change to an app
  updates its guide in the same branch:** `tools/user_guides.py --check` (check.py and CI) fails while the published app differs
  from the build its guide was reviewed against, or a recipe, a named control or the example no longer holds. Read the guide
  against the change, fix what changed, set its "Written for" line to the new version, then run review. A new app gets its
  guide before its tile. The example opens only after a second click, in its own page, where the app cannot touch the
  visitor's storage.
- **Published URLs are permanent**, listed in `tools/url_ledger.txt` and checked. A change needs Daniel's approval, a redirect and a changelog line.
- Hosted on GitHub Pages by `.github/workflows/pages.yaml`.

# The verification ritual — charts and site, the non-negotiable part

**Charts:** assertions pass, derived data printed for review, and the output rendered to PNG and
actually looked at. Assertions cannot catch layout bugs.

**Site — before any push to `main`:**

1. **Render and inspect.** Open every changed page in a real browser engine (Playwright +
   Chromium; screenshots at desktop width and ~390 px phone width) and look at them.
2. **Zero console errors** on load for every changed page.
3. **Exercise changed behavior.** A page that loads is not a page that works.
4. **Link integrity.** Run `python3 tools/check_site.py` (it reads `site/`, which is what gets published).
5. **After deploy**, spot-check the live URL.

If a browser engine is genuinely unavailable in your session, say so explicitly, run the static
checks, and ask Daniel to eyeball the pages — never silently skip inspection.

# Guardrails

**Always:** derive and assert before drawing; render and look before saying done; keep studies self-contained.

**Never**, without Daniel's explicit approval: amend the Spec or the charter; add a framework or service; delete, rename or
redirect published content. Never hand-place a note, hand-edit a generated page or PDF, or use degree colours as decoration.
Move superseded files to `notes/archive/`; do not delete them. The prior versions of this contract are in
`notes/archive/instructions/`.
