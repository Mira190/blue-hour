#!/usr/bin/env python3
"""No question put to GL that waits for its answer on a frame's path (docs/LESSONS.md, "A question to GL that waits").

A state read (getParameter, isEnabled, getError, a framebuffer's or a renderbuffer's or a texture's parameter, the
framebuffer's status), pixels or a buffer read into the page, a finish, or a wait on a fence with a timeout: each waits
for the GPU process to do everything sent before it, a frame's draws and the programs still compiling among them. The
shader gate read the scissor box so for every part it drew beforehand (world.js predraw), and as the helicopter came in on
SKY's roof that was 2.2 s in 15 on a phone, a long task of 490 to 750 ms (tools/page_cost.js COST_PROFILE=roof, December
2026). three.js keeps the state it set; the page asks it of three.js, or reads into a buffer and asks later (a fence
polled with a timeout of 0 waits for nothing).

Every such question in web/ is listed here with where it is asked and why it may wait there: at start-up, in a load, after a
lost context, on the harness's own call, or once a fence says the GPU has done what it waits for. One not listed fails,
and so does a listed one no longer found (the list is the code's, not a memory of it). tools/beat_count.js counts what is
asked in a drawn frame, and tools/beat_budget.py holds that at none.

    python3 tools/glsync_check.py
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASK = re.compile(r'\bgl\.(getParameter|isEnabled|getError|readPixels|finish|getFramebufferAttachmentParameter|checkFramebufferStatus|'
                 r'getBufferSubData|clientWaitSync|getRenderbufferParameter|getTexParameter)\(')
# (file, a piece of the line it is asked on, why it may wait there)
ALLOWED = [
    ('web/quality.js', 'c.maxTex = gl.getParameter', 'start-up: what the GPU can do, asked once to choose the tier'),
    ('web/quality.js', 'c.maxSamples = gl.getParameter', 'start-up: the tier'),
    ('web/quality.js', 'c.renderer = String((dbg && gl.getParameter', 'start-up: the GPU\'s name, for the tier'),
    ('web/quality.js', 'while (gl.getError())', 'start-up: a probe of a float target, once'),
    ('web/quality.js', 'const ok = gl.checkFramebufferStatus', 'start-up: the same probe'),
    ('web/sun-gpu.js', 'const max = gl.getParameter', 'start-up: the size the sun\'s map may be'),
    ('web/sun-gpu.js', 'const name = dbg ? String(gl.getParameter', 'start-up: the GPU\'s name'),
    ('web/sun-gpu.js', 'gl.readPixels(0, 0, W, band', 'a load: the sun\'s visibility made on the GPU and read once'),
    ('web/tex.js', 'dbg = gl.getExtension(\'WEBGL_debug_renderer_info\')', 'start-up: a software renderer told apart'),
    ('web/water.js', 'gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)', 'start-up: a software renderer told apart'),
    ('web/glcare.js', 'gl.readPixels(0, Math.floor(h * f)', 'after a lost context only: four frames read to see the picture back'),
    ('web/glcare.js', 'fit.limit = asked || gl.getParameter', 'start-up: the texture units a shader may use'),
    ('web/batch.js', 'vao = gl.getParameter(0x85B5)', 'a load: a buffer grown as cells come in, the vertex array bound before it'),
    ('web/batch.js', 'gl.getBufferSubData(CR, 0, got)', 'the harness\'s own call (verify, tools/arena_probe.js): never the page'),
    ('web/world.js', 'const was = gl.getParameter(gl.FRAMEBUFFER_BINDING)', 'game.js glCheck\'s report after WebGL refused a draw: once, when it is told'),
    ('web/world.js', 'gl.clientWaitSync(q.sync, 0, 0)', 'a fence polled with a timeout of 0: waits for nothing'),
    ('web/world.js', 'gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, q.out)', 'read once the fence says the GPU has done it'),
    ('web/world.js', 'gl.readPixels(x, y, w, h, gl.RGBA, gl.FLOAT, 0)', 'into a pixel buffer, asked for later: waits for nothing'),
    ('web/world.js', 'if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)', 'once for each framebuffer three.js makes (depthOnly)'),
    ('web/world.js', 'gl.clientWaitSync(sync, 0, 0)', 'a fence polled with a timeout of 0'),
    ('web/game/game.js', 'gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0)', 'into a pixel buffer, asked for later'),
    ('web/game/game.js', 'const s = gl.clientWaitSync(sync, 0, 0)', 'a fence polled with a timeout of 0'),
    ('web/game/game.js', 'gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px)', 'read once the fence says the GPU has done it'),
    ('web/game/game.js', 'glAsked = now;\n    glError(gl, gl.getError(), glFenceFirst || framesDrawn === 0)', 'glCheck: once a minute at most, when no fence has come back'),
    ('web/game/game.js', 'glAsked = performance.now();\n    glError(gl, gl.getError(), glFenceFirst)', 'glEarly: at a frame\'s start, once the fence says the frame before is done (the first frame\'s too)'),
    ('web/game/perf.js', 'gl.finish(); gl.readPixels(0, 0, 1, 1', '?perf\'s benchmark only: the GPU\'s time measured on purpose'),
    ('web/game/perf.js', 'const gpu = dbg ? gl.getParameter', '?perf: the GPU\'s name'),
]


def main():
    bad, found = [], set()
    files = [f for f in glob.glob(os.path.join(ROOT, 'web', '**', '*.js'), recursive=True)
             if '/vendor/' not in f and not f.endswith('.min.js') and os.path.basename(f) != 'telemetry.js']
    for f in sorted(files):
        rel = os.path.relpath(f, ROOT)
        src = open(f, encoding='utf-8').read()
        for m in ASK.finditer(src):
            a, b = src.rfind('\n', 0, m.start()), src.find('\n', m.end())
            line = src[src.rfind('\n', 0, a) + 1 if a > 0 else 0:b]  # (the line and the one above: some sites are told by it)
            hit = [i for i, (af, piece, _) in enumerate(ALLOWED) if af == rel and piece in line]
            if hit:
                found.update(hit)
            else:
                bad.append(f'{rel}:{src.count(chr(10), 0, m.start()) + 1}: gl.{m.group(1)} asked where nothing says why it may wait '
                           f'({src[a + 1:b].strip()[:120]})')
    for i, (af, piece, why) in enumerate(ALLOWED):
        if i not in found:
            bad.append(f'{af}: listed as allowed ("{piece[:60]}", {why}) but no longer asked there: take it off the list')
    # (and the page's own ledger times every one of them: telemetry's list left out getParameter and isEnabled, and on a
    # player's device the shader gate's scissor read never showed in it, docs/LESSONS.md L46)
    tel = open(os.path.join(ROOT, 'web', 'telemetry.js'), encoding='utf-8').read()
    lm = re.search(r"for \(const n of \[('getProgramParameter'[^\]]*)\]\)\s*timed\(n, \(d, a\) => \{ led\.sync", tel)
    timed = set(re.findall(r"'(\w+)'", lm.group(1))) if lm else set()
    for name in ASK.pattern.split('(')[1].split(')')[0].split('|'):
        name = name.strip("\\b").replace("'", '')
        if name and name not in timed:
            bad.append(f"web/telemetry.js: {name} not in the ledger's waiting calls (led.sync): a stall in it would not be named on a player's device")
    for b in bad:
        print(f'FAIL glsync  {b}')
    if bad:
        print('FAIL glsync  a question put to GL that waits on a frame\'s path: ask three.js for the state it set, or read into a '
              'buffer and ask once a fence says it is done; a question that may wait (start-up, a load) goes on the list with why')
        return 1
    print(f'ok   glsync   {len(found)} questions put to GL that wait, each where it may: none on a frame\'s path')
    return 0


if __name__ == '__main__':
    sys.exit(main())
