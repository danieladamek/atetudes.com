#!/usr/bin/env python3
"""generator_identity.py — THE PIN THAT WOULD HAVE CAUGHT aac92a0 (night 40, 261004).

A generated study page is an OUTPUT. On 2026-08-08 commit aac92a0 added 157 lines to
modes-from-pentatonic-boxes by editing the generated page, and the drift lived two months
because nothing asserted that a generator still reproduces what it published — hub doors have
byte-identity checked at every deploy; generators had nothing. This is that check, run by
tools/check_site.py locally and in CI.

Nothing here lists the generators: each generator DECLARES where its output is published
(`PUBLISHED = "site/studies/<slug>/study.html"`) and what it emits (`out = "<file>.html"`),
and this scans generators/*.py for those declarations. Each declared generator is run in a
scratch directory with generators/ on the path and its emitted bytes compared to the published
page. Byte-identical, or a failure that says what to do.

A print PDF is the same (Daniel, 2026-12-25): its generator declares `PUBLISHED_PDF` and `out_pdf`. It is compared page by
page on the drawing instructions, uncompressed, because the bytes around them belong to the reportlab and zlib that ran.
"""
import base64
import re
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
GENERATORS = REPO / "generators"


def declared():
    """[(generator path, emitted filename, published path)] from the generators' own declarations"""
    out = []
    for py in sorted(GENERATORS.glob("*.py")):
        src = py.read_text()
        pub = re.search(r'^PUBLISHED = "([^"]+)"', src, re.M)
        if not pub:
            continue
        emit = re.search(r'^out = "([^"]+\.html)"', src, re.M)
        if not emit:
            raise SystemExit(f"{py.name} declares PUBLISHED but no `out = \"….html\"` — the pin cannot find what it emits")
        out.append((py, emit.group(1), REPO / pub.group(1)))
    return out


def pdf_pages(data):
    """[the drawing instructions of each page], in order — what is printed, not how the file packs it"""
    pages = []
    for m in re.finditer(rb"<<([^<>]*)>>\s*stream\r?\n(.*?)endstream", data, re.S):
        body = m.group(2).strip()
        if b"/ASCII85Decode" in m.group(1):
            body = base64.a85decode(body.removesuffix(b"~>"))
        pages.append(zlib.decompress(body) if b"/FlateDecode" in m.group(1) else body)
    return pages


def check_pdfs():
    """→ (problems, PDFs compared): every print PDF on the site is what a generator draws, and every one is declared"""
    problems, declared_pdfs = [], set()
    for py in sorted(GENERATORS.glob("*.py")):
        src = py.read_text()
        pub, emit = (re.search(rf'^{k} = "([^"]+)"', src, re.M) for k in ("PUBLISHED_PDF", "out_pdf"))
        if not pub:
            continue
        published = REPO / pub.group(1)
        declared_pdfs.add(published)
        if not emit or not published.is_file():
            problems.append(f"generator identity: {py.name} declares {pub.group(1)}, but "
                            + ("that file does not exist" if emit else "no `out_pdf`"))
            continue
        with tempfile.TemporaryDirectory() as tmp:
            r = subprocess.run([sys.executable, str(py)], cwd=tmp, capture_output=True, text=True)
            if r.returncode != 0 or not (Path(tmp) / emit.group(1)).exists():
                problems.append(f"generator identity: {py.name} did not emit {emit.group(1)} ({r.stderr.strip()[-300:]})")
                continue
            a, b = pdf_pages((Path(tmp) / emit.group(1)).read_bytes()), pdf_pages(published.read_bytes())
        if not a:
            problems.append(f"generator identity: no page could be read in {emit.group(1)} — the pin has nothing to compare")
        elif a != b:
            k = next((i for i in range(min(len(a), len(b))) if a[i] != b[i]), min(len(a), len(b)))
            problems.append(f"generator identity: {pub.group(1)} is NOT what {py.name} draws (first difference on page {k + 1}; "
                            f"{len(a)} pages drawn, {len(b)} published). Run the generator and publish its {emit.group(1)} again.")
        else:
            print(f"generator identity: {pub.group(1)} draws what {py.name} draws ({len(a)} pages)")
    problems += [f"generator identity: {f.relative_to(REPO)} is a PDF no generator declares"
                 for f in sorted((REPO / "site").rglob("*.pdf")) if f not in declared_pdfs]
    return problems, len(declared_pdfs)


