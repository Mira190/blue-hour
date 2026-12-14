// The crowd's footways at their bends, every line, in Node, no browser: the lines the page walks (setup.bin's baked crowd
// lines, built by actors.js network(), its own code) sampled every 5 cm, and a walker's place at a side of 1.5 m (the widest
// the crowd keeps) worked out as actors.js does, from at()'s heading. Fails on any line where that place moves more than a frame's
// worth while the walker goes a frame's step along it: at 1.4 m/s and 30 frames a second, 0.25 m for 0.047 m, a rate of 5.3.
// With each stretch's own heading the place jumped at every bend by its side times the bend: walkers jumped 0.27 m in a frame on
// line 2274 by Hachiko, the free game's crowd check (issue 328, item 4).
//   node tools/crowd_bends.js [city]
const fs = require('fs'), path = require('path'), zlib = require('zlib'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), city = process.argv[2] || 'shibuya';
const SIDE = 1.5, DS = 0.05, RATE = 0.25 / (1.4 / 30);
const setup = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'web/data', city, 'setup.bin'))).toString());
const ctx = { window: {}, console, Math, performance: { now: () => 0 }, setTimeout, clearTimeout };
ctx.self = ctx.window; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'web/game/actors.js'), 'utf8'), ctx);
const A = ctx.window.OEActors;
if (!A || !A.network) { console.log('FAIL crowd_bends: actors.js gave no OEActors.network'); process.exit(1); }
const N = A.network(setup.v.crowd), o = {};
let bad = 0, worst = 0, wl = -1, ws = 0;
for (let i = 0; i < N.L.length; i++) {
  const L = N.L[i]; if (!L || !L.len) continue;
  let prev = null, mx = 0, at = 0;
  for (let s = 0; s <= L.len; s += DS) {
    N.at(i, s, o);
    const x = o.x - o.hy * SIDE, y = o.y + o.hx * SIDE;
    if (prev) { const r = Math.hypot(x - prev[0], y - prev[1]) / DS; if (r > mx) { mx = r; at = s; } }
    prev = [x, y];
  }
  if (mx > RATE) bad++;
  if (mx > worst) { worst = mx; wl = i; ws = at; }
}
const what = `${bad} of ${N.L.length} lines where a walker at a side of ${SIDE} m moves more than a frame's worth in a frame's step (the worst ${worst.toFixed(1)} m a metre on line ${wl} at s ${ws.toFixed(2)}; at most ${RATE.toFixed(1)})`;
console.log(bad ? `FAIL crowd_bends: ${what}` : `ok   crowd_bends: ${what}`);
process.exit(bad ? 1 : 0);
