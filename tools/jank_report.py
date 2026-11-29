#!/usr/bin/env python3
"""The players' long frames from PostHog: each "jank" event of Blue Hour's pages (the worst long frame of a piece of time,
docs/OBSERVABILITY.md), worst first, with what the frame asked of WebGL from telemetry version 13 (the first players' stalls of
29 November 2026: frames of 1 to 5.5 s on real GPUs, nearly all script in game.js frame).

  POSTHOG_PERSONAL_API_KEY=phx_... python3 tools/jank_report.py [--since 2026-11-30] [--min-v 13] [--limit 60]

Prints a line a long frame (when, its ms and script, the GPU, tier, spot and the WebGL ledger: sync_ms/sync_n/sync_top, links,
first_use, new_progs, tex_mb/tex_ms/tex_top, buf_mb/buf_ms, gc_mb), then by GPU and by spot: how many frames over 100 ms
and over 1 s, and the worst. The question each line answers: was the frame's time the GPU process waited on (sync_ms near
script_ms), programs new to the screen (new_progs), pictures or buffers sent, a collection, or the page's own script.
"""
import argparse, json, os, sys, urllib.request

PROJECT = 337415
HOST = 'https://eu.posthog.com'
FIELDS = ['ms', 'script', 'script_ms', 'block_ms', 'gpu', 'tier', 'spot', 'mode', 'v', 'at_s', 'gl_ms', 'sync_ms', 'sync_n', 'sync_top',
          'links', 'first_use', 'new_progs', 'tex_mb', 'tex_ms', 'tex_top', 'buf_mb', 'buf_ms', 'mips', 'gc_mb', 'device']


def query(hogql):
    key = os.environ.get('POSTHOG_PERSONAL_API_KEY', 'phx_from_the_proxy')  # (a session's proxy puts in its own)
    req = urllib.request.Request(f'{HOST}/api/projects/{PROJECT}/query/', data=json.dumps({'query': {'kind': 'HogQLQuery', 'query': hogql}}).encode(),
                                 headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/json', 'User-Agent': 'blue-hour-tools (+https://github.com/Mira190/blue-hour)'})
    with urllib.request.urlopen(req, timeout=60) as r:
        d = json.load(r)
    if 'results' not in d:
        sys.exit(f'PostHog: {d}')
    return d['columns'], d['results']


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--since', default='2026-11-30', help='the first day (UTC)')
    ap.add_argument('--min-v', type=int, default=13, help="the oldest telemetry version (13: the WebGL ledger; 11 and 12 came from other work without it)")
    ap.add_argument('--limit', type=int, default=60)
    a = ap.parse_args()
    cols = ', '.join(f'properties.{f}' for f in FIELDS)
    _, rows = query(f"select timestamp, {cols} from events where event = 'jank' and timestamp >= '{a.since}' and properties.v >= {a.min_v} "
                    f"and (properties.$host like 'blue-hour%' or properties.$pathname like '/blue-hour%') order by properties.ms desc limit 2000")
    recs = [dict(zip(['t'] + FIELDS, r)) for r in rows]
    print(f'{len(recs)} long frames since {a.since} (telemetry {a.min_v}+)')
    for r in recs[:a.limit]:
        led = ' '.join(f'{k}={r[k]}' for k in ['sync_ms', 'sync_n', 'sync_top', 'links', 'first_use', 'new_progs', 'tex_mb', 'tex_ms', 'tex_top', 'buf_mb', 'buf_ms', 'gc_mb'] if r.get(k) not in (None, 0, ''))
        print(f"{str(r['t'])[:19]} {r['ms']:>6} ms script {r['script_ms']} {r['script']} | {r['gpu']} {r['tier']} {r['device']} | {r['spot']} at {r['at_s']} s | {led}")
    for key in ('gpu', 'spot'):
        by = {}
        for r in recs:
            by.setdefault(r.get(key) or '?', []).append(r['ms'] or 0)
        print(f'\nby {key}: frames over 100 ms, over 1 s, the worst')
        for k, v in sorted(by.items(), key=lambda kv: -max(kv[1])):
            print(f'  {k}: {sum(1 for x in v if x > 100)}, {sum(1 for x in v if x > 1000)}, {max(v)} ms')


if __name__ == '__main__':
    main()
