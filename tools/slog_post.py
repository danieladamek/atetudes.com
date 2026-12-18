#!/usr/bin/env python3
"""slog_post.py — a Slog post from Markdown: THE SLOG DESK's one writer (Daniel, 2026-12-18). Stdlib only.

A post's source is Markdown, the way Daniel drafts in Obsidian. It is kept, unpublished, in slog/<slug>.md beside the
site (never uploaded), and the page site/blog/<slug>/index.html is written from it, never typed. The Obsidian plugin
(obsidian/atetudes-slog) and the Sitebuilder's post writer both come through here, so a post is the same either way.

THE DIALECT is what Daniel writes in Obsidian, and nothing else is guessed at: a block the converter does not know is an
ERROR that names the line, never a silent drop.
  ## / ### headings (a leading # Title equal to the post's title is dropped; any other # is a section)
  paragraphs (a single line break is a line break, as Obsidian shows it) · **bold** *italic* ~~struck~~ `code`
  [text](address) · <https://…> · lists (- * + 1.), nested by indent · > quotes and > [!callouts] · --- rules
  pictures: ![[Pasted image.png|description]] or ![description](file) on a line of their own
  études: an ```etude block (Copy note block), a pasted player (Copy embed code), or a "Play this étude" link on a
  line of its own. Each becomes tools/etude_embed.py's markup; whether it plays is the player's own playable(), asked
  of the page by tools/check_site.py. An étude's notes are never read or written here (Spec §7.1, charter §6).

    python3 tools/slog_post.py --selftest
"""
import html
import json
import re
import unicodedata
from datetime import date as Date
from pathlib import Path
from urllib.parse import unquote

REPO = Path(__file__).resolve().parent.parent
SITE = REPO / "site"
SOURCES = REPO / "slog"
BASE = "https://atetudes.com"
MONTHS = ("January February March April May June July August September October November December").split()
BODY = re.compile(r"(<!-- POST BODY -->).*?(<!-- /POST BODY -->)", re.S)
ETUDE_IN = re.compile(r"(?:/embed/([a-z0-9-]+)/|/studies/([a-z0-9-]+)/study\.html)#etude=([^\"'\s<>)]+)")
PICTURE_EXT = (".png", ".jpg", ".jpeg", ".webp", ".gif")


class Refused(ValueError):
    """the note holds something the Slog cannot carry; the message names it"""


# ------------------------------------------------------------------ small things
def slugify(text):
    s = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:80].rstrip("-")


def long_date(d):
    return f"{MONTHS[d.month - 1]} {d.day}, {d.year}"


def text_of(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s))).strip()


def picture_size(raw):
    """(width, height) read from the picture's own bytes, or None"""
    if raw.startswith(b"\x89PNG\r\n\x1a\n") and raw[12:16] == b"IHDR":
        return int.from_bytes(raw[16:20], "big"), int.from_bytes(raw[20:24], "big")
    if raw.startswith(b"GIF8"):
        return int.from_bytes(raw[6:8], "little"), int.from_bytes(raw[8:10], "little")
    if raw.startswith(b"RIFF") and raw[8:12] == b"WEBP":
        kind = raw[12:16]
        if kind == b"VP8X":
            return 1 + int.from_bytes(raw[24:27], "little"), 1 + int.from_bytes(raw[27:30], "little")
        if kind == b"VP8 ":
            return int.from_bytes(raw[26:28], "little") & 0x3FFF, int.from_bytes(raw[28:30], "little") & 0x3FFF
        if kind == b"VP8L":
            b = raw[21:25]
            return 1 + (((b[1] & 0x3F) << 8) | b[0]), 1 + (((b[3] & 0xF) << 10) | (b[2] << 2) | ((b[1] & 0xC0) >> 6))
    if raw.startswith(b"\xff\xd8"):
        i = 2
        while i + 9 < len(raw):
            if raw[i] != 0xFF:
                i += 1
                continue
            marker = raw[i + 1]
            if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
                i += 2
                continue
            seg = int.from_bytes(raw[i + 2:i + 4], "big")
            if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
                return int.from_bytes(raw[i + 7:i + 9], "big"), int.from_bytes(raw[i + 5:i + 7], "big")
            i += 2 + seg
    return None


