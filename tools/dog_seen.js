// Is he seen (web/game/dog.js, ?dog=1)? A minute of play: he stands among people, trots, runs straight at them, takes the
// glove and is chased. Five times a second of the game's time two small pictures are taken from the lens as it stands: him alone,
// and him with the street before him; his share seen is the one's pixels over the other's. Held: over 70 % of him in 95 % of the
// pictures, never under 40 % for longer than half a second, and his height in the picture at rest and at a trot 25 to 35 %
// (the middle of the pictures) and never under 18 % at a run. The owner's first words of the toy were that the dog could not be seen.
//   xvfb-run -a node tools/dog_seen.js out_dir [WxH]       SECS=60; BREAK=peek: the counterexample, nobody before him seen past;
//   SCENE=second: the second theft instead, when the street joins in; Q='&hour=..' more of the address; FILM=1: the same minute as out_dir/minute.mp4, 15 pictures a second, and nothing counted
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
  await skip(p, 6);
  const t0 = Date.now(), say = m => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${m}`);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?dog=1&lang=en${process.env.Q || ''}#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.dogPlay.state.upMs', null, { timeout: 600000, polling: 200 });
  say(`ready after ${await p.evaluate(() => window.__game.dogPlay.state.upMs)} ms behind the loader`);
  await p.evaluate(s => { window.__scene = s; }, process.env.SCENE || '');
  await p.evaluate(brk => {
    const F = window.__fr;
    const g = window.__game, d = g.dogPlay, R = g.renderer, H = 240, Wd = Math.round(H * innerWidth / innerHeight), rt = new THREE.WebGLRenderTarget(Wd, H), px = new Uint8Array(Wd * H * 4), flat = new THREE.MeshBasicMaterial({ color: 0xff00ff, toneMapped: false, fog: false });
    if (brk === 'peek') Object.defineProperty(d, 'peek', { get: () => () => [0, 3, 0, 0] });
    window.__step = (hand, draw) => { let x = 0, y = 0; if (hand) { const a = Math.atan2(hand[0] - g.player.x, hand[1] - g.player.y) - g.cam.yaw; x = Math.sin(a) * hand[2]; y = Math.cos(a) * hand[2]; } g.stick(x, y); window.__draw.all = !!draw; window.__draw.frames = 1; F.t += 1000 / 30; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t); };
    const count = () => { R.setRenderTarget(rt); R.setClearColor(0x000000, 1); R.clear(); R.render(g.world, g.camera); R.readRenderTargetPixels(rt, 0, 0, Wd, H, px); let n = 0, y0 = H, y1 = -1; for (let i = 0; i < Wd * H; i++) if (px[i * 4] > 200 && px[i * 4 + 1] < 60 && px[i * 4 + 2] > 200) { n++; const y = i / Wd | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { n, tall: y1 < 0 ? 0 : (y1 - y0 + 1) / H, low: y0 / H }; };
    window.__seen = () => {
      const was = [], D = d.dog.root, bg = g.world.background, sh = R.shadowMap.autoUpdate, on = window.__draw.on; window.__draw.on = true; R.shadowMap.autoUpdate = false; g.world.background = null;
      D.traverse(o => { if (o.isMesh) { was.push([o, o.material, o.visible]); if (/^Akita/.test(o.name)) o.material = flat; else o.visible = false; } });
      if (window.OELens) OELens.peek(...d.peek()); const got = count();
      const hid = g.world.children.filter(c => c !== D && c.visible); for (const c of hid) c.visible = false; const all = count(); for (const c of hid) c.visible = true;
      for (const [o, m, v] of was) { o.material = m; o.visible = v; } R.setRenderTarget(null); g.world.background = bg; R.shadowMap.autoUpdate = sh; window.__draw.on = on;
      const T = d.dog.bone('tongue'), Q = d.dog.bone('tongue_tip'); let eyes = 0; if (T && Q) { const a = new THREE.Vector3(), b = new THREE.Vector3(); d.dog.root.updateMatrixWorld(true); T.getWorldPosition(a); Q.getWorldPosition(b); b.sub(a).normalize(); a.subVectors(g.camera.position, a).normalize(); eyes = a.dot(b) > 0.2 ? 1 : 0; }
      return { eyes, share: all.n ? got.n / all.n : 0, tall: all.tall, low: all.low, v: d.state.v, owner: d.state.owner, intro: d.intro };
    };
  }, process.env.BREAK || '');
  await p.waitForFunction(() => window.__fr.cbs.length, null, { polling: 50, timeout: 60000 });
  const L = []; let shots = 0, worst = null, low = false;
  const still = async n => { for (let k = 0; k < 4; k++) await p.evaluate(() => window.__step(window.__hand, true)); await p.screenshot({ path: path.join(out, `${String(++shots).padStart(2, '0')}-${n}.png`), timeout: 300000 }); };
  const FILM = !!process.env.FILM; let fn = 0;
  for (let i = 0; i < SECS * 5; i++) {
    const q = await p.evaluate(([i, film]) => {
      const g = window.__game, d = g.dogPlay, t = i / 5, M = window.__m = window.__m || {}, X = g.player.x, Y = g.player.y, J = g.junctions.J.find(j => j.scramble && Math.hypot(j.x - X, j.y - Y) < 90), o = d.owner;
      let hand = null; // (0 to 5 the opening; stands; trots and runs at people; 28 the theft and the chase; stands till she has it back, and after her for it)
      const at = () => { if (!M.to || t > M.until || Math.hypot(M.to[0] - X, M.to[1] - Y) < 1) { const P = g.crowd.P.slice(0, g.crowd.active).filter(q => (q.line >= 0 || q.pz) && Math.hypot(q.x - X, q.y - Y) > 3 && Math.hypot(q.x - X, q.y - Y) < 11 && Math.hypot(q.x - J.x, q.y - J.y) < 24); const c = P[(i * 7) % Math.max(1, P.length)]; M.to = c ? [c.x, c.y] : [J.x, J.y]; M.until = t + 2; } return M.to; };
      if (t > 5 && t < 8) hand = [...at(), 1]; else if (t >= 11 && t < 18) hand = [...at(), 0.55]; else if (t >= 18 && t < 28) hand = [...at(), 1];
      else if (t >= 28 && !M.took) { hand = [o.x, o.y, Math.hypot(o.x - X, o.y - Y) < 3 ? 0.5 : 1]; if (Math.hypot(o.x - X, o.y - Y) < 1.5) { d.mouth(); M.took = d.state.mouth ? t : 0; } } else if (M.took && t < M.took + 10) hand = [...at(), 0.9];
      else if (d.state.grabs && !d.state.mouth) { hand = [o.x, o.y, 1]; if (d.state.said && Math.hypot(o.x - X, o.y - Y) < 1.5 && !o.to) d.mouth(); } else if (d.state.grabs) hand = [...at(), 0.9]; // (she has had it back off him: after her for it, and away)
      if (window.__scene === 'second') { // (the second theft: the street joins in; he runs them about, stops in the middle of them, barks, is off, and stands till she has it)
        d.state.thefts = Math.max(1, d.state.thefts); const W = [[0, 0], [11, 5], [2, 11], [-11, 5], [-9, -7], [4, -9]]; M.i = M.i || 0; const w = [J.x + W[M.i][0], J.y + W[M.i][1]]; if (Math.hypot(w[0] - X, w[1] - Y) < 2) M.i = (M.i + 1) % W.length;
        if (t < 5) hand = null; else if (d.state.grabs && !d.state.mouth && t < (M.g = M.g || t) + 4.5) hand = null; else if (!d.state.mouth) { hand = [o.x, o.y, Math.hypot(o.x - X, o.y - Y) < 3 ? 0.6 : 1]; if (Math.hypot(o.x - X, o.y - Y) < 1.5) { d.mouth(); if (d.state.mouth && !M.took) M.took = t; } }
        else if (d.state.grabs) hand = [...w, 0.9]; else { const u = t - M.took; hand = u < 16 || u > 22 && u < 34 ? [...w, 0.9] : null; if (u > 19 && !M.b1) { M.b1 = 1; d.bark(); } if (u > 20.5 && !M.b2) { M.b2 = 1; d.bark(); } }
      }
      window.__hand = hand; if (film) return null; for (let k = 0; k < 6; k++) window.__step(hand, false); return Object.assign(window.__seen(), { t });
    }, [i, FILM]);
    if (FILM) { for (let k = 0; k < 3; k++) { await p.evaluate(() => { window.__step(window.__hand, false); window.__step(window.__hand, true); }); await p.screenshot({ path: path.join(out, `f${String(fn++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88, timeout: 300000 }); } if (i % 50 === 0) say(`${i / 5} s filmed`); continue; }
    L.push(q); if (!worst || q.share < worst.share) { worst = q; }
    if ([2, 9, 16, 24, 48, 75, 125, 160, 215, 280].includes(i) || q.share < 0.35 && !low && (low = true)) await still(`${q.t.toFixed(0)}s-${Math.round(q.share * 100)}`);
  }
  { const s = await p.evaluate(() => { const s = window.__game.dogPlay.state; return { after: s.after || 0, ahead: s.ahead || 0, joined: s.joined || 0, cuts: s.cuts || 0 }; }); if (s.after) { const k = s.ahead / s.after; console.log(`the chase: ${s.joined} joined, ${s.cuts} stepped into his way; ahead of him with their backs to him ${(100 * k).toFixed(0)} % of the time`); if (k > 0.2) fails.push('he seems to chase them'); } }
  if (FILM) { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '15', '-i', path.join(out, 'f%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', path.join(out, 'minute.mp4')]); for (const f of fs.readdirSync(out)) if (/^f\d{5}\.jpg$/.test(f)) fs.unlinkSync(path.join(out, f)); say('minute.mp4'); await b.close(); return; }
  const n = L.length, ok = L.filter(q => q.share > 0.7).length / n, mid = a => a.length ? a.map(q => q.tall).sort((x, y) => x - y)[a.length >> 1] : NaN; let run = 0, long = 0; for (const q of L) { run = q.share < 0.4 ? run + 0.2 : 0; long = Math.max(long, run); }
  const P = L.filter(q => q.intro >= 4.6), slow = P.filter(q => q.v < 3 && q.owner === 'wait'), fast = P.filter(q => q.v >= 3), least = fast.reduce((m, q) => Math.min(m, q.tall), 1);
  console.log(`dog_seen ${size}: over 70 % of him in ${(100 * ok).toFixed(0)} % of ${n} pictures; the longest under 40 % ${long.toFixed(1)} s; the least ${(100 * worst.share).toFixed(0)} % at ${worst.t.toFixed(1)} s`);
  console.log(`his height in the picture: ${(100 * mid(slow)).toFixed(0)} % at rest and at a trot, ${(100 * mid(fast)).toFixed(0)} % at a run, never under ${(100 * least).toFixed(0)} %`);
  console.log(`his face to the lens in ${(100 * L.filter(q => q.eyes && q.share > 0.6).length / n).toFixed(0)} % of the pictures (${(100 * L.filter(q => q.eyes && q.share > 0.6 && q.intro >= 4.6).length / Math.max(1, P.length)).toFixed(0)} % after the opening)`);
  if (ok < 0.95) fails.push('seen'); if (long > 0.5) fails.push('hidden too long'); if (!(mid(slow) >= 0.25 && mid(slow) <= 0.35)) fails.push('height at rest'); if (least < 0.18) fails.push('height at a run');
  console.log(fails.length ? `dog_seen: FAIL ${fails.join(', ')}` : 'dog_seen: ok'); await b.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
