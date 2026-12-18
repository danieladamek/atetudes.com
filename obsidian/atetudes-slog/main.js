/* At-Etudes Slog — an Obsidian plugin that sends a note to the At-Etudes Sitebuilder as a Slog post (Daniel, 2026-12-18).
 *
 * It is deliberately thin. The Sitebuilder (AtEtudes/_editor/editor.py, http://localhost:8030) turns the note into the post,
 * through tools/slog_post.py, the one writer, so a post made here is the same as one written in the Sitebuilder. This
 * plugin only gathers the note, its properties and its pictures, shows what the Sitebuilder found, and asks it to save
 * the post or publish it to staging. It never pushes anything live: Go live stays a button in the Sitebuilder.
 *
 * Plain JavaScript, no build step: copy this folder into <vault>/.obsidian/plugins/atetudes-slog/ and turn it on.
 */
"use strict";
const { Plugin, Modal, Notice, Setting, PluginSettingTab, TFile, requestUrl, setIcon } = require("obsidian");

const DEFAULTS = {
  sitebuilder: "http://localhost:8030",
  // the AtEtudes folder, relative to the vault (it lives inside Block Universe); used only to start the Sitebuilder
  atetudesFolder: "6. Agent Assisted Projects/🧪 R&D Portfolio/AtEtudes",
};
const PICTURE = /\.(png|jpe?g|webp|gif)$/i;

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function asList(v) {
  if (!v) return [];
  if (Array.isArray(v)) return v.map(String).map((t) => t.replace(/^#/, "").trim()).filter(Boolean);
  return String(v).split(/[,\s]+/).map((t) => t.replace(/^#/, "").trim()).filter(Boolean);
}
function asDate(v) {
  if (!v) return "";
  const m = String(v).match(/^\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : "";
}
function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

module.exports = class AtEtudesSlog extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    this.addRibbonIcon("send", "Publish to the Slog", () => this.open());
    this.addCommand({
      id: "publish-to-slog",
      name: "Publish this note to the Slog…",
      checkCallback: (checking) => {
        const f = this.app.workspace.getActiveFile();
        if (!f || f.extension !== "md") return false;
        if (!checking) this.open(f);
        return true;
      },
    });
    this.registerEvent(this.app.workspace.on("file-menu", (menu, file) => {
      if (file instanceof TFile && file.extension === "md")
        menu.addItem((i) => i.setTitle("Publish to the Slog…").setIcon("send").onClick(() => this.open(file)));
    }));
    this.addSettingTab(new SlogSettings(this.app, this));
  }

  open(file) {
    file = file || this.app.workspace.getActiveFile();
    if (!file || file.extension !== "md") { new Notice("Open the note you want to publish first."); return; }
    new SlogModal(this.app, this, file).open();
  }

  /* ---- talking to the Sitebuilder */
  async api(name, body) {
    const url = this.settings.sitebuilder.replace(/\/$/, "") + "/__editor/api/" + name;
    const r = body === undefined
      ? await requestUrl({ url, method: "GET", throw: false })
      : await requestUrl({ url, method: "POST", throw: false, contentType: "application/json",
          headers: { "X-LOF-Editor": "1" }, body: JSON.stringify(body) });
    if (r.status !== 200) throw new Error(`the Sitebuilder answered ${r.status}`);
    return r.json;
  }
  async running() {
    try { await this.api("status"); return true; } catch (e) { return false; }
  }
  startSitebuilder() {
    const path = require("path"), fs = require("fs");
    const base = this.app.vault.adapter.getBasePath ? this.app.vault.adapter.getBasePath() : "";
    const cmd = path.isAbsolute(this.settings.atetudesFolder) ? path.join(this.settings.atetudesFolder, "edit.command")
      : path.join(base, this.settings.atetudesFolder, "edit.command");
    if (!fs.existsSync(cmd)) { new Notice("edit.command was not found at " + cmd + ". Set the AtEtudes folder in this plugin's settings."); return false; }
    require("child_process").execFile("open", [cmd]);   // the same as double-clicking it: a Terminal window runs the Sitebuilder
    return true;
  }

  /* ---- reading the note */
  async gather(file, fields) {
    const cache = this.app.metadataCache.getFileCache(file) || {};
    const fm = cache.frontmatter || {};
    let text = await this.app.vault.read(file);
    if (cache.frontmatterPosition) text = text.slice(cache.frontmatterPosition.end.offset).replace(/^\n/, "");
    const files = {}, missing = [];
    const names = [];
    for (const m of text.matchAll(/!\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g)) names.push(m[1].trim());
    for (const m of text.matchAll(/!\[[^\]]*\]\(<?([^)>]+?)>?\)/g)) if (!/^(https?:|\/)/.test(m[1])) names.push(decodeURIComponent(m[1].trim()));
    for (const name of names) {
      if (!PICTURE.test(name)) continue;
      const f = this.app.metadataCache.getFirstLinkpathDest(name, file.path);
      if (!f) { missing.push(name); continue; }
      files[name.split("/").pop()] = toBase64(await this.app.vault.readBinary(f));
    }
    return {
      body: {
        title: fields.title, slug: fields.slug, date: fields.date, description: fields.description, tags: fields.tags,
        listed: fields.listed, markdown: text, files, from: "obsidian", note_id: fields.noteId,
      },
      missing, fm,
    };
  }
};

class SlogModal extends Modal {
  constructor(app, plugin, file) {
    super(app);
    this.plugin = plugin;
    this.file = file;
    const fm = (app.metadataCache.getFileCache(file) || {}).frontmatter || {};
    this.fixedSlug = fm.slug ? String(fm.slug) : "";
    this.fields = {
      title: String(fm.title || file.basename),
      slug: this.fixedSlug,
      date: asDate(fm.date) || today(),
      description: String(fm.description || ""),
      tags: asList(fm.tags),
      listed: fm.listed === false ? false : true,
      noteId: String(fm["slog-id"] || (Date.now().toString(36) + Math.random().toString(36).slice(2, 8))),
    };
    this.replaceEdits = false;
  }

  onOpen() {
    this.modalEl.addClass("atetudes-slog");
    this.titleEl.setText("Publish to the Slog");
    this.render();
    this.check();
  }

  render() {
    const c = this.contentEl;
    c.empty();
    c.createEl("p", { cls: "ae-sub", text: "Sends this note to the At-Etudes Sitebuilder on this Mac. Nothing goes live from here." });
    const f = this.fields;
    new Setting(c).setName("Title").addText((t) => t.setValue(f.title).onChange((v) => { f.title = v; this.later(); }));
    const addr = new Setting(c).setName("Address");
    if (this.fixedSlug) addr.setDesc(`atetudes.com/blog/${this.fixedSlug}/ — set when it was first sent; published addresses are permanent.`);
    else addr.setDesc("Made from the title unless you type one. Fixed once it is first sent.")
      .addText((t) => t.setPlaceholder("from the title").setValue(f.slug).onChange((v) => { f.slug = v.trim(); this.later(); }));
    new Setting(c).setName("Date").addText((t) => { t.inputEl.type = "date"; t.setValue(f.date).onChange((v) => { f.date = v; }); });
    new Setting(c).setName("Description").setDesc("For the Slog page and the feed. Left empty, the opening words are used.")
      .addTextArea((t) => t.setValue(f.description).onChange((v) => { f.description = v; this.later(); }));
    new Setting(c).setName("Tags").addText((t) => t.setValue(f.tags.join(", ")).onChange((v) => { f.tags = asList(v); }));
    new Setting(c).setName("Listed").setDesc("On the Slog page, in the feed and in search. Off: only its address finds it.")
      .addToggle((t) => t.setValue(f.listed).onChange((v) => { f.listed = v; }));
    this.reportEl = c.createDiv({ cls: "ae-report" });
    const buttons = c.createDiv({ cls: "ae-buttons" });
    buttons.createEl("button", { text: "Cancel" }).onclick = () => this.close();
    this.previewBtn = buttons.createEl("button", { text: "Preview in the Sitebuilder" });
    this.previewBtn.onclick = () => this.send(false);
    this.publishBtn = buttons.createEl("button", { text: "Publish to staging", cls: "mod-cta" });
    this.publishBtn.onclick = () => this.send(true);
    c.createEl("p", { cls: "ae-foot", text: "Go live stays a button in the Sitebuilder, after GitHub's checks pass on staging." });
  }

  later() { clearTimeout(this.timer); this.timer = setTimeout(() => this.check(), 700); }

  line(cls, text) { return this.reportEl.createDiv({ cls: "ae-line " + cls, text }); }

  busy(on, what) {
    this.previewBtn.disabled = this.publishBtn.disabled = on || this.blocked;
    if (on) { this.reportEl.empty(); this.line("ae-wait", what); }
  }

  async check() {
    this.reportEl.empty();
    if (!(await this.plugin.running())) {
      this.blocked = true;
      this.line("ae-warn", "! The Sitebuilder isn't running.");
      const b = this.reportEl.createEl("button", { text: "Start the Sitebuilder" });
      b.onclick = async () => {
        if (!this.plugin.startSitebuilder()) return;
        this.reportEl.empty(); this.line("ae-wait", "Starting the Sitebuilder…");
        for (let i = 0; i < 30; i++) { await new Promise((r) => setTimeout(r, 1000)); if (await this.plugin.running()) break; }
        this.check();
      };
      this.busy(false);
      return;
    }
    this.blocked = false;
    let g;
    try { g = await this.plugin.gather(this.file, this.fields); } catch (e) { this.line("ae-bad", "✗ " + e.message); return; }
    for (const m of g.missing) this.line("ae-bad", `✗ The picture ${m} isn't in the vault.`);
    let r;
    try { r = await this.plugin.api("slog_preview", g.body); } catch (e) { this.line("ae-bad", "✗ " + e.message); return; }
    this.reportEl.empty();
    this.show(r, g.missing.length > 0);
  }

  show(r, missing) {
    if (!r.ok) { this.line("ae-bad", "✗ " + r.message); this.blocked = true; this.busy(false); return; }
    const rp = r.report;
    this.line("ae-info", `atetudes.com${r.url}` + (r.live ? " · live now: sending updates the live post once you Go live" : r.exists ? " · already in the Sitebuilder" : ""));
    const pics = rp.pictures.length, et = rp.etudes.length;
    this.line("ae-ok", `✓ ${pics} picture${pics === 1 ? "" : "s"}` + (pics ? ` (${rp.pictures.map((p) => p.name).join(", ")})` : ""));
    if (et) this.line(rp.problems.some((x) => x.startsWith("Étude")) ? "ae-bad" : "ae-ok",
      `${rp.problems.some((x) => x.startsWith("Étude")) ? "✗" : "✓"} ${et} étude${et === 1 ? "" : "s"} (${rp.etudes.join(", ")}) — the player's own check`);
    if (rp.links) this.line("ae-ok", `✓ ${rp.links} link${rp.links === 1 ? "" : "s"} within the site`);
    if (r.description_made) this.line("ae-info", `Description from the opening words: “${r.description}”`);
    for (const x of rp.problems) this.line("ae-bad", "✗ " + x);
    for (const x of rp.notes) this.line("ae-warn", "! " + x);
    if (r.edited_here) {
      const row = this.line("ae-warn", "");
      const cb = row.createEl("input", { type: "checkbox" });
      row.createSpan({ text: " This post was changed in the Sitebuilder since. Sending replaces those changes with this note." });
      cb.onchange = () => { this.replaceEdits = cb.checked; };
    }
    this.blocked = missing || rp.problems.length > 0;
    this.busy(false);
  }

  async send(publish) {
    this.busy(true, publish ? "Saving, then publishing to staging (the checks take a minute)…" : "Saving in the Sitebuilder…");
    try {
      const g = await this.plugin.gather(this.file, this.fields);
      g.body.replace_edits = this.replaceEdits;
      const r = await this.plugin.api("slog_save", g.body);
      if (!r.ok) { this.reportEl.empty(); this.line("ae-bad", "✗ " + r.message); this.busy(false); return; }
      await this.app.fileManager.processFrontMatter(this.file, (fm) => {
        fm.slug = r.slug;
        fm["slog-id"] = this.fields.noteId;
        if (!fm.date) fm.date = r.date;
      });
      const at = this.plugin.settings.sitebuilder.replace(/\/$/, "") + r.url;
      if (!publish) {
        window.open(at);
        new Notice("Saved in the Sitebuilder. It opens in your browser: Publish to staging from there or from here.");
        this.close();
        return;
      }
      const p = await this.plugin.api("publish", { note: "Slog: " + this.fields.title + " (from Obsidian)" });
      this.reportEl.empty();
      if (!p.ok) {
        this.line("ae-bad", "✗ Saved in the Sitebuilder, but not published: " + p.message);
        this.line("ae-info", "Open the Sitebuilder and press Check to see what needs fixing.");
        this.busy(false);
        return;
      }
      new Notice("Published to staging. Go live in the Sitebuilder when GitHub's checks pass.");
      this.line("ae-ok", "✓ Published to staging. GitHub is running every check on it now.");
      this.line("ae-info", "Go live is in the Sitebuilder: " + at);
      this.busy(false);
      this.publishBtn.disabled = true;
    } catch (e) {
      this.reportEl.empty(); this.line("ae-bad", "✗ " + e.message); this.busy(false);
    }
  }

  onClose() { clearTimeout(this.timer); this.contentEl.empty(); }
}

class SlogSettings extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const c = this.containerEl;
    c.empty();
    new Setting(c).setName("Sitebuilder address").setDesc("Where the At-Etudes Sitebuilder answers on this Mac.")
      .addText((t) => t.setValue(this.plugin.settings.sitebuilder).onChange(async (v) => { this.plugin.settings.sitebuilder = v.trim(); await this.plugin.saveData(this.plugin.settings); }));
    new Setting(c).setName("AtEtudes folder").setDesc("Relative to this vault, or a full path. Used only to start the Sitebuilder (its edit.command).")
      .addText((t) => t.setValue(this.plugin.settings.atetudesFolder).onChange(async (v) => { this.plugin.settings.atetudesFolder = v.trim(); await this.plugin.saveData(this.plugin.settings); }));
  }
}
