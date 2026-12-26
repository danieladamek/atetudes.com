/* riff-takes.mjs — NOTES ON THIS RIFF, BESIDE ITS TAKES (RiffRaft Too, the Recorder mockup made exact, Daniel 261226:
 * "this works pretty well but doesn't look exactly like the proto images").
 *
 * The family notepad does the work — it files a note with the whole page's settings (the riff among them) in a log kept in
 * this browser, and brings any entry back. This module only SEATS it the way the mockup draws it, on this door alone:
 *   - the pad becomes "Notes on this riff", with Save take and the Focus journal button at its top right, and the
 *     notepad's other buttons (clear, export, copy, import, the palette) in a quiet row under it;
 *   - the log becomes "Takes": each entry a row with a small picture of its roll, "Take N · when", and what it holds
 *     ("2 bars in B♭ at 96 · 9 notes"), its Open (the notepad's own Restore) at the right; Export and Delete stay, small.
 * Nothing here stores, restores or files anything: every button is the notepad's own, so its guarantees (a dirty pad is
 * never overwritten, an entry carries every card's settings) hold as they are. The picture is drawn from the entry's
 * riff, read by the engine; a note's color is its degree in that riff's key, as on the roll, and ink without one.
 */
import { readRiff } from "../../engine/riff.mjs";
import { notesOf } from "../notes-record.mjs";
import { notesOf as notesIn, fracValue } from "../../engine/midi-loop.mjs";
import { startFrac } from "../../engine/riff-edit.mjs";
import { FAM_COLOR } from "../../engine/degree-palette.mjs";
import { keyFamilyOf, keyLabel } from "../riff-colors.mjs";

const SVG = "http://www.w3.org/2000/svg";

/** a take's picture: its pitched notes as bars in a 120×44 box, time across, pitch up (drums left out: they have no pitch) */
export function takeThumb(doc, riff) {
  const s = doc.createElementNS(SVG, "svg");
  s.setAttribute("viewBox", "0 0 120 44"); s.setAttribute("aria-hidden", "true");
  const bg = doc.createElementNS(SVG, "rect");
  bg.setAttribute("width", "120"); bg.setAttribute("height", "44"); bg.setAttribute("rx", "4"); bg.setAttribute("style", "fill:var(--field,#fff)");
  s.appendChild(bg);
  const bar = riff.sig.n / riff.sig.d, loop = riff.bars * bar;
  for (let b = 1; b < riff.bars; b++) {
    const l = doc.createElementNS(SVG, "line");
    const X = (b * bar / loop) * 120;
    l.setAttribute("x1", X); l.setAttribute("x2", X); l.setAttribute("y1", 0); l.setAttribute("y2", 44); l.setAttribute("style", "stroke:var(--line);stroke-width:1");
    s.appendChild(l);
  }
  const pitched = riff.tracks.filter((t) => t.inst !== "drums").flatMap((t) => notesIn(t));
  if (!pitched.length) return s;
  const lo = Math.min(...pitched.map((n) => n.midi)) - 1, hi = Math.max(...pitched.map((n) => n.midi)) + 1;
  const fam = keyFamilyOf(riff), rowH = Math.min(4, 40 / (hi - lo + 1));
  for (const n of pitched) {
    const st = fracValue(startFrac(n, riff.sig)), f = fam ? fam(n) : null;
    const r = doc.createElementNS(SVG, "rect");
    r.setAttribute("x", (st / loop) * 120); r.setAttribute("width", Math.max(1.5, (fracValue(n.dur) / loop) * 120 - 0.6));
    r.setAttribute("y", 2 + (hi - n.midi) * ((40 - rowH) / Math.max(1, hi - lo))); r.setAttribute("height", rowH);
    r.setAttribute("style", `fill:${f ? FAM_COLOR[f] : "var(--ink)"}`);
    s.appendChild(r);
  }
  return s;
}

/** what a take holds, in the mockup's words: "2 bars in B♭ at 96 · 9 notes" */
export function takeSays(riff) {
  const n = riff.tracks.reduce((a, t) => a + notesIn(t).length, 0);
  return `${riff.bars} bar${riff.bars === 1 ? "" : "s"}${riff.key ? ` in ${keyLabel(riff.key)}` : ""} at ${riff.tempo} · ${n} note${n === 1 ? "" : "s"}`;
}

