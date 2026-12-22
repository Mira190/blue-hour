// One green light: the hundred seconds, by themselves. No browser, no three.js, no Math.random, and no function whose last
// digit differs between engines (only + - * / and Math.sqrt), so a phone, a desktop and node compute the same evening.
//
// Two layers. The CAST (world.js) see, hear, stop and meet by the rules below. The STREAM only walks and steps round what
// is in its way: it is never a cause, which is what lets the cast be computed whole while a thing is dragged.
export const DT = 0.1, SECONDS = 100, STEPS = 1000;
export const WALK_ON = 12, WALK_FLASH = 58, WALK_OFF = 66;     // the walkers' green, its flashing, and the red again

export const S = { AWAY: 0, WALK: 1, LIGHT: 2, STAND: 3, FETCH: 4, PICK: 5, LOOK: 6, CALLED: 7, GOTO: 8, MET: 9, GONE: 10, GIVE: 11 };

// what a person can see and hear: the same for everybody
export const SEE_WALK = 7;      // m: someone you know, picked out of a crowd as you walk
export const SEE_STAND = 13;    // m: and standing still with your head up
export const SEE_DOWN = 2.5;    // m: with your eyes on a telephone
export const SEE_THING = 5;     // m: your own thing on the ground
export const FOOT_THING = 0.9;  // m: somebody else's, all but trodden on
export const HEAR = 9, CALL = 18; // m: a noise in the street; your name, or "excuse me!"
const COS_SEE = 0.5;            // sixty degrees to either side
const LOOK_S = 2.6, PICK_S = 1.6, GIVE_S = 7, FLUSH = 1.3;

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const walkOpen = t => t >= WALK_ON && t < WALK_FLASH;
// whether to step out: on the green, and with time to be over before the red
const mayCross = (t, p, w) => walkOpen(t) && (WALK_OFF - t) * p.v >= w.cross;

function crossesSeg(ax, ay, bx, by, cx, cy, dx, dy) {
  const o1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), o2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  if (o1 * o2 > 0) return false;
  const o3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), o4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  return o3 * o4 <= 0;
}
function hidden(ax, ay, bx, by, things, walls) { // is the line of sight cut, by a thing that stands or by a wall?
  for (const q of things) if (q.on && q.tall) {
    const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
    let u = ((q.x - ax) * vx + (q.y - ay) * vy) / L2; u = u < 0 ? 0 : u > 1 ? 1 : u;
    const ex = ax + vx * u - q.x, ey = ay + vy * u - q.y;
    if (ex * ex + ey * ey < q.r * q.r) return true;
  }
  for (let i = 0; i < walls.length; i += 4) if (crossesSeg(ax, ay, bx, by, walls[i], walls[i + 1], walls[i + 2], walls[i + 3])) return true;
  return false;
}

// one step of the way to a place, going round what stands in it
function stepTo(p, tx, ty, v, things, all) {
  let dx = tx - p.x, dy = ty - p.y, d = Math.sqrt(dx * dx + dy * dy);
  const go = v * DT;
  if (d <= go) { p.x = tx; p.y = ty; return true; }
  dx /= d; dy /= d;
  for (const q of things) {
    if (!q.on || !(q.solid || all)) continue;
    const rx = q.x - p.x, ry = q.y - p.y, along = rx * dx + ry * dy;
    if (along <= 0 || along > 3.5 || along > d + q.r) continue;
    const lat = dx * ry - dy * rx, room = q.r + 0.4;       // (lat > 0: the thing is on your left)
    if (lat >= room || lat <= -room) continue;
    const side = lat > 0 ? -1 : 1;                         // pass on the side you are already on; dead ahead, on its left
    const ax = q.x - dy * side * (room + 0.05) - p.x, ay = q.y + dx * side * (room + 0.05) - p.y, a = Math.sqrt(ax * ax + ay * ay) || 1;
    dx = ax / a; dy = ay / a; p.round = q.i;
    break;
  }
  p.x += dx * go; p.y += dy * go; p.gx = dx; p.gy = dy;
  return false;
}
function face(p, x, y) { const dx = x - p.x, dy = y - p.y, d = Math.sqrt(dx * dx + dy * dy); if (d > 1e-6) { p.gx = dx / d; p.gy = dy / d; } }

