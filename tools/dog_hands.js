// Does it matter what the player does? Three hands play the dog's round (?dog=1, web/game/dog.js hunt) and it is counted how long each lasts:
//   straight  the stick held as it was; turn  a sharp turn when somebody in the picture gets down to go for him, a quarter of a second after it
//   begins, as a hand does; random  a new way every now and then, whatever they do.
// A frame each 1/60 s and one in 45 drawn. The three have to be clearly apart, or the player's hands do not matter.
//   xvfb-run -a node tools/dog_hands.js [WxH=960x600]     N=5 rounds a hand; ONLY=turn one hand; MAX=60 seconds a round; TIER=; PORT=;
//   BREAK=never: a lunge that never catches (tools/mutants would have it so): the check has to fail
'use strict';
const { chromium } = require('playwright');
const { skip } = require('./draw_skip');
const [,, size = '960x600'] = process.argv, [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, N = +process.env.N || 5, MAX = +process.env.MAX || 60;
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: phone, hasTouch: phone }), fails = [];
  p.on('pageerror', e => { fails.push('pageerror'); console.log('FAIL pageerror', String(e.stack || e).slice(0, 400)); });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ }
    const raf = window.requestAnimationFrame.bind(window), F = window.__fr = { cbs: [], t: 0 }; window.requestAnimationFrame = f => { const d = window.__game && window.__game.dogPlay; if (!(d && d.state.upMs)) return raf(f); F.t = F.t || performance.now(); F.cbs.push(f); return F.cbs.length; }; }, process.env.TIER || (phone ? 'low' : 'medium'));
  await skip(p, 1e9);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?dog=1&lang=en#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.dogPlay.state.upMs', null, { timeout: 600000, polling: 200 });
  await p.evaluate(() => window.OEDogFirst && OEDogFirst.gone);
  await p.waitForFunction(() => window.__fr.cbs.length, null, { polling: 50, timeout: 60000 });
  await p.evaluate(brk => {
    const g = window.__game, F = window.__fr, D = window.__draw; window.__rnd = 1;
    Math.random = () => { let t = window.__rnd = window.__rnd + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const go = (a, m) => { if (a == null) g.stick(0, 0); else { const r = a - g.cam.yaw; g.stick(Math.sin(r) * m, Math.cos(r) * m); } D.all = (window.__n = (window.__n || 0) + 1) % 45 === 0; D.frames = 1; D.on = D.all; F.t += 1000 / 60; // (one in 45 is drawn: whoever comes near is a whole person only once drawn, and only a whole person goes for him)
      const q = F.cbs; F.cbs = []; for (const f of q) f(F.t); };
    const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
    // a piece of a round, a second or so at a time, so that the page's own tasks are let in
    window.__play = (hand, n) => {
      const d = g.dogPlay, s = d.state, X = d.player, R = window.__r, J = window.__J || (window.__J = g.junctions.J.find(j => j.scramble && Math.hypot(j.x - X.x, j.y - X.y) < 90));
      for (let i = 0; i < n; i++) {
        R.t += 1 / 60; if (brk === 'never' && d.hunts.length) for (const h of d.hunts) if (h.ph === 'dash') h.T = Math.min(h.T, 0.02);
        if (d.caught) return Object.assign(R, { over: true, by: s.caughtAt });
        if (!s.mouth) { if (d.intro >= 2.5) { R.ctl = R.ctl ?? R.t; const o = d.glove.position; go(Math.atan2(o.x - X.x, -o.z - X.y), 1); } else go(null); R.a = s.h; continue; }
        R.took = R.took ?? R.t; R.run += 1 / 60; const home = Math.atan2(J.x - X.x, J.y - X.y), far = Math.hypot(J.x - X.x, J.y - X.y);
        const H = d.hunts.filter(h => h.ph === 'wind' || h.ph === 'dash'); if (H.length && R.first == null) R.first = R.t; if (H.length) R.gap = 0; else R.gap += 1 / 60; R.dry = Math.max(R.dry, R.gap); R.n = (R.n || 0) + 1; if (R.gap > 4) R.long = (R.long || 0) + 1;
        if (hand === 'straight') { if (R.t - R.took < 0.02) R.a = home; }
        else if (hand === 'random') { if ((R.next -= 1 / 60) < 0) { R.next = 0.5 + Math.random() * 0.9; R.a = far > 13 ? home + (Math.random() - 0.5) : R.a + (Math.random() - 0.5) * 4; } }
        else {
          const h = H.find(h => !h.seen0 && h.ph === 'wind' && h.t > 0.25); // (a hand is a quarter of a second behind the eye)
          if (h && !(R.turn > 0.25)) { h.seen0 = 1; const to = Math.atan2(h.p.x - X.x, h.p.y - X.y), side = ang(to - s.h) > 0 ? -1 : 1; R.turn = 0.75; R.a = s.h + side * 1.7; }
          if (R.turn > 0) R.turn -= 1 / 60; else if (far > 11) R.a = home; else R.a += 0.25 / 60;
        }
        go(R.a, 1);
      }
      return R;
    };
  }, process.env.BREAK || '');
  const why = () => p.evaluate(() => { const g = window.__game, d = g.dogPlay, X = d.player, s = d.state, J = window.__J, P = g.crowd.P.slice(0, g.crowd.active), n = r => P.filter(q => Math.hypot(q.x - X.x, q.y - X.y) < r); const by = {}; for (const q of n(12)) { const k = `${q.state}${q.pz ? '/' + q.ph : ''}${q.g ? '' : ''}`; by[k] = (by[k] || 0) + 1; } return JSON.stringify({ owner: s.owner, mouth: s.mouth, v: +s.v.toFixed(1), held: s.held, from: +Math.hypot(X.x - J.x, X.y - J.y).toFixed(0), n12: n(12).length, by, sees: n(6).length, act: (() => { const A = window.__game.crowdDraw && window.__game.crowdDraw.active; if (!A) return '?'; let c = 0, o = 0; for (const r of A.values()) r.cold ? c++ : o++; return `${o} whole, ${c} cold`; })(), facing: +(g.cam.yaw - s.h).toFixed(1), lunges: s.lunges, light: J.ph + J.st + J.t.toFixed(0), hunts: d.hunts.map(h => h.ph), many: s.many }); });
  if (process.env.HUNT) await p.evaluate(q => Object.assign(window.__game.dogPlay.HUNT, JSON.parse(q)), process.env.HUNT); // (other numbers to try: HUNT='{"bend":1}')
  const out = {};
  for (const hand of ['straight', 'turn', 'random']) {
    if (process.env.ONLY && process.env.ONLY !== hand) continue; const L = out[hand] = [];
    for (let k = 0; k < N; k++) {
      await p.evaluate(seed => { window.__rnd = seed; window.__r = { t: 0, run: 0, next: 0, turn: 0, gap: 0, dry: 0 }; }, k * 7919 + hand.length);
      let r; do r = await p.evaluate(([h, n]) => window.__play(h, n), [hand, 90]); while (!r.over && r.run < MAX && r.t < MAX + 40);
      const s = await p.evaluate(() => { const d_falls = () => { const b = window.__game.dogPlay.body; return b ? b.state.falls : -1; }; const s = window.__game.dogPlay.state; return { lunges: s.lunges || 0, missed: s.missed || 0, near: s.near || 0, falls: d_falls(), shied: s.shied || 0 }; });
      L.push(Object.assign(r, { missed: s.missed })); console.log(`${hand} ${k + 1}: ${r.over ? 'caught' : 'still free'} after ${r.run.toFixed(1)} s, ${s.missed} missed him; the glove ${(r.took - r.ctl).toFixed(1)} s after the first control, the first lunge ${r.first == null ? '-' : (r.first - r.took).toFixed(1)} s after the glove, the longest without one ${r.dry.toFixed(1)} s, more than 4 s without in ${(100 * (r.long || 0) / r.n).toFixed(0)} % of the time; so far ${s.lunges} lunges, ${s.shied} given up, ${s.near} close, ${s.falls} went down`);
      if (r.over && hand !== 'straight') console.log('  how: ' + await p.evaluate(() => JSON.stringify(window.__game.dogPlay.state.how)) + ` the hand had ${(r.turn || 0).toFixed(2)} s of its turn left`);
      if (r.dry > 8) console.log('  nobody goes for him: ' + await why());
      // (round again: caught by standing still if he is free yet)
      await p.evaluate(async free => { const d = window.__game.dogPlay, F = window.__fr; for (let i = 0; i < 1500 && !(d.photo); i++) { window.__game.stick(0, 0); window.__draw.all = i % 45 === 0; window.__draw.frames = 1; window.__draw.on = window.__draw.all; F.t += 1000 / 60; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t); if (i % 60 === 0) await new Promise(ok => setTimeout(ok, 0)); } const a = document.querySelector('.dog-ui .shot [data-k=again]'); if (a) a.click(); }, !r.over);
      if (await p.evaluate(() => { const s = window.__game.dogPlay.state; return !!s.mouth || window.__game.dogPlay.caught; })) { fails.push(`${hand} ${k + 1}: stood still among them he is not caught, or there was no photograph`); console.log(fails[fails.length - 1], await why()); break; }
    }
    const T = L.map(q => q.over ? q.run : MAX).sort((a, b) => a - b); console.log(`${hand}: ${T.map(x => x.toFixed(0)).join(', ')} s; the middle one ${T[T.length >> 1].toFixed(0)}`);
  }
  { const q = (await p.evaluate(() => window.__game.dogPlay.state.passes || [])).sort((a, b) => a - b), at = k => (q[Math.floor((q.length - 1) * k)] || 0).toFixed(2); console.log(`they went by at ${at(0)}, ${at(0.25)}, ${at(0.5)}, ${at(0.75)}, ${at(1)} m (nearest, a quarter, half, three quarters, furthest of ${q.length}); ${await p.evaluate(() => window.__game.dogPlay.state.near || 0)} of them close`); }
  const T = k => (out[k] || []).map(q => q.over ? q.run : MAX), mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  if (out.straight && T('straight').some(x => x > 15)) fails.push('held straight he is not caught within 15 s');
  if (out.turn && T('turn').filter(x => x >= 40).length < 0.8 * out.turn.length) fails.push('turned at the right time he does not last 40 s');
  if (out.straight && out.turn && out.random) { const [a, r, t] = [mid(T('straight')), mid(T('random')), mid(T('turn'))]; if (!(r > a * 1.4 && t > r * 1.4)) fails.push(`the three hands are not apart: ${a.toFixed(0)}, ${r.toFixed(0)}, ${t.toFixed(0)}`); }
  console.log(fails.length ? `dog_hands: FAIL ${fails.join('; ')}` : 'dog_hands: ok'); await b.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