# ------------------------------------------------------------------ the source file: front matter + Markdown
def read_source(text):
    """slog/<slug>.md → (meta dict, markdown). Front matter values are JSON (which YAML also reads)."""
    m = re.match(r"---\n(.*?)\n---\n?", text, re.S)
    meta = {}
    if m:
        for ln in m.group(1).splitlines():
            k, sep, v = ln.partition(":")
            if sep and k.strip():
                v = v.strip()
                try:
                    meta[k.strip()] = json.loads(v)
                except ValueError:
                    meta[k.strip()] = v
        text = text[m.end():]
    return meta, text


def write_source(meta, markdown):
    keys = ["title", "slug", "date", "description", "tags", "listed", "from", "note_id", "hash"]
    rows = [f"{k}: {json.dumps(meta[k], ensure_ascii=False)}" for k in keys if k in meta]
    return "---\n" + "\n".join(rows) + "\n---\n" + markdown.strip() + "\n"


# ------------------------------------------------------------------ inline Markdown
def inline(s, ctx):
    """one run of inline Markdown → HTML (escaped)"""
    keep = []

    def stash(h):
        keep.append(h)
        return f"\x00{len(keep) - 1}\x00"

    s = re.sub(r"`([^`]+)`", lambda m: stash(f"<code>{html.escape(m.group(1), quote=False)}</code>"), s)
    s = re.sub(r"<(https?://[^>\s]+)>", lambda m: stash(link(m.group(1), html.escape(m.group(1), quote=False), ctx)), s)
    if re.search(r"!\[\[|!\[[^\]]*\]\(", s):
        raise Refused(f"line {ctx['line']}: a picture inside a sentence. Put each picture on a line of its own")

    def wiki(m):
        target, _, label = m.group(1).partition("|")
        ctx["notes"].append(f"line {ctx['line']}: the note link [[{m.group(1)}]] became plain text: other notes aren't on the site")
        return label or target.split("#")[0]
    s = re.sub(r"\[\[([^\]]+)\]\]", wiki, s)
    s = re.sub(r"\[([^\]]+)\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)",
               lambda m: stash(link(m.group(2), inline(m.group(1), ctx), ctx)), s)
    s = html.escape(s, quote=False)
    s = re.sub(r"\*\*(.+?)\*\*|__(.+?)__", lambda m: f"<strong>{m.group(1) or m.group(2)}</strong>", s)
    s = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?!\*)|(?<![\w_])_(?!\s)(.+?)(?<!\s)_(?![\w_])",
               lambda m: f"<em>{m.group(1) or m.group(2)}</em>", s)
    s = re.sub(r"~~(.+?)~~", r"<del>\1</del>", s)
    if "==" in s and re.search(r"==\S.*?\S==", s):
        ctx["notes"].append(f"line {ctx['line']}: ==highlight== marks were dropped; the Slog has no highlighter")
        s = re.sub(r"==(\S.*?\S)==", r"\1", s)
    return re.sub(r"\x00(\d+)\x00", lambda m: keep[int(m.group(1))], s)


def link(href, label_html, ctx):
    href = html.unescape(href)
    if re.match(r"https?://(www\.)?atetudes\.com(/|$)", href):
        href = re.sub(r"^https?://(www\.)?atetudes\.com", "", href) or "/"
    if href.startswith("/"):
        ctx["links"].append(href)
        return f'<a href="{html.escape(href)}">{label_html}</a>'
    if href.startswith(("http://", "https://", "mailto:")):
        ctx["outside"] += 1
        return f'<a href="{html.escape(href)}" target="_blank" rel="noopener">{label_html}</a>'
    raise Refused(f"line {ctx['line']}: the link “{href}” goes nowhere on the web. Use a full address (https://…) "
                  "or an atetudes.com address")


