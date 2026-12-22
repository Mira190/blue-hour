#!/usr/bin/env python3
"""Which strings of a map's `game` (cities/<map>/city.json, packed to web/data/<map>/game.json) are the player's words
(docs/I18N.md). English stays in city.json; each language is an overlay of "path": "words", paths relative to `game` with
dots and list indexes (story.episodes.0.frames.1.job.goal), cities/<map>/i18n/<lang>.json, copied to web/data/<map>/i18n/
by `python3 pipeline/i18n_text.py --sync` (the page reads that copy: web/i18n.js `overlay`).

A leaf string is the player's words unless it is an identifier or a note for the builders. The rule is explicit so that
a new kind of text cannot slip in unseen: a key listed in SKIP never is, a key in WORDS always is, and a string under a key
in neither list that reads as words (a space, a capital, a CJK character) is an error until the key is placed in one list.

    python3 pipeline/i18n_text.py --check    keys all placed; the overlays' paths all exist (also in tools/i18n_check.py)
    python3 pipeline/i18n_text.py --dump     path -> English, every string a translator is asked for (stdout, JSON)
    python3 pipeline/i18n_text.py --sync     overlays copied to web/data/<map>/i18n/
"""
import json, os, re, sys, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# the parts of `game` that carry the player's words
TOPS = ("title", "local_name", "water_name", "greeting", "blurb", "smalltalk", "lines", "regulars", "visitors", "overture",
        "story", "walk", "tonight", "npcs", "quests", "travel", "helipads", "areas")
# whole keys that are never words: ids, references, builders' notes, what the code reads
SKIP = set("""id ref note perches_note views_note events_note character clip skin hair drink by if not is key type ease from to at
look lookFrom lookTo guide guideEase npc cast model kind light weather palette style score voice air finale_shot hush_shot
title_shot highlight cues focus answer proof crosses turn rain_on lost lost_q_id wear sex until seed of place where_id band
romaji kana left right_area crowd_at signal guides shots_at order_id giver stamp_id type_ steps_type surface spot flock
call_id enter exit tag tags sit walk unseen_id alt_id date_id issuer_id sub_id from_id then_from key_id verb_id next_id
nowhere shot meet talk_id corner_id incident_by lines_npc back_id follows after_id time hour sky at_id""".split())
# whole keys that are always words (so a one-word value, a lower-case one, is still asked for)
WORDS = set("""line lines say then after goal goal2 hints hint aim raise held seek ready shoot stand file find no right wrong
wrong2 wrong_print wrong_print_by wrong_by told q lost_q again help show options text name role title eyebrow native sub
wears facts age who why idle say_ ask bark wait back thanks follow verb call last missed up shown corner lead alone warm
caption reading jp head to_ word small alt cap detective akira tatsuo sumiko kanbara kudo tanaka accused strikes go
board push got on_open blurb place_name now where talk yes next fail press free found ticket dry say2 hold
local_name water_name greeting smalltalk unseen do do_touch riding early says aoi stamp""".split())
# a value that is plainly an identifier, a reference, a time, a colour or a number
# the notes for the builders that read as sentences: a camera shot's, the title's and the job's own, a place's on the old map
BUILDER_NOTE = re.compile(r"\.shots\.|\.who\.note$|\.job\.note$|^areas\.\d+\.note$|^walk\.air\.note$")  # (walk.air.note: pipeline/air_courses.py says what wrote it)
IDENT = re.compile(r"^(@[\w:\-.]+|label:[\w\-]+|#[0-9a-fA-F]{3,8}|[a-z0-9_\-:.]+|[0-9:.\-/ ]+)$")
CJK = re.compile(r"[\u3000-\u9fff\uff00-\uffef]")


def reads_as_words(v):
    # a string with no Latin letter at all is the place's own script (渋谷, ブルーアワー, a greeting in Japanese, the 1964 ticket):
    # it stays as it is in every language, and a translator is not asked for it. One with Latin letters and an identifier's
    # look (lower case, no space) is an id.
    if IDENT.match(v) or not re.search(r"[A-Za-z]", v):
        return False
    return bool(re.search(r"\s", v) or v[:1].isupper() or re.search(r"[.!?…,;]", v))