// A way walked: its points are { x, y } with, on one, cross: the next stretch is a crossing of so many metres (wait for the green), or
// until: stand here till that second (down: with the eyes on a telephone; fx, fy: which way they face)
function walkOn(p, t, things, all) {
  const w = p.way[p.k];
  if (!w) { p.st = S.GONE; return; }
  if (p.at) { // stood at a point already
    if (w.until != null && t < w.until) { p.st = S.STAND; p.down = !!w.down; if (w.fx != null) { p.gx = w.fx; p.gy = w.fy; } return; }
    if (w.cross && !mayCross(t, p, w)) { p.st = S.LIGHT; const n = p.way[p.k + 1]; face(p, n.x, n.y); return; }
    p.at = false; p.k++; p.down = false; p.st = S.WALK;
    if (p.k >= p.way.length) { p.st = S.GONE; return; }
  }
  p.st = S.WALK;
  const n = p.way[p.k];
  if (stepTo(p, n.x, n.y, p.v, things, all)) {
    if ((n.until != null && t < n.until) || (n.cross && !mayCross(t, p, n))) p.at = true;
    else { p.k++; if (p.k >= p.way.length) p.st = S.GONE; }
  }
}

// The cast's hundred seconds. `move`: null or { thing, t, x, y }: from the second t on, that thing lies at x, y.
// Gives { x, y (Float32Array, person * (STEPS + 1) + step), st, gx, gy, events, things: each one's places over time }.
export function runCast(world, move, out) {
  const N = world.cast.length, W = STEPS + 1;
  out = out || { X: new Float32Array(N * W), Y: new Float32Array(N * W), GX: new Float32Array(N * W), GY: new Float32Array(N * W), ST: new Uint8Array(N * W) };
  const ev = [], walls = world.walls;
  const P = world.cast.map((c, i) => ({ i, c, x: c.way[0].x, y: c.way[0].y, gx: 0, gy: 1, v: c.v, way: c.way, k: 0, at: false, st: S.AWAY, down: false, until: 0, who: -1, th: -1, holds: -1, met: false, lx: 0, ly: 0, s: 0, round: -1, rounds: [] }));
  const T = world.things.map((q, i) => ({ i, id: q.id, kind: q.kind, x: q.x, y: q.y, r: q.r, solid: !!q.solid, tall: !!q.tall, owner: q.owner == null ? -1 : q.owner, carry: q.kind === 'own', rings: q.rings || null, on: true, by: -1, past: [[0, q.x, q.y, 1]] }));
  const mark = (q, s) => q.past.push([s, q.x, q.y, q.on ? 1 : 0]);
  const free = p => p.st === S.WALK || p.st === S.LIGHT || p.st === S.STAND || p.st === S.LOOK;
  const found = q => free(q) || q.st === S.FETCH || q.st === S.PICK; // (someone bent over a glove can be seen, and hailed)
  const E = (s, kind, x, y, who, whom, thing) => { const e = { s, t: s * DT, kind, x, y, who, whom, thing }; ev.push(e); return e; };
  const sounds = [];
  const mv = move && T.find(q => q.id === move.thing), mvS = move ? Math.round(move.t / DT) : -1;
  if (mv && mvS <= 0) { mv.x = move.x; mv.y = move.y; mv.past = [[0, mv.x, mv.y, 1]]; }
  for (let s = 0; s <= STEPS; s++) {
    const t = s * DT;
    if (mv && s === mvS && s > 0 && mv.on) { mv.x = move.x; mv.y = move.y; mark(mv, s); }
    // what makes a noise this step
    sounds.length = 0;
    for (const q of T) {
      if (q.rings) for (const r of q.rings) if (s === Math.round(r / DT)) {
        const h = q.by >= 0 ? P[q.by] : q;
        sounds.push(E(s, 'ring', h.x, h.y, q.by, -1, q.i));
      }
      if (q.kind === 'birds' && q.on) for (const p of P) if ((p.st === S.WALK || p.st === S.FETCH || p.st === S.GOTO || p.st === S.GIVE)) {
        const dx = p.x - q.x, dy = p.y - q.y;
        if (dx * dx + dy * dy < FLUSH * FLUSH) { q.on = false; mark(q, s); sounds.push(E(s, 'birds', q.x, q.y, p.i, -1, q.i)); break; }
      }
    }
    for (const p of P) {
      if (p.st === S.GONE) continue;
      if (p.st === S.AWAY) { if (t < p.c.from) continue; p.st = S.WALK; const n = p.way[1]; face(p, n.x, n.y); p.k = 0; }
      // 1. a noise: everyone near who is not busy turns to it, and stands a moment
      if (free(p)) for (const e of sounds) if (e.who !== p.i || e.kind === 'ring') {
        const dx = e.x - p.x, dy = e.y - p.y;
        if (dx * dx + dy * dy < HEAR * HEAR) { p.st = S.LOOK; p.until = t + LOOK_S; p.lx = e.x; p.ly = e.y; p.down = false; face(p, e.x, e.y); E(s, 'look', p.x, p.y, p.i, -1, e.thing); break; }
      }
      // 2. someone they know, seen: they call, and go to them
      if (free(p) && !p.met) for (const j of p.c.knows) {
        const q = P[j];
        if (!found(q) || q.met) continue;
        if (!walkOpen(t) && world.onRoad((p.x + q.x) / 2, (p.y + q.y) / 2)) continue; // (nobody runs to a friend through the traffic)
        const dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy, R = p.down ? SEE_DOWN : p.st === S.WALK ? SEE_WALK : SEE_STAND;
        if (d2 > R * R) continue;
        const d = Math.sqrt(d2) || 1e-6;
        if ((dx * p.gx + dy * p.gy) / d < COS_SEE || hidden(p.x, p.y, q.x, q.y, T, walls)) continue;
        p.st = S.GOTO; p.who = j; if (q.st === S.PICK) q.holds = q.th; q.st = S.CALLED; q.who = p.i; q.down = false; face(q, p.x, p.y);
        E(s, 'see', p.x, p.y, p.i, j, -1);
        break;
      }
      // 3. a thing on the ground: their own, noticed; or another's, all but trodden on
      if (free(p) && p.st !== S.LIGHT && p.holds < 0) for (const q of T) {
        if (!q.on || !q.carry) continue;
        const dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy, mine = q.owner === p.i, R = mine ? (p.down ? SEE_DOWN : SEE_THING) : FOOT_THING;
        if (d2 > R * R || (!mine && p.st !== S.WALK)) continue;
        const d = Math.sqrt(d2) || 1e-6;
        if (d > 0.3 && ((dx * p.gx + dy * p.gy) / d < COS_SEE || hidden(p.x, p.y, q.x, q.y, T, walls))) continue;
        p.st = S.FETCH; p.th = q.i; p.down = false; E(s, 'notice', p.x, p.y, p.i, -1, q.i);
        break;
      }
      // 4. holding another's thing, with its owner in hail: "excuse me!"
      if (free(p) && p.holds >= 0 && T[p.holds].owner !== p.i) {
        const o = P[T[p.holds].owner], dx = o.x - p.x, dy = o.y - p.y;
        if (found(o) && !o.met && dx * dx + dy * dy < CALL * CALL && !hidden(p.x, p.y, o.x, o.y, T, walls)) {
          p.st = S.GOTO; p.who = o.i; if (o.st === S.PICK) o.holds = o.th; o.st = S.CALLED; o.who = p.i; o.down = false; face(o, p.x, p.y); E(s, 'call', p.x, p.y, p.i, o.i, p.holds);
        }
      }
      switch (p.st) {
        case S.WALK: case S.LIGHT: case S.STAND: walkOn(p, t, T, false); if (p.st === S.GONE) { p.s = s; } break;
        case S.LOOK: if (t >= p.until) { p.st = S.WALK; walkOn(p, t, T, false); } else face(p, p.lx, p.ly); break;
        case S.FETCH: {
          const q = T[p.th];
          if (!q.on) { p.st = S.WALK; p.at = false; break; }
          const dx = q.x - p.x, dy = q.y - p.y;
          if (dx * dx + dy * dy < 0.36) { p.st = S.PICK; p.until = t + PICK_S; q.on = false; q.by = p.i; mark(q, s); E(s, 'pick', p.x, p.y, p.i, q.owner, q.i); }
          else stepTo(p, q.x, q.y, p.v, T, false);
          break;
        }
        case S.PICK: if (t >= p.until) { p.holds = p.th; p.st = S.WALK; } break;
        case S.GOTO: {
          const q = P[p.who], dx = q.x - p.x, dy = q.y - p.y;
          face(q, p.x, p.y);
          if (dx * dx + dy * dy < 0.9) {
            const giving = p.holds >= 0 && T[p.holds].owner === q.i && !p.c.knows.includes(q.i);
            face(p, q.x, q.y);
            p.s = q.s = s;
            if (giving) { p.st = q.st = S.GIVE; p.until = q.until = t + GIVE_S; T[p.holds].by = q.i; q.holds = p.holds; p.holds = -1; E(s, 'give', p.x, p.y, p.i, q.i, q.holds); }
            else { p.st = q.st = S.MET; p.met = q.met = true; E(s, 'met', (p.x + q.x) / 2, (p.y + q.y) / 2, p.i, q.i, -1); }
          } else stepTo(p, q.x, q.y, p.v * 1.25, T, false);
          break;
        }
        case S.GIVE: if (t >= p.until) p.st = S.WALK; break;
      }
    }
    for (const p of P) if (p.round >= 0) { if (!p.rounds.includes(p.round)) { p.rounds.push(p.round); E(s, 'round', p.x, p.y, p.i, -1, p.round); } p.round = -1; }
    for (let i = 0; i < N; i++) { const p = P[i], o = i * W + s; out.X[o] = p.x; out.Y[o] = p.y; out.GX[o] = p.gx; out.GY[o] = p.gy; out.ST[o] = p.st; }
  }
  out.events = ev; out.things = T.map(q => q.past);
  return out;
}

