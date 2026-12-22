// Is he seen (web/game/dog.js, ?dog=1)? A minute of play: he stands among people, trots, runs straight at them, takes the
// glove and is chased. Five times a second of the game's time two small pictures are taken from the lens as it stands: him alone,
// and him with the street before him; his share seen is the one's pixels over the other's. Held: over 70 % of him in 95 % of the
// pictures, never under 40 % for longer than half a second, and his height in the picture at rest and at a trot 25 to 35 %
// (the middle of the pictures) and never under 18 % at a run. The owner's first words of the toy were that the dog could not be seen.
//   xvfb-run -a node tools/dog_seen.js out_dir [WxH]       SECS=60; BREAK=peek: the counterexample, nobody before him seen past;
//   SCENE=second: the second theft instead, when the street joins in; Q='&hour=..' more of the address; FILM=1: the same minute as out_dir/minute.mp4, 20 pictures a second and three steps of 1/60 s a picture, with the first dog's hand-over, Save, Again and the start of the next round, all on the film's clock (its fades and timers too), and nothing counted; FILM=first: 5 s of the first dog, the town's data held back
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { skip } = require('./draw_skip');
const [,, out = '/tmp/dog-seen', size = '1440x900'] = process.argv, [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, SECS = +process.env.SECS || 60;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone }), fails = [];
  p.on('pageerror', e => { fails.push('pageerror'); console.log('FAIL pageerror', String(e.stack || e).slice(0, 400)); });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ }
    // (from the moment the loader goes the clock is ours, or the opening is over before the first picture)
    const raf = window.requestAnimationFrame.bind(window), F = window.__fr = { cbs: [], t: 0 }; window.requestAnimationFrame = f => { const d = window.__game && window.__game.dogPlay; if (!(d && d.state.upMs)) return raf(f); F.t = F.t || performance.now(); F.cbs.push(f); return F.cbs.length; }; }, process.env.TIER || (phone ? 'low' : 'medium'));
  const FILM = process.env.FILM || '';
  if (FILM) {
    // (the first dog is drawn by a worker on a clock of its own: once it is told a step it goes by steps)
    await p.route('**/dogfirst_worker.js', async R => { const q = await R.fetch(); await R.fulfill({ response: q, body: `addEventListener('message', e => { const n = e.data && e.data.__step; if (n == null) return; e.stopImmediatePropagation(); self.__film = true; self.__t = (self.__t ?? performance.now()) + n; const f = self.__next; self.__next = null; if (f) f(); postMessage({ __stepped: 1 }); });\n${(await q.text()).split('performance.now()').join('(self.__t ?? performance.now())').replace('requestAnimationFrame(frame);', 'if (self.__film) self.__next = frame; else requestAnimationFrame(() => { if (self.__film) self.__next = frame; else frame(); });')}` }); });
    if (FILM === 'first') await p.route(u => /\/data\/shibuya\//.test(u.pathname), () => {});
    await p.addInitScript(() => {
      const W = window.Worker; window.Worker = class extends W { constructor(u, o) { super(u, o); if (/dogfirst/.test(String(u))) window.__w = this; } postMessage(m, ...a) { if (m && m.at) super.postMessage({ __step: 0 }); super.postMessage(m, ...a); } }; // (told to hand over, he waits for the film)
      const K = window.__clock = { on: false, t: 0, q: [], n: 0 }, st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window);
      window.setTimeout = (f, ms = 0, ...a) => { const d = window.__game && window.__game.dogPlay; if (d && d.state.upMs) K.on = true; if (!K.on || typeof f !== 'function') return st(f, ms, ...a); const id = 1e9 + ++K.n; K.q.push({ id, at: K.t + (+ms || 0), f: () => f(...a) }); return id; };
      window.clearTimeout = id => { if (id > 1e9) K.q = K.q.filter(x => x.id !== id); else ct(id); };
      K.tick = async ms => { K.on = true; K.t += ms; for (const x of K.q.filter(x => x.at <= K.t)) { K.q = K.q.filter(y => y !== x); x.f(); }
        for (const a of document.getAnimations()) { if (a.__own == null) { a.pause(); a.__own = 0; } else a.__own += ms; const end = a.effect ? a.effect.getComputedTiming().endTime : 0; if (a.__own >= end && Number.isFinite(+end)) a.finish(); else a.currentTime = a.__own; }
        const L = document.getElementById('g-loader'); if (window.__w && L && !L.hidden) { await new Promise(ok => { const h = e => { if (e.data && e.data.__stepped) { window.__w.removeEventListener('message', h); ok(); } }; window.__w.addEventListener('message', h); window.__w.postMessage({ __step: ms }); st(ok, 3000); }); await new Promise(ok => st(ok, 40)); } };
    });
  }
  let fn = 0; const pic = async () => { await p.evaluate(ms => window.__clock.tick(ms), 50); await plain.call(p, { path: path.join(out, `f${String(fn++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88, timeout: 300000 }); };
  const reel = () => { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '20', '-i', path.join(out, 'f%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', path.join(out, 'minute.mp4')]); for (const f of fs.readdirSync(out)) if (/^f\d{5}\.jpg$/.test(f)) fs.unlinkSync(path.join(out, f)); say('minute.mp4'); };
  const plain = p.screenshot; await skip(p, 6); p.screenshot = plain; // (whole() waits for two frames of the page's, which stand still here: __step draws them)
  const t0 = Date.now(), say = m => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${m}`);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?dog=1&lang=en${process.env.Q || ''}#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  if (FILM === 'first') { await p.waitForFunction('window.OEDogFirst && OEDogFirst.first', null, { timeout: 120000, polling: 50 }); await p.waitForTimeout(800); for (let i = 0; i < 100; i++) { if (i === 45) { await p.mouse.move(w / 2, h * 0.45); await p.mouse.down(); await p.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup'))); await p.mouse.up(); } await pic(); } reel(); await b.close(); return; }
  await p.waitForFunction('window.__game && window.__game.dogPlay.state.upMs', null, { timeout: 600000, polling: 200 });
  say(`ready after ${await p.evaluate(() => window.__game.dogPlay.state.upMs)} ms behind the loader`);
  await p.evaluate(s => { window.__scene = s; }, process.env.SCENE || '');
  await p.evaluate(brk => {
    const F = window.__fr;
    const g = window.__game, d = g.dogPlay, R = g.renderer, H = 240, Wd = Math.round(H * innerWidth / innerHeight), rt = new THREE.WebGLRenderTarget(Wd, H), px = new Uint8Array(Wd * H * 4), flat = new THREE.MeshBasicMaterial({ color: 0xff00ff, toneMapped: false, fog: false });
    if (brk === 'peek') Object.defineProperty(d, 'peek', { get: () => () => [0, 3, 0, 0] });
    window.__step = (hand, draw, ms = 1000 / 30) => { let x = 0, y = 0; if (hand) { const a = Math.atan2(hand[0] - g.player.x, hand[1] - g.player.y) - g.cam.yaw; x = Math.sin(a) * hand[2]; y = Math.cos(a) * hand[2]; } g.stick(x, y); window.__draw.all = !!draw || d.caught && !d.photo; window.__draw.frames = 1; F.t += ms; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t); };
    const count = () => { R.setRenderTarget(rt); R.setClearColor(0x000000, 1); R.clear(); R.render(g.world, g.camera); R.readRenderTargetPixels(rt, 0, 0, Wd, H, px); let n = 0, y0 = H, y1 = -1; for (let i = 0; i < Wd * H; i++) if (px[i * 4] > 200 && px[i * 4 + 1] < 60 && px[i * 4 + 2] > 200) { n++; const y = i / Wd | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { n, tall: y1 < 0 ? 0 : (y1 - y0 + 1) / H, low: y0 / H }; };
    window.__seen = () => {
      const was = [], D = d.dog.root, bg = g.world.background, sh = R.shadowMap.autoUpdate, on = window.__draw.on; window.__draw.on = true; R.shadowMap.autoUpdate = false; g.world.background = null;
      D.traverse(o => { if (o.isMesh) { was.push([o, o.material, o.visible]); if (/^Akita/.test(o.name)) o.material = flat; else o.visible = false; } });
      if (window.OELens) OELens.peek(...d.peek()); const got = count();
      const hid = g.world.children.filter(c => c !== D && c.visible); for (const c of hid) c.visible = false; const all = count(); for (const c of hid) c.visible = true;
      for (const [o, m, v] of was) { o.material = m; o.visible = v; } R.setRenderTarget(null); g.world.background = bg; R.shadowMap.autoUpdate = sh; window.__draw.on = on;
      const T = d.dog.bone('tongue'), Q = d.dog.bone('tongue_tip'); let eyes = 0; if (T && Q) { const a = new THREE.Vector3(), b = new THREE.Vector3(); d.dog.root.updateMatrixWorld(true); T.getWorldPosition(a); Q.getWorldPosition(b); b.sub(a).normalize(); a.subVectors(g.camera.position, a).normalize(); eyes = a.dot(b) > 0.2 ? 1 : 0; }
      // (who is before him, and how much of the picture is ground with nobody on it: a ray a cell, against people as upright posts)
      const X = g.player, sn = Math.sin(d.state.h), cs = Math.cos(d.state.h), F = [[X.x, X.y, 0.2, 0.43]]; let before = 0; for (const q of g.crowd.P.slice(0, g.crowd.active)) if (q.line >= 0 || q.pz || q.state === 'reg') { const x = q.rx ?? q.x, y = q.ry ?? q.y, dx = x - X.x, dy = y - X.y, a = dx * sn + dy * cs, r = dx * cs - dy * sn; if (Math.hypot(dx, dy) < 30) F.push([x, y, 0.27, 1.72]); if (a > 0.3 && a < 15 && Math.abs(r) < 2 + a * 0.8) before++; }
      const cam = g.camera.position, C = [cam.x, -cam.z, cam.y - X.z], v = new THREE.Vector3(); let bare = 0; for (let j = 0; j < 14; j++) for (let i = 0; i < 20; i++) { v.set((i + 0.5) / 10 - 1, 1 - (j + 0.5) / 7, 0.5).unproject(g.camera).sub(cam).normalize(); const D = [v.x, -v.z, v.y]; if (D[2] >= -0.004) continue; const T = -C[2] / D[2], h2 = D[0] * D[0] + D[1] * D[1]; let hit = false; for (const [x, y, r, H] of F) { const t = ((x - C[0]) * D[0] + (y - C[1]) * D[1]) / h2; if (t < 0.2 || t > T + 0.4) continue; const z = C[2] + D[2] * t; if (z < H && z > -0.3 && Math.hypot(C[0] + D[0] * t - x, C[1] + D[1] * t - y) < r) { hit = true; break; } } if (!hit) bare++; }
      // (those after him: how many within 5 m, and whether any of one is in the picture)
      const A = d.after ? d.after().map(q => [q[0], q[1]]) : []; let near5 = 0, edge = 0; for (const [x, y] of A) { if (Math.hypot(x - X.x, y - X.y) < 5) near5++; for (const z of [0.4, 1, 1.5]) { v.set(x, X.z + z, -y); const c = v.clone().applyMatrix4(g.camera.matrixWorldInverse); if (c.z > -0.3) continue; v.project(g.camera); if (Math.abs(v.x) < 1 + 0.3 / -c.z && Math.abs(v.y) < 1) edge = 1; } }
      // (is he whole in it: his nose and his tail inside its sides)
      let whole = 1; for (const o of [0.26, -0.22]) { v.set(X.x + sn * o, X.z + 0.25, -(X.y + cs * o)).project(g.camera); if (Math.abs(v.x) > 1) whole = 0; }
      let inLook = 0; if (d.look > 0.9) for (const q of d.ran) { v.set(q.rx ?? q.x, X.z + 1.3, -(q.ry ?? q.y)); const c = v.clone().applyMatrix4(g.camera.matrixWorldInverse); if (c.z > -0.3) continue; v.project(g.camera); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) inLook++; }
      return { look: d.look, inLook, whole, near5, edge, eyes, before, bare: bare / 280, share: all.n ? got.n / all.n : 0, tall: all.tall, low: all.low, v: d.state.v, owner: d.state.owner, intro: d.intro };
    };
  }, process.env.BREAK || '');
  if (FILM) { await p.evaluate(() => { window.__clock.on = true; if (window.OEDogFirst) OEDogFirst.gone.then(() => { window.__gone = 1; }); }); for (let i = 0; i < 60 && !await p.evaluate(() => !window.OEDogFirst || window.__gone); i++) await pic(); say(`the first dog hands over: the loader begins to fade at ${(fn / 20).toFixed(1)} s`); }
  await p.evaluate(() => window.OEDogFirst && OEDogFirst.gone); // (he stands still till the first dog has handed over)
  // (the heads in the photograph that are to be seen: a ball about each, wider than their hair, drawn with the street as it stands, and by itself; half of it or more)
  await p.evaluate(() => { const g = window.__game, R = g.renderer; g.stage = g.stage || document.querySelector('.game-stage'); g.stage.addEventListener('dogphoto', e => {
    const T = THREE, W2 = 960, H2 = Math.round(W2 * innerHeight / innerWidth), rt = new T.WebGLRenderTarget(W2, H2), px = new Uint8Array(W2 * H2 * 4), geo = new T.SphereGeometry(0.17, 14, 10), L = [], v = new T.Vector3(), on = window.__draw.on; window.__draw.on = true;
    for (const [rig, q] of e.detail) { let b = null; if (rig) rig.root.traverse(o => { if (o.isBone && /_Head$/.test(o.name)) b = o; }); if (b) { b.updateWorldMatrix(true, false); b.getWorldPosition(v); v.y += 0.08; } else if (q) v.set(q.rx ?? q.x, q.z + 1.55, -(q.ry ?? q.y)); else continue; const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: new T.Color().setRGB((L.length * 5 + 60) / 255, 0, 1, T.LinearSRGBColorSpace), toneMapped: false, fog: false })); m.position.copy(v); L.push(m); }
    const G = new T.Scene(), take = s => { R.setRenderTarget(rt); R.clear(); R.render(s, g.camera); R.readRenderTargetPixels(rt, 0, 0, W2, H2, px); R.setRenderTarget(null); const n = new Array(L.length).fill(0); for (let i = 0; i < px.length; i += 4) if (px[i + 2] > 250 && px[i + 1] < 3) { const k = Math.round((px[i] - 60) / 5); if (k >= 0 && k < n.length && Math.abs(px[i] - 60 - k * 5) <= 1) n[k]++; } return n; };
    const alone = L.map(m => { G.add(m); const n = take(G).reduce((a, b) => a + b, 0); G.remove(m); return n; }); for (const m of L) g.world.add(m); const n = take(g.world); for (const m of L) g.world.remove(m); window.__draw.on = on; rt.dispose();
    window.__heads = n.map((x, i) => alone[i] > 60 ? x / alone[i] : 0); }); });
  await p.waitForFunction(() => window.__fr.cbs.length, null, { polling: 50, timeout: 60000 });
  const L = []; let shots = 0, worst = null, low = false, looked = 0, photo = 0, rounds = 1, fresh = 0, lent0 = 0; const short = process.env.SCENE === 'short';
  const still = async n => { for (let k = 0; k < 4; k++) await p.evaluate(() => window.__step(window.__hand, true)); await p.screenshot({ path: path.join(out, `${String(++shots).padStart(2, '0')}-${n}.png`), timeout: 300000 }); };
  let shot0 = 0, cue = {}; const tell = async () => { const o = await p.evaluate(most => { const d = window.__game.dogPlay, s = d.state; return { theft: !!s.mouth, all: s.many >= most, caught: d.caught, print: !!d.photo }; }, phone ? 14 : 30); for (const k in o) if (o[k] && !cue[k]) { cue[k] = fn / 20; say(`${k}: ${cue[k].toFixed(1)} s of the film`); if (k === 'print') { const hd = await p.evaluate(() => window.__heads || []); say(`the photograph: ${hd.filter(x => x >= 0.5).length} heads to be seen of ${hd.length}`); } } };
  for (let i = 0; i < SECS * 5; i++) {
    const q = await p.evaluate(([i, film]) => {
      const g = window.__game, d = g.dogPlay, M = window.__m = window.__m || {}, t = i / 5 - (M.at0 ? M.at0 - 2 : 0), X = g.player.x, Y = g.player.y, J = g.junctions.J.find(j => j.scramble && Math.hypot(j.x - X, j.y - Y) < 90), o = d.owner;
      let hand = null; // (0 to 5 the opening; stands; trots and runs at people; 28 the theft and the chase; stands till she has it back, and after her for it)
      const at = () => { if (!M.to || t > M.until || Math.hypot(M.to[0] - X, M.to[1] - Y) < 1) { const P = g.crowd.P.slice(0, g.crowd.active).filter(q => (q.line >= 0 || q.pz) && Math.hypot(q.x - X, q.y - Y) > 3 && Math.hypot(q.x - X, q.y - Y) < 11 && Math.hypot(q.x - J.x, q.y - J.y) < 24); const c = P[(i * 7) % Math.max(1, P.length)]; M.to = c ? [c.x, c.y] : [J.x, J.y]; M.until = t + 2; } return M.to; };
      if (t > 5 && t < 8) hand = [...at(), 1]; else if (t >= 11 && t < 18) hand = [...at(), 0.55]; else if (t >= 18 && t < 28) hand = [...at(), 1];
      else if (t >= 28 && !M.took) { hand = [o.x, o.y, Math.hypot(o.x - X, o.y - Y) < 3 ? 0.5 : 1]; if (Math.hypot(o.x - X, o.y - Y) < 1.5) { d.mouth(); M.took = d.state.mouth ? t : 0; } } else if (M.took && t < M.took + 10) hand = [...at(), 0.9];
      else if (d.state.grabs && !d.state.mouth) { hand = [o.x, o.y, 1]; if (d.state.said && Math.hypot(o.x - X, o.y - Y) < 1.5 && !o.to) d.mouth(); } else if (d.state.grabs) hand = [...at(), 0.9]; // (she has had it back off him: after her for it, and away)
      if (/^(round|short)$/.test(window.__scene)) M.round = true; if (window.__scene === 'short' && M.took) d.state.thefts = 5; // (short: all of them after him at once, 12 s of it)
      // (one round of it: he runs with it till everybody is after him, 50 s, stops, and they have him)
      if (window.__scene === 'second' || M.round) { // (the second theft: the street joins in; he runs them about, stops in the middle of them, barks, is off, and stands till she has it)
        if (!M.round) d.state.thefts = Math.max(1, d.state.thefts); // (through them, as somebody running for it does: every two seconds towards the thickest of the crowd 7 to 22 m off, not back the way he came)
        if (!M.w || t > M.wt || Math.hypot(M.w[0] - X, M.w[1] - Y) < 2) { const Q = g.crowd.P.slice(0, g.crowd.active).filter(q => (q.line >= 0 || q.pz) && Math.hypot(q.x - J.x, q.y - J.y) < 24); let best = null, most = -1; for (const q of Q) { const D = Math.hypot(q.x - X, q.y - Y); if (D < 7 || D > 22) continue; const back = Math.cos(Math.atan2(q.x - X, q.y - Y) - d.state.h), k = Q.filter(r => Math.hypot(r.x - q.x, r.y - q.y) < 4).length + 6 * back; if (k > most) { most = k; best = [q.x, q.y]; } } M.w = !best || Math.hypot(X - J.x, Y - J.y) > 15 ? [J.x, J.y] : best; M.wt = t + 2; } const w = M.w;
        if (t < 5) hand = null; else if (d.state.grabs && !d.state.mouth && t < (M.g = M.g || t) + 4.5) hand = null; else if (!d.state.mouth) { hand = [o.x, o.y, Math.hypot(o.x - X, o.y - Y) < 3 ? 0.6 : 1]; if (Math.hypot(o.x - X, o.y - Y) < 1.5) { d.mouth(); if (d.state.mouth && !M.took) M.took = t; } }
        else if (d.state.grabs) hand = [...w, 0.9]; else if (M.round) hand = t - M.took < (window.__scene === 'short' ? 12 : 70) ? [...w, 0.95] : null; else { const u = t - M.took; hand = u < 16 || u > 22 && u < 34 ? [...w, 0.9] : null; if (u > 19 && !M.b1) { M.b1 = 1; d.bark(); } if (u > 20.5 && !M.b2) { M.b2 = 1; d.bark(); } }
      }
      if (hand && d.look > 0.02) hand = [X + Math.sin(d.state.h) * 6, Y + Math.cos(d.state.h) * 6, 0.95]; // (the lens before him: nobody aims by it, the stick is held as it was)
      window.__hand = hand; if (film) return null; for (let k = 0; k < 6; k++) window.__step(hand, false); return Object.assign(window.__seen(), { t: i / 5 });
    }, [i, !!FILM]);
    if (FILM) {
      for (let k = 0; k < 4; k++) { await p.evaluate(() => { for (let n = 0; n < 3; n++) window.__step(window.__hand, n === 2, 1000 / 60); }); await pic(); } await tell(); if (i % 50 === 0) say(`${i / 5} s filmed`);
      if (cue.print && !shot0) shot0 = i;
      if (shot0 && i === shot0 + 15) { const down = p.waitForEvent('download', { timeout: 30000 }).catch(() => null); await p.evaluate(() => document.querySelector('.dog-ui .shot [data-k=save]').click()); say(`Save at ${(fn / 20).toFixed(1)} s: ${await down.then(f => f && f.suggestedFilename())}`); }
      if (shot0 && i === shot0 + 20) { await p.evaluate(() => document.querySelector('.dog-ui .shot [data-k=again]').click()); await p.evaluate(t => { window.__m = { at0: t }; }, i / 5); say(`Again at ${(fn / 20).toFixed(1)} s`); }
      if (shot0 && i > shot0 + 60) break; continue;
    }
    if (i === 10) lent0 = await p.evaluate(() => window.__game.crowd.P.slice(0, window.__game.crowd.active).filter(x => x.state === 'reg').length); // (the street's own, lent to others before he has done anything)
    if (fresh && q.t > fresh) { fresh = 0; const o = await p.evaluate(() => { const g = window.__game, d = g.dogPlay, P = g.crowd.P.slice(0, g.crowd.active), s = d.state; return { lent: P.filter(x => x.state === 'reg').length, cards: document.querySelectorAll('.dog-ui .shot').length, caught: d.caught, ran: d.ran.length, thefts: s.thefts, mouth: s.mouth, many: s.many, held: !!d.owner.rig.hold, ended: document.querySelector('.dog-end') ? 1 : 0, wait: document.querySelector('.dog-wait') ? 1 : 0, goal: document.querySelector('.dog-ui #g-story-goal span').textContent }; });
      console.log(`left of the last round 2.6 s after Again: ${JSON.stringify(o)}; lent before the first: ${lent0}`); if (o.lent > lent0 || o.cards || o.caught || o.ran || o.thefts || o.mouth || o.held || o.ended || o.wait || /\d/.test(o.goal)) fails.push('something left of the last round'); }
    if (q.look > 0.9) { if (!(q.inLook <= looked)) { looked = q.inLook; await still(`look-${q.inLook}`); } } else looked = 0;
    if (!photo) { const u = await p.evaluate(() => { const c = window.__game.dogPlay.photo; return c ? c.toDataURL('image/png') : null; }); if (u) { photo = q.t; const hd = await p.evaluate(() => window.__heads || []); const seen = hd.filter(x => x >= 0.5).length; console.log(`the photograph: ${seen} heads to be seen of ${hd.length}`); if (seen < (phone ? 9 : 18)) fails.push('too few heads in the photograph'); fs.writeFileSync(path.join(out, `photo${rounds}.png`), Buffer.from(u.split(',')[1], 'base64')); await still('card'); } }
    else if (q.t > photo + 1 && rounds >= +(process.env.ROUNDS || 1) && short) break;
    else if (rounds < +(process.env.ROUNDS || 1) && q.t > photo + 1) {
      const down = p.waitForEvent('download', { timeout: 30000 }).catch(() => null); await p.click('.dog-ui .shot [data-k=save]'); const f = await down, size = f ? fs.statSync(await f.path()).size : 0; if (size < 50000) fails.push('Save saved nothing');
      rounds++; photo = 0; await p.click('.dog-ui .shot [data-k=again]'); fresh = q.t + 2.6; console.log(`round ${rounds - 1}: the photograph saved, ${f && f.suggestedFilename()}, ${(size / 1024).toFixed(0)} kB`); await p.evaluate(t => { window.__m = { at0: t }; }, q.t); }
    L.push(q); if (!worst || q.share < worst.share) { worst = q; }
    if ((process.env.EVERY ? i % process.env.EVERY === 0 : [2, 9, 16, 24, 48, 75, 125, 160, 215, 280].includes(i)) || q.share < 0.35 && !low && (low = true)) await still(`${q.t.toFixed(0)}s-${Math.round(q.share * 100)}`);
  }
  { const s = await p.evaluate(() => { const s = window.__game.dogPlay.state; return { after: s.after || 0, ahead: s.ahead || 0, joined: s.joined || 0, cuts: s.cuts || 0 }; }); if (s.after) { const k = s.ahead / s.after; console.log(`the chase: ${s.joined} joined, ${s.cuts} stepped into his way; ahead of him with their backs to him ${(100 * k).toFixed(0)} % of the time`); if (k > 0.2) fails.push('he seems to chase them'); } }
  if (FILM) { reel(); await b.close(); return; }
  const n = L.length, ok = L.filter(q => q.share > 0.7).length / n, mid = a => a.length ? a.map(q => q.tall).sort((x, y) => x - y)[a.length >> 1] : NaN; let run = 0, long = 0; for (const q of L) { run = q.share < 0.4 ? run + 0.2 : 0; long = Math.max(long, run); }
  const P = L.filter(q => q.intro >= 4.6), slow = P.filter(q => q.v < 3 && q.owner === 'wait'), fast = P.filter(q => q.v >= 3), least = fast.reduce((m, q) => Math.min(m, q.tall), 1);
  console.log(`dog_seen ${size}: over 70 % of him in ${(100 * ok).toFixed(0)} % of ${n} pictures; the longest under 40 % ${long.toFixed(1)} s; the least ${(100 * worst.share).toFixed(0)} % at ${worst.t.toFixed(1)} s`);
  console.log(`his height in the picture: ${(100 * mid(slow)).toFixed(0)} % at rest and at a trot, ${(100 * mid(fast)).toFixed(0)} % at a run, never under ${(100 * least).toFixed(0)} %`);
  console.log(`his face to the lens in ${(100 * L.filter(q => q.eyes && q.share > 0.6).length / n).toFixed(0)} % of the pictures (${(100 * L.filter(q => q.eyes && q.share > 0.6 && q.intro >= 4.6).length / Math.max(1, P.length)).toFixed(0)} % after the opening)`);
  { const k = L.filter(q => q.look > 0.9).sort((x, y) => x.inLook - y.inLook); if (k.length) console.log(`looked back at: ${k[k.length - 1].inLook} of those after him in the picture at the most, ${k[k.length >> 1].inLook} in the middle one of ${k.length}; the photograph at ${photo} s, ${JSON.stringify(await p.evaluate(() => window.__game.dogPlay.state.group || null), null, 1)}`); }
  { const R = P.filter(q => q.v > 3 && q.owner !== 'wait'); if (R.length) console.log(`running with it: 12 people or more within 15 m before him in ${(100 * R.filter(q => q.before >= 12).length / R.length).toFixed(0)} % of the pictures (${mid(R.map(q => ({ tall: q.before })))} in the middle one); two or more after him within 5 m ${(100 * R.filter(q => q.near5 >= 2).length / R.length).toFixed(0)} %, some of one in the picture ${(100 * R.filter(q => q.edge).length / R.length).toFixed(0)} %; ground with nobody on it ${(100 * mid(R.map(q => ({ tall: q.bare })))).toFixed(0)} % of the frame; ${await p.evaluate(() => { const s = window.__game.dogPlay.state; return `${s.startled || 0} startled, ${s.filmed || 0} took his picture`; })}; against a leg ${(await p.evaluate(() => window.__game.dogPlay.state.brushed)).toFixed(1)} s`); }
  { const w = L.filter(q => q.whole).length / n; console.log(`whole in the picture, nose to tail, in ${(100 * w).toFixed(0)} % of the pictures`); if (w < 0.97) fails.push('cut by the side of the picture'); }
  if (ok < 0.95) fails.push('seen'); if (long > 0.5) fails.push('hidden too long'); if (!short && !(mid(slow) >= 0.25 && mid(slow) <= 0.35)) fails.push('height at rest'); if (least < 0.18) fails.push('height at a run');
  console.log(fails.length ? `dog_seen: FAIL ${fails.join(', ')}` : 'dog_seen: ok'); await b.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
