#!/usr/bin/env python3
"""Verify the verifiers: every check of tools/check.sh against a counterexample that must make it fail.

A check that passes on a known-bad change tests nothing, however green it is. car_rail did for weeks: its switch, the
rails' push off, no longer let a car through (the kerb and the walls' world held it short of every rail), and it passed
with the rails' push taken out of cars.js (docs/LEARNING.md, "Verify the verifiers"). So each check has a counterexample
in tools/mutants/*.json, a small change of the code or data it guards, or a switch its harness reads, and this tool
applies it, runs the check, and wants a failure.

    python3 tools/check_mutants.py --listed         the static check (tools/check.sh): every check has a counterexample,
                                                    every anchor is found once in its file as it is now, every switch's
                                                    harness reads it; a second, no browser
    python3 tools/check_mutants.py run [names...]   apply each counterexample, run its check, restore; exit 1 on a check
        [--static | --browser] [--out file.json]    that passes its counterexample ("dead"). Names: an entry's name, or a
                                                    check's (all its entries). --static: the checks that open no browser
                                                    (a few minutes); --browser: the targets that do (hours: on the runners,
                                                    .github/workflows/mutants.yml, a runner each)
    python3 tools/check_mutants.py --plan [names]   the workflow's runners as JSON: 'static', then the browser entries, a
                                                    runner each, a few quick ones of one check joined by + on one runner
                                                    so that all fit in a run's matrix (names: only those, as for run)

An entry: {"name", "check" (a static check's name from tools/check.sh's st lines, or a target), "why" (the bug it stands
for, one line), "edits": [{"file", "old", "new" or "new_rot13"}] and/or "env": {...}, "run" (a command, when the check's own is not to
be run whole or is a shell function of check.sh), "serve" (true: a server of web/ for it, its port in PORT), "part" (a target's part
to play instead of all of it: story1), "expect" (a pattern its output must show: the failure it stands for), "timeout"
(s)}. "old" is copied from the file as it is now and is
found in it exactly once. A file a build writes (web/data/) is changed by what it holds, not by its bytes, which move
with every build (docs/LESSONS.md L72): {"file", "data": python run with `d`, the file's JSON, and one(list, test), the
one row that fits}, and "old" there is refused. The file is put back byte for byte afterwards, also on an interrupt. A check "fails" as
tools/check.sh judges it: a nonzero exit. A change to a harness shows its counterexample still fails (AGENTS.md).
"""
import glob
import json
import marshal
import os
import re
import shlex
import signal
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHECK = os.path.join(ROOT, 'tools', 'check.sh')
REG = os.path.join(ROOT, 'tools', 'mutants')


def check_sh():
    return open(CHECK, encoding='utf-8').read()


def static_checks():
    """{name: argv} of the st lines of check.sh: `st <group> <name> <ok text> <pattern> <command...>`"""
    out, mp = {}, 'shibuya'
    m = re.search(r'^MAP=(\S+)', check_sh(), re.M)
    if m:
        mp = m.group(1)
    for line in check_sh().split('\n'):
        s = line.strip()
        if not s.startswith('st ') or s.startswith('st()'):
            continue
        try:
            argv = shlex.split(s[3:], comments=True)
        except ValueError:
            continue
        if len(argv) < 5:
            continue
        # (a glob as the shell would expand it: meshopt's web/assets/*/*.glb, never matched as a name)
        args = []
        for x in (a.replace('$MAP', mp) for a in argv[4:]):
            g = sorted(glob.glob(os.path.join(ROOT, x))) if any(c in x for c in '*?[') else []
            args += [os.path.relpath(p, ROOT) for p in g] if g else [x]
        out[argv[1]] = args
    return out


def targets():
    """the browser targets a counterexample is owed for: check.sh's KINDS less their numbered parts (story1 is story's)"""
    m = re.search(r'^KINDS="([^"]*)"', check_sh(), re.M)
    kinds = m.group(1).split() if m else []
    return [k for k in kinds if not (re.search(r'\d$', k) and re.sub(r'\d+$', '', k) in kinds)]


def registry():
    out = []
    for p in sorted(glob.glob(os.path.join(REG, '*.json'))):
        for e in json.load(open(p, encoding='utf-8')):
            e['_file'] = os.path.relpath(p, ROOT)
            out.append(e)
    return out


def kind_of(e, st=None):
    return 'static' if e['check'].startswith('static/') else 'browser'


def st_name(e):
    return e['check'][len('static/'):]


