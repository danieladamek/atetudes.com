/* focus-guests.mjs — ÉTUDES FROM THE OTHER APPS, LIVE IN A JOURNAL (261217). Each is its own app, whole, in a frame: its
 * own boards, settings and clock, showing the cards the journal asks for (the other half is hub/focus-seam.mjs). So any
 * number can be live at once, two from one app included, and the journal never learns another app's insides.
 *
 * WHERE AN APP COMES FROM: this page's own source, for an étude of the app the journal lives in; the saved page's own
 * copy, when it carries one; the site's published study otherwise. A saved page carries each app it uses once. */
import { focusSeam } from "./focus-seam.mjs";

export const GUESTS = [
  { app: "multetudes", title: "Multetudes", hint: "any key, chord type and cycle" },
  { app: "modes-from-pentatonic-boxes", title: "Modes from Pentatonic Boxes", hint: "the five boxes, with their mode tones" },
  { app: "triadetudes", title: "Triadetudes", hint: "triads, close and inverted" },
  { app: "tetradetudes", title: "Tetradetudes", hint: "four-note chords" },
  { app: "tetrad-voice-leading", title: "Tetrad Voice Leading", hint: "seventh chords by the smallest moves" },
  { app: "metronome", title: "Metronome", hint: "a click with its own settings" },
  { app: "substitute-teacher", title: "Substitute Teacher", hint: "a chord chart, one chord at a time" },
  { app: "riffraft-too", title: "RiffRaft Too", hint: "a riff, its chords and their backing" },
];
/* A FROZEN STUDY IS NEVER EDITED (engine/tests/_family.mjs): tetrad-voice-leading keeps its published bytes and has no Focus
 * button. The journal brings the seam to it instead: this text joins the copy in the frame, after the page's own script. */
const ADAPT = { "tetrad-voice-leading": `focusSeam({ doc: document, app: HOST.app, v: HOST.version, title: "Tetrad Voice Leading",
  snapshot: () => ({ ...HOST.snapshot(), step: 0 }), apply: (d) => HOST.apply(d), stop: () => { if (state.playing) play(false); if (METRO.running) metroToggle(); },
  name: (d) => DATA.keys[d.key].replace("b", "♭").replace("#", "♯") + " " + DATA.scales[d.scale].name.toLowerCase() + " seventh chords",
  say: (d) => "Seventh chords " + { S: "climb the scale", 4: "move around a cycle of fourths", 5: "move around a cycle of fifths", 6: "move around a cycle of sixths", 3: "move around a cycle of thirds" }[DATA.engines[d.eng].key] +
    " in " + DATA.keys[d.key].replace("b", "♭").replace("#", "♯") + " " + DATA.scales[d.scale].name.toLowerCase() + ", on the " + DATA.sets[d.set].label + " strings. Each chord moves to the next by the smallest steps it can. The first chord has its " +
    { R: "root", 3: "3rd", 5: "5th", 7: "7th" }[DATA.bottoms[d.bot]] + " at the bottom.",
  cards: [{ id: "study", title: "Neck and keys", hint: "the chords on the guitar and the keyboard", chosen: true, find: () => document.getElementById("stageCard") },
    { id: "play", title: "Play and step", hint: "play, and one chord at a time", chosen: true, find: () => document.getElementById("playBtn").closest(".controls") },
    { id: "metronome", title: "Metronome", hint: "the click", find: () => document.querySelector(".card.metro") }],
  link: () => false, bury: ["header", "footer", "#notepadCard", ".board"] });` };
/** an app's page as a frame takes it: marked as a guest, with the seam brought along where the page has none */
export const guestPage = (app, html) => {
  const end = "</" + "script>", marked = html.replace(/<head>/i, () => `<head><script type="application/json" id="focusGuest">{}${end}`);
  if (!ADAPT[app]) return marked;
  const at = marked.lastIndexOf("</body>");
  return `${marked.slice(0, at)}<script>${String(focusSeam)}\n${ADAPT[app]}${end}${marked.slice(at)}`;
};
export const guestOf = (app) => GUESTS.find((g) => g.app === app) || null;

/** the apps' pages, fetched once each: own { app, html }, carried { app: html }, and the site */
export function appSources(win, own, carried) {
  const got = new Map(Object.entries({ ...carried, [own.app]: own.html }).map(([k, v]) => [k, Promise.resolve(v)]));
  return (app) => {
    if (!got.has(app)) {
      const p = guestOf(app) && /^http/.test(win.location.protocol)
        ? win.fetch(`../${app}/study.html`).then((r) => { if (!r.ok) throw new Error(`the site answered ${r.status}`); return r.text(); })
        : Promise.reject(new Error("this page does not carry it, and is not on the site"));
      got.set(app, p); p.catch(() => got.delete(app));   // a failure is asked again, never remembered
    }
    return got.get(app);
  };
}

/** put one in `seat` → { show(), stop(), theme(), remove() }. `want()` is what it should be now: { data, cards, all, light } */
export function mountGuest(win, seat, { app, source, want, on }) {
  const d = win.document, frame = d.createElement("iframe");
  frame.title = (guestOf(app) || { title: app }).title; frame.className = "fj-guest"; frame.setAttribute("scrolling", "no");
  const tell = (m) => { if (frame.contentWindow) frame.contentWindow.postMessage({ focusHost: 1, ...m }, "*"); };
  const hear = (e) => {
    const m = e.data;
    if (e.source !== frame.contentWindow || !m || !m.focusGuest) return;
    if (m.say === "hello") tell({ say: "set", ...want() });   // also after a move on the page, which loads a frame again
    else if (m.say === "size") { if (m.height > 0) frame.style.height = `${m.height}px`; }
    else on[m.say](m);
  };
  win.addEventListener("message", hear);
  let gone = false, seen = null;
  const load = () => source(app).then((html) => { if (!gone) frame.srcdoc = guestPage(app, html); },
    (e) => { if (!gone) on.failed(e); });
  seat.append(frame);
  seen = new win.IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { seen.disconnect(); load(); } }, { rootMargin: "600px" });   // an app far down the page waits its turn
  seen.observe(frame);
  return { frame, show: () => { const { cards, all } = want(); tell({ say: "show", cards, all }); }, stop: () => tell({ say: "stop" }), theme: (light) => tell({ say: "theme", light }),
    remove: () => { gone = true; seen.disconnect(); win.removeEventListener("message", hear); frame.remove(); } };
}
