/* check-blocks.mjs — THE PLUGIN'S GATE: every note a block draws is the note Multetudes draws, it plays as it should, and it stays light.
 *
 *   npm install && npm run build && npm run check          (needs Playwright; add --shots DIR for pictures)
 *
 * The étude corpus and the harder cases below are set in the published Multetudes and in the built plugin (main.js, in a page
 * that stands in for Obsidian: obsidian-stub.js). Every chord is compared mark by mark: string, fret, color, number, shape.
 * It prints how much it compared, so a run that skipped its work shows. */
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { etudeBlockBody } from "../../../engine/etude-block.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const HERE = fileURLToPath(new URL("..", import.meta.url)), REPO = fileURLToPath(new URL("../../..", import.meta.url));
const SHOTS = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
const CORPUS = JSON.parse(readFileSync(join(REPO, "hub/tests/fixtures/etude-corpus.json"), "utf8"));
const BASE = CORPUS.find((e) => e.name === "an arpeggio").saved;
const MORE = {
  "chords outside the key": { source: "custom", custom: "| Dm7b5 G7 | Cm7 | Eb7 D7alt | Gm7 |" },
  "harmonic minor": { key: "C", scale: "harm" }, "melodic minor, sharps": { key: "F#", scale: "mel", cycle: "sixths" },
  "chromatic approaches": { address: "tones", figure: "(-1,+1)[3]" }, "a figure of three strings": { figure: "4,2,3" },
  "a scale whose center follows": { tones: null, centreSrc: "follows" }, "a scale read from its 5th": { tones: null, ref: 4 },
  "chords read from the 2nd": { ref: 1 }, "a pentatonic": { tones: null, gamut: [1, 2, 3, 5, 6] },
  "keys from a chart": { source: "custom", custom: "| Am7 D7 | Gmaj7 | Gm7 C7 | Fmaj7 |", chartModes: true,
    chartKeys: [["Am7", "G", "major"], ["D7", "G", "major"], ["Gmaj7", "G", "major"], ["Gm7", "F", "major"], ["C7", "F", "major"], ["Fmaj7", "F", "major"]] },
  "every occurrence": { take: "all" }, "an extension in a figure": { address: "tones", figure: "R-3-5-9" }, "all six strings": { strings: [6, 5, 4, 3, 2, 1] },
};
const block = (s) => etudeBlockBody(s, { app: "multetudes", v: 2 });
const STUDIES = [...CORPUS.map((e) => [e.name, block(e.saved)]), ...Object.entries(MORE).map(([k, x]) => [k, block({ ...BASE, ...x })])];

