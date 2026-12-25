/* docx.mjs — A WORD FILE, FROM PRINTED BLOCKS (2026-12-24, Daniel: Focus journals as PDF and Word). The words are Word's own
 * words, in Word's own styles, so they can be edited and restyled; the chart is a table; each drawing is a picture with a
 * description. A .docx is a zip of XML, and both are written here: a saved page works offline and loads nothing (charter §5).
 * Pure: blocks (engine/paper.mjs) with each picture's PNG bytes in, the file's bytes out. */

const esc = (s) => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** [{ name, data }] → a zip, its files stored as they are */
export function zip(files) {
  const le = (n, w) => Array.from({ length: w }, (_, i) => (n >>> (8 * i)) & 255), parts = [], dir = []; let at = 0;
  const DAY = [0, 0, 0x21, 0];   // 1980-01-01, the format's zero: the same journal makes the same file
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), head = [20, 0, 0, 8, 0, 0, ...DAY, ...le(crc(f.data), 4), ...le(f.data.length, 4), ...le(f.data.length, 4), ...le(name.length, 2), 0, 0];
    dir.push(Uint8Array.from([0x50, 0x4b, 1, 2, 20, 0, ...head, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...le(at, 4), ...name]));
    parts.push(Uint8Array.from([0x50, 0x4b, 3, 4, ...head, ...name]), f.data); at += 30 + name.length + f.data.length;
  }
  const size = dir.reduce((n, x) => n + x.length, 0);
  const all = [...parts, ...dir, Uint8Array.from([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...le(files.length, 2), ...le(files.length, 2), ...le(size, 4), ...le(at, 4), 0, 0])];
  const out = new Uint8Array(all.reduce((n, x) => n + x.length, 0)); let i = 0;
  for (const x of all) { out.set(x, i); i += x.length; }
  return out;
}

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const EMU = 9525;   // to a pixel, 96 to the inch

const style = (id, name, { p = "", r = "", based = "Normal", next = "Normal", type = "paragraph" } = {}) =>
  `<w:style w:type="${type}" w:styleId="${id}"${id === "Normal" ? ' w:default="1"' : ""}><w:name w:val="${name}"/>${id === "Normal" || type !== "paragraph" ? "" : `<w:basedOn w:val="${based}"/><w:next w:val="${next}"/>`}<w:qFormat/>${p ? `<w:pPr>${p}</w:pPr>` : ""}${r ? `<w:rPr>${r}</w:rPr>` : ""}</w:style>`;
const heading = (n, half, before) => style(`Heading${n}`, `heading ${n}`, { p: `<w:keepNext/><w:keepLines/><w:spacing w:before="${before}" w:after="100" w:line="240" w:lineRule="auto"/><w:outlineLvl w:val="${n - 1}"/>`, r: `<w:b/><w:sz w:val="${half}"/>` });
const styles = (face) => `${XML}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${face}" w:hAnsi="${face}" w:cs="${face}" w:eastAsia="${face}"/><w:sz w:val="22"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault></w:docDefaults>`
  + style("Normal", "Normal", { p: '<w:spacing w:after="140" w:line="300" w:lineRule="auto"/>' })
  + style("Title", "Title", { p: '<w:keepNext/><w:spacing w:after="200" w:line="240" w:lineRule="auto"/>', r: '<w:b/><w:sz w:val="48"/>' })
  + heading(1, 36, 400) + heading(2, 28, 320) + heading(3, 24, 240) + heading(4, 22, 200)
  + style("Quote", "Quote", { p: '<w:pBdr><w:left w:val="single" w:sz="12" w:space="10" w:color="B9B9BF"/></w:pBdr><w:ind w:left="300"/>', r: '<w:color w:val="55555C"/>' })
  + style("Figure", "Figure", { p: '<w:spacing w:before="100" w:after="140" w:line="240" w:lineRule="auto"/>' })
  + style("Small", "Small text", { p: '<w:spacing w:after="140" w:line="260" w:lineRule="auto"/>', r: '<w:color w:val="55555C"/><w:sz w:val="18"/>' })
  + style("Code", "Code", { p: '<w:spacing w:after="140" w:line="240" w:lineRule="auto"/>', r: '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/><w:sz w:val="18"/>' })
  + style("ListParagraph", "List Paragraph", { p: '<w:spacing w:after="60"/>', next: "ListParagraph" })
  + style("Hyperlink", "Hyperlink", { type: "character", r: '<w:color w:val="1F4E9E"/><w:u w:val="single"/>' })
  + "</w:styles>";

const level = (i, ordered) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${ordered ? (i ? "lowerLetter" : "decimal") : "bullet"}"/><w:lvlText w:val="${ordered ? `%${i + 1}.` : i ? "–" : "•"}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${420 * (i + 1)}" w:hanging="320"/></w:pPr></w:lvl>`;

