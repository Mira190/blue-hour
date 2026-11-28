#!/usr/bin/env python3
"""A translator's own check of an overlay before it is merged: tools/i18n_lint.py <zh|ja> <overlay.json> [city].
Every path must be one the source has (`pipeline/i18n_text.py --dump`), slots {x} and tags <b> must match, a Chinese line holds
no kana, a Japanese one holds kana or kanji, nothing is empty or the English left as it was, nothing is longer than the English
by much. Prints WARN lines (judge them) and FAIL lines (fix them); exit 1 on a FAIL."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'pipeline'))
import i18n_text  # noqa: E402
lang, path = sys.argv[1], sys.argv[2]
city = sys.argv[3] if len(sys.argv) > 3 else 'shibuya'
src = dict(i18n_text.player_strings(i18n_text.game_of(city)))
o = json.load(open(path, encoding='utf8'))
bad = 0
kana = re.compile(r'[぀-ヿ]'); han = re.compile(r'[㐀-鿿]')
slots = lambda s: sorted(re.findall(r'\{\w+\}', s)); tags = lambda s: sorted(re.findall(r'</?\w+>', s))
for k, v in o.items():
    if k not in src: print(f'FAIL {k}: not a path the source has'); bad += 1; continue
    e = src[k]
    if not isinstance(v, str) or not v.strip(): print(f'FAIL {k}: empty'); bad += 1; continue
    if slots(v) != slots(e): print(f'FAIL {k}: slots {slots(v)} vs {slots(e)}'); bad += 1
    if tags(v) != tags(e): print(f'FAIL {k}: tags {tags(v)} vs {tags(e)}'); bad += 1
    if v.strip() == e.strip(): print(f'FAIL {k}: the English left as it was'); bad += 1
    if lang == 'zh' and kana.search(v) and not re.search(r'[「」『』]', v): print(f'WARN {k}: kana outside 「」 in a Chinese line')
    if lang == 'ja' and not (kana.search(v) or han.search(v)): print(f'FAIL {k}: no Japanese in a Japanese line'); bad += 1
    if lang == 'zh' and not han.search(v): print(f'FAIL {k}: no Chinese in a Chinese line'); bad += 1
    if len(v) > max(12, len(e) * 1.1) and not re.search(r'[぀-鿿]', e): print(f'WARN {k}: {len(v)} characters for {len(e)} of English')
    if re.search(r'[぀-ヿ]{3}', v) is None and lang == 'ja' and len(v) > 25 and not kana.search(v): print(f'WARN {k}: a long Japanese line with no kana')
miss = [k for k in src if k not in o]
print(f'{len(o)} lines, {len(miss)} of the source not in this file, {bad} failures')
sys.exit(1 if bad else 0)
