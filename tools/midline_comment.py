#!/usr/bin/env python3
"""No line comment that ends a line of code early (AGENTS.md, "Scripted edits land whole or are seen to fail").

A replacement that ends in a `//` comment, put into the middle of a line, comments out the rest of that line: the code
after it never runs, and the file still parses. It broke the game three times by 4 December 2026 (game.js's turn of the
player's body on foot and seated, cut off after a comment about the bicycle; walk_play.js's wardrobe beat, whose
`return` went into a comment; and the loose things' line). The house style writes an aside as `// (...)`, so the fault
reads as an aside whose closing bracket is followed on the same line by code:

    { root.position.copy(p); // (on a bicycle the rider is posed in its frame: bike.js) root.rotation.y = h;

Every `//` comment in the page's and the tools' JavaScript is read (outside strings, template literals and regular
expressions, by a small scanner): one whose text, after its first balanced bracketed aside, goes on with something
that is code (a statement's `;` at its end, an assignment, `return`/`const`/`let`/`if`, a call, a brace) fails.
Prose after an aside (`// (a car's) way in`) passes. A comment that is meant to hold code, a commented-out line, opens
with no aside and is not read.
    python3 tools/midline_comment.py [files...]      (default: web/**/*.js, tools/*.js, pipeline/*.mjs)
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CODE = re.compile(r"""
    (?:[\w$\])]\(|=|[{}]).*;\s*(?:\}\)*;?\s*)?$    # a statement ended at the line's end, with a call, = or a brace before it
  | ^\s*[\w$.\[\]]+\s*(?:[-+*/|&]?=)(?!=)   # an assignment
  | ^\s*(?:return|const|let|var|if|for|while|await|throw)\b(?!\s*[,.)'])
  | ^\s*[\w$]+(?:\.[\w$]+)+\s*\(      # a call on a member: a.b(...)
  | ^\s*\}                            # a block closed
""", re.X)


def comments(src):
    """(line number, column, text) of every // comment, outside strings, templates and regular expressions."""
    out, i, n, line = [], 0, len(src), 1
    prev = ''  # the last significant character, to tell a regex from a division
    tmpl = []  # template literal nesting: brace depth at each ${
    while i < n:
        c = src[i]
        if c == '\n':
            line += 1; i += 1; continue
        if c in ' \t\r':
            i += 1; continue
        if c == '/' and src.startswith('//', i):
            j = src.find('\n', i)
            j = n if j < 0 else j
            col = i - (src.rfind('\n', 0, i) + 1)
            out.append((line, col, src[i + 2:j]))
            i = j; continue
        if c == '/' and src.startswith('/*', i):
            j = src.find('*/', i + 2)
            j = n if j < 0 else j + 2
            line += src.count('\n', i, j); i = j; continue
        if c in '\'"':
            j = i + 1
            while j < n and src[j] != c and src[j] != '\n':
                j += 2 if src[j] == '\\' else 1
            i = j + 1; prev = 'a'; continue
        if c == '`' or (c == '}' and tmpl and tmpl[-1] == 0):
            if c == '}':
                tmpl.pop()
            j = i + 1
            while j < n and src[j] != '`':
                if src[j] == '\\':
                    j += 2; continue
                if src.startswith('${', j):
                    break
                if src[j] == '\n':
                    line += 1
                j += 1
            if j < n and src[j] == '`':
                i = j + 1; prev = 'a'; continue
            tmpl.append(0); i = j + 2; prev = '('; continue
        if c == '{' and tmpl:
            tmpl[-1] += 1
        elif c == '}' and tmpl:
            tmpl[-1] -= 1
        if c == '/' and (prev == '' or prev in '(,=:[!&|?{};+-*%<>~^' or re.search(r'\b(?:return|typeof|case|of|in)\s*$', src[max(0, i - 8):i])):
            j, cls = i + 1, False
            while j < n and src[j] != '\n':
                if src[j] == '\\':
                    j += 2; continue
                if src[j] == '[':
                    cls = True
                elif src[j] == ']':
                    cls = False
                elif src[j] == '/' and not cls:
                    break
                j += 1
            i = j + 1
            while i < n and src[i].isalpha():
                i += 1
            prev = 'a'; continue
        prev = c if not (c.isalnum() or c in '_$') else 'a'
        i += 1
    return out


def after_aside(text):
    """The text after the comment's first balanced (...) aside, or None when it opens with none."""
    t = text.lstrip()
    if not t.startswith('('):
        return None
    depth = 0
    for k, ch in enumerate(t):
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
            if depth == 0:
                return t[k + 1:]
    return None


def check(path):
    bad = []
    src = path.read_text(encoding='utf-8', errors='replace')
    for line, col, text in comments(src):
        rest = after_aside(text)
        if rest is None or not rest.strip():
            continue
        if CODE.search(rest.strip()) and not re.match(r'^\s*[.,:;!?]?\s*$', rest):
            bad.append((line, col, rest.strip()[:120]))
    return bad


SELF = [  # (the check is not blind: the two faults it was made for, and prose it must leave alone)
    ("{ root.position.copy(p); // (on a bicycle the rider is posed in its frame: bike.js) root.rotation.y = Math.PI - h;\n", True),
    ("const w = f(() => { const s = 1; // (whom you play) return { s, id: s ? 'a' : 'b' }; });\n", True),
    ("x(); // (a car's) way in, in focus (see below);\n", False),
    ("const r = /a\\/\\/(b)/; const u = 'http://x'; // plain\n", False),
]


def main(argv):
    import tempfile
    for text, want in SELF:
        with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False) as t:
            t.write(text)
        got = bool(check(Path(t.name)))
        Path(t.name).unlink()
        if got != want:
            print(f'FAIL the check is blind: {text.strip()!r} read as {"cut" if got else "whole"}')
            return 1
    files = [Path(a) for a in argv] if argv else sorted(
        [p for p in (ROOT / 'web').rglob('*.js') if '/vendor/' not in str(p) and '/lib/' not in str(p) and not p.name.endswith('.min.js')]
        + list((ROOT / 'tools').glob('*.js')) + list((ROOT / 'pipeline').glob('*.mjs')))
    fails = 0
    for f in files:
        for line, col, rest in check(f):
            fails += 1
            print(f'FAIL {f.relative_to(ROOT) if f.is_relative_to(ROOT) else f}:{line}: code after a comment\'s aside, cut off by it: {rest}')
    print(f'{fails} failed' if fails else f'ok   midline   no comment cuts a line of code short ({len(files)} files)')
    return 1 if fails else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
