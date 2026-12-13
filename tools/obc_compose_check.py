#!/usr/bin/env python3
"""Every wrapper of three.js's Material.prototype.onBeforeCompile is laid over the one already there (docs/LESSONS.md, "A
wrapper of a shared hook takes it from the one before"). glcare.js's guard fits each program to the GPU's texture units from
that property's accessor; lens.js laid its own accessor over it for the thin things seen past, kept each material's function
itself, and three.js compiled every patched material unfitted: 21 samplers where a 16-unit GPU (Apple's, most phones') links
16, and only main's full run (gl) saw it (December 2026). So a script of web/ that defines that property reads the
descriptor already there (Object.getOwnPropertyDescriptor(..., 'onBeforeCompile')) in the same function, before it.

    python3 tools/obc_compose_check.py        web/'s scripts; exit 1 on a wrapper that does not read the one below it
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEF = re.compile(r"defineProperty\(\s*\w+\s*,\s*'onBeforeCompile'")
READ = re.compile(r"getOwnPropertyDescriptor\(\s*\w+\s*,\s*'onBeforeCompile'\s*\)")


def main():
    bad, n = [], 0
    files = sorted(glob.glob(os.path.join(ROOT, 'web', '*.js')) + glob.glob(os.path.join(ROOT, 'web', 'game', '*.js')))
    for f in files:
        src = open(f, encoding='utf-8').read()
        for m in DEF.finditer(src):
            n += 1
            fn = src.rfind('function ', 0, m.start())  # (the function it is in: the read must come before it there)
            if not READ.search(src, fn if fn >= 0 else 0, m.start()):
                bad.append(f"{os.path.relpath(f, ROOT)}:{src.count(chr(10), 0, m.start()) + 1}")
    for b in bad:
        print(f"FAIL obc_compose {b}: Material's onBeforeCompile defined without reading the accessor already there "
              f"(Object.getOwnPropertyDescriptor(P, 'onBeforeCompile')): a wrapper laid over glcare.js's takes its fitting away")
    if not bad:
        print(f"ok   obc_compose {n} wrappers of Material's onBeforeCompile, each laid over the one already there")
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