# ------------------------------------------------------------------ blocks
def convert(markdown, *, title="", picture=None, etude=None):
    """Markdown → (body HTML, report). picture(name, alt, line) → (src, width, height); etude(block) → markup.
    report: {"pictures": [...], "etudes": [apps], "links": [site paths], "outside": n, "notes": [warnings]}"""
    if etude is None:
        import etude_embed
        etude = etude_embed.markup
    ctx = {"line": 0, "links": [], "outside": 0, "notes": [], "pictures": [], "etudes": [], "etude_lines": []}
    lines = markdown.replace("\r\n", "\n").replace("\t", "    ").split("\n")
    out, ids, i, first = [], set(), 0, True

    def heading_id(text):
        base = slugify(text_of(text)) or "section"
        hid, n = base, 2
        while hid in ids:
            hid, n = f"{base}-{n}", n + 1
        ids.add(hid)
        return hid

    def add_etude(block, a, b):
        ctx["etude_lines"].append((a, b, block.strip()))   # lines a..b-1 of the note: the source keeps a plain etude block
        m = re.search(r"^app:[ \t]*([a-z0-9-]+)[ \t]*$", block, re.M)
        if not m:
            raise Refused(f"line {ctx['line']}: an étude without an app: line, so no player can be named")
        ctx["etudes"].append(m.group(1))
        out.append(etude(block))

    while i < len(lines):
        raw = lines[i]
        ln = raw.strip()
        ctx["line"] = i + 1
        if not ln or re.fullmatch(r"%%.*%%", ln):
            i += 1
            continue
        if ln.startswith("%%"):                                         # an Obsidian comment: never published
            i += 1
            while i < len(lines) and "%%" not in lines[i]:
                i += 1
            i += 1
            continue
        fence = re.match(r"^(`{3,}|~{3,})\s*([\w-]*)", ln)
        if fence:
            mark, lang, body, top = fence.group(1), fence.group(2).lower(), [], i
            i += 1
            while i < len(lines) and not lines[i].strip().startswith(mark):
                body.append(lines[i])
                i += 1
            if i >= len(lines):
                raise Refused(f"line {ctx['line']}: a ``` block is never closed")
            i += 1
            if lang == "etude":
                add_etude("\n".join(body).strip(), top, i)
            else:
                out.append(f"<pre><code>{html.escape(chr(10).join(body), quote=False)}</code></pre>")
            first = False
            continue
        if ln.startswith("<"):                                          # pasted HTML: only a player of an étude
            block, top = [ln], i
            i += 1
            while i < len(lines) and lines[i].strip():
                block.append(lines[i].strip())
                i += 1
            joined = " ".join(block)
            m = ETUDE_IN.search(joined)
            if m and re.match(r"<(div|iframe)\b", joined, re.I):
                add_etude(unquote(m.group(3)), top, i)
                first = False
                continue
            raise Refused(f"line {ctx['line']}: pasted HTML ({joined[:60]}…). The Slog carries études from an app's Copy "
                          "embed code, but no other HTML")
        m = re.match(r"^(#{1,6})\s+(.*?)\s*#*$", ln)
        if m:
            level, text = len(m.group(1)), m.group(2)
            i += 1
            if level == 1 and first and text_of(text).casefold() == text_of(title).casefold():
                first = False
                continue                                                # the title, already the page's <h1>
            tag = "h2" if level <= 2 else "h3"
            h = inline(text, ctx)
            out.append(f'<{tag} id="{heading_id(h)}">{h}</{tag}>')
            first = False
            continue
        if re.fullmatch(r"(\*\s*){3,}|(-\s*){3,}|(_\s*){3,}", ln):
            out.append("<hr>")
            i += 1
            continue
        m = re.fullmatch(r"!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]|!\[([^\]]*)\]\(<?([^)>]+?)>?\)", ln)
        if m:
            name = m.group(1) or unquote(m.group(4))
            alt = (m.group(2) if m.group(1) else m.group(3)) or ""
            if re.fullmatch(r"\d+(x\d+)?", alt.strip()):
                alt = ""                                                # ![[x.png|300]] is Obsidian's width, not words
            if not name.lower().endswith(PICTURE_EXT):
                raise Refused(f"line {ctx['line']}: “{name}” is embedded, but only pictures can be (PNG, JPG, WebP, GIF)")
            if picture is None:
                raise Refused(f"line {ctx['line']}: a picture, but nothing to read it from")
            src, w, h = picture(name, alt.strip(), ctx["line"])
            ctx["pictures"].append({"name": name, "src": src, "alt": alt.strip()})
            if not alt.strip():
                ctx["notes"].append(f"line {ctx['line']}: the picture {name} has no description. Write one after a bar: "
                                    f"![[{name}|what it shows]]")
            out.append(f'<p><img src="{html.escape(src)}" width="{w}" height="{h}" alt="{html.escape(alt.strip())}" loading="lazy"></p>')
            i += 1
            first = False
            continue
        if ETUDE_IN.fullmatch(ln) or re.fullmatch(r"\[[^\]]*\]\(\S*#etude=\S+\)|<?https?://\S*#etude=\S+?>?", ln):
            m = ETUDE_IN.search(ln)
            if m:
                add_etude(unquote(m.group(3)), i, i + 1)
                i += 1
                first = False
                continue
        if re.match(r"^\|.*\|$", ln):
            raise Refused(f"line {ctx['line']}: a table. The Slog has no tables yet; ask Claude to add them")
        if re.match(r"^\[\^[^\]]+\]", ln):
            raise Refused(f"line {ctx['line']}: a footnote. The Slog has no footnotes yet")
        if ln.startswith(">"):
            quote = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                quote.append(re.sub(r"^\s*>\s?", "", lines[i]))
                i += 1
            head = re.match(r"^\[!(\w+)\][+-]?\s*(.*)$", quote[0])
            if head:
                quote = ([f"**{head.group(2) or head.group(1).capitalize()}**"] if (head.group(2) or head.group(1)) else []) + quote[1:]
            inner, _ = convert("\n".join(quote), picture=picture, etude=etude) if quote else ("", None)
            out.append(f"<blockquote>\n{inner}\n</blockquote>")
            first = False
            continue
        if re.match(r"^\s*([-*+]|\d+[.)])\s+", raw):
            start = i
            while i < len(lines) and (re.match(r"^\s*([-*+]|\d+[.)])\s+", lines[i]) or
                                      (lines[i].startswith("  ") and lines[i].strip())):
                i += 1
            out.append(list_html(lines[start:i], ctx, start))
            first = False
            continue
        para = []
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#{1,6}\s|>|```|~~~|<|!\[|\s*([-*+]|\d+[.)])\s+)", lines[i].strip()):
            ctx["line"] = i + 1
            para.append(inline(lines[i].strip(), ctx))
            i += 1
        out.append("<p>" + "<br>\n".join(para) + "</p>")
        first = False
    return "\n".join(out), ctx


