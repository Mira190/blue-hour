// The story's guide (web/game/companion.js) without a browser, against guide_unit.js's stubbed THREE: a player who
// stops, walks, runs and stops again at random along a way with a corner, a kerb beside it in half the trials, and the
// street watch's own spin rule (web/telemetry.js guide: a whole turn one way while he stays within 3 m, in 8 s) applied
// to his heading every frame. Before issue 283 it found a spin in about one run in four: the guide turned round to look
// back at a player who stopped, then round again the same way to go on (each near half a turn, the side a hair's choice).
// Exits 1 on any spin. Run by tools/check.sh with the static checks.
//   node tools/guide_spin.js [companion.js] [trials]
const fs = require('fs'), vm = require('vm');
class V { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
class O { constructor() { this.position = new V(); this.rotation = { x: 0, y: 0 }; this.children = []; this.visible = true; this.material = { opacity: 0 }; } add(c) { this.children.push(c); } traverse() {} }
const src = fs.readFileSync(require('path').join(__dirname, 'guide_unit.js'), 'utf8'); const tl = src.split('\n').find(l => l.startsWith('const THREE = '));
const ctx = { window: {}, console, Math }; vm.createContext(ctx); vm.runInContext(tl.replace('const THREE', 'THREE'), Object.assign(ctx, { V, O }));
vm.runInContext(fs.readFileSync(process.argv[2] || require('path').join(__dirname, '..', 'web', 'game', 'companion.js'), 'utf8'), ctx);
const C = ctx.window.OECompanion;
const FPS = +(process.env.FPS || 30); // (frames a second)
let seed = +(process.env.SEED || 7); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const way = [[0, 0], [0, 40], [30, 40], [30, 120]];
const along = (P, x, y) => { let best = Infinity, out = null; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], ux = b[0] - a[0], uy = b[1] - a[1], L2 = ux * ux + uy * uy, k = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / L2)), px = a[0] + ux * k, py = a[1] + uy * k, d = Math.hypot(px - x, py - y); if (d < best) { best = d; out = i; } } return out; };
const route = (x, y, z, tx, ty) => { const i = along(way, x, y); return [[x, y], ...way.slice(i)]; };
let spins = 0, worst = 0, most = 0, twitches = 0,  trials = +(process.argv[3] || 120);
for (let trial = 0; trial < trials; trial++) {
  const kerb = rnd() < 0.5 ? 2.2 + rnd() : 99; // (a kerb on one side of the way, in some trials)
  const inside = (x, y) => (y < 40 ? Math.abs(x) < kerb : y > 40 + 0 && x > 28 && x < 32 + kerb - 2 || Math.abs(y - 40) < kerb && x > -kerb && x < 30 + kerb) || kerb > 50;
  const pl = { x: 0, y: -2, z: 0, h: 0, speed: 0, mode: 'foot' };
  // (KNOT=1: a knot of fourteen people standing round where he sets off, as the crowd waiting at the Scramble's kerb for the
  // walk: their pushes wound him round, guide4's f7 and f3 on the
  // runners, December 2026, until what he has turned was kept and bounded, companion.js turnWay: tools/check.sh guide_knot)
  const knot = []; if (process.env.KNOT === '1') for (let k = 0; k < 14; k++) { const a = rnd() * 2 * Math.PI, r = 0.8 + rnd() * 3; knot.push([Math.cos(a) * r, 1 + Math.sin(a) * r]); }
  const d = C.create({ url: '', world: new O(), W: (x, y, z) => new V(x, z, -y), ground: () => 0, player: pl, people: (x, y, r) => knot.filter(q => Math.hypot(q[0] - x, q[1] - y) < r), route, slide: null, stand: (x, y) => inside(x, y), edge: (x, y) => !inside(x, y), held: () => false });
  d.place(0.5 * (rnd() - 0.5), 0, Math.PI / 2, true); d.met(); d.lead([30, 120], 2.2);
  let tw = 0; const track = []; let mode = 0, until = 0, lat = 0, wi = 1;
  for (let i = 0; i < FPS * 60 && d.state !== 'sit'; i++) {
    const t = i / FPS;
    if (t >= until) { mode = rnd() < 0.35 ? 0 : rnd() < 0.5 ? 1 : 2; until = t + 0.5 + rnd() * 4; lat = (rnd() - 0.5) * 3; }
    const sp = mode === 0 ? 0 : mode === 1 ? 6 : 2;
    // the player follows the way, swerving to their own line beside it
    if (wi < way.length - 1 && Math.hypot(way[wi][0] - pl.x, way[wi][1] - pl.y) < 0.5) wi++; const q = way[wi], dx = q[0] - pl.x, dy = q[1] - pl.y, L = Math.hypot(dx, dy) || 1;
    pl.speed = sp; pl.x += dx / L * sp / FPS; pl.y += dy / L * sp / FPS; if (sp) pl.h = Math.atan2(dx, dy);
    d.tick(1 / FPS);
    track.push([t, d.x, d.y, d.h]);
    // the street watch's rule: the turn summed while he stays within 3 m of where it began; a whole turn one way is a spin
    let net = 0, all = 0; const last = track[track.length - 1];
    for (let k = track.length - 1; k > 0 && last[0] - track[k][0] < 8; k--) { const a = track[k], b = track[k - 1]; if (Math.hypot(a[1] - last[1], a[2] - last[2]) > 3) break; { const q = Math.atan2(Math.sin(a[3] - b[3]), Math.cos(a[3] - b[3])); net += q; all += Math.abs(q); } }
    worst = Math.max(worst, Math.abs(net)); most = Math.max(most, all); if (all > 4 * Math.PI && !tw) { tw = 1; twitches++; }
    if (Math.abs(net) > 2 * Math.PI) { spins++; console.log(`trial ${trial}: spin at t ${t.toFixed(1)} (${d.x.toFixed(1)}, ${d.y.toFixed(1)}), state ${d.state}, player ${pl.x.toFixed(1)},${pl.y.toFixed(1)} mode ${mode}, kerb ${kerb.toFixed(1)}`); break; }
  }
}
console.log(`${trials} trials: ${spins} spins, most turned in one place ${(worst * 57.3).toFixed(0)} deg; ${twitches} turned back and forth past two turns, at most ${(most * 57.3).toFixed(0)} deg`);
const MAX = +(process.env.SPIN_MAX || 0); // (none, without the knot; with it, the ceiling tools/check.sh holds it to)
if (spins > MAX) { console.log(`FAIL the guide turned a whole turn on the spot in ${spins} of ${trials} runs (at most ${MAX})`); process.exitCode = 1; } else console.log(`ok   ${spins} of ${trials} runs turned a whole turn on the spot (at most ${MAX})`);
