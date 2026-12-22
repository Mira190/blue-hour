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
const args = ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog', '--enable-precise-memory-info'];

async function stage(b) {
  const fails = []; await one(b, PEOPLE[0], [[4.4, 2.1]], fails, true); await Promise.all(PEOPLE.map(who => one(b, who, [[3.2, 0.4], [4.4, 2.1], [5.4, -1.2]], fails, false))); return fails; // (the cost by itself, then the rest side by side)
}
async function one(b, who, runs, fails, alone) {
  const p = await b.newPage({ viewport: { width: 320, height: 240 } }); p.on('pageerror', e => { fails.push('pageerror'); console.log('FAIL pageerror', String(e.stack || e).slice(0, 500)); });
  await p.route('**/__stage.html*', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, 'body_stage.html'), 'utf8') }));
  for (const [v, hd] of runs) {
    await p.goto(`http://localhost:${PORT}/__stage.html?who=${who}&v=${v}&h=${hd}`); await p.waitForFunction('window.ready', null, { timeout: 60000 });
    const q = await p.evaluate(() => {
      const S = window.S, v = new S.T.Vector3(), M = []; S.root = S.rig.root; S.root.traverse(o => { if (o.isSkinnedMesh) M.push(o); });
      let low = ''; const sink = () => { let m = 9; S.root.updateMatrixWorld(true); for (const o of M) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) { v.fromBufferAttribute(P, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); if (v.y < m) { m = v.y; low = o.skeleton.bones[o.geometry.attributes.skinIndex.getX(i)].name; } } } return m; };
      let clip = 9; for (let i = 0; i < 40; i++) { S.step(1 / 60); clip = Math.min(clip, sink()); } const t0 = performance.now(); S.body.build(S.rig); const made = performance.now() - t0; if (S.body.warm) S.body.warm(S.man); S.go(); const F = S.F; const by = {}; let least = 9, at = '', cost = [], slow = 0, v0 = null, jump = 0, last = null, k = 0;
      while (F.ph !== 'done' && k++ < 400) { S.step(1 / 60); cost.push(S.body.state.ms); if (F.ph === 'done') break; const y = sink(); if (y < least) { least = y; at = `${F.t.toFixed(2)} ${F.ph}${F.k} ${low}`; } { const w = `${F.ph}${F.ph === 'up' ? F.k : ''}`; if (y < -0.02 && y < (by[w] || [0])[0]) by[w] = [+y.toFixed(3), low]; }
        if (F.ph === 'down') { let x = 0, z = 0; for (const q of F.d.B) { x += q.velocity.x * q.mass; z += q.velocity.z * q.mass; } const c = Math.hypot(x, z) / F.mass; if (v0 != null) slow = Math.max(slow, (v0 - c) * 60); v0 = c; } if (last) jump = Math.max(jump, Math.hypot(F.P.p.x - last[0], F.P.p.z - last[1]) * 60); last = [F.P.p.x, F.P.p.z]; }
      cost.sort((a, b) => a - b); return { by, made, t: F.t, up: F.ph === 'done', least, at, clip, over: F.over, overAt: F.overAt, slow, jump, mean: cost.reduce((a, b) => a + b, 0) / cost.length, worst: cost[cost.length - 1], second: cost[cost.length - 2] };
    });
    if (alone) { const ok = q.mean < 1 && q.second < 4; console.log(`${ok ? 'ok' : 'FAIL'} the cost of one fall, alone: ${q.mean.toFixed(2)} ms a frame, ${q.worst.toFixed(1)} and ${q.second.toFixed(1)} at worst; the character's build ${q.made.toFixed(1)} ms, once`); if (!ok) fails.push('cost'); continue; }
    const bad = []; if (!q.up || q.t > 2.5) bad.push('not up in 2.5 s'); if (q.least < Math.min(-0.02, q.clip - 0.01)) bad.push('in the ground'); if (q.over > 0.45) bad.push('a joint past its limit'); if (q.slow > 8) bad.push('stopped faster than the ground can'); if (q.jump > v + 1.6) bad.push('a jump');
    console.log(`${bad.length ? 'FAIL' : 'ok'} ${who} at ${v} m/s: up in ${q.t.toFixed(2)} s; lowest skin ${(q.least * 100).toFixed(1)} cm (${q.at}; the run's own ${(q.clip * 100).toFixed(1)}); past a limit ${(q.over * 57.3).toFixed(0)} deg (${q.overAt}); slowed by ${q.slow.toFixed(1)} m/s2 at most; fastest ${q.jump.toFixed(1)} m/s${bad.length ? ': ' + bad.join(', ') : ''} ${JSON.stringify(q.by)}`); fails.push(...bad);
  }
  await p.close();
}