def list_html(rows, ctx, offset):
    def indent(s):
        return len(s) - len(s.lstrip(" "))
    items, base = [], indent(rows[0])
    for n, r in enumerate(rows):
        m = re.match(r"^(\s*)([-*+]|\d+[.)])\s+(.*)$", r)
        if m and indent(r) <= base + 1:
            items.append({"marker": m.group(2), "text": [m.group(3)], "kids": [], "line": offset + n + 1})
        elif items:
            items[-1]["kids"].append(r)
    tag = "ol" if re.match(r"\d", items[0]["marker"]) else "ul"
    parts = []
    for it in items:
        ctx["line"] = it["line"]
        body = re.sub(r"^\[( |x|X)\]\s+", lambda m: "☑ " if m.group(1).strip() else "☐ ", " ".join(it["text"]))
        h = inline(body, ctx)
        if it["kids"]:
            h += "\n" + list_html(it["kids"], ctx, it["line"])
        parts.append(f"<li>{h}</li>")
    return f"<{tag}>\n" + "\n".join(parts) + f"\n</{tag}>"


# ------------------------------------------------------------------ the page
def chrome(site=SITE):
    """the shared header and footer, exactly as the Slog page carries them (the Sitebuilder keeps every page's identical)"""
    s = (site / "blog" / "index.html").read_text(encoding="utf-8")
    a = s.index("  <a class=\"skip\"")
    b = s.index("  <main")
    c = s.index("  <!-- SHARED FOOTER")
    return s[a:b], s[c:]


