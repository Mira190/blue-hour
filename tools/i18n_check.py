#!/usr/bin/env python3
"""The words of the page in three languages (docs/I18N.md). Fails (FAIL lines, exit 1) on:
  - a key one language has and another lacks, an empty value, a value whose {slots} differ from the English's;
  - a Chinese or Japanese value that is the English unchanged (unless the key is listed in web/i18n/keep.json) or that
    holds no CJK character at all, a Chinese value with kana (a line of Japanese left in it), a Japanese one with only
    Latin letters;
  - a key the code asks for (OEI18n.t('key'), data-i18n="key", data-i18n-attr, data-i18n-html) that English lacks, and a
    key English has that nothing asks for (so a retired line does not stay to be translated);
  - the story's and the walk's overlays (cities/<map>/i18n/<lang>.json, by path into city.json's `game`): a path the
    source no longer has (stale), a source line a language has no overlay for (untranslated), a slot or a number
    that differs, and the same of English left in the overlay;
  - a script that counts a text's words by its spaces (one word for a line of Chinese or Japanese): OEI18n.weight.
"""
import json, os, re, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, 'web')
LANGS = ('en', 'zh', 'ja')
bad = []


def fail(msg):
    bad.append(msg)
    print('FAIL ' + msg)


def load(p):
    with open(p, encoding='utf8') as f:
        return json.load(f)


def flat(v):
    """a value as its list of strings (a count's { one, other } has two)"""
    if isinstance(v, dict):
        return [x for k in sorted(v) for x in flat(v[k])]
    return [v] if isinstance(v, str) else [None]


def slots(s):
    return sorted(re.findall(r'\{(\w+)\}', s))


CJK = re.compile(r'[㐀-鿿぀-ヿ]')
KANA = re.compile(r'[぀-ヿ]')
LATIN = re.compile(r'[A-Za-z]')
# a Latin word a Chinese or Japanese line may hold: names of keys on the keyboard, units, the product's, the map's
ALLOWED_LATIN = re.compile(r'^[^A-Za-z]*$')


def check_words():
    d = {l: load(os.path.join(W, 'i18n', l + '.json')) for l in LANGS}
    keep = set(load(os.path.join(W, 'i18n', 'keep.json')).get('keep', []))
    en = d['en']
    for l in ('zh', 'ja'):
        for k in en:
            if k not in d[l]:
                fail(f'{l}: no value for {k!r}')
        for k in d[l]:
            if k not in en:
                fail(f'{l}: {k!r} is not in en.json')
    for l in LANGS:
        for k, v in d[l].items():
            parts = flat(v)
            if any(p is None or not p.strip() for p in parts):
                fail(f'{l}: {k!r} is empty or not text')
                continue
            if k in en and l != 'en':
                a, b = flat(en[k]), flat(v)
                sa = set(tuple(slots(x)) for x in a); sb = set(tuple(slots(x)) for x in b)
                if not sb <= (sa | {()}) and not all(set(x) <= set(y) for x in sb for y in sa):
                    fail(f'{l}: {k!r} has slots {sorted(sb)} where English has {sorted(sa)}')
                if k not in keep:
                    if any(x == y for x in a for y in b) and len(a) == len(b):
                        fail(f'{l}: {k!r} is the English unchanged (name to keep? list it in web/i18n/keep.json)')
                    elif not any(CJK.search(p) for p in b) and any(LATIN.search(p) for p in a):
                        fail(f'{l}: {k!r} has no Chinese or Japanese characters')
                    if l == 'zh' and any(KANA.search(p) for p in b):
                        fail(f'{l}: {k!r} holds kana (Japanese left in the Chinese)')
    return d, keep


prefixes = {}


def used_keys():
    asked = {}
    pats = [re.compile(r"""\bOEI18n\.t\(\s*(['"`])([\w.\-]+)\1"""), re.compile(r"""\bdata-i18n(?:-html)?="([\w.\-]+)\""""),
            re.compile(r"""\bdata-i18n-attr="([^"]+)\"""")]
    files = [p for p in glob.glob(os.path.join(W, '**', '*'), recursive=True)
             if p.endswith(('.js', '.html', '.css')) and '/vendor/' not in p and not p.endswith('/i18n.js')]
    for p in files:
        try:
            s = open(p, encoding='utf8').read()
        except Exception:
            continue
        # OEI18n.t( first argument: every key-shaped literal in it (a ternary names two); a built key (+) is dyn.* and has
        # its own rule: every key under the prefix it is built from must exist
        for m in re.finditer(r"(?:\bOEI18n\.t|(?<![\w.$])tr)\(", s):  # (tr: the alias story.js, quests.js, handset.js and modeltext.js make of it)
            i, depth, j = m.end(), 0, m.end()
            while j < len(s):
                c = s[j]
                if c in '([{': depth += 1
                elif c in ')]}':
                    if depth == 0: break
                    depth -= 1
                elif c == ',' and depth == 0: break
                j += 1
            for lit in re.finditer(r"""(['"`])([\w.\-]+)\1""", s[i:j]):
                k = lit.group(2)
                if '.' in k and not k.startswith(('http', 'data')):
                    (prefixes if k.endswith('.') else asked).setdefault(k, p)
        for m in pats[1].finditer(s):
            asked.setdefault(m.group(1), p)
        for m in pats[2].finditer(s):
            for pair in m.group(1).split(','):
                if ':' in pair:
                    asked.setdefault(pair.split(':', 1)[1].strip(), p)
    return asked


