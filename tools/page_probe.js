// A page kept open on the walk for looking into it step by step: each file put in <dir>/in/ (a function body, async,
// given g = window.__game) is run in the page and its result written to <dir>/out/<name>.json; a .png in the name
// takes a screenshot after it. For a session's own debugging, as tools/job.sh runs it:
//   tools/job.sh run probe -- xvfb-run -a node tools/page_probe.js /tmp/probe [WxH] [hour] [sky]
const { chromium } = require('playwright');
const fs = require('fs');
const [,, dir = '/tmp/probe', size = '1440x900', hour = '19:20', sky = 'clear'] = process.argv;
const [VW, VH] = size.split('x').map(Number), phone = VW < 600;
(async () => {
  for (const d of ['in', 'out']) fs.mkdirSync(`${dir}/${d}`, { recursive: true });
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext(phone ? { viewport: { width: VW, height: VH }, isMobile: true, hasTouch: true } : { viewport: { width: VW, height: VH } });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', t); } catch (e) { /* blocked */ } }, process.env.TIER || 'high');
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&lang=en`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(([h, w]) => window.__game.walkStart({ t: h, w }), [hour, sky]);
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(8000); await p.keyboard.press('Space'); await p.waitForTimeout(3000);
  console.log('ready');
  for (;;) {
    for (const f of fs.readdirSync(`${dir}/in`).sort()) {
      const src = fs.readFileSync(`${dir}/in/${f}`, 'utf8'); fs.unlinkSync(`${dir}/in/${f}`);
      if (/^key-/.test(f)) { for (const k of src.trim().split(/\s+/)) await p.keyboard.press(k); fs.writeFileSync(`${dir}/out/${f}.json`, '"pressed"'); continue; }
      let r; try { r = await p.evaluate(s => new Function('g', `return (async () => { ${s} })()`)(window.__game), src); } catch (e) { r = { error: String(e).slice(0, 500) }; }
      if (/png/.test(f)) await p.screenshot({ path: `${dir}/out/${f.replace(/\.[^.]*$/, '')}.jpg`, quality: 80 });
      fs.writeFileSync(`${dir}/out/${f}.json`, JSON.stringify(r, null, 1));
    }
    await p.waitForTimeout(300);
  }
})();
