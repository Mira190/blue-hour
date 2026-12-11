#!/usr/bin/env python3
"""Players as the outer signal: the story's and the walk's funnel from the page's own telemetry (PostHog, read only).

The checks say whether the page does what we meant; the players say whether that was the right thing. This asks the
PostHog project the page reports to (web/telemetry.js, docs/OBSERVABILITY.md) with HogQL, over the last DAYS days
(30), on the published hosts only, desktop and phone apart:

  - the funnel per visitor: opened the page, loaded, began the story, reached each frame, the last card, and the two
    ways into the walk (the title's: a start from the menu on foot; from the story: a change of mode from story to foot).
    (story "walked" is not one of them: story.js sets it once the player has moved 3 m inside the story;
  - where they stop: the last frame a visitor reached without the last card;
  - where the page fails them: loads that failed (and why), script errors, lost WebGL contexts, a page that died on
    screen (reported by the next load: "crash", a phone losing its tab), by device;
  - how much of the project's events came from our own machines (localhost, a software renderer): not players.

    python3 tools/players.py [--days 30] [--json docs/players.json]      (writes docs/PLAYERS.md)

Nothing is ever written to PostHog: every request is a query. Nothing personal is written to the repository: counts
of visitors (PostHog's random ids, counted, never listed), no id, place, address or URL with a query.
The proxy of a session authenticates eu.posthog.com; elsewhere POSTHOG_KEY (a personal key with query read) is sent.
"""
import datetime as dt
import json
import os
import sys
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOST = os.environ.get('POSTHOG_HOST', 'https://eu.posthog.com')
PROJECT = os.environ.get('POSTHOG_PROJECT', '337415')
SITES = ('blue-hour-three.vercel.app', 'mira190.github.io')


def q(sql):
    body = json.dumps({'query': {'kind': 'HogQLQuery', 'query': sql}}).encode()
    req = urllib.request.Request(f'{HOST}/api/projects/{PROJECT}/query/', data=body, method='POST',
                                 headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + os.environ.get('POSTHOG_KEY', 'phx_session_proxy')})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.load(r).get('results') or []
    except urllib.error.HTTPError as e:
        raise SystemExit(f'PostHog refused the query ({e.code}): {e.read().decode()[:400]}')


