"""The surfaces of the Scramble that no scanned texture had, drawn here (cities/shibuya/hero.py registers them
with the kit: hero_kit.register). Seamless, and every change of tone in them has a cause in how the thing is
made (a block, a joint, a panel's seam): AGENTS.md, "The bar".

  plaza   Hachiko Square's paving: concrete blocks 200 x 100 mm in a herringbone, red-brown, each block within a
          few percent of its neighbours (one batch, one family of tones), sanded joints 3 mm, a chamfered arris.
          The scanned set it replaces (PavingStones128) was slabs a metre long in four tones from pink to grey:
          at the square's size that read as a jumble, not as paving.
  panel   Metal cladding panels 1.2 m square with an open joint between them, for the fronts that
          are clad, not tiled: flat, even, the joint the only thing drawn.
"""
import os

import numpy as np


def _noise(rng, h, w, beta=1.6):
    """Periodic noise with a power-law spectrum (1/f^beta); zero mean, unit deviation."""
    f = np.fft.fft2(rng.normal(size=(h, w)))
    fy, fx = np.meshgrid(np.fft.fftfreq(h) * h, np.fft.fftfreq(w) * w, indexing="ij")
    k = np.sqrt(fy * fy + fx * fx)
    k[0, 0] = 1.0
    a = np.real(np.fft.ifft2(f / k ** beta))
    a -= a.mean()
    return a / (a.std() or 1.0)


def _normal(height, strength):
    """A tangent-space normal map (OpenGL: y up) from a height field in texels, periodic."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5 * strength
    dy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * 0.5 * strength     # (image rows run down, v up)
    n = np.dstack([-dx, -dy, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return np.clip((n * 0.5 + 0.5) * 255, 0, 255).astype(np.uint8)


def _save(d, colour, height, rough, strength):
    from PIL import Image
    os.makedirs(d, exist_ok=True)
    Image.fromarray(np.clip(colour, 0, 255).astype(np.uint8), "RGB").save(os.path.join(d, "Color.png"))
    Image.fromarray(_normal(height, strength), "RGB").save(os.path.join(d, "NormalGL.png"))
    Image.fromarray(np.clip(rough * 255, 0, 255).astype(np.uint8), "L").save(os.path.join(d, "Roughness.png"))


def _hash(a, b):
    """A value in 0..1 per pair of integer ids (arrays)."""
    h = (a.astype(np.int64) * 73856093) ^ (b.astype(np.int64) * 19349663)
    h = (h ^ (h >> 13)) * 1274126177
    return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0


def plaza(d, n=1024, cells=16):
    """Herringbone at 90 degrees: `cells` half-blocks (100 mm) a side, so 1.6 m to the repeat and 1.6 mm a texel."""
    rng = np.random.default_rng(11)
    y, x = np.mgrid[0:n, 0:n]
    fx, fy = x * cells / n, (n - 1 - y) * cells / n
    i, j = np.floor(fx).astype(int), np.floor(fy).astype(int)
    k = np.mod(i - j, 4)                                 # the bond: a block lies along u where k < 2, along v otherwise
    bi = np.where(k == 1, i - 1, i)
    bj = np.where(k == 2, j - 1, j)
    horiz = k < 2
    u = fx - i + np.where(k == 1, 1.0, 0.0)
    v = fy - j + np.where(k == 2, 1.0, 0.0)
    lu, lv = np.where(horiz, 2.0, 1.0), np.where(horiz, 1.0, 2.0)
    edge = np.minimum(np.minimum(u, lu - u), np.minimum(v, lv - v)) * (n / cells)     # texels from the block's edge
    joint = np.clip(1.0 - edge / 1.3, 0, 1)             # the sanded joint, about 3 mm
    arris = np.clip(edge / 4.0, 0, 1)                    # the chamfer, about 6 mm
    tone = _hash(np.mod(bi, cells), np.mod(bj, cells) * 2 + horiz)
    grain = _noise(rng, n, n, 0.5)                       # the block's aggregate
    base = np.array([150.0, 116.0, 106.0])               # red-brown concrete block (the 2024 photographs)
    col = base[None, None, :] * (0.975 + 0.05 * tone)[..., None]       # one batch: a few percent from block to block
    col *= (1 + 0.03 * grain)[..., None]
    col *= (0.95 + 0.05 * arris)[..., None]
    col = col * (1 - joint[..., None]) + np.array([104.0, 86.0, 80.0]) * joint[..., None]
    height = arris * 2.0 - joint * 1.6 + grain * 0.18
    rough = 0.78 + 0.04 * tone + 0.14 * joint
    _save(d, col, height, rough, 1.2)


def panel(d, n=512):
    """Cladding panels 1.2 m square, four each way to the repeat (4.8 m of wall): flat faces, a dark open
    joint 12 mm wide, the faintest brushed grain along the panel. Grey: the building's colour is its tint."""
    rng = np.random.default_rng(23)
    y, x = np.mgrid[0:n, 0:n]
    fu, fv = x * 4.0 / n, (n - 1 - y) * 4.0 / n
    pu, pv = fu - np.floor(fu), fv - np.floor(fv)
    eu = np.minimum(pu, 1 - pu) * (n / 4.0)             # texels from a vertical joint
    ev = np.minimum(pv, 1 - pv) * (n / 4.0)
    joint = np.clip(1.0 - np.minimum(eu, ev) / 0.9, 0, 1)
    fold = np.clip(np.minimum(eu, ev) / 2.5, 0, 1)
    grain = _noise(rng, n, n, 0.4)
    lum = 200.0 * (1 + 0.008 * grain) * (0.97 + 0.03 * fold)
    col = np.dstack([lum, lum, lum]) * (1 - joint[..., None]) + 60.0 * joint[..., None]
    height = fold * 1.5 - joint * 3.0
    rough = 0.42 + 0.3 * joint + 0.02 * grain
    _save(d, col, height, rough, 1.6)


SETS = {"plaza": (plaza, 1.6), "clad": (panel, 4.8)}
