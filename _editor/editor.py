#!/usr/bin/env python3
"""At-Etudes Sitebuilder: the atetudes.com editor.

A small local program: it serves site/ at http://localhost:8030 and lets you click text to edit it, click photos to replace
them, change where a link goes, and add or remove links in body text. Saving writes straight into the page's HTML file,
changing only the words or image you touched. Publishing commits site/ and pushes the staging branch with git.

A port of the LOF Sitebuilder (littleorangefish.org/_editor, 2026-12-16). Names that say lof (data-lof-, lofed) are kept, so
a fix made in one copy can be carried to the others. What is different here, and must stay different:

  - Only site/ is served, and Publish and Discard touch only site/. This repository also holds the engine and the apps;
    unfinished work there is never published, and never thrown away, from here.
  - Generated things are LOCKED: the studies, the players, the pinned tools, every étude in a page, the degree colour code,
    the card captures and the logo. The lock list is tools/site_locks.py; it is enforced here and again by the checks.
  - Go live promotes staging to main only after GitHub has run every gate on that exact version and passed it.

Uses only the Python standard library. Nothing in this folder is ever uploaded (tools/assemble.sh).

  python3 _editor/editor.py               start the editor
  python3 _editor/editor.py --check       run the pre-publish checks and exit
  python3 _editor/editor.py --no-open     start without opening a browser
  python3 _editor/editor.py --no-switch   start without moving to the staging branch (for testing)
  python3 _editor/editor.py --open /studies/   start (or reuse) and open that address
"""
import base64, html, json, mimetypes, os, re, signal, subprocess, sys, threading, time, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
ROOT = os.path.join(REPO, "site")      # what is served and edited; git runs in REPO
PORT = 8030
WORK_BRANCH = "staging"
LIVE_BRANCH = "main"
SHARED = ("header", "footer")
PRIVATE_TOP = {".git", "_editor", "notes"}

sys.path.insert(0, os.path.join(REPO, "tools"))
import feeds, site_locks  # noqa: E402


def git_dir():
    """the repository's own git folder (in a worktree, .git is a file that points at it)"""
    try:
        out = subprocess.run(["git", "rev-parse", "--absolute-git-dir"], cwd=REPO, stdout=subprocess.PIPE,
                             stderr=subprocess.DEVNULL, timeout=10).stdout.decode().strip()
        return out or os.path.join(REPO, ".git")
    except Exception:
        return os.path.join(REPO, ".git")


LOG_PATH = os.path.join(git_dir(), "atetudes-sitebuilder-log.json")
LOCK = threading.Lock()


def disk_build():
    """A stamp for the editor's own files as they are on disk right now."""
    try:
        names = ("editor.py", "overlay.js", "overlay.css")
        return str(int(max(os.path.getmtime(os.path.join(HERE, n)) for n in names if os.path.exists(os.path.join(HERE, n)))))
    except OSError:
        return "?"


BUILD = disk_build()  # the version this running editor was started from
UNDO = []  # list of {"label": str, "files": {relpath: bytes|None}, "log_len": int}

mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("font/woff2", ".woff2")

# ----------------------------------------------------------------- HTML scanning
TOKEN = re.compile(
    r"<!--.*?-->|<script\b.*?</script\s*>|<style\b.*?</style\s*>|<![^>]*>|</?[a-zA-Z][^>]*>",
    re.S | re.I)
ATTR = re.compile(r'([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*"([^"]*)"')
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def norm(s):
    return re.sub(r"\s+", " ", s or "").strip()


def digits(s):
    return re.sub(r"\D", "", s or "")


def region_of(stack):
    for el in stack:
        cls = el["attrs"].get("class", "").split()
        if el["name"] == "header" and "site-header" in cls:
            return "header"
        if el["name"] == "footer" and "site-footer" in cls:
            return "footer"
        if el["name"] == "main":
            return "main"
    return None


def locked_by(stack):
    """What stands around this that the editor never changes, or None: an étude player, or anything marked data-locked."""
    for el in stack:
        if "etude-embed" in el["attrs"].get("class", "").split():
            return "an étude player"
        if "data-locked" in el["attrs"]:
            return el["attrs"]["data-locked"]
    return None


def locked_image(src):
    """Generated pictures: the card captures (tools/capture_cards.py) and the logo drawings."""
    if "/assets/cards/" in src:
        return "a capture of the real app"
    if "/assets/art/" in src:
        return "drawn by the engine"
    return "the logo" if src.split("?")[0].endswith(".svg") else None


def scan(src):
    """Find every editable text run, image and link in a page, with exact source positions."""
    texts, imgs, links, stack, problems = [], [], [], [], []
    regions = {}
    counts = {}
    pos = 0

    def emit_text(a, b):
        raw = src[a:b]
        if not raw.strip():
            return
        region = region_of(stack)
        if region is None:
            return
        s = a + (len(raw) - len(raw.lstrip()))
        e = b - (len(raw) - len(raw.rstrip()))
        n = counts.get(("t", region), 0)
        counts[("t", region)] = n + 1
        link = None
        for el in reversed(stack):
            if el["name"] == "a" and "href" in el["attrs"]:
                link = {"s": el["s"], "e": el["e"], "href": el["attrs"]["href"]}
                break
        texts.append({"key": "%s:%d" % (region, n), "s": s, "e": e, "region": region, "link": link, "lock": locked_by(stack)})

    for m in TOKEN.finditer(src):
        if m.start() > pos:
            emit_text(pos, m.start())
        tok = m.group(0)
        pos = m.end()
        low = tok[:8].lower()
        if tok.startswith("<!") or low.startswith("<script") or low.startswith("<style"):
            continue
        if tok.startswith("</"):
            name = re.match(r"</\s*([a-zA-Z0-9]+)", tok).group(1).lower()
            idx = None
            for i in range(len(stack) - 1, -1, -1):
                if stack[i]["name"] == name:
                    idx = i
                    break
            if idx is None:
                problems.append("Unexpected closing tag </%s>" % name)
                continue
            if idx != len(stack) - 1:
                problems.append("Tag <%s> closed out of order" % stack[-1]["name"])
            el = stack[idx]
            del stack[idx:]
            if el.get("region_root"):
                regions[el["region_root"]] = (el["s"], m.end())
            continue
        name = re.match(r"<\s*([a-zA-Z0-9]+)", tok).group(1).lower()
        attrs = dict((k.lower(), v) for k, v in ATTR.findall(tok))
        el = {"name": name, "attrs": attrs, "s": m.start(), "e": m.end()}
        if name == "img":
            region = region_of(stack)
            if region is not None:
                n = counts.get(("i", region), 0)
                counts[("i", region)] = n + 1
                imgs.append({"key": "%s:%d" % (region, n), "s": m.start(), "e": m.end(),
                             "region": region, "attrs": attrs,
                             "lock": locked_by(stack) or locked_image(attrs.get("src", ""))})
            else:
                imgs.append({"key": None, "s": m.start(), "e": m.end(), "region": None, "attrs": attrs, "lock": None})
        if name == "a" and "href" in attrs:
            region = region_of(stack)
            if region is not None:
                n = counts.get(("a", region), 0)
                counts[("a", region)] = n + 1
                links.append({"key": "%s:%d" % (region, n), "s": m.start(), "e": m.end(),
                              "region": region, "attrs": attrs, "lock": locked_by(stack)})
        if name in VOID or tok.rstrip().endswith("/>"):
            continue
        before = region_of(stack)
        stack.append(el)
        after = region_of(stack)
        if after is not None and before is None:
            el["region_root"] = after
    if pos < len(src):
        emit_text(pos, len(src))
    for el in stack:
        problems.append("Tag <%s> is never closed" % el["name"])
    return {"texts": texts, "imgs": imgs, "links": links, "regions": regions, "problems": problems}


def set_attr(tag, name, value):
    value = html.escape(value, quote=True)
    pat = re.compile(r'(\s%s\s*=\s*")[^"]*(")' % re.escape(name), re.I)
    if pat.search(tag):
        return pat.sub(lambda m: m.group(1) + value + m.group(2), tag, count=1)
    close = "/>" if tag.rstrip().endswith("/>") else ">"
    return tag[: tag.rstrip().rfind(close)].rstrip() + ' %s="%s"%s' % (name, value, close)


def remove_attr(tag, name):
    return re.sub(r'\s+%s\s*=\s*"[^"]*"' % re.escape(name), "", tag, count=1, flags=re.I)


def apply_edits(src, edits):
    for s, e, rep in sorted(edits, key=lambda x: -x[0]):
        src = src[:s] + rep + src[e:]
    return src


