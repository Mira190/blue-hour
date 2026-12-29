// The bodies' physics (web/game/body.js), in numbers and on film.
//   node tools/body_play.js stage                a fall on a bare floor, several people, speeds and headings, no town and no picture needed: how deep
//                                                any of the skin goes into the ground, how far a joint passes its limit, how fast the slide slows,
//                                                how long until they are up, what a frame of it costs. Exit 1 on a miss
//   xvfb-run -a node tools/body_play.js film out_dir [WxH]    in the street at night (?dog=1): one of the crowd runs at the puppy, dives, misses, slides,
//                                                gets up and looks after him. out_dir/fall.mp4, 30 pictures a second, from the height of his lens
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [,, mode = 'stage', out = '/tmp/body', size = '1280x720'] = process.argv, PORT = process.env.PORT || 8800, [w, h] = size.split('x').map(Number);
const PEOPLE = (process.env.WHO || 'R_Female_Adult_04,R_Business_Male_06,R_Business_Female_04_f003,R_Delivery_Male_01').split(',');
const CARRY = ['R_Male_Adult_12_daypack', 'R_Female_Adult_15_f008_shoulderbag', 'R_Business_Male_04_m002_black', 'R_Female_Adult_11']; // (who else is measured for the room they take: a rucksack, a bag, a suit, long hair)
const args = ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog', '--enable-precise-memory-info'];

const RUNS = [[3.2, 0.4, ''], [4.4, 2.1, ''], [5.4, -1.2, '']], MEET = ['kerb', 'post', 'car', 'person', 'puppy', 'crowd']; // (what a dive goes into: a kerb's 15 cm across its way, a lamp post, a car's side, somebody standing, a puppy, three people)
async function stage(b) {
  const fails = []; await one(b, PEOPLE[0], [[4.4, 2.1, '']], fails, true); await Promise.all([...PEOPLE.map(who => one(b, who, RUNS, fails)), one(b, PEOPLE[0], MEET.map(m => [4.4, 0.4, m]), fails), one(b, PEOPLE[1], MEET.map(m => [5, 0.4, m]), fails), pushes(b, fails), ...CARRY.map(who => rooms(b, who, fails))]); return fails; // (the cost by itself, then the rest side by side)
}
const open = async (b, fails, q) => { const p = await b.newPage({ viewport: { width: 320, height: 240 } }); p.on('pageerror', e => { fails.push('pageerror'); console.log('FAIL pageerror', String(e.stack || e).slice(0, 500)); });
  await p.route('**/__stage.html*', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, 'body_stage.html'), 'utf8') })); p.at = async u => { await p.goto(`http://localhost:${PORT}/__stage.html?${u}`); await p.waitForFunction('window.ready', null, { timeout: 15000 }); }; if (q) await p.at(q); return p; };
