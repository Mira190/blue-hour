#!/usr/bin/env python3
"""Every step a target runs under a time limit is timed against it, and the runner's speed is said beside it.

A step's limit (tools/check.sh: `timeout <s> ... tools/<x>.js`) was a guess the margins ledger could not see: hero_barred's
900 s was reached on a slow runner, and nothing had said how near the step ran before (train-4's ride2, December 2026).
tools/check.sh's own `timeout` writes MEASURE step.<script>[.<WxH>] <seconds> <limit> max beside the target's logs, and
run_one writes the runner's speed first (runner.cpu_ms). This plays check.sh's function in a shell: a step under a
limit gives its line with its script, size, time and limit, keeps the step's exit code (124 for one stopped at its
limit), and a timeout that is not of a step (no number first) passes through untimed.

    python3 tools/steps_check.py      exit 1 on any of these not held
"""
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    sh = open(os.path.join(ROOT, 'tools', 'check.sh'), encoding='utf-8').read()
    bad = []
    m = re.search(r'^timeout\(\) \{\n.*?^\}\n', sh, re.S | re.M)
    if not m:
        bad.append("tools/check.sh defines no timeout() of its own: a step's time is not measured against its limit")
    else:
        fn = m.group(0)
        with tempfile.TemporaryDirectory() as d:
            def play(cmd):
                p = subprocess.run(['bash', '-c', f'CHECK_SLOW=1\n{fn}\nOUT={d}; k=t\n{cmd}\necho "rc=$?"'], capture_output=True, text=True)
                lines = open(os.path.join(d, 'steps-t.log')).read().split('\n') if os.path.exists(os.path.join(d, 'steps-t.log')) else []
                return p.stdout, [l for l in lines if l]
            out, lines = play("timeout 5 bash -c 'sleep 1' tools/walk_play.js 800x500")
            if 'rc=0' not in out or not any(re.fullmatch(r'MEASURE step\.walk_play\.800x500 [12] 5 max', l) for l in lines):
                bad.append(f'a step under a 5 s limit taking 1 s: {out.strip()!r}, {lines}')
            # (stopped at 1 s, measured 1 or 2: with the other static checks on the cores beside it the kill and the clock's read
            # took it past 1.5 s once, train-5-next f5847f9c; what is held is the stop and its line, not the second)
            out, lines = play("timeout 1 bash -c 'sleep 3' tools/hero_barred.js")
            if 'rc=124' not in out or not any(re.fullmatch(r'MEASURE step\.hero_barred [12] 1 max', l) for l in lines[-1:]):
                bad.append(f'a step stopped at its 1 s limit: {out.strip()!r}, {lines[-1:]} (want rc=124 and its line)')
            n = len(lines)
            out, lines = play("timeout -k 1 2 bash -c 'true'")
            if 'rc=0' not in out or len(lines) != n:
                bad.append(f'a timeout that is not a step (no number first) is timed: {lines[n:]}')
    if not re.search(r'^\s*: >"\$OUT/steps-\$k\.log"; runner_speed "\$k"', sh, re.M):
        bad.append("run_one does not start the target's steps afresh and say the runner's speed first (runner_speed)")
    if 'MEASURE runner.cpu_ms' not in sh:
        bad.append('no runner.cpu_ms line: a step over its time is not read against the machine')
    for b in bad:
        print('FAIL steps', b)
    if not bad:
        print("ok   steps    every step under a limit is timed against it (MEASURE step.*), and each target's runner speed said (runner.cpu_ms)")
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