# ----------------------------------------------------------------- files
def rel_ok(rel):
    rel = rel.replace("\\", "/").lstrip("/")
    parts = [p for p in rel.split("/") if p]
    if not parts or any(p in ("..", ".") for p in parts) or parts[0] in PRIVATE_TOP:
        return None
    if parts[-1].endswith((".command", ".py")) or parts[-1].startswith(".git"):
        return None
    return "/".join(parts)


def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
        return f.read()


def write(rel, text):
    with open(os.path.join(ROOT, rel), "w", encoding="utf-8", newline="") as f:
        f.write(text)


def all_html():
    out = []
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if not (base == ROOT and d in PRIVATE_TOP) and not d.startswith(".")]
        for f in files:
            if f.endswith(".html"):
                out.append(os.path.relpath(os.path.join(base, f), ROOT).replace(os.sep, "/"))
    return sorted(out)


def full_pages():
    """The hand-owned pages: they carry the shared header and footer. A locked file is never one, whatever it contains."""
    return [p for p in all_html() if not site_locks.is_locked(p) and 'class="site-header"' in read(p)]


def editable(d):
    """The page a request names, if it is one this editor may change."""
    page = rel_ok(d.get("page", ""))
    if page and site_locks.is_locked(page):
        raise Problem("That file is generated, so it is locked. It changes only when a new build is published.")
    if not page or page not in full_pages():
        raise Problem("That page was not found.")
    return page


def unlocked(item):
    if item and item.get("lock"):
        raise Problem("That is locked: it is %s, which is generated, not typed." % item["lock"])
    return item


def page_label(rel):
    if rel == "index.html":
        return "Home"
    if rel == "404.html":
        return "Not-found page"
    return "Slog" if rel == "blog/index.html" else rel.replace("/index.html", "").replace("-", " ").strip("/").capitalize()