def walk(v, path=(), keys=()):
    """(path, key-chain of the string-named keys on the way, string) of every leaf string"""
    if isinstance(v, dict):
        for k, x in v.items():
            yield from walk(x, path + (k,), keys + (k,))
    elif isinstance(v, list):
        # a list of things with ids is addressed by id (the phone's district has some of a list, so an index would shift);
        # any other list by index
        ids = [x.get("id") if isinstance(x, dict) else None for x in v]
        by_id = all(isinstance(i, str) and i and not i.isdigit() and "." not in i for i in ids) and len(set(ids)) == len(ids)
        for i, x in enumerate(v):
            yield from walk(x, path + (ids[i] if by_id else i,), keys)
    elif isinstance(v, str):
        yield path, keys, v


def classify(game):
    """(words, unplaced): words is {path: english}; unplaced is [(path, last key, text)] for strings of an unplaced key that read as words"""
    words, unplaced = {}, []
    for top in TOPS:
        if top not in game:
            continue
        for path, keys, v in walk(game[top], (top,), (top,)):
            dotted = ".".join(str(p) for p in path)
            last = keys[-1]
            if any("." in str(p) for p in path):
                raise SystemExit(f"FAIL a key with a dot in its path: {dotted}")
            if keys[-2:] in (("order", "to"), ("wall", "at"), ("plan", "note")) or keys[-3:] == ("episodes", "frames", "note") or dotted == "tonight.place" or last == "lost":  # (words under keys that mean something else elsewhere: where a camera shot goes, where a person stands)
                words[dotted] = v
                continue
            if last in SKIP and last not in WORDS:
                continue
            if last.endswith("_note") or last == "note":
                continue
            if any(k in SKIP for k in keys[:-1] if k in ("score", "shots_at")):
                continue
            if "score" in keys or "look" in keys[1:] and last in ("character", "clip", "skin", "hair"):
                continue
            if last in WORDS or any(k in WORDS for k in keys[:-1]):
                if reads_as_words(v):
                    words[dotted] = v
                continue
            if reads_as_words(v):
                unplaced.append((dotted, last, v))
    return words, unplaced


def game_of(city):
    with open(os.path.join(ROOT, "cities", city, "city.json"), encoding="utf8") as f:
        return json.load(f).get("game", {})


def player_strings(game):
    return classify(game)[0].items()


def cities():
    return [c for c in sorted(os.listdir(os.path.join(ROOT, "cities"))) if os.path.exists(os.path.join(ROOT, "cities", c, "city.json"))]


def main():
    arg = sys.argv[1] if len(sys.argv) > 1 else "--check"
    bad = 0
    for city in cities():
        g = game_of(city)
        if not g.get("story"):
            continue
        words, unplaced = classify(g)
        if arg == "--dump":
            json.dump(words, sys.stdout, ensure_ascii=False, indent=1)
            continue
        if arg == "--sync":
            src, dst = os.path.join(ROOT, "cities", city, "i18n"), os.path.join(ROOT, "web", "data", city, "i18n")
            if os.path.isdir(src):
                os.makedirs(dst, exist_ok=True)
                for f in sorted(os.listdir(src)):
                    if f.endswith(".json"):
                        shutil.copyfile(os.path.join(src, f), os.path.join(dst, f))
                print(f"{city}: overlays copied to {os.path.relpath(dst, ROOT)}")
            continue
        for p, k, v in unplaced:
            bad += 1
            print(f"FAIL {city}: {p} ({v[:50]!r}) is under the key {k!r}, which pipeline/i18n_text.py places in neither WORDS nor SKIP")
        # a string skipped as not words that reads as a sentence: placed by its key as a note for the builders, or an error
        # (the job sheet's pencilled note and the roll's frame notes were skipped as notes and shown to the player in English)
        for top in TOPS:
            for path, keys, v in walk(g.get(top, {}), (top,), (top,)):
                d = ".".join(str(x) for x in path)
                if d in words or len(v.split()) < 4 or len(v) > 260 or not reads_as_words(v) or keys[-1] in ("character", "clip", "look"):
                    continue
                if BUILDER_NOTE.search(d):
                    continue
                bad += 1
                print(f"FAIL {city}: {d} ({v[:50]!r}) reads as a sentence and is not placed as words: if it is shown to the player, place its key in WORDS (or a path rule in classify); if it is a note for the builders, BUILDER_NOTE")
        print(f"{city}: {len(words)} player strings, {sum(len(v) for v in words.values())} characters")
    if bad:
        sys.exit(1)


if __name__ == "__main__":
    main()
