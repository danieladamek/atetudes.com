/* riff-file-card.mjs — THE RIFF: the file a riff lives in, and the riff said once in words (RiffRaft door, step 1,
 * Daniel 261217 — docs/riffraft-door.md §5).
 *
 * The card shows the riff's file as text, the way the family's notepad shows a note: what you see is what gets saved.
 * Open reads a file (a family atchart file, an old `midi-loop` block, or a Markdown note holding one); Apply reads
 * what is typed or pasted; Save writes the riff as an atchart file; Copy block puts the old bare `midi-loop` block on
 * the clipboard, for a note in Obsidian. The file is the only channel (atchart §5): nothing is stored in the browser,
 * nothing leaves the computer.
 *
 * Every reading goes through engine/riff.mjs; this card never parses a line itself. A text that holds no riff, or a
 * fifth track, is refused with the engine's own words and the riff on screen stays as it was.
 *
 * THE READOUT is computed from the riff (describeRiff), never kept by hand.
 *
 * ONE RIFF, MANY HANDS (step 2): the roll and the recorder change the riff too. This card says what it reads with
 * setRiff and shows whatever riff was said last, from anyone — so the text box is always the file Save would write.
 * An open file's other content (its frontmatter, its prose) stays with the card and is written around the riff.
 */
import { readRiff, writeRiff, riffToMidiLoopBlock, describeRiff, emptyRiff } from "../../engine/riff.mjs";
import { setRiff, listenRiff } from "../riff-bus.mjs";

export const riffFileCard = {
  id: "riff-file-card",
  layer: "surface",
  requires: { surface: "riffraft" },
  mount_point: "cards",
  wrap_class: "rf-file",
  controls: ["rfReadout", "rfOpenBtn", "rfOpenIn", "rfSaveBtn", "rfCopyBtn", "rfApplyBtn", "rfSrc", "rfSay"],

  markup: `
  <h2>Riff</h2>
  <div class="rf-readout" id="rfReadout" data-control="rfReadout"></div>
  <div class="transport">
    <button id="rfOpenBtn" data-control="rfOpenBtn">Open…</button>
    <input type="file" id="rfOpenIn" data-control="rfOpenIn" hidden>
    <button id="rfSaveBtn" data-control="rfSaveBtn" class="primary">Save</button>
    <button id="rfCopyBtn" data-control="rfCopyBtn" title="the riff as a midi-loop block, for a note">Copy block</button>
    <button id="rfApplyBtn" data-control="rfApplyBtn" title="read the text below as the riff">Apply</button>
  </div>
  <textarea id="rfSrc" data-control="rfSrc" spellcheck="false" aria-label="the riff's file"></textarea>
  <div class="rf-say" id="rfSay" data-control="rfSay" role="status"></div>
  <div class="hint info">This is the riff's file, as text: what you see is what Save writes. Open takes a riff file, an old RiffRaft midi-loop block, or a note that holds one, and nothing in it is lost. Type or paste here and press Apply to read it. Save writes an atchart file that every At-Etudes app opens: the chord changes in its chart, the notes in its midi-loop block. Copy block gives you the riff as a plain midi-loop block for a note. Nothing is uploaded or stored in the browser; the file is yours.</div>`,

  styles: `
.rf-readout{font-size:13px;color:var(--ink);margin:2px 0 10px;min-height:18px}
#rfSrc{display:block;width:100%;min-height:220px;margin-top:10px;padding:9px 10px;resize:vertical;
  font:12.5px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--ink);
  background:var(--card);border:1px solid var(--line);border-radius:8px}
.rf-say{font-size:12px;color:var(--gray);margin-top:6px;min-height:16px}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId;
    const src = byId("rfSrc"), say = byId("rfSay"), readout = byId("rfReadout");
    let riff = emptyRiff(), doc = null, name = "riff.atchart.md";

    /* a refusal reads in ink and bold, written on the line itself (no CSS rule waits on a state the page may never reach) */
    const tell = (msg, bad = false) => { say.textContent = msg; say.dataset.bad = bad ? "true" : "false";
      say.style.color = bad ? "var(--ink)" : ""; say.style.fontWeight = bad ? "600" : ""; };
    /* whatever riff was said last is the one shown, and the one saved */
    listenRiff(d, (r) => {
      riff = r;
      readout.textContent = describeRiff(riff);
      if (d.activeElement !== src) src.value = writeRiff(riff, doc);
      ctx.changed();
    });
    /** read text as the riff; on refusal nothing changes, and the reason is said in the engine's words */
    const take = (text, from) => {
      const r = readRiff(text);
      if (r.error) { tell(r.error, true); return false; }
      doc = r.doc;
      setRiff(d, r.riff);
      src.value = writeRiff(r.riff, doc);
      tell(r.from === "midi-loop" ? `Read ${from} as an old midi-loop riff. Save writes it as a family file.` : `Read ${from}.`);
      return true;
    };

    setRiff(d, riff, { undo: false });

    byId("rfApplyBtn").addEventListener("click", () => take(src.value, "the text"));
    byId("rfOpenBtn").addEventListener("click", () => byId("rfOpenIn").click());
    byId("rfOpenIn").addEventListener("change", (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const fr = new d.defaultView.FileReader();
      fr.onload = () => { if (take(String(fr.result), f.name)) name = f.name.replace(/(\.atchart)?\.(md|markdown|txt)$/i, "") + ".atchart.md"; };
      fr.readAsText(f);
      e.target.value = "";
    });
    byId("rfSaveBtn").addEventListener("click", () => {
      const text = writeRiff(riff, doc);
      const w = d.defaultView, url = w.URL.createObjectURL(new w.Blob([text], { type: "text/markdown" }));
      const a = d.createElement("a");
      a.href = url; a.download = name; d.body.appendChild(a); a.click(); a.remove();
      w.setTimeout(() => w.URL.revokeObjectURL(url), 1000);
      tell(`Saved ${name}.`);
    });
    byId("rfCopyBtn").addEventListener("click", async () => {
      const block = riffToMidiLoopBlock(riff), nav = d.defaultView.navigator;
      try { await nav.clipboard.writeText(block); tell("Copied the riff as a midi-loop block."); }
      catch { src.value = block; tell("The clipboard isn't available here, so the block is in the text box to copy by hand. Apply reads it back.", true); }
    });
  },
};
