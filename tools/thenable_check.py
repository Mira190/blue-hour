#!/usr/bin/env python3
"""No `then` on the page's globals that harnesses await (window.__game and its kin). An object with a `then` method is a
thenable: a harness's `await page.waitForFunction('window.__game')`, or any promise resolved with the object, calls it
and waits for it to call back, which it never does. The time view's hook was named `then` for a day of December 2026
and every page check that waited on __game hung until its timeout (mem_check's 400 s, "did not load"). Fails on an
object literal assigned to or merged into window.__* that has a key named `then`.
    python3 tools/thenable_check.py
"""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEY = re.compile(r"(?:window\.__\w+\s*=\s*\{|Object\.assign\(\s*window\.__\w+\s*,\s*\{)")
bad = []
for d, _, fs in os.walk(os.path.join(ROOT, 'web')):
    if '/vendor' in d or '/data' in d:
        continue
    for f in fs:
        if not f.endswith('.js'):
            continue
        p = os.path.join(d, f)
        for n, line in enumerate(open(p, encoding='utf8', errors='replace'), 1):
            for m in KEY.finditer(line):
                depth, i, top = 1, m.end(), []
                while i < len(line) and depth:
                    c = line[i]
                    if c in '{([': depth += 1
                    elif c in '})]': depth -= 1
                    elif depth == 1:
                        top.append(c)
                    i += 1
                if re.search(r"(^|[,{\s])then\s*[:(,}]", ''.join(top)):
                    bad.append(f"{os.path.relpath(p, ROOT)}:{n}")
if bad:
    print(f"FAIL thenable  a `then` on a global the harnesses await: {', '.join(bad)} (tools/thenable_check.py)")
    sys.exit(1)
print("ok   thenable no `then` on window.__* (a harness's await of it would hang)")