# ----------------------------------------------------------------- change log and undo
def load_log():
    try:
        with open(LOG_PATH, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def save_log(log):
    try:
        with open(LOG_PATH, "w", encoding="utf-8") as f:
            json.dump(log, f)
    except Exception:
        pass


def repo_path(key):
    """a file the editor may change: a path in site/, or, written ":path", one in the repository (the Slog desk's records)"""
    return os.path.join(REPO, key[1:]) if key.startswith(":") else os.path.join(ROOT, key)


def snapshot(rels):
    files = {}
    for rel in rels:
        p = repo_path(rel)
        files[rel] = open(p, "rb").read() if os.path.exists(p) else None
    return files


def record(label, files_before, entry):
    log = load_log()
    UNDO.append({"label": label, "files": files_before, "log_len": len(log)})
    del UNDO[:-50]
    entry["time"] = time.strftime("%H:%M")
    log.append(entry)
    save_log(log)


# ----------------------------------------------------------------- git
def git(*args):
    try:
        p = subprocess.run(["git", "-c", "core.quotepath=off"] + list(args), cwd=REPO, stdout=subprocess.PIPE,
                           stderr=subprocess.STDOUT, timeout=120)
        return p.returncode, p.stdout.decode("utf-8", "replace").rstrip()  # rstrip: porcelain lines start with a space
    except Exception as ex:
        return 1, str(ex)


def git_status():
    code, branch = git("rev-parse", "--abbrev-ref", "HEAD")
    _, por = git("status", "--porcelain", "-uall", "--", *desk_paths())   # the site and the Slog's records only: engine work is not this editor's
    changed = [l[3:] for l in por.splitlines() if l.strip()]
    code2, ahead = git("rev-list", "--count", "origin/%s..HEAD" % WORK_BRANCH)
    if code2 != 0:   # staging is not on GitHub yet: everything that is not live is waiting
        code2, ahead = git("rev-list", "--count", "origin/%s..HEAD" % LIVE_BRANCH)
    code3, live_behind = git("rev-list", "--count", "origin/%s..origin/%s" % (LIVE_BRANCH, WORK_BRANCH))
    return {
        "branch": branch if code == 0 else "?",
        "changed": changed,
        "unpushed": int(ahead) if code2 == 0 and ahead.isdigit() else 0,
        "live_behind": int(live_behind) if code3 == 0 and live_behind.isdigit() else 0,
        "log": load_log(),
        "can_undo": bool(UNDO),
        "pages": len(full_pages()),
        "build": BUILD,
        "disk_build": disk_build(),
    }


# ----------------------------------------------------------------- pre-publish checks
def normalize_shared(block):
    block = re.sub(r'\s+aria-current="page"', "", block)
    block = re.sub(r'((?:href|src)=")(?:(?:\.\./)+|\./|/)(?!/)', r"\1", block)  # same as the NAMHC copy
    return block


GATES = (
    ("The published addresses", ["tools/check_urls.py"]),
    ("The studies and the players", ["tools/check_studies.py"]),
    ("The pinned tools", ["tools/check_tools.py", "--offline"]),
    ("Études and download links", ["-c", "import sys; sys.path.insert(0, 'tools'); import check_site as c\n"
                                         "p = c.check_etude_embeds()[0] + c.check_downloads()[0]\n"
                                         "[print('PROBLEM: ' + x) for x in p]; sys.exit(1 if p else 0)"]),
)


def run_gates():
    """The repository's own site checks, each one the program GitHub runs. Nothing here restates a rule of theirs."""
    out = []
    for name, args in GATES:
        try:
            p = subprocess.run([sys.executable] + args, cwd=REPO, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=120)
            code, text = p.returncode, p.stdout.decode("utf-8", "replace")
        except Exception as ex:
            code, text = 1, str(ex)
        if code == 0:
            continue
        found = [l.split("PROBLEM:", 1)[1].strip() for l in text.splitlines() if "PROBLEM:" in l]
        for msg in found or ["the check did not finish: " + (text.strip().splitlines() or ["no output"])[-1]]:
            out.append({"level": "error", "page": name, "msg": msg})
    return out


def run_checks():
    """Return a list of {"level": "error"|"warn", "page": str, "msg": str}."""
    out = []

    def err(page, msg):
        out.append({"level": "error", "page": page, "msg": msg})

    pages = full_pages()
    scans = {}
    for p in all_html():
        if site_locks.is_locked(p):
            continue                       # the gates below compare these with what was published
        src = read(p)
        if "data-lof-" in src or "__editor" in src:
            err(p, "Editor markup was saved into this page. Ask Claude to clean it.")
        sc = scan(src)
        scans[p] = (src, sc)
        for prob in sc["problems"]:
            err(p, "HTML structure problem: %s." % prob)
        # links and images resolve
        base = os.path.dirname(p)
        for m in re.finditer(r'(?:href|src)="([^"]*)"', src):
            url = html.unescape(m.group(1))
            if not url or url.startswith(("http://", "https://", "mailto:", "tel:", "sms:", "#", "data:")):
                continue
            path = unquote(url.split("#")[0].split("?")[0])
            if not path:
                continue
            target = os.path.normpath(os.path.join(ROOT, path.lstrip("/")) if path.startswith("/")
                                      else os.path.join(ROOT, base, path))
            if os.path.isdir(target):
                target = os.path.join(target, "index.html")
            if not os.path.exists(target):
                err(p, 'Broken link or missing file: "%s".' % url)
        # images have descriptions
        for im in sc["imgs"]:
            a = im["attrs"]
            if "alt" not in a:
                err(p, 'Image "%s" has no description (alt) attribute.' % a.get("src", "?"))
            elif "/assets/blog/" in a.get("src", "") and not a["alt"].strip():
                err(p, 'Picture "%s" needs a description for screen readers.' % os.path.basename(a.get("src", "")))

    # shared blocks identical
    ref = {}
    for p in pages:
        src, sc = scans[p]
        for region in SHARED:
            if region not in sc["regions"]:
                err(p, "The shared %s is missing from this page." % region)
                continue
            a, b = sc["regions"][region]
            block = normalize_shared(src[a:b])
            if region not in ref:
                ref[region] = (p, block)
            elif block != ref[region][1]:
                err(p, "The %s does not match the one on %s." % (region, page_label(ref[region][0])))
    if not pages:
        err("", "No pages with the standard header were found.")
    for rel in feeds.stale():
        out.append({"level": "warn", "page": rel, "msg": "Out of date with the pages. Publish rewrites it."})
    return out + run_gates()


# ----------------------------------------------------------------- serving pages for editing
def render_for_edit(rel):
    src = read(rel)
    if site_locks.is_locked(rel) or 'class="site-header"' not in src:
        return src  # generated files and redirect stubs: serve untouched
    sc = scan(src)
    edits = []
    sourced = 'name="atetudes:source"' in src   # a Slog desk post: its words are edited in the post writer, from its Markdown
    for t in sc["texts"]:
        if t["lock"] or (sourced and t["region"] == "main"):
            continue
        extra = ""
        if t["link"]:
            scheme = t["link"]["href"].split(":")[0]
            if scheme in ("tel", "sms", "mailto"):
                extra = ' data-lof-link="%s"' % scheme
        if t["region"] in SHARED:
            extra += ' data-lof-shared="1"'
        edits.append((t["s"], t["e"], '<span data-lof-t="%s"%s>%s</span>' % (t["key"], extra, src[t["s"]:t["e"]])))
    for im in sc["imgs"]:
        if im["region"] == "main" and not im["lock"] and not sourced:
            tag = src[im["s"]:im["e"]]
            edits.append((im["s"], im["e"], set_attr(tag, "data-lof-i", im["key"])))
    for ln in sc["links"]:
        if ln["lock"] or (sourced and ln["region"] == "main"):
            continue
        tag = set_attr(src[ln["s"]:ln["e"]], "data-lof-a", ln["key"])
        if ln["region"] in SHARED:
            tag = set_attr(tag, "data-lof-ashared", "1")
        edits.append((ln["s"], ln["e"], tag))
    out = apply_edits(src, edits)
    inject = ('<link rel="stylesheet" href="/__editor/overlay.css">\n'
              '<script src="/__editor/overlay.js" data-page="%s"></script>\n' % html.escape(rel))
    i = out.lower().rfind("</body>")
    return out[:i] + inject + out[i:] if i >= 0 else out + inject


# ----------------------------------------------------------------- API actions
class Problem(Exception):
    pass


def derive_href(href, old, new):
    scheme = href.split(":")[0]
    if scheme in ("tel", "sms"):
        od, nd = digits(old), digits(new)
        if not nd or nd == od:
            return None
        if scheme == "sms":
            return "sms:" + nd
        if len(nd) == 10:
            return "tel:+1" + nd
        if len(nd) == 11 and nd[0] == "1":
            return "tel:+" + nd
        return "tel:" + nd
    if scheme == "mailto":
        rest = href[len("mailto:"):]
        addr, _, query = rest.partition("?")
        if norm(old) == addr and EMAIL.match(new):
            return "mailto:" + new + ("?" + query if query else "")
    return None


def api_text(d):
    page = editable(d)
    key, old, new = d.get("key", ""), norm(d.get("old")), norm(d.get("new"))
    if not new:
        raise Problem("Text can't be left empty. Removing a piece of the page is a structural change; ask Claude.")
    region = key.split(":")[0]
    pages = full_pages() if region in SHARED else [page]
    plan, bad, new_href = {}, [], None
    for p in pages:
        src = read(p)
        t = unlocked(dict((x["key"], x) for x in scan(src)["texts"]).get(key))
        if not t or norm(html.unescape(src[t["s"]:t["e"]])) != old:
            bad.append(page_label(p))
            continue
        edits = [(t["s"], t["e"], html.escape(new, quote=False))]
        if t["link"]:
            h = derive_href(t["link"]["href"], old, new)
            if h and h != t["link"]["href"]:
                new_href = h
                edits.append((t["link"]["s"], t["link"]["e"], set_attr(src[t["link"]["s"]:t["link"]["e"]], "href", h)))
        plan[p] = apply_edits(src, edits)
    if bad:
        if region in SHARED:
            raise Problem("Not saved. This shared text is different on: %s. The pages are out of sync; ask Claude to fix them." % ", ".join(bad))
        raise Problem("Not saved. This page changed on disk since it was loaded. Reload the page and try again.")
    before = snapshot(plan.keys())
    for p, text in plan.items():
        write(p, text)
    where = "all %d pages" % len(plan) if region in SHARED else page_label(page)
    record("text edit", before, {"kind": "text", "page": where, "old": old, "new": new,
                                 "note": ("link now " + new_href) if new_href else ""})
    msg = "Saved on %s." % where if region in SHARED else "Saved."
    if new_href:
        msg += " Link updated to %s." % new_href
    return {"ok": True, "message": msg, "href": new_href, "shared": region in SHARED}


# ---- links
PHONE = re.compile(r"^\+?[\d\s().-]+$")
DOMAIN = re.compile(r"^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]\S*)?$", re.I)
SCHEMED = ("http://", "https://", "mailto:", "tel:", "sms:")


def canon_href(page, href):
    """A link's destination in one comparable form: full address, or /site/path."""
    href = html.unescape(href or "")
    if href.lower().startswith(SCHEMED) or href.startswith("#"):
        return href
    path, sep, frag = href.partition("#")
    if path.startswith("/"):
        full = path
    else:
        full = "/" + os.path.join(os.path.dirname(page), path).replace(os.sep, "/")
    out = os.path.normpath(full).replace(os.sep, "/")
    if path.endswith("/") or path == "":
        out = out.rstrip("/") + "/"
    return out + sep + frag


def internal_href(page, rel, is_dir, frag):
    tail = (rel + "/" if is_dir else rel) if rel else ""
    h = "/" + tail          # every link on this site is written from the root
    return h + ("#" + frag if frag else "")


def phone_href(scheme, value):
    nd = digits(value)
    if scheme == "sms":
        return "sms:" + nd
    if len(nd) == 10:
        return "tel:+1" + nd
    if len(nd) == 11 and nd[0] == "1":
        return "tel:+" + nd
    return "tel:" + nd


def resolve_dest(value, old_href):
    """Turn what was typed into a destination. Returns a dict describing it."""
    v = (value or "").strip()
    if not v:
        raise Problem("Type where the link should go, or pick a page.")
    if re.search(r'["<>]', v):
        raise Problem('A link can\'t contain the characters " < or >.')
    low = v.lower()
    old_scheme = old_href.split(":")[0].lower() if ":" in old_href else ""
    if low.startswith(("http://", "https://")):
        if re.search(r"\s", v) or "." not in urlparse(v).netloc:
            raise Problem("That web address doesn't look complete. Copy it from the browser's address bar.")
        return {"kind": "web", "href": v}
    if low.startswith("mailto:") or EMAIL.match(v):
        addr = v[7:] if low.startswith("mailto:") else v
        addr, _, query = addr.partition("?")
        if not EMAIL.match(addr):
            raise Problem("That email address doesn't look complete.")
        if not query and old_scheme == "mailto":
            query = old_href.partition("?")[2]      # keep an existing subject line
        return {"kind": "mailto", "href": "mailto:" + addr + ("?" + query if query else ""), "addr": addr}
    if low.startswith(("tel:", "sms:")) or (PHONE.match(v) and len(digits(v)) >= 3):
        scheme = low[:3] if low.startswith(("tel:", "sms:")) else ("sms" if old_scheme == "sms" else "tel")
        num = v[4:] if low.startswith(("tel:", "sms:")) else v
        if not PHONE.match(num) or len(digits(num)) < 3:
            raise Problem("That phone number doesn't look complete.")
        return {"kind": scheme, "href": phone_href(scheme, num)}
    if v.startswith("#"):
        if not re.match(r"^#[A-Za-z][-\w:.]*$", v):
            raise Problem("That section name isn't valid.")
        return {"kind": "anchor", "href": v, "frag": v[1:]}
    if v.startswith("/"):
        path, _, frag = v.partition("#")
        if "?" in path or re.search(r"\s", v):
            raise Problem("A page on this site is written like /studies/ with no spaces or question marks.")
        rel = path.strip("/")
        if rel and not rel_ok(rel):
            raise Problem("That part of the site can't be linked to.")
        fs = os.path.join(ROOT, rel)
        is_dir = os.path.isdir(fs)
        target = os.path.join(fs, "index.html") if is_dir else fs
        if not os.path.isfile(target):
            raise Problem('There is no page or file at "%s" on this site. Pick one from the list.' % path)
        if frag:
            body = read(os.path.relpath(target, ROOT).replace(os.sep, "/")) if target.endswith(".html") else ""
            if not re.search(r'\sid="%s"' % re.escape(frag), body):
                raise Problem('The page "%s" has no section called "%s".' % (path, frag))
        return {"kind": "page", "rel": rel, "is_dir": is_dir, "frag": frag,
                "show": "/" + (rel + "/" if is_dir and rel else rel) + ("#" + frag if frag else "")}
    if DOMAIN.match(v):
        return {"kind": "web", "href": "https://" + v}
    raise Problem("That doesn't look like a web address, an email address, a phone number or a page on this site. "
                  "A web address looks like https://example.org and a page on this site looks like /studies/.")


def api_link(d):
    page = editable(d)
    key = d.get("key", "")
    region = key.split(":")[0]
    old_canon = canon_href(page, d.get("old", ""))
    dest = resolve_dest(d.get("new"), html.unescape(d.get("old", "")))
    if dest["kind"] == "anchor":
        if region in SHARED:
            raise Problem("A link in the header or footer can't point to a section of one page. Use a page address like /studies/.")
        if not re.search(r'\sid="%s"' % re.escape(dest["frag"]), read(page)):
            raise Problem('This page has no section called "%s".' % dest["frag"])
    pages = full_pages() if region in SHARED else [page]
    plan, bad, this_href, label = {}, [], None, ""
    for p in pages:
        src = read(p)
        sc = scan(src)
        ln = unlocked(dict((x["key"], x) for x in sc["links"]).get(key))
        if not ln or canon_href(p, ln["attrs"]["href"]) != old_canon:
            bad.append(page_label(p))
            continue
        old_href = html.unescape(ln["attrs"]["href"])
        inside = [norm(html.unescape(src[t["s"]:t["e"]])) for t in sc["texts"] if t["link"] and t["link"]["s"] == ln["s"]]
        if p == page:
            label = " ".join(inside)[:80]
        scheme = old_href.split(":")[0]
        if scheme in ("tel", "sms"):
            dial = digits(old_href)
            if any(digits(t) and (digits(t) == dial or "1" + digits(t) == dial) for t in inside):
                raise Problem("This link shows its phone number. Click the number itself and change it there; the link follows the number shown.")
        if scheme == "mailto":
            addr = old_href[7:].partition("?")[0]
            if addr in inside and dest.get("addr") != addr:
                raise Problem("This link shows its email address. Click the address itself and change it there; the link follows the address shown.")
        new_href = internal_href(p, dest["rel"], dest["is_dir"], dest["frag"]) if dest["kind"] == "page" else dest["href"]
        tag = set_attr(src[ln["s"]:ln["e"]], "href", new_href)
        if dest["kind"] == "web":
            tag = set_attr(set_attr(tag, "target", "_blank"), "rel", "noopener")
        elif old_href.lower().startswith(("http://", "https://")):
            tag = remove_attr(remove_attr(tag, "target"), "rel")
        if p == page:
            this_href = new_href
        plan[p] = apply_edits(src, [(ln["s"], ln["e"], tag)])
    if bad:
        if region in SHARED:
            raise Problem("Not saved. This shared link is different on: %s. The pages are out of sync; ask Claude to fix them." % ", ".join(bad))
        raise Problem("Not saved. This page changed on disk since it was loaded. Reload the page and try again.")
    new_show = dest["show"] if dest["kind"] == "page" else dest["href"]
    if all(read(p) == text for p, text in plan.items()):
        raise Problem("That is where the link already goes.")
    before = snapshot(plan.keys())
    for p, text in plan.items():
        write(p, text)
    where = "all %d pages" % len(plan) if region in SHARED else page_label(page)
    record("link change", before, {"kind": "link", "page": where, "old": old_canon, "new": new_show,
                                   "note": label or "(image link)"})
    msg = "Link saved on %s." % where if region in SHARED else "Link saved."
    if dest["kind"] == "web":
        msg += " It opens in a new tab."
    return {"ok": True, "message": msg, "href": this_href, "external": dest["kind"] == "web",
            "was_external": html.unescape(d.get("old", "")).lower().startswith(("http://", "https://"))}


# ---- add and remove links in body text
ENTITY = re.compile(r"&(?:#\d+|#[xX][0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);|.", re.S)


def unescape_map(raw):
    """The words of a text run as a reader sees them, with where each character sits in the source."""
    chars, pos = [], []
    for m in ENTITY.finditer(raw):
        for ch in html.unescape(m.group(0)):
            chars.append(ch)
            pos.append(m.start())
    pos.append(len(raw))
    return "".join(chars), pos


def api_addlink(d):
    page = editable(d)
    key, run = d.get("key", ""), d.get("run", "")
    if key.split(":")[0] != "main":
        raise Problem("Links can be added in the body of a page. The header and footer are shared; ask Claude to add a link there.")
    try:
        a, b = int(d.get("start")), int(d.get("end"))
    except (TypeError, ValueError):
        raise Problem("Select the words to link first.")
    src = read(page)
    t = unlocked(dict((x["key"], x) for x in scan(src)["texts"]).get(key))
    if not t:
        raise Problem("Not saved. This page changed on disk since it was loaded. Reload the page and try again.")
    raw = src[t["s"]:t["e"]]
    text, pos = unescape_map(raw)
    if text != run:
        raise Problem("Not saved. This page changed on disk since it was loaded. Reload the page and try again.")
    if t["link"]:
        raise Problem("These words are already part of a link. Point at the link and choose Change link.")
    if not (0 <= a < b <= len(text)):
        raise Problem("Select the words to link first.")
    while a < b and text[a].isspace():
        a += 1
    while b > a and text[b - 1].isspace():
        b -= 1
    if a >= b:
        raise Problem("Select the words to link first.")
    if (0 < a < len(text) and pos[a] == pos[a - 1]) or (b < len(text) and pos[b] == pos[b - 1]):
        raise Problem("That selection cuts through a special character. Select slightly different words.")
    sel = text[a:b]
    dest = resolve_dest(d.get("new"), "")
    if dest["kind"] == "anchor" and not re.search(r'\sid="%s"' % re.escape(dest["frag"]), src):
        raise Problem('This page has no section called "%s".' % dest["frag"])
    new_href = internal_href(page, dest["rel"], dest["is_dir"], dest["frag"]) if dest["kind"] == "page" else dest["href"]
    if dest["kind"] in ("tel", "sms"):
        dial, shown = digits(new_href), digits(sel)
        if shown and shown != dial and "1" + shown != dial:
            raise Problem("These words show a phone number that is not the one the link would dial. Select words without a number, or use the same number.")
    tag = '<a href="%s"%s>' % (html.escape(new_href, quote=True), ' target="_blank" rel="noopener"' if dest["kind"] == "web" else "")
    new_raw = raw[:pos[a]] + tag + raw[pos[a]:pos[b]] + "</a>" + raw[pos[b]:]
    before = snapshot([page])
    write(page, src[:t["s"]] + new_raw + src[t["e"]:])
    new_show = dest["show"] if dest["kind"] == "page" else dest["href"]
    record("add link", before, {"kind": "link", "page": page_label(page), "old": "(no link)", "new": new_show,
                                "note": sel[:80]})
    msg = "Link added."
    if dest["kind"] == "web":
        msg += " It opens in a new tab."
    return {"ok": True, "message": msg}


def api_unlink(d):
    page = editable(d)
    key = d.get("key", "")
    if key.split(":")[0] != "main":
        raise Problem("Only links in the body of a page can be removed here. The header and footer are shared; ask Claude.")
    src = read(page)
    ln = unlocked(dict((x["key"], x) for x in scan(src)["links"]).get(key))
    if not ln or canon_href(page, ln["attrs"]["href"]) != canon_href(page, d.get("old", "")):
        raise Problem("Not saved. This page changed on disk since it was loaded. Reload the page and try again.")
    if re.search(r"\bbtn\b|button", ln["attrs"].get("class", "")):
        raise Problem("This link is styled as a button. Removing it changes the design; ask Claude.")
    close = src.lower().find("</a>", ln["e"])
    inner = src[ln["e"]:close] if close >= 0 else ""
    if close < 0 or re.search(r"<(img|svg|picture|a)\b", inner, re.I) or not norm(re.sub(r"<[^>]*>", "", inner)):
        raise Problem("This link wraps a picture or other design element. Removing it changes the design; ask Claude.")
    label = norm(html.unescape(re.sub(r"<[^>]*>", "", inner)))
    before = snapshot([page])
    write(page, src[:ln["s"]] + inner + src[close + 4:])
    record("remove link", before, {"kind": "link", "page": page_label(page), "old": canon_href(page, d.get("old", "")),
                                   "new": "(no link)", "note": label[:80]})
    return {"ok": True, "message": "Link removed. The words stay on the page."}


def site_pages():
    out = []
    for p in full_pages():
        if p == "404.html":
            continue
        path = "/" + (p[: -len("index.html")] if p.endswith("index.html") else p)
        out.append({"path": path, "label": page_label(p)})
    return out


PICTURE = ((b"\x89PNG\r\n\x1a\n", "png"), (b"\xff\xd8\xff", "jpg"), (b"RIFF", "webp"))


def picture_type(raw):
    """What kind of picture these bytes are, by the bytes themselves; None if not one this site serves."""
    for magic, ext in PICTURE:
        if raw.startswith(magic) and (ext != "webp" or raw[8:12] == b"WEBP"):
            return ext
    return None


def api_image(d):
    """Replace a picture, or its description. The file is stored exactly as chosen, never cropped or recompressed: most
    pictures here are notation and fretboards, where a lost line is a wrong note."""
    page = editable(d)
    key, alt = d.get("key", ""), norm(d.get("alt"))
    src = read(page)
    im = unlocked(dict((x["key"], x) for x in scan(src)["imgs"] if x["key"]).get(key))
    if not im or html.unescape(im["attrs"].get("src", "")) != d.get("old_src", ""):
        raise Problem("Not saved. This page changed on disk since it was loaded. Reload the page and try again.")
    old_src = html.unescape(im["attrs"]["src"])
    if "/assets/blog/" in old_src and not alt:
        raise Problem("Please describe the picture in a few words. Screen readers read this aloud.")
    tag = src[im["s"]:im["e"]]
    new_src, data = old_src, d.get("data")
    touched = [page]
    if data:
        raw = base64.b64decode(data.split(",")[-1])
        ext = picture_type(raw)
        if not ext or len(raw) > 6 * 1024 * 1024:
            raise Problem("That image could not be used. Try a PNG, JPG or WebP under 6 MB.")
        try:
            w, h = int(d.get("width")), int(d.get("height"))
        except (TypeError, ValueError):
            w = h = 0
        if not (0 < w < 20000 and 0 < h < 20000):
            raise Problem("That image's size could not be read. Try a different file.")
        folder, fname = os.path.split(old_src)
        stem = re.sub(r"-\d{6}-\d{6}$", "", os.path.splitext(fname)[0])
        new_src = "%s/%s-%s.%s" % (folder, stem, time.strftime("%y%m%d-%H%M%S"), ext)
        img_rel = os.path.normpath(new_src.lstrip("/") if new_src.startswith("/")
                                   else os.path.join(os.path.dirname(page), new_src)).replace(os.sep, "/")
        if not rel_ok(img_rel) or not img_rel.startswith("assets/"):
            raise Problem("Images can only be saved inside the assets folder.")
        touched.append(img_rel)
        before = snapshot(touched)
        with open(os.path.join(ROOT, img_rel), "wb") as f:
            f.write(raw)
        tag = set_attr(set_attr(set_attr(tag, "src", new_src), "width", str(w)), "height", str(h))
    else:
        before = snapshot(touched)
    tag = set_attr(tag, "alt", alt)
    write(page, apply_edits(src, [(im["s"], im["e"], tag)]))
    record("image", before, {"kind": "image", "page": page_label(page), "old": os.path.basename(old_src),
                             "new": os.path.basename(new_src) if data else "(same picture)",
                             "note": 'description: "%s"' % alt})
    return {"ok": True, "message": "Picture replaced." if data else "Description saved.", "src": new_src, "alt": alt}


def api_undo(d):
    if not UNDO:
        raise Problem("Nothing to undo. Undo only covers changes made since the editor was started.")
    op = UNDO.pop()
    for rel, content in op["files"].items():
        p = repo_path(rel)
        if content is None:
            if os.path.exists(p):
                os.remove(p)
        else:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, "wb") as f:
                f.write(content)
    save_log(load_log()[: op["log_len"]])
    return {"ok": True, "message": "Undid the last change. Reloading."}


