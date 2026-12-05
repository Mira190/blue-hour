#!/usr/bin/env python3
"""The city's voice, held in seconds (web/game/voice.js, feed.js; docs/CITYVOICE.md). Fails if:

  - a screen voice.js gives the channel to (MAIN, TICK) is not the crossing's screen it was written for: its place in
    the landmarks' "screens" material and its aspect (the programme in cities/shibuya/city.py was reordered or resized,
    and the channel would land on another face);
  - a news kind voice.js says has no line in the player's language for each of its Japanese lines
    (dyn.voice.news.<kind>.<n> in web/i18n/en.json), or a comment of feed.js no dyn.voice.c.<key>;
  - a view of the walk (game.walk.views) has no name on the feed (dyn.voice.subj.<id>);
  - either script asks a network for anything (fetch, XMLHttpRequest, WebSocket, sendBeacon, an http URL), or keeps its
    state anywhere but this browser's localStorage under its own key.

    python3 tools/cityvoice_check.py
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bad = []


def read(p):
    return open(os.path.join(ROOT, p), encoding="utf8").read()


voice, feed = read("web/game/voice.js"), read("web/game/feed.js")
en = json.load(open(os.path.join(ROOT, "web/i18n/en.json"), encoding="utf8"))
lm = json.load(open(os.path.join(ROOT, "web/data/shibuya/landmarks.json"), encoding="utf8"))
S = next((m["screens"] for m in lm["materials"].values() if m.get("pattern") == "led_screen" and len(m.get("screens", [])) > 10), None)
if not S:
    bad.append("no crossing's screens in landmarks.json")
else:
    for name in ("MAIN", "TICK"):
        m = re.search(name + r" = (\[\[.*?\]\]);", voice)
        if not m:
            bad.append(f"voice.js has no {name}")
            continue
        for i, a in json.loads(m.group(1)):
            if i >= len(S) or abs(S[i][0] - a) > 0.01:
                bad.append(f"voice.js {name}: screen {i} is not the face of aspect {a} it was written for ({S[i][0] if i < len(S) else 'none'})")
# the news: each Japanese line with its line in the player's language
news = re.search(r"const NEWS = \{(.*?)\n  \};", voice, re.S)
n_news = 0
for kind, body in re.findall(r"(\w+): \[(.*?)\]", news.group(1) if news else ""):
    for n in range(1, len(re.findall(r"'[^']+'", body)) + 1):
        n_news += 1
        if f"dyn.voice.news.{kind}.{n}" not in en:
            bad.append(f"news {kind} {n} has no dyn.voice.news.{kind}.{n}")
keys = re.findall(r"\bk: '([\w.]+)'", feed)
for k in keys:
    if f"dyn.voice.c.{k}" not in en:
        bad.append(f"feed.js comment {k} has no dyn.voice.c.{k}")
city = json.load(open(os.path.join(ROOT, "cities/shibuya/city.json"), encoding="utf8"))
views = [v["id"] for v in city["game"]["walk"].get("views", [])] + ["street"]
for v in views:
    if f"dyn.voice.subj.{v}" not in en:
        bad.append(f"the view {v} has no name on the feed (dyn.voice.subj.{v})")
for name, src in (("voice.js", voice), ("feed.js", feed)):
    code = re.sub(r"//[^\n]*", "", src)
    for pat in (r"\bfetch\s*\(", r"XMLHttpRequest", r"WebSocket", r"sendBeacon", r"https?://"):
        if re.search(pat, code):
            bad.append(f"{name} reaches for a network ({pat})")
    for k in re.findall(r"localStorage\.\w+\(\s*([^,)]+)", code):
        if k.strip() not in ("KEY",):
            bad.append(f"{name} keeps something in localStorage under {k.strip()}")
for b in bad:
    print(f"FAIL cityvoice  {b}")
if bad:
    sys.exit(1)
print(f"ok   cityvoice  the channel on the screens it was written for; {n_news} news lines and {len(keys)} comments in the player's language; "
      f"{len(views)} views named on the feed; nothing to a network")