async function film(b) {
  fs.mkdirSync(out, { recursive: true }); const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), t0 = Date.now(), say = m => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${m}`);
  p.on('pageerror', e => console.log('FAIL pageerror', String(e.stack || e).slice(0, 500)));
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ }
    const raf = window.requestAnimationFrame.bind(window), F = window.__fr = { cbs: [], t: 0 }; window.requestAnimationFrame = f => { const d = window.__game && window.__game.dogPlay; if (!(d && d.state.upMs)) return raf(f); F.t = F.t || performance.now(); F.cbs.push(f); return F.cbs.length; }; }, process.env.TIER || 'medium');
  const plain = p.screenshot; const { skip } = require('./draw_skip'); await skip(p, 6); p.screenshot = plain;
  await p.goto(`http://localhost:${PORT}/?dog=1&lang=en#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.dogPlay.state.upMs', null, { timeout: 600000, polling: 200 }); say('the street is up');
  await p.evaluate(() => window.OEDogFirst && OEDogFirst.gone); await p.waitForTimeout(1500);
  if (!await p.evaluate(() => !!window.OEBody)) await p.addScriptTag({ path: process.env.BODY || path.join(__dirname, '../web/game/body.js') });
  await p.evaluate(async () => {
    const g = window.__game, d = g.dogPlay, F = window.__fr, body = window.__body = OEBody.create({ THREE, max: 1 }); await body.load();
    // (laid on after the crowd is posed, taken off before it is posed again: the two calls the game would make itself)
    window.__probe = window.__probe || { frame: o => { window.__cd = o.crowdDraw; } }; // (the crowd's rigs, as game.js hands them to a probe)
    const step = d.step, lens = d.lens, X = window.__x = { t: 0, ms: [] }; let D = 0;
    Object.defineProperty(d, 'peek', { value: () => [0, 3, 0, 0], configurable: true }); // (this lens is not his: who is before him is not seen past)
    Object.defineProperty(d, 'step', { value: (dt, a, b2) => { body.unlay(); D = dt; step(dt, a, b2); if (X.each) X.each(dt); }, configurable: true });
    Object.defineProperty(d, 'lens', { value: dt => { lens(dt); X.ms.push(body.step(D)); body.lay(); if (X.cam) X.cam(dt); }, configurable: true });
    window.__step = (hand, draw, ms) => { let x = 0, y = 0; if (hand) { const a = Math.atan2(hand[0] - g.player.x, hand[1] - g.player.y) - g.cam.yaw; x = Math.sin(a) * hand[2]; y = Math.cos(a) * hand[2]; } g.stick(x, y); window.__draw.all = !!draw; window.__draw.frames = 1; F.t += ms; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t); };
  });
  await p.waitForFunction(() => window.__fr.cbs.length, null, { polling: 50, timeout: 60000 });
  await p.evaluate(() => { document.querySelectorAll('.dog-ui, #g-touch').forEach(e => { e.style.display = 'none'; }); for (let i = 0; i < 150; i++) window.__step(null, false, 1000 / 30); });
  // the puppy out on the crossing, the walk green
  await p.evaluate(() => { const g = window.__game, d = g.dogPlay, J = window.__J = g.junctions.J.find(j => j.scramble && Math.hypot(j.x - g.player.x, j.y - g.player.y) < 90); for (let i = 0; i < 60 * 22; i++) { const o = d.owner, X = g.player, st = d.state; if (!st.mouth) { window.__step([o.x, o.y, Math.hypot(o.x - X.x, o.y - X.y) < 3 ? 0.5 : 1], false, 1000 / 60); if (Math.hypot(o.x - X.x, o.y - X.y) < 1.5) d.mouth(); } else { window.__step([J.x, J.y, 0.9], false, 1000 / 60); if (Math.hypot(J.x - X.x, J.y - X.y) < 4) break; } } });
  say('he is out on the crossing');
  const who = await p.evaluate(() => {
    const g = window.__game, d = g.dogPlay, C = g.crowd, X = window.__x, P = g.player, reg = { goal: { x: 0, y: 0, face: null, pace: 1 }, there: false, push: true }, rigOf = q => { const r = window.__cd && window.__cd.active.get(C.P.indexOf(q)); return r && !r.cold ? r : null; };
    const q = C.enlist(q => { const D = Math.hypot(q.x - P.x, q.y - P.y); return D > 5 && D < 14 && !!rigOf(q); }, P.x, P.y, P.z, 0, reg, true); if (!q) return null;
    const a = Math.atan2(P.x - q.x, P.y - q.y); X.q = q; X.h = a; X.t = 0; X.last = [q.x, q.y]; X.v = [0, 0]; X.fell = 0;
    const me = { rig: rigOf(q), at: () => ({ x: q.rx ?? q.x, y: q.ry ?? q.y, z: q.z, h: q.h }), put: (x, y, h) => { q.x = q.rx = x; q.y = q.ry = y; q.h = h; } };
    X.each = dt => { X.t += dt; const G = reg.goal, x = q.rx ?? q.x, y = q.ry ?? q.y; if (!X.fell) { const v = [(x - X.last[0]) / dt, (y - X.last[1]) / dt]; X.v = [X.v[0] + (v[0] - X.v[0]) * 0.2, X.v[1] + (v[1] - X.v[1]) * 0.2]; X.last = [x, y]; G.x = P.x; G.y = P.y; G.pace = 4.4 / Math.max(0.6, q.speed);
        if (Math.hypot(P.x - x, P.y - y) < 2.5) { X.fell = X.t; X.dir = Math.atan2(X.v[0], X.v[1]); X.F = body0(); } } else if (X.F && X.F.ph !== 'done') { G.x = q.x; G.y = q.y; G.pace = 0.1; } else if (!X.up) { X.up = X.t; } if (X.up && X.t > X.up + 0.35) { G.x = P.x; G.y = P.y; G.pace = 4 / Math.max(0.6, q.speed); } };
    const body0 = () => window.__body.fall(me, { v: X.v, look: () => [P.x, P.y, P.z + 0.3] });
    const c = [q.x, q.y]; X.cam = () => { const x = q.rx ?? q.x, y = q.ry ?? q.y, k = X.fell ? 0.12 : 1; c[0] += (x - c[0]) * k; c[1] += (y - c[1]) * k; const s = X.h + 1.15, D = 2.9, cam = g.camera; cam.up.set(0, 1, 0); cam.position.set(c[0] + Math.sin(s) * D, q.z + 0.6, -(c[1] + Math.cos(s) * D)); cam.lookAt(c[0], q.z + 0.62, -c[1]); if (cam.fov !== 58) { cam.fov = 58; cam.updateProjectionMatrix(); } };
    return me.rig.character;
  });
  if (!who) { console.log('FAIL nobody near enough to run at him'); return ['nobody']; } say(`${who} runs at him`);
  let n = 0; const N = Math.round((+process.env.SECS || 9) * 30);
  for (let i = 0; i < N; i++) {
    await p.evaluate(() => { const X = window.__x, P = window.__game.player; let hand = null; // (he waits for them, darts off to a side as they go for him, and stops to look)
      if (X.fell && X.t < X.fell + 1.1 || X.t > X.fell + 4 && X.fell) { const a = X.fell && X.t < X.fell + 2 ? X.h - 1.9 : X.h - 2.4; hand = [P.x + Math.sin(a) * 5, P.y + Math.cos(a) * 5, 1]; } else if (!X.fell) { const q = X.q; if (Math.hypot(P.x - q.x, P.y - q.y) < 2.9) { const a = X.h - 1.9; hand = [P.x + Math.sin(a) * 5, P.y + Math.cos(a) * 5, 1]; } }
      for (let k = 0; k < 2; k++) window.__step(hand, k === 1, 1000 / 60); });
    await plain.call(p, { path: path.join(out, `f${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90, timeout: 300000 }); if (i % 30 === 0) say(`${i / 30} s filmed`);
  }
  const q = await p.evaluate(() => { const X = window.__x, F = X.F, a = X.ms.slice().sort((x, y) => y - x), on = X.ms.filter(x => x > 0.02); return { fell: X.fell, up: X.up, over: F && F.over, v: Math.hypot(...X.v), mean: on.reduce((x, y) => x + y, 0) / Math.max(1, on.length), worst: a.slice(0, 3) }; });
  say(JSON.stringify(q)); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(out, 'f%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', path.join(out, 'fall.mp4')]); say(path.join(out, 'fall.mp4')); return [];
}

(async () => {
  const b = await chromium.launch({ headless: mode === 'stage' || !process.env.DISPLAY, args: mode === 'stage' ? ['--disable-gpu', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : args });
  const fails = mode === 'stage' ? await stage(b) : await film(b); await b.close(); console.log(fails.length ? `FAIL body_play: ${[...new Set(fails)].join(', ')}` : 'body_play: ok'); process.exit(fails.length ? 1 : 0);
})();