/** blocks → the file. A picture is { png, w, h, alt }, w and h in 96ths of an inch */
export function toDocx(blocks, { title = "Journal", face = "Georgia" } = {}) {
  const rels = [], media = [], lists = []; let ids = 0;
  const rel = (type, target, out) => { const id = `rId${rels.length + 10}`; rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${esc(target)}"${out ? ' TargetMode="External"' : ""}/>`); return id; };
  const text = (r) => (r.br ? "<w:r><w:br/></w:r>" : `<w:r>${r.b || r.i || r.c || r.href || r.gray ? `<w:rPr>${r.href ? '<w:rStyle w:val="Hyperlink"/>' : ""}${r.c ? '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/>' : ""}${r.b ? "<w:b/>" : ""}${r.i ? "<w:i/>" : ""}${r.gray ? '<w:color w:val="73737A"/><w:sz w:val="16"/>' : ""}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(r.t)}</w:t></w:r>`);
  const runs = (rs) => rs.map((r) => (r.href ? `<w:hyperlink r:id="${rel("hyperlink", r.href, true)}">${text(r)}</w:hyperlink>` : text(r))).join("");
  const para = (st, inner, extra = "") => `<w:p><w:pPr>${st ? `<w:pStyle w:val="${st}"/>` : ""}${extra}</w:pPr>${inner}</w:p>`;
  const picture = (p) => {
    const n = ++ids, name = `image${n}.png`; media.push({ name: `word/media/${name}`, data: p.png });
    const ext = `cx="${Math.round(p.w * EMU)}" cy="${Math.round(p.h * EMU)}"`;
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent ${ext}/><wp:docPr id="${n}" name="Picture ${n}" descr="${esc(p.alt)}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="${name}" descr="${esc(p.alt)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rel("image", `media/${name}`)}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${ext}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  };
  const edge = (side, on) => `<w:${side} w:val="${on ? "single" : "nil"}"${on ? ' w:sz="6" w:space="0" w:color="73737A"' : ""}/>`;
  const chart = (rows) => `<w:tbl><w:tblPr><w:tblW w:w="10080" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${'<w:gridCol w:w="2520"/>'.repeat(4)}</w:tblGrid>${rows.map((bars) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${[0, 1, 2, 3].map((i) => { const b = bars[i];
    return `<w:tc><w:tcPr><w:tcW w:w="2520" w:type="dxa"/><w:tcBorders>${edge("left", b)}${edge("right", b)}</w:tcBorders></w:tcPr>${para("Figure", b ? runs([{ t: `${b.n}  `, gray: true }, ...b.chords.flatMap((c, k) => [{ t: k ? "   " : "" }, { t: c.symbol, b: true }, ...(c.roman ? [{ t: ` ${c.roman}`, gray: true }] : [])])]) : "")}</w:tc>`; }).join("")}</w:tr>`).join("")}</w:tbl>${para("Figure", "")}`;
  let was = null;
  const body = blocks.map((b, i) => {
    const li = b.k === "li"; if (!li) was = null;
    if (b.k === "title") return para("Title", runs(b.runs));
    if (b.k === "h") return para(`Heading${b.level}`, runs(b.runs));
    if (b.k === "p") return para("", runs(b.runs), blocks[i + 1] && blocks[i + 1].k === "play" ? "<w:keepNext/>" : "");
    if (b.k === "quote") return para("Quote", runs(b.runs));
    if (b.k === "small") return para("Small", runs(b.runs));
    if (b.k === "code") return para("Code", runs(b.text.split("\n").flatMap((t, k) => (k ? [{ br: true }, { t }] : [{ t }]))));
    if (b.k === "rule") return para("", "", '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="B9B9BF"/></w:pBdr>');
    if (b.k === "chart") return chart(b.rows);
    if (b.k === "art") return para("Figure", b.pics.map(picture).join('<w:r><w:t xml:space="preserve"> </w:t></w:r>'));
    if (b.k === "play") return para("Small", (b.code ? picture(b.code) + runs([{ t: "  " }]) : "") + runs([{ t: b.plays ? "Play this étude: " : "" }, { t: b.text, href: b.url }, ...(b.plays ? [] : [{ t: " (it opens with its own starting settings)" }])]), '<w:textAlignment w:val="center"/>');
    if (li) {
      if (!was || (b.deep === 0 && was.ordered !== b.ordered)) { was = { ordered: b.ordered }; lists.push({ ordered: b.ordered, n: b.n }); }
      return para("ListParagraph", runs(b.runs), `<w:numPr><w:ilvl w:val="${b.deep}"/><w:numId w:val="${lists.length}"/></w:numPr>`);
    }
    throw new Error(`docx: no way to write a ${b.k}`);
  }).join("");
  const doc = `${XML}<w:document ${NS}><w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="560" w:footer="560" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const foot = `${XML}<w:ftr ${NS}><w:p><w:pPr><w:pStyle w:val="Small"/><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`;
  const numbering = `${XML}<w:numbering ${NS}>${lists.map((l, i) => `<w:abstractNum w:abstractNumId="${i}"><w:multiLevelType w:val="multilevel"/>${level(0, l.ordered)}${level(1, l.ordered)}</w:abstractNum>`).join("")}${lists.map((l, i) => `<w:num w:numId="${i + 1}"><w:abstractNumId w:val="${i}"/>${l.ordered && l.n !== 1 ? `<w:lvlOverride w:ilvl="0"><w:startOverride w:val="${l.n}"/></w:lvlOverride>` : ""}</w:num>`).join("")}</w:numbering>`;
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006";
  const T = "application/vnd.openxmlformats-officedocument.wordprocessingml";
  const file = (name, s) => ({ name, data: new TextEncoder().encode(s) });
  return zip([
    file("[Content_Types].xml", `${XML}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="${T}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${T}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${T}.numbering+xml"/><Override PartName="/word/footer1.xml" ContentType="${T}.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`),
    file("_rels/.rels", `${XML}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="${P}/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`),
    file("docProps/core.xml", `${XML}<cp:coreProperties xmlns:cp="${P}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(title)}</dc:title></cp:coreProperties>`),
    file("word/document.xml", doc), file("word/styles.xml", styles(face)), file("word/numbering.xml", numbering), file("word/footer1.xml", foot),
    file("word/_rels/document.xml.rels", `${XML}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${R}/numbering" Target="numbering.xml"/><Relationship Id="rId3" Type="${R}/footer" Target="footer1.xml"/>${rels.join("")}</Relationships>`),
    ...media]);
}
