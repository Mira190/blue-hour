// Does it matter what the player does? Three hands play the dog's round (?dog=1, web/game/dog.js hunt) and it is counted how long each lasts:
//   straight  the stick held as it was; turn  a sharp turn when somebody in the picture gets down to go for him, a quarter of a second after it
//   begins, as a hand does; random  a new way every now and then, whatever they do.
//   person  as turn, and 0.35 to 0.6 s after it begins, away from whoever it is, and not at all one time in eight.
// Of every lunge at the person: is whoever goes for him in the middle of the picture, and not behind somebody, to half a second after they have missed (tools/dog_look.js).
// SHOTS=dir: one round, its first lunge turned out of and the next let come, a still every EVERY=4 frames from the theft to the photograph.
// PLACES=10: he is caught beside walls, in corners and beside posts, that many of them, and asked of each: the lens never over 35 degrees, whoever has him seen with
// their face to it, no post over anybody in the picture, nobody in a wall. OUT=dir: a print of each.
// A frame each 1/60 s and one in 45 drawn. The three have to be clearly apart, or the player's hands do not matter.
//   xvfb-run -a node tools/dog_hands.js [WxH=960x600]     N=5 rounds a hand; ONLY=turn one hand; MAX=60 seconds a round; TIER=; PORT=;
//   BREAK=never: a lunge that never catches (tools/mutants would have it so): the check has to fail
'use strict';
const { chromium } = require('playwright');
const { skip } = require('./draw_skip'), look = require('./dog_look'), fs = require('fs'), path = require('path');
const [,, size = '960x600'] = process.argv, [w, h] = size.split('x').map(Number), phone = w < h, N = +process.env.N || 5, MAX = +process.env.MAX || 60;
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone }), fails = [];
  p.on('console', m => { if (/error|warning/.test(m.type()) && /^dog/.test(m.text())) { fails.push('an error behind the loader'); console.log('FAIL console', m.text().slice(0, 400)); } });
  p.on('pageerror', e => { fails.push('pageerror'); console.log('FAIL pageerror', String(e.stack || e).slice(0, 400)); });
  await p.addInitScript(() => { const w = console.warn; console.warn = (...a) => w(...a.map(q => (q && q.stack) || q)); });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ }
    const raf = window.requestAnimationFrame.bind(window), F = window.__fr = { cbs: [], t: 0 }; window.requestAnimationFrame = f => { const d = window.__game && window.__game.dogPlay; if (!(d && d.state.upMs)) return raf(f); F.t = F.t || performance.now(); F.cbs.push(f); return F.cbs.length; }; }, process.env.TIER || (phone ? 'low' : 'medium'));
  const plain = p.screenshot; await skip(p, 1e9); p.screenshot = plain;
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?dog=1&lang=en#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.dogPlay.state.upMs', null, { timeout: 600000, polling: 200 });
  await p.evaluate(() => window.OEDogFirst && OEDogFirst.gone);
  await p.waitForFunction(() => window.__fr.cbs.length, null, { polling: 50, timeout: 60000 });
  await p.evaluate(`window.__look = (${look})()`);
  await p.evaluate(brk => {
    const g = window.__game, F = window.__fr, D = window.__draw; window.__rnd = 1;
    Math.random = () => { let t = window.__rnd = window.__rnd + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const go = (a, m) => { if (a == null) g.stick(0, 0); else { const r = a - g.cam.yaw; g.stick(Math.sin(r) * m, Math.cos(r) * m); } D.all = window.__force || (window.__n = (window.__n || 0) + 1) % 45 === 0; D.frames = 1; D.on = D.all; F.t += 1000 / 60; // (one in 45 is drawn: whoever comes near is a whole person only once drawn, and only a whole person goes for him)
      const q = F.cbs; F.cbs = []; for (const f of q) f(F.t); };
    const ang = a => Math.atan2(Math.sin(a), Math.cos(a)); const LOOK = window.__look;
    // a piece of a round, a second or so at a time, so that the page's own tasks are let in
    window.__play = (hand, n, shots) => {
      const d = g.dogPlay, s = d.state, X = d.player, R = window.__r, J = window.__J || (window.__J = g.junctions.J.find(j => j.scramble && Math.hypot(j.x - X.x, j.y - X.y) < 90));
      for (let i = 0; i < n; i++) {
        R.t += 1 / 60; if (brk === 'never' && d.hunts.length) for (const h of d.hunts) if (h.ph === 'dash') h.T = Math.min(h.T, 0.02);
        if (R.L) for (const o of R.L) if (o.h) { // (each lunge, a frame at a time)
          const h = o.h, r = d.rigOf(h.p); o.ph = h.ph; if (h.ph === 'dash' || h.ph === 'leap') o.went = o.went ?? o.t; if (h.p.state !== 'reg') o.lost = h.p.state; if (/past|fall/.test(h.ph)) o.after = (o.after || 0) + 1 / 60; if ((o.after || 0) > 0.5 || !d.hunts.includes(h)) { o.h = null; continue; } if (!r) continue;
          o.t += 1 / 60; if (h.ph === 'wind') o.wind = o.t; if ((o.k = (o.k || 0) + 1) % 3 && !shots) continue; const q = LOOK.seen(h.p, r); o.n++; if (o.D0 == null) o.D0 = q.D; if (q.x < 0.8) o.in++; if (q.hid <= 0.34) o.free++; else { o.by = o.by || {}; o.by[q.who] = (o.by[q.who] || 0) + 1; } o.x = Math.max(o.x || 0, q.x); o.hid = Math.max(o.hid || 0, q.hid); o.now = q; if (q.x >= 0.8 && (o.bad = o.bad || []).length < 4 && o.n % 3 === 0) o.bad.push(`${h.ph}${o.t.toFixed(1)} D${q.D.toFixed(1)} x${q.x.toFixed(1)} lens ${s.lens.map(v => v.toFixed(1))} he ${s.h.toFixed(1)}`);
        }
        if (R.L) for (const h of d.hunts) if (h.ph === 'wind' && !h.looked) { h.looked = 1; R.L.push({ h, t: 0, n: 0, in: 0, free: 0 }); }
        if (d.caught && !shots) return Object.assign(R, { over: true, by: s.caughtAt });
        if (d.caught) { go(null); continue; }
        if (!s.mouth) { if (d.intro >= 2.5) { R.ctl = R.ctl ?? R.t; const o = d.glove.position; go(Math.atan2(o.x - X.x, -o.z - X.y), 1); } else go(null); R.a = s.h; continue; }
        R.took = R.took ?? R.t; R.run += 1 / 60; const home = Math.atan2(J.x - X.x, J.y - X.y), far = Math.hypot(J.x - X.x, J.y - X.y);
        const H = d.hunts.filter(h => h.ph === 'wind' || h.ph === 'dash'); if (H.length && R.first == null) R.first = R.t; if (H.length) R.gap = 0; else R.gap += 1 / 60; R.dry = Math.max(R.dry, R.gap); R.n = (R.n || 0) + 1; if (R.gap > 4) R.long = (R.long || 0) + 1; if (Math.round(R.gap * 60) % 30 === 0 && R.gap > 2.9) (R.why = R.why || []).push(`${R.gap.toFixed(1)}: v ${s.v.toFixed(1)}, ` + d.hunts.map(h => { const x = h.p.x - X.x, y = h.p.y - X.y; return `${h.ph} ${(x * Math.sin(s.h) + y * Math.cos(s.h)).toFixed(1)} ahead ${(x * Math.cos(s.h) - y * Math.sin(s.h)).toFixed(1)} right ${d.why(h.p)}`; }).join('; '));
        if (hand === 'straight') { if (R.t - R.took < 0.02) R.a = home; }
        else if (hand === 'random') { if ((R.next -= 1 / 60) < 0) { R.next = 0.5 + Math.random() * 0.9; R.a = far > 13 ? home + (Math.random() - 0.5) : R.a + (Math.random() - 0.5) * 4; } }
        else if (hand === 'person') {
          for (const h of H) if (h.seen0 == null && h.ph === 'wind') h.seen0 = Math.random() < 0.125 ? 9 : 0.35 + Math.random() * 0.25; if (R.only && (d.state.lunges || 0) - R.l0 > R.only) for (const h of H) h.seen0 = 9;
          const h = H.find(h => h.seen0 < 9 && (h.held0 = (h.held0 || 0) + 1 / 60) > h.seen0);
          if (h && !(R.turn > 0.25)) { h.seen0 = 9; const to = Math.atan2(h.p.x - X.x, h.p.y - X.y); R.turn = 0.75; R.a = s.h + (ang(to - s.h) > 0 ? -1 : 1) * 1.7; }
          if (R.turn > 0) R.turn -= 1 / 60; else if (far > 11) R.a = home; else R.a += 0.25 / 60;
        } else {
          const h = H.find(h => !h.seen0 && h.ph === 'wind' && h.t > 0.25); // (a hand is a quarter of a second behind the eye)
          if (h && !(R.turn > 0.25)) { h.seen0 = 1; const to = Math.atan2(h.p.x - X.x, h.p.y - X.y), side = ang(to - s.h) > 0 ? -1 : 1; R.turn = 0.75; R.a = s.h + side * 1.7; }
          if (R.turn > 0) R.turn -= 1 / 60; else if (far > 11) R.a = home; else R.a += 0.25 / 60;
        }
        go(R.a, 1);
      }
      return R;
    };
  }, process.env.BREAK || '');
  const why = () => p.evaluate(() => { const g = window.__game, d = g.dogPlay, X = d.player, s = d.state, J = window.__J, P = g.crowd.P.slice(0, g.crowd.active), n = r => P.filter(q => Math.hypot(q.x - X.x, q.y - X.y) < r); const by = {}; for (const q of n(12)) { const k = `${q.state}${q.pz ? '/' + q.ph : ''}${q.g ? '' : ''}`; by[k] = (by[k] || 0) + 1; } return JSON.stringify({ owner: s.owner, mouth: s.mouth, v: +s.v.toFixed(1), held: s.held, from: +Math.hypot(X.x - J.x, X.y - J.y).toFixed(0), n12: n(12).length, by, sees: n(6).length, act: (() => { const A = window.__game.crowdDraw && window.__game.crowdDraw.active; if (!A) return '?'; let c = 0, o = 0; for (const r of A.values()) r.cold ? c++ : o++; return `${o} whole, ${c} cold`; })(), facing: +(g.cam.yaw - s.h).toFixed(1), lunges: s.lunges, brought: s.brought || 0, at: [X.x, X.y, X.z].map(v => +v.toFixed(1)), round: [0, 1.57, 3.14, -1.57].map(a => { const w = g.nav.walk(X.x + Math.sin(a) * 8, X.y + Math.cos(a) * 8, X.z, true); return w.ok ? +(w.z - X.z).toFixed(1) : 'no'; }), free: g.crowd.P.slice(0, g.crowd.active).filter(q => q.state === 'walk' && !q.reg && q.line >= 0).length, light: J.ph + J.st + J.t.toFixed(0), hunts: d.hunts.map(h => { const x = h.p.x - X.x, y = h.p.y - X.y; return `${h.ph} ${h.t.toFixed(1)} s, ${Math.hypot(x, y).toFixed(1)} m, ${(h.p.z - X.z).toFixed(1)} up, ${d.why(h.p)}, ${h.p.v.toFixed(1)} m/s for ${Math.hypot(h.reg.goal.x - h.p.x, h.reg.goal.y - h.p.y).toFixed(1)}`; }), many: s.many }); });
  if (process.env.HUNT) await p.evaluate(q => Object.assign(window.__game.dogPlay.HUNT, JSON.parse(q)), process.env.HUNT); // (other numbers to try: HUNT='{"bend":1}')
  if (process.env.SHOTS) {
    await p.evaluate(() => addEventListener('dogphoto', () => { window.__draw.on = true; }, true)); // (the photograph is taken in the frame after it is asked for by this: drawn, whichever frame that is)
    const dir = process.env.SHOTS, EVERY = +process.env.EVERY || 4, FROM = +process.env.FROM || 0; fs.mkdirSync(dir, { recursive: true }); let k = 0, last = 0;
    await p.evaluate(([seed, only]) => { window.__rnd = seed; window.__r = { t: 0, run: 0, next: 0, turn: 0, gap: 0, dry: 0, L: [], only, l0: window.__game.dogPlay.state.lunges || 0 }; }, [+process.env.SEED || 7, +process.env.DODGE || 1]);
    for (let i = 0; i < 1500 && last < (+process.env.AFTER || 60) / EVERY; i++) {
      const q = await p.evaluate(([n, from]) => {
        const d = window.__game.dogPlay, R = window.__r, L = window.__look; window.__play('person', n - 2, true); const o = R.L.find(o => o.h), on = d.hunts.length || d.caught || R.took != null && R.t - R.took < 0; window.__force = !!(o || d.caught) && R.run >= from; window.__play('person', 2, true); window.__force = false; /* (two: a phone's tier draws every other one) */
        const by = d.state.by, r = by && d.rigOf(by.p), c = d.caught && r; return { on: !!(o || d.caught) && R.run >= from, t: R.run, ph: d.hunts.map(h => h.ph).join('+'), o: o && o.now, caught: d.caught, hands: c && L.hands(r), legs: c && L.legs(r), inside: d.caught ? L.inside() : null, v: d.state.v, photo: !!d.photo }; }, [EVERY, FROM]);
      if (q.on) { const f = `${String(k++).padStart(4, '0')}.jpg`; await p.screenshot({ path: path.join(dir, f), type: 'jpeg', quality: 85 }); console.log(f, `${q.t.toFixed(2)} s`, q.ph, q.o ? `D ${q.o.D.toFixed(1)} x ${q.o.x.toFixed(2)} hid ${q.o.hid.toFixed(2)} head ${q.o.top.toFixed(2)} hips ${q.o.low.toFixed(2)}` : '', q.caught ? `caught; hands ${q.hands} knees and ankles ${q.legs} in him ${JSON.stringify(q.inside)}` : ''); }
      if (q.caught) last++; if (q.photo) break;
    }
    await b.close(); return;
  }
  const T0 = Date.now(); console.log(`the street is up after ${process.uptime().toFixed(0)} s`);
  if (process.env.PLACES) {
    const dir = process.env.OUT, want = +process.env.PLACES; if (dir) fs.mkdirSync(dir, { recursive: true });
    await p.evaluate(() => { window.__game.dogPlay.HUNT.learn = 0; addEventListener('dogphoto', () => { window.__draw.on = true; }, true); });
    const spots = await p.evaluate(want => { // (free ground with a wall within a metre on one side, on two, or a post within one)
      const g = window.__game, n = g.nav, J = g.junctions.J.find(j => j.scramble && Math.hypot(j.x - g.player.x, j.y - g.player.y) < 90), z0 = g.player.z, by = { wall: [], corner: [], post: [] };
      for (let r = 10; r < 46; r += 0.7) for (let k = 0; k < 90; k++) { const a = k * 0.0698 + r, x = J.x + Math.sin(a) * r, y = J.y + Math.cos(a) * r, w = n.walk(x, y, z0, true); if (!w.ok || Math.abs(w.z - z0) > 1.5) continue; const q = [0, 1, 2, 3].map(i => { const s = Math.sin(i * 1.571), c = Math.cos(i * 1.571), m = n.slide(x, y, w.z, s, c); return Math.hypot(m.x - x, m.y - y) < 0.7; }), c = q.filter(Boolean).length; let post = 0, over = 0; g.posts.near(x, y, 1.1, o => { const d = Math.hypot(o.x - x, o.y - y) - o.r; if (d < 0.35) over = 1; else if (d < 0.9 && !o.soft && o.kind !== 'npc' && o.kind !== 'story') post = 1; }, w.z);
        if (over) continue; const kind = c === 2 && (q[0] || q[2]) && (q[1] || q[3]) ? 'corner' : post && c < 2 ? 'post' : c === 1 ? 'wall' : ''; if (kind && by[kind].every(o => Math.hypot(o[0] - x, o[1] - y) > 9)) by[kind].push([x, y, w.z, kind]); }
      const L = []; for (let i = 0; L.length < want && i < 30; i++) for (const k of ['corner', 'post', 'wall']) if (by[k][i] && L.length < want) L.push(by[k][i]); return L; }, want);
    if (process.env.CUT) { let k = 0; await p.exposeFunction('__still', async t => { await p.screenshot({ path: path.join(dir, `cut${String(k++).padStart(3, '0')}-${t.toFixed(2)}.jpg`), type: 'jpeg', quality: 85 }); }); } // (CUT=1: every third frame of the second and a half after each catch as well)
    let bad = 0;
    for (const [i, spot] of spots.entries()) {
      await p.evaluate(seed => { window.__rnd = seed; window.__r = { t: 0, run: 0, next: 0, turn: 0, gap: 0, dry: 0, L: [] }; }, i * 7919 + 5);
      const q = await p.evaluate(async ([x, y, z]) => {
        const g = window.__game, d = g.dogPlay, F = window.__fr, K = window.__look, T = window.THREE, still = window.__still, v = new T.Vector3(), C = { n: 0, off: 0, tilt: 0, steep: 0, worst: 0, t: 0 }; for (let i = 0; i < 900 && !d.state.mouth; i++) { window.__play('straight', 1); if (i % 10 === 0) await new Promise(ok => setTimeout(ok, 0)); } if (!d.state.mouth) return { why: 'no glove' };
        addEventListener('dogphoto', () => { const h = d.state.by, r = d.rigOf(h.p), P = d.player; // (as the picture is taken)
              const c = g.camera; c.updateMatrixWorld(); const L = [c.position.x, -c.position.z], b = r.stance.bones.Head, H = b.getWorldPosition(new T.Vector3()), f = new T.Vector3(0, 0, 1).applyQuaternion(r.stance.face(new T.Quaternion())), to = c.position.clone().sub(H).normalize(), s = H.clone().project(c); C.face = +(Math.acos(Math.min(1, f.dot(to))) * 57.3).toFixed(0); C.head = [+s.x.toFixed(2), +s.y.toFixed(2)]; C.clear = +g.nav.clearFraction(c.position.clone(), H).toFixed(2);
              const E = [...d.end.at.keys()].map(q => q.p), all = E.map(q => [q.rx ?? q.x, q.ry ?? q.y]).concat([[d.owner.x, d.owner.y]]); C.people = all.length; C.inWall = E.filter(q => { const u = d.rigOf(q); if (!u || !u.root.visible) return false; const w = g.nav.walk(q.x, q.y, q.z, true), m = g.nav.slide(q.x, q.y, q.z, 0.01, 0); const by = Math.hypot(m.x - q.x, m.y - q.y); if (w.ok && by <= 0.25) return false; (C.who = C.who || []).push(`${q.x.toFixed(1)},${q.y.toFixed(1)}: ${w.ok ? '' : w.why} pushed ${by.toFixed(2)} m, ${g.carBoxes && g.carBoxes(q.x, q.y, 3).some(b => b.hl && Math.hypot(b.x - q.x, b.y - q.y) < b.hl + 0.6) ? 'by a car' : ''} place ${d.free(q.x, q.y) ? 'free' : 'not free'}, ${g.nav.posts ? '' : ''}post ${(() => { let n = 9; g.posts.near(q.x, q.y, 1, o => { n = Math.min(n, Math.hypot(o.x - q.x, o.y - q.y) - o.r); }); return n.toFixed(2); })()}`); return true; }).length;
              const seen = []; g.posts.near(P.x, P.y, 7, o => { if (!o.soft && o.kind !== 'npc' && o.kind !== 'story') seen.push(o); }, P.z); C.posts = seen.filter(o => all.some(([ax, ay]) => { const a = ax - L[0], b = ay - L[1], l = Math.hypot(a, b), u = ((o.x - L[0]) * a + (o.y - L[1]) * b) / l; if (u < 0.05 || u > l - 0.2) return false; const w = W => v.set(W[0], P.z + 1, -W[1]).project(c); const q = w([ax, ay]); return Math.abs(q.x) < 1 && Math.abs((o.x - L[0]) * b - (o.y - L[1]) * a) / l < o.r + 0.15 * u / l; })).length; C.bent = +h.deep.toFixed(2); C.near = +h.short.toFixed(2); C.at = d.state.group.t; }, { capture: true, once: true });
        Object.assign(d.player, { x, y, z }); d.state.vx = d.state.vy = 0;
        for (let i = 0; i < 2400 && !d.photo; i++) {
          if (still && d.caught && d.end.T < 1.4 && i % 3 === 0) await still(d.end.T);
          g.stick(0, 0); const D = window.__draw; D.all = i % 45 === 0 || still && d.caught && d.end.T < 1.4 && i % 3 > 0; D.frames = 1; D.on = D.all; F.t += 1000 / 60; const X0 = d.player.x, Y0 = d.player.y, held = d.caught, q = F.cbs; F.cbs = []; for (const f of q) f(F.t); C.t = i / 60;
          if (held && Math.hypot(d.player.x - X0, d.player.y - Y0) > 0.3) { await new Promise(ok => setTimeout(ok, 500)); C.white = +(+getComputedStyle(document.querySelector('.dog-ui .white')).opacity).toFixed(2); } // (the white over the cut, half a second of the wall after it and no frame drawn since: a slow page)
          if (!d.caught) { if (Math.hypot(d.player.x - x, d.player.y - y) > 0.4) Object.assign(d.player, { x, y, z }); }
          else if (!d.photo) { const h = d.state.by, r = d.rigOf(h.p), P = d.player; g.camera.getWorldDirection(v); const e = Math.atan2(g.camera.position.y - P.z - 0.22, Math.hypot(g.camera.position.x - P.x, -g.camera.position.z - P.y)) * 57.3; { const lx = g.camera.position.x, ly = -g.camera.position.z, ax = P.x - lx, ay = P.y - ly, L = Math.hypot(ax, ay), hx = (h.p.rx ?? h.p.x) - lx, hy = (h.p.ry ?? h.p.y) - ly, u = (hx * ax + hy * ay) / L; if (u < L - 0.15 && Math.abs(hx * ay - hy * ax) / L < 0.3) C.behind = (C.behind || 0) + 1; } /* (the lens at the back of whoever has him: he is not seen) */ C.n++; if (e > C.tilt) { C.tilt = e; C.tiltAt = d.end.T; } if (e > 36) C.steep++; if (r && i % 3 === 0) { const u = K.hands(r), m = Math.max(u[0], u[1]); C.worst = Math.max(C.worst, m); if (m > 0.15) C.off++; }
          }
          if (i % 10 === 0) await new Promise(ok => setTimeout(ok, 0));
        }
        C.placed = d.state.placed; C.url = d.photo && d.photo.toDataURL('image/jpeg', 0.85); const a = document.querySelector('.dog-ui .shot [data-k=again]'); if (a) a.click(); return C;
      }, spot);
      const f = !q.url || !q.head ? [q.why || 'no photograph'] : [q.steep && 'the lens over him', q.white < 0.7 && `the cut seen bare: white ${q.white} of it`, q.off && 'a hand off him', q.behind > 6 && `hidden by whoever has him for ${(q.behind / 60).toFixed(2)} s`, !(q.face < 75) && 'no face', !(Math.abs(q.head[0]) < 0.9 && Math.abs(q.head[1]) < 0.95) && 'out of the picture', q.clear < 0.97 && 'behind a wall', q.posts && 'a post over somebody', q.inWall && 'somebody in a wall'].filter(Boolean);
      if (f.length) bad++; if (dir && q.url) fs.writeFileSync(path.join(dir, `${String(i).padStart(2, '0')}-${spot[3]}.jpg`), Buffer.from(q.url.split(',')[1], 'base64')); delete q.url; console.log(`${spot[3]} at ${spot.slice(0, 2).map(v => v.toFixed(1))}: ${f.length ? 'FAIL ' + f.join(', ') : 'ok'} ${JSON.stringify(q)}`);
    }
    if (bad) fails.push(`${bad} of ${spots.length} places`); console.log(fails.length ? `dog_hands: FAIL ${fails.join('; ')}` : `dog_hands: ok, ${spots.length} places`); await b.close(); process.exit(fails.length ? 1 : 0);
  }
  const out = {}, all = [], heldAll = [];
  for (const hand of ['straight', 'person', 'turn', 'random']) {
    if (process.env.ONLY && process.env.ONLY !== hand) continue; const L = out[hand] = [];
    for (let k = 0; k < N; k++) {
      await p.evaluate(seed => { window.__rnd = seed; window.__r = { t: 0, run: 0, next: 0, turn: 0, gap: 0, dry: 0, L: [] }; }, k * 7919 + hand.length + (+process.env.SEED0 || 0));
      let r; do r = await p.evaluate(async ([h, n]) => { let r; for (let i = 0; i < 8; i++) { r = window.__play(h, n); if (r.over) break; await new Promise(ok => setTimeout(ok, 0)); } return r; }, [hand, 10]); /* (ten frames at a time, and the page's own tasks between: whoever comes near is made ready in them) */ while (!r.over && r.run < MAX && r.t < MAX + 40);
      const s = await p.evaluate(() => { const d_falls = () => { const b = window.__game.dogPlay.body; return b ? b.state.falls : -1; }; const s = window.__game.dogPlay.state; return { lunges: s.lunges || 0, missed: s.missed || 0, near: s.near || 0, falls: d_falls(), shied: s.shied || 0 }; });
      if (hand === 'person') all.push(...r.L.filter(o => o.n > 6)); L.push(Object.assign(r, { missed: s.missed })); console.log(`${hand} ${k + 1}: ${r.over ? 'caught' : 'still free'} after ${r.run.toFixed(1)} s, ${s.missed} missed him; the glove ${(r.took - r.ctl).toFixed(1)} s after the first control, the first lunge ${r.first == null ? '-' : (r.first - r.took).toFixed(1)} s after the glove, the longest without one ${r.dry.toFixed(1)} s, more than 4 s without in ${(100 * (r.long || 0) / r.n).toFixed(0)} % of the time; ${((Date.now() - T0) / 1000).toFixed(0)} s of the clock; so far ${s.lunges} lunges, ${s.shied} given up, ${s.near} close, ${s.falls} went down`);
      if (r.over && hand !== 'straight') console.log('  how: ' + await p.evaluate(() => JSON.stringify(window.__game.dogPlay.state.how)) + ` the hand had ${(r.turn || 0).toFixed(2)} s of its turn left`);
      if (hand === 'person') { for (const w of r.why || []) console.log('  waiting ' + w); r.L.forEach((o, i) => console.log(`  ${i + 1}: from ${(o.D0 || 0).toFixed(1)} m, ${(o.wind || 0).toFixed(2)} s down before they go, ${o.ph}; in the middle ${(100 * o.in / o.n).toFixed(0)} %, not hidden ${(100 * o.free / o.n).toFixed(0)} % of ${o.n} frames ${o.by ? 'hidden by ' + JSON.stringify(o.by) : ''} ${(o.bad || []).join(' | ')}`)); }
      if (r.dry > 8 && hand !== 'person') for (const w of r.why || []) console.log('  waiting ' + w);
      if (r.dry > 8) console.log('  nobody goes for him: ' + await why());
      // (round again: caught by standing still if he is free yet)
      const held = await p.evaluate(async free => { const d = window.__game.dogPlay, F = window.__fr, K = window.__look, C = { n: 0, off: 0, worst: 0, at: 0, cut: 0, cold: 0, bad: [] }; for (let i = 0; i < 1500 && !(d.photo); i++) { window.__game.stick(0, 0); window.__draw.all = i % 45 === 0; window.__draw.frames = 1; window.__draw.on = window.__draw.all; F.t += 1000 / 60; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t);
        if (d.caught && !d.photo && i % 3 === 0) { const h = d.state.by, r = d.rigOf(h.p), t = (C.n++) / 20; if (!r) C.cold++; else { const u = K.hands(r), m = Math.max(u[0], u[1]); if (m > C.worst) { C.worst = m; C.at = t; } if (m > 0.15) { C.off++; if (C.bad.length < 5 && C.off % 4 === 1) C.bad.push(`${t.toFixed(1)} s ${K.hands(r)} m, ${K.about(h, r)}`); } } if (K.low() < -1) C.cut++; }
        if (i % 10 === 0) await new Promise(ok => setTimeout(ok, 0)); } const a = document.querySelector('.dog-ui .shot [data-k=again]'); if (a) a.click(); return C; }, !r.over); if (held.n) { console.log(`  held to the photograph: ${held.n} looks in ${(held.n / 20).toFixed(1)} s, a hand over 15 cm from him in ${held.off}, the furthest ${(held.worst * 100).toFixed(0)} cm at ${held.at.toFixed(1)} s; not a whole person in ${held.cold}; his feet out of the picture in ${held.cut} ${held.bad.join(' | ')}`); heldAll.push(held); }
      if (await p.evaluate(() => { const s = window.__game.dogPlay.state; return !!s.mouth || window.__game.dogPlay.caught; })) { fails.push(`${hand} ${k + 1}: stood still among them he is not caught, or there was no photograph`); console.log(fails[fails.length - 1], await why()); break; }
    }
    const T = L.map(q => q.over ? q.run : MAX).sort((a, b) => a - b); console.log(`${hand}: they went by at ${await p.evaluate(() => (window.__game.dogPlay.state.passes || []).sort((a, b) => a - b).join(' '))} m`); console.log(`${hand}: ${T.map(x => x.toFixed(0)).join(', ')} s; the middle one ${T[T.length >> 1].toFixed(0)}`);
  }
  { const q = (await p.evaluate(() => window.__game.dogPlay.state.passes || [])).sort((a, b) => a - b), at = k => (q[Math.floor((q.length - 1) * k)] || 0).toFixed(2); console.log(`they went by at ${at(0)}, ${at(0.25)}, ${at(0.5)}, ${at(0.75)}, ${at(1)} m (nearest, a quarter, half, three quarters, furthest of ${q.length}); ${await p.evaluate(() => window.__game.dogPlay.state.near || 0)} of them close`); }
  if (all.length) { const ok = all.filter(o => o.in >= o.n * 0.95 && o.free >= o.n * 0.95).length, a = all.filter(o => o.in >= o.n * 0.95).length; console.log(`of ${all.length} lunges ${ok} were in the middle of the picture, and no more than a third hidden, in 95 % of their frames (${(100 * ok / all.length).toFixed(0)} %); in the middle ${a}`); if (ok < 0.9 * all.length) fails.push('a lunge where he is not looking'); }
  if (heldAll.some(q => q.off + q.cold > q.n * 0.02)) fails.push('caught, and no hands on him');
  const T = k => (out[k] || []).map(q => q.over ? q.run : MAX), mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  if (out.straight && T('straight').some(x => x > 15)) fails.push('held straight he is not caught within 15 s');
  if (out.turn && T('turn').filter(x => x >= 40).length < 0.8 * out.turn.length) fails.push('turned at the right time he does not last 40 s');
  if (out.straight && out.turn && out.random) { const [a, r, t] = [mid(T('straight')), mid(T('random')), mid(T('turn'))]; if (!(r > a * 1.4 && t > r * 1.4)) fails.push(`the three hands are not apart: ${a.toFixed(0)}, ${r.toFixed(0)}, ${t.toFixed(0)}`); }
  console.log(fails.length ? `dog_hands: FAIL ${fails.join('; ')}` : 'dog_hands: ok'); await b.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