// two that meet, a thousand ways: what they have together before and after, and what a car or a wall gives
async function pushes(b, fails) {
  const p = await open(b, fails, `who=${PEOPLE[0]}`), q = await p.evaluate(() => { const B = S.body, R = (a, b) => a + Math.random() * (b - a); let worst = 0, back = 0, n = 0, warmer = 0, wall = 0; for (let i = 0; i < 1000; i++) { const a = { m: i % 2 ? 8 : R(50, 85), x: 0, y: 0, vx: R(-5, 5), vy: R(-5, 5), r: 0.2 }, t = R(0, 6.28), c = { m: i % 10 ? R(50, 85) : 0, x: Math.cos(t) * 0.39, y: Math.sin(t) * 0.39, vx: R(-5, 5), vy: R(-5, 5), r: 0.2 }, m0 = [a.m * a.vx + c.m * c.vx, a.m * a.vy + c.m * c.vy], e0 = a.m * (a.vx ** 2 + a.vy ** 2) + c.m * (c.vx ** 2 + c.vy ** 2), v0 = [c.vx, c.vy], j = B.push(a, c); if (!j) continue; n++;
        if (!c.m) { wall = Math.max(wall, Math.hypot(c.vx - v0[0], c.vy - v0[1])); continue; } const m1 = [a.m * a.vx + c.m * c.vx, a.m * a.vy + c.m * c.vy]; worst = Math.max(worst, Math.hypot(m1[0] - m0[0], m1[1] - m0[1]) / Math.max(20, Math.hypot(...m0))); const u = [c.x / 0.39, c.y / 0.39]; if ((a.vx - c.vx) * u[0] + (a.vy - c.vy) * u[1] > 1e-6) back++; if (a.m * (a.vx ** 2 + a.vy ** 2) + c.m * (c.vx ** 2 + c.vy ** 2) > e0 + 8) warmer++; } return { worst, back, n, warmer, wall }; });
  const ok = q.n > 300 && q.worst < 0.05 && !q.back && !q.warmer && !q.wall; if (!ok) fails.push('a push that is not shared'); console.log(`${ok ? 'ok' : 'FAIL'} pushes: ${q.n} that met, what they had together off by ${(q.worst * 100).toFixed(2)} % at most, ${q.back} still going into each other, ${q.warmer} livelier than before, a wall moved by ${q.wall.toFixed(2)} m/s`); await p.close();
}
// the room a body takes (body.js room, into) against the skin itself (bodies_room.js): two of them in the poses of a run, near each other every way round, every other time the one behind the other's back: whoever
// is in somebody by their skin has to be so by their bars, and two that stand clear must not be held apart by much
async function rooms(b, who, fails) {
  const p = await open(b, fails); await p.addInitScript({ path: path.join(__dirname, 'bodies_room.js') }); await p.at(`who=${who}&v=3.4`);
  const q = await p.evaluate(() => { let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, way = {}; let n = 0, inn = 0, missed = 0, worst = 0, wide = 0, ms = 0, let0 = true; S.root = S.rig.root;
    const pose = (x, y) => { for (let i = Math.floor(rnd() * 20); i >= 0; i--) S.step(1 / 60); S.p.x = x; S.p.y = y; S.p.h = rnd() * 6.28; S.step(1e-4); const r = S.body.room(S.rig); return { skin: window.__room.bodies([{ name: 'x', rig: S.rig }])[0], bars: Object.assign({}, r, { b: r.b.slice() }) }; };
    for (let i = 0; i < 60; i++) { const a = pose(0, 0), h0 = S.p.h, t = i % 2 ? h0 + Math.PI + (rnd() - 0.5) * 0.8 : rnd() * 6.28, d = 0.3 + rnd() * 0.55, c = pose(Math.sin(t) * d, Math.cos(t) * d), t0 = performance.now(), bars = S.body.into(a.bars, c.bars, way) * 100; ms += performance.now() - t0; if (S.body.into(a.bars, c.bars, way, [...new Set(a.bars.of)]) > 0) let0 = false; const s = window.__room.into([a.skin, c.skin])[0], cm = s ? s.cm : 0; n++; if (cm > 2) { inn++; if (bars <= 2) { missed++; worst = Math.max(worst, cm); } } if (!cm) wide = Math.max(wide, bars); } const { skin: K, bars: R } = pose(0, 0); let out = 0; for (const u of K.used) { let m = 9; for (let k = 0; k < R.n * 8; k += 8) { const b = R.b, x = K.P[u * 3] - b[k], y = K.P[u * 3 + 1] - b[k + 1], z = K.P[u * 3 + 2] - b[k + 2], X = b[k + 4] - b[k], Y = b[k + 5] - b[k + 1], Z = b[k + 6] - b[k + 2], t = Math.max(0, Math.min(1, (x * X + y * Y + z * Z) / Math.max(1e-9, X * X + Y * Y + Z * Z))); m = Math.min(m, Math.hypot(x - X * t, y - Y * t, z - Z * t) - b[k + 3] - (b[k + 7] - b[k + 3]) * t); } out = Math.max(out, m * 100); }
    return { n, inn, missed, worst, wide, out, let0, ms: ms / n }; });
  const ok = q.inn > 5 && !q.missed && q.wide < 20 && q.out < 5 && q.let0; if (!ok) fails.push('the room a body takes'); console.log(`${ok ? 'ok' : 'FAIL'} the room ${who} takes: ${q.inn} of ${q.n} pairs in each other by their skin, ${q.missed} of them not seen by the bars (${q.worst} cm at worst); no skin further than ${q.out.toFixed(1)} cm out of them; clear by the skin and ${q.wide.toFixed(1)} cm in by the bars at most; ${q.ms.toFixed(2)} ms a pair${q.let0 ? '' : '; bones let touch did not'}`); await p.close();
}
async function one(b, who, runs, fails, alone) {
  const p = await open(b, fails);
  for (const [v, hd, meet] of runs) {
    await p.at(`who=${who}&v=${v}&h=${hd}`);
    const q = await p.evaluate(([meet, alone]) => {
      const S = window.S, v = new S.T.Vector3(), M = []; S.root = S.rig.root; S.root.traverse(o => { if (o.isSkinnedMesh) M.push(o); });
      const PART = { R_Calf: 'shinR', R_Foot: 'shinR', R_Toe0: 'shinR', L_Calf: 'shinL', L_Foot: 'shinL', L_Toe0: 'shinL', L_Thigh: 'kneeL', R_Thigh: 'kneeR' }; let low = '', L = {}, deepIn = 0, inWhat = '';
      // (the skin, every third corner of it: how far over the ground each part's lowest is, and how deep any of it is in what stands there)
      const sink = () => { let m = 9; L = {}; S.root.updateMatrixWorld(true); for (const o of M) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) { v.fromBufferAttribute(P, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); const y = v.y - S.floor(v.x, -v.z), n = o.skeleton.bones[o.geometry.attributes.skinIndex.getX(i)].name.replace(/^Bip01[_ ]/, ''), part = PART[n]; if (part && !(y > L[part])) L[part] = y; if (y < m && !(S.kerb.at < 1e8 && y > -0.16 && Math.abs(v.x * Math.sin(0.4) - v.z * Math.cos(0.4) - S.kerb.at) < 0.22)) { m = y; low = n; }
          if (!/Finger|Hand/.test(n) && (!S.F || S.body.of(S.man))) for (const q of S.stuff) { if (v.y > q.top) continue; let d; if (q.kind === 'box') { const s = Math.sin(q.h), c = Math.cos(q.h), dx = v.x - q.x, dy = -v.z - q.y; d = Math.min(q.hl - Math.abs(dx * s + dy * c), q.hw - Math.abs(dx * c - dy * s)); } else d = q.r - Math.hypot(v.x - q.x, -v.z - q.y); d = Math.min(d, q.top - v.y); if (d > deepIn) { deepIn = d; inWhat = `${n} at ${S.F ? S.F.t.toFixed(2) + ' ' + S.F.ph + S.F.k : ''}`; } } } } return m; };
      let clip = 9; for (let i = 0; i < 40; i++) { S.step(1 / 60); clip = Math.min(clip, sink()); } const t0 = performance.now(); S.body.build(S.rig); const made = performance.now() - t0; S.body.warm(S.man);
      const s = Math.sin(S.p.h), c = Math.cos(S.p.h), ahead = (a, r = 0) => [S.p.x + s * a + c * r, S.p.y + c * a - s * r], person = (a, r) => { const [x, y] = ahead(a, r); return { kind: 'round', x, y, r: 0.2, top: 1.7, m: 70, vx: 0, vy: 0 }; };
      if (meet === 'kerb') S.kerb.at = S.p.x * s + S.p.y * c + 3; if (meet === 'post') { const [x, y] = ahead(2.6, 0.12); S.stuff.push({ kind: 'round', x, y, r: 0.1, top: 4, m: 0 }); } if (meet === 'car') { const [x, y] = ahead(3.6); S.stuff.push({ kind: 'box', x, y, h: S.p.h + 1.3, hl: 2.2, hw: 0.85, top: 1.4, m: 0 }); }
      if (meet === 'person') S.stuff.push(person(2.4, 0.1)); if (meet === 'puppy') { const [x, y] = ahead(2.4, 0.05); S.stuff.push({ kind: 'round', x, y, r: 0.13, top: 0.4, m: 8, vx: 0, vy: 0 }); } if (meet === 'crowd') S.stuff.push(person(2.2, 0.4), person(2.7, -0.35), person(3.3, 0.1));
      deepIn = 0; S.go(alone ? null : [S.p.x + Math.sin(S.p.h - 1.6) * 4, S.p.y + Math.cos(S.p.h - 1.6) * 4, 0.3]); const F = S.F; let least = 9, at = '', cost = [], slow = 0, v0 = null, jump = 0, last = null, k = 0, over = 0, overAt = '', slid = 0, foot = null, drift = 0, mo = null, limb = 0, freed = 0; const MASS = F.mass, D = F.d;
      const gc = window.gc, heap = () => performance.memory.usedJSHeapSize; let grew = 0, kept = 0; if (alone && gc) { gc(); const h0 = heap(); for (let i = 0; i < 100 && F.ph !== 'off'; i++) { S.body.unlay(); S.body.step(1 / 60); S.body.lay(); } grew = heap() - h0; while (F.ph !== 'done') S.step(1 / 60); for (let n = 0; n < 10; n++) S.body.warm(S.man); gc(); const h1 = heap(); for (let n = 0; n < 20; n++) S.body.warm(S.man); gc(); kept = heap() - h1; S.go(); }
      while (F.ph !== 'done' && k++ < 400) { S.step(1 / 60); cost.push(S.body.state.ms); if (F.ph === 'done') break; const y = sink(); if (y < least) { least = y; at = `${F.t.toFixed(2)} ${F.ph}${F.k} ${low}`; }
        const end = F.ph === 'up' ? F.ut / [0.34, 0.3, 0.26, 0.34][F.k] : 0, P = F.P.J, say = (o, n) => { if (o > over) { over = o; overAt = `${n} ${F.t.toFixed(2)} ${F.ph}${F.k}`; } }; if (!freed && !S.body.of(S.man)) freed = F.t;
        // (planted: a shin whole on the ground from the hands and knees on, the front foot from where it is put to where it is left, and neither of them slid)
        if (F.ph === 'up' && !meet) { if (F.k === 0 && end > 0.5 || F.k === 1) { say(Math.min(L.shinL, L.kneeL), 'left knee'); say(L.shinL, 'left shin'); } if (F.k === 0 && end > 0.5 || F.k === 1 || F.k === 2) { say(L.shinR, 'right shin'); } if (F.k === 3 && end < 0.33) { say(L.shinL, 'front foot'); if (foot) drift = Math.max(drift, Math.hypot(P[11].x - foot[0], P[11].z - foot[1])); else foot = [P[11].x, P[11].z]; } }
        if (F.ph === 'down') { let x = 0, z = 0; for (const q of D.B) { x += q.velocity.x * q.mass; z += q.velocity.z * q.mass; } const n = Math.hypot(x, z) / MASS; if (v0 != null) slow = Math.max(slow, (v0 - n) * 60); v0 = n; let X = x, Z = z; for (const q of S.stuff) if (q.m) { X += q.m * q.vx; Z -= q.m * q.vy; } const all = Math.hypot(X, Z); if (mo == null) mo = all; limb = Math.max(limb, 0); if (S.stuff.some(q => q.m)) { if (all > mo * 1.02) jump = 99; const lost = (mo - all) / MASS; if (lost > 0.03 + 8 * (F.t - 0.1)) slid = Math.max(slid, lost); } }
        if (last) jump = Math.max(jump, Math.hypot(F.P.p.x - last[0], F.P.p.z - last[1]) * 60); last = [F.P.p.x, F.P.p.z]; }
      cost.sort((a, b) => a - b); return { made, freed, over, overAt, drift, deepIn, inWhat, slid, grew, kept, gave: S.stuff.filter(q => q.m).map(q => Math.hypot(...S.hits.filter(h => h[0] === q).reduce((a, h) => [a[0] + h[1], a[1] + h[2]], [0, 0]))), t: F.t, up: F.ph === 'done', least, at, clip, past: F.bent, slow, jump, mean: cost.reduce((a, b) => a + b, 0) / cost.length, worst: cost[cost.length - 1], second: cost[cost.length - 2] };
    }, [meet, !!alone]);
    if (alone) { const ok = q.mean < 1 && q.second < 2 && q.kept < 40000 && q.grew < 4e6; console.log(`${ok ? 'ok' : 'FAIL'} the cost of one fall, alone: ${q.mean.toFixed(2)} ms a frame, ${q.worst.toFixed(1)} and ${q.second.toFixed(1)} at worst; ${(q.kept / 1024).toFixed(0)} kB kept after twenty more, ${(q.grew / 1024).toFixed(0)} kB of numbers passed through in one; the character's build ${q.made.toFixed(1)} ms, once`); if (!ok) fails.push('cost'); continue; }
    const bad = [], hard = /post|car|person|crowd|puppy/.test(meet); if (!q.up || q.freed > 2.5) bad.push('not up in 2.5 s'); if (q.least < Math.min(-0.02, q.clip - 0.01)) bad.push('in the ground'); if (q.past > 0.55 && !hard) bad.push('a joint past its limit'); if (q.slow > 8 && !meet) bad.push('stopped faster than the ground can'); if (q.jump > v + 1.6) bad.push('a jump');
    if (q.over > 0.02) bad.push('over the ground'); if (q.drift > 0.02) bad.push('a planted foot slid'); if (q.deepIn > 0.03) bad.push('in what stands there'); if (q.slid) bad.push('what they had together is lost'); if (/person|crowd|puppy/.test(meet) && !q.gave.some(x => x > 0.2)) bad.push('run into and not moved');
    console.log(`${bad.length ? 'FAIL' : 'ok'} ${who} at ${v} m/s${meet ? ` into a ${meet}` : ''}: off again in ${q.freed.toFixed(2)} s; skin ${(q.least * 100).toFixed(1)} cm at the lowest (${q.at}; the run's own ${(q.clip * 100).toFixed(1)}), ${(q.over * 100).toFixed(1)} over where it is planted (${q.overAt}), a foot slid ${(q.drift * 100).toFixed(1)}; past a limit ${(q.past * 57.3).toFixed(0)} deg; slowed by ${q.slow.toFixed(1)} m/s2; ${q.jump.toFixed(1)} m/s at most${hard ? `; ${(q.deepIn * 100).toFixed(1)} cm into it (${q.inWhat}); gave ${q.gave.map(x => x.toFixed(1)).join(', ')} m/s` : ''}${bad.length ? ': ' + bad.join(', ') : ''}`); fails.push(...bad);
  }
  await p.close();
}