# (GitHub plays at most 256 jobs of one matrix: a run planned for more starts none and fails with only its plan to show
# for it, as the weekly run of 27 December did with 274; the browser entries of the checks that take a runner minutes go
# a few to a runner, so the list can grow, and --listed fails as soon as the plan outgrows the cap)
JOB_CAP = 256
QUICK = {'look': 4, 'ride': 4, 'budget': 4, 'launch': 4, 'guide': 4, 'touch': 4, 'flat': 4, 'secrets': 4, 'clip': 4, 'astc': 4}


def plan(only=()):
    """the runners of the workflow's matrix: 'static', then each browser entry, the quick checks' few to a runner"""
    st = static_checks()
    names = [e['name'] for e in registry() if kind_of(e, st) == 'browser']
    if only:
        names = [x for x in names if x in only or x.split('.')[0] in only]
    out, held = (['static'] if not only or 'static' in only else []), {}
    for x in names:
        c = x.split('.')[0]
        if c not in QUICK:
            out.append(x)
            continue
        held.setdefault(c, []).append(x)
        if len(held[c]) == QUICK[c]:
            out.append('+'.join(held.pop(c)))
    return out + ['+'.join(v) for v in held.values()]


def listed():
    st, ts, reg, bad = static_checks(), targets(), registry(), []
    names = set()
    for e in reg:
        n = e.get('name')
        if not n or n in names:
            bad.append(f"{e.get('_file')}: an entry {'without a name' if not n else f'named twice: {n}'}")
        names.add(n)
        c = e.get('check') or ''
        if not (c.startswith('static/') and c[7:] in st) and c not in ts:
            bad.append(f"{n}: its check {c!r} is no static check of tools/check.sh (static/<name>) and no target")
        if not (e.get('why') or '').strip():
            bad.append(f'{n}: no why (the bug the counterexample stands for)')
        if not e.get('edits') and not e.get('env') and not e.get('run'):
            bad.append(f'{n}: neither edits, a switch (env) nor a run of its own: no counterexample')
        if c.startswith('static/') and e.get('run') and not e.get('expect'):
            bad.append(f'{n}: a run of its own and no expect: a setup that crashes would pass for the check failing')
        if c in ('static/budget', 'static/parts') and not e.get('run'):
            bad.append(f'{n}: {c} is a shell function of check.sh: give the entry a run')
        for ed in e.get('edits') or []:
            f = os.path.join(ROOT, ed.get('file', ''))
            if not os.path.isfile(f):
                bad.append(f"{n}: no file {ed.get('file')}")
                continue
            if 'data' not in ed and ed['file'].startswith('web/data/'):
                bad.append(f"{n}: anchored on the bytes of {ed['file']}, which a build writes and the next one moves: name its place in the data (\"data\", docs/LESSONS.md L72)")
                continue
            if 'data' not in ed and ed.get('old') == new_of(ed):
                bad.append(f"{n}: an edit of {ed['file']} that changes nothing")
                continue
            try:
                applied(ed, open(f, encoding='utf-8', errors='surrogateescape').read(), whole=False)
            except LookupError as x:
                bad.append(f"{n}: its anchor in {ed['file']} {'is ' if 'data' not in ed else ''}{x} (the code moved on: copy it again from the file as it is now)")
        for k in (e.get('env') or {}):
            # (a switch is read by the harness it names: one no file of tools/ reads any more is a counterexample of nothing)
            if not e.get('edits') and not e.get('run') and not any(re.search(r'env\.' + re.escape(k) + r'\b|\$\{?' + re.escape(k) + r'\b', open(p, encoding='utf-8', errors='replace').read())
                                              for p in glob.glob(os.path.join(ROOT, 'tools', '*.*'))):
                bad.append(f'{n}: its switch {k} is read by no file of tools/')
    # (LATER, the static checks too slow for the commit: a name no check has any more hides nothing and says it does)
    m = re.search(r'^LATER="([^"]*)"', check_sh(), re.M)
    for c in (m.group(1).split() if m else ['(no LATER in tools/check.sh)']):
        if c not in st:
            bad.append(f'LATER in tools/check.sh names {c}, which is no static check')
    have = {e.get('check') for e in reg}
    for c in ['static/' + k for k in st] + ts:
        if c not in have:
            bad.append(f'{c}: no counterexample (tools/mutants/*.json): nothing shows the check can fail')
    # (the weekly static runner reads history as the commit's own static does: bake asks what its code was at the bake)
    wf = os.path.join(ROOT, '.github', 'workflows', 'mutants.yml')
    # (and as an expression GitHub can give: 0 is false there, so `== 'static' && 0 || 1` gives 1 every time)
    if os.path.exists(wf) and "fetch-depth: ${{ matrix.entry != 'static' && 1 || 0 }}" not in open(wf, encoding='utf-8').read():
        bad.append(".github/workflows/mutants.yml: the static runner clones one commit: bake fails there with nothing changed, and its counterexample proves nothing (fetch-depth 0 for 'static')")
    runners = plan()
    if len(runners) > JOB_CAP:
        bad.append(f'the weekly run would want {len(runners)} runners, more than the {JOB_CAP} a matrix may have: it would start none (put more of a quick check on a runner: QUICK in tools/check_mutants.py)')
    for b in bad:
        print(f'FAIL mutants {b}')
    if not bad:
        print(f'ok   mutants {len(reg)} counterexamples, one or more for each of the {len(st)} static checks and {len(ts)} targets, every anchor found once, on {len(runners)} runners')
    return 1 if bad else 0


