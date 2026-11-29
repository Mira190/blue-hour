// The street's watch (web/telemetry.js `watch`, version 10) on made-up worlds, without a browser: each kind it reports
// is found where it is, and nothing is found where it is not. A guide that stands while leading, and one that turns on
// the spot, are found; one that walks on, one that waits for a player who stands, and one that turns a corner are not.
// Two walkers through each other, a walker in a solid and in a post are found; strangers a pace apart are not. A car
// driving into a walker is a moving yield with its body in them; one stood a metre off is a stopped near miss.
//   node tools/watch_unit.js        (tools/check.sh runs it with the static checks)
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'telemetry.js'), 'utf8');
const ctx = {
  window: {}, location: { search: '?telemetry=off', hostname: 'localhost', origin: 'http://localhost', pathname: '/' },
  navigator: { doNotTrack: '1' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: { removeItem() {} },
  URLSearchParams, Math, JSON, Date, console, performance: { now: () => 0 },
};
vm.createContext(ctx);
vm.runInContext(src, ctx);
const W = ctx.window.OETelemetry && ctx.window.OETelemetry.watch;
let fails = 0;
const check = (name, ok, got) => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${JSON.stringify(got)}`}`); };
if (!W) { console.log('FAIL: no OETelemetry.watch on a page that sends nothing'); process.exit(1); }
// a world: the player, a guide, walkers, cars, walls and posts
function world({ player = { x: 0, y: 0, z: 0, mode: 'foot' }, dog = null, walkers = [], cars = [], solid = () => false, posts = [] } = {}) {
  return {
    player, guideMade: () => dog, story: null,
    crowd: { active: walkers.length, P: walkers.map(w => Object.assign({ line: 0, state: 'walk', z: 0 }, w)) },
    crowdDraw: () => null,
    cars: { live: cars.map(c => Object.assign({ line: 0, z: 0, half: 2.2, hw: 0.85 }, c)) },
    nav: { col: { overlap: (x, y) => solid(x, y) } },
    posts: { near: (x, y, r, fn) => { for (const q of posts) if (Math.hypot(q.x - x, q.y - y) < r + q.r) fn(q); } },
  };
}
// the guide over twelve seconds, four samples a second: move(t) sets him
function guideRun(dog, g, move, secs = 12) {
  W.reset();
  const out = [];
  for (let t = 0; t <= secs; t += 0.25) { move(t); out.push(...W.step(g, t).filter(f => f.kind === 'guide_stuck')); }
  return out;
}
{ // stands while he goes somewhere by himself
  const dog = { ready: true, state: 'go', x: 5, y: 5, h: 0, to: [40, 5] }, g = world({ dog });
  const f = guideRun(dog, g, () => {});
  check('a guide stood while he goes is found (still)', f.length && f[0].how === 'still', f);
}
{ // leads a player who walks on past him, and does not move
  const dog = { ready: true, state: 'lead', x: 5, y: 5, h: 0, to: [40, 5], behind: true }, g = world({ dog });
  const f = guideRun(dog, g, t => { g.player.x = t * 1.2; });
  check('a guide stood while the player he leads walks on past him is found', f.length && f[0].how === 'still', f);
}
{ // well ahead, he stands for a player who walks on a line of their own: by design
  const dog = { ready: true, state: 'lead', x: 5, y: 5, h: 0, to: [40, 5], behind: false }, g = world({ dog });
  const f = guideRun(dog, g, t => { g.player.y = -t * 1.2; });
  check('a guide standing ahead of a player who walks a line of their own is not stuck', !f.length, f);
}
{ // leads a player who stands: he waits, and that is right
  const dog = { ready: true, state: 'lead', x: 3.4, y: 0, h: 0, to: [40, 5] }, g = world({ dog });
  const f = guideRun(dog, g, () => {});
  check('a guide waiting ahead of a player who stands is not stuck', !f.length, f);
}
{ // walks on at a walk
  const dog = { ready: true, state: 'go', x: 0, y: 0, h: Math.PI / 2, to: [40, 0] }, g = world({ dog });
  const f = guideRun(dog, g, t => { dog.x = t * 0.95; });
  check('a guide walking on is not stuck', !f.length, f);
}
{ // turns on the spot, a turn every three seconds
  const dog = { ready: true, state: 'lead', x: 5, y: 5, h: 0, to: [40, 5], behind: true }, g = world({ dog });
  const f = guideRun(dog, g, t => { dog.h = (t * 2 * Math.PI / 3) % (2 * Math.PI) - Math.PI; dog.x = 5 + 0.3 * Math.sin(t); g.player.x = t; });
  check('a guide turning on the spot is found (spin)', f.length && f[0].how === 'spin', f);
}
{ // turns a corner and goes on: a quarter turn
  const dog = { ready: true, state: 'go', x: 0, y: 0, h: Math.PI / 2, to: [5, 40] }, g = world({ dog });
  const f = guideRun(dog, g, t => { if (t < 4) dog.x = t; else { dog.h = 0; dog.y = t - 4; } });
  check('a guide turning a corner is not spinning', !f.length, f);
}
{ // a guide sitting is never stuck
  const dog = { ready: true, state: 'sit', x: 5, y: 5, h: 0, to: null }, g = world({ dog });
  const f = guideRun(dog, g, t => { g.player.x = t; });
  check('a guide sitting is not stuck', !f.length, f);
}
const bodies = g => { W.reset(); return W.step(g, 0, true); };
{
  const f = bodies(world({ walkers: [{ x: 3, y: 3 }, { x: 3.2, y: 3 }] })).filter(f => f.kind === 'clip');
  check('two walkers 0.2 m apart are a clip (walker)', f.length === 1 && f[0].what === 'walker', f);
}
{
  const f = bodies(world({ walkers: [{ x: 3, y: 3 }, { x: 3.6, y: 3 }] })).filter(f => f.kind === 'clip');
  check('two walkers 0.6 m apart are not', !f.length, f);
}
{
  const f = bodies(world({ walkers: [{ x: 0.2, y: 0 }] })).filter(f => f.kind === 'clip');
  check('a walker 0.2 m from the player is a clip (player)', f.length === 1 && f[0].what === 'player', f);
}
{
  const f = bodies(world({ walkers: [{ x: 6, y: 6 }], solid: (x, y) => x > 5.9 })).filter(f => f.kind === 'clip');
  check('a walker in a solid is a clip (solid)', f.length === 1 && f[0].what === 'solid', f);
}
{
  const f = bodies(world({ walkers: [{ x: 6, y: 6 }], posts: [{ x: 6.1, y: 6, r: 0.1, kind: 'signal' }] })).filter(f => f.kind === 'clip');
  check('a walker through a signal pole is a clip (signal)', f.length === 1 && f[0].what === 'signal', f);
}
{
  const f = bodies(world({ walkers: [{ x: 6, y: 6 }], posts: [{ x: 6.5, y: 6, r: 0.1, kind: 'lamp' }] })).filter(f => f.kind === 'clip');
  check('a walker passing a lamp post is not', !f.length, f);
}
{ // a car driving into a walker, h = 0 faces +y
  const g = world({ walkers: [{ x: 0, y: 12 }], cars: [{ x: 0, y: 10, h: 0, v: 8 }] });
  W.reset(); W.step(g, 0, true); g.cars.live[0].v = 8; const f = W.step(g, 0.5, true).filter(f => f.kind === 'yield');
  check('a car moving into a walker is a yield, moving, into', f.length === 1 && f[0].how === 'moving' && f[0].into > 0 && f[0].vehicle === 'car', f);
}
{
  const g = world({ walkers: [{ x: 0, y: 12.9 }], cars: [{ x: 0, y: 10, h: 0, v: 0, bus: true, half: 5.5 }] });
  const f = bodies(g).filter(f => f.kind === 'yield');
  check('a bus stood with a walker inside half a metre of it is a yield, stopped', f.length === 1 && f[0].how === 'stopped' && f[0].vehicle === 'bus', f);
}
{
  const g = world({ walkers: [{ x: 0, y: 16 }], cars: [{ x: 0, y: 10, h: 0, v: 6, taxi: true }] });
  const f = bodies(g).filter(f => f.kind === 'yield');
  check('a taxi 3.5 m short of a walker is not', !f.length, f);
}
{ // his facing flicking between two aims a third of a turn apart, ten times a second, on the spot
  const dog = { ready: true, state: 'lead', x: 5, y: 5, h: 0, to: [40, 5], behind: true }, g = world({ dog });
  W.reset(); const f = [];
  for (let t = 0; t <= 6; t += 0.1) { dog.h = Math.round(t * 10) % 2 ? 1 : -1; f.push(...W.step(g, t).filter(q => q.kind === 'guide_stuck')); }
  check('a guide whose facing flicks on the spot is found (twitch)', f.length && f[0].how === 'twitch', f);
}
console.log(fails ? `FAIL: ${fails}` : 'ok: the watch finds what it should');
process.exit(fails ? 1 : 0);
