/* obsidian-stub.js — the few parts of Obsidian a block uses, for a plain browser page (tests and pictures only). Defines window.openPlugin(code). */
(() => {
  const info = (n, o) => { if (typeof o === "string") o = { cls: o }; for (const c of [].concat((o && o.cls) || []).join(" ").split(" ").filter(Boolean)) n.classList.add(c);
    if (o && o.text !== undefined) n.textContent = o.text; if (o && o.href) n.setAttribute("href", o.href); for (const [k, v] of Object.entries((o && o.attr) || {})) n.setAttribute(k, v); return n; };
  const add = (up, n, o) => { info(n, o); up.appendChild(n); return n; };
  Object.assign(Element.prototype, {
    createEl(t, o) { return add(this, this.ownerDocument.createElement(t), o); }, createDiv(o) { return this.createEl("div", o); }, createSpan(o) { return this.createEl("span", o); },
    createSvg(t, o) { return add(this, this.ownerDocument.createElementNS("http://www.w3.org/2000/svg", t), o); },
    addClass(c) { this.classList.add(c); }, hasClass(c) { return this.classList.contains(c); }, empty() { this.replaceChildren(); } });
  class Component { constructor() { this.off = []; } registerDomEvent(e, t, f) { e.addEventListener(t, f); this.off.push(() => e.removeEventListener(t, f)); } unload() { this.off.forEach((f) => f()); this.onunload(); } onunload() {} }
  class Plugin extends Component { constructor() { super(); this.on = {}; } registerMarkdownCodeBlockProcessor(k, f) { this.on[k] = f; } }
  class MarkdownRenderChild extends Component { constructor(el) { super(); this.containerEl = el; } }
  const ICON = { play: "M6 3l14 9-14 9z", square: "M5 5h14v14H5z" };
  const obsidian = { Plugin, MarkdownRenderChild, Notice: class { constructor(t) { (window.notices = window.notices || []).push(t); } },
    setIcon(el, name) { el.empty(); el.createSvg("svg", { attr: { viewBox: "0 0 24 24", width: 18, height: 18, fill: "none", stroke: "currentColor", "stroke-width": 2 } }).createSvg("path", { attr: { d: ICON[name] } }); } };
  window.openPlugin = (code) => {
    const mod = { exports: {} }; new Function("module", "exports", "require", code)(mod, mod.exports, () => obsidian);
    const plugin = new mod.exports.default(); plugin.onload(); const live = new Set();
    plugin.show = (text, el) => { let child; plugin.on.etude(text, el, { addChild: (c) => { child = c; live.add(c); c.onload(); } }); return child; };
    return plugin;
  };
})();