def api_discard(d):
    # site/ alone: this repository also holds the engine and the apps, whose unfinished work is not this editor's to undo
    tracked = [p for p in desk_paths() if git("ls-files", "--error-unmatch", "--", p)[0] == 0]
    git("reset", "-q", "--", *tracked)
    code, out = git("checkout", "--", *tracked)
    if code != 0:
        raise Problem("Could not discard: " + out)
    git("clean", "-fd", "--", *[p for p in ("site/assets", "site/blog", "slog") if os.path.exists(os.path.join(REPO, p))])
    del UNDO[:]
    save_log([])
    return {"ok": True, "message": "All unpublished changes to the site were discarded. Reloading."}


def sync_with_github(branch):
    """Bring in commits that are on GitHub but not on this Mac (for example the
    CNAME file GitHub adds when a custom domain is saved), so a push is never
    rejected. Uses a normal merge; on a conflict nothing is changed."""
    code, out = git("fetch", "origin")
    if code != 0:
        raise Problem("Could not reach GitHub to check for newer work. Check the internet connection and try again.\n\n" + out)
    code, n = git("rev-list", "--count", "HEAD..origin/%s" % branch)
    if code != 0 or not n.isdigit() or int(n) == 0:
        return ""
    code, out = git("merge", "--no-edit", "-m", "Bring in changes made on GitHub (%s)" % branch, "origin/%s" % branch)
    if code != 0:
        git("merge", "--abort")
        raise Problem("GitHub has %s change(s) on %s that clash with the edits on this Mac. Nothing was published. Ask Claude to sort this out.\n\n%s" % (n, branch, out))
    return "Brought in %s change(s) made on GitHub (%s)." % (n, branch)