def one(rows, test):
    """the one row (of a list, or a dict's values) that fits: a counterexample's place in what a build wrote"""
    got = [x for x in (rows.values() if isinstance(rows, dict) else rows) if test(x)]
    if len(got) != 1:
        raise LookupError(f'{len(got)} rows fit, not one')
    return got[0]


_DATA = {}


def applied(ed, text, whole=True):
    """the file's text with the edit in it; LookupError when its place is not there, once"""
    if 'data' not in ed:
        n = text.count(ed.get('old') or '\0')
        if n != 1:
            raise LookupError(f'found {n} times, not once')
        return text.replace(ed['old'], new_of(ed))
    # (the file parsed once a run, each edit given a copy of its own: the listing is at the commit, and game.json is 5 MB)
    if ed['file'] not in _DATA or _DATA[ed['file']][0] != text:
        _DATA[ed['file']] = (text, marshal.dumps(json.loads(text), 2))
    before = _DATA[ed['file']][1]
    d = marshal.loads(before)
    try:
        exec(ed['data'], {'d': d, 'one': one})
    except Exception as x:
        raise LookupError(f'has lost its place in the data: {type(x).__name__}: {x}')
    if marshal.dumps(d, 2) == before:
        raise LookupError('is changed to what it is')
    return json.dumps(d, ensure_ascii=False, separators=(',', ':')) if whole else ''


def new_of(ed):
    # (new_rot13: a counterexample that would break a rule of the repository in the open, such as another game's
    # title for the titles check, is kept encoded and decoded only while it is applied)
    import codecs
    return codecs.decode(ed['new_rot13'], 'rot13') if 'new_rot13' in ed else ed.get('new')


class Restore(Exception):
    pass


