#!/usr/bin/env python3
"""A check's Python tool finds its packages on the runner that plays it.

The runners' image has Python and none of ours: .github/workflows/checks.yml installs what a target needs, a step a target.
`night` measured its stills with numpy, no step installed it, and the target failed after 17 minutes with nothing measured
(L115). This reads each target's tools (tools/check_cache.py: what check.sh runs for it, and what that reaches) and fails on a package one imports that no step for the
target installs."""
import ast
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import check_cache  # noqa: E402

PIP = {'numpy': 'numpy', 'PIL': 'pillow', 'scipy': 'scipy', 'shapely': 'shapely', 'pyproj': 'pyproj'}


def needs(path):
    """The packages a tool imports as it starts (one it asks for inside a function it may never reach is its own affair)."""
    out = set()
    for n in ast.parse(open(path, encoding='utf8').read()).body:
        for name in ([a.name for a in n.names] if isinstance(n, ast.Import) else [n.module or ''] if isinstance(n, ast.ImportFrom) else []):
            if name.split('.')[0] in PIP:
                out.add(PIP[name.split('.')[0]])
    return out


def main():
    yml = open(os.path.join(ROOT, '.github', 'workflows', 'checks.yml'), encoding='utf8').read()
    have = {}
    for t, run in re.findall(r"if: matrix\.target == '(\w+)'\n\s*run: pip install ([^#\n]*)", yml):
        have.setdefault(t, set()).update(run.split())
    bad, n = [], 0
    ran = check_cache.ran_by()
    for t in sorted(set(check_cache.HARNESS) | set(ran)):
        for f in sorted(set(check_cache.HARNESS.get(t, [])) | set(ran.get(t, ()))):
            p = os.path.join(ROOT, f)
            if f.endswith('.py') and os.path.exists(p):
                n += 1
                bad += [f'{t}: {f} imports {k}' for k in sorted(needs(p) - have.get(t, set()))]
    if bad:
        print(f"FAIL runner_imports: not installed on the target's runner (.github/workflows/checks.yml): {'; '.join(bad)}")
        sys.exit(1)
    print(f'ok   runner_imports: the packages of {n} Python tools are installed where they run')


if __name__ == '__main__':
    main()
