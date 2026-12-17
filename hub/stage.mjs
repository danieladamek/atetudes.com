/* stage.mjs — AFTER HOURS ON THE BOARDS: how a board drawn for white paper reads on the black stage (Daniel, 2026-12-17,
 * option C on his decision card: "All dark, 5th black + white ring").
 *
 * The boards draw for paper, with the Spec's literals in their attributes; light mode is that drawing, untouched. On the
 * stage (no html[data-theme="light"]) a board's CSS re-points ONLY the neutrals — the ink lines and type go light, the
 * pale grays go dark — and the 5's black dot gains the white outer ring the Spec already gives a dot on a black key
 * (§2.3). No degree colour changes: R 2 3 4 6 7 keep their hexes, and the 5 keeps its black.
 *
 * Each board asks for the rules its own drawing needs, scoped to its own svg, so a rule never outlives its markup (the
 * door gate's orphan sweep). A helper like bus.mjs: no markup, no styles of its own, no control.
 */
import { FAM_COLOR } from "../engine/degree-palette.mjs";

export const STAGE = 'html:not([data-theme="light"])';
const INK = FAM_COLOR["5"];   // the Spec's ink and the 5's black are one hex (§2.1); a black fill on a board IS the 5
const NOT_LABEL = ':not([class*="lab"])';   // a dark label on a light mark (4 silver, 6 cyan, 7 amber) stays dark

/* THE STAGE'S TOKENS, re-pointed on <body> so a page's one :root (hub/card-shell.mjs tokensCss) stays the single copy:
 * every carrier — door, hand page, bridge page — states them through stageBodyCss(), never retyped */
export const STAGE_TOKENS = Object.freeze({ ground: "#0B0B0E", card: "#17171C", ink: "#FFFFFF", gray: "#9A9AA3",
  line: "#4A4A54", edge: "#2A2A31", field: "#222229", onink: "#0B0B0E", barline: "#4A4A54", curbar: "#26262D",
  ring5: "#FFFFFF", mark: "#FFFFFF" });
export function stageBodyCss() {
  return `${STAGE} body{${Object.entries(STAGE_TOKENS).map(([k, v]) => `--${k}:${v};`).join("")}color-scheme:dark}`;
}

/* THE CHOICE, BEFORE PAINT: the same key the site's assets/theme.js reads, so a choice made on atetudes.com carries into
 * the apps it frames; an embed can ask for light with ?theme=light (an iframe on someone else's site cannot see
 * atetudes.com's storage). Remembered in this browser only; nothing is sent. Every carrier puts it in <head>. */
export const THEME_KEY = "atetudes-theme";
export const THEME_BOOT = `(function(){var t=null;try{t=new URLSearchParams(location.search).get("theme")||localStorage.getItem("${THEME_KEY}")}catch(e){}if(t==="light")document.documentElement.setAttribute("data-theme","light")})();`;

/** the toggle's behaviour, one copy: a hand page carries this function's source verbatim; the door's theme-switch calls it */
export function wireThemeToggle(doc, btn) {
  const root = doc.documentElement, KEY = "atetudes-theme";
  const light = () => root.getAttribute("data-theme") === "light";
  const show = () => {
    btn.setAttribute("aria-pressed", String(light()));
    btn.setAttribute("aria-label", light() ? "After Hours (dark) mode" : "Light mode");
  };
  const set = (lt) => { if (lt) root.setAttribute("data-theme", "light"); else root.removeAttribute("data-theme"); show(); };
  btn.addEventListener("click", () => {
    set(!light());
    try { doc.defaultView.localStorage.setItem(KEY, light() ? "light" : "dark"); } catch (e) { /* storage refused: the choice holds for this visit */ }
  });
  doc.defaultView.addEventListener("storage", (e) => { if (e.key === KEY) set(e.newValue === "light"); });
  show();
}

/* the stage's re-pointing, one rule per kind of neutral a board draws */
export const STAGE_RULES = Object.freeze({
  inkLine: (s) => `${s} line[stroke="${INK}"]{stroke:#C9C9D0}`,
  inkText: (s) => `${s} text[fill="${INK}"]${NOT_LABEL}{fill:#FFFFFF}`,
  grayLine: (s) => `${s} line[stroke="#73737A"]{stroke:#8A8A94}`,
  grayText: (s) => `${s} text[fill="#73737A"]${NOT_LABEL}{fill:#9A9AA3}`,
  midLine: (s) => `${s} line[stroke="#B9B9BF"]{stroke:#55555F}`,
  midText: (s) => `${s} text[fill="#B9B9BF"]{fill:#6E6E78}`,
  paleLine: (s) => `${s} line[stroke="#D8D8DC"]{stroke:#34343C}`,
  paleText: (s) => `${s} text[fill="#D8D8DC"]{fill:#55555F}`,
  inlay: (s) => `${s} circle[fill="#D8D8DC"]{fill:#3A3A42}`,
  fiveDot: (s) => `${s} circle[fill="${INK}"]{stroke:#FFFFFF;stroke-width:1.5px}`,
  fiveHead: (s) => `${s} ellipse[fill="${INK}"]{stroke:#FFFFFF;stroke-width:1.2px}`,
  inkRing: (s) => `${s} circle[stroke="${INK}"]{stroke:#FFFFFF}`,
  inkHollow: (s) => `${s} ellipse[stroke="${INK}"]{stroke:#FFFFFF}`,
});

/** the stage CSS for one board: its scope (the board's own svg selector) and the kinds of neutral it draws */
export function stageSvg(scope, kinds) {
  const s = `${STAGE} ${scope}`;
  return kinds.map((k) => {
    if (!STAGE_RULES[k]) throw new Error(`stage: no rule "${k}" — the kinds are ${Object.keys(STAGE_RULES).join(", ")}`);
    return STAGE_RULES[k](s);
  }).join("\n") + "\n";
}
