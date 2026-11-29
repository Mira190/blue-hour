// A still of the title on a phone once the hero levels round it are in (each level's pictures as the phone's set has them),
// for setting a change to how a level is loaded beside the page without it (Q='?small=off'). Prints the levels' load lines.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/level_still.js out.png [WxH]        (Q='?x=y' adds to the address; LV=n a phone's level)
const { chromium } = require('playwright');
const [,, out = '/tmp/level-still.png', size = '390x844'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = w < 600;
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
  await ctx.addInitScript(([t, lv]) => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', '1'); if (lv) localStorage.setItem('bh-lv', lv); } catch (e) { /* storage blocked */ } }, [phone ? 'low' : 'high', process.env.LV || '']);
  const p = await ctx.newPage();
  p.on('console', m => { if (/^hero /.test(m.text())) console.log(m.text().slice(0, 240)); });
  p.on('pageerror', e => console.log('pageerror:', String(e).slice(0, 200)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/${process.env.Q || ''}`);
  await p.waitForFunction(() => { const g = window.__game, H = g && g.hero && g.hero(); return H && H.levels.every(L => L.state === 'ready' || L.state === 'idle') && H.levels.some(L => L.state === 'ready') && !document.getElementById('g-title').hidden; }, null, { timeout: 600000, polling: 1000 });
  await p.evaluate(() => window.__game.hold && window.__game.hold(true, true)); // (the world held, so two pages' stills are of one moment)
  await p.waitForTimeout(4000);
  await p.screenshot({ path: out });
  console.log(`still: ${out}`);
  await b.close();
})();
