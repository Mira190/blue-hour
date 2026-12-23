// The story's guide (web/game/companion.js) without a browser, against a stubbed THREE: a held crowd in a band across
// his way, with one gap at its edge, and he is sent through it (he must go round by the gap, never within 0.42 m of a
// person's middle); then led at the player's run (6 m/s: never behind them more than a quarter of the time), stopped
// (he stands, a gap in front), and overtaken (he passes wide of them and is in front again). Exits 1 on a fault.
//   node tools/guide_unit.js
const fs = require('fs'), vm = require('vm');
class V { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
class O { constructor() { this.position = new V(); this.rotation = { x: 0, y: 0 }; this.children = []; this.visible = true; this.material = { opacity: 0 }; } add(c) { this.children.push(c); } traverse() {} }
const THREE = { Group: O, Mesh: O, RingGeometry: class {}, MeshBasicMaterial: class { constructor() { this.opacity = 0; } }, AdditiveBlending: 1, DoubleSide: 2, Vector3: V, Quaternion: class { copy() { return this; } equals() { return false; } }, GLTFLoader: class { load() {} } };
const ctx = { window: {}, THREE, console, Math };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(process.argv[2] || require('path').join(__dirname, '..', 'web', 'game', 'companion.js'), 'utf8'), ctx);
const C = ctx.window.OECompanion;
// a crowd: a band 8 m deep across y = 0..8 between x = -15 and 15, a person every 0.8 m, with one gap only at x = 12
const crowd = [];
for (let x = -15; x <= 15; x += 0.8) for (let y = 0; y <= 8; y += 0.8) if (Math.abs(x - 12) > 1.4) crowd.push([x + (Math.round(y / 0.8) % 2) * 0.4, y]);
const player = { x: 0, y: 20, z: 0, h: Math.PI, speed: 0, mode: 'foot' };
let heldOn = true;
const dog = C.create({ url: '', world: new O(), W: (x, y, z) => new V(x, z, -y), ground: () => 0, player, people: (x, y, r) => crowd.filter(q => Math.abs(q[0] - x) < r && Math.abs(q[1] - y) < r).map(q => q.slice()), route: null, slide: null, stand: () => true, held: () => heldOn });
dog.place(0, -10, Math.PI / 2, true);
dog.go([0.6, 19], [0, 20, 1.6], 1.2);
let near = Infinity, steps = 0;
for (let i = 0; i < 4000 && dog.state !== 'sit'; i++) { dog.tick(1 / 30); steps++; for (const q of crowd) near = Math.min(near, Math.hypot(q[0] - dog.x, q[1] - dog.y)); }
console.log('through the band:', dog.state, `${(steps / 30).toFixed(1)} s`, 'at', dog.x.toFixed(2), dog.y.toFixed(2), 'nearest person', near.toFixed(2), 'detour', dog.detour ? dog.detour.length : null);
if (near < 0.42 || dog.state !== 'sit') { console.log('FAIL: through the crowd'); process.exitCode = 1; }
// the lead at a run, in a running world: the player runs north at 6 m/s from behind him; he must be ahead most of the time
heldOn = false; crowd.length = 0;
player.x = 0; player.y = -14; player.h = 0; dog.place(0, -10, Math.PI / 2); dog.met(); dog.lead([0, 200], 3);
let behind = 0, n = 0, maxSp = 0;
for (let i = 0; i < 30 * 20; i++) { player.speed = i < 30 ? 6 * i / 30 : 6; player.y += player.speed / 30; dog.tick(1 / 30); n++; if (dog.behind) behind++; maxSp = Math.max(maxSp, dog.speed); }
console.log('run:', `behind ${(100 * behind / n).toFixed(0)}%`, 'gap', (dog.y - player.y).toFixed(1), 'max speed', maxSp.toFixed(1), dog.state);
if (behind / n > 0.25 || dog.y < player.y) { console.log('FAIL run'); process.exitCode = 1; }
// stopped: he stands and looks back, a gap in front
for (let i = 0; i < 30 * 4; i++) { player.speed = 0; dog.tick(1 / 30); }
console.log('stopped:', 'gap', (dog.y - player.y).toFixed(1), 'speed', dog.speed.toFixed(2), dog.state);
// overtaken: the player put 6 m past him, running on
player.y = dog.y + 6; let back = 0;
for (let i = 0; i < 30 * 10; i++) { player.speed = 6; player.y += 0.2; dog.tick(1 / 30); if (i === 30 * 4) console.log("  after 4 s: gap", (dog.y - player.y).toFixed(1), "x", dog.x.toFixed(1)); }
console.log('overtaken then:', 'gap', (dog.y - player.y).toFixed(1), dog.state, 'behind', dog.behind);
if (dog.y < player.y) { console.log('FAIL overtake'); process.exitCode = 1; }
// a player stopped on his way a pace in front of him, nearer than he counts as ahead (1.5 m): in a way too narrow to pass
// them (1.2 and 1.4 m) he stands; where there is room, he passes and goes on. On main's run 774 he was asked his pace
// through them and held off them, walking on the spot 1.1 m behind for the rest of the lead (guide1)
for (const [half, pass] of [[0.6, false], [0.7, false], [9, true]]) {
  const pl = { x: 0, y: 0, z: 0, h: 0, speed: 0, mode: 'foot' }, inside = x => Math.abs(x) <= half;
  const d = C.create({ url: '', world: new O(), W: (x, y, z) => new V(x, z, -y), ground: () => 0, player: pl, people: () => [], route: null,
    slide: (x, y, z, dx, dy) => (inside(x + dx) ? { x: x + dx, y: y + dy } : { x, y: y + dy }), stand: x => inside(x), edge: x => !inside(x), held: () => false });
  d.place(0.05, -1.1, Math.PI / 2, true); d.met(); d.lead([0, 12], 2.2);
  for (let i = 0; i < 30 * 12 && d.state !== 'sit'; i++) d.tick(1 / 30);
  const ok = pass ? d.y > pl.y + 1 : d.speed < 0.5;
  console.log(`stopped a pace in front, a way ${(2 * Math.min(half, 9)).toFixed(1)} m wide:`, d.state, 'at', d.x.toFixed(2), d.y.toFixed(2), 'asked', d.speed.toFixed(2), 'm/s');
  if (!ok) { console.log(pass ? 'FAIL the way open, he did not pass the player' : 'FAIL walking on the spot against a player stopped in front of him'); process.exitCode = 1; }
}
// shut in at a standing player's heels for five seconds, further back than onAhead's 1.5 m, then free: he passes and leads
// on. The count of being held stood where it was while he stood, and he waited for them and they for him, 240 s (guide4)
{
  const pl = { x: 0, y: 0, z: 0, h: 0, speed: 0, mode: 'foot', pressT: 0 }; let shut = true;
  const d = C.create({ url: '', world: new O(), W: (x, y, z) => new V(x, z, -y), ground: () => 0, player: pl, people: () => [], route: null,
    slide: (x, y, z, dx, dy) => (shut ? { x, y } : { x: x + dx, y: y + dy }), stand: () => true, held: () => false });
  d.place(0.4, -2, Math.PI / 2, true); d.met(); d.lead([0, 12], 2.2);
  for (let i = 0; i < 30 * 5; i++) d.tick(1 / 30);
  const w = d.waits; shut = false;
  for (let i = 0; i < 30 * 10 && d.state !== 'sit'; i++) d.tick(1 / 30);
  console.log(`shut in at their heels (held ${w.held}), then free:`, d.state, 'at', d.x.toFixed(2), d.y.toFixed(2));
  if (w.held < 1) { console.log('FAIL he was never held: nothing measured'); process.exitCode = 1; }
  if (d.y < 1) { console.log('FAIL free again, he stood at their heels and never led on'); process.exitCode = 1; }
}
// the same at a kerb: the player stands at it, his way goes out over the crossing (out: true) or along it (false). Out, there is
// room for him past them on the crossing, asked from his way and not from the footway he stands on; along it, the carriageway is
// no room, and he passes on the footway's side. He stood at their heels for 240 s at the Scramble's kerb (guide4's f7)
for (const out of [true, false]) {
  const pl = { x: 0, y: 0, z: 0, h: 0, speed: 0, mode: 'foot', pressT: 0 }, road = out ? (x, y) => y > 0.8 : x => x > 0.45; let shut = true, inRoad = 0, far = -9;
  const d = C.create({ url: '', world: new O(), W: (x, y, z) => new V(x, z, -y), ground: () => 0, player: pl, people: () => [], route: (x, y) => [[x, y, 0], [0, 12, 0]],
    slide: (x, y, z, dx, dy) => (shut ? { x, y } : { x: x + dx, y: y + dy }), stand: () => true, held: () => false,
    edge: (x, y, z, fx, fy) => road(x, y) && !(road(fx - 1.5, fy - 1.5) && road(fx + 1.5, fy + 1.5)) });
  d.place(0.3, -2, Math.PI / 2, true); d.met(); d.lead([0, 12], 2.2);
  for (let i = 0; i < 30 * 5; i++) d.tick(1 / 30);
  shut = false; for (let i = 0; i < 30 * 12 && d.state !== 'sit'; i++) { d.tick(1 / 30); if (road(d.x, d.y)) inRoad++; far = Math.max(far, d.x); }
  console.log(`at the heels of a player at a kerb, his way ${out ? 'out over it' : 'along it'}:`, d.state, 'at', d.x.toFixed(2), d.y.toFixed(2), out ? '' : `${inRoad} frames in the road, ${far.toFixed(2)} m to its side at most (the kerb at 0.45)`);
  if (d.y < 1 || (!out && inRoad)) { console.log(`FAIL ${d.y < 1 ? 'he never led on from a player at the kerb' : 'he went out into the road round them'}`); process.exitCode = 1; }
}
// a player standing 3.7 m behind him as he leads: one who let go of the keys, dropped back by choice, is waited for where he
// stands, not gone on from; one pressing on and going nowhere (held by a knot of the crowd at a kerb) is led on, slowly and at
// most 3 m. Led on from both, he was still going at 0.6 m/s at the end of a player's 8 s stop in guide3's f4-own-drop-back on a
// slow frame (game.js pressT, companion.js; December 2026)
for (const press of [false, true]) {
  const pl = { x: 0, y: 0, z: 0, h: 0, speed: 0, mode: 'foot' };
  const d = C.create({ url: '', world: new O(), W: (x, y, z) => new V(x, z, -y), ground: () => 0, player: pl, people: () => [], route: null, slide: null, stand: () => true, held: () => false });
  d.place(0, 3.7, 0, true); d.met(); d.lead([0, 40], 2.2);
  let went = 0, endV = 0;
  for (let i = 0; i < 30 * 12; i++) { pl.pressT = press ? 0 : 99; const x0 = d.x, y0 = d.y; d.tick(1 / 30); if (i >= 30 * 2) went += Math.hypot(d.x - x0, d.y - y0); endV = d.speed; }
  console.log(`a player standing behind him, ${press ? 'pressing on' : 'let go'}: he went ${went.toFixed(2)} m after the first 2 s, ${endV.toFixed(2)} m/s at 12 s`);
  if (press ? went < 1 : went > 0.3 || endV > 0.3) { console.log(press ? 'FAIL he never led on from a player held behind him' : 'FAIL he went on from a player who stopped behind him by choice'); process.exitCode = 1; }
}
// passing wide of a player running at his back, by a kerb that the room beside them straddles as they sway: he keeps to
// the side he is on and never cuts across their line. The side chosen afresh each frame jumped across them, and slowed by
// the turn he was run into and went round a whole turn (guide1, main's run 803: a spin of 425 degrees)
for (const [ax, back] of [[1.2, 1], [0.8, 0.5], [-0.8, 1]]) {
  const pl = { x: 0, y: -back, z: 0, h: 0, speed: 6, mode: 'foot' }, kerb = Math.sign(ax) * 1.52;
  const d = C.create({ url: '', world: new O(), W: (x, y, z) => new V(x, z, -y), ground: () => 0, player: pl, people: () => [], route: null, slide: null, stand: () => true,
    edge: x => (kerb > 0 ? x > kerb : x < kerb), held: () => false });
  d.place(ax, 0, Math.PI / 2, true); d.met(); d.lead([ax, 200], 3);
  let across = 0;
  for (let i = 0; i < 30 * 3; i++) { pl.y += 6 / 30; pl.x = i % 2 ? 0.05 : -0.05; d.tick(1 / 30); if (Math.sign(d.x - pl.x) !== Math.sign(ax)) across++; }
  console.log(`passing wide, ${Math.abs(ax)} m to the ${ax > 0 ? 'right' : 'left'} of a runner ${back} m behind, a kerb beside: ${across} frames across their line`);
  if (across) { console.log('FAIL he cut across the line of the player running at his back'); process.exitCode = 1; }
}
// a point of his way gone by more than 1.2 m to its side (steered round someone) is behind him: he goes on, never back
// for it (guide3 on main's run 817 and guide1 on 803: he turned back for it and went round a whole turn); and a corner
// still ahead of him is not cut
for (const [name, pts, at, check] of [
  ['gone by 1.5 m to the side', [[0, 8], [0, 10], [0, 30]], [1.5, 10.6], d => d.back < Math.PI / 2],
  ['a corner ahead', [[0, 0], [0, 10], [12, 10]], [0.4, 7], d => d.cornerY >= 8.8],
]) {
  const pl = { x: at[0] - 0.3, y: at[1] - 1.5, z: 0, h: 0, speed: 1.4, mode: 'foot' }; // (walking on up his way behind him: he leads)
  const d = C.create({ url: '', world: new O(), W: (x, y, z) => new V(x, z, -y), ground: () => 0, player: pl, people: () => [], route: () => pts.map(p => p.slice()), slide: null, stand: () => true, held: () => false });
  d.place(at[0], at[1], Math.PI / 2, true); d.met(); d.lead(pts[pts.length - 1], 1);
  let back = 0, cornerY = -Infinity, h0 = Math.atan2(pts[2][1] - pts[1][1], pts[2][0] - pts[1][0]);
  for (let i = 0; i < 30 * 3 && d.state !== 'sit'; i++) { pl.y += 1.4 / 30; d.tick(1 / 30); if (i > 6) back = Math.max(back, Math.abs(Math.atan2(Math.sin(d.h - h0), Math.cos(d.h - h0)))); if (d.x < 3) cornerY = Math.max(cornerY, d.y); }
  const r = { back, cornerY };
  console.log(`his way, ${name}: turned at most ${(back * 57.3).toFixed(0)} degrees from it, ${name === 'a corner ahead' ? `up to y ${cornerY.toFixed(1)} before turning` : ''}`);
  if (!check(r)) { console.log(name === 'a corner ahead' ? 'FAIL he cut the corner of his way' : 'FAIL he turned back for a point of his way he had gone by'); process.exitCode = 1; }
}
// round a held crowd waiting across a footway (x -3 to 6, a wall past 6, a kerb at -3 with the carriageway beyond, where
// he could stand), whose end by the kerb is the shorter way round: he goes round the far end, where there is room, never
// along the kerb (guide4 on main's run 817: 4 m along it, 0.13 m from the road, f4-hachiko-to-lift)
{
  const band = []; for (let x = -2.4; x <= 3.6; x += 0.6) for (let y = 8; y <= 11; y += 0.6) band.push([x, y]);
  const pl = { x: 0, y: -2, z: 0, h: 0, speed: 1.4, mode: 'foot' };
  const d = C.create({ url: '', world: new O(), W: (x, y, z) => new V(x, z, -y), ground: () => 0, player: pl, route: () => [[0, 0], [0, 25]], slide: null,
    people: (x, y, r) => band.filter(q => Math.abs(q[0] - x) < r && Math.abs(q[1] - y) < r).map(q => q.slice()), stand: x => x < 6, edge: x => x < -3, held: () => true });
  d.place(0, 0, Math.PI / 2, true); d.met(); d.lead([0, 25], 1);
  let near = Infinity;
  for (let i = 0; i < 30 * 20 && d.state !== 'sit'; i++) { pl.y = Math.max(pl.y, d.y - 2.5); d.tick(1 / 30); if (d.y > 5 && d.y < 14) near = Math.min(near, d.x + 3); }
  console.log(`round a held crowd by a kerb: ${near.toFixed(2)} m from the kerb at the nearest,`, d.state);
  if (near < 0.8 || d.state !== 'sit') { console.log('FAIL he went round the crowd along the kerb'); process.exitCode = 1; }
}
// A player standing at the muzzle should get a glance. Holding time must hold that pose too.
(async () => {
  const three = await import('../web/vendor/three/three.core.min.js');
  const neck = new three.Bone(), head = new three.Bone();
  neck.name = 'neck'; head.name = 'head'; neck.add(head);
  class Loader { load(url, ready) { ready({ scene: new three.Group().add(neck), animations: [] }); } }
  ctx.THREE = { ...three, GLTFLoader: Loader };
  const guide = C.create({ url: '', world: new three.Group(), W: (x, y, z) => new three.Vector3(x, z, -y),
    ground: () => 0, player: { x: 0.5, y: 0, z: 0, mode: 'foot' } });
  guide.place(0, 0, 0, true);
  for (let i = 0; i < 150; i++) guide.tick(1 / 30);
  const rotation = head.getWorldQuaternion(new three.Quaternion());
  const angle = new three.Vector3(1, 0, 0).applyQuaternion(rotation);
  const pitch = three.MathUtils.radToDeg(Math.asin(angle.y));
  for (let i = 0; i < 150; i++) guide.tick(0);
  if (pitch < 5 || pitch > 13 || rotation.angleTo(head.getWorldQuaternion(new three.Quaternion())) > 1e-6)
    throw new Error('close gaze or held pose: ' + pitch.toFixed(1) + ' degrees');
  console.log('close gaze:', pitch.toFixed(1), 'degrees, steady with time held');
  if (!process.exitCode) console.log('ok');
})().catch(e => { console.error('FAIL', e); process.exitCode = 1; });
