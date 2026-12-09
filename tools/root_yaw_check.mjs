// A figure's root turns about the vertical alone, and stays so whatever writes its turn (issue 312).
//
// The game sets a figure's turn as rotation.y alone (game.js: root.rotation.y = Math.PI - h). In three.js's default
// Euler order (XYZ) a quaternion written to the root (the replay's playback and its restore, an attach() into or out of
// a car or the helicopter) comes back as (pi, pi - y, pi) for a turn past 90 degrees, and rotation.y set after it turns
// the figure half round: seated on Hachiko's wall after a replay, the legs were laid back into the bed's soil, on
// walk2 on the runners, as often as the replay had been saved facing past 90 degrees. In order YXZ a turn about the
// vertical decomposes to (0, y, 0).
//
// This shows the trap with three.js as the page has it (web/vendor/three), and checks that every figure's root is made
// in order YXZ: people.js makeRig, game.js's figure still coming (pendingRig), and the guide dog (companion.js).
//   node tools/root_yaw_check.mjs
import * as THREE from '../web/vendor/three/three.core.js';
import fs from 'fs';

const fail = [];
const fwd = o => new THREE.Vector3(0, 0, 1).applyQuaternion(o.quaternion);
const turned = (order, wasDeg, nowDeg) => {
  const o = new THREE.Group(); o.rotation.order = order;
  o.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), wasDeg * Math.PI / 180); // (a turn written as a quaternion)
  o.rotation.y = nowDeg * Math.PI / 180; // (then the game's turn, set as rotation.y alone)
  const f = fwd(o), want = [Math.sin(nowDeg * Math.PI / 180), Math.cos(nowDeg * Math.PI / 180)];
  return Math.hypot(f.x - want[0], f.z - want[1]) < 1e-6;
};
// the trap, as it is: in order XYZ a turn written past 90 degrees leaves the next rotation.y half round
if (turned('XYZ', 184, 184)) fail.push('three.js no longer keeps (pi, y, pi) in order XYZ: this check shows nothing, look again');
// and order YXZ holds at every turn
for (let a = -180; a <= 180; a += 15) for (const b of [-176, -90, 0, 4, 91, 184]) if (!turned('YXZ', a, b)) fail.push(`order YXZ: written ${a} degrees, then set ${b}, and the root does not face ${b}`);
// every figure's root made in order YXZ
const has = (f, re, what) => { const s = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'); if (!re.test(s)) fail.push(`${f}: ${what} is not made in order YXZ`); };
has('web/game/people.js', /const root = new THREE\.Group\(\);[\s\S]{0,900}?root\.rotation\.order = 'YXZ'/, "a figure's root (makeRig)");
has('web/game/game.js', /pendingRig = \(\) => \{ const root = new THREE\.Group\(\); root\.rotation\.order = 'YXZ'/, 'the figure still coming (pendingRig)');
has('web/game/companion.js', /const root = new THREE\.Group\(\); root\.rotation\.order = 'YXZ'/, "the guide dog's root");
for (const m of fail) console.log('FAIL ' + m);
console.log(fail.length ? `FAIL root yaw: ${fail.length} problems` : "ok   a figure's root turns about the vertical alone, whatever writes its turn (order YXZ: people.js, game.js, companion.js)");
process.exit(fail.length ? 1 : 0);