def run_one(e, st):
    """apply, run, restore: (verdict, seconds, the lines that say why)"""
    saved, t0, server = {}, time.time(), None
    for ed in e.get('edits') or []:
        p = os.path.join(ROOT, ed['file'])
        if p not in saved:
            saved[p] = open(p, 'rb').read()
    try:
        for ed in e.get('edits') or []:
            p = os.path.join(ROOT, ed['file'])
            s = open(p, encoding='utf-8', errors='surrogateescape').read()
            try:
                s = applied(ed, s)
            except LookupError as x:
                return 'stale', 0, [f"the anchor in {ed['file']} is {x}"]
            open(p, 'w', encoding='utf-8', errors='surrogateescape').write(s)
        env = dict(os.environ, **{k: str(v) for k, v in (e.get('env') or {}).items()})
        if e.get('serve'):
            # (a harness's own server of web/, on a port of its own: PORT, which the harnesses read)
            import socket
            with socket.socket() as so:
                so.bind(('127.0.0.1', 0))
                env['PORT'] = str(so.getsockname()[1])
            server = subprocess.Popen([sys.executable, '-m', 'http.server', env['PORT'], '--bind', '127.0.0.1', '--directory', 'web'],
                                      cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            time.sleep(1.5)
        if e.get('run'):
            cmd = ['bash', '-c', e['run']]
        elif kind_of(e) == 'static':
            cmd = st[st_name(e)]
        else:
            # (a target as tools/check.sh plays it, here, inline, whole, nothing kept from a pass)
            env.update(CHECK_INLINE='1', CHECK_REMOTE='0', CHECK_CACHE='0', CHECK_STATIC='0')
            cmd = ['tools/check.sh', e.get('part') or e['check']]
        try:
            r = subprocess.run(cmd, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                               timeout=e.get('timeout', 900 if kind_of(e) == 'static' else 7200), start_new_session=True)
            out, code = r.stdout.decode('utf-8', 'replace'), r.returncode
        except subprocess.TimeoutExpired as x:
            out, code = (x.stdout or b'').decode('utf-8', 'replace'), 'timeout'
        why = [l for l in out.split('\n') if re.match(r'^(FAIL|FLOATS|COVERED|Error|\S+Error)', l)][:3] or out.strip().split('\n')[-2:]
        if code == 0:
            why = [l[:200] for l in out.strip().split('\n')[-6:]]   # (what the check said as it passed: why it saw nothing)
        if code == 'timeout':
            return 'timeout', time.time() - t0, why
        # (with "expect", the failure must be the one the counterexample stands for: a flaky step failing beside it is no proof)
        live = code != 0 and (not e.get('expect') or re.search(e['expect'], out, re.M))
        return ('live' if live else 'dead'), time.time() - t0, why
    finally:
        if server:
            server.terminate()
        for p, b in saved.items():
            open(p, 'wb').write(b)


PLAYS = r'\bnode\b.*\btools/\w+\.m?js\b'


def busy(procs, root, mine=()):
    """the harnesses playing this clone's pages, of (pid, command, folder): a counterexample is laid over the files themselves, and
    a page being played would read the broken one"""
    return [f'{pid} {cmd[:120]}' for pid, cmd, cwd in procs if re.search(PLAYS, cmd) and cwd == root and pid not in mine]


def procs():
    out = []
    for d in glob.glob('/proc/[0-9]*'):
        try:
            out.append((int(d[6:]), open(d + '/cmdline', 'rb').read().replace(b'\0', b' ').decode('utf-8', 'replace').strip(), os.readlink(d + '/cwd')))
        except OSError:
            continue
    return [q for q in out if re.match(r'(\S*/)?node ', q[1])]


def self_test():
    P = [(1, 'node tools/story_play.js out 1440x900', '/r'), (2, 'node tools/story_play.js out', '/elsewhere'), (3, 'python3 -m http.server', '/r'), (4, 'node -e 1', '/r')]
    got = [q.split()[0] for q in busy(P, '/r')]
    print('ok   mutant_busy a play of this clone is seen, and nothing else is taken for one' if got == ['1'] else f'FAIL mutant_busy of four made-up programs {got} were taken for a play of this clone, not 1')
    return 0 if got == ['1'] else 1


def run(names, only_kind, out):
    st, reg = static_checks(), registry()
    if names:
        reg = [e for e in reg if e['name'] in names or e['check'] in names]
    if only_kind:
        reg = [e for e in reg if kind_of(e, st) == only_kind]
    files = sorted({ed['file'] for e in reg for ed in e.get('edits') or []})
    at = busy(procs(), ROOT) if any(f.startswith(('web/', 'tools/')) for f in files) and not os.environ.get('MUTANTS_BUSY') else []
    if at:
        print('a page is being played from this clone, and would read the broken file; wait for it, or MUTANTS_BUSY=1:\n' + '\n'.join(at))
        return 2
    dirty = files and subprocess.run(['git', 'status', '--porcelain', '--'] + files, cwd=ROOT, stdout=subprocess.PIPE).stdout.decode().strip()
    if dirty and not os.environ.get('MUTANTS_DIRTY'):
        print(f'a file a counterexample edits has changes of yours; commit them first (MUTANTS_DIRTY=1 runs anyway):\n{dirty}')
        return 2

    def stop(*_):
        raise Restore()
    signal.signal(signal.SIGTERM, stop)
    res, dead = [], 0
    try:
        for e in reg:
            v, s, why = run_one(e, st)
            res.append({'name': e['name'], 'check': e['check'], 'kind': kind_of(e, st), 'verdict': v, 's': round(s), 'why': why})
            if v == 'live':
                print(f"ok   mutant {e['name']}: {e['check']} failed on it in {s:.0f} s ({'; '.join(why)[:160]})", flush=True)
            else:
                dead += 1
                said = {'dead': 'passed its counterexample: it tests nothing', 'stale': 'its counterexample is stale',
                        'timeout': 'ran out of time on its counterexample'}[v]
                print(f"FAIL mutant {e['name']}: {e['check']} {said} ({e['why'][:120]})", flush=True)
                for l in why:
                    print(f'     | {l}', flush=True)
    except (Restore, KeyboardInterrupt):
        print('stopped; every file put back')
        return 130
    finally:
        if out:
            json.dump(res, open(out, 'w'), indent=1)
    print(f'mutants: {len(res) - dead} of {len(res)} checks failed on their counterexample')
    return 1 if dead else 0


def main(a):
    if not a or a[0] in ('-h', '--help'):
        print(__doc__)
        return 0
    if a[0] == 'self-test':
        return self_test()
    if a[0] == '--listed':
        return listed()
    if a[0] == '--plan':
        print(json.dumps(plan(a[1:])))
        return 0
    if a[0] == 'run':
        rest, kind, out = a[1:], None, None
        if '--static' in rest:
            kind = 'static'
        if '--browser' in rest:
            kind = 'browser'
        if '--out' in rest:
            out = rest[rest.index('--out') + 1]
            rest = [x for x in rest if x not in ('--out', out)]
        return run([x for x in rest if not x.startswith('--')], kind, out)
    print(__doc__)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
