"""The railway lines as built (cities/<id>/rail_lines.json, docs/RAIL.md), for the steps that place what stands on
them: the Ginza line's station deck over Meiji-dori is as high as its rail makes it, read here by pipeline/stations.py
(the deck's underside in the city's record), cities/shibuya/hero_ginza.py (the station's level) and scramble.py (the
viaduct west of it), so that the deck and the track agree."""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def lines(city="shibuya"):
    path = os.path.join(ROOT, "cities", city, "rail_lines.json")
    return json.load(open(path, encoding="utf8"))["lines"] if os.path.exists(path) else {}


def ginza():
    """The Ginza line's profile (rail_lines.json lines.ginza.profile), or None."""
    return lines().get("ginza", {}).get("profile")


def ginza_underside():
    """The Ginza station deck's underside over the street (m): its rail less the deck's depth to it."""
    g = ginza()
    return round(g["station_rail_z"] - g["deck_to_rail_m"] - g["street_z"], 2) if g else None
