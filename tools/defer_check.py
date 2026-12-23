#!/usr/bin/env python3
"""The same commit checked once on the runners (.github/workflows/checks.yml, plan's defer).

A train fast-forwarded to a member's head, or two branches pushed at one commit, started a run of every check twice:
stray-ln and train-4 at 28089280, runs 49169123103 and 49169220263, 45 jobs each (December 2026). The plan of a branch's
run now looks for another run of the same commit and defers to it. This holds the rule as the workflow writes it:

  - the plan's filter (taken from checks.yml and played with jq on made-up runs) defers to the oldest other run of the
    commit that is going or has passed, never to a newer one (two pushed together must not both defer), never to one
    that failed or was cancelled (that commit is to be checked again), and never to main's (main writes no result of a
    branch's);
  - a run that deferred writes no result and prunes nothing (result and prune skip on plan's defer);
  - tools/check.sh's wait passes over a run that deferred for the run it deferred to.

    python3 tools/defer_check.py      exit 1 on any of these not held
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    wf = open(os.path.join(ROOT, '.github', 'workflows', 'checks.yml'), encoding='utf-8').read()
    sh = open(os.path.join(ROOT, 'tools', 'check.sh'), encoding='utf-8').read()
    bad = []
    m = re.search(r'--jq "(\[\.workflow_runs\[\] \| select\(\.id \S+ \$GITHUB_RUN_ID.*?)" 2>/dev/null', wf)
    if not m:
        bad.append("checks.yml's plan has no filter for another run of the same commit (defer)")
    else:
        flt = m.group(1).replace('\\"', '"').replace('$GITHUB_RUN_ID', '500')
        cases = [
            ('an older run going on another branch', [(400, 'stray-ln', 'in_progress', None)], '400'),
            ('an older run that passed', [(400, 'stray-ln', 'completed', 'success')], '400'),
            ('only a newer run (pushed together)', [(600, 'stray-ln', 'in_progress', None)], ''),
            ('an older run that failed', [(400, 'stray-ln', 'completed', 'failure')], ''),
            ('an older run cancelled', [(400, 'stray-ln', 'completed', 'cancelled')], ''),
            ("main's run of the commit", [(400, 'main', 'in_progress', None)], ''),
            ('two older going: the oldest', [(450, 'b', 'queued', None), (420, 'a', 'in_progress', None)], '420'),
            ('itself', [(500, 'train-4', 'in_progress', None)], ''),
        ]
        for what, runs, want in cases:
            doc = {'workflow_runs': [{'id': i, 'head_branch': b, 'status': st, 'conclusion': c} for i, b, st, c in runs]}
            p = subprocess.run(['jq', '-r', flt], input=json.dumps(doc), capture_output=True, text=True)
            got = (p.stdout.split() or [''])[0] if p.returncode == 0 else f'jq failed: {p.stderr.strip()}'
            if got != want:
                bad.append(f'defer, {what}: deferred to {got or "none"}, not {want or "none"}')
    for job in ('result', 'prune'):
        jm = re.search(r'^  %s:\n(.*?)(?=^  [a-z]+:\n|\Z)' % job, wf, re.S | re.M)
        if not jm or "needs.plan.outputs.defer == ''" not in jm.group(1):
            bad.append(f"checks.yml's {job} job does not skip a run that deferred (needs.plan.outputs.defer == '')")
    # (each target's pass from the newest run of the branch it passed in, whatever that run's end: plan's passruns, read
    # by the shard and kept by prune. A shard that passed in a run later failed or cancelled had its pass thrown away)
    pm = re.search(r'for rid in \$\(gh api "repos/\$GITHUB_REPOSITORY/actions/workflows/checks\.yml/runs\?([^"]*)"', wf)
    if not pm or 'status' in pm.group(1):
        bad.append("checks.yml's plan does not look for each target's pass in the branch's runs of any end (passruns)")
    if "fromJSON(needs.plan.outputs.passruns || '{}')[matrix.target]" not in wf:
        bad.append("checks.yml's shard does not take its pass from the run plan's passruns names for its target")
    jm = re.search(r'^  prune:\n(.*?)(?=^  [a-z]+:\n|\Z)', wf, re.S | re.M)
    if not jm or '$PASSRUNS' not in jm.group(1):
        bad.append("checks.yml's prune drops the passes plan's passruns names")
    # (a branch's push checked only when tools/check.sh asked: refs/check-asks/<commit> pushed before the branch, the
    # plan playing nothing without it, and its result and prune skipped)
    if 'git ls-remote --exit-code origin "refs/heads/check-asks/$GITHUB_SHA"' not in wf or 'echo "asked=no"' not in wf:
        bad.append("checks.yml's plan plays a branch's push that no tools/check.sh asked a check of (the branch check-asks/<commit>)")
    for job in ('result', 'prune'):
        jm = re.search(r'^  %s:\n(.*?)(?=^  [a-z]+:\n|\Z)' % job, wf, re.S | re.M)
        if not jm or "needs.plan.outputs.asked != 'no'" not in jm.group(1):
            bad.append(f"checks.yml's {job} job does not skip a run no check was asked of: an unchecked commit's result written as a pass")
    ia, ib = sh.find('git push -q origin "HEAD:refs/heads/check-asks/$sha"'), sh.find('git push -q origin "HEAD:refs/heads/$br"')
    if ia < 0 or ib < 0 or ia > ib:
        bad.append("tools/check.sh does not ask for the checks (the branch check-asks/<commit>) before it pushes the branch")
    rm = re.search(r'^  result:\n(.*?)(?=^  [a-z]+:\n|\Z)', wf, re.S | re.M)
    if not rm or ':refs/heads/check-asks/$GITHUB_SHA' not in rm.group(1) or "refs/heads/check-asks/*" not in rm.group(1):
        bad.append("checks.yml's result job does not take away the ask it read, and those left behind by a cancelled run")
    # (a pass is a run that played: neither the branch's last pass (lastrun) nor a target's pass (passruns) is taken from
    # a run that played nothing, a plain push or a run that deferred, which ends "success" all the same: phone-side's
    # asked run took its plain push before it for the last pass and played static alone, December 2026)
    lm = re.search(r"for rid in \$\(gh run list [^\n]*\n[^\n]*--status success[^\n]*\n\s*played=\$\(gh api [^\n]*--jq '([^']*)'", wf)
    pj = re.search(r"--jq '(\[\.jobs\[\] \| select\(\.conclusion == \"success\"[^']*)'", wf)
    if not lm or not pj:
        bad.append("checks.yml's plan takes the branch's last pass or a target's pass without asking whether that run played")
    else:
        jobs = lambda **k: {'jobs': [{'name': n, 'conclusion': c} for n, c in k.items()]}
        plain = jobs(plan='success', **{'matrix.target': 'skipped'}, result='skipped', prune='skipped', metrics='skipped', report='skipped', passes='skipped')
        deferred = plain
        asked = jobs(plan='success', static='success', walk1='success', result='success', prune='success')
        asked_static = jobs(plan='success', static='success', result='success', prune='success')
        def run(f, doc):
            q = subprocess.run(['jq', '-r', f], input=json.dumps(doc), capture_output=True, text=True)
            return q.stdout.strip() if q.returncode == 0 else f'jq failed: {q.stderr.strip()}'
        for what, doc, want in (('a plain push', plain, '0'), ('a run that deferred', deferred, '0'), ('an asked run that passed', asked, '1'), ('an asked run that played static alone', asked_static, '1')):
            if run(lm.group(1), doc) != want:
                bad.append(f"lastrun: {what} {'taken' if want == '0' else 'not taken'} for the branch's last pass")
        for what, doc, want in (('a plain push', plain, ''), ('an asked run', asked, 'static walk1')):
            got = run(pj.group(1), doc)
            if got != want:
                bad.append(f"passruns: {what} gives the passes '{got}', not '{want}'")
        # (a plain push between two asked pushes: the newest run that played is the first asked one)
        seq = [(303, plain), (302, asked), (301, plain)]
        pick = next((i for i, d in seq if run(lm.group(1), d) != '0'), None)
        if pick != 302:
            bad.append(f'lastrun: of an asked run, a plain push after it and the newest, the last pass taken is {pick}, not 302')
    # (a run stopped only by a newer one that was asked for: a plain push of the branch, which plays nothing, shared the
    # branch's concurrency group and cancelled the run going, 44 minutes in; run 50925078436, December 2026, L74)
    cm = re.search(r'^concurrency:\n(?:  .*\n)+', wf, re.M)
    if not cm or "github.ref == 'refs/heads/main' && github.ref || github.run_id" not in cm.group(0) or 'cancel-in-progress: false' not in cm.group(0):
        bad.append("checks.yml's concurrency group lets a push stop another run of its branch before anyone knows whether it was asked for")
    ask, dfr, stop = wf.find('echo "asked=no"'), wf.find('echo "defer=$did"'), wf.find('/cancel"')
    if not (0 < ask < dfr < stop):
        bad.append("checks.yml's plan does not stop the branch's older run once its own is known to be asked for and not deferred")
    sm = re.search(r'runs\?branch=\$GITHUB_REF_NAME&event=push&per_page=100" \\\n\s*--jq "(\[[^\n]*?\.\[\]\.id)"', wf)
    if not sm:
        bad.append("checks.yml's plan has no filter for the branch's older runs still going")
    else:
        doc = {'workflow_runs': [{'id': i, 'status': s} for i, s in ((600, 'in_progress'), (500, 'in_progress'), (450, 'queued'), (400, 'in_progress'), (300, 'completed'))]}
        q = subprocess.run(['jq', '-r', sm.group(1).replace('\\"', '"').replace('$GITHUB_RUN_ID', '500')], input=json.dumps(doc), capture_output=True, text=True)
        if q.stdout.split() != ['450', '400']:
            bad.append(f"stopping: of a newer run, itself, two older going and one ended, it stops {q.stdout.split() or q.stderr.strip()}, not the two older going")
    pr = wf[wf.find("passruns='{}'"):wf.find('echo "passruns=')]
    if 'per_page=100' not in pr or '"$played" -ge 20' not in pr:
        bad.append("checks.yml's passruns counts runs that played nothing among the ones it looks through: enough plain pushes hide every pass")
    if '/rerun"' not in sh:
        bad.append("tools/check.sh does not run again a branch's run that played nothing, pushed at the commit before the checks were asked")
    if 'deferred = c["status"] == "completed"' not in sh:
        bad.append("tools/check.sh's wait does not pass over a run that deferred")
    for b in bad:
        print('FAIL defer', b)
    if not bad:
        print('ok   defer    a commit is checked once: a branch pushed at it defers to the older run going or passed, and its result and its wait follow that run; a shard takes its pass from the newest run it passed in')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
