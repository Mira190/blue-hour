// Every draw of the scene is judged from the eye it is drawn from (issue 279), in Node, no browser: web/visibility.js
// loaded with a stand-in for its Worker that answers with a made-up sweep (everything hidden but the eye's own cell),
// a gated mesh, and the scene's draws as three.js makes them (its onBeforeRender with the camera, then onAfterRender).
// A film's director places the game's camera inside the draw (tools/trailer/director.js): an answer swept from the
// street was applied to a frame from 450 m, and the low blocks were gone. Holds that:
//   - a draw from the eye the answer was made for keeps the gates (what the sweep saves on foot stays saved);
//   - the game's camera drawn from anywhere the answer does not cover, a second camera (a cube's, the rain's cover map)
//     the same, draws every gated thing, and the gates stand again after it;
//   - the shadow pass and the rain's cover map nest (open, open, close, close) and only the last close puts them back;
//   - an answer that comes in while a draw has them open is applied when it ends, not the old one put back;
//   - a draw that never ended (an exception in it) does not leave them open past the next frame;
//   - the crowd's choice (seenNext) is distrusted for a while after the camera was drawn from where it was not judged.
//   node tools/vis_draw_unit.js
'use strict';
const fs = require('fs'), path = require('path');
let bad = 0;
const ok = (c, what) => { if (!c) { bad++; console.log(`FAIL visdraw: ${what}`); } };

// ---- the page's globals, as few as visibility.js reads
let worker = null;
class FakeWorker { constructor() { worker = this; this.sent = []; } postMessage(m) { this.sent.push(m); } terminate() {} }
const win = { Worker: FakeWorker }; global.Worker = FakeWorker;
global.window = win; global.location = { search: '' }; global.document = { currentScript: { src: 'http://x/visibility.js' }, baseURI: 'http://x/' };
global.DecompressionStream = function () {}; global.performance = { now: () => 0 };
let now = 0; global.performance.now = () => now;
eval(fs.readFileSync(path.join(__dirname, '..', 'web', 'visibility.js'), 'utf8')); // (it sets window.OEVis)
const V = win.OEVis;

// the scene, its camera, a second camera: three.js's own order round a draw
const mat = (x, y, z) => ({ elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, z, -y, 1] }); // (frame x east, y north, z up)
const camAt = (x, y, z) => ({ position: { x, y: z, z: -y }, matrixWorld: mat(x, y, z) });
const scene = { onBeforeRender() {}, onAfterRender() {} };
const cam = camAt(0, 0, 2);
V.create({ city: 'unit', tier: 'high', scene, camera: cam });
ok(!!worker, 'no worker made');
worker.onmessage({ data: { ready: true, grid: { nx: 64, ny: 64, x0: -512, y0: -512 }, head: {} } });

// a gated mesh: one triangle 200 m north of the eye, 10 m high (a block behind the street wall)
const tri = new Float32Array([-5, 0, -200, 5, 0, -200, 0, 10, -205]);
const mesh = { isMesh: true, layers: { mask: 1 }, userData: {}, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
  updateWorldMatrix() {}, geometry: { attributes: { position: { array: tri, count: 3 } }, index: null, drawRange: { start: 0, count: Infinity } } };
V.gate(mesh, true);
const shown = () => (mesh.layers.mask & 1) === 1;

// a frame: the game's step judges the camera, a sweep is asked for and answered (everything hidden but the eye's cell)
const frame = () => { now += 33; V.at(cam); };
const answer = () => {
  const m = worker.sent.filter(s => s.id).pop();
  ok(!!m, 'no sweep asked for');
  const S = new Float32Array(64 * 64).fill(Infinity), i = Math.floor((m.x + 512) / 16), j = Math.floor((m.y + 512) / 16);
  S[j * 64 + i] = -Infinity;
  worker.onmessage({ data: { id: m.id, x: m.x, y: m.y, z: m.z, eps: m.eps, S, ms: 1 } });
};
const draw = (c, inside) => { scene.onBeforeRender(null, scene, c, null); const r = shown(); if (inside) inside(); scene.onAfterRender(null, scene, c); return r; };
frame(); answer(); frame();
ok(V.live, `the sweep is not live for a still camera (${JSON.stringify(V.where())})`);
ok(!shown(), 'the block behind the wall is not hidden from the street');
ok(!draw(cam), 'a draw from the eye the answer was made for opened the gates (nothing saved on foot)');

