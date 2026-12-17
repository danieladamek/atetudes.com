/* field-dimmer.mjs — THE FAINT NOTES' DIMMER (Daniel, 2026-12-17: "a toggle or maybe even a dimmer that goes to 0 for
 * all the non chords tones on each relevant application").
 *
 * The boards draw the key's other notes faintly under the chord's own, in full colour. This turns that faint layer down,
 * to nothing if you like, and back. OPACITY ONLY: no hue, no size, no label changes (the degree colour is never a
 * signal), and the chord's own dots are never touched, because a board puts the faint layer in one group
 * (`<g data-nct style="opacity:var(--nct,1)">`) and this sets the one custom property the group reads.
 *
 * A page preference like the theme, not a musical control: it never touches the bus, the étude, a link or a saved note.
 * Remembered in this browser under `atetudes-field` (0–100, 100 = as drawn); `?field=0` sets it for a visit, which is
 * how an embed asks. Nothing is sent. One copy, carried the way the theme toggle and the Focus seam are: a door's board calls
 * it, the hand page holds its source verbatim between FIELD DIMMER marks (tools/field_dimmer.py writes it).
 *
 * The control sits UNDER THE NECK it acts on, at its right edge (Daniel, 2026-12-17: in the page header it floated
 * far from any neck, "make zero sense"): a small "faint notes" pill with a dot that fades (click: faint notes off,
 * click again: back to where they were) and a short slider. It builds itself with inline styles on the page's own
 * tokens, so it has no stylesheet to outlive its markup. Idempotent: a page with two boards gets one control. */
export function fieldDimmer(doc, neck) {
  const win = doc.defaultView, root = doc.documentElement, KEY = "atetudes-field";
  const clamp = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 100; };
  let level = 100, last = 100;
  try { const q = new URLSearchParams(win.location.search).get("field"); level = clamp(q != null ? q : (win.localStorage.getItem(KEY) ?? 100)); } catch (e) { /* no storage: as drawn */ }
  const paint = () => { root.style.setProperty("--nct", String(level / 100)); };
  paint();
  if (!neck || !neck.parentNode || doc.getElementById("fieldDim")) return;

  const box = doc.createElement("span");
  box.id = "fieldDim"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "Faint notes");
  box.title = "Faint notes: the key's other notes, under the chord's own";
  box.style.cssText = "display:flex;align-items:center;gap:2px;width:max-content;height:28px;box-sizing:border-box;padding:0 10px 0 8px;margin:4px 0 0 auto;" +
    "border:1px solid var(--line,#CCCCCE);border-radius:14px;background:var(--card,#fff);color:var(--gray,#73737A);font-size:11px;line-height:1";
  const word = doc.createElement("span");
  word.textContent = "faint notes"; word.setAttribute("aria-hidden", "true");
  const btn = doc.createElement("button");
  btn.type = "button"; btn.id = "fieldDimBtn";
  btn.style.cssText = "display:grid;place-items:center;width:26px;height:26px;padding:0;border:0;border-radius:13px;background:none;color:var(--ink,#212126);cursor:pointer";
  btn.innerHTML = '<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="4.5" cy="10" r="3"/>' +
    '<circle class="fdFaint" cx="11" cy="10" r="2.5" opacity=".5"/><circle class="fdFaint" cx="16.5" cy="10" r="2" opacity=".25"/></svg>';
  const range = doc.createElement("input");
  range.type = "range"; range.id = "fieldDimRange"; range.min = "0"; range.max = "100"; range.step = "5";
  range.setAttribute("aria-label", "Faint notes, brightness");
  range.style.cssText = "width:56px;margin:0;accent-color:var(--gray,#73737A);cursor:pointer";
  box.append(word, btn, range);

  const show = () => {
    range.value = String(level);
    range.setAttribute("aria-valuetext", level === 0 ? "off" : `${level}%`);
    btn.setAttribute("aria-pressed", String(level === 0));
    btn.setAttribute("aria-label", level === 0 ? "Show the faint notes" : "Hide the faint notes");
    btn.title = btn.getAttribute("aria-label");
    for (const c of btn.querySelectorAll(".fdFaint")) c.style.opacity = level === 0 ? "0" : "";
  };
  const set = (v, keep) => {
    level = clamp(v); if (level > 0) last = level;
    paint(); show();
    if (keep) try { win.localStorage.setItem(KEY, String(level)); } catch (e) { /* storage refused: it holds for this visit */ }
  };
  btn.addEventListener("click", () => set(level === 0 ? last : 0, true));
  range.addEventListener("input", () => set(range.value, true));
  win.addEventListener("storage", (e) => { if (e.key === KEY) set(e.newValue ?? 100, false); });
  if (level > 0) last = level;
  show();

  neck.after(box);   // under the neck, right-aligned by its auto left margin
}
