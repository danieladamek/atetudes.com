/* theme-switch.mjs — AFTER HOURS OR LIGHT, the one page preference every door carries (Daniel, 2026-12-17: "Would it
 * be possible to toggle between after hours and a light mode?").
 *
 * A page preference, not a musical control: it never touches the bus, the étude or a saved note, and it says nothing
 * a link or an .atchart file could carry. The choice lives in this browser's localStorage under the key the site uses
 * (atetudes-theme), so flipping it on atetudes.com carries into the study it frames, and back; nothing is sent. The
 * build's head script applies it before paint (hub/tools/build.mjs THEME_BOOT). Like the audio realiser it mounts
 * HIDDEN — no card of its own — and on mount moves its one button into the page header, top right.
 */
import { wireThemeToggle } from "../stage.mjs";

export const themeSwitch = {
  id: "theme-switch",
  layer: "surface",
  requires: {},
  mount_point: "hidden",
  controls: ["themeBtn"],
  markup: `<button type="button" id="themeBtn" data-control="themeBtn" aria-pressed="false" aria-label="Light mode" title="Light mode / After Hours"><svg class="tsMoon" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M15.5 12.6A6.6 6.6 0 0 1 7.4 4.5a6.6 6.6 0 1 0 8.1 8.1z"/></svg><svg class="tsSun" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="3.6"/><path d="M10 1.8v2.1M10 16.1v2.1M1.8 10h2.1M16.1 10h2.1M4.2 4.2l1.5 1.5M14.3 14.3l1.5 1.5M4.2 15.8l1.5-1.5M14.3 5.7l1.5-1.5"/></svg></button>`,
  styles: `
#themeBtn{float:right;display:grid;place-items:center;width:34px;height:34px;padding:0;margin:2px 0 0 12px;cursor:pointer;
  border:1px solid var(--line);border-radius:17px;background:var(--card);color:var(--ink)}
#themeBtn:hover{border-color:var(--ink)}
#themeBtn svg{width:16px;height:16px}
#themeBtn .tsSun{display:none}
html[data-theme="light"] #themeBtn .tsSun{display:block}
html[data-theme="light"] #themeBtn .tsMoon{display:none}
`,

  mount(ctx) {
    const btn = ctx.byId("themeBtn"), head = ctx.doc.querySelector("header");
    if (head) head.insertBefore(btn, head.firstChild);
    wireThemeToggle(ctx.doc, btn);
  },
};
