// The crowd's first step on the Scramble's green, held to what was measured (docs/STORY.md, "The Scramble's green as a
// set piece"): the walk (?walk=1) at dusk, you by Hachiko, the world stepped headless a thirtieth of a second at a time
// through MINUTES of signal cycles, and every walker who waited at a kerb timed from the green to its first step
// (actors.js stepLog), with how deep it stood behind the kerb; one who came to the kerb after the green is not timed. Fails unless:
//   - the front row's mean start-up (within a metre of the kerb) is within 0.4 s of 1.55 s from the green (the mean
//     measured walker by walker at a kerb, FHWA/TX-1296-2F); a deep crowd's mean from the green, longer by its depth,
//     is reported;
//   - about one in eight of the front row steps off late, more than 2.4 s after the green (6 to 20 per cent: NYC DOT's
//     one in eight on a phone);
//   - the start travels back through the rows behind at about 1 m/s (their step-off's slope on depth, of those not on a
//     phone, 0.7 to 1.4 s a metre: Bain and Bartolo, Science 2019);
//   - and at least 60 walkers were timed.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/green_wave.js [minutes]          (default 6)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const MIN = +(process.argv[2] || 6);
(async () => {
  const b = await chromium.launch(process.env.DISPLAY
    ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] }
    : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 480, height: 300 } });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', '1'); } catch (e) { /* storage blocked */ } });
  let errors = 0;
  p.on('pageerror', e => { errors++; console.log(`FAIL pageerror: ${String(e).slice(0, 300)}`); });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 400000 });
  await startPlay(p);
  const r = await p.evaluate(secs => {
    window.requestAnimationFrame = () => 0;
    const g = window.__game, me = g.player, C = g.crowd;
    g.setClock(g.clock.y, 10, 10, 17 * 60 + 41); g.clock.scale = 1; if (g.crowdAuto) g.crowdAuto(true);
    if (g.cine && g.cine.active) g.cine.skip();
    const put = () => { me.x = 378; me.y = -1030; me.h = 0.6; me.z = g.nav.terrain(me.x, me.y); };
    me.x += 400; g.advance(0.05); put();
    for (let t = 0; g.arriving && g.arriving() && t < 6; t += 0.1) { g.settleArrival(); g.advance(0.1); }
    put();
    for (let t = 0; t < 20; t += 1 / 10) { g.advance(1 / 10); put(); } // (the crowd settled round you)
    const P = (C.plazas || []).filter(z => z.j);
    const left0 = new Map(), was = new Map(), out = [];
    C.stepLog = [];
    for (let t = 0; t < secs; t += 1 / 30) {
      for (const z of P) { const w = z.walk(); if (w && !was.get(z.j.id)) left0.set(z.j.id, z.left()); was.set(z.j.id, w); }
      g.advance(1 / 30); put();
      // (each step-off timed from its kerb's green; only those who stood through the red)
      for (const e of C.stepLog.splice(0)) { const L0 = left0.get(e.pz); if (L0 != null) if (e.wt > L0 - e.left + 0.5) out.push({ t: L0 - e.left, d: e.depth, r0: e.r0, held: e.held }); }
    }
    C.stepLog = null;
    return { out, greens: [...left0.keys()].length };
  }, MIN * 60);
  const S = r.out.filter(e => e.t >= 0 && e.t < 30);
  if (process.env.DUMP) require('fs').writeFileSync(process.env.DUMP, JSON.stringify(r.out)); // (every walker timed, to look into)
  const n = S.length, mean = S.reduce((a, e) => a + e.t, 0) / Math.max(1, n);
  // the wave: a line through step-off on depth, of those within 2 s of their row's time (the late left out)
  // the front row (within a metre of the kerb): its start-up from the green, and its late; the rows behind: a line through
  // their step-off on depth, of those not on a phone (they go on the wave)
  const front = S.filter(e => e.d < 1), behind = S.filter(e => e.d >= 1 && e.r0 < 2);
  const up = front.reduce((a, e) => a + e.t, 0) / Math.max(1, front.length), late = front.filter(e => e.t > 2.4), share = late.length / Math.max(1, front.length);
  const md = behind.reduce((a, e) => a + e.d, 0) / Math.max(1, behind.length), mt = behind.reduce((a, e) => a + e.t, 0) / Math.max(1, behind.length);
  let sxy = 0, sxx = 0; for (const e of behind) { sxy += (e.d - md) * (e.t - mt); sxx += (e.d - md) ** 2; }
  const slope = sxx > 0 ? sxy / sxx : NaN;
  const deep = S.reduce((a, e) => Math.max(a, e.d), 0), q = k => { const v = S.map(e => e.t).sort((a, b) => a - b); return v[Math.floor(k * (v.length - 1))] || 0; };
  console.log(`timed ${n} walkers over ${MIN} min (${r.greens} scrambles' greens seen): the front row's ${front.length} mean start-up ${up.toFixed(2)} s; the whole crowd's from the green ${mean.toFixed(2)} s (median ${q(0.5).toFixed(2)}, 90th ${q(0.9).toFixed(2)}), the front row's late (over 2.4 s) ${late.length} (${(share * 100).toFixed(0)} %), the wave through ${behind.length} behind ${slope.toFixed(2)} s a metre over ${deep.toFixed(1)} m deep`);
  let fail = errors > 0;
  const no = m => { fail = true; console.log(`FAIL ${m}`); };
  if (n < 60 || front.length < 30 || behind.length < 30) no(`only ${n} walkers timed at a kerb's green (${front.length} in front, ${behind.length} behind)`);
  if (!(Math.abs(up - 1.55) <= 0.4)) no(`the front row's mean start-up is ${up.toFixed(2)} s, not 1.55 ± 0.4 s (FHWA/TX-1296-2F)`);
  if (!(share >= 0.06 && share <= 0.2)) no(`${(share * 100).toFixed(0)} % of the front row step off late, not about one in eight`);
  if (!(slope >= 0.7 && slope <= 1.4)) no(`the start travels back at ${slope.toFixed(2)} s a metre, not about 1 (Bain and Bartolo)`);
  console.log(fail ? 'FAIL the green\'s wave' : 'ok   the green\'s wave: as measured');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