def api_publish(d):
    st = git_status()
    if st["branch"] != WORK_BRANCH:
        raise Problem('The working copy is on branch "%s", not "%s". Ask Claude to sort this out before publishing.' % (st["branch"], WORK_BRANCH))
    errors = [c for c in run_checks() if c["level"] == "error"]
    if errors:
        raise Problem("Checks failed; nothing was published.")
    note = norm(d.get("note")) or "Content edits"
    steps = []
    rewritten = feeds.write()               # the RSS feeds and the sitemap follow the words just edited
    if rewritten:
        steps.append("Feeds rewritten: %s." % ", ".join(rewritten))
        st = git_status()
    if st["changed"]:
        git("add", "-A", "--", *desk_paths())
        code, out = git("commit", "-m", note, "--", *desk_paths())   # only the site and the Slog's records, whatever else is staged
        steps.append(out)
        if code != 0:
            raise Problem("Could not save a version (git commit failed):\n" + out)
    elif not st["unpushed"]:
        raise Problem("There is nothing new to publish.")
    steps.append(sync_with_github(WORK_BRANCH))
    code, out = git("push", "origin", WORK_BRANCH)
    steps.append(out)
    if code != 0:
        raise Problem("Your changes are saved as a version on this Mac, but the push to GitHub failed:\n" + out)
    del UNDO[:]
    save_log([])
    return {"ok": True, "message": "Published to staging. GitHub is now running every check on it.", "detail": "\n".join(steps)}


def staging_verdict():
    """What GitHub's checks said about the exact version on staging: None if they passed, or the reason to wait."""
    code, sha = git("rev-parse", "origin/%s" % WORK_BRANCH)
    if code != 0:
        return "Staging is not on GitHub yet. Publish to staging first."
    try:
        p = subprocess.run(["gh", "run", "list", "--workflow", "pages.yaml", "--branch", WORK_BRANCH, "--commit", sha, "--limit", "1",
                            "--json", "status,conclusion,url"], cwd=REPO, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60)
        if p.returncode != 0:
            raise ValueError(p.stdout.decode("utf-8", "replace").strip())
        runs = json.loads(p.stdout.decode("utf-8"))
    except Exception as ex:
        return "GitHub could not be asked whether the checks passed, so nothing went live.\n\n%s" % ex
    if not runs:
        return "GitHub has not started checking this version yet. Try again in a minute."
    if runs[0]["status"] != "completed":
        return "GitHub is still checking this version (up to about 25 minutes when an app changed). Try again when it is done:\n" + runs[0]["url"]
    if runs[0]["conclusion"] != "success":
        return "GitHub's checks did not pass on this version, so it can't go live. Ask Claude to look at:\n" + runs[0]["url"]
    return None


def api_golive(d):
    if d.get("confirm") != "GO LIVE":
        raise Problem('Type GO LIVE exactly to confirm.')
    st = git_status()
    if st["branch"] != WORK_BRANCH or st["changed"] or st["unpushed"]:
        raise Problem("Publish your changes to staging first. Go live only promotes what is already on staging.")
    git("fetch", "origin")
    wait = staging_verdict()
    if wait:
        raise Problem(wait)
    errors = [c for c in run_checks() if c["level"] == "error"]
    if errors:
        raise Problem("Checks failed; nothing went live.")
    # The live branch can gain commits of its own (an engine change merged there). Bring those into staging first and let
    # GitHub check the result, so what goes live is always a version that passed as a whole.
    note = sync_with_github(LIVE_BRANCH)
    if note:
        code, out = git("push", "origin", WORK_BRANCH)
        if code != 0:
            raise Problem("Go live stopped: staging could not be updated on GitHub. Nothing went live.\n\n" + out)
        raise Problem(note + " Staging now holds both. GitHub is checking it; press Go live again when that has passed. Nothing went live yet.")
    code, out = git("push", "origin", "%s:%s" % (WORK_BRANCH, LIVE_BRANCH))
    if code != 0:
        raise Problem("Go live failed; the public site did not change. Ask Claude to look at it.\n\n" + out)
    git("branch", "-f", LIVE_BRANCH, WORK_BRANCH)
    git("fetch", "origin")
    return {"ok": True, "message": "Going live: GitHub is checking and publishing it now.", "detail": out}


