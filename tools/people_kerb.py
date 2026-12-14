#!/usr/bin/env python3
"""No placed person stands or walks in a carriageway (issue 325; static `people_kerb`).

The street's own people (game.json `regulars`: every row's place and every leg between two rows, sampled every half
metre), the people a place keeps (`visitors`: each group's people) and the NPCs (`npcs`: where each stands) are put by
hand in the data. A place laid before issue 196 widened the roads to PLATEAU's surveyed carriageway can now lie in it:
the tissue handler, the shop's worker and the second patrol at the Scramble's north-west corner stood and walked
1 to 2.5 m into Bunkamura-dori, and regulars_play failed 36 of its 106 cases. The traffic reads the drawn carriageway
(the hero level's kerbs, roughly a road piece's surveyed width, `cw`, or its class's: web/streets.js widthOf), and a
person in it is someone a car must stand for.

A place is in a carriageway when it is within half a road piece's width of that piece's line, on the same level
(within 3 m of the road's height). Exits 1 naming each place and leg in one.

  python3 tools/people_kerb.py [city=shibuya]      (MARGIN=0.3: metres kept from the kerb's line besides)
"""
import json
import math
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROADW = {'motorway': 14, 'trunk': 12, 'primary': 12, 'secondary': 10, 'tertiary': 9, 'residential': 7,
         'unclassified': 6, 'living_street': 5}  # web/streets.js ROADW
MARGIN = float(os.environ.get('MARGIN', '0.3'))
CELL = 20.0


def load(city):
    with open(os.path.join(ROOT, 'web', 'data', city, 'game.json')) as f:
        return json.load(f)


def segments(G):
    """The road pieces' segments in metres, with half their width and their heights, in a grid of CELL m."""
    grid = {}
    for r in G.get('paths', {}).get('road', []):
        p = r.get('p') or []
        if len(p) < 6:
            continue
        half = (r.get('cw') or ROADW.get(r.get('c'), 7)) / 2
        pts = [(p[i] / 10, p[i + 1] / 10, p[i + 2] / 10) for i in range(0, len(p) - 2, 3)]
        for a, b in zip(pts, pts[1:]):
            s = (a, b, half)
            x0, x1 = sorted((a[0], b[0]))
            y0, y1 = sorted((a[1], b[1]))
            for cx in range(int(math.floor((x0 - half) / CELL)), int(math.floor((x1 + half) / CELL)) + 1):
                for cy in range(int(math.floor((y0 - half) / CELL)), int(math.floor((y1 + half) / CELL)) + 1):
                    grid.setdefault((cx, cy), []).append(s)
    return grid


def inside(grid, x, y, z=None):
    """How far (x, y) is inside a carriageway (m, > 0 inside), and that road's half width; or None."""
    best = None
    for (a, b, half) in grid.get((int(math.floor(x / CELL)), int(math.floor(y / CELL))), []):
        ux, uy = b[0] - a[0], b[1] - a[1]
        uu = ux * ux + uy * uy or 1e-9
        t = max(0.0, min(1.0, ((x - a[0]) * ux + (y - a[1]) * uy) / uu))
        if z is not None and abs((a[2] + (b[2] - a[2]) * t) - z) > 3:
            continue  # (a deck over the street, or a street under it)
        d = math.hypot(a[0] + ux * t - x, a[1] + uy * t - y)
        e = half + MARGIN - d
        if e > 0 and (best is None or e > best[0]):
            best = (e, half)
    return best


