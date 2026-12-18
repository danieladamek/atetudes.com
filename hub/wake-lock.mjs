/* wake-lock.mjs — THE SCREEN STAYS ON WHILE AN APP PLAYS (2026-12-18, Daniel: "keep the screen from closing when using
 * the metronome"). One function, self-contained, carried as the focus seam is: a door's metronome card calls it, the
 * bridge's pages and the hand pages hold its source verbatim (hub/tests/wake-lock.test.mjs pins every copy).
 *
 *   const awake = keepAwake(document);
 *   awake("metro", true)    something started to sound: ask the browser to keep the screen on
 *   awake("metro", false)   it stopped: when nothing else holds the screen, let it go
 *
 * Each reason is held on its own, so a drone that keeps sounding after the metronome stops keeps the screen on. The
 * browser lets go by itself when the page is hidden (another tab, the phone locked by hand); when the page is shown
 * again and something still plays, it is asked again. A browser without the Screen Wake Lock API, or one that refuses
 * (a cross-origin frame without permission, low battery), changes nothing: the app plays exactly as before. */
export function keepAwake(doc) {
  const nav = doc.defaultView && doc.defaultView.navigator, held = new Set();
  let lock = null, asking = false;
  const sync = () => {
    if (!nav || !nav.wakeLock) return;
    if (held.size && !lock && !asking && doc.visibilityState === "visible") {
      asking = true;
      nav.wakeLock.request("screen").then((l) => {
        asking = false;
        l.addEventListener("release", () => { if (lock === l) lock = null; });
        lock = l;
        sync();   // it may have stopped while the browser was answering
      }, () => { asking = false; });
    } else if (!held.size && lock) {
      const l = lock; lock = null;
      l.release().catch(() => {});
    }
  };
  doc.addEventListener("visibilitychange", sync);
  return (why, on) => { if (on) held.add(why); else held.delete(why); sync(); };
}