async function film(b) {
  fs.mkdirSync(out, { recursive: true }); const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), t0 = Date.now(), say = m => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${m}`);
  p.on('pageerror', e => console.log('FAIL pageerror', String(e.stack || e).slice(0, 500)));
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ }
    const raf = window.requestAnimationFrame.bind(window), F = window.__fr = { cbs: [], t: 0 }; window.requestAnimationFrame = f => { const d = window.__game && window.__game.dogPlay; if (!(d && d.state.upMs)) return raf(f); F.t = F.t || performance.now(); F.cbs.push(f); return F.cbs.length; }; }, process.env.TIER || 'medium');
  // (the one line game.js wants for a faller's own dark on the ground, until it has it)
  const LINE = "add.body(q.rx ?? q.x, q.ry ?? q.y, q.rz ?? q.z ?? 0);"; await p.route('**/game/game.js*', async R => { const q = await R.fetch(), t = await q.text(); if (!/OEBody|\.shade\(/.test(t) && t.split(LINE).length !== 2) console.log('FAIL the crowd\'s line of groundGather was not found'); await R.fulfill({ response: q, body: /\.shade\(/.test(t) ? t : t.replace(LINE, `{ const r = window.__body && crowdDraw && crowdDraw.active.get(i); if (!(r && window.__body.shade(r, add))) ${LINE} }`) }); });
  const plain = p.screenshot; const { skip } = require('./draw_skip'); await skip(p, 6); p.screenshot = plain;
  await p.goto(`http://localhost:${PORT}/?dog=1&lang=en#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.dogPlay.state.upMs', null, { timeout: 150000, polling: 200 }); say('the street is up');
  await p.evaluate(() => window.OEDogFirst && OEDogFirst.gone); await p.waitForTimeout(1500);
  if (!await p.evaluate(() => !!window.OEBody)) await p.addScriptTag({ path: process.env.BODY || path.join(__dirname, '../web/game/body.js') });
  await p.evaluate(async () => {
    const g = window.__game, d = g.dogPlay, F = window.__fr, body = window.__body = OEBody.create({ THREE, max: 1, floor: (x, y, z) => { const f = g.nav.floorAt(x, y, z + 0.5); return f ? f.z : null; },
      near: (x, y, r, put) => { const P = g.player; put.round('puppy', P.x, P.y, P.z, 0.13, 0.4, Math.sin(d.state.h) * d.state.v, Math.cos(d.state.h) * d.state.v, 8); if (d.owner) put.round(d.owner, d.owner.x, d.owner.y, d.owner.z, 0.2, 1.65, 0, 0, 60);
        const C = g.crowd; for (let i = 0; i < Math.min(C.active, C.P.length); i++) { const q = C.P[i], qx = q.rx ?? q.x, qy = q.ry ?? q.y; if (q !== (window.__x || {}).q && Math.abs(qx - x) < r + 0.2 && Math.abs(qy - y) < r + 0.2) put.round(q, qx, qy, q.z, 0.2, 1.7, 0, 0, 65); }
        if (g.posts && g.posts.near) g.posts.near(x, y, r, q => { if (!q.soft) put.round(q, q.x, q.y, q.z, q.r, 4); }); if (g.carBoxes) for (const b of g.carBoxes(x, y, r + 3)) if (b.hl) put.box(b.ref, b.x, b.y, b.z, b.h, b.hl, b.hw, b.top || 1.5); } }); await body.load();
    // (laid on after the crowd is posed, taken off before it is posed again: the two calls the game would make itself)
    window.__probe = window.__probe || { frame: o => { window.__cd = o.crowdDraw; } }; // (the crowd's rigs, as game.js hands them to a probe)
    const step = d.step, lens = d.lens, X = window.__x = { t: 0, ms: [] }; let D = 0;
    Object.defineProperty(d, 'peek', { value: () => [0, 3, 0, 0], configurable: true }); // (this lens is not his: who is before him is not seen past)
    Object.defineProperty(d, 'step', { value: (dt, a, b2) => { body.unlay(); D = dt; step(dt, a, b2); if (X.each) X.each(dt); }, configurable: true });
    Object.defineProperty(d, 'lens', { value: dt => { lens(dt); { const t = performance.now(); body.step(D); body.lay(); X.ms.push(performance.now() - t); } if (X.cam) X.cam(dt); }, configurable: true });
    window.__step = (hand, draw, ms) => { let x = 0, y = 0; if (hand) { const a = Math.atan2(hand[0] - g.player.x, hand[1] - g.player.y) - g.cam.yaw; x = Math.sin(a) * hand[2]; y = Math.cos(a) * hand[2]; } g.stick(x, y); window.__draw.all = !!draw; window.__draw.frames = 1; F.t += ms; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t); };
  });
  await p.waitForFunction(() => window.__fr.cbs.length, null, { polling: 50, timeout: 15000 });
  if (!process.env.COLD) await p.evaluate(() => { const o = window.__game.dogPlay.owner, B = window.__body; o.rig.character = o.rig.character || 'owner'; B.build(o.rig); B.warm({ rig: o.rig, at: () => ({ x: o.x, y: o.y, z: o.z, h: 0 }) }); }); // (as behind the loader. COLD=1: without)
  await p.evaluate(() => { document.querySelectorAll('.dog-ui, #g-touch').forEach(e => { e.style.display = 'none'; }); for (let i = 0; i < 150; i++) window.__step(null, false, 1000 / 30); });
  // the puppy out on the crossing, the walk green
  await p.evaluate(() => { const g = window.__game, d = g.dogPlay, J = window.__J = g.junctions.J.find(j => j.scramble && Math.hypot(j.x - g.player.x, j.y - g.player.y) < 90); for (let i = 0; i < 60 * 22; i++) { const o = d.owner, X = g.player, st = d.state; if (!st.mouth) { window.__step([o.x, o.y, Math.hypot(o.x - X.x, o.y - X.y) < 3 ? 0.5 : 1], false, 1000 / 60); if (Math.hypot(o.x - X.x, o.y - X.y) < 1.5) d.mouth(); } else { window.__step([J.x, J.y, 0.9], false, 1000 / 60); if (Math.hypot(J.x - X.x, J.y - X.y) < 4) break; } } });
  say('he is out on the crossing');
  const who = await p.evaluate(() => {
    const g = window.__game, d = g.dogPlay, C = g.crowd, X = window.__x, P = g.player, reg = { goal: { x: 0, y: 0, face: null, pace: 1 }, there: false, push: true }, rigOf = q => { const r = window.__cd && window.__cd.active.get(C.P.indexOf(q)); return r && !r.cold ? r : null; };
    const q = C.enlist(q => { const D = Math.hypot(q.x - P.x, q.y - P.y); return D > 5 && D < 14 && !!rigOf(q); }, P.x, P.y, P.z, 0, reg, true); if (!q) return null;
    const a = Math.atan2(P.x - q.x, P.y - q.y); X.q = q; X.h = a; X.t = 0; X.last = [q.x, q.y]; X.v = [0, 0]; X.fell = 0;
    const built = window.__body.build(rigOf(q)), me = { rig: rigOf(q), at: () => ({ x: q.rx ?? q.x, y: q.ry ?? q.y, z: q.z, h: q.h }), put: (x, y, h) => { q.x = q.rx = x; q.y = q.ry = y; q.h = h; } };
    X.each = dt => { X.t += dt; const G = reg.goal, x = q.rx ?? q.x, y = q.ry ?? q.y; if (!X.fell) { const v = [(x - X.last[0]) / dt, (y - X.last[1]) / dt]; X.v = [X.v[0] + (v[0] - X.v[0]) * 0.2, X.v[1] + (v[1] - X.v[1]) * 0.2]; X.last = [x, y]; G.x = P.x; G.y = P.y; G.pace = 4.4 / Math.max(0.6, q.speed);
        if (Math.hypot(P.x - x, P.y - y) < 2.5) { X.fell = X.t; X.dir = Math.atan2(X.v[0], X.v[1]); X.F = body0(); } } else if (X.F && window.__body.of(me)) { G.x = q.x; G.y = q.y; G.pace = 0.1; } else if (!X.up) { X.up = X.t; } if (X.up) { G.x = P.x; G.y = P.y; G.pace = 4 / Math.max(0.6, q.speed); } };
    const body0 = () => window.__body.fall(me, { v: X.v, look: () => [P.x, P.y, P.z + 0.3] });
    const c = [q.x, q.y]; X.cam = () => { const x = q.rx ?? q.x, y = q.ry ?? q.y, k = X.fell ? 0.12 : 1; c[0] += (x - c[0]) * k; c[1] += (y - c[1]) * k; const o = d.owner, side = X.side || (X.side = Math.sin(Math.atan2(o.x - q.x, o.y - q.y) - X.h) > 0 ? -1 : 1), s = X.h + 1.2 * side, D = 3, cam = g.camera; cam.up.set(0, 1, 0); cam.position.set(c[0] + Math.sin(s) * D, q.z + 0.6, -(c[1] + Math.cos(s) * D)); cam.lookAt(c[0], q.z + 0.62, -c[1]); if (cam.fov !== 58) { cam.fov = 58; cam.updateProjectionMatrix(); } };
    return me.rig.character;
  });
  if (!who) { console.log('FAIL nobody near enough to run at him'); return ['nobody']; } say(`${who} runs at him`);
  let n = 0; const N = Math.round((+process.env.SECS || 9) * 30);
  for (let i = 0; i < N; i++) {
    await p.evaluate(() => { const X = window.__x, P = window.__game.player; let hand = null; // (he waits for them, darts off to a side as they go for him, and stops to look)
      if (X.fell && X.t < X.fell + 1.1 || X.t > X.fell + 4 && X.fell) { const W = X.side > 0 ? 1 : -1, a = X.fell && X.t < X.fell + 2 ? X.h - 1.7 * W : X.h - 2 * W; hand = [P.x + Math.sin(a) * 5, P.y + Math.cos(a) * 5, 1]; } else if (!X.fell) { const q = X.q; if (Math.hypot(P.x - q.x, P.y - q.y) < 2.9) { const a = X.h - 1.7 * (X.side > 0 ? 1 : -1); hand = [P.x + Math.sin(a) * 5, P.y + Math.cos(a) * 5, 1]; } }
      for (let k = 0; k < 2; k++) window.__step(hand, k === 1, 1000 / 60); });
    await plain.call(p, { path: path.join(out, `f${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90, timeout: 300000 }); if (i % 30 === 0) say(`${i / 30} s filmed`);
  }
  const q = await p.evaluate(() => { const X = window.__x, F = X.F, a = X.ms.slice().sort((x, y) => y - x), on = X.ms.filter(x => x > 0.02); return { fell: X.fell, up: X.up, bent: F && F.bent, deepest: X.deep, v: Math.hypot(...X.v), mean: on.reduce((x, y) => x + y, 0) / Math.max(1, on.length), worst: a.slice(0, 6), first: X.ms.slice(Math.max(0, X.ms.findIndex(x => x > 0.05))).slice(0, 4) }; });
  say(JSON.stringify(q)); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(out, 'f%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', path.join(out, 'fall.mp4')]); say(path.join(out, 'fall.mp4')); return [];
}

(async () => {
  const b = await chromium.launch({ headless: mode === 'stage' || !process.env.DISPLAY, args: mode === 'stage' ? ['--disable-gpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info'] : args });
  const fails = mode === 'stage' ? await stage(b) : await film(b); await b.close(); console.log(fails.length ? `FAIL body_play: ${[...new Set(fails)].join(', ')}` : 'body_play: ok'); process.exit(fails.length ? 1 : 0);
})();
