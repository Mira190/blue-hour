#!/usr/bin/env python3
"""The story's beats against their budgets (docs/PERFORMANCE.md, "A budget for every beat").

tools/story_play.js BUDGET=file writes a line for every still: what that frame asked of the GPU (draw calls, triangles,
full-screen passes, the pixels the passes shade and the scene's targets hold) and what WebGL held (textures, buffers,
renderbuffers). A beat is one of the episode's frames (and the title before the first); its cost is the heaviest of
its stills (of what a frame draws, the second heaviest: a thing drawn once is not the beat's cost). The budgets are in tools/budgets/<map>.json, a set for the desktop's tier, one for a phone's, and one for the device floor's laptop (medium, issue 220).

  tools/beat_budget.py check <samples.jsonl> <desktop|phone|medium> [--map shibuya]   exit 1 on a beat over its budget
  tools/beat_budget.py recorded [--map shibuya]   exit 1 on a beat whose last recorded reading is over its budget
  tools/beat_budget.py set   <samples.jsonl>... <desktop|phone|medium> [--margin 0.1] the budgets from a play, or better from
                                                    several of the same code: each measure the median of them, the room
                                                    over it never under three times what they differed by (only their beats)
                                                    --parts a.jsonl b.jsonl ...: the files are parts of one play
                                                    --down: only where the play is under the budget it has (after a cut)
  tools/beat_budget.py table [--map shibuya]                                    the budgets as a table for the docs
  tools/beat_budget.py show  <samples.jsonl>                                    a play's beats as measured

A budget is a ceiling a little above what the beat costs today, so that a change that adds to a beat fails here and
is either paid for or agreed (set again, with the reason in the commit). It only goes up on purpose.
"""
import json, math, sys, os

HERE = os.path.dirname(os.path.abspath(__file__))
# what is held to a budget, with the room a play's own variation needs (the crowd and the traffic differ from play to play)
GATED = {'draws': 0.12, 'tris': 0.12, 'passes': 0.0, 'px_x': 0.05, 'tex_mb': 0.03, 'gpu_mb': 0.03}
# The room over a beat's reading is never less than this, whatever the share above comes to, nor less than three times
# what plays of the same code were seen to differ by (set from several plays: the spread is kept in the budgets, "noise").
# One code played again reads a beat's GPU memory two megabytes apart and its triangles a few percent apart (what has
# been collected yet, which walkers are near): a ceiling nearer than that to the reading trips on nothing (main went red
# on 304.2 MB over 304, 22 November 2026). FLOOR is the least room; NOISE what is assumed where no spread was measured.
FLOOR = {'draws': 30, 'tris': 100000, 'passes': 0, 'px_x': 0.1, 'tex_mb': 8, 'gpu_mb': 8}
NOISE = {'draws': 20, 'tris': 60000, 'passes': 0, 'px_x': 0.0, 'tex_mb': 2, 'gpu_mb': 2}
ONCE = ('draws', 'tris', 'passes', 'px_x')   # what one frame draws: the second heaviest still of a beat (beats(), below)
SHOWN = ['draws', 'tris', 'passes', 'px_x', 'tex_n', 'tex_mb', 'buf_mb', 'gpu_mb', 'js_ms']
NAMES = {'draws': 'draws', 'tris': 'triangles', 'passes': 'passes', 'px_x': 'pixels shaded, canvases', 'tex_n': 'textures', 'tex_mb': 'textures, MB',
         'buf_mb': 'buffers, MB', 'gpu_mb': 'GPU memory, MB', 'js_ms': 'script, ms'}


def beat_of(s):
    return 'title' if s['still'] == '00-title' else 'frame %d' % (s['fi'] + 1)


def beats(path):
    """each beat's heaviest still, measure by measure. For what a frame draws (not what is held), the second heaviest
    where a beat has three stills or more: work done once (the mirror's warm-up drawing the scene again as the game
    settles, a cache drawn afresh) falls in whichever frame it falls in and is not what the beat costs; a cost that
    stays shows in more stills than one."""
    out, meta, seen = {}, {}, {}
    for line in open(path):
        line = line.strip()
        if not line:
            continue
        s = json.loads(line)
        cv = s.get('canvas') or [1, 1]
        # the pixels the frame shades at least once, in canvases: every full-screen pass and every target the scene is drawn into
        s['px_x'] = round((s.get('pass_px', 0) + s.get('scene_px', 0)) / max(1, cv[0] * cv[1]), 2)
        # the crowd's share apart (beat_count.js crowd_mb: the pictures of crowd characters loaded and drawn by nobody now):
        # which of them a play has loaded is the play's, not the code's (issue 314)
        for k in ('tex_mb', 'gpu_mb'):
            if k in s and s.get('crowd_mb'):
                s[k] = round(s[k] - s['crowd_mb'], 1)
        b = out.setdefault(beat_of(s), {})
        # (a wait asked of GL in a drawn frame outside a load: none is allowed, whatever the budget; tools/beat_count.js sync)
        if s.get('sync') and ('sync' not in b or s['sync'] > b['sync'][0]):
            b['sync'] = (s['sync'], s['still'], s.get('sync_top', ''))
        for k in SHOWN:
            v = s.get(k)
            if v is None:
                continue
            seen.setdefault((beat_of(s), k), []).append((v, s['still']))
            if k not in b or v > b[k][0]:
                b[k] = (v, s['still'])
        meta = {'size': s.get('size'), 'tier': s.get('tier'), 'canvas': cv}
    for (n, k), vs in seen.items():
        if k in ONCE and len(vs) >= 3:
            out[n][k] = sorted(vs, key=lambda x: -x[0])[1]
    return out, meta


