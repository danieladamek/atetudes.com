/* space-play.mjs — THE SPACE BAR STARTS AND STOPS (2026-12-22, Daniel, of Substitute Teacher's: "This would be good to have
 * in the other apps as well where it fits, i.e. where the transport controls are the same"). One function, self-contained,
 * carried as the wake lock is: a door's transport calls it, the bridge's pages and the hand pages hold its source verbatim
 * (hub/tests/space-play.test.mjs pins every copy).
 *
 *   spacePlays(document, () => the play button)            Space presses it
 *   spacePlays(document, () => the play button, toggle)    Space calls toggle, where play and stop are two buttons
 *
 * The rules are Substitute Teacher's (v1.26): a box you type or choose in keeps its own Space; so does a button the
 * keyboard (or a screen reader) has moved to: Space presses it. The button last pressed with the mouse, or its label,
 * gives Space back to the music, and so does a slider, which has no use for it. Nothing happens in a Focus journal, under a page that covers the app, or where the play
 * control is not offered. It listens before the page does, so one press never does two things. */
export function spacePlays(doc, control, toggle) {
  if (doc.getElementById("focusGuest")) return;
  const press = toggle || (() => control().click());
  let pointed = null, ours = false;   // what the mouse or finger last pressed
  doc.addEventListener("pointerdown", (ev) => { pointed = ev.target; }, true);
  doc.addEventListener("keydown", (ev) => {
    if (ev.key === "Tab") pointed = null;
    if (ev.key !== " " || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey || ev.isComposing) return;
    const t = ev.target && ev.target.closest ? ev.target : doc.body, c = control();
    if (!c || c.closest("[inert],[hidden]")) return;
    if (t.closest('input:not([type="checkbox"],[type="radio"],[type="range"]), textarea, select, [contenteditable]')) return;
    const own = t.closest('button, a, input:not([type="range"]), summary, [role="button"]');
    if (own && !(pointed && [own, ...(own.labels || [])].some((n) => n.contains(pointed)))) return;
    ev.preventDefault(); ev.stopPropagation(); ours = true;
    if (!ev.repeat) press();
  }, true);
  doc.addEventListener("keyup", (ev) => {   // some browsers press a focused button on the way up
    if (ev.key === " " && ours) { ours = false; ev.preventDefault(); }
  }, true);
  queueMicrotask(() => {   // once the page is built, the button says so
    const c = control(); if (!c) return;
    c.title = `${c.title || "start or stop"} (Space)`; c.setAttribute("aria-keyshortcuts", "Space");
  });
}
