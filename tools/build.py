#!/usr/bin/env python3
"""Build the offline application with the Python standard library.

The order in frontend/manifest.json matters. All application sources share
one strict-mode classic script. Assets are embedded for offline use.
"""
from __future__ import annotations

import argparse
import base64
import json
from pathlib import Path
import re
import tempfile

PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / "frontend"
OUTPUT = PROJECT / "EGOX-Operations-v29.html"
TOKEN = re.compile(
    r"\{\{(?:(styles|scripts)|(text|base64):([\w./-]+))\}\}"
    r'|__egoxJSON\("([\w./-]+)"\)'
)


def read(name: str) -> bytes:
    source = (SOURCE / name).resolve()
    if not source.is_relative_to(SOURCE):
        raise ValueError(f"Invalid source path: {name}")
    return source.read_bytes()


def build() -> bytes:
    import sys
    sys.path.insert(0,str(PROJECT/'service'))
    from money.appearance import themed, table
    manifest = json.loads(read("manifest.json"))

    def substitute(match: re.Match) -> str:
        group, kind, path, json_path = match.groups()
        if json_path:
            kind, path = "json", json_path
        if group:
            paths = manifest[group]
            if not paths or len(set(paths)) != len(paths):
                raise ValueError(f"Empty group or duplicate entry: {group}")
            def compile_part(p):
                return TOKEN.sub(substitute,read(p).decode("utf-8"))
            if group=='styles':
                themed_parts = [p for p in paths if p.startswith('css/') and p!='css/fonts.css']
                vendor = ''.join(compile_part(p) for p in paths if p not in themed_parts)
                return vendor+themed(''.join(map(compile_part,themed_parts)))+read('appearance.css').decode('utf-8')+read('executive.css').decode('utf-8')+read('typography.css').decode('utf-8')
            return ''.join(map(compile_part,paths))
        payload = read(path)
        if kind == "base64":
            return base64.b64encode(payload).decode("ascii")
        source = payload.decode("utf-8")
        if kind == "json":
            json.loads(source)
            if re.search(r"</script", source, re.I):
                raise ValueError(f"Escape HTML closing tags in {path} before inlining")
            source = source.strip()
        return source

    page = TOKEN.sub(substitute, read("index.html").decode("utf-8"))
    page=page.replace('/*LANG_TABLE*/[]',table(SOURCE))
    from money.client import money_page
    page=page.replace('MONEY_EMPTY_PORTAL_32',base64.b64encode(money_page(True)).decode('ascii'))
    if TOKEN.search(page):
        raise ValueError("Unresolved template reference")
    return page.encode("utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="check the bundled HTML without writing")
    args = parser.parse_args()
    content = build()
    if args.check:
        if not OUTPUT.is_file() or OUTPUT.read_bytes() != content:
            raise SystemExit("Bundle is missing or out of date. Run python3 tools/build.py")
        print(f"OK {OUTPUT.name} ({len(content)} bytes)")
        return
    with tempfile.NamedTemporaryFile(dir=PROJECT, delete=False) as out:
        temp = Path(out.name)
        out.write(content)
    try:
        temp.replace(OUTPUT)
    finally:
        temp.unlink(missing_ok=True)
    print(f"Built {OUTPUT.name} ({len(content)} bytes)")


if __name__ == "__main__":
    main()