# ----------------------------------------------------------------- the Slog desk (Daniel, 2026-12-18)
# A post's source is Markdown in slog/<slug>.md (never uploaded); its page is written from it by tools/slog_post.py, the one
# writer, whether the Markdown came from Obsidian (the At-Etudes Slog plugin) or from the post writer here. The desk also
# hides and shows posts, deletes a post that never went live, and takes a live post down: a published address is permanent,
# so a taken-down post's address redirects to the Slog (Daniel, 2026-12-18) and its ledger line becomes a redirect.
import slog_post, etude_embed  # noqa: E402

DESK_PATHS = ("site", "slog", "tools/url_ledger.txt", "tools/site_locks.txt", "CHANGELOG.md")   # what Publish commits


def desk_paths():
    """DESK_PATHS that exist (git refuses a pathspec that matches nothing, and slog/ starts empty)"""
    return [p for p in DESK_PATHS if os.path.exists(os.path.join(REPO, p))]
SOURCES = os.path.join(REPO, "slog")
LEDGER = os.path.join(REPO, "tools", "url_ledger.txt")
LOCKS_KEY, LEDGER_KEY, CHANGELOG_KEY = ":tools/site_locks.txt", ":tools/url_ledger.txt", ":CHANGELOG.md"
SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def source_key(slug):
    return ":slog/%s.md" % slug


def read_any(key):
    with open(repo_path(key), encoding="utf-8") as f:
        return f.read()


def write_any(key, text):
    p = repo_path(key)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8", newline="") as f:
        f.write(text)


def on_branch(branch, rel):
    """is site/<rel> in what GitHub has on this branch?"""
    code, _ = git("cat-file", "-e", "origin/%s:site/%s" % (branch, rel))
    return code == 0


def post_page(slug):
    return "blog/%s/index.html" % slug


def check_slug(slug):
    if not slug or not SLUG.match(slug) or len(slug) > 80:
        raise Problem('"%s" can\'t be an address. Use lowercase letters, digits and dashes, like my-new-post.' % slug)
    return slug


def ledger_set(url, kind):
    """add `kind url` to the URL ledger, or change the kind of its line; a line is never removed here"""
    lines = read_any(LEDGER_KEY).splitlines(True)
    for n, ln in enumerate(lines):
        k, _, u = ln.strip().partition(" ")
        if u == url and not ln.startswith("#"):
            if k != kind:
                lines[n] = "%s %s\n" % (kind, url)
            break
    else:
        at = max((n for n, ln in enumerate(lines) if ln.startswith(kind + " ")), default=len(lines) - 1) + 1
        lines.insert(at, "%s %s\n" % (kind, url))
    write_any(LEDGER_KEY, "".join(lines))


def ledger_drop_unpublished(url):
    """a never-published address may leave the ledger; one the live site's ledger lists never does"""
    code, live = git("show", "origin/%s:tools/url_ledger.txt" % LIVE_BRANCH)
    if code == 0 and any(ln.split(" ", 1)[-1].strip() == url for ln in live.splitlines() if not ln.startswith("#")):
        return False
    lines = read_any(LEDGER_KEY).splitlines(True)
    keep = [ln for ln in lines if ln.startswith("#") or ln.strip().partition(" ")[2] != url]
    write_any(LEDGER_KEY, "".join(keep))
    return len(keep) != len(lines)


def relock(page):
    """re-record the étude locks of one page: the desk writes the page from the app's own links, a deliberate publish"""
    keys = set(k for k in site_locks.current() if k.startswith(page + "#")) | \
        set(k for k in site_locks.read_locks() if k.startswith(page + "#"))
    if keys:
        import io, contextlib
        with contextlib.redirect_stdout(io.StringIO()):
            site_locks.update(sorted(keys))


def rewrite_slog_list():
    text, changed = slog_post.slog_list()
    if changed:
        write("blog/index.html", text)


def site_link_ok(href):
    path = unquote(href.split("#")[0].split("?")[0])
    target = os.path.normpath(os.path.join(ROOT, path.lstrip("/")))
    if os.path.isdir(target):
        target = os.path.join(target, "index.html")
    return os.path.exists(target)


def etude_problems(page_text):
    """the player's own playable() on this page's études, before anything is written (tools/check_site.py's check)"""
    import tempfile, check_site
    with tempfile.TemporaryDirectory() as tmp:
        p = os.path.join(tmp, "blog", "x", "index.html")
        os.makedirs(os.path.dirname(p))
        with open(p, "w", encoding="utf-8") as f:
            f.write(page_text)
        probs, _, _ = check_site.check_etude_embeds(Path(tmp))
    return [re.sub(r"^etude: blog/x/index\.html, ", "", x) for x in probs]


def body_hash(md):
    import hashlib
    return hashlib.sha256(md.strip().encode("utf-8")).hexdigest()[:16]