def main(a):
    days = int(a[a.index('--days') + 1]) if '--days' in a else 30
    W = f"timestamp > now() - interval {days} day"
    S = "properties.$host in (" + ','.join(f"'{s}'" for s in SITES) + ")"
    dev = "if(properties.device = 'phone', 'phone', if(properties.device = 'tablet', 'tablet', 'desktop'))"
    o = {'made': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'days': days, 'sites': SITES}

    # (whose events: ours or players')
    o['sources'] = [{'source': r[0], 'events': r[1], 'visitors': r[2]} for r in q(f"""
        select multiIf(properties.$host like 'localhost%' or properties.$host like '127.%', 'our machines (localhost)',
                       {S}, 'Blue Hour (published)', 'other hosts (the archived site, previews)') s,
               count(), count(distinct distinct_id) from events where {W} group by s order by 2 desc""")]

    # the funnel per visitor, by device (a visitor's device: the one of most of their events)
    rows = q(f"""
        select d, count() visitors,
          countIf(loaded) loaded, countIf(began) began, countIf(f >= 1) f1, countIf(f >= 2) f2, countIf(f >= 3) f3,
          countIf(f >= 4) f4, countIf(f >= 5) f5, countIf(f >= 6) f6, countIf(f >= 7) f7, countIf(ended) ended,
          countIf(walked) walked, countIf(lw) left_to_walk, countIf(walk_title) walk_title, countIf(failed_load) failed_load, countIf(crashed) crashed,
          countIf(lost) lost, countIf(erred) erred
        from (select distinct_id, topK(1)({dev})[1] d,
                countIf(event = 'load' and properties.ok = true) > 0 loaded,
                countIf(event = 'story' and properties.action in ('begin', 'resume')) > 0 began,
                maxIf(toInt(properties.frame), event = 'story') f,
                countIf(event = 'story' and properties.action = 'end') > 0 ended,
                countIf(event = 'story' and properties.action = 'walked') > 0 walked,
                countIf(event = 'mode' and properties.from = 'story' and properties.to = 'foot') > 0 lw,
                countIf(event = 'mode' and properties.from = 'menu' and properties.to = 'foot') > 0 walk_title,
                countIf(event = 'load' and properties.ok = false) > 0 failed_load,
                countIf(event = 'crash') > 0 crashed, countIf(event = 'gl_lost') > 0 lost,
                countIf(event in ('error', 'boot_fail')) > 0 erred
              from events where {W} and {S} and properties.software != true group by distinct_id)
        group by d order by visitors desc""")
    keys = ['device', 'visitors', 'loaded', 'began', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'ended', 'walked', 'left_to_walk', 'walk_title',
            'failed_load', 'crashed', 'lost', 'erred']
    o['funnel'] = [dict(zip(keys, r)) for r in rows]

    # where a story stops: the last frame of a visitor who began and saw no last card, and what they did last there
    o['stops'] = [{'device': r[0], 'frame': r[1], 'visitors': r[2], 'last_action': r[3]} for r in q(f"""
        select d, f, count(), topK(1)(la)[1] from (
          select distinct_id, topK(1)({dev})[1] d, maxIf(toInt(properties.frame), event = 'story') f,
                 argMax(toString(properties.action), timestamp) la, countIf(properties.action = 'end') e
          from events where {W} and {S} and event = 'story' and properties.software != true group by distinct_id)
        where e = 0 group by d, f order by d, f""")]

    # what fails them
    o['failures'] = [{'device': r[0], 'event': r[1], 'why': r[2], 'n': r[3], 'visitors': r[4]} for r in q(f"""
        select {dev} d, event, coalesce(toString(properties.why), toString(properties.stage), toString(properties.prev_stage), toString(properties.msg), '') w,
               count(), count(distinct distinct_id)
        from events where {W} and {S} and properties.software != true
          and (event in ('crash', 'gl_lost', 'error', 'boot_fail', 'stale_page', 'guide_stuck') or (event = 'load' and properties.ok = false))
        group by d, event, w order by 4 desc limit 40""")]
    for f in o['failures']:
        f['why'] = (f['why'] or '')[:80]

    # frame 1 up close, on the builds that report its job step by step (telemetry version 12, 30 November on): each
    # visitor who began, as seconds from one step to the next, without an id (the story-retention work's target)
    V = 12
    o['frame1'] = []
    for r in q(f"""
        select topK(1)({dev})[1] d,
          minIf(timestamp, event = 'load') t_load,
          minIf(timestamp, event = 'story' and properties.action in ('begin', 'resume')) t_begin,
          minIf(timestamp, event = 'story' and properties.action = 'call') t_call,
          minIf(timestamp, event = 'story' and properties.action = 'raise') t_raise,
          minIf(timestamp, event = 'story' and properties.action = 'held') t_held,
          countIf(event = 'story' and properties.action = 'nudge') > 0 nudged,
          maxIf(toInt(properties.frame), event = 'story') f,
          argMaxIf(toString(properties.spot), timestamp, event = 'story') last_beat,
          maxIf(toFloat(properties.s), event = 'level_wait') wait_s,
          countIf(event = 'tier_step') steps, countIf(event in ('error', 'gl_lost', 'crash', 'boot_fail')) errs,
          maxIf(timestamp, event in ('story', 'jank', 'tier_step', 'time') and toString(properties.spot) like 'frame%') t_story_last,
          maxIf(timestamp, event in ('mode', 'jank', 'tier_step', 'time') and toString(properties.spot) not like 'frame%' and toString(properties.spot) != 'title screen' and toString(properties.spot) != '') t_walk
        from events where {W} and {S} and properties.software != true
          and distinct_id in (select distinct_id from events where {W} and {S} and event = 'story' group by distinct_id having min(toInt(properties.v)) >= {V})
        group by distinct_id order by t_begin"""):
        d, tl, tb, tc, tr, th, nudged, f, last, wait, steps, errs, tsl, tw = r
        T = lambda x: dt.datetime.fromisoformat(str(x).replace('Z', '+00:00')) if x and not str(x).startswith('1970') else None
        sec = lambda a, b: round((T(b) - T(a)).total_seconds()) if T(a) and T(b) else None
        o['frame1'].append({'device': d, 'load_to_begin_s': sec(tl, tb), 'begin_to_camera_s': sec(tb, tc), 'camera_to_raise_s': sec(tc, tr),
                            'raise_to_held_s': sec(tr, th), 'nudged': bool(nudged), 'reached_frame': f, 'last_beat': last,
                            'last_beat_to_leave_s': sec(next((x for x in (th, tr, tc, tb) if T(x)), None), tsl), 'level_wait_s': wait, 'quality_steps': steps, 'errors': errs,
                            'walked_after': bool(T(tw) and T(tb) and T(tw) > T(tb))})

    o['loads'] = [{'device': r[0], 'loads': r[1], 'p50_s': r[2], 'p90_s': r[3]} for r in q(f"""
        select {dev} d, count(), round(quantile(0.5)(toFloat(properties.ms)) / 1000, 1), round(quantile(0.9)(toFloat(properties.ms)) / 1000, 1)
        from events where {W} and {S} and event = 'load' and properties.ok = true and properties.view = 'game' and properties.software != true
        group by d order by 2 desc""")]

    # loads given up, on the builds that say where (telemetry version 15, 11 December on): the plate's step as the visitor
    # saw it (step: its line, bar: its %, plate: its stage), how this load was opened (nav), and whether the same visitor's
    # next load, within ten minutes, was a reload of the page (a reload given up and tried again, not a visitor gone)
    V15 = 15
    gone = q(f"""
        select distinct_id, timestamp, {dev} d, coalesce(toString(properties.why), '') w, coalesce(toString(properties.plate), '') pl,
               coalesce(toString(properties.step), '') st, toInt(properties.bar) bar, coalesce(toString(properties.nav), '') nv, toFloat(properties.ms) ms
        from events where {W} and {S} and event = 'load' and properties.ok = false and toInt(properties.v) >= {V15} and properties.software != true
        order by distinct_id, timestamp""")
    after = {}
    for r in q(f"""
        select distinct_id, timestamp, coalesce(toString(properties.nav), '') from events
        where {W} and {S} and event = 'load' and toInt(properties.v) >= {V15} and properties.software != true order by distinct_id, timestamp"""):
        after.setdefault(r[0], []).append((r[1], r[2]))
    when = lambda t: dt.datetime.fromisoformat(str(t).replace('Z', '+00:00'))
    rows = {}
    for did, t, d, w, pl, st, bar, nv, ms in gone:
        nxt = next(((t2, n2) for t2, n2 in after.get(did, []) if when(t2) > when(t)), None)
        then = 'none within 10 min' if not nxt or (when(nxt[0]) - when(t)).total_seconds() > 600 else ('a reload' if nxt[1] == 'reload' else 'another load (' + (nxt[1] or '?') + ')')
        step = ''.join('N' if c.isdigit() else c for c in st)[:60]
        k = (d, w, pl, step, nv, then)
        r = rows.setdefault(k, {'device': d, 'why': w, 'plate': pl, 'step': step, 'nav': nv, 'next': then, 'n': 0, 'visitors': set(), 'bar': [], 'ms': []})
        r['n'] += 1; r['visitors'].add(did)
        if bar is not None:
            r['bar'].append(bar)
        if ms is not None:
            r['ms'].append(ms)
    med = lambda v: sorted(v)[len(v) // 2] if v else None
    o['given_up'] = sorted(({**{k: v for k, v in r.items() if k not in ('visitors', 'bar', 'ms')}, 'visitors': len(r['visitors']), 'bar_p50': med(r['bar']),
                             's_p50': round(med(r['ms']) / 1000, 1) if r['ms'] else None} for r in rows.values()), key=lambda r: -r['n'])

    out = a[a.index('--json') + 1] if '--json' in a else os.path.join(ROOT, 'docs', 'players.json')
    json.dump(o, open(out, 'w'), indent=1, ensure_ascii=False)
    open(os.path.join(ROOT, 'docs', 'PLAYERS.md'), 'w').write(markdown(o))
    print(markdown(o))


def pct(a, b):
    return f'{a} ({100 * a / b:.0f} %)' if b else str(a)


def markdown(o):
    L = ['# The players', '',
         f"Written by `python3 tools/players.py` from the page's telemetry in PostHog (read only), over the {o['days']} days to "
         f"{o['made']}, on the published hosts ({', '.join(o['sites'])}), visitors on a software renderer left out. Do not edit by",
         'hand: run it again. Why it exists: docs/LEARNING.md, "Players as the outer signal". Counts are visitors (a random id',
         'kept in the browser), not people: a cleared browser is a new visitor.', '',
         '## Whose events', '', '| Source | Events | Visitors |', '|---|---:|---:|']
    for s in o['sources']:
        L.append(f"| {s['source']} | {s['events']} | {s['visitors']} |")
    L += ['', '## The funnel, by device', '',
          '| | ' + ' | '.join(f['device'] for f in o['funnel']) + ' |', '|---|' + '---:|' * len(o['funnel'])]
    names = [('visitors', 'opened the page'), ('loaded', 'a view loaded'), ('began', 'began the story'),
             ('f1', 'reached frame 1'), ('f2', 'frame 2'), ('f3', 'frame 3'), ('f4', 'frame 4'), ('f5', 'frame 5'), ('f6', 'frame 6'), ('f7', 'frame 7'),
             ('ended', 'the last card'), ('walked', "walked 3 m inside the story (story 'walked')"), ('left_to_walk', "left the story for the walk (mode story to foot)"), ('walk_title', "on foot from a menu (the title's Walk Shibuya, or back from the pause menu)"),
             ('failed_load', 'a load failed'), ('crashed', 'a page died on screen (crash)'), ('lost', 'lost the WebGL context'), ('erred', 'a script error')]
    for k, n in names:
        L.append(f'| {n} | ' + ' | '.join(pct(f[k], f['visitors']) for f in o['funnel']) + ' |')
    L += ['', '## Where a story stops (began, no last card): the last frame reached', '', '| Device | Frame | Visitors | Their last action |', '|---|---:|---:|---|']
    for s in o['stops']:
        L.append(f"| {s['device']} | {s['frame'] if s['frame'] is not None else '-'} | {s['visitors']} | {s['last_action'] or ''} |")
    L += ['', '## What fails them', '', '| Device | Event | Stage or why | Events | Visitors |', '|---|---|---|---:|---:|']
    for f in o['failures']:
        L.append(f"| {f['device']} | {f['event']} | {f['why'].replace('|', '/')} | {f['n']} | {f['visitors']} |")
    L += ['', '## Frame 1 up close (builds since 30 November, which report its job step by step)', '',
          'Each visitor who began the story, without an id: seconds from the load to the story begun, to the camera offered',
          '(the office\'s call reaching its kerb), to the camera raised, to the frame held (the Stop). "Last beat" is where',
          'the story was when they left it; "after" is how long they stayed in the story after their last step.', '',
          '| Device | Load to begin | To camera offered | To raised | To held | Nudged | Frame reached | Last beat | After | Level wait | Quality steps | Errors | Walked after |',
          '|---|---:|---:|---:|---:|---|---:|---|---:|---:|---:|---:|---|']
    f = lambda v: '' if v is None else (f'{v:g}' if isinstance(v, (int, float)) else str(v))
    for r in o.get('frame1', []):
        L.append(f"| {r['device']} | {f(r['load_to_begin_s'])} | {f(r['begin_to_camera_s'])} | {f(r['camera_to_raise_s'])} | {f(r['raise_to_held_s'])} | {'yes' if r['nudged'] else ''} | {f(r['reached_frame'])} | {f(r['last_beat'])} | {f(r['last_beat_to_leave_s'])} | {f(r['level_wait_s'])} | {f(r['quality_steps'])} | {f(r['errors'])} | {'yes' if r['walked_after'] else ''} |")
    L += ['', '## Loads given up (builds since 11 December, which say where)', '',
          'A load that ended before the view was ready (telemetry version 15): "closed" is the page gone while loading (a tab closed,',
          'a reload, a page left, a hidden tab discarded), not a timeout and not a crash. The step is the plate\'s line as the visitor',
          'saw it, digits as N; "next" is the same visitor\'s next load within ten minutes.', '',
          '| Device | Why | Plate stage | Plate step | Bar (median %) | Seconds (median) | Opened by | Next | Loads | Visitors |',
          '|---|---|---|---|---:|---:|---|---|---:|---:|']
    for r in o.get('given_up', []):
        L.append(f"| {r['device']} | {r['why']} | {r['plate'].replace('|', '/')} | {r['step'].replace('|', '/')} | {f(r['bar_p50'])} | {f(r['s_p50'])} | {r['nav']} | {r['next']} | {r['n']} | {r['visitors']} |")
    if not o.get('given_up'):
        L.append('| (none yet on version 15) | | | | | | | | | |')
    L += ['', '## Loads of the game (the time to the loader gone)', '', '| Device | Loads | Median | 90th percentile |', '|---|---:|---:|---:|']
    for l in o['loads']:
        L.append(f"| {l['device']} | {l['loads']} | {l['p50_s']} s | {l['p90_s']} s |")
    return '\n'.join(L) + '\n'


if __name__ == '__main__':
    main(sys.argv[1:])
