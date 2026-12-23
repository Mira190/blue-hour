#!/usr/bin/env python3
"""A harness that waits for the world waits on the world's clock (docs/LESSONS.md, "A harness that waits for the world on the
wall's clock"). A wait that steps the game (g.frame(dt), a world's frame) until something happens in it, a car, a talk ended,
a walk come to rest, is a wait for the world, and a runner three times slower than a session's machine plays the same
world seconds in three times the wall's: bounded by the wall alone, it gives up before the world gets there, and the check
fails on nothing (commissions_play's walk, bar_play's and shift_play's doors, purse_play's rest; December 2026).

So a waitForFunction() whose function, or a loop whose condition reads the wall (Date.now(), performance.now()), that steps
the world (.frame( inside it), or a waitForFunction that watches it (the walk's arrival, a shot: .arriving(), cine.active), must also be bounded in the world's seconds: it counts what it stepped (a counter compared
in the condition or the function: `i < N`, `s < S`, `stepped`), or it uses tools/world_wait.js. A wait for loading (the page,
a model, a picture) is the wall's, rightly, and steps nothing. A wait that is the wall's for a reason says so on its line or the line above with
`wall-clock:` and the reason.

    python3 tools/world_clock_check.py        tools/'s harnesses; exit 1 on a wait for the world bounded by the wall alone
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STEP = re.compile(r'\.frame\(\s*[\d.]')          # (g.frame(0.05): the world stepped; .frame(dt) of the game's own loop is not a harness's)
# (and a wait that watches the world without stepping it: for the walk's arrival or a shot to end, which only the world's frames
# end. furnish_play waited 90 s of the wall for !arriving() and read the button under it: flat on a phone, December 2026)
WATCH = re.compile(r'\.arriving\(\)|cine\.active')
# (what only the page's own loop plays, game.js frame(now): the pastimes (a site built or let go, a machine's can, a room handed
# back), the finds, the stray, the secrets. __game.frame(dt) steps the world but not these, so a wait for them counted in the
# harness's steps waited the wall's time: purse_play's can and bar_play's walk away, ride3, December 2026)
PAGE = re.compile(r'pastimes|\.vending\b|\.sites\(\)|\.busk\b|\.live\b|\.finds\b|\.stray\b|\.secrets\b')
SLEEP = re.compile(r'waitForTimeout\(|setTimeout\(|\bframes\(\s*\d')
PAGE_T = re.compile(r'\.t\(\)|pageWait|pageT\(')
# (the prompt's words and buttons, which the page's own frame writes and __game.frame(dt) does not: read in the task that steps the
# world, they are what the last drawn frame left. "Arrange the room" not offered, flat on a phone, issue 330)
PROMPT = re.compile(r'gp-(?:main|alt|text)|g-prompt')
LATER = re.compile(r'\bawait\b|requestAnimationFrame|setTimeout|\}\s*(?:,[^()\n]*)?\)|=>')
WALL = re.compile(r'Date\.now\(\)|performance\.now\(\)|timeout\s*:')
GAME = re.compile(r'\b(?:i|k|n|s|steps?|stepped|gs|gT|game[A-Za-z]*|world[A-Za-z]*)\s*(?:<|<=)\s*[\w.(]|worldWait|worldFor|pageWait|world_wait|__wT|gameS|\.t\(\)\s*-\s*\w+\s*<|pageT\(p\)\)\s*-\s*\w+\s*<')  # (g.t() - t0 < S: the page's own seconds)


VERDICT = re.compile(r'timeout: (?:\d{4}|[12]\d{4})\b[^\n;]{0,40}\}\)\.then\(\(\) => true, \(\) => false\)')
# (a key that walks or drives, held for a time of the wall: 2.5 s of it were 0.2 s of a page that draws a frame in one, and the
# car had not moved. mem's peek_check on main, L181)
HELD = re.compile(r"keyboard\.down\('(?:[wasd]|Key[WASD]|Arrow\w+)'\);\s*await \w+\.waitForTimeout\(\d")


def calls(src, name):
    """(start, text) of each name( ... ) call, its parentheses balanced (strings and comments skipped roughly)"""
    out = []
    for m in re.finditer(re.escape(name) + r'\s*\(', src):
        i, depth, q = m.end(), 1, None
        while i < len(src) and depth:
            c = src[i]
            if q:
                if c == '\\':
                    i += 2
                    continue
                if c == q:
                    q = None
            elif c in '\'"`':
                q = c
            elif c == '(':
                depth += 1
            elif c == ')':
                depth -= 1
            i += 1
        out.append((m.start(), src[m.start():i]))
    return out


def loops(src):
    """(start, condition, body) of each for/while loop whose condition reads the wall"""
    out = []
    for m in re.finditer(r'\b(for|while)\s*\(', src):
        i, depth = m.end(), 1
        while i < len(src) and depth:
            depth += {'(': 1, ')': -1}.get(src[i], 0)
            i += 1
        cond = src[m.end():i - 1]
        if not re.search(r'Date\.now\(\)|performance\.now\(\)', cond):
            continue
        j = i
        while j < len(src) and src[j] in ' \t\n':
            j += 1
        if j < len(src) and src[j] == '{':
            k, d = j + 1, 1
            while k < len(src) and d:
                d += {'{': 1, '}': -1}.get(src[k], 0)
                k += 1
            body = src[j:k]
        else:
            k = src.find(';', j)
            body = src[j:k + 1]
        out.append((m.start(), cond, body))
    return out


def all_loops(src):
    """(start, condition, body) of each for/while loop with a braced body"""
    out = []
    for m in re.finditer(r'\b(for|while)\s*\(', src):
        i, depth = m.end(), 1
        while i < len(src) and depth:
            depth += {'(': 1, ')': -1}.get(src[i], 0)
            i += 1
        j = i
        while j < len(src) and src[j] in ' \t\n':
            j += 1
        if j >= len(src) or src[j] != '{':
            continue
        k, d = j + 1, 1
        while k < len(src) and d:
            d += {'{': 1, '}': -1}.get(src[k], 0)
            k += 1
        out.append((m.start(), src[m.end():i - 1], src[j:k]))
    return out


def main():
    bad, n = [], 0
    files = sorted(glob.glob(os.path.join(ROOT, 'tools', '*.js')) + glob.glob(os.path.join(ROOT, 'tools', '*.mjs')))
    for f in files:
        src = open(f, encoding='utf-8').read()
        rel = os.path.relpath(f, ROOT)
        line = lambda at: src.count('\n', 0, at) + 1
        lineText = lambda at: '\n'.join(src.splitlines()[max(0, line(at) - 2):line(at)]) if src else ''  # (the line and the one above it)
        for at, text in calls(src, 'waitForFunction'):
            if not (STEP.search(text) or WATCH.search(text)):
                continue
            n += 1
            if GAME.search(text) or 'wall-clock:' in lineText(at) or 'wall-clock:' in text:
                continue
            bad.append((rel, line(at), 'a waitForFunction that steps or watches the world, bounded by its timeout on the wall alone'))
        # (and a short wait of the wall whose end is a verdict: ten seconds are one or two frames of a runner that draws each whole.
        # The last card's picture and the story's menu, L181: tools/world_wait.js frameWait)
        for m in HELD.finditer(src):
            n += 1
            if 'wall-clock:' not in lineText(m.start()):
                bad.append((rel, line(m.start()), "a key that walks or drives held for a time of the wall (tools/world_wait.js holdKey)"))
        for m in VERDICT.finditer(src):
            n += 1
            if 'worldFor(' in lineText(m.start()).splitlines()[-1] or 'wall-clock:' in lineText(m.start()):
                continue
            bad.append((rel, line(m.start()), "a wait of under 30 s of the wall whose end is taken for an answer: a page may have drawn one frame in it "
                        "(tools/world_wait.js frameWait)"))
        for at, cond, body in loops(src):
            if not STEP.search(body):
                continue
            n += 1
            if GAME.search(cond) or 'wall-clock:' in lineText(at):
                continue
            bad.append((rel, line(at), 'a loop that steps the world while the wall allows'))
        for m in STEP.finditer(src):
            got = PROMPT.search(src, m.end(), m.end() + 1500)
            if not got or LATER.search(src, m.end(), got.start()):
                continue
            # (asked again and again until it is so, a poll reads the frame drawn since)
            if any(at < m.start() < at + len(t) for nm in ('worldFor', 'worldWait', 'pageWait', 'waitForFunction') for at, t in calls(src, nm)) or 'page-frame:' in lineText(m.start()):
                continue
            bad.append((rel, line(m.start()), "the prompt read in the same breath as the world is stepped: the page's own frame writes "
                        "it, so wait for one (tools/world_wait.js worldFor)"))
        # (and a helper the harness reads them through: const R = () => G(() => window.__game.pastimes.ramen.state))
        helpers = [m.group(1) for m in re.finditer(r'\bconst\s+(\w+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>[^\n]*', src) if PAGE.search(m.group(0))]
        reads = re.compile(r'\b(?:' + '|'.join(map(re.escape, helpers)) + r')\(') if helpers else None
        for at, cond, body in all_loops(src):
            if not (PAGE.search(cond) or (reads and reads.search(cond))) or not (STEP.search(body) or SLEEP.search(body)):
                continue
            n += 1
            if PAGE_T.search(cond) or 'wall-clock:' in lineText(at) or 'wall-clock:' in body or '.update(' in body:
                continue
            bad.append((rel, line(at), "a wait for what the page's own loop plays (pastimes, finds, stray, secrets), counted in the "
                        "harness's steps and the wall's sleeps: tools/world_wait.js pageWait, or bound it by __game.t()"))
    for rel, ln, why in bad:
        print(f"FAIL world_clock {rel}:{ln}: {why}: bound it in the world's seconds as well (a count of what it stepped, or "
              f"tools/world_wait.js), the wall only as a guard against a world that stopped")
    if not bad:
        print(f"ok   world_clock {n} waits in tools/ that step the world, each bounded in the world's seconds")
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
