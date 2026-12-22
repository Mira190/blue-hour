#!/usr/bin/env python3
"""The owner's house rules for what is committed (AGENTS.md, "Repository conventions"), held by the machine.

Each was asked for again and again and held by prose alone (docs/LESSONS.md L52):

  - a commit is the owner's, and its message is a subject and a body: no trailer that credits an author, no session
    link, no line a tool generated;
  - no coding tool or assistant is named in the repository's files, nor in a commit's message;
  - nobody's e-mail address is in a file (the owner's public no-reply address is what the workflows commit as; an
    address in a vendored library's notice is its author's).

    python3 tools/house_check.py                  the static check: the files, and the commits this branch adds to main
    python3 tools/house_check.py --message FILE   the hook's: one message and the identity about to commit (tools/hooks/)
    python3 tools/house_check.py --push           the hook's: the refs about to be pushed, on stdin; main only moves forward

The tools' names are kept encoded: the list would break its own rule.
"""
import codecs
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OWNER = '163523387+Mira190@users.noreply.github.com'
NAMES = [codecs.decode(n, 'rot13') for n in ('pynhqr', 'naguebcvp', 'pungtcg', 'bcranv', 'pbcvybg', 'pbqrk', 'jvaqfhes')]
TOOL = re.compile(r'(?<![A-Za-z])(?:' + '|'.join(NAMES) + r')(?![a-z])', re.I)
BRANCH = re.compile(r'(?<![A-Za-z])(?:' + '|'.join(NAMES) + r')/(?=[\w-])', re.I)   # (a session's branch, as a merge names it)
# (looked for from its @: from its start, the map's data took 13 s)
MAIL = re.compile(r'(?<=[A-Za-z0-9._%+-])@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?:com|org|net|io|jp|dev|ai|cn|me)\b')
FOOTER = [
    (re.compile(r'^[A-Za-z-]+-by:', re.M | re.I), 'a trailer that credits an author'),
    (re.compile(r'^[\w-]+-session:|/session_\w+', re.M | re.I), "a session's link"),
    (re.compile(r'^\W*generated (?:with|by) ', re.M | re.I), "a tool's generated line"),
]
# (what git or the editor must be told by name, where it is told)
NAMED = {'.gitignore'}
VENDORED = re.compile(r'(^|/)vendor/')
BINARY = re.compile(r'\.(bin|glb|gltf|jpe?g|png|webp|avif|ktx2|ogg|mp3|mp4|webm|m4a|wav|woff2?|ttf|otf|pdf|npz|npy|gz)$')


def git(*a):
    r = subprocess.run(['git', *a], cwd=ROOT, capture_output=True)
    return r.stdout.decode('utf-8', 'replace') if r.returncode == 0 else None


def message(text):
    """what is wrong with a commit's message"""
    text = BRANCH.sub('', text)   # (a merge names the branch it merges)
    out = [why for pat, why in FOOTER if pat.search(text)]
    return out + (['a coding tool named'] if TOOL.search(text) else [])


def commits():
    """[(what is wrong)], and how many commits were judged: those this branch adds to main; on main, what its last landing added"""
    head, main = (git('rev-parse', 'HEAD') or '').strip(), (git('rev-parse', '-q', '--verify', 'origin/main') or '').strip()
    onto = git('merge-base', 'HEAD', main) if main else None
    base = onto.strip() if onto and onto.strip() != head else 'HEAD^1'
    log = git('log', '--format=%H%x1f%ae%x1f%B%x1e', f'{base}..HEAD') or git('log', '-1', '--format=%H%x1f%ae%x1f%B%x1e') or ''
    bad, n = [], 0
    for rec in log.split('\x1e'):
        if not rec.strip():
            continue
        sha, mail, body = rec.strip().split('\x1f')
        n += 1
        bad += [f'commit {sha[:8]}: {w}' for w in ([] if mail == OWNER else ["its author is not the owner (AGENTS.md: git config)"]) + message(body)]
    return bad, n


def files():
    bad, n = [], 0
    for f in (git('ls-files', '-z') or '').split('\0'):
        if not f or BINARY.search(f) or VENDORED.search(f):
            continue
        try:
            text = open(os.path.join(ROOT, f), encoding='utf-8').read()
        except (UnicodeDecodeError, FileNotFoundError, IsADirectoryError):
            continue
        n += 1
        low = text.lower()
        for pat, what, may in ((TOOL, 'names a coding tool', f in NAMED or not any(x in low for x in NAMES)),
                               (MAIL, 'holds an e-mail address', '@' not in text)):
            if may:
                continue
            for m in pat.finditer(text):
                if not (pat is MAIL and text[:m.end()].endswith(OWNER)):
                    bad.append(f"{f}:{text.count(chr(10), 0, m.start()) + 1}: {what}")
    return bad, n


def push(lines):
    """what is wrong with a push, from the lines git gives its pre-push hook: main deleted, or moved to what does not hold it"""
    bad = []
    for ln in lines:
        if len(ln.split()) != 4:
            continue
        _, new, ref, old = ln.split()
        if ref != 'refs/heads/main' or not old.strip('0'):
            continue
        if not new.strip('0'):
            bad.append('a push that deletes main')
        elif git('merge-base', '--is-ancestor', old, new) is None:   # (an old tip this clone has not fetched is not known to be held)
            bad.append('a push that rewrites main: fetch it and merge it first')
    return bad


def main(a):
    if a[:1] == ['--push']:
        bad = push(sys.stdin.read().splitlines())
        for b in bad:
            print(f'FAIL house    {b}')
        return 1 if bad else 0
    if a[:1] == ['--message']:
        text = re.sub(r'^#.*\n?', '', open(a[1], encoding='utf-8').read(), flags=re.M)
        who = re.search(r'<([^>]*)>', git('var', 'GIT_AUTHOR_IDENT') or '')
        bad = ([] if who and who.group(1) == OWNER else [f'the author is not the owner: git config user.email {OWNER}']) + message(text)
    else:
        (b1, n1), (b2, n2) = files(), commits()
        bad = b1 + b2
        if not n1 or not n2:
            bad.append(f'nothing judged ({n1} files, {n2} commits)')
    for b in bad[:40]:
        print(f'FAIL house    {b}')
    if not bad and a[:1] != ['--message']:
        print(f"ok   house    {n2} commits the owner's, a subject and a body each; {n1} files name no coding tool and hold nobody's address")
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
