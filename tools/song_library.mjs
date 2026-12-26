#!/usr/bin/env node
/* song_library.mjs — THE SONG LIBRARY: chord charts to download, and the gate on every one (charter §6, amended 2026-12-20).
 *
 *   node tools/song_library.mjs            copy library/songs/*.atchart.md to site/songs/ and write the song list on /songs/
 *   node tools/song_library.mjs --check    the library gate: fail, by name, on anything §6 refuses or anything out of date
 *   node tools/song_library.mjs seed       write the first songs from the song-form catalog (engine/song-forms.mjs), once
 *   node tools/song_library.mjs add FILE --slug S --kind K --title T --contributor NAME [--credit NAME] [--key K]
 *        [--form F] [--year Y --source S --composer C] [--approved YYYY-MM-DD]
 *                                          take in an offered song: only its chords are kept (no app entry, melody,
 *                                          substitutions, log or prose), retitled by the title rule, and recorded with the
 *                                          contributor's statement. Without --approved the gate stays red: a song is published
 *                                          only once Daniel's approval date is written (run add again with it, or edit index.json)
 *
 * THE SOURCE is library/songs/: one .atchart.md file a song, and index.json, the record of each (where its title comes from,
 * who offered it, their statement, the day Daniel approved it). site/songs/ holds byte-identical copies of the files and the
 * page; only the part of the page between the SONG LIBRARY marks is written here, so its words stay Daniel's to edit.
 *
 * WHAT §6 ASKS OF A SONG, each asserted below:
 *   chords only        the frontmatter keys this list allows, a `# title` heading and one chart block: no melody line, no
 *                      substitutions, no practice log, no prose, no app entry
 *   the engine reads it every chord parses (engine/chord.mjs through engine/atchart.mjs), and the file round-trips byte
 *                      for byte (format §4); the sections named in the frontmatter are the chart's, in order
 *   the title rule     a real title only for a song in the US public domain (published by PD_CUTOFF, engine/song-forms.mjs),
 *                      with its year and source; a traditional song says so; a form is named by what it is; any later song
 *                      comes in under an invented name, and its original title appears nowhere
 *   the record         a contributor, the contributor's statement (the fixed wording, for an offered song), and Daniel's approval
 *   the published copy each file on the site is its source, byte for byte, and the page lists exactly the library
 *
 * Musical data reaches the site only as the engine reads it: the song list shows the chord symbols as parsed, never typed.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseAtchart, serializeAtchart } from "../engine/atchart.mjs";
import { SONGS, songChart, PD_CUTOFF } from "../engine/song-forms.mjs";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const LIB = path.join(REPO, "library", "songs"), INDEX = path.join(LIB, "index.json");
const SITE = path.join(REPO, "site", "songs"), PAGE = path.join(SITE, "index.html"), OFFER = path.join(SITE, "offer", "index.html");
const rel = (f) => path.relative(REPO, f);

/** the contributor's statement, word for word as the Offer a song page gives it (plan, 2026-12-20) */
export const STATEMENT = "This chart is chords only, with no melody, lyrics or arrangement. It is my own work or in the public domain, and At-Etudes may publish it.";
const KEYS = ["atchart", "title", "composer", "key", "meter", "tempo", "form", "sections"];
const KINDS = ["form", "public-domain", "traditional", "invented"];
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/* ---------------- seed: the first songs, derived from the song-form catalog (Daniel, 2026-12-20: "Yes to all") */
const SEED = [   // [slug, catalog entry, a form's title, the form]
  ["twelve-bar-blues", "blues-12", "Twelve-bar blues", "Twelve-bar blues"], ["jazz-blues", "blues-jazz", "Jazz blues", "Twelve-bar blues"],
  ["minor-blues", "blues-minor", "Minor blues", "Twelve-bar blues"], ["bebop-blues", "blues-bebop", "Bebop blues", "Twelve-bar blues"],
  ["twelve-bar-rock-and-roll", "rock-12", "Twelve-bar rock and roll", "Twelve-bar blues"],
  ["rhythm-changes", "rhythm-changes", "Rhythm changes", "32-bar AABA"], ["i-got-rhythm", "i-got-rhythm", null, "32-bar AABA"],
  ["when-the-saints", "saints", null, "Sixteen-bar song"], ["amazing-grace", "amazing-grace", null, "Sixteen-bar song"],
  ["house-of-the-rising-sun", "rising-sun", null, "Eight-bar song"],
];
function seed() {
  const index = fs.existsSync(INDEX) ? JSON.parse(fs.readFileSync(INDEX, "utf8")) : { songs: [] };
  fs.mkdirSync(LIB, { recursive: true });
  const wrote = [];
  for (const [slug, id, title0, form] of SEED) {
    if (index.songs.some((s) => s.slug === slug)) continue;
    const song = SONGS.find((s) => s.id === id);
    if (!song) throw new Error(`seed: the catalog has no ${id}`);
    const list = songChart(id), bars = [];
    for (const x of list) (x.join ? bars[bars.length - 1] : (bars[bars.length] = [])).push(x.symbol);
    const order = song.order || Object.keys(song.sections), names = order.map((n, i) => (order.length > 1 ? `${n[0]}${order.slice(0, i + 1).filter((m) => m[0] === n[0]).length}` : n));
    if (order.length > 1 && order.filter((n) => n[0] === "B").length === 1) names[order.indexOf("B")] = "B";
    let k = 0, chart = "";
    order.forEach((n, i) => {
      const len = song.sections[n].split("|").length, mine = bars.slice(k, k + len); k += len;
      for (let r = 0; r < mine.length; r += 4) chart += `${r === 0 && order.length > 1 ? `@${names[i]} ` : ""}| ${mine.slice(r, r + 4).map((b) => b.join(" ")).join(" | ")} |\n`;
    });
    if (k !== bars.length) throw new Error(`seed: ${id} has ${bars.length} bars, its sections ${k}`);
    const kind = song.year ? "public-domain" : song.traditional ? "traditional" : "form", title = kind === "form" ? title0 : song.name;
    const composer = kind === "traditional" ? "\ncomposer: Traditional" : kind === "public-domain" ? `\ncomposer: ${song.source.split(",")[0]}` : "";
    const minor = song.scale !== "major";
    const text = `---\natchart: 1\ntitle: ${title}${composer}\nkey: ${song.tonic}${minor ? "m" : ""}\nmeter: 4/4\nform: ${form}` +
      (order.length > 1 ? `\nsections: [${names.join(", ")}]` : "") + `\n---\n\n# ${title}\n\n\`\`\`chart\n${chart}\`\`\`\n`;
    const out = serializeAtchart(parseAtchart(text));
    fs.writeFileSync(path.join(LIB, slug + ".atchart.md"), out);
    index.songs.push({ slug, kind, ...(kind === "public-domain" ? { year: song.year, source: song.source } : {}),
      contributor: "At-Etudes", credit: null, statement: `seed: engine/song-forms.mjs entry ${id}`, approved: "2026-12-20" });
    wrote.push(slug);
  }
  fs.writeFileSync(INDEX, JSON.stringify(index, null, 2) + "\n");
  console.log(`song library seed: wrote ${wrote.join(", ") || "nothing; every seed song is in"}`);
}

