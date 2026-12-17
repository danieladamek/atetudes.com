/* prose-editor.mjs — WRITING THAT IS FORMATTED AS YOU TYPE, for the focus journal (261217). The idea is 1000 Words'
 * writing pad (Daniel named it as the model), written again here for this family.
 *
 * THE TEXT IS PLAIN MARKDOWN AND IT IS THE TRUTH: the page is drawn from it, one block per line, with every character of
 * the text in the page. A symbol (**, #, [ ]( )) is hidden except where the cursor is, so offsets in the page and in
 * the text are the same numbers. Every edit goes through the text and is drawn back; only an input method (IME,
 * dictation) writes to the page, and is read back when it ends. Formatting is engine/markdown.mjs's applyEdit and links
 * pass its safeHref: no second copy of either. Nodes are built, never parsed from strings, so typed HTML is text. */
import { applyEdit, safeHref } from "../engine/markdown.mjs";

const INLINE = /(`)([^`]+)`|(\*\*)(\S(?:.*?\S)?)\*\*|(\*)([^*\s](?:[^*]*[^*\s])?)\*|(\[)([^\]]+)\]\(([^()\s]*)\)/;

/** a line → { kind, lead }: what it is, and how many characters of symbol begin it */
export function lineKind(t) {
  let m;
  if (t === "") return { kind: "nil", lead: 0 };
  if ((m = t.match(/^(#{1,3})\s+/))) return { kind: `h${m[1].length}`, lead: m[0].length };
  if (/^-{3,}\s*$/.test(t)) return { kind: "hr", lead: t.length };
  if ((m = t.match(/^>\s?/))) return { kind: "quote", lead: m[0].length };
  if ((m = t.match(/^[-*+]\s+/))) return { kind: "ul", lead: m[0].length };
  if ((m = t.match(/^\d{1,9}[.)]\s+/))) return { kind: "ol", lead: m[0].length };
  return { kind: "p", lead: 0 };
}

/** Enter at `at` → { text, at }: a list goes on (an empty item ends it), a paragraph ends with a blank line */
export function enterAt(text, a, b, soft = false) {
  const s = text.lastIndexOf("\n", a - 1) + 1, line = text.slice(s, (text.indexOf("\n", a) + 1 || text.length + 1) - 1);
  const { kind, lead } = lineKind(line);
  if (!soft && ["ul", "ol", "quote"].includes(kind) && a >= s + lead) {
    if (line.length === lead) return { text: text.slice(0, s) + text.slice(b), at: s };
    const n = line.match(/^(\d+)([.)]\s+)/), next = n ? `${Number(n[1]) + 1}${n[2]}` : line.slice(0, lead);
    return { text: text.slice(0, a) + "\n" + next + text.slice(b), at: a + 1 + next.length };
  }
  const gap = soft || kind === "nil" || a === s ? "\n" : "\n\n";
  return { text: text.slice(0, a) + gap + text.slice(b), at: a + gap.length };
}

/** Backspace with nothing selected → the start of what it takes */
export function backFrom(text, a) {
  const s = text.lastIndexOf("\n", a - 1) + 1, e = text.indexOf("\n", a), { lead, kind } = lineKind(text.slice(s, e < 0 ? text.length : e));
  if (lead && kind !== "hr" && a === s + lead) return s;
  if (a === s && text.slice(a - 2, a) === "\n\n") return a - 2;
  return a - ([...text.slice(Math.max(0, a - 2), a)].pop() || "").length;
}

/** Bold or italic over a selection → { src, selection }. Markdown's symbols do not reach across lines, so each line of a
 * longer selection is wrapped on its own, after its bullet or heading sign */
export function wrapLines(text, a, b, op) {
  const sym = { strong: "**", em: "*" }[op.type], picked = text.slice(a, b);
  if (!sym || !picked.includes("\n")) return applyEdit(text, { start: a, end: b }, op);
  const parts = [];
  let o = text.lastIndexOf("\n", a - 1) + 1;
  for (const line of text.slice(o, b).split("\n")) {
    const whole = text.slice(o, (text.indexOf("\n", o) + 1 || text.length + 1) - 1), { kind, lead } = lineKind(whole);
    let x = Math.max(a, o + lead), y = o + line.length;
    while (x < y && /\s/.test(text[x])) x++;
    while (y > x && /\s/.test(text[y - 1])) y--;
    if (kind !== "hr" && x < y) parts.push([x, y]);
    o += line.length + 1;
  }
  const n = sym.length, has = ([x, y]) => { const s = text.slice(x, y); return s.length > 2 * n && s.startsWith(sym) && s.endsWith(sym) && (n === 2 || !s.startsWith("**") || s.startsWith("***")); };
  const off = parts.length > 0 && parts.every(has);
  let src = text, grew = 0;
  for (const [x, y] of parts.reverse()) {
    if (!off && has([x, y])) continue;
    const s = src.slice(x, y), now = off ? s.slice(n, -n) : sym + s + sym;
    src = src.slice(0, x) + now + src.slice(y); grew += now.length - s.length;
  }
  return { src, selection: { start: a, end: b + grew } };
}

export function mountProse(host, { text = "", label, placeholder = "", onChange = () => {}, onFocus = () => {} }) {
  const d = host.ownerDocument, win = d.defaultView;
  const mk = (tag, cls, txt) => { const n = d.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };
  const ed = mk("div", "fj-ed");
  for (const [k, v] of Object.entries({ contenteditable: "true", role: "textbox", "aria-multiline": "true", "aria-label": label, spellcheck: "true" })) ed.setAttribute(k, v);
  host.appendChild(ed);
  let t = text, a = text.length, b = a, busy = false, undo = [], redo = [], last = { key: "", at: 0 };

  /* ---- draw ---- */
  const inline = (into, s) => {
    while (s) {
      const m = s.match(INLINE);
      if (!m) { plain(into, s); return; }
      plain(into, s.slice(0, m.index));
      const open = m[1] || m[3] || m[5] || m[7], inner = m[2] || m[4] || m[6] || m[8];
      const q = mk("span", "fj-tk"); q.dataset.k = { "`": "code", "**": "strong", "*": "em", "[": "link" }[open];
      q.appendChild(mark(open));
      if (open === "`") q.append(inner); else inline(q, inner);
      q.appendChild(mark(m[0].slice(open.length + inner.length)));
      if (open === "[") q.dataset.href = m[9];
      into.appendChild(q); s = s.slice(m.index + m[0].length);
    }
  };
  /* a music sign falls back to a wide symbol font in most serifs: it gets its own span, so it sits against its letter */
  const plain = (into, s) => { for (const part of s.split(/([♭♯♮])/)) if (part) into.append(/^[♭♯♮]$/.test(part) ? mk("span", "fj-ac", part) : part); };
  const mark = (s) => { const n = mk("span", "fj-mk", s); n.hidden = true; return n; };
  const drawLine = (s) => {
    const n = mk("div", "fj-ln"), { kind, lead } = lineKind(s);
    n.dataset.k = kind; n.dataset.open = "false"; n._t = s;
    if (lead && kind !== "ol") { n.appendChild(mark(s.slice(0, lead))); inline(n, s.slice(lead)); } else inline(n, s);
    if (!s || lead === s.length) n.appendChild(d.createElement("br"));
    return n;
  };
  const draw = () => {
    const L = t.split("\n"), was = [...ed.childNodes];
    let i = 0, k = 0;
    while (i < L.length && i < was.length && was[i]._t === L[i] && was[i]._ok) i++;
    while (k < L.length - i && k < was.length - i && was[was.length - 1 - k]._t === L[L.length - 1 - k] && was[was.length - 1 - k]._ok) k++;
    for (const n of was.slice(i, was.length - k)) n.remove();
    const before = ed.childNodes[i] || null;
    for (const s of L.slice(i, L.length - k)) { const n = drawLine(s); n._ok = true; ed.insertBefore(n, before); }
    const all = [...ed.childNodes];
    all.forEach((n, x) => { n.dataset.gap = String(!L[x] && x > 0 && x < L.length - 1 && !!L[x - 1]); });   // the blank line between two paragraphs is their space
    if (t) delete ed.dataset.ph; else ed.dataset.ph = placeholder;
  };
  const marks = () => {
    const here = d.activeElement === ed;
    let o = 0;
    for (const n of ed.childNodes) {
      const end = o + n._t.length, cur = here && b >= o && a <= end;
      n.dataset.open = String(cur);   // its symbols are showing, so a bullet does not stand beside its own dash
      for (const m of n.querySelectorAll(".fj-mk")) {
        const q = m.parentElement;
        if (q === n) { m.hidden = !cur; continue; }
        const [x, y] = [offIn(n, q, 0), offIn(n, q, q.childNodes.length)];
        m.hidden = !(cur && b >= o + x && a <= o + y);
      }
      o = end + 1;
    }
  };

  /* ---- the cursor: text offsets ↔ places in the page ---- */
  const offIn = (line, node, off) => { const r = d.createRange(); r.setStart(line, 0); r.setEnd(node, off); return r.toString().length; };
  const posOf = (node, off) => {
    const kids = [...ed.childNodes], start = (i) => kids.slice(0, i).reduce((n, x) => n + x.textContent.length + 1, 0);
    if (node === ed) return Math.min(t.length, start(off));
    let line = node; while (line && line.parentNode !== ed) line = line.parentNode;
    return line ? Math.min(t.length, start(kids.indexOf(line)) + offIn(line, node, off)) : t.length;
  };
  const placeAt = (p) => {
    let line = ed.firstChild, o = p;
    while (line.nextSibling && o > line._t.length) { o -= line._t.length + 1; line = line.nextSibling; }
    const w = d.createTreeWalker(line, 4);   // text nodes
    let n, hit = null;
    while ((n = w.nextNode())) { if (o <= n.length) { hit = [n, o]; if (o < n.length || !w.nextNode()) break; w.previousNode(); if (!n.parentElement.hidden) break; } o -= n.length; }
    return hit || [line, 0];
  };
  const read = () => {
    const s = win.getSelection();
    if (!s.rangeCount || !ed.contains(s.anchorNode) || !ed.contains(s.focusNode)) return false;
    const x = posOf(s.anchorNode, s.anchorOffset), y = posOf(s.focusNode, s.focusOffset);
    a = Math.min(x, y); b = Math.max(x, y); return true;
  };
  const place = () => {
    if (d.activeElement !== ed) return;
    const [n, o] = placeAt(a), [m, p] = a === b ? [n, o] : placeAt(b);
    win.getSelection().setBaseAndExtent(n, o, m, p);
    const line = ed.contains(n) && (n.nodeType === 3 ? n.parentElement : n);
    if (line && line.scrollIntoView) line.scrollIntoView({ block: "nearest" });
  };

  /* ---- every edit ---- */
  const put = (next, x, y = x, key = "") => {
    if (next !== t) {
      const now = Date.now();
      if (!key || key !== last.key || now - last.at > 1200) undo.push([t, a, b]);
      if (undo.length > 300) undo.shift();
      redo = []; last = { key, at: now };
    }
    const changed = next !== t;
    t = next; a = x; b = y; draw(); marks(); place();
    if (changed) onChange(t);
  };
  const back = (from, to) => { const h = from.pop(); if (!h) return; to.push([t, a, b]); last.key = ""; [t, a, b] = h; draw(); marks(); place(); onChange(t); };
  const format = (op) => { ed.focus(); const r = wrapLines(t, a, b, op); put(r.src, r.selection.start, r.selection.end); };

  ed.addEventListener("beforeinput", (e) => {
    const k = e.inputType;
    if (busy || e.isComposing || /Composition/.test(k)) return;
    e.preventDefault(); read();
    if (k === "historyUndo") return back(undo, redo);
    if (k === "historyRedo") return back(redo, undo);
    if (k === "formatBold") return format({ type: "strong" });
    if (k === "formatItalic") return format({ type: "em" });
    if (k === "insertParagraph" || k === "insertLineBreak") { const r = enterAt(t, a, b, k === "insertLineBreak"); return put(r.text, r.at); }
    let [x, y] = [a, b];
    const rs = e.getTargetRanges ? e.getTargetRanges() : [];
    if (/^delete/.test(k)) {
      if (x === y) {
        if (k === "deleteContentBackward") x = backFrom(t, a);
        else if (rs[0]) { x = posOf(rs[0].startContainer, rs[0].startOffset); y = posOf(rs[0].endContainer, rs[0].endOffset); }
        if (x === y && k === "deleteContentForward") y = Math.min(t.length, x + 1);
      }
      return x < y ? put(t.slice(0, x) + t.slice(y), x, x, "delete") : undefined;
    }
    const s = e.data ?? (e.dataTransfer ? e.dataTransfer.getData("text/plain") : null);
    if (s == null) return;
    if (k === "insertReplacementText" && rs[0]) { x = posOf(rs[0].startContainer, rs[0].startOffset); y = posOf(rs[0].endContainer, rs[0].endOffset); }
    const clean = s.replace(/\r\n?/g, "\n");
    put(t.slice(0, x) + clean + t.slice(y), x + clean.length, x + clean.length, k === "insertText" && !/\s/.test(clean) ? "type" : "");
  });
  const sync = () => {
    const was = [t, a, b], now = [...ed.childNodes].map((n) => n.textContent).join("\n");
    for (const n of ed.childNodes) n._ok = false;
    t = now; read();
    if (now !== was[0]) { undo.push(was); redo = []; last.key = ""; }
    draw(); marks(); place();
    if (now !== was[0]) onChange(t);
  };
  ed.addEventListener("compositionstart", () => { busy = true; });
  ed.addEventListener("compositionend", () => { busy = false; win.setTimeout(() => { if (!busy) sync(); }, 0); });
  ed.addEventListener("input", () => { if (!busy) sync(); });
  for (const k of ["copy", "cut"]) ed.addEventListener(k, (e) => {
    read(); if (a === b) return;
    e.preventDefault(); e.clipboardData.setData("text/plain", t.slice(a, b));
    if (k === "cut") put(t.slice(0, a) + t.slice(b), a);
  });
  ed.addEventListener("keydown", (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || busy) return;
    const k = e.key.toLowerCase(), act = { z: () => (e.shiftKey ? back(redo, undo) : back(undo, redo)), y: () => back(redo, undo),
      b: () => format({ type: "strong" }), i: () => format({ type: "em" }), k: () => format({ type: "link" }) }[k];
    if (act) { e.preventDefault(); read(); act(); }
  });
  ed.addEventListener("click", (e) => {
    const q = (e.metaKey || e.ctrlKey) && e.target.closest("[data-href]"), href = q && safeHref(q.dataset.href);
    if (href) win.open(href, "_blank", "noopener");
  });
  ed.addEventListener("focus", () => { onFocus(); win.setTimeout(() => { if (read()) marks(); }, 0); });
  ed.addEventListener("blur", marks);
  const sel = () => { if (!busy && d.activeElement === ed && read()) marks(); };
  d.addEventListener("selectionchange", sel);
  draw();
  return { el: ed, get: () => t, format, focus: () => ed.focus(),
    set: (next) => { put(next, Math.min(a, next.length)); },
    destroy: () => { d.removeEventListener("selectionchange", sel); ed.remove(); } };
}