def order(names):
    return sorted(names, key=lambda n: (0, 0) if n == 'title' else (1, int(n.split()[1])))


def load(m):
    p = os.path.join(HERE, 'budgets', m + '.json')
    return p, (json.load(open(p)) if os.path.exists(p) else {})


def fmt(k, v):
    if k == 'tris':
        return '%.2f M' % (v / 1e6)
    return ('%g' % v) if isinstance(v, float) else str(v)


def main(a):
    m = 'shibuya'
    if '--map' in a:
        i = a.index('--map'); m = a[i + 1]; del a[i:i + 2]
    margin = None
    if '--margin' in a:
        i = a.index('--margin'); margin = float(a[i + 1]); del a[i:i + 2]
    down = '--down' in a
    if down:
        a.remove('--down')
    if not a:
        print(__doc__); return 2
    cmd = a[0]
    path, B = load(m)
    if cmd == 'recorded':
        # every beat's last reading, as the budgets file keeps it ('at'), against that beat's budget: true in any clone,
        # where the plays kept on this machine (static budget) are none. A budget set under what it last measured, or a
        # reading recorded over its budget, is caught here rather than passing on "0 kept plays" (10 December 2026)
        bad = n = 0
        for dev, d in sorted(B.items()):
            if not isinstance(d, dict) or 'beats' not in d:
                continue
            for name, b in d['beats'].items():
                at = b.get('at') or {}
                over = ['%s %s over %s' % (NAMES.get(k, k), fmt(k, at[k]), fmt(k, b[k])) for k in GATED if k in at and k in b and at[k] > b[k]]
                n += 1
                if over:
                    bad += 1; print('FAIL %s %s: as last measured, %s' % (dev, name, '; '.join(over)))
        if not n:
            print('FAIL no beat recorded in %s' % path); return 1
        if not bad:
            print('ok   %d beats on every tier within their budgets as last measured' % n)
        return 1 if bad else 0
    if cmd == 'table':
        for dev in ('phone', 'desktop', 'medium'):
            d = B.get(dev)
            if not d:
                continue
            print('\n%s (%s, the %s tier, canvas %s x %s):\n' % (dev, d.get('size'), d.get('tier'), *d.get('canvas', ['?', '?'])))
            ks = [k for k in SHOWN if any(k in b for b in d['beats'].values())]
            print('| beat | ' + ' | '.join(NAMES[k] for k in ks) + ' |')
            print('|---|' + '---|' * len(ks))
            for n in order(d['beats']):
                b = d['beats'][n]
                print('| %s | ' % n + ' | '.join(fmt(k, b[k]) if k in b else '' for k in ks) + ' |')
        return 0
    dev = a[-1] if cmd in ('set', 'check') else None
    files = a[1:-1] if dev else a[1:]
    if '--parts' in files:   # the files are the parts of one play (the story's check plays in three): one play, its beats the heaviest of any part
        files = [f for f in files if f != '--parts']
        import tempfile
        whole = tempfile.NamedTemporaryFile('w', suffix='.jsonl', delete=False)
        for p in files:
            whole.write(open(p).read().rstrip('\n') + '\n')
        whole.close(); files = [whole.name]
    plays = [beats(p) for p in files]
    meta = plays[-1][1]
    # several plays of the same code: each beat's measure is the median of them, with how far they lay apart
    got, spread = {}, {}
    for n in set().union(*[set(g) for g, _ in plays]):
        got[n] = {}; spread[n] = {}
        for k in SHOWN:
            vs = sorted([g[n][k] for g, _ in plays if n in g and k in g[n]], key=lambda x: x[0])
            if not vs:
                continue
            got[n][k] = vs[(len(vs) - 1) // 2] if len(vs) % 2 else ((vs[len(vs) // 2 - 1][0] + vs[len(vs) // 2][0]) / 2.0, vs[len(vs) // 2][1])
            spread[n][k] = vs[-1][0] - vs[0][0]
        # (a wait asked of GL: in any of the plays, not their median; none is allowed)
        sy = [g[n]['sync'] for g, _ in plays if n in g and 'sync' in g[n]]
        if sy:
            got[n]['sync'] = max(sy, key=lambda x: x[0])
    if cmd == 'show':
        for n in order(got):
            print(n.ljust(8), '  '.join('%s %s' % (k, fmt(k, got[n][k][0])) for k in SHOWN if k in got[n]))
        return 0
    if cmd == 'set':
        d = B.setdefault(dev, {'beats': {}})
        d.update(meta)
        for n in got:
            b = d['beats'].setdefault(n, {})
            for k in SHOWN:
                if k not in got[n]:
                    continue
                v = got[n][k][0]
                if k in GATED:
                    r = GATED[k] if margin is None else (0.0 if GATED[k] == 0 else margin)
                    noise = max(spread[n].get(k, 0), NOISE[k]) if len(plays) > 1 else NOISE[k]
                    b.setdefault('at', {})[k] = round(v, 2); b.setdefault('noise', {})[k] = round(noise, 2)
                    v = v + max(v * r, FLOOR[k], 3 * noise)
                    v = int(math.ceil(v / 1000.0) * 1000) if k == 'tris' else int(math.ceil(v)) if k in ('draws', 'passes', 'tex_mb', 'gpu_mb') else round(v + 0.005, 2)
                b[k] = min(v, b[k]) if down and k in b and k in GATED else v
        d['beats'] = {n: d['beats'][n] for n in order(d['beats'])}
        os.makedirs(os.path.dirname(path), exist_ok=True)
        json.dump(B, open(path, 'w'), indent=1); open(path, 'a').write('\n')
        print('set %d beats of %s in %s' % (len(got), dev, os.path.relpath(path)))
        return 0
    if cmd == 'check':
        d = B.get(dev)
        if not d:
            print('FAIL no budgets for %s in %s' % (dev, path)); return 1
        bad = 0
        for n in order(got):
            b = d['beats'].get(n)
            if not b:
                print('FAIL %s: no budget for this beat (tools/beat_budget.py set, with the play that measured it)' % n); bad += 1; continue
            over = []
            near = []
            for k in GATED:
                # (memory within twice its noise of its ceiling: said, not failed, so that the room is seen to go before it has
                # gone: each change adds a megabyte under the line until one, no heavier than the rest, is over it)
                if k in ('tex_mb', 'gpu_mb') and k in got[n] and k in b and got[n][k][0] <= b[k] and b[k] - got[n][k][0] < 2 * max(NOISE[k], b.get('noise', {}).get(k, 0)):
                    near.append('%s %s of %s' % (NAMES[k], fmt(k, got[n][k][0]), fmt(k, b[k])))
            if near:
                print('near %s: %s (little room left: pay for it, or set the budget on purpose)' % (n, '; '.join(near)))
            for k in GATED:
                if k in got[n] and k in b:
                    print('MEASURE %s.%s.%s %s %s max' % (dev, n, k, got[n][k][0], b[k]))  # (the margins ledger: tools/measure.js)
            for k in GATED:
                if k in got[n] and k in b and got[n][k][0] > b[k]:
                    over.append('%s %s over %s at %s' % (NAMES[k], fmt(k, got[n][k][0]), fmt(k, b[k]), got[n][k][1]))
            # (a question put to GL that waits for its answer, in a drawn frame outside a load: none, on any tier. Each waits for
            # the GPU process to do all that was sent before it; the shader gate's scissor read was 2.2 s in 15 on SKY's roof)
            if 'sync' in got[n]:
                v, still, top = got[n]['sync']
                over.append('%d synchronous GL question%s in a drawn frame at %s, outside a load: %s (asked from the GL state three.js keeps, or read into a buffer and asked later)' % (v, '' if v == 1 else 's', still, top))
            if over:
                bad += 1; print('FAIL %s: %s' % (n, '; '.join(over)))
                if b.get('why'): print('     %s: %s' % (n, b['why'])) # (what the number stands for, beside it: a desktop's title counted unpacked)
                if bad == 1:
                    # (the two ways out, said with the first failure, where tools/check.sh's line carries it: issue 131)
                    print('FAIL two ways out: draw less in that beat on the %s tier, or set its budget again on purpose, the reason in the commit'
                          ' (python3 tools/beat_budget.py set <counts.jsonl> %s)' % (dev, dev))
            else:
                print('ok   %s: %s' % (n, ', '.join('%s %s of %s' % (k, fmt(k, got[n][k][0]), fmt(k, b[k])) for k in ('draws', 'tris', 'passes', 'gpu_mb') if k in got[n] and k in b)))
        return 1 if bad else 0
    print(__doc__); return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