// the director's draw: the same camera placed 450 m up inside the draw, the game's step having judged the street
const hi = camAt(80, -300, 450);
const saveP = cam.position, saveM = cam.matrixWorld;
cam.position = hi.position; cam.matrixWorld = hi.matrixWorld;
ok(draw(cam), 'the game\'s camera drawn from 450 m up, where the answer was not made, left the block hidden');
cam.position = saveP; cam.matrixWorld = saveM;
ok(!shown(), 'the gates did not stand again after that draw');
ok(V.seenNext(0, 200, 12, 2) === true, 'the crowd\'s choice was not distrusted after the camera was drawn from where it was not judged');

// a second camera: a cube's at the roof, 40 m off and 60 m up
ok(draw(camAt(40, 0, 60)), 'a second camera\'s draw from an eye the answer does not cover left the block hidden');
ok(!shown(), 'the gates did not stand again after the second camera\'s draw');
// a second camera at the eye itself (inside the answer's margin) keeps them
ok(!draw(camAt(0.2, 0, 1.5)), 'a second camera inside the answer\'s margin opened the gates');

// nesting: the rain's cover map opens, its draw opens (an orthographic camera far above), the shadow pass opens inside
V.shadow(true);
ok(shown(), 'shadow(true) did not show the casters');
draw(camAt(0, 0, 900), () => { V.shadow(true); V.shadow(false); ok(shown(), 'the shadow pass inside a draw that needs every caster closed it early'); });
ok(shown(), 'a draw inside an open shadow pass closed it');
V.shadow(false);
ok(!shown(), 'the last close did not put the gates back');

// an answer that comes while a draw has them open: the new one applied when it ends (here: the block seen)
const n2 = worker.sent.length;
cam.position.x = 0.6; cam.matrixWorld.elements[12] = 0.6; frame(); // (moved past the share of its margin that asks for the next sweep)
const m2 = worker.sent.length > n2 ? worker.sent[worker.sent.length - 1] : null;
ok(!!m2, 'no sweep asked for after the camera moved');
draw(camAt(0, 0, 900), () => {
  if (!m2) return;
  const S = new Float32Array(64 * 64).fill(-Infinity); // (everything seen)
  worker.onmessage({ data: { id: m2.id, x: m2.x, y: m2.y, z: m2.z, eps: m2.eps, S, ms: 1 } });
});
if (m2) ok(shown(), 'an answer that came in during an open draw was lost: the old gates were put back');

cam.position.x = 0; cam.matrixWorld.elements[12] = 0;
// a draw that never ended (an exception between its two calls): the next frame closes it
frame(); answer(); frame();
scene.onBeforeRender(null, scene, camAt(0, 0, 900), null); // (no onAfterRender)
frame();
ok(!shown(), 'a draw that never ended left the gates open past the next frame');

// the crowd's choice trusted again once the camera is drawn where it is judged
for (let k = 0; k < 40; k++) { frame(); draw(cam); }
answer(); frame(); draw(cam);
ok(V.live && V.seenNext(0, 200, 12, 2) === false, 'the crowd\'s choice stayed distrusted with the camera drawn where it is judged');

console.log(`${bad ? 'FAIL' : 'ok  '} visdraw: every draw judged from its own eye (the judged camera moved in the draw, a second camera, nested passes, an answer during a draw, a draw that never ended)`);
process.exit(bad ? 1 : 0);
