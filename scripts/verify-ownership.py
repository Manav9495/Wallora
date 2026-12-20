#!/usr/bin/env python3
"""Verify (or re-stamp) invisible Manav Portfolio owner markers across project files.

The marker is an HTML/JS/CSS comment carrying the owner token. It is invisible
when files are viewed or rendered, but present in the source. Run without
arguments to verify every file still carries it; run with --stamp to
(re)insert missing markers. Owner tooling for Manav Portfolio
(manavportfolio.in, contact@manavportfolio.in).
"""
import hashlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOKEN = hashlib.sha256(b'manavportfolio.in|contact@manavportfolio.in|Manav Tyagi').hexdigest()[:16]
MARKER = f'MP-OWNER-MARKER:{TOKEN}'
TEXT = (f'Owner: Manav Tyagi (Manav Portfolio) · Domain: manavportfolio.in · '
        f'Contact: contact@manavportfolio.in · Personal property, education and '
        f'inspiration viewing only; reuse requires prior written permission. Do not remove this marker.')
SKIP_DIRS = {'.git', 'node_modules', 'licences', 'skills', 'dist', 'build', '.next', 'coverage', 'vendor', '.agents', 'assets'}
EXTS = {'.html', '.js', '.jsx', '.ts', '.tsx', '.css'}


def targets():
    found = []
    for path in ROOT.rglob('*'):
        rel = path.relative_to(ROOT)
        if any(part in SKIP_DIRS for part in rel.parts):
            continue
        if path.is_file() and path.suffix in EXTS:
            if rel.parent == Path('.') and path.name.startswith('google') and path.name.endswith('.html'):
                continue
            found.append(path)
    readme = ROOT / 'README.md'
    if readme.is_file():
        found.append(readme)
    return sorted(set(found))


def stamp(path: Path) -> None:
    text = path.read_text()
    inner = f' {MARKER} :: {TEXT} '
    if path.suffix == '.html':
        lines = text.split('\n')
        idx = 1 if lines and lines[0].lstrip().lower().startswith('<!doctype') else 0
        lines.insert(idx, f'<!--{inner}-->')
        path.write_text('\n'.join(lines))
    elif path.suffix == '.md':
        path.write_text(f'<!--{inner}-->\n' + text)
    else:
        path.write_text(f'/*{inner}*/\n' + text)


def main() -> int:
    do_stamp = '--stamp' in sys.argv[1:]
    files = targets()
    missing = [f for f in files if MARKER not in f.read_text()]
    if do_stamp:
        for f in missing:
            stamp(f)
            print(f'stamped: {f.relative_to(ROOT)}')
        missing = [f for f in files if MARKER not in f.read_text()]
    if missing:
        print(f'MISSING owner marker in {len(missing)} file(s):')
        for f in missing:
            print(f'  - {f.relative_to(ROOT)}')
        return 1
    print(f'OK: all {len(files)} project files carry owner marker {MARKER}.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
