// Your car set down behind a taxi of the traffic (tools/taxi_behind.js, which walk4 and pursuit_play use) outside every hero
// level. The drawn ground says where the carriageway is only inside a hero level (nav.carriageway: true, false for a kerb,
// null outside); the place behind a taxi was taken only where it said true, so a taxi outside the Scramble's level was
// never one to follow, and a walk with none of its moving taxis inside it found none: "no taxi on the move to set your car
// behind {taxis: 26}" (walk4 on train-5's runner, December 2026), every refusal uncounted.
// Here every taxi inside a hero level's paving is set aside: one outside must still be found, at its wheel behind it, and
// what refused the others counted. Fails on any other outcome.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/taxi_behind_unit.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 800, height: 500 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  // (the walk as pursuit_play opens it: its pursuits come with the walk, not with ?walk=1's builder's page)
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'high'); localStorage.setItem('bh-player', 'kagami'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.removeItem('bh.pursuit.v1'); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear', film: false })); } catch (e) { /* storage blocked */ } window.__happenOff = true; });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?lang=en`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return window.__game && s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; if (g.lateReady) await g.lateReady(); g.hold(true); for (let i = 0; i < 80; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); } });
  await p.waitForFunction(() => { const g = window.__game; return g.vlib.carsFull && g.myCar() && g.pursuit(); }, null, { timeout: 600000, polling: 1000 });
  await require('./taxi_behind').install(p);
  const r = await p.evaluate(() => {
    const g = window.__game;
    if (!g.pursuit || !g.pursuit()) return { no: 'no pursuits on the walk' };
    g.hold(true);
    const inLevel = c => g.nav.carriageway && g.nav.carriageway(c.x, c.y) !== null;
    // (set aside, as tried already: every taxi inside a hero level's paving, now and as the traffic moves on)
    const taxis = g.cars.live.filter(c => c.line >= 0 && c.taxi);
    const skip = taxis.filter(inLevel), out = taxis.length - skip.length;
    const S = g.pursuit(); S.clear();
    let got = null;
    for (let k = 0; k < 4 && !got; k++) {
      for (const c of g.cars.live) if (c.line >= 0 && c.taxi && inLevel(c) && !skip.includes(c)) skip.push(c);
      got = window.__taxiBehind(30, 200, skip);
      if (got && inLevel(got.c)) { skip.push(got.c); got = null; }
    }
    const why = window.__taxiWhy || {}, c = got && got.c;
    return { got: !!c, at: c ? [Math.round(c.x), Math.round(c.y)] : null, b: got ? got.b : null, out, skipped: skip.length, why, mode: g.player.mode, counted: Object.keys(why).filter(k => typeof why[k] === 'number' && k !== 'taxis').reduce((a, k) => a + why[k], 0) };
  });
  await b.close();
  const bad = [];
  if (r.no) bad.push(r.no);
  else if (!r.out) bad.push(`set-up: no taxi of the traffic outside the hero levels (${r.skipped} inside), so the case tests nothing`);
  else if (!r.got) bad.push(`no taxi outside the hero levels to set your car behind (${r.out} of them; ${JSON.stringify(r.why)})`);
  else if (r.mode !== 'car') bad.push(`behind a taxi at ${r.at}, not at your car's wheel (${r.mode})`);
  if (bad.length) { for (const m of bad) console.log(`FAIL taxi_behind_unit: ${m}`); process.exit(1); }
  console.log(`ok   taxi_behind_unit: your car set down ${r.b} m behind a taxi at ${r.at}, outside the hero levels (${r.skipped} inside set aside); refusals counted ${JSON.stringify(r.why)}`);
})().catch(e => { console.log(`FAIL taxi_behind_unit: ${String(e).slice(0, 300)}`); process.exit(1); });