def page(meta, body_html, fit_script, site=SITE):
    """the post's whole page, from its meta and body. meta: title, slug, date (YYYY-MM-DD), description, tags, listed"""
    e = lambda v: html.escape(v, quote=True)
    url = f"{BASE}/blog/{meta['slug']}/"
    d = Date.fromisoformat(meta["date"])
    top, bottom = chrome(site)
    tags = "".join(f'  <meta property="article:tag" content="{e(t)}">\n' for t in meta.get("tags") or [])
    hidden = '  <meta name="atetudes:listed" content="no">\n  <meta name="robots" content="noindex">\n' if meta.get("listed") is False else ""
    script = ("\n" + fit_script) if fit_script and "data-etude-player" in body_html else ""
    return (f'<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n'
            f'  <meta name="viewport" content="width=device-width, initial-scale=1">\n'
            f'  <title>{e(meta["title"])} – At-Etudes</title>\n'
            f'  <meta name="description" content="{e(meta["description"])}">\n'
            f'  <link rel="canonical" href="{url}">\n'
            f'  <meta property="og:title" content="{e(meta["title"])}">\n'
            f'  <meta property="og:description" content="{e(meta["description"])}">\n'
            f'  <meta property="og:type" content="article">\n  <meta property="og:url" content="{url}">\n'
            f'  <meta property="og:image" content="{BASE}/assets/og.png">\n  <meta name="twitter:card" content="summary_large_image">\n'
            f'  <meta property="article:published_time" content="{d.isoformat()}T00:00:00+00:00">\n{tags}'
            f'  <meta name="atetudes:source" content="slog/{meta["slug"]}.md">\n{hidden}'
            '  <link rel="icon" href="/favicon.ico" sizes="32x32">\n  <link rel="icon" href="/favicon.svg" type="image/svg+xml">\n'
            '  <link rel="apple-touch-icon" href="/apple-touch-icon.png">\n  <link rel="manifest" href="/site.webmanifest">\n'
            '  <link rel="alternate" type="application/rss+xml" title="At-Etudes – Slog" href="/blog/index.xml">\n'
            '  <link rel="stylesheet" href="/assets/site.css">\n  <script src="/assets/theme.js"></script>\n'
            '  <script src="/assets/site.js" defer></script>\n</head>\n<body>\n'
            f'{top}  <main id="content" class="post-page">\n    <article class="post">\n'
            f'      <h1>{e(meta["title"])}</h1>\n      <p class="date">{long_date(d)}</p>\n\n'
            f'<!-- POST BODY -->\n{body_html}{script}\n<!-- /POST BODY -->\n    </article>\n  </main>\n\n{bottom}')


def summary_of(body_html, limit=200):
    """a description when the note gives none: the opening words of its first paragraph"""
    m = re.search(r"<p>(?!<img)(.*?)</p>", body_html, re.S)
    t = text_of(m.group(1)) if m else ""
    return t if len(t) <= limit else t[:limit].rsplit(" ", 1)[0].rstrip(",;:—–-") + "…"


# ------------------------------------------------------------------ the Slog page's list
def posts(site=SITE):
    """every post page under site/blog/: {slug, title, date, description, listed, source, redirect}"""
    out = []
    for f in sorted((site / "blog").glob("*/index.html")):
        s = f.read_text(encoding="utf-8")
        when = re.search(r'property="article:published_time" content="([^"]+)"', s)
        refresh = re.search(r'http-equiv="refresh" content="\d+;\s*url=([^"]+)"', s)
        if not when and not refresh:
            continue
        h1 = re.search(r"<h1[^>]*>(.*?)</h1>", s, re.S)
        desc = re.search(r'<meta name="description" content="([^"]*)"', s)
        out.append({"slug": f.parent.name, "title": text_of(h1.group(1)) if h1 else f.parent.name,
                    "date": when.group(1)[:10] if when else "", "description": html.unescape(desc.group(1)) if desc else "",
                    "listed": 'name="atetudes:listed" content="no"' not in s and not refresh,
                    "source": bool(re.search(r'name="atetudes:source"', s)), "redirect": refresh.group(1) if refresh else None})
    return sorted(out, key=lambda p: (p["date"], p["slug"]), reverse=True)


def slog_list(site=SITE):
    """the Slog page with its list of posts rewritten from the posts themselves → (new text, changed?)"""
    f = site / "blog" / "index.html"
    s = f.read_text(encoding="utf-8")
    items = "".join(
        f'    <article class="post-item">\n      <h2><a href="/blog/{p["slug"]}/">{html.escape(p["title"], quote=False)}</a></h2>\n'
        f'      <p class="date">{long_date(Date.fromisoformat(p["date"]))}</p>\n'
        f'      <p>{html.escape(p["description"], quote=False)}</p>\n    </article>\n'
        for p in posts(site) if p["listed"])
    first, last = s.find("    <article class=\"post-item\">"), s.rfind("</article>")
    if first < 0:
        at = s.index("  </main>")
        new = s[:at] + items + s[at:]
    else:
        end = last + len("</article>\n")
        new = s[:first] + items + s[end:]
    return new, new != s