export const riffTakes = {
  id: "riff-takes",
  layer: "surface",
  requires: { surface: "riffraft", notepad: true },
  mount_point: "hidden",
  order: 96,
  controls: [],
  markup: ``,
  /* no rules: the notepad's markup is the notepad's to style (the build's style ownership), so this door's seating is
   * written on the elements themselves when it mounts, and on each take as the list is drawn */
  styles: ``,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId, win = d.defaultView;
    const noteCol = byId("noteCol"), logCol = byId("logCol"), list = byId("histList");
    if (!noteCol || !logCol || !list || !win) return;
    const css = (el, text) => { if (el) el.style.cssText += ";" + text; return el; };
    const CARD = "background:var(--card);border:1px solid var(--edge);border-radius:10px;padding:16px 20px";
    const HEAD = "font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--gray);font-weight:bold";
    const BTN = "font:inherit;font-size:14px;font-weight:bold;padding:7px 14px;border:1px solid var(--line);border-radius:9px;background:var(--field,#fff);color:var(--ink);cursor:pointer";

    /* the board steps back: its two columns are the two cards */
    const board = noteCol.closest(".board");
    css(board, "background:none;border:0;padding:0;box-shadow:none");
    const bh = board && board.querySelector(":scope > .bh");
    css(bh, "position:absolute;top:6px;right:6px;width:68px;height:26px;overflow:hidden;opacity:0;pointer-events:none;margin:0;padding:0");   // not drawn: it holds the corner where the board's ⓘ and fold sit, kept clear by the headers below
    css(noteCol.parentElement, "gap:14px;align-items:stretch");
    css(byId("dragBar"), "display:none");
    css(noteCol, `${CARD};order:1;flex:1.45 1 0;min-width:0`);
    css(logCol, `${CARD};order:2;flex:1 1 0;width:auto;min-width:0`);
    css(byId("journalIn"), "min-height:150px;font-size:15px;line-height:1.55;padding:12px 16px;border-radius:9px");
    const row = byId("journalControls");
    css(row, "margin-top:8px;opacity:.85");
    if (row) for (const b of row.querySelectorAll("button")) css(b, "font-size:12px;padding:3px 9px");

    /* the pad's header: its title, then Save take and (once the focus seam has placed it) the Focus journal button */
    const nh = css(d.createElement("div"), "display:flex;align-items:center;gap:10px;margin-bottom:12px;min-height:38px");
    nh.innerHTML = `<b style="${HEAD};flex:1">Notes on this riff</b>`;
    noteCol.insertBefore(nh, noteCol.firstChild);
    const seat = () => {
      const save = byId("saveEntry");
      if (save && save.parentElement !== nh) { nh.appendChild(save); save.textContent = "Save take"; save.title = "file this note with the riff as it is now, in Takes"; css(save, BTN); }
      const focus = byId("focusBtn");
      if (focus && focus.parentElement !== nh) { nh.appendChild(focus); css(focus, BTN); }
    };
    seat();
    win.setTimeout(seat, 0);   // the focus seam places its button a moment after the cards mount

    /* the log's header */
    const th = css(d.createElement("div"), "display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:0 60px 10px 0;border-bottom:1px solid var(--line)");
    th.innerHTML = `<b style="${HEAD}">Takes</b><span style="${HEAD};font-weight:normal;font-size:11.5px">kept in this browser · Save keeps the file</span>`;
    logCol.insertBefore(th, logCol.firstChild);
    /* the board's ⓘ and fold sit at its top right: over the Takes header when the two cards stand side by side, over the
     * pad's header when a phone stacks them (the notepad's own 719px line) — that header leaves them room */
    const narrow = win.matchMedia ? win.matchMedia("(max-width:719px)") : null;
    const room = () => { const n = !!(narrow && narrow.matches); nh.style.paddingRight = n ? "58px" : ""; th.style.paddingRight = n ? "0" : "60px"; };
    room();
    if (narrow && narrow.addEventListener) narrow.addEventListener("change", room);

    /* each row, dressed as a take, every time the notepad draws the list */
    const fmt = (iso) => {
      if (!iso) return "";
      const t = new Date(iso), ago = (Date.now() - t.getTime()) / 1000;
      if (ago < 90) return "now";
      const day = t.toDateString() === new Date().toDateString();
      return day ? t.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
        : t.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    };
    let dressing = false;
    const dress = () => {
      if (dressing) return;
      let entries = [];
      const pad = notesOf(d);   // the notepad's own reading of its log (hub/notes-record.mjs): right even where storage is refused
      try { entries = pad ? pad.read().entries : []; } catch { entries = []; }
      const rows = [...list.querySelectorAll(":scope > .hist")];
      if (rows.length !== entries.length) return;   // the list and the store disagree for a moment: dress on the next draw
      dressing = true;
      rows.forEach((row, i) => {
        if (row.dataset.take) return;
        const k = entries.length - i, en = entries[entries.length - 1 - i], p = en && en.payload;
        const r = p && p.app === ctx.door.id && p.data && typeof p.data.riff === "string" ? readRiff(p.data.riff) : null;
        row.dataset.take = String(k);
        css(row, "display:grid;grid-template-columns:120px minmax(0,1fr) auto;column-gap:14px;align-items:center;border:0;border-bottom:1px solid var(--line);border-radius:0;padding:10px 0;margin:0");
        for (const c of row.children) css(c, "grid-column:2");
        css(row.querySelector(".when"), "display:none");
        css(row.querySelector(".note"), "font-size:12px;color:var(--gray);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-height:1.5em");
        const acts = css(row.querySelector(".acts"), "grid-column:3;grid-row:1 / span 4;flex-direction:column;align-items:flex-end;gap:4px;margin:0");
        if (acts) for (const x of acts.querySelectorAll('[data-cap="entry-export"],[data-cap="delete"]')) css(x, "border:0;background:none;padding:0 2px;font-size:11px;color:var(--gray)");
        const b = row.querySelector(".hd b");
        const named = en.heading && !/ journal — \d{4}-\d{2}-\d{2}$/.test(en.heading);   // the pad's dated default is no name
        if (b) { b.textContent = `${named ? en.heading : `Take ${k}`} · ${fmt(en.savedAt)}`; css(b, "font-size:14.5px"); }
        if (r && !r.error) {
          row.insertBefore(css(takeThumb(d, r.riff), "grid-column:1;grid-row:1 / span 4;width:120px;height:44px;display:block"), row.firstChild);
          let sum = row.querySelector(".sum");
          if (!sum) { sum = d.createElement("div"); sum.className = "sum"; row.querySelector(".hd").after(sum); }
          sum.textContent = takeSays(r.riff);
          css(sum, "grid-column:2;font-size:13.5px;color:var(--ink);margin:2px 0 0");
        }
        const open = row.querySelector('[data-cap="apply"]');
        if (open) { open.textContent = "Open"; open.title = "bring this take back: its riff, and its note in the pad"; css(open, "font-size:14px;padding:6px 16px;border-radius:9px"); }
      });
      dressing = false;
    };
    new win.MutationObserver(dress).observe(list, { childList: true });
    dress();
  },
};
