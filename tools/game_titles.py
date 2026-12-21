#!/usr/bin/env python3
"""No other game is named in the repository (the owner's rule, December 2026; issues 293 and 300).

A reference taken from another work is described in our own words, by its design, never by its title. This check
greps the repository's text (code, comments, docs, the map's sources and built data, the words in every language) for
the titles of other games, and for the places a game coined for a real street (a fictional name for Sangenjaya), and
fails on any it finds.

    python3 tools/game_titles.py            # FAIL file:line: the title, for each one found

The list is of titles that are not ordinary words. A title that is also a common word (one about a journey, a door,
control) is left out, as is a company: Shibuya has a games company's real shop in PARCO. Add a title here when a
review finds one the list missed.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

TITLES = [
    # titles in English
    r"Grand Theft Auto", r"\bGTA ?(?:[IVX]+|[0-9]|Online)\b", r"\bGTA\b(?!O)", r"Red Dead", r"Ghost of Tsushima", r"Marvel's Spider-Man",
    r"\bSpider-Man\b", r"The Last of Us", r"\bPersona ?[2-6]\b", r"\bPersona\b(?=[\s:]*(?:series|game|Royal|Golden|games))", r"Yakuza",
    r"Like a Dragon", r"Ryu ga Gotoku", r"Assassin's Creed", r"Ace Attorney", r"Phoenix Wright", r"Obra Dinn",
    r"Flight Simulator", r"Breath of the Wild", r"Tears of the Kingdom", r"\bZelda\b", r"\bWitcher\b", r"Cyberpunk 2077",
    r"Firewatch", r"Death Stranding", r"L\.A\. Noire", r"Forza Horizon", r"\bForza\b", r"\bUncharted\b", r"Life is Strange",
    r"Half-Life", r"Ghostwire", r"Animal Crossing", r"World Ends [Ww]ith You", r"\bShenmue\b", r"Quantum Break",
    r"Professor Layton", r"Mass Effect", r"Disco Elysium", r"A Short Hike", r"Watch Dogs", r"Sleeping Dogs", r"Pok[eé]mon",
    r"Outer Wilds", r"Final Fantasy", r"Elden Ring", r"Dark Souls", r"\bSekiro\b", r"Cities: Skylines", r"\bSimCity\b",
    r"\bThe Sims\b", r"Stardew Valley", r"Need for Speed", r"Max Payne", r"Kentucky Route Zero", r"Jet Set Radio",
    r"Shibuya Scramble Stories", r"Gran Turismo", r"Crazy Taxi", r"Gone Home", r"Edith Finch", r"Kingdom Come",
    r"Detroit: Become Human", r"Heavy Rain", r"Until Dawn", r"Night in the Woods", r"\bMinecraft\b", r"Tokyo Xtreme Racer",
    r"Danganronpa", r"Metal Gear", r"Silent Hill", r"Resident Evil", r"Dear Esther", r"Alan Wake", r"\bHellblade\b",
    r"\bNieR\b", r"Dragon Quest", r"Katamari", r"\bUndertale\b", r"\bSplatoon\b", r"Steins;Gate", r"13 Sentinels",
    r"\bPentiment\b", r"Citizen Sleeper", r"Coffee Talk", r"VA-11 Hall-A", r"Neo Cab", r"\bOxenfree\b", r"\bHitman\b",
    r"Mirror's Edge", r"Tokyo Jungle", r"Super Mario", r"\bMario Kart\b", r"Horizon (?:Zero Dawn|Forbidden West)",
    r"Lost Judgment", r"Judgment \(20", r"Infamous", r"Sunset Overdrive", r"Days Gone", r"Starfield", r"Fortnite",
    # the places a game coined for real streets
    r"Yongen", r"四軒茶屋", r"四轩茶屋", r"Central Street(?= in a game)",
    # titles in Japanese and Chinese
    r"ペルソナ[2-6２-６]", r"龍が如く", r"如龙", r"人中之龙", r"グランド・セフト・オート", r"侠盗猎车", r"塞尔达", r"ゼルダ",
    r"ポケモン", r"宝可梦", r"女神异闻录", r"女神異聞録", r"逆転裁判", r"逆转裁判", r"すばらしきこのせかい", r"美妙世界",
    r"ファイナルファンタジー", r"最终幻想", r"ドラゴンクエスト", r"勇者斗恶龙", r"死亡搁浅", r"デス・ストランディング",
    r"对马岛之魂", r"ゴースト・オブ・ツシマ", r"荒野大镖客", r"最后生还者", r"赛博朋克2077", r"あつまれ どうぶつの森", r"动物森友会",
]
PATTERN = re.compile("|".join(f"(?:{t})" for t in TITLES))
# a title with no choice in it is looked for by its longest plain run of letters first, and only those a file holds are
# tried on it with the ones that have a choice: all of them tried on every file took 13 s
CHOICE = [t for t in TITLES if re.search(r"[(\[|?]", t)]
PLAIN = [(max(re.findall(r"[A-Za-z0-9\u3000-\u9fff]{2,}", re.sub(r"\\[a-zA-Z]", " ", t)), key=len), t) for t in TITLES if t not in CHOICE]
UESC = re.compile(r"\\u([0-9a-fA-F]{4})")

# what is not ours to word: a vendored library, the list above, binary packs
SKIP = re.compile(r"^(web/vendor/|tools/game_titles\.py$|web/data/[^/]+/(d/)?(buildings|terrain|farcity)\.json$"
                  r"|.*\.(bin|glb|gltf|jpg|jpeg|png|webp|avif|ktx2|ogg|mp3|mp4|webm|m4a|wav|woff2?|ttf|otf|pdf|npz|npy|gz)$)")
# (buildings, terrain and farcity are geometry: heights, rings and grids, read only by the packer)


def files():
    out = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True).stdout.decode()
    return [f for f in out.split("\0") if f and not SKIP.match(f)]


def main():
    found = 0
    for f in files():
        path = os.path.join(ROOT, f)
        try:
            text = open(path, encoding="utf-8").read()
        except (UnicodeDecodeError, FileNotFoundError, IsADirectoryError):
            continue
        if f.endswith(".json"):   # built JSON may keep its Japanese and its accents escaped (三): read them as written
            text = UESC.sub(lambda m: chr(int(m.group(1), 16)), text)
        pat = re.compile("|".join(f"(?:{t})" for t in CHOICE + [t for a, t in PLAIN if a in text]))
        for m in pat.finditer(text):
            line = text.count("\n", 0, m.start()) + 1
            print(f"FAIL {f}:{line}: names another game ({m.group(0)!r}); describe the idea in our own words")
            found += 1
            if found > 200:
                break
    if found:
        sys.exit(1)
    print(f"ok: no other game named in {len(files())} files")


if __name__ == "__main__":
    main()
