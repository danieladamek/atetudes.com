"""etude_embed.py — an étude block as the markup a page carries (Sitebuilder 2; was Hugo's layouts/_markup hook, 261120).

The block is exactly what Multetudes' Settings → Copy note block copies. Nothing here reads its values or restates a rule:
whether the étude may play is the player's own playable(), asked of the finished page by tools/check_site.py.

  THE ENCODING is engine/etude-link.mjs's: the block body percent-encoded after #etude=.
  THE PATH is the block's own `app:` line: /embed/<app>/, a permanent address.
  THE HEIGHT is that app's door's measured embed.height, read from the door, never typed.
  THE FRAME FITS ITS ÉTUDE (261123): FIT_SCRIPT, once per page, sets each frame to the height its own player reports.

Used by the étude gates (tools/etude_fence.py, hub/tests/player_door.py), and by the Slog desk when it arrives.
"""
import json
import re
import subprocess
from pathlib import Path
from urllib.parse import quote

REPO = Path(__file__).resolve().parent.parent
BODY = re.compile(r"(<!-- POST BODY -->).*?(<!-- /POST BODY -->)", re.S)
FIT_SCRIPT = ('<script>addEventListener("message",function(e){var m=e.data;if(e.origin!==location.origin||!m||m.type!=="atetudes:player-height"'
              '||typeof m.height!=="number"||!(m.height>0))return;document.querySelectorAll("iframe[data-etude-player]").forEach(function(f)'
              '{if(f.contentWindow===e.source)f.style.height=Math.ceil(m.height)+"px"})});</script>')


def door_height(app):
    js = "process.stdout.write(JSON.stringify((await import(process.argv[1])).default.embed?.height ?? null))"
    r = subprocess.run(["node", "--input-type=module", "-e", js, (REPO / "hub" / "doors" / f"{app}.door.mjs").as_uri()],
                       cwd=REPO, capture_output=True, text=True)
    h = json.loads(r.stdout) if r.returncode == 0 else None
    if not h:
        raise ValueError(f"the {app} door states no embed.height: it has no player")
    return h


def markup(block):
    """a note block (with or without its ```etude fence) → the embed markup; ValueError if it names no app"""
    body = re.sub(r"^```etude[ \t]*\n|\n```[ \t]*$", "", block.strip()).strip()
    m = re.search(r"^app:[ \t]*([a-z0-9-]+)[ \t]*$", body, re.M)
    if not m:
        raise ValueError("an étude block carries no app: line — it cannot name a player")
    app, frag = m.group(1), "#etude=" + quote(body, safe="")
    return (f'<div class="etude-embed">\n<iframe src="/embed/{app}/{frag}" title="An étude on the neck, from At-Etudes" loading="lazy" '
            f'data-etude-player style="display:block;width:100%;height:{door_height(app)}px;border:0"></iframe>\n'
            f'<p><a href="/studies/{app}/study.html{frag}">Play this étude on At-Etudes</a></p>\n</div>')


def test_post(root, slug, body_html):
    """a throwaway post in a COPY of the site: a real post's page, chrome and stylesheet, with this body (gates only)"""
    if root.resolve() == (REPO / "site").resolve():
        raise SystemExit("a test post never goes into the real site")
    src = next(p for p in sorted((root / "blog").glob("*/index.html")) if BODY.search(p.read_text(encoding="utf-8")))
    page = BODY.sub(lambda m: f"{m.group(1)}\n{body_html}\n{FIT_SCRIPT}\n{m.group(2)}", src.read_text(encoding="utf-8"))
    out = root / "blog" / slug / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page, encoding="utf-8")
    return out
