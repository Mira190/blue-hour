"""Download the Microsoft Rocketbox avatars and clips that blender/build_people.py builds the
main characters and the NPCs from, into data/raw/rocketbox (git-ignored): a sparse checkout of
the repository with only each avatar's FBX and its colour and normal maps, the clips the
characters use, and the licence (MIT, (c) 2020 Microsoft).

    python pipeline/fetch_rocketbox.py

The NPCs are the characters named R_<avatar>[_<head>][_<tag>...] in the cities' game.npcs, their crowds
and their stories' people (cities/*/city.json): the Rocketbox avatar, optionally wearing another avatar's head (named by
its Rocketbox model code, such as f003 or m024) and retouched by tags (build_people.py: HAIR,
CLOTH, TOP, PATTERN, SUIT, "bare", "plain"). The reef and alpine sites name theirs in web/reef
(looks.js for the roles and the visitor you play, game/<site>.js for a site's own people).
npc_cast() reads them all; build_people.py builds the same list.
"""
import ast
import glob
import json
import os
import re
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DST = os.path.join(ROOT, "data", "raw", "rocketbox")
REPO = "https://github.com/microsoft/Microsoft-Rocketbox"
# R_<avatar folder name>[_<head's model code>][_<tag>]...: Female_Adult_09_f011_grey
NPC_ID = re.compile(r"^R_([A-Za-z]+(?:_[A-Za-z]+)*_\d\d)(?:_([fm]\d{3}))?((?:_[a-z]+)*)$")


def literals(*names):
    """The named top-level literals of blender/build_people.py, read without running it."""
    tree = ast.parse(open(os.path.join(ROOT, "blender", "build_people.py"), encoding="utf8").read())
    out = {}
    for node in tree.body:
        if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name) and node.targets[0].id in names:
            out[node.targets[0].id] = ast.literal_eval(node.value)
    return [out[n] for n in names]


def git(*args):
    return subprocess.run(["git", "-C", DST, *args], check=True, capture_output=True, text=True).stdout


def avatar_folders(listing):
    """Every avatar's folder under Assets/Avatars by its name, and by the model code its head
    texture carries (f003_head_color.tga: f003), from the paths of the repository's files."""
    by_name, by_code = {}, {}
    for p in listing:
        m = re.match(r"Assets/Avatars/(\w+/(\w+))/Textures/([a-z]+\d{3})a?_head_color", p)
        if m:
            by_name[m.group(2)] = m.group(1)
            by_code.setdefault(m.group(3), m.group(1))
    return by_name, by_code


