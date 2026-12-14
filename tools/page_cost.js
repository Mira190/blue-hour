// What the page costs where the walk is played on a phone (or a desktop): its long tasks, its frames, and how long it
// takes to answer a harness or a tap, on the street and at the helicopter's stick. A harness that pressed a button in the
// helicopter on a phone waited seconds for each answer, and on a phone a main thread held that long is a frozen tap
// (walk2 on train-5, December 2026). Measured the same way on two commits, it says whether a change made the page dearer.
//   xvfb-run -a node tools/page_cost.js [WxH] [seconds]        (PORT, the page's server; prints a JSON line per scene)
'use strict';
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const [,, size = '390x844', secs = '15'] = process.argv;
const [VW, VH] = size.split('x').map(Number);
const phone = VW < 600, S = +secs;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const ctx = phone ? await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1' })
    : await b.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await require('./pin_clock').pinClock(p, 'shibuya', process.env.COST_TIME || '21:00');
  await p.addInitScript(() => {
    try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ }
    window.__lt = [];
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { /* none */ }
    window.__rafN = 0; const tick = () => { window.__rafN++; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  });
  // (COST_PROBE=1: with what tools/walk_play.js puts in the page, its seat probe and DRAW frames skipped, to weigh the harness's own cost)
  if (process.env.COST_PROBE) { await p.addInitScript(() => { window.__probeOnly = 'seats'; }); await require('./clip_probe').install(p); await require('./draw_skip').skip(p, +(process.env.DRAW || 20)); }
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 900000 });
  await startPlay(p);
  await p.evaluate(() => { const g = window.__game; g.advance(1); if (g.cine && g.cine.active && g.cine.skip) g.cine.skip(); g.advance(3); });
  // (the page's own loop runs from here, as a player's does: nothing held)
  await p.evaluate(() => window.__game.hold(false));
  const ping = async () => { const t = Date.now(); await p.evaluate(() => 1); return Date.now() - t; };
  const measure = async scene => {
    const a = await p.evaluate(() => ({ t: performance.now(), lt: window.__lt.length, raf: window.__rafN, gt: window.__game.t() }));
    const pings = [];
    const end = Date.now() + S * 1000;
    while (Date.now() < end) { pings.push(await ping()); await p.waitForTimeout(250); }
    const z = await p.evaluate(a => {
      const lts = window.__lt.slice(a.lt).map(q => q[1]), now = performance.now(), wall = (now - a.t) / 1000;
      const t0 = performance.now(); document.body.getBoundingClientRect(); const lay = performance.now() - t0;
      const t1 = performance.now(); document.elementFromPoint(innerWidth / 2, innerHeight - 60); const hit = performance.now() - t1;
      const g = window.__game;
      return { wall: +wall.toFixed(1), raf_fps: +((window.__rafN - a.raf) / wall).toFixed(1), game_s: +(g.t() - a.gt).toFixed(1),
        longtasks: lts.length, longest_ms: Math.round(lts.reduce((m, v) => Math.max(m, v), 0)), long_total_ms: Math.round(lts.reduce((s, x) => s + x, 0)),
        layout_ms: +lay.toFixed(1), hit_ms: +hit.toFixed(1), nodes: document.getElementsByTagName('*').length, mode: g.player.mode,
        prompt: (e => (e && !e.hidden ? e.textContent.trim().slice(0, 40) : null))(document.getElementById('g-prompt')),
        gp_main_hidden: (e => (e ? e.hidden : null))(document.getElementById('gp-main')) };
    }, a);
    pings.sort((x, y) => x - y);
    z.answer_ms_median = pings[pings.length >> 1]; z.answer_ms_max = pings[pings.length - 1]; z.answers = pings.length;
    console.log(`COST ${scene} ${JSON.stringify(z)}`);
    return z;
  };
  // the street: at the Scramble, on foot
  await p.evaluate(() => { const g = window.__game, f = g.nav.floorAt(372, -1020, 16); Object.assign(g.player, { x: 372, y: -1020, z: f ? f.z : 15.3, speed: 0, vz: 0 }); });
  await p.waitForTimeout(5000);
  await measure('street');
  // (COST_PROFILE=roof: a CPU profile from the moment you are set beside the helicopter to the end of the roof's measure,
  // its functions by their own time, with their file and line: what a long task there is)
  const prof = process.env.COST_PROFILE === 'roof' ? await ctx.newCDPSession(p) : null;
  if (prof) { await prof.send('Profiler.enable'); await prof.send('Profiler.setSamplingInterval', { interval: 500 }); await prof.send('Profiler.start'); }
  const profEnd = async () => {
    if (!prof) return;
    const { profile } = await prof.send('Profiler.stop');
    const self = new Map(), dt = {}; const ids = profile.samples || [], ts = profile.timeDeltas || [];
    for (let i = 0; i < ids.length; i++) dt[ids[i]] = (dt[ids[i]] || 0) + (ts[i] || 0) / 1000;
    for (const n of profile.nodes) { const f = n.callFrame, k = `${f.functionName || '(anon)'} ${(f.url || '').split('/').pop()}:${f.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + (dt[n.id] || 0)); }
    const top = [...self.entries()].filter(([k]) => !/^\(idle\)|^\(program\)/.test(k)).sort((x, y) => y[1] - x[1]).slice(0, 15);
    console.log(`COST profile-roof ${JSON.stringify(top.map(([k, ms]) => [k, Math.round(ms)]))}`);
    // (and who calls the dearest: its callers' chain, by the time under each)
    const byId = new Map(profile.nodes.map(n => [n.id, n])), parent = new Map();
    for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
    const head = top[0] && top[0][0], chains = new Map();
    for (const n of profile.nodes) {
      const f = n.callFrame; if (`${f.functionName || '(anon)'} ${(f.url || '').split('/').pop()}:${f.lineNumber + 1}` !== head || !dt[n.id]) continue;
      const ch = []; for (let q = parent.get(n.id); q && ch.length < 6; q = parent.get(q)) { const c = byId.get(q).callFrame; ch.push(`${c.functionName || '(anon)'} ${(c.url || '').split('/').pop()}:${c.lineNumber + 1}`); }
      const k = ch.join(' < '); chains.set(k, (chains.get(k) || 0) + dt[n.id]);
    }
    console.log(`COST profile-callers ${JSON.stringify([...chains.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, ms]) => [Math.round(ms), k]))}`);
  };
  // the helicopter: beside it on SKY's roof, boarded by what the walk offers there, then at its stick
  await p.evaluate(() => { const g = window.__game, s = g.heli.st, d = g.heli.doorAt(); Object.assign(g.player, { x: d.x + (d.x - s.x) * 0.8, y: d.y + (d.y - s.y) * 0.8, z: s.z, speed: 0, vz: 0 }); });
  const seen = await p.waitForFunction(() => window.__game.heli.loaded() && window.__game.heli.group.visible, null, { timeout: 300000, polling: 500 }).then(() => true, () => false);
  if (!seen) console.log('COST heli {"err":"the helicopter never stood on its pad"}');
  else {
    await measure('roof');
    await profEnd();
    const boarded = await p.waitForFunction(() => { const a = window.__game.currentAction(); if (a && /helicopter/i.test(a.text || '')) { a.act(); return true; } return false; }, null, { timeout: 120000, polling: 500 }).then(() => true, () => false);
    await p.waitForTimeout(4000);
    if (!boarded) console.log('COST heli {"err":"nothing offered to board it"}');
    else await measure('heli');
  }
  if (errors.length) console.log(`COST errors ${JSON.stringify(errors.slice(0, 3))}`);
  await b.close();
})().catch(e => { console.log('COST failed', String(e).slice(0, 300)); process.exit(1); });
