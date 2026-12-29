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
 * THE READOUT (describeRiff) now sits in the Play bar, computed from the riff, never kept by hand.
 *
 * ONE RIFF, MANY HANDS (step 2): the roll and the recorder change the riff too. This card says what it reads with
 * setRiff and shows whatever riff was said last, from anyone — so the text box is always the file Save would write.
 * An open file's other content (its frontmatter, its prose) stays with the card and is written around the riff.
 */
import { readRiff, writeRiff, riffToMidiLoopBlock, emptyRiff } from "../../engine/riff.mjs";
import { readSmf, writeSmf, isSmf } from "../../engine/smf.mjs";
import { chartBlockOf } from "../../engine/riff-comp.mjs";
import { setRiff, listenRiff, RIFF_AUDIO, RIFF_FILE } from "../riff-bus.mjs";
import { CONFIG_CHANGED, announce, listen } from "../bus.mjs";

export const riffFileCard = {
  id: "riff-file-card",
  layer: "surface",
  requires: { surface: "riffraft" },
  mount_point: "boards",
  wrap_class: "rf-file",
  order: 95,
  collapsed: true,
  controls: ["rfFileBar", "rfAudioBtn", "rfOpenBtn", "rfOpenIn", "rfSaveBtn", "rfMidBtn", "rfCopyBtn", "rfChartBtn", "rfApplyBtn", "rfSrc", "rfSay"],

  markup: `
  <div class="bh"><span>The riff's file: Save MIDI, Copy chart, Copy block</span></div>
  <span class="clpsum" hidden>The riff as text: read it, type or paste into it; save it as MIDI; copy its chords as a chart, or the riff as a midi-loop block for a note.</span>
  <div class="rf-filebar" id="rfFileBar" data-control="rfFileBar">
    <button id="rfAudioBtn" data-control="rfAudioBtn" title="bring in a sound file, or record one, and turn it into notes and chords">Audio…</button>
    <button id="rfOpenBtn" data-control="rfOpenBtn" title="open a riff file, a MIDI file, an old midi-loop block, or a note holding one">Open…</button>
    <input type="file" id="rfOpenIn" data-control="rfOpenIn" accept=".md,.markdown,.txt,.mid,.midi,audio/midi,audio/*,.mp3,.wav,.m4a" hidden>
    <button id="rfSaveBtn" data-control="rfSaveBtn" class="primary" title="save the riff as an atchart file">Save</button>
  </div>
  <div class="transport">
    <button id="rfMidBtn" data-control="rfMidBtn" title="save the riff as a MIDI file, for any music program">Save MIDI</button>
    <button id="rfCopyBtn" data-control="rfCopyBtn" title="the riff as a midi-loop block, for a note">Copy block</button>
    <button id="rfChartBtn" data-control="rfChartBtn" title="the riff's chords as a family chart block, for a note or another At-Etudes app">Copy chart</button>
    <button id="rfApplyBtn" data-control="rfApplyBtn" title="read the text below as the riff">Apply</button>
  </div>
  <textarea id="rfSrc" data-control="rfSrc" spellcheck="false" aria-label="the riff's file"></textarea>
  <div class="rf-say" id="rfSay" data-control="rfSay" role="status"></div>
  <div class="hint info">This is the riff's file, as text: what you see is what Save writes. Open takes a riff file, an old RiffRaft midi-loop block, or a note that holds one, and nothing in it is lost; it also takes a MIDI file from any music program (up to four parts and 64 bars come in, and it says what was left out). Save MIDI writes the riff as a MIDI file, a track per riff track with its instrument, level and pan. Type or paste here and press Apply to read it. Save writes an atchart file that every At-Etudes app opens: the chord changes in its chart, the notes in its midi-loop block. Copy block gives you the riff as a plain midi-loop block for a note; Copy chart gives just its chords, as a chart block any At-Etudes app reads. Open also takes a chart from Substitute Teacher or Multetudes: its chords come in as the riff's changes, a bar each. Audio brings in a sound file, or records one, and turns a section of it into a riff. Nothing is uploaded or stored in the browser; the file is yours.</div>`,

  styles: `
.rf-filebar{display:flex;gap:10px;float:right;margin:2px 0 0 10px}
.rf-filebar button{font:inherit;font-size:14.5px;padding:8px 18px;border:1px solid var(--line);border-radius:8px;background:var(--field,#fff);color:var(--ink);cursor:pointer}
.rf-filebar button.primary{background:var(--ink);border-color:var(--ink);color:var(--onink,#fff);font-weight:bold}
#rfSrc{display:block;width:100%;min-height:220px;margin-top:10px;padding:9px 10px;resize:vertical;
  font:12.5px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--ink);
  background:var(--card);border:1px solid var(--line);border-radius:8px}
.rf-say{font-size:12px;color:var(--gray);margin-top:6px;min-height:16px}
@media (max-width:600px){.rf-filebar{gap:8px;margin-bottom:14px}}`,

  mount(ctx) {
    const d = ctx.doc, byId = ctx.byId;
    const src = byId("rfSrc"), say = byId("rfSay");
    /* OPEN AND SAVE LIVE IN THE HEADER (the Recorder layout, Daniel 261226): the file's text stays in this card, shut until
     * asked for; its two everyday buttons move up beside the title, where every app keeps its page-wide actions */
    const head = d.querySelector("header");
    if (head) head.insertBefore(byId("rfFileBar"), head.firstChild);
    let riff = emptyRiff(), doc = null, name = "riff.atchart.md";

    /* a refusal reads in ink and bold, written on the line itself (no CSS rule waits on a state the page may never reach) */
    const tell = (msg, bad = false) => { say.textContent = msg; say.dataset.bad = bad ? "true" : "false";
      say.style.color = bad ? "var(--ink)" : ""; say.style.fontWeight = bad ? "600" : ""; };
    /* whatever riff was said last is the one shown, and the one saved */
    listenRiff(d, (r) => {
      riff = r;
      if (d.activeElement !== src) src.value = writeRiff(riff, doc);
      /* THE NOTEPAD SAVES THE RIFF WITH A NOTE (Daniel 261226: "this could also have a notepad"): the family notepad files
       * every card's settings from the configuration the page announces, so the riff is said there too — as its plain
       * file text (step 3: so each track's mix travels with it) — and a restored note's riff is read back through the engine */
      said = writeRiff(riff);
      announce(d, CONFIG_CHANGED, { riff: said, key: riff.key || null });
      ctx.changed();
    });
    let said = null;
    listen(d, CONFIG_CHANGED, (m) => {
      if (!m || typeof m.riff !== "string" || m.riff === said) return;
      const r = readRiff(m.riff);
      if (r.error) { tell(`That note's riff could not be read: ${r.error}`, true); return; }
      said = m.riff;
      setRiff(d, r.riff);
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
      if ((/^audio\//.test(f.type) || /\.(mp3|wav|m4a|aac|flac|ogg|webm)$/i.test(f.name)) && !/midi?$/i.test(f.type) && !/\.midi?$/i.test(f.name)) {
        announce(d, RIFF_AUDIO, { file: f }); e.target.value = ""; return;      // a sound: the Open audio page takes it
      }
      const fr = new d.defaultView.FileReader();
      fr.onload = () => {
        const bytes = new Uint8Array(fr.result);
        const base = f.name.replace(/(\.atchart)?\.(md|markdown|txt|midi?)$/i, "");
        if (isSmf(bytes)) {                                        // a MIDI file: read by the engine, said in its words
          const r = readSmf(bytes);
          if (r.error) { tell(r.error, true); return; }
          doc = null; setRiff(d, r.riff); src.value = writeRiff(r.riff, null);
          name = base + ".atchart.md";
          tell(`Read ${f.name}: ${r.said} Save writes it as a family file.`);
          return;
        }
        if (take(new d.defaultView.TextDecoder().decode(bytes), f.name)) name = base + ".atchart.md";
      };
      fr.readAsArrayBuffer(f);
      e.target.value = "";
    });
    byId("rfAudioBtn").addEventListener("click", () => announce(d, RIFF_AUDIO, { file: null }));
    /* a riff made from a sound is a new file under the sound's name; nothing of the file open before is written around it */
    listen(d, RIFF_FILE, (m) => { doc = null; name = `${m.name}.atchart.md`; src.value = writeRiff(riff, null); tell(m.said); });
    byId("rfMidBtn").addEventListener("click", () => {
      const w = d.defaultView, url = w.URL.createObjectURL(new w.Blob([writeSmf(riff)], { type: "audio/midi" }));
      const a = d.createElement("a"), mid = name.replace(/\.atchart\.md$/, "") + ".mid";
      a.href = url; a.download = mid; d.body.appendChild(a); a.click(); a.remove();
      w.setTimeout(() => w.URL.revokeObjectURL(url), 1000);
      tell(`Saved ${mid}.`);
    });
    byId("rfSaveBtn").addEventListener("click", () => {
      const text = writeRiff(riff, doc);
      const w = d.defaultView, url = w.URL.createObjectURL(new w.Blob([text], { type: "text/markdown" }));
      const a = d.createElement("a");
      a.href = url; a.download = name; d.body.appendChild(a); a.click(); a.remove();
      w.setTimeout(() => w.URL.revokeObjectURL(url), 1000);
      tell(`Saved ${name}.`);
    });
    byId("rfChartBtn").addEventListener("click", async () => {
      const block = chartBlockOf(riff), nav = d.defaultView.navigator;
      if (!riff.changes.length) { tell("The riff has no chords yet: type them in the strip above the roll.", true); return; }
      try { await nav.clipboard.writeText(block); tell("Copied the riff's chords as a chart block."); }
      catch { src.value = block; tell("The clipboard isn't available here, so the chart block is in the text box to copy by hand.", true); }
    });
    byId("rfCopyBtn").addEventListener("click", async () => {
      const block = riffToMidiLoopBlock(riff), nav = d.defaultView.navigator;
      try { await nav.clipboard.writeText(block); tell("Copied the riff as a midi-loop block."); }
      catch { src.value = block; tell("The clipboard isn't available here, so the block is in the text box to copy by hand. Apply reads it back.", true); }
    });
  },
};