def npc_cast(listing):
    """{id: {avatar, head, tags, sex, clips, cities}} for every R_ character a city's NPCs name,
    with the avatar and the head as folders under Assets/Avatars; listing is the repository's
    file paths (git ls-tree, or the files on disk)."""
    by_name, by_code = avatar_folders(listing)
    cast = {}
    for path in sorted(glob.glob(os.path.join(ROOT, "cities", "*", "city.json"))):
        city = os.path.basename(os.path.dirname(path))
        for n in (json.load(open(path, encoding="utf8")).get("game") or {}).get("npcs", []):
            look = n.get("look") or {}
            cid = look.get("character", "")
            if not cid.startswith("R_"):
                continue
            m = NPC_ID.match(cid)
            if not m or m.group(1) not in by_name or (m.group(2) and m.group(2) not in by_code):
                raise SystemExit(f"{city}: npc {n['id']}: no Rocketbox avatar for {cid}")
            spec = cast.setdefault(cid, {"avatar": by_name[m.group(1)], "head": by_code[m.group(2)] if m.group(2) else None,
                                         "tags": [t for t in m.group(3).split("_") if t],
                                         "sex": "f" if "Female" in m.group(1) else "m", "clips": set(), "cities": set()})
            spec["cities"].add(city)
            if look.get("clip"):
                spec["clips"].add(look["clip"])
        # ... and its crowd's (game.crowd.cast: the walkers drawn as people; a head or a hair colour of their own on a body
        # another of the cast wears is one more character here, issue 505)
        crowd = ((json.load(open(path, encoding="utf8")).get("game") or {}).get("crowd") or {}).get("cast") or {}
        # ... and its story's people (game.story: the living cast and the afterimages; a build of every NPC removed the files
        # of characters no city named, and the story's own were among them)
        story = json.dumps((json.load(open(path, encoding="utf8")).get("game") or {}).get("story") or {})
        for cid in sorted(set(re.findall(r'"character": "(R_[A-Za-z0-9_]+)"', story))):
            m = NPC_ID.match(cid)
            if not m or m.group(1) not in by_name or (m.group(2) and m.group(2) not in by_code):
                raise SystemExit(f"{city}: story: no Rocketbox avatar for {cid}")
            spec = cast.setdefault(cid, {"avatar": by_name[m.group(1)], "head": by_code[m.group(2)] if m.group(2) else None,
                                         "tags": [t for t in m.group(3).split("_") if t],
                                         "sex": "f" if "Female" in m.group(1) else "m", "clips": set(), "cities": set()})
            spec["cities"].add(city)
        for cid in (crowd.get("f") or []) + (crowd.get("m") or []):
            m = NPC_ID.match(cid)
            if not m or m.group(1) not in by_name or (m.group(2) and m.group(2) not in by_code):
                raise SystemExit(f"{city}: crowd cast: no Rocketbox avatar for {cid}")
            spec = cast.setdefault(cid, {"avatar": by_name[m.group(1)], "head": by_code[m.group(2)] if m.group(2) else None,
                                         "tags": [t for t in m.group(3).split("_") if t],
                                         "sex": "f" if "Female" in m.group(1) else "m", "clips": set(), "cities": set()})
            spec["cities"].add(city)
    # ... and every other place a city's game names one (the walk's stories: an incident's passer-by), and the people the
    # game's scripts make by name (web/game: the regulars of locals.js, a street moment's stranger, the konbini's clerk),
    # with the clip beside it if any. Until December 2026 this read the reef's scripts, gone with the archive, and not
    # these: their models were built once by hand, never again, and a full build would have removed them
    for path in sorted(glob.glob(os.path.join(ROOT, "cities", "*", "city.json"))):
        g = json.dumps((json.load(open(path, encoding="utf8")).get("game") or {}))
        for cid in sorted(set(re.findall(r'"character": "(R_[A-Za-z0-9_]+)"', g)) - set(cast)):
            m = NPC_ID.match(cid)
            if not m or m.group(1) not in by_name or (m.group(2) and m.group(2) not in by_code):
                raise SystemExit(f"{os.path.relpath(path, ROOT)}: no Rocketbox avatar for {cid}")
            cast[cid] = {"avatar": by_name[m.group(1)], "head": by_code[m.group(2)] if m.group(2) else None,
                         "tags": [t for t in m.group(3).split("_") if t],
                         "sex": "f" if "Female" in m.group(1) else "m", "clips": set(), "cities": {os.path.basename(os.path.dirname(path))}}
    for path in script_people():
        for m2 in re.finditer(r"""['"](R_(?!clips_)[A-Za-z0-9_]+)['"](?:\s*,\s*(?:look:\s*\{\s*)?clip:\s*['"](\w+)['"])?""", open(path, encoding="utf8").read()):
            cid = m2.group(1)
            m = NPC_ID.match(cid)
            if not m or m.group(1) not in by_name or (m.group(2) and m.group(2) not in by_code):
                raise SystemExit(f"{os.path.relpath(path, ROOT)}: no Rocketbox avatar for {cid}")
            spec = cast.setdefault(cid, {"avatar": by_name[m.group(1)], "head": by_code[m.group(2)] if m.group(2) else None,
                                         "tags": [t for t in m.group(3).split("_") if t],
                                         "sex": "f" if "Female" in m.group(1) else "m", "clips": set(), "cities": set()})
            spec["cities"].add("shibuya")
            if m2.group(2):
                spec["clips"].add(m2.group(2))
    return cast


