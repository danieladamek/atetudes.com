#!/usr/bin/env python3
"""feeds.py — the RSS feeds and the sitemap, written from the pages themselves (Sitebuilder 2, 2026-12-16). Stdlib only.

    python3 tools/feeds.py            write them
    python3 tools/feeds.py --check    fail if a written feed is not what the pages say now

A POST is a page under site/blog/ with an article:published_time. Its feed title is its own <h1>, its text what stands
between the POST BODY comments. A post marked <meta name="atetudes:listed" content="no"> is in no feed, no sitemap and no
list. Item addresses and GUIDs are the permanent URL, as Hugo wrote them, so no reader sees an old post as new.
"""
import html
import re
import sys
from datetime import datetime, timezone
from email.utils import format_datetime
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
BASE = "https://atetudes.com"
CHROME = 'class="site-header"'   # a hand-owned page; a study file, a player, a tool and a redirect stub carry none


def one(pattern, s):
    m = re.search(pattern, s, re.S)
    return html.unescape(m.group(1)).strip() if m else ""


def text_of(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s))).strip()


def pages(site=SITE):
    out = []
    for f in sorted(site.rglob("index.html")):
        s = f.read_text(encoding="utf-8")
        if CHROME not in s:
            continue
        rel = f.relative_to(site).as_posix()[: -len("index.html")]
        h1 = re.search(r"<h1[^>]*>(.*?)</h1>", s, re.S)
        when = one(r'property="article:published_time" content="([^"]+)"', s)
        body = re.search(r"<!-- POST BODY -->(.*?)<!-- /POST BODY -->", s, re.S)
        out.append({"url": f"/{rel}", "title": text_of(h1.group(1)) if h1 else one(r"<title>(.*?)</title>", s),
                    "summary": one(r'<meta name="description" content="([^"]*)"', s),
                    "date": datetime.fromisoformat(when).astimezone(timezone.utc) if when else None,
                    "listed": 'name="atetudes:listed" content="no"' not in s, "body": body.group(1).strip() if body else ""})
    return out


def rss(url, title, about, items):
    esc = lambda s: html.escape(s, quote=False)
    rows = []
    for p in items:
        text = re.sub(r"<script\b.*?</script>", "", p["body"], flags=re.S) or esc(p["summary"])
        text = re.sub(r'((?:href|src)=")/(?!/)', rf"\1{BASE}/", text).strip()
        rows.append(f"    <item>\n      <title>{esc(p['title'])}</title>\n      <link>{BASE}{p['url']}</link>\n"
                    + (f"      <pubDate>{format_datetime(p['date'])}</pubDate>\n" if p["date"] else "")
                    + f"      <guid>{BASE}{p['url']}</guid>\n      <description>{esc(text)}</description>\n    </item>\n")
    dates = [p["date"] for p in items if p["date"]]
    return ('<?xml version="1.0" encoding="utf-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n'
            f"    <title>{esc(title)}</title>\n    <link>{BASE}{url}</link>\n    <description>{esc(about)}</description>\n"
            "    <language>en-us</language>\n"
            + (f"    <lastBuildDate>{format_datetime(max(dates))}</lastBuildDate>\n" if dates else "")
            + f'    <atom:link href="{BASE}{url}index.xml" rel="self" type="application/rss+xml"/>\n'
            + "".join(rows) + "  </channel>\n</rss>\n")


def build(site=SITE):
    """{path under site/: text}"""
    ps = [p for p in pages(site) if p["listed"]]
    posts = sorted((p for p in ps if p["date"] and p["url"].startswith("/blog/")), key=lambda p: (p["date"], p["url"]), reverse=True)
    if not posts:
        raise SystemExit("feeds: no post found under site/blog/ — a feed of nothing is never written")
    studies = [p for p in ps if re.fullmatch(r"/studies/[^/]+/", p["url"])]
    newest = posts[0]["date"].date().isoformat()
    urls = "".join(f"  <url><loc>{BASE}{p['url']}</loc>"
                   + (f"<lastmod>{p['date'].date().isoformat()}</lastmod>" if p["date"] else
                      f"<lastmod>{newest}</lastmod>" if p["url"] in ("/", "/blog/") else "") + "</url>\n" for p in ps)
    return {
        "index.xml": rss("/", "At-Etudes", "Recent content on At-Etudes", posts),
        "blog/index.xml": rss("/blog/", "At-Etudes – Slog", "Recent content in Slog on At-Etudes", posts),
        "studies/index.xml": rss("/studies/", "At-Etudes – Studies", "The studies on At-Etudes", studies),
        "tools/index.xml": rss("/tools/", "At-Etudes – Tools", "Recent content in Tools on At-Etudes", []),
        # published by Hugo with nothing in them; kept because a published address never disappears
        "tags/index.xml": rss("/tags/", "At-Etudes – Tags", "Recent content in Tags on At-Etudes", []),
        "categories/index.xml": rss("/categories/", "At-Etudes – Categories", "Recent content in Categories on At-Etudes", []),
        "sitemap.xml": '<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "</urlset>\n",
    }


def stale(site=SITE):
    return [rel for rel, text in build(site).items() if not (site / rel).exists() or (site / rel).read_text(encoding="utf-8") != text]


def write(site=SITE):
    changed, want = stale(site), build(site)
    for rel in changed:
        (site / rel).parent.mkdir(parents=True, exist_ok=True)
        (site / rel).write_text(want[rel], encoding="utf-8")
    return changed


if __name__ == "__main__":
    if "--check" in sys.argv[1:]:
        old = stale()
        for rel in old:
            print(f"PROBLEM: /{rel} is out of date with the pages — run python3 tools/feeds.py")
        print(f"feeds: {len(build())} file(s) compared, {len(old)} out of date")
        sys.exit(1 if old else 0)
    print("feeds: wrote " + (", ".join(write()) or "nothing; all current"))