def main():
    city = sys.argv[1] if len(sys.argv) > 1 else 'shibuya'
    G = load(city)
    grid = segments(G)
    bad = []
    n = 0
    # the street's own people: each row's place, and each leg walked to it from the row before (straight, every 0.5 m)
    # (a leg is walked between two rows of one sky, the rows for any sky among them, as regulars.js walks them; not from a
    # row that sends them indoors: the dry evening's last place and the wet one's first are no leg)
    for person in (G.get('regulars') or {}).get('people', []):
        rows = person.get('rows', [])
        for k, row in enumerate(rows):
            at = row.get('at')
            if not at:
                continue
            n += 1
            hit = inside(grid, at[0], at[1])
            if hit:
                bad.append(f"regulars {person['id']}: row {k} ({at[0]},{at[1]}) is {hit[0]:.1f} m into a carriageway {2 * hit[1]:.1f} m wide")
        legs = set()
        for sky in ('dry', 'rain'):
            mine = [r for r in rows if r.get('at') and r.get('if') in (None, sky)]
            for r0, r1 in zip(mine, mine[1:]):
                if not r0.get('off') and r0['at'] != r1['at']:
                    legs.add((tuple(r0['at'][:2]), tuple(r1['at'][:2])))
        for a, at in sorted(legs):
            if True:  # (each leg once, whichever sky walks it)
                L = math.hypot(at[0] - a[0], at[1] - a[1])
                m = max(1, int(math.ceil(L / 0.5)))
                for i in range(1, m):
                    x, y = a[0] + (at[0] - a[0]) * i / m, a[1] + (at[1] - a[1]) * i / m
                    n += 1
                    hit = inside(grid, x, y)
                    if hit:
                        bad.append(f"regulars {person['id']}: the leg ({a[0]},{a[1]}) to ({at[0]},{at[1]}), {i * L / m:.1f} m along, is {hit[0]:.1f} m into a carriageway")
                        break
    # the people a place keeps (with their height: a roof's people are not in the street under it)
    for grp in (G.get('visitors') or {}).get('groups', []):
        for q in grp.get('people', []):
            at = q.get('at')
            if not at:
                continue
            n += 1
            hit = inside(grid, at[0], at[1], at[2] if len(at) > 2 else None)
            if hit:
                bad.append(f"visitors {grp['id']}: one at ({at[0]},{at[1]}) is {hit[0]:.1f} m into a carriageway")
    for npc in G.get('npcs', []):
        at = npc.get('at')
        if not at:
            continue
        n += 1
        hit = inside(grid, at[0], at[1], at[2] if len(at) > 2 else None)
        if hit:
            bad.append(f"npcs {npc['id']}: ({at[0]},{at[1]}) is {hit[0]:.1f} m into a carriageway")
    # and each of the street's own people in a body the crowd walks on every tier: regulars.js lends one of the crowd's
    # walkers, and the crowd walks the first four of each sex of game.crowd.cast on a phone (game.js realCast, LOW_CAST),
    # never a body the story or the map's people wear (a second Aoi at her kerb is a lie). The busker, the shop's worker
    # and the one who comes to Hachiko were cast in Aoi's and two other NPCs' bodies, and were never lent at all.
    cast = (G.get('crowd') or {}).get('cast') or {}
    named = set()
    def walk(o):
        if isinstance(o, list):
            for v in o:
                walk(v)
        elif isinstance(o, dict):
            for k, v in o.items():
                if k == 'character' and isinstance(v, str):
                    named.add(v)
                else:
                    walk(v)
    walk(G.get('story'))
    named |= {q['look']['character'] for q in G.get('npcs', []) if (q.get('look') or {}).get('character')}
    phone = {c for k in ('f', 'm') for c in [c for c in cast.get(k, []) if c not in named][:4]}
    for person in (G.get('regulars') or {}).get('people', []):
        body = (person.get('wear') or {}).get('cast')
        n += 1
        if body and cast and body not in phone:
            bad.append(f"regulars {person['id']}: cast as {body}, {'a body the story or an NPC wears' if body in named else 'not among the bodies the crowd walks on a phone'} (the crowd's first four of each sex: {', '.join(sorted(phone))})")
    seen = {}
    for person in (G.get('regulars') or {}).get('people', []):
        w = person.get('wear') or {}
        k = (w.get('cast'), w.get('dress'))
        if k in seen:
            bad.append(f"regulars {person['id']}: in {seen[k]}'s body and clothes ({k[0]}, dress {k[1]})")
        seen[k] = person['id']
    for b in bad:
        print('FAIL ' + b)
    if bad:
        print(f'FAIL people_kerb: {len(bad)} placed people or legs in a carriageway, or regulars in a body the crowd does not walk, of {n} looked at')
        sys.exit(1)
    print(f'ok   people_kerb {n} places and bodies of the street\'s people, the visitors and the NPCs: none in a carriageway, every regular in a body the crowd walks on a phone')


if __name__ == '__main__':
    main()
