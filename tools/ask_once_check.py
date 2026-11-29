"""A start-over is chosen once (docs/STORY.md "The walk kept, and the walk begun again"; the owner, 28 November 2026).

A choice the player has just made explicitly is not asked again: New walk, the menu's New walk and Start the evening
again each say on their own row what they replace, and pressing one goes on to the next real choice (the hour and the
sky, or the evening's first card), with Back as the way out. Twice the page asked after the press (the walk's "Start the
walk again? ... Keep my walk / Start again", the story's "Start the evening again? ... Keep the case"), and the owner
found themselves told about starting again over and over.

Fails if the page's code or markup has a question after a start-over again: an alertdialog in the title's walk step or
the story's page, the old questions' ids, a two-press "sure" state on a start-over button, or the words "Keep my walk",
"Start again" or "Keep the case" on any button.

    python3 tools/ask_once_check.py
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = ["web/index.html", "web/game/walk.js", "web/game/story.js", "web/game/menus.js"]
RULES = [
    (r"gt-walk-sure|gt-ep-sure|gt-anew-yes|gt-anew-no|gw-anew-note|gt-walk-keep|gt-walk-wipe", "a start-over's old question"),
    (r"role=\"alertdialog\"", "an alertdialog on the title"),
    (r"(gm-again|gw-anew|gt-anew|gt-walk-anew)[^\n]{0,160}classList\.(add|toggle)\('sure'", "a start-over pressed twice"),
    (r">\s*(Keep my walk|Start again|Keep the case)\s*<|'(Keep my walk|Start again|Keep the case)'", "the words of a second ask"),
]


def main():
    bad = []
    for rel in FILES:
        text = open(os.path.join(ROOT, rel), encoding="utf8").read()
        for i, line in enumerate(text.split("\n"), 1):
            if line.lstrip().startswith("//"):
                continue
            for pat, what in RULES:
                if re.search(pat, line):
                    bad.append(f"{rel}:{i}: {what}")
    for b in bad:
        print(f"FAIL {b}")
    if bad:
        return 1
    print("ok   ask-once a start-over is chosen once: no question after New walk or Start the evening again")
    return 0


if __name__ == "__main__":
    sys.exit(main())