def face_cast():
    """The characters who speak to the player, whose faces move (blender/build_people.py add_face; issue 12): the story's
    people (game.story: the living cast and the afterimages), the NPCs a story meets (frames' meet.npc) and those who
    talk on the walk (game.json walk), by their character; and the main characters, whom the reverse shot sees. Everyone
    else keeps a face without morph targets (docs/PERFORMANCE.md)."""
    out = set()
    for path in sorted(glob.glob(os.path.join(ROOT, "cities", "*", "city.json"))):
        game = json.load(open(path, encoding="utf8")).get("game") or {}
        story = json.dumps(game.get("story") or {})
        out.update(re.findall(r'"character": "(R_[A-Za-z0-9_]+)"', story))
        talk = set(re.findall(r'"npc": "(\w+)"', story))
        walk = os.path.join(ROOT, "web", "data", os.path.basename(os.path.dirname(path)), "game.json")
        # (and every way the walk gives someone words: its people's parts, its free stories' givers, a shot's subject; the
        # city.json's walk as well as game.json's, one of which may be older. Until December 2026 a giver, a street moment's
        # NPC and the locals were not read, and ten who speak had faces without shapes: Nagi, Saki, Aoi, Ren..., issue 321's
        # review)
        ws = [json.dumps(game.get("walk") or {})]
        if os.path.exists(walk):
            ws.append(json.dumps(json.load(open(walk, encoding="utf8")).get("walk") or {}))
        for w in ws:
            talk.update(re.findall(r'"(?:npc|by|who|giver|shot)": "(\w+)"', w))
        for n in game.get("npcs", []):
            cid = (n.get("look") or {}).get("character", "")
            if (n.get("id") in talk or n.get("event") or n.get("idle")) and cid.startswith("R_"):   # (a street moment or idle lines: words)
                out.add(cid)
    # the people the game's scripts make by name: each is made to talk (the regulars, a street moment's stranger, the clerk)
    for path in script_people():
        out.update(re.findall(r"""['"](R_(?!clips_)[A-Za-z0-9_]+)['"]""", open(path, encoding="utf8").read()))
    return out


def script_people():
    """The game's scripts (web/game/*.js), whose 'R_...' names are people made by name."""
    return sorted(glob.glob(os.path.join(ROOT, "web", "game", "*.js")))


def main():
    characters, outfits, clips, npc_clips, field_clips = literals("CHARACTERS", "OUTFITS", "CLIPS", "NPC_CLIPS", "FIELD_CLIPS")
    characters = dict(characters, **{k: v for k, v in outfits.items() if "avatar" in v})   # (Kagami's other clothes: the wardrobe's)
    if not os.path.isdir(os.path.join(DST, ".git")):
        subprocess.run(["git", "clone", "--depth", "1", "--filter=blob:none", "--no-checkout", REPO, DST], check=True)
    listing = git("ls-tree", "-r", "--name-only", "HEAD", "Assets/Avatars").split("\n")
    cast = npc_cast(listing)
    avatars = {spec["avatar"]: spec["sex"] for spec in characters.values()}
    avatars.update({spec["head"]: spec["sex"] for spec in characters.values() if spec.get("head")})   # (the head Kagami wears)
    for spec in cast.values():
        avatars[spec["avatar"]] = spec["sex"]
        if spec["head"]:
            avatars[spec["head"]] = spec["sex"]
    paths = ["/LICENSE.md"]
    # the speaking cast's heads with their blendshapes (HeadBox's ARKit set and visemes, in the avatar's *_facial.fbx)
    faces = face_cast()
    for cid, spec in list(characters.items()) + [(c, s) for c, s in cast.items() if c in faces]:
        head = spec.get("head") or spec["avatar"]
        paths.append(f"/Assets/Avatars/{head}/Export/{os.path.basename(head)}_facial.fbx")
    for avatar in avatars:
        folder = f"Assets/Avatars/{avatar}"
        name = os.path.basename(avatar)
        paths.append(f"/{folder}/Export/{name}.fbx")
        for t in listing:
            if t.startswith(f"{folder}/Textures/") and ("_color" in t or "_normal" in t) and "_wrinkle" not in t:
                paths.append("/" + t)
    # the main characters' clips for their sex, and the NPCs' for every sex in the cast
    wanted = [(spec["sex"], clip) for spec in characters.values() for clip in clips.values()]
    wanted += [(sex, clip) for sex in {s["sex"] for s in cast.values()} for clip in npc_clips.values()]
    wanted += [(sex, clip) for sex in {s["sex"] for s in cast.values() if "reef" in s["cities"]} for clip in field_clips.values()]
    for sex, (clip, kind) in wanted:
        paths.append(f"/Assets/Animations/all_animations_max_motextr_{kind}/{sex}_{clip}.max.fbx")
    git("sparse-checkout", "set", "--no-cone", *sorted(set(paths)))
    git("checkout", "-q", "HEAD")
    print(f"{len(set(paths))} paths in {DST}: {len(avatars)} avatars, {len(cast)} NPC characters")


if __name__ == "__main__":
    main()
