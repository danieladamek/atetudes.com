/* tuning-editor.mjs — THE TUNING CARD'S EDITOR: the steppers, the named row, the global pair and the refusals.
 *
 * Written in hub/modules/field-board.mjs (night 47, the 261009 injection) and moved here 2026-12-22, unchanged, when Daniel
 * asked for "the alternate tuning controls just like they are in multitudes" in Substitute Teacher: one editor, two boards.
 * The card (hub/modules/tuning-strip.mjs) owns the markup and the look; the board that calls this owns the tuning.
 *
 *   tuningEditor(doc, byId, { get, set }) → paint()
 *     get() → the live tuning, offsets from standard by string, or null for standard
 *     set(tuning) → the board takes a tuning that differs from the live one (null = standard) and repaints
 *
 * Six cells, one per string 6 → 1: a down step, the open string's name (spelled by the direction of its move — item 1's
 * rule), an up step; a moved string wears ONE cue, the underline, and its offset beside the string number. A step that
 * would cross a neighbour or leave the window is inert (aria-disabled, the reason in its title) and, when attempted, says
 * why under the cell — there, not in a toast. The named row is tunings.mjs's table, read forward by a click and backward
 * by nameOf, which also lights the matching name. `standard` is one click from anywhere. A GLOBAL pair after the name moves
 * all six from where they are (canStepAll — refused whole, naming the string that ran out); the name field reads
 * exact-first then by shape ("drop D, a whole step down" — describeTuning, the one wording; the shape-matched name's button
 * wears data-shifted and the same words in its title); a label prefers the name's own spelling on an exact match
 * (openLabel — open D's F♯).
 */
import { STRINGS } from "../engine/field.mjs";
import { NAMED_TUNINGS, nameOf, readTuning, describeTuning, openLabel, canStep, stepped, canStepAll, steppedAll, totalOffsets, STANDARD_NAME } from "../engine/tunings.mjs";

export function tuningEditor(d, byId, { get, set }) {
  let tuneWhy = {};   // string → the reason shown under its cell after an attempt
  const he = (t, a, parent) => { const e = d.createElement(t); for (const k in a) e.setAttribute(k, a[k]); if (parent) parent.appendChild(e); return e; };   // an HTML element
  const setTuning = (next) => {
    const t = next && !STRINGS.every((s) => totalOffsets(next)[s] === 0) ? totalOffsets(next) : null;
    if (JSON.stringify(totalOffsets(t)) === JSON.stringify(totalOffsets(get()))) return;
    tuneWhy = {};
    set(t);
  };
  const paintTuning = () => {
    const host = byId("fdTuning"), names = byId("fdTuneNames"), nameEl = byId("fdTuneName");
    if (!host) return;
    host.textContent = ""; names.textContent = "";
    const t = totalOffsets(get());
    for (const s of STRINGS) {
      const cell = he("span", { class: "fd-tune", "data-string": s }, host);
      const ctl = he("span", { class: "fd-tunectl" }, cell);
      for (const dir of [-1, 1]) {
        const r = canStep(get(), s, dir);
        const b = he("button", { type: "button", "data-string": s, "data-step": dir > 0 ? "up" : "down",
          "aria-label": `string ${s} ${dir > 0 ? "up" : "down"} a semitone`, "aria-disabled": r.ok ? "false" : "true",
          title: r.ok ? `string ${s} ${dir > 0 ? "up" : "down"} a semitone` : r.reason }, ctl);
        b.textContent = dir > 0 ? "+" : "−";
        b.addEventListener("click", () => {
          const rr = canStep(get(), s, dir);
          if (!rr.ok) { tuneWhy = { [s]: rr.reason }; paintTuning(); return; }   // inert, and says why, there
          setTuning(stepped(get(), s, dir));
        });
        if (dir < 0) {
          const name = he("span", { class: "fd-open", "data-string": s, "data-moved": t[s] !== 0 ? "true" : "false",
            "data-offset": t[s] }, ctl);
          name.textContent = openLabel(get(), s);   // the name's own spelling on an exact match, else the direction rule
        }
      }
      const under = he("span", { class: "fd-tunestr" }, cell);
      under.textContent = `string ${s}` + (t[s] ? ` ${t[s] > 0 ? "+" : ""}${t[s]}` : "");
      if (tuneWhy[s]) { const why = he("span", { class: "fd-tunewhy", "data-role": "refusal", "data-string": s }, cell); why.textContent = tuneWhy[s]; }
    }
    const current = nameOf(get()), reading = readTuning(get()), said = describeTuning(get());
    nameEl.textContent = said;
    nameEl.setAttribute("data-named", reading ? "true" : "false");
    nameEl.setAttribute("data-shift", reading ? String(reading.shift) : "");
    const shiftedFrom = reading && reading.shift !== 0 ? reading.name : null;
    const nameBtn = (name, offsets, title) => {
      const b = he("button", { type: "button", "data-tuning": name, class: current === name ? "on" : "",
        "data-shifted": shiftedFrom === name ? "true" : "false",
        title: shiftedFrom === name ? `${said} — back to ${name}` : title }, names);
      b.textContent = name;
      b.addEventListener("click", () => setTuning(offsets));
    };
    nameBtn(STANDARD_NAME, null, "every string back to standard");
    for (const n of NAMED_TUNINGS)
      nameBtn(n.name, n.offsets, `retune to ${n.name}: ${STRINGS.map((s) => openLabel(n.offsets, s)).join(" ")}`);
    // THE GLOBAL PAIR: all six together, from where they are
    const all = byId("fdTuneAll"); all.textContent = "";
    const actl = he("span", { class: "fd-tunectl" }, all);
    for (const dir of [-1, 1]) {
      const r = canStepAll(get(), dir);
      const b = he("button", { type: "button", "data-string": "all", "data-step": dir > 0 ? "up" : "down",
        "aria-label": `all strings ${dir > 0 ? "up" : "down"} a semitone`, "aria-disabled": r.ok ? "false" : "true",
        title: r.ok ? `all strings ${dir > 0 ? "up" : "down"} a semitone` : r.reason }, actl);
      b.textContent = dir > 0 ? "+" : "−";
      b.addEventListener("click", () => {
        const rr = canStepAll(get(), dir);
        if (!rr.ok) { tuneWhy = { all: rr.reason }; paintTuning(); return; }   // refused whole, and says which string
        setTuning(steppedAll(get(), dir));
      });
      if (dir < 0) { const mark = he("span", { class: "fd-open", "data-string": "all", "data-moved": "false" }, actl); mark.textContent = "all"; }
    }
    const under = he("span", { class: "fd-tunestr" }, all); under.textContent = "all strings";
    if (tuneWhy.all) { const why = he("span", { class: "fd-tunewhy", "data-role": "refusal", "data-string": "all" }, all); why.textContent = tuneWhy.all; }
  };
  return paintTuning;
}
