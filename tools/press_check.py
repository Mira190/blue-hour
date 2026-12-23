#!/usr/bin/env python3
"""A harness presses at an element through tools/press.js, which waits until the element is on top where it is pressed.

A press made at an element's box the moment it was laid out pressed under whatever the page put over it in between: the
way in's veil took ux_flow's tap on the pause button, and sixteen harnesses pressed the same way (docs/LESSONS.md L40,
13 December 2026). This fails a raw press (page.mouse.click/down, page.touchscreen.tap) in tools/*.js whose line, or the
four before it, reads an element's box (boundingBox(), getBoundingClientRect()), outside tools/press.js. A raw press that
is not at an element (a drag across the 3D scene, a tap anywhere on the title) says so on its line: `// press: <why>`.

    python3 tools/press_check.py          exit 1 on a raw press at an element's box
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = re.compile(r'\b(?:mouse\.(?:click|down)|touchscreen\.tap)\(')
BOX = re.compile(r'boundingBox\(|getBoundingClientRect\(')
BACK = 4
# a press given a short time and its failure swallowed: a Playwright tap or click under SHORT ms with .catch on its line
# gives up on the wall's clock, and the harness goes on with no press made (walk1's pause, issue 333). Through press.js
# its time counts the page's answers instead
SHORT = 15000
# and a wait given a short time with its failure ignored: waitForFunction or waitForSelector under SHORT ms caught with a
# catch that does nothing ran out on a slow runner and the harness went on to judge the page as if it had come: the radio's
# card read at the first frame of its fade (audio, run 49341909232). Longer, or with its reason on the line: `// wait: <why>`
WAIT = re.compile(r'\.(?:waitForFunction|waitForSelector)\(')
WTIME = re.compile(r'timeout:\s*(\d+)')
IGNORED = re.compile(r'\.catch\(\(?\w*\)?\s*=>\s*(?:\{\s*\}|null|undefined|false|0)\s*\)')
PWTAP = re.compile(r'\.(?:tap|click)\((?:[^()]|\([^()]*\))*timeout:\s*(\d+)')


def scan(path):
    out = []
    lines = open(path, encoding='utf8', errors='replace').read().split('\n')
    for i, line in enumerate(lines):
        if not RAW.search(line) or '// press:' in line:
            continue
        near = '\n'.join(lines[max(0, i - BACK):i + 1])
        if BOX.search(near):
            out.append((i + 1, line.strip()[:120]))
    return out


def waits(path):
    out = []
    for i, line in enumerate(open(path, encoding='utf8', errors='replace').read().split('\n')):
        if '// wait:' in line:
            continue
        for m in WAIT.finditer(line):
            seg = line[m.start():m.start() + 700]
            t = WTIME.search(seg)
            if t and int(t.group(1)) < SHORT and IGNORED.search(seg):
                out.append((i + 1, line.strip()[:120]))
    return out


def short(path):
    out = []
    for i, line in enumerate(open(path, encoding='utf8', errors='replace').read().split('\n')):
        if '// press:' in line or '.catch(' not in line:
            continue
        for m in PWTAP.finditer(line):
            if int(m.group(1)) < SHORT and 'press(' not in line[max(0, m.start() - 40):m.start() + 1]:
                out.append((i + 1, line.strip()[:120]))
    return out


def main():
    bad = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'tools', '*.js'))):
        if os.path.basename(f) == 'press.js':
            continue
        for n, line in scan(f):
            bad.append(f'{os.path.relpath(f, ROOT)}:{n}: a raw press at an element\'s box, not through tools/press.js: {line}')
        for n, line in waits(f):
            bad.append(f'{os.path.relpath(f, ROOT)}:{n}: a wait given under {SHORT // 1000} s, its failure ignored (longer, or its reason on the line: // wait: ...): {line}')
        for n, line in short(f):
            bad.append(f'{os.path.relpath(f, ROOT)}:{n}: a tap given under {SHORT // 1000} s, its failure swallowed (press(p, sel, {{ timeout }}) counts the page\'s answers): {line}')
    # (and press.js waits on a slow page's answers: played against a page that answers each look in 1.3 s, as a phone's did
    # on a runner, a press with 4 s must find its button; a look cut at 1000 ms said "not in the page" of a button that was
    # there, walk2's Radio, train-5, December 2026)
    slow = r"""
const { onTop } = require(process.argv[1]);
const late = ms => new Promise(r => setTimeout(r, ms));
const loc = { evaluate: (fn, off, o) => Promise.race([late(1300).then(() => ({ ok: true, x: 5, y: 5 })),
  late(o && o.timeout || 30000).then(() => { throw new Error(`TimeoutError: locator.evaluate: Timeout ${o.timeout}ms exceeded`); })]),
  count: () => late(300).then(() => 1) };
const p = { waitForTimeout: ms => late(ms) };
onTop(p, loc, { timeout: 4000 }).then(r => { console.log('found'); }, e => { console.log('missed: ' + e.message); });
"""
    import subprocess
    r = subprocess.run(['node', '-e', slow, os.path.join(ROOT, 'tools', 'press.js')], capture_output=True, text=True, timeout=60)
    if r.stdout.strip() != 'found':
        bad.append(f"tools/press.js: on a page that answers in 1.3 s, a press with 4 s did not find its button ({(r.stdout or r.stderr).strip()[:160]})")
    # (and pressAt by the same rule: each look answered in 1.3 s, a veil over the point for the first three, then the canvas;
    # given up on the wall's clock at 4 s it pressed nothing, three looks answered)
    slow_at = r"""
const { pressAt } = require(process.argv[1]);
const late = ms => new Promise(r => setTimeout(r, ms));
let looks = 0, pressed = false;
const p = { evaluate: () => late(1300).then(() => (++looks <= 3 ? 'under div#veil' : '')), waitForTimeout: ms => late(ms),
  mouse: { click: async () => { pressed = true; } }, touchscreen: { tap: async () => { pressed = true; } } };
pressAt(p, 5, 5, 'canvas', { timeout: 4000 }).then(() => console.log(pressed ? 'found' : 'not pressed'), e => console.log('missed: ' + e.message));
"""
    r = subprocess.run(['node', '-e', slow_at, os.path.join(ROOT, 'tools', 'press.js')], capture_output=True, text=True, timeout=60)
    if r.stdout.strip() != 'found':
        bad.append(f"tools/press.js: pressAt on a page that answers in 1.3 s, a veil over the point for three looks, given 4 s, did not press ({(r.stdout or r.stderr).strip()[:160]})")
    for b in bad:
        print(f'FAIL press    {b}')
    if bad:
        print(f'FAIL press    {len(bad)} presses not through tools/press.js or given up on the wall\'s clock (press(p, sel) or pressAt(p, x, y, sel); a press not at an element says why: // press: ...)')
        return 1
    print('ok   press    every press at an element goes through tools/press.js, which waits for it to be on top and gives up only once the page has answered; no short wait\'s failure ignored without its reason')
    return 0


if __name__ == '__main__':
    sys.exit(main())
