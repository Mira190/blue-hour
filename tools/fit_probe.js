// The fitting's colour on a phone, looked at closely (walk2's "the fitting: navy chosen for the outer layer is not on it",
// run 49332407587): the walk set out on a phone, the fitting opened, the coat chosen on its card and navy for its outer
// layer, as tools/walk_play.js presses them. Each rig the one you play is shown in gets a number, and from the outfit's
// press on, every 250 ms for FIT_S seconds (default 12), it says which rig is worn, its character, how many of its body's
// materials the wardrobe holds (rig.wardrobe), the body's meshes with and without their picture, and the outer slot's
// uOn, whether the outfit's template is in the library or parked. FIT_SEX=M plays the man and his tweed; FIT_HOUR and FIT_SKY the walk's (walk2 plays night and rain). PROBE_THROTTLE=n slows the page's CPU n times from the fitting's opening, as a busy runner's.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/fit_probe.js [WxH]          (default 390x844)
const { chromium } = require('playwright');
const { press } = require('./press');
const [,, size = '390x844'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, S = +process.env.FIT_S || 12, SEX = process.env.FIT_SEX || 'W', OUT = SEX === 'W' ? 'coat' : 'tweed', HERO = `H_Kagami_${SEX}_${OUT}`;
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 200)}`));
  await p.addInitScript(([t, sx]) => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-player', sx); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ } }, [phone ? 'low' : 'high', SEX]);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  await p.evaluate(async ([hr, sky]) => { const g = window.__game; if (g.lateReady) await g.lateReady(); g.hold(true); g.walkStart({ t: hr, w: sky }); for (let i = 0; i < 40; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); } g.hold(false); }, [process.env.FIT_HOUR || 'blue', process.env.FIT_SKY || 'clear']);
  await p.waitForFunction(() => { const r = window.__game.player.rig; return /^H_Kagami_/.test(r.character) && !!r.wardrobe; }, null, { timeout: 240000, polling: 500 }).catch(() => console.log('(the walk\'s own outfit not worn in 240 s)'));
  await p.evaluate(h => { window.__fitHero = h; window.__fitRigs = new Map(); window.__fitLog = []; window.__fitLook = () => { const g = window.__game, r = g.player.rig, R = window.__fitRigs;
    if (!R.has(r)) R.set(r, R.size + 1);
    let withMap = 0, without = 0; if (r.root) r.root.traverse(o => { if (o.isSkinnedMesh && !Array.isArray(o.material) && /_body$/.test(o.material.name || '')) { if (o.material.map) withMap++; else without++; } });
    const m = r.wardrobe && r.wardrobe[0];
    const lib = g.peopleLib, hero = window.__fitHero; return { rig: R.get(r), ch: r.character, n: r.wardrobe ? r.wardrobe.length : null, body: [withMap, without], on: m ? m.userData.garm.uOn.value.x : null, tpl: !!(lib && lib.tpl[hero]), parked: !!(lib && lib.parked && lib.parked[hero]), playing: g.playing() }; }; }, HERO);
  await p.evaluate(() => { const wd = window.__game.wardrobe(); document.querySelector('#gm-wardrobe').click(); return new Promise(r => setTimeout(r, 300)).then(() => { if (!wd.on) wd.open({ from: 'harness' }); }); });
  if (+process.env.PROBE_THROTTLE > 1) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.PROBE_THROTTLE }); }
  const look = async tag => { const q = await p.evaluate(() => window.__fitLook()); console.log(`${tag.padEnd(10)} ${JSON.stringify(q)}`); return q; };
  await look('opened');
  await press(p, `#g-fit [data-k="outfit"] [data-v="${OUT}"]`, { touch: phone, timeout: 60000 });
  const t0 = Date.now(); let last = '';
  while (Date.now() - t0 < 240000) { const q = await p.evaluate(() => window.__fitLook()); const s = JSON.stringify(q); if (s !== last) { console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)} s   ${s}`); last = s; } if (q.ch === HERO && q.n != null) break; await p.waitForTimeout(100); }
  await look('worn');
  await p.locator('#g-fit [data-k="outer"] [data-v="navy"]').scrollIntoViewIfNeeded().catch(() => {});
  await press(p, '#g-fit [data-k="outer"] [data-v="navy"]', { touch: phone, timeout: 60000 });
  const first = await look('navy');
  const t1 = Date.now(); last = '';
  while (Date.now() - t1 < S * 1000) { const q = await p.evaluate(() => window.__fitLook()); const s = JSON.stringify(q); if (s !== last) { console.log(`${((Date.now() - t1) / 1000).toFixed(1).padStart(6)} s   ${s}`); last = s; } await p.waitForTimeout(250); }
  console.log(first.on ? 'ok   navy on the outer slot at once' : `MISS navy not on at once: ${JSON.stringify(first)}`);
  await b.close();
})().catch(e => { console.log(`FAIL ${e.message}`); process.exit(1); });
