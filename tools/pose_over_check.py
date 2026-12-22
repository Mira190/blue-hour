#!/usr/bin/env python3
"""A turn laid over a pose is taken off before the next frame (docs/LESSONS.md L05).

Twice a bone was turned after the mixer had posed it, in a clip that does not key it or a frame with no time in it, and
the turn was added to the one before, every frame, until it had wound round: an old woman's back, the guide dog's head. It
is seen only while time is held, which no still of a running street shows.

So every place in web/ that turns something from where it is now (quaternion.multiply or premultiply, rotation.x += ...,
a bone's rotateX) is listed here, with the line that puts the pose back first, which must still be in the file; or with
why it may add up (a wheel rolls; a pose set whole on the line before). One not listed fails, and so does a listed one
that is gone. The check reads the code, not the frame: that the line put back runs in time is for five seconds of stills
with time held (AGENTS.md).

    python3 tools/pose_over_check.py
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TURN = re.compile(r'\.quaternion\.(?:pre)?multiply\(|\.rotation\.[xyz]\s*[-+*/]=|\b(?:b|h|bone|head|neck|spine)\.rotate[XYZ]\(')
BACK = 'back'   # the third field is code, in the same file, that puts the pose back
ADDS = 'adds'   # the third field is why it may add up
LIST = [
    ('web/game/companion.js', 'bone.quaternion.premultiply(q0)', BACK, 'b.quaternion.equals(b.userData.over)) b.quaternion.copy(b.userData.raw);\n'),
    ('web/game/dog.js', 'b.rotation.z += 0.42 * bend', BACK, 'b.quaternion.equals(b.userData.dogBent)) b.quaternion.copy(b.userData.dogRaw)'),
    ('web/game/dog.js', 'b.quaternion.premultiply(pq).premultiply(aq)', BACK, 'for (const b of [...spine(), ...armsOf()]) if (b.userData.dogBent && b.quaternion.equals(b.userData.dogBent)) b.quaternion.copy(b.userData.dogRaw)'),
    ('web/game/game.js', 'b.rotation.z += b.userData.bow', BACK, 'b.quaternion.equals(b.userData.bent)) b.quaternion.copy(b.userData.raw)'),
    ('web/game/ramen.js', 'head.quaternion.multiply(', BACK, 'if (head && c._headQ) head.quaternion.copy(c._headQ)'),
    ('web/game/arcade.js', 'h.rotateX(POSES[n][1]', BACK, 'h.quaternion.copy(q0); h.rotateX('),
    ('web/game/people.js', 'bone.quaternion.premultiply(sq.copy(cpq)', BACK, '      armBack();\n      bendBack();\n      legsBack();\n      headBack();\n      mixer.update(dt);'),
    ('web/game/people.js', 'b.quaternion.premultiply(sq); };', BACK, 'if (l.uq && l.ul.quaternion.equals(l.uS)) l.ul.quaternion.copy(l.uq)'),
    ('web/game/people.js', 'b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ax(g', BACK, 'refPose.forEach(([b], k) => { b.quaternion.copy(now[k][0])'),
    ('web/game/bike.js', 'P.obj.quaternion.multiply(q2)', BACK, 'P.obj.quaternion.setFromAxisAngle(v1.set(0, 1, 0), Math.PI - '),
    ('web/game/bike.js', '.rotation.x += roll', ADDS, 'a wheel rolls'),
    ('web/game/busk.js', 'c.m.rotation.x += dt * 14', ADDS, 'a coin spins as it falls'),
    ('web/game/nonbei.js', 'cb.rotation.y += dt * 5', ADDS, 'ice goes round in a glass'),
    ('web/game/actors.js', 'neck.rotation.y *= 0.9', ADDS, 'our own walker of simple solids, no clip on it: a decay to rest'),
    ('web/game/nonbei.js', 'room.pend.rotation.z *= 0.95', ADDS, 'a lamp swings to rest: a decay'),
    ('web/game/overture.js', 'b.rotateZ(i * Math.PI / 3)', ADDS, 'a geometry just made, turned once'),
    ('web/game/pastimes.js', 'c.group.rotation.x += c.vz * dt / c.R', ADDS, 'a capsule rolls'),
    ('web/game/pastimes.js', 'h.group.rotation.x *= ', ADDS, 'what the claw holds swings to rest: a decay, never a sum'),
    ('web/game/pastimes.js', 'S.spin.rotation.y += dt', ADDS, 'a prize turned to be looked at'),
    ('web/game/ramen.js', 'c.root.rotation.y += (want - c.root.rotation.y)', ADDS, 'eased toward a heading: it stops there'),
    ('web/game/shift.js', 'M.plate.rotation.y += 0.05', ADDS, 'a microwave\'s plate turns'),
    ('web/game/vehicles.js', 'tail.rotation.x += rpm', ADDS, 'a tail rotor'),
    ('web/game/vehicles.js', 'radar.rotation.y += dt', ADDS, 'a radar'),
    ('web/game/vehicles.js', 'rotor.rotation.y += st.rotor', ADDS, 'a rotor'),
]


def main():
    bad, seen, texts, n = [], set(), {}, 0
    for p in sorted((ROOT / 'web').rglob('*.js')):
        if 'vendor' in p.parts or p.name.endswith('.min.js'):
            continue
        rel = p.relative_to(ROOT).as_posix()
        text = texts[rel] = p.read_text(encoding='utf-8', errors='replace')
        for m in TURN.finditer(text):
            a, b = text.rfind('\n', 0, m.start()) + 1, text.find('\n', m.end())
            line = text[a:b]
            if re.search(r'//', text[a:m.start()]):
                continue
            n += 1
            hit = [i for i, (f, piece, _, _) in enumerate(LIST) if f == rel and piece in line]
            if hit:
                seen.update(hit)
            else:
                bad.append(f'{rel}:{text.count(chr(10), 0, m.start()) + 1}: turned from where it is now, and nothing says what takes the turn off again ({line.strip()[:110]})')
    for i, (f, piece, kind, what) in enumerate(LIST):
        if i not in seen:
            bad.append(f'{f}: listed ("{piece}") but no longer there: take it off the list')
        elif kind == BACK and what not in texts[f]:
            bad.append(f'{f}: "{piece}" is laid over a pose, and what put the pose back is gone ("{what.strip()[:90]}")')
    for b in bad:
        print(f'FAIL poseover {b}')
    if not bad:
        print(f'ok   poseover {n} turns made from where a thing stands: {sum(k == BACK for _, _, k, _ in LIST)} kinds laid over a pose that is put back first, the rest wheels and rotors')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