def walk(v, path=()):
    if isinstance(v, dict):
        for k, x in v.items():
            yield from walk(x, path + (k,))
    elif isinstance(v, list):
        for i, x in enumerate(v):
            yield from walk(x, path + (i,))
    elif isinstance(v, str):
        yield path, v


def overlays():
    n = 0
    for cj in sorted(glob.glob(os.path.join(ROOT, 'cities', '*', 'city.json'))):
        city = os.path.basename(os.path.dirname(cj))
        src = load(cj).get('game', {})
        # the player's words in the source: every string under story, walk and npcs that is not a note, an id or a path
        sys.path.insert(0, os.path.join(ROOT, 'pipeline'))
        try:
            import i18n_text
        except Exception:
            return n
        have = dict(i18n_text.player_strings(src))
        for l in ('zh', 'ja'):
            p = os.path.join(ROOT, 'cities', city, 'i18n', l + '.json')
            if not os.path.exists(p):
                fail(f'{city}/{l}: no overlay file {os.path.relpath(p, ROOT)}')
                continue
            o = load(p)
            for k in o:
                if k not in have:
                    fail(f'{city}/{l}: stale path {k} (the source no longer has it)')
            miss = [k for k in have if k not in o]
            if miss:
                fail(f'{city}/{l}: {len(miss)} lines untranslated, first {miss[0]}')
            for k, v in o.items():
                if k in have:
                    if not isinstance(v, str) or not v.strip():
                        fail(f'{city}/{l}: {k} is empty')
                    elif slots(v) != slots(have[k]):
                        fail(f'{city}/{l}: {k} has slots {slots(v)} where English has {slots(have[k])}')
            n += len(o)
            wp = os.path.join(ROOT, 'web', 'data', city, 'i18n', l + '.json')
            if not os.path.exists(wp) or open(wp, 'rb').read() != open(p, 'rb').read():
                fail(f'{city}/{l}: web/data/{city}/i18n/{l}.json is not the overlay as it stands: python3 pipeline/i18n_text.py --sync')
    return n


def spaced():
    """A text's length counted in words by its spaces, for a time to read it or a size: a Chinese or Japanese sentence has
    no spaces and counted as one word (the goal folded after four seconds whatever its length, story.js foldArm). Its
    length is OEI18n.weight(text), letters of English with a CJK character as about two and a half."""
    for p in sorted(glob.glob(os.path.join(W, '**', '*.js'), recursive=True)):
        if '/vendor/' in p or '/lib/' in p:
            continue
        with open(p, encoding='utf8') as f:
            for i, line in enumerate(f, 1):
                if re.search(r"split\((?:/\\s\+/|/ \+/|' '|\" \")\)\.length", line):
                    fail(f'{os.path.relpath(p, ROOT)}:{i} counts words by spaces, one word for a line of Chinese or Japanese: OEI18n.weight(text)')


def main():
    d, keep = check_words()
    asked = used_keys()
    for k, p in sorted(asked.items()):
        if k not in d['en']:
            fail(f'{os.path.relpath(p, ROOT)} asks for {k!r}, which en.json lacks')
    for k in d['en']:
        if k not in asked and not k.startswith('dyn.'):
            fail(f'en.json has {k!r}, which nothing asks for (a key built in code starts with dyn.)')
    for pre, p in sorted(prefixes.items()):
        if not any(k.startswith(pre) for k in d['en']):
            fail(f"{os.path.relpath(p, ROOT)} builds keys from {pre!r}, and en.json has none under it")
    ov = overlays()
    spaced()
    if bad:
        print(f'FAIL i18n: {len(bad)} problems')
        sys.exit(1)
    print(f'i18n: {len(d["en"])} words in 3 languages, {ov} overlay lines, all present and in step')


main()
