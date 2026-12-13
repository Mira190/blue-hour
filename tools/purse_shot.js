// Stills of the walk's machines and shop (docs/PURSE.md), at day, dusk and night, from where a person sees them: the
// pair of drink machines on Center Gai from across the lane, the same up close as you buy, the card machine at the
// station, the corner shop's front from the street, and its counter. One page, the clock set for each hour.
//   xvfb-run -a node tools/purse_shot.js [out] [WxH] [hours: 12:30,17:20,20:30]
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/purse-shot', size = '1440x900', hours = '12:30,17:20,20:30'] = process.argv;
const [VW, VH] = size.split('x').map(Number);
const phone = VW < 600;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext(phone ? { viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: VW, height: VH } });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('page error:', String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&lang=${process.env.LANG_ || 'en'}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(h => window.__game.walkStart({ t: h, w: 'clear' }), hours.split(',')[0]);
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(8000); await p.keyboard.press('Space'); await p.waitForTimeout(4000);
  const G = (fn, a) => p.evaluate(fn, a);
  const settle = async (n = 40) => { await G(n => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); for (let i = 0; i < n; i++) g.frame(0.05); }, n); await p.waitForTimeout(1500); };
  const stand = (x, y, h, pitch) => G(([x, y, h, pitch]) => { const g = window.__game; Object.assign(g.player, { mode: 'foot', x, y, h, speed: 0, auto: null }); g.cam.yaw = h; if (pitch != null) g.cam.pitch = pitch; g.cam.snap = true; }, [x, y, h, pitch]);
  const wait = fn => G(async fn => { const f = new Function('return ' + fn)(); for (let i = 0; i < 300 && !f(); i++) { window.__game.frame(0.05); await new Promise(q => setTimeout(q, 100)); } return f(); }, fn.toString());
  await wait(() => window.__game.pastimes.shops);
  const sites = await G(() => window.__game.pastimes.shops.sites);
  for (const hh of hours.split(',')) {
    const [H, M] = hh.split(':').map(Number);
    await G(min => { const g = window.__game, c = g.clock; g.setClock(c.y, c.m, c.d, min); c.scale = 0; g.advance(0.2); }, H * 60 + M);
    const tag = hh.replace(':', '');
    // the machines on Center Gai, from across the lane, then before them
    const cg = sites.find(s => s.id === 'centergai');
    await stand(cg.at[0] + 3, cg.at[1] + 3, 0); await wait(() => window.__game.pastimes.vending.units().some(u => u.site === 'centergai'));
    const u = await G(() => { const u = window.__game.pastimes.vending.units().find(q => q.site === 'centergai' && q.kind === 'vend'); return { x: u.x, y: u.y, n: u.n, d: u.d }; });
    const face = Math.atan2(-u.n[0], -u.n[1]);
    await stand(u.x + u.n[0] * 5.5 + u.d[0] * 2.2, u.y + u.n[1] * 5.5 + u.d[1] * 2.2, face - 0.32); await settle(); await p.screenshot({ path: `${out}/${tag}-1-machines.jpg`, quality: 88 });
    await stand(u.x + u.n[0] * 1.6 + u.d[0] * 0.7, u.y + u.n[1] * 1.6 + u.d[1] * 0.7, face - 0.2); await settle(); await p.screenshot({ path: `${out}/${tag}-2-close.jpg`, quality: 88 });
    // you, drinking a can before them (game.js playerDrink: the NPCs' Drink clip on your rig), seen from the side
    await stand(u.x + u.n[0] * 1.3, u.y + u.n[1] * 1.3, face + Math.PI); await G(() => window.__game.drink(20, 'can')); await wait(() => window.__game.player.rig.clipName && window.__game.player.rig.clipName() === 'Drink');
    await G(([u, face]) => { const g = window.__game; g.cam.yaw = face + Math.PI + 2.2; g.cam.pitch = -0.05; g.cam.snap = true; }, [u, face]);
    await settle(60); await p.screenshot({ path: `${out}/${tag}-2b-drink.jpg`, quality: 88 });
    // the shop's front
    const ks = sites.find(s => s.kind === 'konbini');
    await stand(ks.at[0] - 3, ks.at[1] - 4, 0); await wait(() => !!window.__game.pastimes.konbini.ext);
    const e = await G(() => { const e = window.__game.pastimes.konbini.ext; return { at: e.at, n: e.n, d: e.d }; });
    await stand(e.at[0] + e.n[0] * 7.5 + e.d[0] * 2.5, e.at[1] + e.n[1] * 7.5 + e.d[1] * 2.5, Math.atan2(-e.n[0], -e.n[1]) - 0.3); await settle(); await p.screenshot({ path: `${out}/${tag}-3-shop.jpg`, quality: 88 });
  }
  console.log('stills in', out);
  await b.close();
})().catch(e => { console.log('FAIL purse_shot:', e && e.stack || e); process.exit(1); });