def build_post(d, write_it):
    """the one path from Markdown to a post: plan it (write_it False) or write it. → result dict"""
    title = norm(d.get("title"))
    if not title:
        raise Problem("A post needs a title.")
    origin = d.get("from") or "sitebuilder"
    note_id = d.get("note_id") or ""
    slug = check_slug(d.get("slug") or slog_post.slugify(title))
    page, skey = post_page(slug), source_key(slug)
    page_there, src_there = os.path.exists(os.path.join(ROOT, page)), os.path.exists(repo_path(skey))
    old = {}
    if page_there or src_there:
        if not src_there:
            raise Problem("/blog/%s/ is already a post that was made before the Slog desk. Give this post its own address "
                          "(a slug: property in the note)." % slug)
        old, old_md = slog_post.read_source(read_any(skey))
        if note_id and old.get("note_id") and old["note_id"] != note_id:
            raise Problem("/blog/%s/ already belongs to another post (%s). Give this one its own address." % (slug, old.get("title")))
        if 'http-equiv="refresh"' in read(page) if page_there else False:
            raise Problem("/blog/%s/ was taken down. A new post needs a new address." % slug)
    try:
        when = (d.get("date") or old.get("date") or time.strftime("%Y-%m-%d"))[:10]
        slog_post.Date.fromisoformat(when)
    except ValueError:
        raise Problem('The date "%s" isn\'t a date. Write it as 2026-12-18.' % d.get("date"))
    files = {}
    for name, data in (d.get("files") or {}).items():
        files[os.path.basename(name)] = base64.b64decode(data.split(",")[-1])
    planned, at_line = {}, {}

    def picture(name, alt, line):
        if name.startswith("/assets/blog/"):
            rel = name.lstrip("/")
            if not os.path.exists(os.path.join(ROOT, rel)):
                raise Problem("Line %d: the picture %s is not on the site." % (line, name))
            raw = open(os.path.join(ROOT, rel), "rb").read()
        else:
            raw = files.get(os.path.basename(name))
            if raw is None:
                raise Problem("Line %d: the picture %s was not sent with the note. Is it in the vault?" % (line, name))
            ext = picture_type(raw)
            if not ext or len(raw) > 6 * 1024 * 1024:
                raise Problem("Line %d: %s can't be used. Use a PNG, JPG or WebP under 6 MB." % (line, name))
            stem = slog_post.slugify(alt)[:60].rstrip("-") or slog_post.slugify(os.path.splitext(os.path.basename(name))[0]) or "picture"
            n, rel = 1, "assets/blog/%s/%s.%s" % (slug, stem, ext)
            while (rel in planned and planned[rel] != raw) or (
                    rel not in planned and os.path.exists(os.path.join(ROOT, rel)) and open(os.path.join(ROOT, rel), "rb").read() != raw):
                n += 1
                rel = "assets/blog/%s/%s-%d.%s" % (slug, stem, n, ext)
            planned[rel] = raw
        size = slog_post.picture_size(raw)
        if not size:
            raise Problem("Line %d: the size of %s could not be read." % (line, name))
        at_line[line] = ("/" + rel, alt)
        return "/" + rel, size[0], size[1]

    md = (d.get("markdown") or "").replace("\r\n", "\n")
    try:
        body, rep = slog_post.convert(md, title=title, picture=picture)
    except slog_post.Refused as ex:
        raise Problem(str(ex)[0].upper() + str(ex)[1:])
    except ValueError as ex:
        raise Problem(str(ex))
    if not body.strip():
        raise Problem("The post has nothing in it yet.")
    lines = md.split("\n")
    for line, (src, alt) in at_line.items():
        lines[line - 1] = "![%s](%s)" % (alt, src)
    for a, b, block in sorted(rep["etude_lines"], reverse=True):   # a pasted player or link is kept as the block it carries
        lines[a:b] = ["```etude"] + block.split("\n") + ["```"]
    stored_md = "\n".join(lines)
    desc = norm(d.get("description")) or slog_post.summary_of(body)
    tags = [t.strip().lstrip("#") for t in (d.get("tags") or []) if t and t.strip()]
    listed = d.get("listed") if isinstance(d.get("listed"), bool) else old.get("listed", True)
    meta = {"title": title, "slug": slug, "date": when, "description": desc, "tags": tags, "listed": listed,
            "from": old.get("from", origin) if origin == "sitebuilder" else origin, "note_id": note_id or old.get("note_id", "")}
    if old.get("hash"):
        meta["hash"] = old["hash"]   # what Obsidian last sent: a writer edit since then shows as a difference
    text = slog_post.page(meta, body, etude_embed.FIT_SCRIPT)
    problems = ["The link to %s leads nowhere on the site." % h for h in rep["links"] if not site_link_ok(h)]
    problems += ["Étude %s" % x for x in (etude_problems(text) if rep["etudes"] else [])]
    edited_here = bool(old) and old.get("from") == "obsidian" and old.get("hash") and old.get("hash") != body_hash(old_md)
    live = on_branch(LIVE_BRANCH, page)
    result = {"ok": True, "slug": slug, "url": "/blog/%s/" % slug, "exists": bool(old), "live": live,
              "edited_here": bool(edited_here), "description_made": not norm(d.get("description")),
              "description": desc, "date": when, "listed": listed,
              "report": {"pictures": [{"name": p["name"], "alt": p["alt"]} for p in rep["pictures"]], "etudes": rep["etudes"],
                         "links": len(rep["links"]), "outside": rep["outside"], "notes": rep["notes"], "problems": problems}}
    if not write_it:
        return result
    if problems:
        raise Problem("Not saved:\n" + "\n".join(problems))
    if edited_here and not d.get("replace_edits"):
        raise Problem("This post was changed in the Sitebuilder since it came from Obsidian. Publishing the note again "
                      "replaces those changes; confirm to go ahead.")
    if origin == "obsidian":
        meta["hash"] = body_hash(stored_md)
    keys = [page, skey, "blog/index.html", LEDGER_KEY, LOCKS_KEY] + list(planned)
    before = snapshot(keys)
    for rel, raw in planned.items():
        os.makedirs(os.path.dirname(os.path.join(ROOT, rel)), exist_ok=True)
        with open(os.path.join(ROOT, rel), "wb") as f:
            f.write(raw)
    os.makedirs(os.path.dirname(os.path.join(ROOT, page)), exist_ok=True)
    write(page, text)
    write_any(skey, slog_post.write_source(meta, stored_md))
    rewrite_slog_list()
    ledger_set("/blog/%s/" % slug, "page")
    relock(page)
    record("Slog post", before, {"kind": "slog", "page": title, "old": "" if old else "(new post)", "new": "/blog/%s/" % slug,
                                 "note": "from Obsidian" if origin == "obsidian" else "written here"})
    result["message"] = ("Updated" if old else "Saved") + " /blog/%s/. Publish to staging when it looks right." % slug
    return result


def api_slog_preview(d):
    return build_post(d, False)


def api_slog_save(d):
    return build_post(d, True)


def slog_rows():
    rows = slog_post.posts()
    for r in rows:
        page = post_page(r["slug"])
        r["live"] = on_branch(LIVE_BRANCH, page)
        r["staged"] = on_branch(WORK_BRANCH, page)
        r["state"] = ("Taken down" if r["redirect"] else "Hidden" if not r["listed"] else "Live" if r["live"]
                      else "On staging" if r["staged"] else "Not published")
    return rows


def api_slog_visibility(d):
    slug = check_slug(d.get("slug"))
    page, skey, listed = post_page(slug), source_key(slug), bool(d.get("listed"))
    if not os.path.exists(os.path.join(ROOT, page)) or 'http-equiv="refresh"' in read(page):
        raise Problem("That post was not found.")
    before = snapshot([page, skey, "blog/index.html"])
    if os.path.exists(repo_path(skey)):
        meta, md = slog_post.read_source(read_any(skey))
        meta["listed"] = listed
        write_any(skey, slog_post.write_source(meta, md))
        src = read(page)
        src = src.replace('  <meta name="atetudes:listed" content="no">\n  <meta name="robots" content="noindex">\n', "")
        if not listed:
            src = src.replace('  <link rel="icon"', '  <meta name="atetudes:listed" content="no">\n  <meta name="robots" content="noindex">\n  <link rel="icon"', 1)
        write(page, src)
    else:
        src = read(page)
        src = re.sub(r'\n  <meta name="atetudes:listed" content="no">', "", src)
        if not listed:
            src = re.sub(r'(<meta property="article:published_time" content="[^"]*">)', r'\1\n  <meta name="atetudes:listed" content="no">', src, 1)
        write(page, src)
    rewrite_slog_list()
    title = slog_post.text_of(re.search(r"<h1[^>]*>(.*?)</h1>", read(page), re.S).group(1))
    record("Slog: " + ("show" if listed else "hide"), before, {"kind": "slog", "page": title, "old": "", "new": "shown" if listed else "hidden",
                                                              "note": "on the Slog page, the feeds and search" if listed else "address still works"})
    return {"ok": True, "message": ("“%s” is back on the Slog." if listed else "“%s” is hidden. Its address still works.") % title}


def archive(slug, keys):
    """copy a post's files to notes/archive/slog/<slug>-<time>/ before they leave the site (moved, never just deleted)"""
    dest = os.path.join(REPO, "notes", "archive", "slog", "%s-%s" % (slug, time.strftime("%Y%m%d-%H%M%S")))
    for k in keys:
        p = repo_path(k)
        if os.path.isfile(p):
            out = os.path.join(dest, k.lstrip(":"))
            os.makedirs(os.path.dirname(out), exist_ok=True)
            with open(p, "rb") as a, open(out, "wb") as b:
                b.write(a.read())
    return os.path.relpath(dest, REPO)


def post_files(slug):
    keys = [post_page(slug)]
    folder = os.path.join(ROOT, "assets", "blog", slug)
    if os.path.isdir(folder):
        keys += ["assets/blog/%s/%s" % (slug, f) for f in sorted(os.listdir(folder)) if os.path.isfile(os.path.join(folder, f))]
    if os.path.exists(repo_path(source_key(slug))):
        keys.append(source_key(slug))
    return keys


def api_slog_delete(d):
    slug = check_slug(d.get("slug"))
    page = post_page(slug)
    if not os.path.exists(os.path.join(ROOT, page)):
        raise Problem("That post was not found.")
    if on_branch(LIVE_BRANCH, page):
        raise Problem("That post is live, so its address is permanent. Take it down instead: its address will lead to the Slog.")
    if d.get("confirm") != "DELETE":
        raise Problem("Type DELETE to confirm.")
    title = slog_post.text_of(re.search(r"<h1[^>]*>(.*?)</h1>", read(page), re.S).group(1))
    keys = post_files(slug)
    before = snapshot(keys + ["blog/index.html", LEDGER_KEY, LOCKS_KEY])
    kept = archive(slug, keys)
    for k in keys:
        os.remove(repo_path(k))
    for folder in (os.path.join(ROOT, "blog", slug), os.path.join(ROOT, "assets", "blog", slug)):
        if os.path.isdir(folder) and not os.listdir(folder):
            os.rmdir(folder)
    ledger_drop_unpublished("/blog/%s/" % slug)
    relock(page)
    rewrite_slog_list()
    record("Slog: delete", before, {"kind": "slog", "page": title, "old": "/blog/%s/" % slug, "new": "(deleted)", "note": "copy kept in " + kept})
    return {"ok": True, "message": "“%s” was deleted. A copy is kept in %s." % (title, kept)}