# ------------------------------------------------------------------ selftest
def selftest():
    n = 0

    def ok(cond, what):
        nonlocal n
        n += 1
        if not cond:
            raise SystemExit(f"slog_post selftest FAILED: {what}")

    pics = lambda name, alt, line: (f"/assets/blog/t/{slugify(alt or name)}.png", 10, 20)
    fake = lambda block: f"<div class=\"etude-embed\">{re.search(r'^app: (.*)$', block, re.M).group(1)}</div>"
    md = ("# Hello\n\nOne *two* **three** `x<y` [Multetudes](https://atetudes.com/studies/multetudes/)\nsecond line\n\n"
          "## A Section\n\n![[Pasted image 1.png|Box 2 as A Ionian]]\n\n```etude\napp: multetudes\nv: 2\n```\n\n"
          "<iframe src=\"https://atetudes.com/embed/triadetudes/#etude=app%3A%20triadetudes%0Av%3A%202\" style=\"x\"></iframe>\n\n"
          "- a\n- b\n  - c\n\n> [!note] Heads up\n> quoted\n\n%% private %%\n\n---\n\n[[Other note|see this]]")
    body, r = convert(md, title="Hello", picture=pics, etude=fake)
    ok("<h1" not in body and "Hello" not in body, "a leading # Title equal to the title is dropped")
    ok('<h2 id="a-section">A Section</h2>' in body, "## makes an h2 with an id")
    ok("<em>two</em>" in body and "<strong>three</strong>" in body and "<code>x&lt;y</code>" in body, "inline marks")
    ok('<a href="/studies/multetudes/">Multetudes</a>' in body and r["links"] == ["/studies/multetudes/"], "atetudes.com links become site paths")
    ok("<br>\nsecond line" in body, "a single line break is a line break, as Obsidian shows it")
    ok('alt="Box 2 as A Ionian"' in body and 'width="10" height="20"' in body, "a picture with its description and size")
    ok(r["etudes"] == ["multetudes", "triadetudes"], "an etude block and a pasted player are both études")
    ok([(x[0], x[1]) for x in r["etude_lines"]] == [(9, 13), (14, 15)] and r["etude_lines"][1][2] == "app: triadetudes\nv: 2",
       "each étude's lines are known, so the source keeps the block a pasted player carries")
    ok("<ul>\n<li>a</li>\n<li>b\n<ul>\n<li>c</li>\n</ul></li>\n</ul>" in body, "nested lists")
    ok("<blockquote>" in body and "<strong>Heads up</strong>" in body, "a callout is a quote with its title")
    ok("private" not in body, "an Obsidian %% comment %% never publishes")
    ok("<hr>" in body and "see this" in body and any("[[Other note" in x for x in r["notes"]), "rules; note links become text, said so")
    for bad, why in (("| a | b |", "a table"), ("<b>x</b>", "pasted HTML"), ("Look ![[a.png]] here", "a picture in a sentence"),
                     ("![[song.mp3]]", "a non-picture"), ("[x](foo.md)", "a link that goes nowhere"), ("```js\nx", "an open fence")):
        try:
            convert(bad, picture=pics, etude=fake)
            ok(False, f"{why} is refused")
        except Refused as ex:
            ok("line 1" in str(ex), f"{why} is refused, naming its line")
    ok(slugify("C Major — Cycle of 4ths on 3rds & 7ths!") == "c-major-cycle-of-4ths-on-3rds-7ths", "slugs")
    meta = {"title": "T", "slug": "t", "date": "2026-12-18", "description": "D", "tags": ["a"], "listed": False}
    ok(read_source(write_source(meta, "Body")) == (meta, "Body\n"), "the source file round-trips")
    png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + (1974).to_bytes(4, "big") + (1233).to_bytes(4, "big")
    ok(picture_size(png) == (1974, 1233), "a PNG's size from its bytes")
    real = SITE / "assets" / "blog" / "c-major-cycle-of-4ths-on-3rds-and-7ths" / "modes-from-pentatonic-boxes-box-2.png"
    if real.exists():
        ok(picture_size(real.read_bytes()) == (1974, 1233), "the published picture's size, as the post states it")
    new, changed = slog_list()
    ok(not changed, "the Slog list as written from the posts is the list the site has now")
    print(f"slog_post selftest: {n} assertions passed")


if __name__ == "__main__":
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    if sys.argv[1:] == ["--selftest"]:
        selftest()
    else:
        sys.exit(__doc__)
