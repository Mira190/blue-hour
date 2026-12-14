// What the crowd's cast holds of the GPU on a page (issue 322): WebGL's memory (tools/gl_mem.js) as play begins, and again after
// SECS of play at the Scramble, when the cast asked for after the title (people.js early) has come; with the cast loaded.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/cast_mem.js [WxH=1440x900]    (TIER=high|medium|low, SECS=s (90))
'use strict';
const { chromium, devices } = require('playwright');
const { startPlay } = require('./start_play');
const [W, H] = (process.argv[2] || '1440x900').split('x').map(Number), PHONE = W < 600, SECS = +(process.env.SECS || 90);

(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext(PHONE ? { ...devices['iPhone 13'], viewport: { width: W, height: H } } : { viewport: { width: W, height: H } });
  await ctx.addInitScript(require('./gl_mem').hook);
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); if (t) localStorage.setItem('bh-quality', t); } catch (e) { /* */ } }, process.env.TIER || '');
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  const mb = () => p.evaluate(() => +(window.__mem.sum / 1048576).toFixed(1));
  const title = await mb();
  await startPlay(p);
  const play = await mb();
  for (let t = 0; t < SECS; t += 5) await p.waitForTimeout(5000);
  const r = await p.evaluate(() => { const lib = window.__game.crowdDraw && window.__game.crowdDraw(); return { mb: +(window.__mem.sum / 1048576).toFixed(1), peak: +(window.__mem.peak / 1048576).toFixed(1) }; });
  console.log(`cast_mem ${PHONE ? 'phone' : 'desktop'} ${process.env.TIER || '(its own tier)'}: GPU ${title} MB at the title, ${play} MB as play begins, ${r.mb} MB after ${SECS} s of play (peak ${r.peak} MB)`);
  await b.close();
})().catch(e => { console.log(`cast_mem: ${String(e).slice(0, 300)}`); process.exit(1); });