def api_slog_takedown(d):
    slug = check_slug(d.get("slug"))
    page = post_page(slug)
    if not os.path.exists(os.path.join(ROOT, page)) or 'http-equiv="refresh"' in read(page):
        raise Problem("That post was not found.")
    if not on_branch(LIVE_BRANCH, page):
        raise Problem("That post never went live, so it can simply be deleted.")
    if d.get("confirm") != "TAKE DOWN":
        raise Problem("Type TAKE DOWN to confirm.")
    title = slog_post.text_of(re.search(r"<h1[^>]*>(.*?)</h1>", read(page), re.S).group(1))
    skey = source_key(slug)
    keys = [page] + ([skey] if os.path.exists(repo_path(skey)) else [])
    before = snapshot(keys + ["blog/index.html", LEDGER_KEY, LOCKS_KEY, CHANGELOG_KEY])
    kept = archive(slug, post_files(slug))
    write(page, '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <title>Taken down – At-Etudes</title>\n'
                '  <meta name="robots" content="noindex">\n  <link rel="canonical" href="https://atetudes.com/blog/">\n'
                '  <meta http-equiv="refresh" content="0; url=/blog/">\n</head>\n'
                '<body><p>This post was taken down. The Slog is at <a href="/blog/">/blog/</a>.</p></body>\n</html>\n')
    if os.path.exists(repo_path(skey)):
        os.remove(repo_path(skey))
    ledger_set("/blog/%s/" % slug, "redirect")
    relock(page)
    rewrite_slog_list()
    log = read_any(CHANGELOG_KEY)
    line = "- %s — Slog: “%s” taken down; /blog/%s/ now leads to the Slog (Daniel, in the Sitebuilder).\n" % (time.strftime("%Y-%m-%d"), title, slug)
    at = log.find("\n- ")
    write_any(CHANGELOG_KEY, log[:at + 1] + line + log[at + 1:] if at >= 0 else log + "\n" + line)
    record("Slog: take down", before, {"kind": "slog", "page": title, "old": "/blog/%s/" % slug, "new": "redirects to the Slog",
                                       "note": "copy kept in " + kept})
    return {"ok": True, "message": "“%s” was taken down. Its address now leads to the Slog; a copy is kept in %s." % (title, kept)}


ACTIONS = {"text": api_text, "image": api_image, "link": api_link, "addlink": api_addlink, "unlink": api_unlink, "undo": api_undo, "discard": api_discard,
           "publish": api_publish, "golive": api_golive, "slog_preview": api_slog_preview, "slog_save": api_slog_save,
           "slog_visibility": api_slog_visibility, "slog_delete": api_slog_delete, "slog_takedown": api_slog_takedown}

# ----------------------------------------------------------------- HTTP server
class Handler(BaseHTTPRequestHandler):
    server_version = "AtEtudesSitebuilder/1"

    def log_message(self, fmt, *args):
        pass

    def local_only(self):
        host = (self.headers.get("Host") or "").split(":")[0]
        return host in ("localhost", "127.0.0.1")

    def send(self, code, body, ctype="text/html; charset=utf-8", extra=None):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def send_json(self, obj, code=200):
        self.send(code, json.dumps(obj), "application/json")

    def do_GET(self):
        if not self.local_only():
            return self.send(403, "Local use only.")
        path = unquote(urlparse(self.path).path)
        if path.startswith("/__editor/"):
            name = path[len("/__editor/"):]
            if name in ("overlay.js", "overlay.css"):
                with open(os.path.join(HERE, name), "rb") as f:
                    return self.send(200, f.read(), "text/css" if name.endswith(".css") else "application/javascript")
            if name == "api/status":
                with LOCK:
                    return self.send_json(git_status())
            if name == "api/pages":
                with LOCK:
                    return self.send_json({"pages": site_pages()})
            if name == "api/slog":
                with LOCK:
                    return self.send_json({"posts": slog_rows()})
            if name == "api/slog/source":
                slug = (parse_qs(urlparse(self.path).query).get("slug") or [""])[0]
                with LOCK:
                    if not SLUG.match(slug) or not os.path.exists(repo_path(source_key(slug))):
                        return self.send_json({"ok": False, "message": "That post has no Markdown source here."})
                    meta, md = slog_post.read_source(read_any(source_key(slug)))
                    return self.send_json({"ok": True, "meta": meta, "markdown": md})
            if name == "api/check":
                with LOCK:
                    return self.send_json({"results": run_checks()})
            return self.send(404, "Not found")
        rel = path.lstrip("/")
        fs = os.path.join(ROOT, rel)
        if os.path.isdir(fs):
            if not path.endswith("/"):
                return self.send(301, "", extra={"Location": path + "/"})
            rel = (rel + "index.html") if rel else "index.html"
        rel = rel_ok(rel)
        if not rel or not os.path.isfile(os.path.join(ROOT, rel)):
            nf = os.path.join(ROOT, "404.html")
            return self.send(404, render_for_edit("404.html") if os.path.exists(nf) else "Not found")
        if rel.endswith(".html"):
            with LOCK:
                return self.send(200, render_for_edit(rel))
        with open(os.path.join(ROOT, rel), "rb") as f:
            return self.send(200, f.read(), mimetypes.guess_type(rel)[0] or "application/octet-stream")

    do_HEAD = do_GET

    def do_POST(self):
        if not self.local_only():
            return self.send(403, "Forbidden")
        path = urlparse(self.path).path
        if self.headers.get("X-LOF-Editor") != "1":
            return self.send(403, "Forbidden")
        name = path[len("/__editor/api/"):] if path.startswith("/__editor/api/") else ""
        action = ACTIONS.get(name)
        if not action:
            return self.send(404, "Not found")
        try:
            n = int(self.headers.get("Content-Length") or 0)
            data = json.loads(self.rfile.read(n).decode("utf-8") or "{}")
            with LOCK:
                result = action(data)
            self.send_json(result)
        except Problem as p:
            self.send_json({"ok": False, "message": str(p)})
        except Exception as ex:
            self.send_json({"ok": False, "message": "Unexpected error: %s" % ex})


def running_build():
    """The build stamp of whatever editor already answers on the port, or None."""
    try:
        from urllib.request import urlopen
        with urlopen("http://127.0.0.1:%d/__editor/api/status" % PORT, timeout=20) as r:
            return json.loads(r.read().decode("utf-8")).get("build")
    except Exception:
        return None


def stop_old_editor():
    """Stop an older editor.py holding the port. Never touches any other program."""
    try:
        out = subprocess.run(["lsof", "-nP", "-tiTCP:%d" % PORT, "-sTCP:LISTEN"],
                             stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=10).stdout.decode()
    except Exception:
        return False
    stopped = False
    for pid in [int(x) for x in out.split() if x.isdigit()]:
        if pid == os.getpid():
            continue
        try:
            cmd = subprocess.run(["ps", "-p", str(pid), "-o", "command="], stdout=subprocess.PIPE,
                                 timeout=10).stdout.decode()
            if "editor.py" not in cmd:
                print("Port %d is in use by another program: %s" % (PORT, cmd.strip()))
                continue
            os.kill(pid, signal.SIGTERM)
            stopped = True
        except Exception:
            pass
    return stopped


def main():
    if "--check" in sys.argv:
        results = run_checks()
        for r in results:
            print("%s  %s  %s" % (r["level"].upper(), r["page"] or "-", r["msg"]))
        print("%d problem(s) on %d pages." % (len(results), len(full_pages())))
        sys.exit(1 if any(r["level"] == "error" for r in results) else 0)
    code, branch = git("rev-parse", "--abbrev-ref", "HEAD")
    if code == 0 and branch != WORK_BRANCH and "--no-switch" not in sys.argv:
        _, por = git("status", "--porcelain")
        if not por.strip():
            git("checkout", WORK_BRANCH)
    url = "http://localhost:%d/" % PORT
    if "--open" in sys.argv:
        i = sys.argv.index("--open")
        if i + 1 < len(sys.argv) and sys.argv[i + 1].startswith("/"):
            url = url.rstrip("/") + sys.argv[i + 1]
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        if running_build() == BUILD:
            print("The editor is already running. Opening it.")
            webbrowser.open(url)
            return
        print("An older copy of the editor is still running. Replacing it with the current version.")
        server = None
        if stop_old_editor():
            for _ in range(20):
                try:
                    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
                    break
                except OSError:
                    time.sleep(0.25)
        if server is None:
            print("Could not replace it. Close every other Terminal window running the editor")
            print("(or restart the Mac), then double-click edit.command again.")
            return
    print("At-Etudes Sitebuilder (atetudes.com editor)")
    print("  Editing: %s" % ROOT)
    print("  Open:    %s" % url)
    print("  Close this window to stop the editor.")
    if "--no-open" not in sys.argv:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