const PAGE = `<!doctype html><meta charset=utf-8><link rel=icon href=data:,><style>
body{margin:0;padding:24px;font:16px/1.5 Helvetica,Arial,sans-serif;background:var(--background-primary);color:var(--text-normal)}#note{max-width:700px;margin:0 auto}
.theme-light{--background-primary:#fff;--background-modifier-border:#ddd;--text-muted:#666;--text-faint:#aaa;--text-normal:#222;--link:#705dcf}
.theme-dark{--background-primary:#1e1e1e;--background-modifier-border:#3f3f3f;--text-muted:#aaa;--text-faint:#666;--text-normal:#dcdcdc;--link:#a68af9}
button{font:inherit;cursor:pointer;background:none;display:inline-flex;align-items:center}a{color:var(--link)}</style>
<link rel=stylesheet href=/plugin/styles.css><body class=theme-light><div id=note></div><script src=/plugin/test/obsidian-stub.js></script>`;
const TYPE = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
const server = createServer((q, r) => {
  const path = decodeURIComponent(new URL(q.url, "http://x").pathname);
  if (path === "/note") { r.setHeader("content-type", TYPE[".html"]); return r.end(PAGE); }
  const file = path.startsWith("/plugin/") ? join(HERE, path.slice(8)) : join(REPO, "site", path);
  if (!existsSync(file) || !statSync(file).isFile()) { r.statusCode = 404; return r.end(); }
  r.setHeader("content-type", TYPE[extname(file)] || "application/octet-stream"); r.end(readFileSync(file));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${server.address().port}`;

let checks = 0; const failed = [], errors = [], n = { chords: 0, marks: 0 };
const ok = (c, what) => { checks++; if (!c) failed.push(what); console.log(`${c ? "  ok    " : "  FAIL  "}${what}`); };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const tab = async (path, opts) => {
  const pg = await (await browser.newContext(opts)).newPage();
  pg.on("pageerror", (e) => errors.push(e.message)); pg.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await pg.goto(base + path); return pg;
};
const note = async (opts = { viewport: { width: 760, height: 900 } }) => {
  const pg = await tab("/note", opts);
  await pg.evaluate(async () => {
    const Real = window.AudioContext; window.made = []; window.AudioContext = class extends Real { constructor() { super(); window.made.push(this); } };
    const every = window.setInterval, clear = window.clearInterval; window.timers = new Set();
    window.setInterval = (...a) => { const t = every(...a); window.timers.add(t); return t; }; window.clearInterval = (t) => { window.timers.delete(t); clear(t); };
    const code = await (await fetch("/plugin/main.js")).text(), t = performance.now();
    window.plugin = openPlugin(code); window.startup = performance.now() - t;
    window.put = (text) => plugin.show(text, document.getElementById("note").createDiv());
  });
  return pg;
};

/* the app's own marks on the chord it shows, and the block's, both read off the page */
const appMarks = () => [...document.querySelectorAll("#fieldSvg .fd-sel, #fieldSvg .fd-ref:not(.fd-ref-unfretted)")].map((g) => {
  const m = g.querySelector("circle,polygon"), t = g.querySelector("text"), solid = m.getAttribute("fill") !== "none";
  return [g.dataset.selstr || g.dataset.refstr, g.dataset.selfret || g.dataset.reffret, m.getAttribute(solid ? "fill" : "stroke").toUpperCase(), t ? t.textContent.trim() : "", m.tagName,
    solid ? "solid" : g.classList.contains("fd-ref") ? "dashed" : "hollow"].join(" ");
}).sort();
const blockMarks = (i) => {
  block.show(i); const b = block, marks = b.model.bar(i).marks, els = [...b.neck.svg.querySelectorAll(".ae-mark")];
  if (els.length !== marks.length) throw new Error(`${els.length} marks drawn of ${marks.length}`);
  return els.map((e, k) => {
    const t = e.nextElementSibling, fill = e.getAttribute("fill"), at = b.neck.at.get(`${marks[k].string}/${marks[k].fret}`);
    if (e.tagName === "circle" && +e.getAttribute("cx") !== at.cx) throw new Error("a mark is not where its note is");
    return e.classList.contains("ae-passing") ? null : [marks[k].string, marks[k].fret, (fill || e.getAttribute("stroke")).toUpperCase(),
      t && t.classList.contains("ae-label") ? t.textContent.replace("♭", "b").replace("♯", "#") : "", e.tagName, fill ? "solid" : e.classList.contains("ae-under") ? "dashed" : "hollow"].join(" ");
  }).filter(Boolean).sort();
};

async function sameNotes(some) {
  const app = await tab("/studies/multetudes/study.html", { viewport: { width: 1280, height: 900 } }), nt = await note();
  for (const [name, text] of some) {
    await app.reload(); await app.waitForTimeout(250);   // a fresh bench each time: a block sets only what it says
    await app.evaluate((t) => { const dt = new DataTransfer(); dt.setData("text", t); document.getElementById("psPasteBlock").dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); }, "```etude\n" + text + "\n```");
    await app.waitForTimeout(80);
    const chips = await app.$$eval("[data-tlchip]", (a) => a.map((x) => x.dataset.tlchip));
    const got = await nt.evaluate((t) => { document.getElementById("note").replaceChildren(); window.block = put(t); return block.model.reason || block.model.chords.map((c) => c.symbol); }, text);
    if (JSON.stringify(got) !== JSON.stringify(chips)) { ok(false, `${name}: the app walks ${chips}, the block ${got}`); continue; }
    const off = [];
    for (let i = 0; i < chips.length; i++) {
      await app.evaluate((k) => document.querySelectorAll("[data-tlchip]")[k].click(), i); await app.waitForTimeout(15);
      const a = await app.evaluate(appMarks), c = await nt.evaluate(blockMarks, i); n.chords++; n.marks += a.length;
      if (JSON.stringify(a) !== JSON.stringify(c)) off.push(`${chips[i]}: app only [${a.filter((x) => !c.includes(x))}], block only [${c.filter((x) => !a.includes(x))}]`);
    }
    ok(!off.length, `${name}: ${chips.length} chords${off.length ? ` — ${off.length} differ — ${off.slice(0, 2).join(" | ")}` : ""}`);
  }
}

async function plays() {
  const pg = await note(), fast = block({ ...BASE, bpm: 300, source: "form", form: "ii-V-I" });
  ok(await pg.evaluate((t) => { window.a = put(t); window.b = put(t); return !made.length && !timers.size; }, fast), "two blocks shown: no sound engine and no timer yet");
  ok(await pg.evaluate(() => { const seen = new Set(), r = a.onChord.bind(a); a.onChord = (i) => { seen.add(i); window.seen = [...seen]; r(i); }; a.play.click(); return made.length === 1 && a.play.getAttribute("aria-label") === "Stop" && plugin.player.out.sounding() > 0; }), "Play sounds, and the button says Stop");
  await pg.waitForTimeout(3100);
  ok(await pg.evaluate(() => seen.length === 3 && plugin.playing === a), "it walks every chord and comes round again");
  ok(await pg.evaluate(() => { b.play.click(); return plugin.playing === b && a.play.getAttribute("aria-label") === "Play" && made.length === 1 && timers.size === 1; }), "starting another block stops the first; still one sound engine and one timer");
  ok(await pg.evaluate(() => { b.chips[2].click(); return b.i === 2 && plugin.player.i === 2; }), "a chord pressed while playing is where it plays from");
  ok(await pg.evaluate(() => { b.unload(); return plugin.playing === null && !timers.size; }), "closing the note stops the sound and the timer");
  await pg.waitForTimeout(3300);
  ok(await pg.evaluate(() => made[0].state === "suspended"), "three seconds later the sound engine sleeps");
  ok(await pg.evaluate(() => { a.play.click(); const on = plugin.playing === a; plugin.onunload(); return on && plugin.playing === null && !timers.size; }), "it wakes again, and turning the plugin off ends everything");
}

async function refusals() {
  const pg = await note(), say = (t) => pg.evaluate((x) => { const el = put(x).containerEl; return el.querySelector(".ae-said") ? el.querySelector(".ae-said").textContent : ""; }, t);
  ok(/is empty/.test(await say("")), "an empty block says what to do");
  ok(/triadetudes/.test(await say("app: triadetudes\nv: 1\nkey: C")), "another app's étude is named");
  ok(/newer Multetudes/.test(await say("app: multetudes\nv: 9\nkey: C")), "a newer version says so");
  ok(/^Left out: key/.test(await say("app: multetudes\nv: 2\nkey: H")), "a bad key is left out and named, and the rest shows");
  ok(/zzz/.test(await say("app: multetudes\nv: 2\nsource: custom\ncustom: Dm7 zzz")), "a chord it can't read is named");
  ok(await say("key: C") === "", "a one-line block typed by hand shows");
  ok((await pg.evaluate((t) => put(t).containerEl.textContent, block({ ...BASE, key: "Bb" }))).match(/B♭ major.*B♭maj7.*Am7♭5/), "flats are written as flats");
  const typed = await pg.evaluate((t) => { const b = put(t); return b.model.open; }, block({ ...BASE, source: "custom", custom: "Dm7 G7" }));
  ok(!typed.includes("#"), "typed changes never travel in the link");
  const link = await pg.evaluate((t) => put(t).model.open, block({ ...BASE, key: "Ab" })), app = await tab(link.replace("https://atetudes.com", ""), {});
  await app.waitForTimeout(400);
  ok((await app.$eval("[data-tlchip]", (c) => c.dataset.tlchip)) === "Abmaj7", "Open in Multetudes brings the étude there");
}

async function light() {
  const pg = await note(), many = STUDIES.map((s) => s[1]).slice(0, 24);
  const m = await pg.evaluate((list) => {
    const count = () => document.getElementById("note").querySelectorAll("*").length;
    const t0 = performance.now(); put(list[1]); const first = performance.now() - t0, nodes = count(), t1 = performance.now(); list.forEach((t) => put(t)); const rest = performance.now() - t1, t2 = performance.now(); list.forEach((t) => put(t));
    return { startup, first, nodes, each: rest / list.length, again: (performance.now() - t2) / list.length, timers: timers.size, made: made.length };
  }, many);
  console.log("  " + Object.entries(m).map(([k, v]) => `${k} ${+v.toFixed(2)}`).join(" · "));
  ok(statSync(join(HERE, "main.js")).size < 200 * 1024, "main.js is under 200 KB");
  ok(m.startup < 15, "opening the vault costs under 15 ms (5 on a quiet machine)");
  ok(m.nodes <= 150, `a typical block is ${m.nodes} elements (at most 150)`);
  ok(m.each < 15 && m.timers === 0 && m.made === 0, "another block costs under 15 ms, and nothing runs at rest");
}

async function pictures() {
  mkdirSync(SHOTS, { recursive: true });
  const pick = ["an arpeggio", "chromatic approaches", "chords outside the key"].map((k) => STUDIES.find((s) => s[0] === k)[1]);
  for (const [file, width, theme] of [["desktop-dark", 760, "theme-dark"], ["desktop-light", 760, "theme-light"], ["phone-dark", 390, "theme-dark"]]) {
    const pg = await note({ viewport: { width, height: 844 }, deviceScaleFactor: 2 });
    await pg.evaluate(([list, theme]) => { document.body.className = theme; list.forEach((t) => put(t)); }, [pick, theme]);
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${file}: nothing runs off the side`);
    await pg.screenshot({ path: join(SHOTS, `${file}.png`), fullPage: width > 400 });
  }
}

const third = Math.ceil(STUDIES.length / 3);
await Promise.all([0, 1, 2].map((k) => sameNotes(STUDIES.slice(k * third, (k + 1) * third))));
ok(n.chords >= 150 && n.marks >= 700, `${STUDIES.length} études, ${n.chords} chords, ${n.marks} marks compared with the app`);
await Promise.all([plays(), refusals()]);
await light();
if (SHOTS) await pictures();
ok(!errors.length, `no errors on any page${errors.length ? `: ${[...new Set(errors)].slice(0, 3).join(" | ")}` : ""}`);
await browser.close(); server.close();
console.log(failed.length ? `RED: ${failed.length} of ${checks} checks failed` : `GREEN: ${checks} checks`);
process.exit(failed.length ? 1 : 0);
