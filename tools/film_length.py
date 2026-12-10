#!/usr/bin/env python3
"""The first minute's films are long enough to take in (issue 229): every opening a first-time player meets, the story's
episodes' cold opens (game.story.episodes[].overture) and the walk's (game.walk.overture), read from
cities/shibuya/city.json as overture.js plays them, shot by shot, in seconds.

The rule, from the owner's report of 25 November 2026 (the walk's aerial was over too fast to take in):
  - a film runs at least FILM_MIN s in all;
  - a cut, wherever it stands, holds at least CUT_MIN s, enough to read one thing;
  - a shot from the air (an orbit or a flight) holds at least AIR_MIN s, enough to read the place;
  - the shots from the air come to at least AIR_TOTAL s together.
That a film is timed by the clock and not by frames is played in the page (tools/walk_play.js: overture.js is the one
player of both films).

    python3 tools/film_length.py          # FAIL <film>: ..., or one ok line
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILM_MIN, CUT_MIN, AIR_MIN, AIR_TOTAL = 25.0, 4.0, 6.0, 18.0
AIR = ("orbit", "fly")


def films(game):
    for ep in (game.get("story") or {}).get("episodes", []):
        o = ep.get("overture") or {}
        if o.get("shots"):
            yield f"episode {ep.get('id', '?')}'s opening", o["shots"]
        if (o.get("night") or {}).get("shots"):
            yield f"episode {ep.get('id', '?')}'s opening after dark", o["night"]["shots"]
    w = (game.get("walk") or {}).get("overture") or {}
    if w.get("shots"):
        yield "the walk's opening", w["shots"]
    if (w.get("night") or {}).get("shots"):
        yield "the walk's opening after dark", w["night"]["shots"]


def main():
    game = json.load(open(os.path.join(ROOT, "cities", "shibuya", "city.json"), encoding="utf8"))["game"]
    bad, n = [], 0
    for name, shots in films(game):
        n += 1
        total = sum(float(s.get("dur", 0)) for s in shots)
        air = [s for s in shots if s.get("type") in AIR]
        air_s = sum(float(s["dur"]) for s in air)
        if total < FILM_MIN:
            bad.append(f"{name} runs {total:.1f} s, under {FILM_MIN:.0f}")
        for s in shots:
            d = float(s.get("dur", 0))
            if s.get("type") in AIR and d < AIR_MIN:
                bad.append(f"{name}: the shot from the air '{s.get('id')}' holds {d:.1f} s, under {AIR_MIN:.0f}")
            elif d < CUT_MIN:
                bad.append(f"{name}: the cut '{s.get('id')}' holds {d:.1f} s, under {CUT_MIN:.0f}")
        if air and air_s < AIR_TOTAL:
            bad.append(f"{name}: {air_s:.1f} s from the air in all, under {AIR_TOTAL:.0f}")
        cuts = ", ".join("%s %g" % (s.get("id"), float(s.get("dur", 0))) for s in shots)
        print(f"     {name}: {total:.1f} s, {air_s:.1f} s of it from the air ({cuts})")
    for b in bad:
        print(f"FAIL {b}")
    if not n:
        print("FAIL no opening film found in city.json")
        sys.exit(1)
    if bad:
        sys.exit(1)
    print(f"ok   {n} opening films long enough to take in: every cut {CUT_MIN:g} s or more, from the air {AIR_MIN:g} s a shot and {AIR_TOTAL:g} s in all")


if __name__ == "__main__":
    main()
