#!/usr/bin/env python3
"""Players as the outer signal: the story's and the walk's funnel from the page's own telemetry (PostHog, read only).

The checks say whether the page does what we meant; the players say whether that was the right thing. This asks the
PostHog project the page reports to (web/telemetry.js, docs/OBSERVABILITY.md) with HogQL, over the last DAYS days
(30), on the published hosts only, desktop and phone apart:

  - the funnel per visitor: opened the page, loaded, began the story, reached each frame, the last card, and the two
    ways into the walk (the title's: a start from the menu on foot; the last card's Walk Shibuya: story "walked");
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
          countIf(walked) walked, countIf(walk_title) walk_title, countIf(failed_load) failed_load, countIf(crashed) crashed,
          countIf(lost) lost, countIf(erred) erred
        from (select distinct_id, topK(1)({dev})[1] d,
                countIf(event = 'load' and properties.ok = true) > 0 loaded,
                countIf(event = 'story' and properties.action in ('begin', 'resume')) > 0 began,
                maxIf(toInt(properties.frame), event = 'story') f,
                countIf(event = 'story' and properties.action = 'end') > 0 ended,
                countIf(event = 'story' and properties.action = 'walked') > 0 walked,
                countIf(event = 'mode' and properties.from = 'menu' and properties.to = 'foot') > 0 walk_title,
                countIf(event = 'load' and properties.ok = false) > 0 failed_load,
                countIf(event = 'crash') > 0 crashed, countIf(event = 'gl_lost') > 0 lost,
                countIf(event in ('error', 'boot_fail')) > 0 erred
              from events where {W} and {S} and properties.software != true group by distinct_id)
        group by d order by visitors desc""")
    keys = ['device', 'visitors', 'loaded', 'began', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'ended', 'walked', 'walk_title',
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

    o['loads'] = [{'device': r[0], 'loads': r[1], 'p50_s': r[2], 'p90_s': r[3]} for r in q(f"""
        select {dev} d, count(), round(quantile(0.5)(toFloat(properties.ms)) / 1000, 1), round(quantile(0.9)(toFloat(properties.ms)) / 1000, 1)
        from events where {W} and {S} and event = 'load' and properties.ok = true and properties.view = 'game' and properties.software != true
        group by d order by 2 desc""")]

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
             ('ended', 'the last card'), ('walked', "left the story for the walk (story 'walked': the last card's Walk Shibuya, or earlier)"), ('walk_title', "on foot from a menu (the title's Walk Shibuya, or back from the pause menu)"),
             ('failed_load', 'a load failed'), ('crashed', 'a page died on screen (crash)'), ('lost', 'lost the WebGL context'), ('erred', 'a script error')]
    for k, n in names:
        L.append(f'| {n} | ' + ' | '.join(pct(f[k], f['visitors']) for f in o['funnel']) + ' |')
    L += ['', '## Where a story stops (began, no last card): the last frame reached', '', '| Device | Frame | Visitors | Their last action |', '|---|---:|---:|---|']
    for s in o['stops']:
        L.append(f"| {s['device']} | {s['frame'] if s['frame'] is not None else '-'} | {s['visitors']} | {s['last_action'] or ''} |")
    L += ['', '## What fails them', '', '| Device | Event | Stage or why | Events | Visitors |', '|---|---|---|---:|---:|']
    for f in o['failures']:
        L.append(f"| {f['device']} | {f['event']} | {f['why'].replace('|', '/')} | {f['n']} | {f['visitors']} |")
    L += ['', '## Loads of the game (the time to the loader gone)', '', '| Device | Loads | Median | 90th percentile |', '|---|---:|---:|---:|']
    for l in o['loads']:
        L.append(f"| {l['device']} | {l['loads']} | {l['p50_s']} s | {l['p90_s']} s |")
    return '\n'.join(L) + '\n'


if __name__ == '__main__':
    main(sys.argv[1:])