// when the two of a pair stand together: [first step, last step], or null. A stranger handing back what you dropped counts.
export function together(out, a, b) {
  const W = STEPS + 1; let s0 = -1, s1 = -1;
  for (const e of out.events) if ((e.kind === 'met' || e.kind === 'give') && ((e.who === a && e.whom === b) || (e.who === b && e.whom === a))) { s0 = e.s; s1 = e.kind === 'met' ? STEPS : Math.min(STEPS, e.s + Math.round(GIVE_S / DT)); break; }
  return s0 < 0 ? null : [s0, s1];
}
// how near they come while both are there: { d, s }
export function nearest(out, a, b) {
  const W = STEPS + 1; let d = 1e9, at = 0;
  for (let s = 0; s <= STEPS; s++) {
    const sa = out.ST[a * W + s], sb = out.ST[b * W + s];
    if (sa === S.AWAY || sa === S.GONE || sb === S.AWAY || sb === S.GONE) continue;
    const dx = out.X[a * W + s] - out.X[b * W + s], dy = out.Y[a * W + s] - out.Y[b * W + s], q = dx * dx + dy * dy;
    if (q < d) { d = q; at = s; }
  }
  return { d: Math.sqrt(d), s: at };
}

// The stream, a person at a time. `past`: where the things lie over time (runCast's), which they step round. `only`: the
// ones to walk again; the rest of `out` stands.
export function runStream(world, past, out, only) {
  const N = world.stream.length, W = STEPS + 1;
  out = out || { X: new Float32Array(N * W), Y: new Float32Array(N * W), ST: new Uint8Array(N * W) };
  const T = world.things.map(q => ({ x: 0, y: 0, r: q.solid ? q.r : q.kind === 'birds' ? 1.5 : 0.3, on: false, solid: true }));
  for (const i of only || world.stream.keys()) {
    const c = world.stream[i], p = { x: c.way[0].x, y: c.way[0].y, gx: 0, gy: 1, v: c.v, way: c.way, k: 0, at: false, st: S.AWAY, down: false };
    const at = T.map(() => -1);
    for (let s = 0; s <= STEPS; s++) {
      for (let j = 0; j < T.length; j++) { const h = past[j]; while (at[j] + 1 < h.length && h[at[j] + 1][0] <= s) { at[j]++; const e = h[at[j]]; T[j].x = e[1]; T[j].y = e[2]; T[j].on = !!e[3]; } }
      if (p.st === S.AWAY && s * DT >= c.from) p.st = S.WALK;
      if (p.st !== S.AWAY && p.st !== S.GONE) walkOn(p, s * DT, T, true);
      const o = i * W + s; out.X[o] = p.x; out.Y[o] = p.y; out.ST[o] = p.st;
    }
  }
  return out;
}
// who of the stream comes within reach of a place on their way
export function streamNear(world, out, places) {
  const W = STEPS + 1, r = [];
  for (let i = 0; i < world.stream.length; i++) {
    let hit = false;
    for (let s = 0; s <= STEPS && !hit; s += 5) for (const q of places) { const dx = out.X[i * W + s] - q[0], dy = out.Y[i * W + s] - q[1]; if (dx * dx + dy * dy < 16) { hit = true; break; } }
    if (hit) r.push(i);
  }
  return r;
}
