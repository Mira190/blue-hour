// The crowd's first step taken behind the warm-up is the step the first frame would have taken (game.js crowdFirst, #275):
// the page played twice as a phone's unheld (no harness hold), with the step behind the warm-up and with it in the first
// frame (?crowdahead=0), and after each of the crowd's first STEPS steps (3) a hash of every walker's place and line and of
// the crowd's clock. They must be the same: the step reads the camera (who is seen, who is drawn whole), and taken with the
// camera anywhere but where the first frame puts it, the second step put the crowd elsewhere. Opened as tools/title_path.js
// opens a phone (the low tier, a phone's viewport and touch), without its network and CPU throttling: steps, not times.
//   xvfb-run -a node tools/crowd_first.js        (the page served on PORT, 8800)
const { chromium } = require('playwright');
const STEPS = +(process.env.STEPS || 3);
(async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1' });
  await ctx.addInitScript(n => {
    try { localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ }
    window.__cf = [];
    const h = a => { let x = 2166136261; for (const v of a) { x ^= Math.round(v * 1000) | 0; x = Math.imul(x, 16777619) >>> 0; } return x.toString(16); };
    const watch = () => {
      const g = window.__game, c = g && g.crowd;
      if (!c) { setTimeout(watch, 5); return; }
      let t = c.t;
      Object.defineProperty(c, 't', { configurable: true, get: () => t, set: v => {
        t = v;
        // (after the step's own work: its clock is set first, so the places are read once the step has returned)
        if (window.__cf.length < n) { const k = window.__cf.length; window.__cf.push(null); Promise.resolve().then(() => { window.__cf[k] = `t ${(+v).toFixed(3)} active ${c.active} placed ${c.P.slice(0, c.active).filter(q => q.line >= 0 || q.pz).length} crowd ${h(c.P.slice(0, c.active).flatMap(q => [q.x, q.y, q.line >= 0 ? q.line : -1]))} whole ${h(c.P.slice(0, c.active).map(q => (q.whole ? 1 : 0)))} cam ${(() => { const e = window.__game.camera; return e ? h([e.position.x, e.position.y, e.position.z]) : '-'; })()}`; }); }
      } });
    };
    watch();
  }, STEPS);
  const play = async q => {
    const p = await ctx.newPage();
    await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0${q}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(n => window.__cf && window.__cf.length >= n && window.__cf.every(Boolean), STEPS, { timeout: 600000, polling: 200 });
    const r = await p.evaluate(() => window.__cf.map(s => s.replace(/ cam \S+$/, ''))); // (the camera read after the step: put back behind the warm-up)
    await p.close();
    return r;
  };
  const ahead = await play(''), inFrame = await play('&crowdahead=0');
  const bad = ahead.filter((s, i) => s !== inFrame[i]).length;
  ahead.forEach((s, i) => console.log(`step ${i + 1}: ${s}${s === inFrame[i] ? '' : `\n   in the first frame: ${inFrame[i]}`}`));
  console.log(`${bad ? 'FAIL' : 'ok  '} crowd_first: the crowd's first ${STEPS} steps ${bad ? `not the same in ${bad} of them` : 'the same'} with its first step taken behind the warm-up as in the first frame`);
  process.exitCode = bad ? 1 : 0;
  await b.close();
})().catch(e => { console.log('FAIL crowd_first:', String(e).slice(0, 300)); process.exit(1); });