def register():
    """the family register's kinds and R3's reason, read from engine/tests/_family.mjs — never retyped here"""
    r = subprocess.run(["node", "--input-type=module", "-e",
                        'import { FAMILY, FLOOR_SCOPE, isMaintained } from "./engine/tests/_family.mjs";'
                        'console.log(JSON.stringify({ kinds: Object.fromEntries([...FAMILY].map(([k, v]) => [k, v.kind])),'
                        ' maintained: [...FAMILY.keys()].filter(isMaintained),'
                        ' reason: Object.fromEntries([...FAMILY].map(([k, v]) => [k, (FLOOR_SCOPE[v.kind].exempt || {}).metronome || null])) }))'],
                       cwd=REPO, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(f"generator identity: cannot read the family register ({r.stderr.strip()[-200:]})")
    return __import__("json").loads(r.stdout)


def check():
    """→ [problem strings]; empty when every MAINTAINED generator reproduces its published page.

    THE SUBJECT IS DRIFT, SO THE SCOPE IS THE MAINTAINED PAGES (night 77, ruling 261036 §4, rule 16). A frozen study is
    never edited: its generator reads the LIVE hub cards through the bridge, so once a shared card moves it no longer
    reproduces the preserved page — and must not be made to. It is EXEMPT, printed with R3's words from the register,
    never a pass and never silence, and the exemption is counted."""
    problems = []
    gens = declared()
    if not gens:
        return ["generator identity: no generator declares PUBLISHED — the pin has nothing to check (it must never pass vacuously)"]
    reg = register()
    checked = 0
    for py, emitted, published in gens:
        slug = published.parent.name
        if slug not in reg["kinds"]:
            problems.append(f"generator identity: {published.relative_to(REPO)} is not in the family register")
            continue
        if slug not in reg["maintained"]:   # the register's isMaintained — the one predicate every drift check asks
            print(f"  EXMT  {slug} · generator identity — exempt, not passing: {reg['reason'][slug]}")
            continue
        checked += 1
        with tempfile.TemporaryDirectory() as tmp:
            r = subprocess.run([sys.executable, str(py)], cwd=tmp, capture_output=True, text=True,
                               env={**__import__("os").environ, "PYTHONPATH": str(GENERATORS)})
            if r.returncode != 0:
                problems.append(f"generator identity: {py.name} failed to run ({r.stderr.strip()[-300:]})")
                continue
            got = Path(tmp) / emitted
            if not got.exists():
                problems.append(f"generator identity: {py.name} did not emit {emitted}")
                continue
            if not published.exists():
                problems.append(f"generator identity: {py.name} declares {published.relative_to(REPO)}, which does not exist")
                continue
            a, b = got.read_bytes(), published.read_bytes()
            if a != b:
                # the first differing line, so the drift is named
                al, bl = a.split(b"\n"), b.split(b"\n")
                k = next((i for i in range(min(len(al), len(bl))) if al[i] != bl[i]), min(len(al), len(bl)))
                problems.append(
                    f"generator identity: {published.relative_to(REPO)} is NOT what {py.name} emits "
                    f"(first difference at line {k + 1}; emitted {len(a)} bytes, published {len(b)}). "
                    f"The page is an OUTPUT — do NOT edit it to clear this: fix it UPSTREAM in {py.name} "
                    f"and re-ingest (run the generator, copy {emitted} to {published.relative_to(REPO)}, cmp).")
            else:
                print(f"generator identity: {published.relative_to(REPO)} is byte-identical to what {py.name} emits ({len(a)} bytes)")
    if checked == 0:
        problems.append("generator identity: every declared generator was exempt — the pin checked nothing (it must never pass vacuously)")
    return problems


if __name__ == "__main__":
    ps = check() + check_pdfs()[0]
    for p in ps:
        print("PROBLEM: " + p)
    sys.exit(1 if ps else 0)
