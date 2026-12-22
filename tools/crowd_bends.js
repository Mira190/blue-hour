// The crowd's footways at their bends, every line, in Node, no browser: the lines the page walks (setup.bin's baked crowd
// lines, built by actors.js network(), its own code) sampled every 5 cm, and a walker's place at a side of 1.5 m (the widest
// the crowd keeps) worked out as actors.js does, from at()'s heading. Fails on any line where that place moves more than a frame's
// worth while the walker goes a frame's step along it: at 1.4 m/s and 30 frames a second, 0.25 m for 0.047 m, a rate of 5.3.
// With each stretch's own heading the place jumped at every bend by its side times the bend: walkers jumped 0.27 m in a frame on
// line 2274 by Hachiko, the free game's crowd check (issue 328, item 4).
// And every handover at a node, a line's end onto each other line that leaves it, the heading and the place carried over as the
// walk step carries them (actors.js network() carry()): with the heading turned at once and the ends' gap (up to 2 m) crossed in a
// step, 8145 of 11426 failed (line 2276 in the free game, issue 328). CARRY=0: without the carry, to see it.
//   node tools/crowd_bends.js [city]
const fs = require('fs'), path = require('path'), zlib = require('zlib'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), city = process.argv[2] || 'shibuya';
const SIDE = 1.5, DS = 0.05, RATE = 0.25 / (1.4 / 30);
const setup = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'web/data', city, 'setup.bin'))).toString());
const ctx = { window: {}, console, Math, performance: { now: () => 0 }, setTimeout, clearTimeout };
ctx.self = ctx.window; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'web/game/rightofway.js'), 'utf8'), ctx); // (what actors.js reads as it loads)
ctx.OERight = ctx.window.OERight;
vm.runInContext(fs.readFileSync(path.join(ROOT, 'web/game/actors.js'), 'utf8'), ctx);
const A = ctx.window.OEActors;
if (!A || !A.network || !A.network([]).walkAt) { console.log('FAIL crowd_bends: actors.js gave no OEActors.network'); process.exit(1); }
// (and the walk step places its walkers through net.walkAt, the function measured here: a point and heading of its own read in the
// step, as lineAt's easing was, went unmeasured while this passed)
const SRC = fs.readFileSync(path.join(ROOT, 'web/game/actors.js'), 'utf8');
if (!/if \(!net\.walkAt\(p\.line, p\.s, p\.dir,/.test(SRC)) { console.log("FAIL crowd_bends: actors.js's walk step does not read its walkers' point and heading through net.walkAt, the function this measures"); process.exit(1); }
const N = A.network(setup.v.crowd), o = {};
let bad = 0, worst = 0, wl = -1, ws = 0;
for (let i = 0; i < N.L.length; i++) {
  const L = N.L[i]; if (!L || !L.len) continue;
  let prev = null, mx = 0, at = 0;
  for (let s = 0; s <= L.len; s += DS) {
    N.walkAt(i, s, 1, null, 0, o); // (the walkers' own: actors.js walk step)
    const x = o.x - o.hy * SIDE, y = o.y + o.hx * SIDE;
    if (prev) { const r = Math.hypot(x - prev[0], y - prev[1]) / DS; if (r > mx) { mx = r; at = s; } }
    prev = [x, y];
  }
  if (mx > RATE) bad++;
  if (mx > worst) { worst = mx; wl = i; ws = at; }
}
// and every handover at a node, from each line that ends there onto each other that leaves it: the last 2 m of the one and
// the first 4 m of the other, the heading carried over as a walker carries it (actors.js network() carry(), its walk step)
const CARRY = process.env.CARRY !== '0';
let hBad = 0, hN = 0, hWorst = 0, hAt = '';
const ang = (i, s, dir) => { N.at(i, s, o); return (o.a ?? Math.atan2(o.hy, o.hx)) + (dir < 0 ? Math.PI : 0); };
const place = (i, s, dir, hd, went) => { const a = ang(i, s, dir); N.walkAt(i, s, dir, CARRY ? hd : null, went, o); const wx = o.hx * dir, wy = o.hy * dir; return [o.x - wy * SIDE, o.y + wx * SIDE, a, o.x, o.y]; };
for (const ends of N.nodes.values()) for (const [a, ea] of ends) for (const [b, eb] of ends) {
  if (a === b || !N.L[a] || !N.L[b]) continue;
  const A = N.L[a], B = N.L[b], da = ea === 1 ? 1 : -1, db = eb === 0 ? 1 : -1, sa = ea === 1 ? A.len : 0, sb = eb === 0 ? 0 : B.len;
  let prev = null, mx = 0, hand = null;
  for (let u = -Math.min(2, A.len); u <= Math.min(4, B.len) + 1e-9; u += DS) {
    let q;
    if (u <= 0) { q = place(a, sa + da * u, da, null, 0); const a1 = ang(b, sb, db); hand = N.hand ? N.hand(q[2], a1, q[3] - o.x, q[4] - o.y) : null; } else q = place(b, sb + db * u, db, hand, u);
    if (prev) mx = Math.max(mx, Math.hypot(q[0] - prev[0], q[1] - prev[1]) / DS);
    prev = q;
  }
  hN++; if (mx > RATE) hBad++;
  if (mx > hWorst) { hWorst = mx; hAt = `line ${a} onto ${b}`; }
}
console.log(`handovers: ${hBad} of ${hN} where a walker at a side of ${SIDE} m moves more than a frame's worth in a frame's step (the worst ${hWorst.toFixed(1)} m a metre, ${hAt})`);
const what = `${hBad} of ${hN} handovers and ${bad} of ${N.L.length} lines where a walker at a side of ${SIDE} m moves more than a frame's worth in a frame's step (the worst ${worst.toFixed(1)} m a metre on line ${wl} at s ${ws.toFixed(2)}; at most ${RATE.toFixed(1)})`;
console.log(bad || hBad ? `FAIL crowd_bends: ${what}` : `ok   crowd_bends: ${what}`);
process.exit(bad || hBad ? 1 : 0);
