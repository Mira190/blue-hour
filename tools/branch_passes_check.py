#!/usr/bin/env python3
"""A branch's pass is taken only from shards that passed (.github/workflows/checks.yml; docs/CHECKS.md, "A branch's
passes").

A branch's next run judges what changed since its last pass by that pass's shards: what each read and which functions
it ran. So a shard that failed must leave no pass, or the next run would keep a check that never passed. Held here:
the step that takes a branch shard's pass and the upload of passes run on success() alone, never always() or failure();
the upload is named by the attempt, so that a rerun of a failed shard adds its own beside the others; and each shard
takes its check's pass from the branch's last run that ended in success (the plan names it), and no other.
    python3 tools/branch_passes_check.py
"""
import sys
from pathlib import Path

import yaml

wf = yaml.safe_load((Path(__file__).resolve().parent.parent / '.github/workflows/checks.yml').read_text())
bad = []
steps = wf['jobs']['shard']['steps']
take = [s for s in steps if s.get('name') == "The branch's pass"]
up = [s for s in steps if str(s.get('uses', '')).startswith('actions/upload-artifact') and str((s.get('with') or {}).get('name', '')).startswith('passes-')]
if len(take) != 1:
    bad.append("no one step named \"The branch's pass\" in the shard")
if len(up) != 1:
    bad.append('no one upload of the passes in the shard')
for s in take + up:
    cond = str(s.get('if', ''))
    if 'success()' not in cond or 'always()' in cond or 'failure()' in cond:
        bad.append(f"{s.get('name') or s.get('uses')}: runs on `{cond}`, not on success() alone: a failed shard would leave a pass")
for s in up:
    if 'run_attempt' not in str(s['with']['name']):
        bad.append('the passes are not named by the attempt: a rerun of a failed shard could not add its own')
plan = '\n'.join(str(s.get('run', '')) for s in wf['jobs']['plan']['steps'])
if '--status success' not in plan or 'lastrun=' not in plan:
    bad.append("the plan does not name the branch's last run that ended in success (lastrun)")
last = [s for s in steps if s.get('name') == "The branch's last pass"]
if len(last) != 1 or "--pattern 'passes-*'" not in str(last[0].get('run', '')) or 'lastrun' not in str(last[0].get('if', '')):
    bad.append("no shard step takes its check's pass from the branch's last run that passed")
for b in bad:
    print(f'FAIL branchpasses {b}')
if bad:
    sys.exit(1)
print("ok   branchpasses a branch's pass taken only from its shards that passed, every attempt's, of its last run that passed")