/* ---------------- add: an offered song, taken in (Offer a song, release 2) */
function add(argv) {
  const file = argv[0], opt = {};
  for (let i = 1; i < argv.length; i += 2) {
    if (!/^--[a-z]+$/.test(argv[i]) || argv[i + 1] === undefined) throw new Error(`add: "${argv[i]}" needs a value (--name value)`);
    opt[argv[i].slice(2)] = argv[i + 1];
  }
  for (const k of ["slug", "kind", "title", "contributor"]) if (!opt[k]) throw new Error(`add: --${k} is required`);
  if (!SLUG.test(opt.slug)) throw new Error(`add: --slug "${opt.slug}" is not a lowercase slug`);
  if (!KINDS.includes(opt.kind)) throw new Error(`add: --kind is one of ${KINDS.join(", ")}`);
  const doc = parseAtchart(fs.readFileSync(file, "utf8"));
  const key = opt.key || doc.meta.key;
  if (!/^[A-G](?:b|#)?m?$/.test(String(key))) throw new Error(`add: the file's key "${key}" is not a key name: give --key`);
  // only the chords: each section's bars, as the engine read them; melody, app entries, substitutions, log and prose are left behind
  const bars = doc.sections.flatMap((x) => x.bars);
  for (const [i, b] of bars.entries()) for (const c of b.chords) if (!c.parsed) throw new Error(`add: bar ${i + 1}: "${c.symbol}" is not a chord the engine reads`);
  const named = doc.sections.length > 1;
  const chart = doc.sections.map((x) => { const rows = [];
    for (let r = 0; r < x.bars.length; r += 4) rows.push(`${r === 0 && named ? `@${x.name} ` : ""}${x.bars.slice(r, r + 4).map((b) => `${b.repeatStart ? "|:" : "|"} ${b.chords.map((c) => c.parsed.symbol).join(" ")}${b.repeatEnd ? " :|" : ""}`).join(" ")}${x.bars.length && !x.bars[Math.min(r + 3, x.bars.length - 1)].repeatEnd ? " |" : ""}`);
    return rows.join("\n"); }).join("\n");
  const composer = opt.kind === "traditional" ? "Traditional" : opt.kind === "public-domain" ? opt.composer : null;
  if (opt.kind === "public-domain" && (!opt.year || !opt.source || !opt.composer)) throw new Error("add: a public-domain song needs --year, --source and --composer");
  const text = serializeAtchart(parseAtchart(`---\natchart: 1\ntitle: ${opt.title}${composer ? `\ncomposer: ${composer}` : ""}\nkey: ${key}\nmeter: ${doc.meta.meter || "4/4"}` +
    (opt.form ? `\nform: ${opt.form}` : "") + (named ? `\nsections: [${doc.sections.map((x) => x.name).join(", ")}]` : "") + `\n---\n\n# ${opt.title}\n\n\`\`\`chart\n${chart}\n\`\`\`\n`));
  const index = JSON.parse(fs.readFileSync(INDEX, "utf8"));
  const rec = { slug: opt.slug, kind: opt.kind, ...(opt.kind === "public-domain" ? { year: Number(opt.year), source: opt.source } : {}), ...(opt.kind === "invented" ? { invented: true } : {}),
    contributor: opt.contributor, credit: opt.credit && opt.credit !== "none" ? opt.credit : null, statement: STATEMENT, approved: opt.approved || null };
  const at = index.songs.findIndex((x) => x.slug === opt.slug);
  if (at >= 0) index.songs[at] = rec; else index.songs.push(rec);
  fs.writeFileSync(path.join(LIB, opt.slug + ".atchart.md"), text);
  fs.writeFileSync(INDEX, JSON.stringify(index, null, 2) + "\n");
  console.log(`song library add: wrote library/songs/${opt.slug}.atchart.md (${bars.length} bars, ${bars.reduce((t, b) => t + b.chords.length, 0)} chords) and its record` +
    (rec.approved ? `, approved ${rec.approved}` : "; not approved yet, so the gate stays red until Daniel's approval date is written") + "\n\n" + text);
  console.log(`Add "file /songs/${opt.slug}.atchart.md" to tools/url_ledger.txt when it is approved, then run node tools/song_library.mjs.`);
}

/* ---------------- read and assert every song */
let asserted = 0;
const LEDGER = fs.readFileSync(path.join(REPO, "tools", "url_ledger.txt"), "utf8").split("\n").map((l) => l.trim());
function read() {
  const problems = [], songs = [];
  const bad = (m) => problems.push(m), ok = (c, m) => { asserted++; if (!c) bad(m); return c; };
  const index = JSON.parse(fs.readFileSync(INDEX, "utf8"));
  ok(Array.isArray(index.songs) && index.songs.length > 0, "library/songs/index.json lists no song");
  const files = fs.readdirSync(LIB).filter((f) => f.endsWith(".atchart.md")).map((f) => f.slice(0, -".atchart.md".length));
  for (const f of files) ok(index.songs.some((s) => s.slug === f), `library/songs/${f}.atchart.md is not in index.json: every song needs its record`);
  const seen = new Set();
  for (const s of index.songs) {
    const tag = `library/songs/${s.slug}.atchart.md`;
    if (!ok(typeof s.slug === "string" && SLUG.test(s.slug), `index.json: "${s.slug}" is not a lowercase slug`)) continue;
    ok(!seen.has(s.slug), `index.json lists ${s.slug} twice`); seen.add(s.slug);
    const file = path.join(LIB, s.slug + ".atchart.md");
    if (!ok(fs.existsSync(file), `${tag} is in index.json but not on disk`)) continue;
    const text = fs.readFileSync(file, "utf8");
    let doc;
    try { doc = parseAtchart(text); } catch (e) { bad(`${tag} is not an .atchart.md chart: ${e.message}`); continue; }
    ok(serializeAtchart(doc) === text, `${tag} does not round-trip byte for byte through engine/atchart.mjs (format §4)`);
    // chords only
    for (const seg of doc._fm) {
      if (seg.kind === "apps") bad(`${tag} carries an app entry (apps:): a library song is chords only`);
      else if (seg.kind === "key") ok(KEYS.includes(seg.key), `${tag}: the frontmatter key "${seg.key}" is not one a library song may carry (${KEYS.join(", ")})`);
      else ok(!seg.raw.trim(), `${tag}: the frontmatter holds a line that is not a key: "${seg.raw.trim()}"`);
    }
    ok(typeof doc.meta.title === "string" && doc.meta.title.trim(), `${tag} has no title`);
    const prose = doc.body.filter((l) => l !== "\x00CHART\x00" && l.trim());
    ok(prose.length === 1 && prose[0] === `# ${doc.meta.title}`, `${tag}: outside the chart block a song holds only "# ${doc.meta.title}" — found ${JSON.stringify(prose)}`);
    ok(!doc.substitutions.length, `${tag} carries substitutions: a library song is the chords as played`);
    ok(!doc.practiceLog.length, `${tag} carries a practice log`);
    ok(doc.sections.every((x) => !x.melody.length), `${tag} carries a melody line: a library song is chords only (charter §6)`);
    const bars = doc.sections.flatMap((x) => x.bars);
    ok(bars.length > 0, `${tag} has no bar`);
    for (const [i, b] of bars.entries()) {
      ok(b.chords.length >= 1 && b.chords.length <= 4, `${tag}: bar ${i + 1} holds ${b.chords.length} chords (one to four)`);
      for (const c of b.chords) ok(c.parsed, `${tag}: bar ${i + 1}: "${c.symbol}" is not a chord the engine reads`);
    }
    if (doc.meta.sections !== undefined) ok(Array.isArray(doc.meta.sections) && doc.meta.sections.join() === doc.sections.map((x) => x.name).join(),
      `${tag}: the frontmatter's sections [${doc.meta.sections}] are not the chart's (${doc.sections.map((x) => x.name).join(", ")})`);
    ok(/^[A-G](?:b|#)?m?$/.test(String(doc.meta.key)), `${tag}: key "${doc.meta.key}" is not a key name (C, Bb, F#m)`);
    // the title rule
    ok(KINDS.includes(s.kind), `${tag}: the record's kind "${s.kind}" is not one of ${KINDS.join(", ")}`);
    if (s.kind === "public-domain") {
      ok(Number.isInteger(s.year) && s.year <= PD_CUTOFF, `${tag}: "${doc.meta.title}" carries a real title, so it must be in the US public domain: published by ${PD_CUTOFF}, not ${s.year}. A later song needs an invented name`);
      ok(typeof s.source === "string" && s.source.length > 10, `${tag}: a public-domain song names its source (who, where, the year)`);
      ok(typeof doc.meta.composer === "string", `${tag}: a public-domain song names its composer`);
    } else {
      ok(s.year === undefined && s.source === undefined, `${tag}: only a public-domain song carries a year and a source (a later song's original title appears nowhere)`);
      if (s.kind === "traditional") ok(doc.meta.composer === "Traditional", `${tag}: a traditional song says "composer: Traditional"`);
      else ok(doc.meta.composer === undefined, `${tag}: a ${s.kind === "form" ? "form" : "song under an invented name"} names no composer`);
      if (s.kind === "invented") ok(s.invented === true, `${tag}: an invented name is marked "invented": true`);
      const real = SONGS.filter((x) => x.year || x.traditional).map((x) => x.name.toLowerCase());
      if (s.kind !== "traditional") ok(!real.includes(doc.meta.title.toLowerCase()), `${tag}: "${doc.meta.title}" is a real song's title, so its kind is public-domain or traditional`);
    }
    // the record
    ok(typeof s.contributor === "string" && s.contributor.trim(), `${tag}: the record names no contributor`);
    ok(s.credit === null || (typeof s.credit === "string" && s.credit.trim()), `${tag}: credit is a name or null`);
    ok(s.contributor === "At-Etudes" ? /^seed: engine\/song-forms\.mjs entry /.test(s.statement) : s.statement === STATEMENT,
      `${tag}: an offered song carries the contributor's statement word for word`);
    ok(typeof s.approved === "string" && DAY.test(s.approved), `${tag}: Daniel's approval date (YYYY-MM-DD) is missing`);
    ok(LEDGER.includes(`file /songs/${s.slug}.atchart.md`), `${tag}: tools/url_ledger.txt has no "file /songs/${s.slug}.atchart.md": a published song keeps its address for good`);
    songs.push({ ...s, doc, text, bars });
  }
  return { songs, problems };
}

/* ---------------- the song list on /songs/ */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const glyph = (p) => p.symbol.replace(/^([A-G])b/, "$1♭").replace(/^([A-G])#/, "$1♯").replace(/(?<=.)\/([A-G])b/, "/$1♭").replace(/(?<=.)\/([A-G])#/, "/$1♯")
  .replace(/m7b5$/, "ø7").replace(/dim7$/, "°7").replace(/dim$/, "°");
const keyName = (k) => { const m = String(k).match(/^([A-G])(b|#)?(m?)$/); return `${m[1]}${m[2] === "b" ? "♭" : m[2] === "#" ? "♯" : ""} ${m[3] ? "minor" : "major"}`; };
const kindLine = (s) => s.kind === "public-domain" ? `In the public domain: ${esc(s.source)}` : s.kind === "traditional" ? "A traditional song"
  : s.kind === "invented" ? "The changes of a song, under a name of our own" : "A form, named by what it is";
function card(s) {
  const d = s.doc, n = s.bars.length, rows = [];
  for (let r = 0; r < n; r += 4) rows.push(s.bars.slice(r, r + 4));
  let bar = 0;
  const head = d.sections.length > 1 ? new Map(d.sections.map((x, i) => [d.sections.slice(0, i).reduce((t, y) => t + y.bars.length, 0), x.name])) : new Map();
  const chart = rows.map((row) => `              <div class="song-row">${row.map((b) => { const lab = head.get(bar); bar++;
    return `<span class="song-bar">${lab ? `<i>${esc(lab)}</i>` : ""}${b.chords.map((c) => `<b>${esc(glyph(c.parsed))}</b>`).join(" ")}</span>`; }).join("")}</div>\n`).join("");
  const words = [d.meta.title, d.meta.form, keyName(d.meta.key), d.meta.composer, ...s.bars.flatMap((b) => b.chords.map((c) => c.parsed.symbol))].filter(Boolean).join(" ").toLowerCase();
  return `          <article class="tile wide song" id="${s.slug}" data-song="${esc(words)}">
            <div class="tile-body">
              <h2>${esc(d.meta.title)}</h2>
              <p class="sub">${esc(d.meta.form || "")}${d.meta.form ? " · " : ""}${esc(keyName(d.meta.key))} · ${esc(d.meta.meter)} · ${n} bars</p>
              <p class="about">${kindLine(s)}${s.credit ? ` · Offered by ${esc(s.credit)}` : ""}</p>
              <div class="song-chart" aria-label="The chords, four bars to a row">
${chart}              </div>
              <div class="actions"><a href="/songs/${s.slug}.atchart.md" download="${s.slug}.atchart.md">Download</a> <a href="/studies/substitute-teacher/">Open The Substitute Teacher</a></div>
            </div>
          </article>
`;
}
const MARK = /(<!-- SONG LIBRARY[^>]*-->\n)[\s\S]*?( *<!-- \/SONG LIBRARY -->)/;
function want(songs) {
  const out = {};
  for (const s of songs) out[path.join(SITE, s.slug + ".atchart.md")] = s.text;
  const page = fs.readFileSync(PAGE, "utf8");
  if (!MARK.test(page)) throw new Error("site/songs/index.html has lost its <!-- SONG LIBRARY --> marks");
  const list = [...songs].sort((a, b) => a.doc.meta.title.localeCompare(b.doc.meta.title) || a.slug.localeCompare(b.slug)).map(card).join("");
  out[PAGE] = page.replace(MARK, (_, a, b) => a + list + b);
  // the Offer a song page: the public-domain year rolls every January 1, so the build writes it; the statement is the gate's own words
  const offer = fs.readFileSync(OFFER, "utf8"), YEAR = /(<!-- PD YEAR -->)\d{4}(<!-- \/PD YEAR -->)/g;
  if (!(offer.match(YEAR) || []).length) throw new Error("site/songs/offer/index.html has lost its <!-- PD YEAR --> marks");
  if (!offer.includes(`<blockquote class="statement" data-statement>${STATEMENT}</blockquote>`)) throw new Error("site/songs/offer/index.html does not give the contributor's statement word for word (STATEMENT in tools/song_library.mjs)");
  if (!offer.includes(encodeURIComponent(STATEMENT))) throw new Error("site/songs/offer/index.html: the email link does not carry the statement word for word");
  out[OFFER] = offer.replace(YEAR, (_, a, b) => a + PD_CUTOFF + b);
  return out;
}

/* ---------------- run */
if (process.argv[2] === "seed") { seed(); process.exit(0); }
if (process.argv[2] === "add") { add(process.argv.slice(3)); process.exit(0); }
const { songs, problems } = read();
let files = {};
if (!problems.length) try { files = want(songs); } catch (e) { problems.push(e.message); }
const stale = Object.keys(files).filter((f) => !fs.existsSync(f) || fs.readFileSync(f, "utf8") !== files[f]);
const listed = new Set(JSON.parse(fs.readFileSync(INDEX, "utf8")).songs.map((s) => `${s.slug}.atchart.md`));
const extra = fs.existsSync(SITE) ? fs.readdirSync(SITE).filter((f) => f !== "index.html" && f !== "offer" && !listed.has(f)) : [];
if (process.argv.includes("--check")) {
  for (const p of problems) console.log(`PROBLEM: ${p}`);
  for (const f of stale) console.log(`PROBLEM: ${rel(f)} is not what the library says — run node tools/song_library.mjs`);
  for (const f of extra) console.log(`PROBLEM: site/songs/${f} is in no library record — songs reach the site only from library/songs/`);
  const n = problems.length + stale.length + extra.length;
  console.log(`song library: ${songs.length} song(s), ${asserted} assertions, ${Object.keys(files).length} published file(s) compared, ${n} problem(s)`);
  process.exit(n ? 1 : 0);
}
if (problems.length) { for (const p of problems) console.log(`PROBLEM: ${p}`); console.log("song library: nothing written"); process.exit(1); }
for (const f of stale) fs.writeFileSync(f, files[f]);
console.log(`song library: ${songs.length} song(s), ${asserted} assertions; wrote ${stale.map(rel).join(", ") || "nothing; all current"}`);
if (extra.length) console.log(`  not in the library, left for you to move to notes/archive/: ${extra.map((f) => "site/songs/" + f).join(", ")}`);
