#!/usr/bin/env python3
"""A harness that reads the page's words in English (static `harness_words`, issue 337).

tools/story_play.js and tools/walk_play.js confirmed their beats by English words (/walk/i in the goal, /your turn/,
the title's walk row, the office's call), so a play in Chinese or Japanese stopped in the walk's first minutes and its
street, car and helicopter screens were never laid out in those languages. A harness asks for the words by the key the
page reads them by (tools/harness_words.js: HW.re, HW.t, HW.name).

This fails on a pattern or a string in a harness that matches the page's words a player reads in English only: a regex
literal tested against something, or handed to a wait (waitPrompt, keysFor, errandIs), a string given to includes,
startsWith or ===, any alternative of which is words of web/i18n/en.json or of the map's story and walk
(cities/shibuya/city.json, at the paths cities/shibuya/i18n/zh.json translates) and is not in the Chinese and the
Japanese as well (a key's name, Esc, km/h and SKY are the same in every language). A test of the page's own state, not
of its words, is listed in OWN with why.

    python3 tools/harness_words_check.py            the harnesses of HARNESSES
    python3 tools/harness_words_check.py FILE...    those files
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HARNESSES = ['tools/story_play.js', 'tools/walk_play.js']

# (a harness's test of the page's own state, not of words a player reads: the source of the pattern, and why)
OWN = {
    'Head$': "a bone's name in the model",
    'Run': "an animation clip's name (the walk line's gait)",
    'gl_Position': "a shader's source",
    'on foot was taken': "the harness's own note, added to what it read",
    'date|time|datetime-local|month|week|color': "an input's type",
    'three\\.module|vendor': "a stack trace's files",
    'last card\'s|walk after the case': "the harness's own failure lines",
}


def load(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return json.load(f)


def flat_values(d):
    out = []
    for v in d.values():
        if isinstance(v, dict):
            out += [str(x) for x in v.values()]
        elif isinstance(v, str):
            out.append(v)
    return out


def at(root, path):
    o = root
    for s in path.split('.'):
        if o is None:
            return None
        if isinstance(o, list):
            if s.isdigit():
                i = int(s)
                o = o[i] if i < len(o) else None
            else:
                o = next((x for x in o if isinstance(x, dict) and x.get('id') == s), None)
        elif isinstance(o, dict):
            o = o.get(s)
        else:
            return None
    return o


def corpora():
    en = flat_values(load('web/i18n/en.json'))
    zh = flat_values(load('web/i18n/zh.json'))
    ja = flat_values(load('web/i18n/ja.json'))
    city = load('cities/shibuya/city.json')
    game = city.get('game', city)
    ozh = load('cities/shibuya/i18n/zh.json')
    oja = load('cities/shibuya/i18n/ja.json')
    for p in ozh:
        v = at(game, p)
        if v is None:
            v = at(city, p)
        if isinstance(v, str):
            en.append(v)
    zh += [v for v in ozh.values() if isinstance(v, str)]
    ja += [v for v in oja.values() if isinstance(v, str)]
    strip = lambda L: [re.sub(r'<[^>]*>', '', s) for s in L]
    return strip(en), strip(zh), strip(ja)


# a regex literal: after a character that cannot end an expression, up to its closing slash, with its flags
RX = re.compile(r'(?<![\w)\]$.])/(?![/*])((?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\\n\[])+)/([dgimsuy]*)')
STR = re.compile(r"""(?:\.(?:includes|startsWith|endsWith)\(\s*|===?\s*|!==?\s*)(['"])((?:\\.|(?!\1).)*)\1""")


def alternatives(src):
    """The top-level alternatives of a pattern, each as the plain words it matches, or None where it is not plain."""
    parts, depth, cur, i = [], 0, '', 0
    while i < len(src):
        c = src[i]
        if c == '\\' and i + 1 < len(src):
            cur += src[i:i + 2]
            i += 2
            continue
        if c in '([':
            depth += 1
        elif c in ')]':
            depth -= 1
        if c == '|' and depth == 0:
            parts.append(cur)
            cur = ''
        else:
            cur += c
        i += 1
    parts.append(cur)
    out = []
    for p in parts:
        q = re.sub(r'^\^|\$$', '', p.strip())
        q = q.replace('\\b', '').replace('\\/', '/').replace('\\.', '.').replace('\\s+', ' ').replace('\\s', ' ').replace("\\'", "'")
        q = re.sub(r'^\(\?:|^\(|\)$', '', q)
        out.append(q if re.fullmatch(r"[A-Za-z][A-Za-z ,'’/.-]*", q) else None)
    return out


def words_used(text):
    """(line, source, flags, kind) for each regex literal tested or waited on and each string compared, in a harness."""
    for n, line in enumerate(text.split('\n'), 1):
        code = line.split('//')[0] if line.lstrip().startswith('//') else line
        if code.lstrip().startswith('//') or code.lstrip().startswith('*'):
            continue
        for m in RX.finditer(code):
            after = code[m.end():m.end() + 8]
            before = code[max(0, m.start() - 12):m.start()]
            if re.search(r'(?:waitPrompt|keysFor|errandIs)\($', before):
                yield n, m.group(1), m.group(2), 'wait'
            elif after.startswith('.test(') or after.startswith('.exec(') or re.search(r'(?:match|exec|search)\($', before):
                yield n, m.group(1), m.group(2), 're'
        for m in STR.finditer(code):
            yield n, m.group(2), '', 'str'


def check(files):
    en, zh, ja = corpora()
    bad = []
    for f in files:
        with open(os.path.join(ROOT, f), encoding='utf-8') as fh:
            text = fh.read()
        for n, src, flags, kind in words_used(text):
            if src in OWN:
                continue
            for alt in ([src if re.fullmatch(r"[A-Za-z][A-Za-z ,'’/.-]*", src) else None] if kind == 'str' else alternatives(src)):
                if not alt or not re.search(r'[A-Za-z]{3,}', alt):
                    continue
                # (a lower-case word matched as it is written is a name in the code, a state or a mode ('seat', 'foot',
                # /rain|drizzle/ of the weather's kind); words read as words have a capital or a space, are matched
                # whatever their case, or are what a wait for the page's words is given)
                if kind != 'wait' and 'i' not in flags and not re.search(r'[A-Z ]', alt):
                    continue
                pat = re.compile(r'(?<![A-Za-z])' + re.escape(alt) + r'(?![a-z])', re.I if 'i' in flags else 0)
                hit = next((v for v in en if pat.search(v)), None)
                if hit is None:
                    continue
                if any(pat.search(v) for v in zh) and any(pat.search(v) for v in ja):
                    continue
                bad.append(f'{f}:{n}: "{alt}" is the page\'s English ("{hit[:60]}"): read it by its key (tools/harness_words.js)')
    return bad


def main(argv):
    files = argv[1:] or HARNESSES
    bad = check(files)
    for b in bad:
        print(b)
    if bad:
        print(f'FAIL harness_words: {len(bad)} English words a harness reads off the page (issue 337)')
        return 1
    print(f'ok harness_words: {len(files)} harnesses read the page\'s words by their keys')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
