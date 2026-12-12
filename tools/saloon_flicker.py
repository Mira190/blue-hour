"""Crawl in the trains' saloons (trains.js saloon): two stills a step apart (tools/views/shibuya-saloon.json, the eye
moved 5 mm) compared inside the lit windows. A pattern finer than a pixel that is drawn as a pattern, not its average,
changes from one to the other where the scene round it hardly does. Prints, for each pair, the share of the windows'
pixels whose colour changed by more than 12% that no shift of a pixel or less explains, and their mean change.

    python3 tools/saloon_flicker.py <stills dir>
"""
import glob
import os
import sys

import numpy as np
from PIL import Image


def main(d):
    for a in sorted(glob.glob(os.path.join(d, '*.png'))):
        if '_step-' in a:
            continue
        b = os.path.join(os.path.dirname(a), os.path.basename(a).replace('-', '_step-', 1))
        if not os.path.exists(b):
            continue
        A = np.asarray(Image.open(a).convert('RGB'), dtype=np.float32) / 255
        B = np.asarray(Image.open(b).convert('RGB'), dtype=np.float32) / 255
        lit = (A.mean(axis=2) > 0.35) & (B.mean(axis=2) > 0.35)  # (the lit windows and what is bright: the saloons)
        if lit.sum() < 100:
            print('%s: nothing lit' % os.path.basename(a))
            continue
        # (the change no shift of a pixel or less explains: the scene moved by the step is matched against its neighbours,
        # and what is left is a pattern that crawled, not one that moved)
        best = np.full(A.shape[:2], 9.0, dtype=np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                Bs = np.roll(np.roll(B, dy, 0), dx, 1)
                best = np.minimum(best, np.abs(A - Bs).max(axis=2))
        dd = best[lit]
        print('%-28s lit %6d px  moved >12%%: %5.2f%%  mean %.3f' % (os.path.basename(a), lit.sum(), 100 * (dd > 0.12).mean(), dd.mean()))


if __name__ == '__main__':
    main(sys.argv[1])
