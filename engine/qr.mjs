/* qr.mjs — A QR CODE, FROM ITS TEXT (2026-12-24, Daniel: Focus journals as PDF and Word). Paper cannot be clicked, so a
 * printed étude carries its link as a code a phone reads. Written here because a saved page works offline and loads nothing
 * (charter §5): ISO/IEC 18004, byte mode, error correction L, the smallest version that holds the text, the mask the
 * standard's own penalty picks. Pure: text in, a square of booleans out. engine/tests/journal-paper.test.mjs holds codes that an
 * independent reader decoded. */

/* error correction L, by version 1–40: check words per block, and blocks */
const CHECK = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
const BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];

/** every module that is not a pattern, in words of 8 */
const rawWords = (v) => {
  let n = (16 * v + 128) * v + 64;
  if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; }
  return Math.floor(n / 8);
};
const dataWords = (v) => rawWords(v) - CHECK[v - 1] * BLOCKS[v - 1];

const times = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
const divisor = (n) => {
  const r = new Array(n).fill(0); r[n - 1] = 1; let root = 1;
  for (let i = 0; i < n; i++) { for (let k = 0; k < n; k++) { r[k] = times(r[k], root); if (k + 1 < n) r[k] ^= r[k + 1]; } root = times(root, 2); }
  return r;
};
const remainder = (data, div) => {
  const r = div.map(() => 0);
  for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= times(c, f); }); }
  return r;
};

/** text → { size, version, at(x, y) → dark? }; throws when it is longer than a code can hold */
export function qrOf(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1; while (v <= 40 && dataWords(v) * 8 < 4 + (v < 10 ? 8 : 16) + bytes.length * 8) v++;
  if (v > 40) throw new Error(`qr: ${bytes.length} bytes is more than a code holds`);
  const bits = [], put = (n, len) => { for (let i = len - 1; i >= 0; i--) bits.push((n >>> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); for (const b of bytes) put(b, 8);
  const cap = dataWords(v) * 8;
  put(0, Math.min(4, cap - bits.length)); put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
  const words = []; for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(""), 2));

  /* the blocks, each with its check words, interleaved */
  const nb = BLOCKS[v - 1], ec = CHECK[v - 1], raw = rawWords(v), short = nb - (raw % nb), len = Math.floor(raw / nb), div = divisor(ec), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) { const d = words.slice(k, k + len - ec + (i < short ? 0 : 1)); k += d.length; blocks.push({ d, e: remainder(d, div) }); }
  const all = [];
  for (let i = 0; i <= len - ec; i++) for (const b of blocks) if (i < b.d.length) all.push(b.d[i]);
  for (let i = 0; i < ec; i++) for (const b of blocks) all.push(b.e[i]);

  const n = v * 4 + 17, dark = Array.from({ length: n }, () => new Array(n).fill(false)), fixed = Array.from({ length: n }, () => new Array(n).fill(false));
  const set = (x, y, on) => { dark[y][x] = !!on; fixed[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]])
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, r = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < n && y >= 0 && y < n) set(x, y, r !== 2 && r !== 4);
    }
  const seats = [];
  if (v > 1) {
    const a = Math.floor(v / 7) + 2, step = v === 32 ? 26 : Math.ceil((n - 13) / (a * 2 - 2)) * 2;
    for (let i = 0, p = n - 7; i < a - 1; i++, p -= step) seats.unshift(p);
    seats.unshift(6);
  }
  const last = seats.length - 1;
  seats.forEach((cx, i) => seats.forEach((cy, k) => {
    if ((i === 0 && k === 0) || (i === 0 && k === last) || (i === last && k === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  const format = (mask) => {
    const data = (1 << 3) | mask; let rem = data;   // 01: level L
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const f = ((data << 10) | rem) ^ 0x5412, bit = (i) => (f >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
    set(8, n - 8, true);
  };
  format(0);
  if (v >= 7) {
    let rem = v; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const f = (v << 12) | rem;
    for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3), b = Math.floor(i / 3), on = (f >>> i) & 1; set(a, b, on); set(b, a, on); }
  }
  let i = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - k : k;
      if (!fixed[y][x] && i < all.length * 8) { dark[y][x] = !!((all[i >>> 3] >>> (7 - (i & 7))) & 1); i++; }
    }
  }
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
    (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
  const flip = (m) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y][x] && MASKS[m](x, y) === 0) dark[y][x] = !dark[y][x]; };
  let best = 0, least = Infinity;
  for (let m = 0; m < 8; m++) { flip(m); format(m); const p = penalty(dark, n); if (p < least) { least = p; best = m; } flip(m); }
  flip(best); format(best);
  return { size: n, version: v, at: (x, y) => dark[y][x] };
}

/** the standard's four penalties: long runs, 2×2 squares, finder look-alikes, and too much of one shade */
function penalty(g, n) {
  let p = 0, on = 0;
  for (const turn of [false, true]) for (let a = 0; a < n; a++) {
    let run = 0, was = null, line = "";
    for (let b = 0; b < n; b++) {
      const c = turn ? g[b][a] : g[a][b]; line += c ? "1" : "0";
      if (c === was) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { was = c; run = 1; }
    }
    for (const look of ["10111010000", "00001011101"]) for (let k = line.indexOf(look); k >= 0; k = line.indexOf(look, k + 1)) p += 40;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (g[y][x]) on++;
    if (x && y && g[y][x] === g[y][x - 1] && g[y][x] === g[y - 1][x] && g[y][x] === g[y - 1][x - 1]) p += 3;
  }
  return p + Math.floor(Math.abs((on * 20) / (n * n) - 10)) * 10;
}

/** the code as a drawing, { svg, w, h }, with the quiet edge a reader needs. Each square is 0.4 mm on paper, which a phone reads
 * from a hand's length, so a longer link makes a bigger code and never a finer one */
export function qrSvg(text) {
  const q = qrOf(text), n = q.size + 8, px = Math.max(76, Math.round(n * 1.5)); let d = "";
  for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.at(x, y)) { let w = 1; while (x + w < q.size && q.at(x + w, y)) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w - 1; }
  return { w: px, h: px, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>` };
}
