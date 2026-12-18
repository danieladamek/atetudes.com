#!/usr/bin/env python3
"""etude_guest.py — an étude from ANY app, as the live markup a Slog post carries (2026-12-18).

The player (/embed/multetudes/, tools/etude_embed.py) plays Multetudes' neck only. A guest is the Focus journal's way
of showing an étude: the app itself, in a frame, showing only the cards named (hub/focus-seam.mjs). This writes the
markup site/assets/etude-guest.js fills in.

  THE ÉTUDE comes as an étude link (#etude=…, what an app's Open link and the journal's links carry). It is read by
  engine/etude-link.mjs fromFragment, the one reader, which also draws the §6 line; a refusal stops here. The snapshot
  it reads is what the frame is handed, and the link stays under the frame as the plain way to open it.
  THE CARDS are the app's own card ids (its focusSeam cards); the gate checks the étude, not the cards.

tools/check_site.py reads every guest back the same way and asserts the data is the link's étude.

    python3 tools/etude_guest.py '<#etude=… or a URL holding one>' CARD[,CARD…]    prints the markup
"""
import html
import json
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SCRIPT = '<script src="/assets/etude-guest.js" defer></script>'

READ = """import { fromFragment } from './engine/etude-link.mjs';
const out = JSON.parse(process.argv[1]).map((h) => { const r = fromFragment(h); return r.reason ? { reason: r.reason } : { app: r.app, v: r.v, snapshot: r.snapshot }; });
process.stdout.write(JSON.stringify(out));"""


def read_links(frags):
    """[#etude=…] → [{app, v, snapshot} or {reason}], by the engine's own reader"""
    r = subprocess.run(["node", "--input-type=module", "-e", READ, json.dumps(frags)], cwd=REPO, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError("the étude link reader did not run: " + r.stderr.strip()[:300])
    return json.loads(r.stdout)


def markup(link, cards):
    frag = link[link.index("#"):] if "#" in link else link
    got = read_links([frag])[0]
    if "reason" in got:
        raise ValueError(got["reason"])
    if not cards:
        raise ValueError("a guest shows at least one card")
    app = got["app"]
    data = html.escape(json.dumps(got["snapshot"], ensure_ascii=False, separators=(",", ":")), quote=True)
    return (f'<div class="etude-embed" data-etude-guest="{app}" data-cards="{",".join(cards)}" data-etude="{data}">\n'
            f'<p><a href="/studies/{app}/study.html{frag}">Open this étude on At-Etudes</a></p>\n</div>')


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    print(markup(sys.argv[1], [c for c in sys.argv[2].split(",") if c]))
